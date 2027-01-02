// Connects the installed iPhone and Android apps (Capacitor) to Apple HealthKit and Health Connect.
// In a normal browser this file does nothing, and health.js falls back to manual entry, Shortcuts or an export file.
// It uses two native pieces: "Health" (@capgo/capacitor-health) for permissions, sleep, heart readings, workouts and weight,
// and "H12HealthSync" (this project's own small plugin) for what that one lacks: resting energy totals, calendar-day totals and background sync.
(function(){
"use strict";
const C=window.Capacitor;if(!C||!C.isNativePlatform||!C.isNativePlatform()||!C.nativePromise)return;
const os=C.getPlatform(),ios=os==="ios",N=(p,m,o)=>C.nativePromise(p,m,o||{}),H=(m,o)=>N("Health",m,o),X=(m,o)=>N("H12HealthSync",m,o);
const p2=n=>String(n).padStart(2,"0"),ymd=d=>d.getFullYear()+"-"+p2(d.getMonth()+1)+"-"+p2(d.getDate()),ms=s=>new Date(s).getTime();
// Android asks only for what the app uses
const READ=ios?["steps","distance","calories","basalCalories","sleep","restingHeartRate","heartRateVariability","respiratoryRate","oxygenSaturation","vo2Max","weight","bodyFat","workouts","exerciseTime"]:["steps","distance","calories","totalCalories","basalCalories","sleep","restingHeartRate","heartRateVariability","heartRate"];
const fail=(code,msg)=>{throw {code,msg}};
async function available(){const a=await H("isAvailable");if(!a.available)fail("unavailable",a.reason||"")}
let hist=null; // Android only: may this app read more than the last 30 days?
async function granted(){const r=await H("checkAuthorization",{read:READ,write:[],requestHistoryAccess:!ios});if(!ios)hist=!!r.historyAccessAuthorized;return r.readAuthorized||[]}

const G={deep:"d",light:"c",rem:"r",awake:"w",asleep:"u",inBed:"b"};
// one phone reading -> the shape health.js stores
function sleepOf(l){const o=[];l.forEach(s=>{const n=s.sourceName||s.sourceId||"",dev=s.deviceType||"";
  if(s.stages&&s.stages.length)s.stages.forEach(x=>{if(G[x.stage])o.push([G[x.stage],ms(x.startDate),ms(x.endDate),n,dev])});
  else o.push([G[s.sleepState]||"u",ms(s.startDate),ms(s.endDate),n,dev])});return o}
const POINTS=[["rhr","restingHeartRate","last"],["hrv","heartRateVariability","avg"],["rr","respiratoryRate","avg"],["ox","oxygenSaturation","avg"],["vo","vo2Max","last"],["kg","weight","first"],["bf","bodyFat","first"]];
function byDay(l,how){const o={},src={};l.slice().sort((a,b)=>ms(a.startDate)-ms(b.startDate)).forEach(s=>{const d=ymd(new Date(s.startDate)),v=+s.value;if(!isFinite(v))return;(o[d]=o[d]||[]).push(v);const n=s.sourceName||s.sourceId;if(n){src[d]=src[d]||[];if(!src[d].includes(n))src[d].push(n)}});
  const q={};for(const d in o){const a=o[d];q[d]=how==="last"?a[a.length-1]:how==="first"?a[0]:a.reduce((x,y)=>x+y,0)/a.length}return {q,src}}

// Totals come from HealthKit and Health Connect themselves, which already merge phone and watch. Raw samples are never added up here.
async function totals(days){
  try{const r=await X("readTotals",{days});return {q:r.q||{},est:r.est}}
  catch(e){ // extension missing: the general plugin still gives steps, distance and active energy
    const to=new Date(),from=new Date(to.getFullYear(),to.getMonth(),to.getDate()-days+1),q={};let got=0,err=e;
    for(const [k,t,m] of [["st","steps",1],["km","distance",.001],["ae","calories",1]])try{const r=await H("queryAggregated",{dataType:t,startDate:from.toISOString(),endDate:to.toISOString(),bucket:"day",aggregation:"sum"});q[k]={};(r.samples||[]).forEach(s=>{if(s.value>0)q[k][ymd(new Date(ms(s.startDate)+6e4))]=s.value*m});got++}catch(x){err=x}
    if(!got)throw err;return {q,part:true}}}

// Android: app names instead of package names. An app not in the list shows its package name
const APPS={"com.garmin.android.apps.connectmobile":"Garmin Connect","com.sec.android.app.shealth":"Samsung Health","com.fitbit.FitbitMobile":"Fitbit","com.google.android.apps.fitness":"Google Fit","com.ouraring.oura":"Oura","com.whoop.android":"WHOOP","com.withings.wiscale2":"Withings","com.huami.watch.hmwatchmanager":"Zepp","com.xiaomi.wearable":"Mi Fitness","fi.polar.polarflow":"Polar Flow","com.coros.coros":"COROS"};
const named=n=>APPS[n]||(n==="android"?"This phone":n);
function droidOf(r){const src={};for(const k in r.src||{}){src[k]={};for(const d in r.src[k])src[k][d]=r.src[k][d].map(named)}
  return {q:r.q||{},est:r.est||{},src,sleep:(r.sleep||[]).map(([g,s,e,n])=>[g,s,e,named(n),""]),miss:r.miss||[],from:r.from,at:r.at}}
// the last few days only: quick enough to run every minute while the app is on screen
async function live({days=3}){if(ios)fail("failed");return droidOf(await X("readAll",{days}))}

async function sync({days=30}){
  await available();const ok=await granted();if(!ios&&!ok.length)fail("auth");
  if(!ios){if(!hist)days=Math.min(days,30);return droidOf(await X("readAll",{days}))}
  const now=new Date(),from=new Date(now.getFullYear(),now.getMonth(),now.getDate()-days+1),miss=[],may=t=>ios||ok.includes(t);
  const read=(t,ex)=>H("readSamples",{dataType:t,startDate:new Date(from.getTime()-(ex||0)).toISOString(),endDate:now.toISOString(),limit:40000,ascending:true}).then(r=>r.samples||[]);
  const out={q:{},src:{},sleep:[],wo:[],from:from.getTime(),miss};let good=0;
  try{const t=await totals(days);out.q=t.q;out.est=t.est;if(t.part)miss.push("Resting energy");good++}catch(e){miss.push("Steps and energy")}
  if(may("sleep"))try{out.sleep=sleepOf(await read("sleep",432e5));good++}catch(e){miss.push("Sleep")}
  for(const [k,t,how] of POINTS)if(may(t))try{const r=byDay(await read(t),how);out.q[k]=r.q;out.src[k]=r.src;good++}catch(e){miss.push(t)}
  if(may("workouts"))try{const w=[];let anchor=null,g=0;do{const r=await H("queryWorkouts",{startDate:from.toISOString(),endDate:now.toISOString(),limit:200,ascending:true,...(anchor?{anchor}:{})});w.push(...(r.workouts||[]));anchor=r.anchor||null}while(anchor&&++g<20);
    const seen=new Set();w.forEach(x=>{const id=x.platformId||x.startDate+x.endDate;if(seen.has(id))return;seen.add(id);out.wo.push({t:String(x.workoutType||"Workout").replace(/([a-z])([A-Z])/g,"$1 $2").replace(/^./,c=>c.toUpperCase()),s:ms(x.startDate),e:ms(x.endDate),src:x.sourceName||x.sourceId||"",kcal:x.totalEnergyBurned||0,km:(x.totalDistance||0)/1000})});good++}catch(e){out.wo=[];miss.push("Workouts")}
  if(!good)fail("failed","nothing could be read");return out}

const CMD={
  async status(){await available();if(ios){try{return {ask:!!(await X("status",{})).ask}}catch(e){return {}}}return {ask:!(await granted()).length}},
  async authorize(){await available();const r=await H("requestAuthorization",{read:READ,write:[],requestHistoryAccess:!ios});if(!ios){hist=!!r.historyAccessAuthorized;if(!(r.readAuthorized||[]).length)fail("auth")}
    try{await X("startBackground",{ask:true})}catch(e){}return {}},
  sync,live,
  async cached(){const c=await X("cached",{});return ios||!c.q?c:droidOf(c)}, // readings saved by the last background sync
  async background(){return X("startBackground",{})},
  async settings(){if(!ios)await H("openHealthConnectSettings");return {}},
  async share({name,text}){const f=await N("Filesystem","writeFile",{path:name,data:text,directory:"CACHE",encoding:"utf8"});try{await N("Share","share",{title:name,files:[f.uri]});return {done:true}}catch(e){if(/cancel/i.test(e&&e.message||""))return {done:false};throw e}}
};
window.H12Native={os,ios,name:ios?"Apple Health":"Health Connect",hrv:ios?"SDNN":"RMSSD",
  call(cmd,a){const f=CMD[cmd];return f?Promise.resolve().then(()=>f(a||{})):Promise.reject({code:"failed",msg:cmd})},
  listen(changed){try{C.addListener("App","resume",changed);C.addListener("H12HealthSync","changed",changed);
    if(!ios)C.addListener("App","backButton",()=>{const s=document.querySelector("#sheet");if(s&&s.classList.contains("on"))closeSheet();else N("App","minimizeApp")})}catch(e){}},
  _:{sleepOf,byDay}};
})();
