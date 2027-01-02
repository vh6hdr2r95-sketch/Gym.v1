// Recovery screen in Progress, and the calorie balance card in Food. Sums live in energy.js, readings in health.js.
if(typeof window!=="undefined"&&window.H12&&window.HL&&window.Energy)(function(){
"use strict";
const {ui,$,esc,num,today,parseD,saveUI,DAYS,WEEKS}=window.H12,E=window.Energy,H=window.HealthData,K=window.HL._;
const {B,SG,hm,hs,clock,dn,n0,table,sheet,keepScroll}=K,shift=E.shift,days=()=>K.st.days,slept=H.slept;
const RC="#3f6fe0",AC="#d9822b",sg=v=>(v>0?"+":v<0?"−":"")+n0(Math.abs(v)),kc=v=>v==null?"–":n0(v)+" kcal";
const R=(k,t,c="",x="")=>`<button class="btn ${c}" data-hr="${k}" ${x}>${t}</button>`;

/* ---------- where a number came from ---------- */
const TAG={m:["Measured","ok"],i:["Imported","ok"],h:["By hand",""],e:["Estimated","est"],f:["Food log",""]};
const tag=k=>TAG[k]?`<span class="rtag ${TAG[k][1]}">${TAG[k][0]}</span>`:"";
const prov=(d,k)=>{const x=days()[d];if(!x)return "";if(k==="s")return x.s?x.s.o||(K.st.via==="native"?"m":"i"):"";return x[k]==null?"":x.o&&x.o[k]||(K.st.via==="native"?"m":"i")};

/* ---------- readings for one day ---------- */
let wc=null; // weights by day, rebuilt for each drawing
function weights(){if(wc)return wc;const m={},b=D("body").e;for(const d in days())if(days()[d].kg>0)m[d]=days()[d].kg;for(const d in b)if(b[d]>0)m[d]=+b[d];return wc={m,k:Object.keys(m).sort()}}
function profile(d=today()){const np=D("meta").np||{},w=weights();let x=null;for(const k of w.k){if(k>d)break;x=w.m[k]}if(x==null&&w.k.length)x=w.m[w.k[0]];return {w:x,h:+np.h||0,a:+np.a||0,sex:np.sex||"m",act:+np.act||0}}
const frac=()=>{const n=new Date();return Math.max(.01,(n.getHours()*60+n.getMinutes())/1440)};
let lc=null;function lifts(d){if(!lc){lc={};K.sessionTimes().forEach(x=>{const k=E.ymd(new Date(x.s));lc[k]=(lc[k]||0)+(x.e-x.s)/36e5})}return lc[d]||0}
// true when active energy came only from an iPhone: it covers walking, not lifting
const phoneOnly=d=>{const o=days()[d];if(!o||!(o.ae>0))return false;const k=((o.q&&o.q.ae)||[]).map(n=>(K.st.src[n]||{}).k);return !k.includes(0)&&(!!K.cfg().nowatch||(k.length>0&&k.every(x=>x===1)))};
const worn=(d,e)=>e.actBy==="data"&&!phoneOnly(d); // a watch or tracker measured this day
const energy=d=>E.dayEnergy(days()[d],profile(d),{frac:d===today()?frac():1,lifts:lifts(d),phone:phoneOnly(d)});
const intake=d=>{const k=totals(peekDay(d)).kcal;return k>0?k:null};
const fresh=()=>{wc=lc=null};
function est(){
  const t=today(),p=profile(),I={};let dev=[],act=[];
  for(let i=1;i<=28;i++){const d=shift(t,-i),k=intake(d);if(k!=null)I[d]=k;if(i<=14){const e=energy(d);if(e.act!=null)act.push(e.act);if(worn(d,e)&&e.total!=null)dev.push(e.total)}}
  const ad=E.adaptive(I,weights().m,t),now=energy(t),T=E.tdee({adapt:ad,wear:{n:dev.length,v:E.mean(dev)},p});
  return {p,now,ad,T,proj:E.project(now,p,{frac:frac(),usualAct:act.length>=3?E.mean(act):null,tdee:!worn(t,now)&&T?T.v:null}),bmr:E.bmr(p)}}
function balOf(d){if(d>=today())return null;const i=intake(d),e=energy(d).total;return i==null||e==null?null:i-e}
// 7-day averages for the training advice
function week(){fresh();const l=[];for(let i=1;i<=7;i++){const b=balOf(shift(today(),-i));if(b!=null)l.push(b)}const x=est();return {bal:l.length>=3?E.mean(l):null,tdee:x.T&&x.T.v,goal:(D("meta").cg||{}).goal}}

/* ---------- cards ---------- */
const bar=(p,c="var(--acc)")=>`<div class="bar" style="margin-top:8px"><span style="width:${Math.min(100,Math.max(0,p*100))}%;background:${c}"></span></div>`;
const row=(l,v,t="",sub="",dot="")=>`<div class="rrow"><span>${dot?`<i style="background:${dot}"></i>`:""}${l}${sub?`<small>${sub}</small>`:""}</span>${t}<b>${v}</b></div>`;
function head(){
  const st=K.st,on=K.connected(),er=K.err(),any=Object.keys(st.days).length;
  const last=st.last?`${dn(E.ymd(new Date(st.last)))}, ${clock(st.last)}`:"";
  return `<section class="hero"><div class="cth"><div class="blk">HEALTH & RECOVERY</div><span class="hstat" data-hst>${K.native?K.statHTML():on?K.statHTML():any?"By hand":"Not connected"}</span></div>
  <h2 style="font-size:24px">${parseD(today()).toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long"})}</h2>
  <p class="mut" style="margin:4px 0 10px;font-size:13px">${last?`Last successful sync: <b style="color:var(--ink)">${last}</b>`:K.andWeb?"This web version uses readings you enter by hand.":"Nothing synced yet. You can connect, or enter readings by hand."}</p>
  ${er?`<p class="verdict" role="alert">${esc(er)}</p>`:""}${on?`<div class="cacts">${K.syncBtn()}${B("man","Enter by hand")}</div>`:K.connBtn()}${!K.native&&!K.andWeb&&on&&!K.cloud()?`<div style="margin-top:6px">${B("cloud","Set up automatic sync","sm")}</div>`:""}</section>`}
function stepCard(){
  const t=today(),o=days()[t]||{},g=K.goalOf(t),s=o.st,p=s!=null?s/g:0;
  return `<section class="card hgap"><div class="cth"><h3>Steps</h3>${tag(prov(t,"st"))}</div><div class="rbig"><b>${s==null?"–":n0(s)}</b><span>of ${n0(g)}${s!=null?` · ${Math.floor(p*100)}%`:""}</span></div>${bar(p)}
  <div class="rfoot"><span>${o.km!=null?`<b>${o.km.toFixed(2)} km</b> walked ${tag(prov(t,"km"))}`:"No distance today"}</span>${R("goals","Edit goals","sm ghost")}</div></section>`}
function sleepCard(){
  const t=today(),s=days()[t]&&days()[t].s,g=K.cfg().sleep;
  if(!s)return `<section class="card hgap"><div class="cth"><h3>Sleep</h3></div><div class="rbig"><b>–</b><span>of ${hm(g)}</span></div>${bar(0)}<div class="rfoot"><span>No sleep recorded for last night</span>${B("man","Add","sm ghost")}</div></section>`;
  const v=slept(s),ks=["d","c","r","w","u"].filter(k=>s[k]),stg=ks.some(k=>"dcr".includes(k));
  return `<section class="card hgap"><div class="cth"><h3>Sleep</h3>${tag(prov(t,"s"))}</div><div class="rbig"><b>${Math.floor(v/60)}<small>h</small> ${v%60}<small>m</small></b><span>of ${hm(g)} · ${Math.round(v/g*100)}%</span></div>${bar(v/g)}
  ${stg?`<div class="hstack" style="margin-top:14px" role="img" aria-label="${ks.map(k=>SG[k][0]+" "+hm(s[k])).join(", ")}">${ks.map(k=>`<i style="flex:${s[k]};background:${SG[k][1]}"></i>`).join("")}</div><div class="rstg">${ks.map(k=>`<div><span><i style="background:${SG[k][1]}"></i>${SG[k][0]}</span><b>${hs(s[k])}</b></div>`).join("")}</div>`:`<p class="mut" style="font-size:12.5px;margin:8px 0 0">No sleep stages for this night. They need a watch or tracker.</p>`}</section>`}
const waterCard=()=>{const d=peekDay(today());return waterHTML(today(),d?d.w:0,goals().w||3000)};
function vital(k,n){const l=K.latest(k);if(!l)return `<div class="tile"><span>${n}</span><b>–</b><span>No readings yet</span></div>`;
  const b=H.baseline(days(),l.d,k),cmp=b&&b.m?`${b.z>=1?"Above":b.z<=-1?"Below":"Within"} your normal (${Math.round(b.m)})`:"Needs 7 days to compare";
  return `<div class="tile"><span>${n}</span><b>${Math.round(l.v)}<small> ${k==="rhr"?"bpm":"ms"}</small></b><span>${cmp}<br>${l.d===today()?"Today":dn(l.d)} ${K.stale(k,l.d)?K.oldTag:tag(prov(l.d,k))}</span></div>`}
function energyCard(x){
  const {now,proj,T,p,bmr}=x;
  if(now.rest==null&&now.act==null)return `<section class="card hgap"><h3>Energy burned</h3><p class="mut">${p.w?"Add your height, age and sex to estimate this, or connect a phone or watch that records it.":"Log a weigh-in on the Body tab, then add your height, age and sex. Or connect a phone or watch that records it."}</p>${R("prof","Add my details","acc")}</section>`;
  const by=(k,m)=>k==="data"?prov(today(),m):k==="est"?"e":"",full=Math.max(proj?proj.total:0,(now.rest||0)+(now.act||0),1),rm=now.act==null?"No steps, workouts or watch data today":now.parts[0]==="measured"&&now.actBy==="data"?phoneOnly(today())?"Measured by your phone":"Includes walking and workouts":"From "+now.parts.filter(x=>x!=="measured").join(" and ");
  return `<section class="card hgap"><div class="cth"><h3>Energy burned</h3><span class="mut">so far today</span></div>
  <div class="rbig"><b>${n0((now.rest||0)+(now.act||0))}</b><span>kcal${proj?` of about ${n0(proj.total)} by midnight`:""}</span></div>
  <div class="hstack rstack" role="img" aria-label="Resting ${now.rest||0}, active ${now.act||0} kilocalories so far"><i style="flex:${now.rest||0};background:${RC}"></i><i style="flex:${now.act||0};background:${AC}"></i><i style="flex:${Math.max(0,full-(now.rest||0)-(now.act||0))};background:var(--p3)"></i></div>
  ${row("Resting",kc(now.rest),tag(by(now.restBy,"be")),"",RC)}${row("Active",kc(now.act),tag(by(now.actBy,"ae")),rm,AC)}
  <div class="rsep"></div>${proj?row("Projected full day",kc(proj.total),tag("e"),proj.by==="tdee"?"Your usual day, as no watch has recorded today":proj.by==="history"?"So far, plus your usual rest of the day":proj.by==="formula"?"So far, plus a formula for the rest of the day":"So far, plus resting energy only"):""}
  ${T?row("Estimated TDEE",kc(T.v),tag("e"),T.t):row("Estimated TDEE","–","","Add your details to work this out")}
  <details class="tools"><summary>How this is worked out</summary><div class="rnote">${T?T.all.map(a=>row(a.k==="trend"?"From food and weight":a.k==="device"?"From phone or watch":"From formula",kc(a.v)+(a.k==="trend"?` ± ${n0(x.ad.err)}`:""))).join(""):""}
  ${x.ad.v?`<p>The food and weight figure uses ${x.ad.need.foods} logged days and ${x.ad.need.weighs} weigh-ins. You averaged ${n0(x.ad.eat)} kcal while your weight moved ${sg(Math.round(x.ad.perWeek*100)/100)==="0"?"very little":`${x.ad.perWeek>0?"up":"down"} ${Math.abs(x.ad.perWeek).toFixed(2)} kg a week`}. Confidence: ${x.ad.conf}.</p>`
  :`<p>An estimate from your own food and weight trend appears after about 2 weeks: at least 6 weigh-ins and most days logged. So far: ${x.ad.need.weighs} weigh-in${x.ad.need.weighs===1?"":"s"}, ${x.ad.need.foods} full food day${x.ad.need.foods===1?"":"s"}${x.ad.noisy?". Your weight has varied too much for a fair estimate yet":""}.</p>`}
  <p>When your phone or watch gives active energy, steps and workouts are not added on top. When it doesn’t, active energy is estimated from steps and the time you spend lifting. Finish your workouts in Train so that time counts.</p><p>An iPhone by itself misses lifting. On days with no watch, the full-day figure uses your TDEE instead.</p>${bmr?"":"<p>Resting energy needs your height, age and sex.</p>"}</div>${R("prof","Edit my details","sm")}</details></section>`}
const word=v=>v<0?"deficit":v>0?"surplus":"even";
function balanceCard(dt,x){
  const t=today(),isT=dt===t,g=goals(),ate=totals(peekDay(dt)).kcal,cg=D("meta").cg||{},T=x.T,rem=g.kcal-ate,over=rem<0,e=isT?x.now:energy(dt),burned=e.rest!=null?(e.rest||0)+(e.act||0):null;
  const cur=burned==null?null:ate-burned,full=isT?x.proj&&x.proj.total:burned,end=isT&&full!=null?Math.max(ate,g.kcal)-full:null,plan=T&&!g.unset?g.kcal-T.v:null;
  let h=`<section class="card hgap"><div class="cth"><h3>Calorie balance</h3><span class="mut">${cg.goal?E.GOALS[cg.goal].n:""}</span></div>`;
  if(g.unset)h+=`<div class="rbig"><b>${n0(ate)}</b><span>kcal eaten · no target set</span></div>`;
  else h+=`<div class="rbig"><b class="${over?"neg":""}">${n0(Math.abs(rem))}</b><span>kcal ${over?"over":"left of"} your ${n0(g.kcal)} target</span></div>${bar(ate/g.kcal,over?"var(--red)":"var(--acc)")}`;
  h+=`<div style="height:6px"></div>${row("Eaten",kc(ate),tag("f"))}${g.unset?"":row("Target intake",kc(g.kcal))}`;
  if(isT)h+=row("Burned so far",kc(burned),burned==null?"":tag(e.restBy==="data"&&e.actBy==="data"?prov(dt,"ae"):"e"))+row("Balance right now",cur==null?"–":sg(cur)+" kcal",cur==null?"":tag("e"),cur==null?"":"Eaten minus burned so far")
    +`<div class="rsep"></div>`+row("Burned by midnight",kc(full),full==null?"":tag("e"),"Projected")+row("Balance by midnight",end==null?"–":sg(end)+" kcal",end==null?"":tag("e"),end==null?"":`If you ${ate>=g.kcal?"stop eating now":"eat up to your target"}: ${word(end)}`);
  else h+=row("Burned",kc(burned),burned==null?"":tag(e.restBy==="data"&&e.actBy==="data"?prov(dt,"ae"):"e"))+row("Balance",cur==null||!ate?"–":sg(cur)+" kcal","",cur==null||!ate?(ate?"":"No food logged"):word(cur));
  if(plan!=null)h+=row(plan<0?"Planned deficit":plan>0?"Planned surplus":"Planned balance",sg(plan)+" kcal","","Target minus estimated TDEE");
  if(isT&&cg.goal&&cg.type!=="kcal"&&T&&cg.tdee&&Math.abs(T.v-cg.tdee)>=100){const n=E.target(cg.goal,cg.type,cg.v,T.v,x.p);if(n&&Math.abs(n.kcal-g.kcal)>=50)h+=`<div class="verdict">Your TDEE estimate is now ${n0(T.v)} kcal (it was ${n0(cg.tdee)}). The same goal would make your target ${n0(n.kcal)}. Nothing changes unless you save it.<div class="cacts" style="margin-top:8px">${R("goal","Review","sm acc")}${R("keep","Keep "+n0(g.kcal),"sm ghost")}</div></div>`}
  return h+`<div class="cacts" style="margin-top:10px">${R("goal",cg.goal?"Change goal":"Set a goal","sm")}${burned==null?R("prof","Add my details","sm ghost"):""}</div></section>`}

/* ---------- history ---------- */
const stepsOf=d=>days()[d]&&days()[d].st!=null?days()[d].st:null,sleepOf=d=>days()[d]?slept(days()[d].s):null,burnOf=d=>d<today()?energy(d).total:null;
const HIST=[["st","Steps",stepsOf,n0,""],["sl","Sleep",sleepOf,v=>hm(v),""],["wa","Water",d=>{const x=peekDay(d);return x&&x.w>0?x.w/1000:null},v=>String(Math.round(v*100)/100)," L"],["en","Energy burned",burnOf,n0," kcal"],["in","Calories eaten",d=>d<today()?intake(d):null,n0," kcal"],["ba","Calorie balance",balOf,sg," kcal"],["kg","Body weight",d=>weights().m[d]??null,v=>(Math.round(v*10)/10).toFixed(1)," kg"]];
function nice(m){const p=10**Math.floor(Math.log10(m||1));return [1,1.5,2,3,4,5,8,10].map(x=>x*p).find(x=>x>=m)||m}
function plot(k,l,f,un,mode){
  const X0=k==="kg"?36:40,Wd=320,Ht=130,vs=l.flatMap(o=>[o.v,o.avg]).filter(v=>v!=null);let lo=0,hi;
  if(k==="kg"){lo=Math.min(...vs);hi=Math.max(...vs);const p=Math.max(.4,(hi-lo)*.15);lo-=p;hi+=p}else if(k==="ba"){const m=nice(Math.max(100,...vs.map(Math.abs)));lo=-m;hi=m}else if(k==="sl")hi=Math.ceil(Math.max(60,...vs)/120)*120;else hi=nice(Math.max(1,...vs));
  const gw=(Wd-X0)/l.length,x=i=>X0+(i+.5)*gw,y=v=>6+(hi-v)/(hi-lo)*(Ht-10),bw=Math.min(22,gw-2),ax=v=>k==="sl"?Math.round(v/60)+"h":k==="kg"||k==="wa"?v.toFixed(1):Math.abs(v)>=1e4?Math.round(v/1000)+"k":k==="ba"?sg(Math.round(v)):n0(v);
  let g=[lo,(lo+hi)/2,hi].map(v=>`<line x1="${X0}" x2="${Wd}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${X0-5}" y="${y(v)+(v===hi?7:3.5)}" text-anchor="end" font-size="10" fill="var(--mut)">${ax(v)}</text>`).join("");
  const mo=(o,s)=>parseD(o.d).toLocaleDateString(undefined,s),lab=o=>mode==="d"?String(+o.d.slice(8)):mode==="w"?`${+o.d.slice(8)}/${+o.d.slice(5,7)}`:mo(o,{month:"narrow"}),name=o=>mode==="d"?dn(o.d):mode==="w"?`Week of ${mo(o,{day:"numeric",month:"short"})}`:mo(o,{month:"long",year:"numeric"});
  const ev=mode==="d"?2:mode==="w"?3:1;let line="",pen=false;
  l.forEach((o,i)=>{let b="";const e=k==="en"&&mode==="d"&&o.v!=null?energy(o.d):null;
    if(o.v!=null){if(k==="kg")b=`<circle cx="${x(i)}" cy="${y(o.v)}" r="4" fill="var(--acc)" stroke="var(--p1)" stroke-width="2"/>`;
      else if(k==="ba"){const a=y(Math.max(0,o.v)),z=y(Math.min(0,o.v));b=`<rect x="${x(i)-bw/2}" y="${a}" width="${bw}" height="${Math.max(1,z-a)}" rx="3" fill="${o.v<0?RC:AC}"/>`}
      else if(e){const m=y(e.rest);b=`<g ${e.actBy!=="data"||e.restBy!=="data"?'opacity=".6"':""}><rect x="${x(i)-bw/2}" y="${m}" width="${bw}" height="${y(0)-m}" fill="${RC}"/><rect x="${x(i)-bw/2}" y="${y(o.v)}" width="${bw}" height="${Math.max(0,m-y(o.v)-2)}" rx="3" fill="${AC}"/></g>`}
      else b=`<rect x="${x(i)-bw/2}" y="${y(o.v)}" width="${bw}" height="${Math.max(1,y(0)-y(o.v))}" rx="${Math.min(4,bw/3)}" fill="${k==="sl"?SG.c[1]:k==="en"?AC:k==="wa"?"var(--blue)":"#7f9f3f"}"/>`}
    const tip=o.v==null?name(o)+": no data":`${name(o)}: ${f(o.v)}${un}${mode!=="d"?` a day (${o.n} day${o.n===1?"":"s"})`:""}${e?` · resting ${n0(e.rest)}, active ${n0(e.act)}`:""}${o.avg!=null?` · 7-day average ${f(o.avg)}`:""}`;
    g+=`<g data-tip="${esc(tip)}"><rect x="${x(i)-gw/2}" y="0" width="${gw}" height="${Ht+18}" fill="transparent"/>${b}</g>`;
    if((l.length-1-i)%ev===0)g+=`<text x="${x(i)}" y="${Ht+13}" text-anchor="middle" font-size="10" fill="var(--mut)">${lab(o)}</text>`;
    if(o.avg!=null){line+=(pen?"L":"M")+x(i).toFixed(1)+" "+y(o.avg).toFixed(1);pen=true}else pen=false});
  if(line)g+=`<path d="${line}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>`;
  return {svg:`<svg class="chart" viewBox="0 0 ${Wd} ${Ht+18}" role="img" aria-label="${mode==="d"?"Daily":mode==="w"?"Weekly":"Monthly"} history">${g}</svg>`,name}}
function history(){
  const mode=ui.rhv||"d",end=today();
  let h=`<h3 class="blockh">History</h3><div class="seg" role="group">${[["d","Daily"],["w","Weekly"],["m","Monthly"]].map(([v,t])=>`<button data-hr="rhv" data-v="${v}" aria-pressed="${v===mode}">${t}</button>`).join("")}</div>`;
  HIST.forEach(([k,n,get,f,un])=>{const l=mode==="d"?E.rolling(get,end,14):E.buckets(get,end,mode,12),has=l.filter(o=>o.v!=null),r=E.rolling(get,k==="st"||k==="sl"||k==="kg"?end:shift(end,-1),1)[0].avg;
    const c=has.length?plot(k,l,f,un,mode):null;
    h+=`<section class="card rhist"><details><summary><span>${n}</span><b>${r!=null?f(r)+un:has.length?f(has[has.length-1].v)+un:"–"}</b><small>${r!=null?"7-day average":has.length?"Latest":"No data yet"}</small></summary>${c?`${c.svg}<div class="hkey">${k==="en"&&mode==="d"?`<span><i style="background:${RC}"></i>Resting</span><span><i style="background:${AC}"></i>Active</span><span>Faded = estimated</span>`:k==="ba"?`<span><i style="background:${RC}"></i>Deficit</span><span><i style="background:${AC}"></i>Surplus</span>`:""}${mode==="d"?`<span><i class="ln"></i>7-day average</span>`:"<span>Average per day</span>"}</div><p class="htip" aria-live="polite">Tap the chart for a day’s numbers.</p>${table([mode==="d"?"Day":mode==="w"?"Week":"Month",n,mode==="d"?"7-day avg":"Days"],has.slice().reverse().map(o=>[c.name(o),f(o.v)+un,mode==="d"?(o.avg!=null?f(o.avg):"–"):o.n]))}`:`<p class="mut" style="margin:8px 0 0">${k==="in"||k==="ba"?"Log food for a full day to start this chart. Today is added once it’s over.":k==="wa"?"Log water in Food to start this chart.":k==="kg"?"Log a weigh-in on the Body tab.":"Sync or enter a reading to start this chart."}</p>`}</details></section>`});
  return h}

function view(){
  fresh();const x=est();
  return head()+K.readyCard()+stepCard()+sleepCard()+waterCard()+`<div class="hmet">${vital("rhr","Resting heart rate")}${K.cfg().nowatch&&(!K.latest("hrv")||K.stale("hrv",K.latest("hrv").d))?"":vital("hrv",`HRV (${K.hrvKind})`)}${K.latest("hr")?vital("hr","Heart rate"):""}</div>`+energyCard(x)+balanceCard(today(),x)+history()
  +`<p class="mut rlegend">${tag("m")} read by your phone or watch. ${tag("i")} from a Shortcut or export file. ${tag("h")} typed in by you. ${tag("e")} worked out by this app. Missing readings show as “–” and are never filled in. ${K.cloud()?"Synced readings pass through your private GitHub repository, which is cleared after each sync.":"Everything stays on this phone."} This isn’t medical advice.</p>`}
function food(dt){if(dt>today())return "";try{fresh();return balanceCard(dt,est())}catch(e){return ""}}

/* ---------- sheets ---------- */
const inp=(id,l,v,m="decimal",x="")=>`<label class="field"><span>${l}</span><input id="${id}" inputmode="${m}" value="${esc(v??"")}" ${x}></label>`;
function manual(d=today()){
  const o=days()[d]||{},own=k=>o[k]==null||prov(d,k)==="h",sOwn=!o.s||prov(d,"s")==="h",two=t=>{const x=new Date(t);return String(x.getHours()).padStart(2,"0")+":"+String(x.getMinutes()).padStart(2,"0")};
  const F=(k,l,m)=>own(k)?inp("rm_"+k,l,o[k],m):inp("rm_"+k,l+" · synced",o[k],m,"disabled");
  sheet(`<h3>Enter by hand</h3><p class="mut" style="margin:0 0 4px">Leave anything you don’t have blank. A synced reading always replaces a typed one.</p>
  <label class="field"><span>Day</span><input id="rm_day" type="date" value="${d}" max="${today()}" min="${shift(today(),-365)}"></label>
  <div class="fgrid">${F("st","Steps","numeric")}${F("km","Distance walked, km")}</div>
  ${sOwn?`<div class="fgrid"><label class="field"><span>Fell asleep</span><input id="rm_b" type="time" value="${o.s?two(o.s.b):""}"></label><label class="field"><span>Woke up on this day</span><input id="rm_e" type="time" value="${o.s?two(o.s.e):""}"></label></div>`:`<p class="mut">Sleep: ${hm(slept(o.s))}, synced.</p>`}
  <div class="fgrid">${F("rhr","Resting heart rate, bpm","numeric")}${F("hrv","HRV, ms","numeric")}</div><p class="mut" style="font-size:12.5px;margin:2px 0 8px">No watch? Before you get up, count your pulse for 60 seconds. That’s your resting heart rate.</p>
  ${inp("rm_kg","Body weight, kg · saved to Body",D("body").e[d])}${R("mansave","Save","acc cbig")}`)}
const LIM={st:[0,200000],km:[0,300],rhr:[20,200],hrv:[1,400]};
function saveManual(){
  const d=$("#rm_day").value;if(!/^\d{4}-\d\d-\d\d$/.test(d)||d>today()){toast("Choose today or an earlier day");return}
  const set={};for(const k in LIM){const el=$("#rm_"+k);if(!el||el.disabled)continue;const t=el.value.trim().replace(/(\d),(\d{3})\b/g,"$1$2");if(!t){set[k]=null;continue}const v=num(t);if(v==null||v<LIM[k][0]||v>LIM[k][1]){toast(`${el.previousElementSibling.textContent}: enter ${LIM[k][0]} to ${n0(LIM[k][1])}`);el.focus();return}set[k]=k==="km"?Math.round(v*100)/100:Math.round(v)}
  let sl;const a=$("#rm_b"),b=$("#rm_e");if(a&&b){if(!a.value&&!b.value)sl=null;else if(!a.value||!b.value){toast("Enter both sleep times");return}else{const p=t=>t.split(":").map(Number),w=parseD(d),z=parseD(d);w.setHours(...p(b.value));z.setHours(...p(a.value));if(z>=w)z.setDate(z.getDate()-1);const m=Math.round((w-z)/6e4);if(m>960){toast("That’s more than 16 hours. Check the times");return}sl={a:m,u:m,b:z.getTime(),e:w.getTime(),src:"Entered by hand",o:"h"}}}
  const wt=$("#rm_kg").value.trim();let kg=null;if(wt){kg=num(wt);if(kg==null||kg<25||kg>400){toast("Body weight: enter 25 to 400 kg");$("#rm_kg").focus();return}}
  const st=K.st,o=st.days[d]=st.days[d]||{};
  for(const k in set){if(set[k]==null){if(o[k]!=null){delete o[k];if(o.o)delete o.o[k];if(o.q)delete o.q[k]}}else{o[k]=set[k];(o.o=o.o||{})[k]="h";(o.q=o.q||{})[k]=["Entered by hand"]}}
  if(sl===null){delete o.s;delete st.seg[d]}else if(sl){o.s=sl;delete st.seg[d]}
  if(o.st!=null&&!o.g)o.g=K.goalOf(d);if(!Object.keys(o).length)delete st.days[d];
  if(kg!=null&&D("body").e[d]!==kg){D("body").e[d]=Math.round(kg*10)/10;touch("body")}
  if(K.save()){closeSheet();keepScroll();toast("Saved")}}
function details(){const n=D("meta").np||{};sheet(`<h3>My details</h3><p class="mut" style="margin:0 0 4px">Used to estimate resting energy and TDEE. Your weight comes from the Body tab.</p><div class="fgrid">${inp("rp_h","Height, cm",n.h||"","numeric")}${inp("rp_a","Age",n.a||"","numeric")}</div>
  <label class="field"><span>Sex, for the formula</span><select id="rp_s"><option value="m" ${n.sex!=="f"?"selected":""}>Male</option><option value="f" ${n.sex==="f"?"selected":""}>Female</option></select></label>
  <label class="field"><span>Activity, including your workouts</span><select id="rp_x">${[[1.375,"Desk job, 5 workouts a week"],[1.55,"On my feet at work, 5 workouts a week"],[1.725,"Physical job, 5 workouts + sport"]].map(([v,l])=>`<option value="${v}" ${+(n.act||1.55)===v?"selected":""}>${l}</option>`).join("")}</select></label>${R("profsave","Save","acc cbig")}`)}
// goal sheet: nothing is saved until the button is tapped
let gs=null;
function goalSheet(){const c=D("meta").cg||{};gs={goal:c.goal||"maint",type:c.type==="delta"?c.v<0?"def":"sur":c.type||"preset",v:c.type==="delta"?Math.abs(c.v):c.type==="kcal"?c.v:""};fresh();gs.x=est();drawGoal()}
function calcGoal(){const T=gs.x.T,v=num(gs.v);if(gs.type==="kcal")return v>0?E.target(gs.goal,"kcal",v,T&&T.v,gs.x.p):null;if(!T)return null;if(gs.type==="preset")return E.target(gs.goal,"preset",0,T.v,gs.x.p);return v>=0&&v!=null?E.target(gs.goal,"delta",gs.type==="def"?-v:v,T.v,gs.x.p):null}
function goalOut(){const r=calcGoal(),T=gs.x.T;if(!r)return !T&&gs.type!=="kcal"?`<p class="verdict">This needs a TDEE estimate. ${R("prof","Add my details","sm")} Or choose Calories and type your own.</p>`:`<p class="mut">Type a number to see your target.</p>`;
  const g=goals(),m=E.macros(r.kcal,g,gs.x.p.w,gs.goal),big=T&&r.delta<-.25*T.v;
  return `<div class="verdict"><b style="font-size:17px">${n0(r.kcal)} kcal a day</b>${r.delta!=null?`<br>${r.delta===0?"Level with":n0(Math.abs(r.delta))+(r.delta<0?" under":" over")} your estimated TDEE of ${n0(T.v)}`:""}<br><span class="mut">Protein ${m.p} g · carbs ${m.c} g · fat ${m.f} g</span>${g.unset?"":`<br><span class="mut">Now: ${n0(g.kcal)} kcal, ${g.p} / ${g.c} / ${g.f} g</span>`}</div>${r.delta!=null&&(gs.goal==="bulk"&&r.delta<0||gs.goal==="cut"&&r.delta>0)?`<p class="verdict" style="color:var(--amb)">That’s a ${word(r.delta)}, which doesn’t match ${E.GOALS[gs.goal].n.toLowerCase()}.</p>`:""}${r.raised?`<p class="mut">Raised to ${n0(r.kcal)}, the lowest target this app suggests.</p>`:""}${r.low?`<p class="verdict" style="color:var(--amb)">That’s below ${n0(E.floorOf(gs.x.p))} kcal, which is hard to train and recover on. Choose more, or check with a doctor or dietitian first.</p>`:big?`<p class="verdict" style="color:var(--amb)">That’s a deficit of more than 25%. Expect slower recovery and some muscle loss. A smaller one is easier to keep.</p>`:""}`}
function drawGoal(){const ty=[["preset","Suggested"],["def","Deficit"],["sur","Surplus"],["kcal","Calories"]];
  sheet(`<h3>Calorie goal</h3>${Object.keys(E.GOALS).map(k=>`<button class="opt" data-hr="gg" data-v="${k}" aria-pressed="${gs.goal===k}">${E.GOALS[k].n}</button>`).join("")}<div class="fsec">How to set the target</div><div class="seg" role="group">${ty.map(([v,t])=>`<button data-hr="gt" data-v="${v}" aria-pressed="${gs.type===v}">${t}</button>`).join("")}</div>
  ${gs.type==="preset"?"":inp("rg_v",gs.type==="kcal"?"Calories a day":gs.type==="def"?"Eat this many kcal under TDEE":"Eat this many kcal over TDEE",gs.v,"numeric")}<div id="rg_o">${goalOut()}</div>${R("gsave","Save this target","acc cbig")}<p class="mut" style="font-size:12.5px">Your Food goals change only when you save. Protein and fat stay the same where they can.</p>`)}
function saveGoal(){const r=calcGoal();if(!r){toast("Finish the target first");return}if(r.kcal<1000||r.kcal>8000){toast("Choose a target from 1,000 to 8,000 kcal");return}
  const m=D("meta"),g=goals(),mc=E.macros(r.kcal,g,gs.x.p.w,gs.goal),t=gs.type;m.ng={kcal:r.kcal,...mc,w:g.w||3000};
  m.cg={goal:gs.goal,type:t==="def"||t==="sur"?"delta":t,v:t==="def"?-num(gs.v):t==="preset"?0:num(gs.v),tdee:gs.x.T?gs.x.T.v:0};touch("meta");closeSheet();keepScroll();toast("Target saved")}

document.addEventListener("click",e=>{
  const h=e.target.closest('[data-hl="man"]');if(h){manual();return}
  const b=e.target.closest("[data-hr]");if(!b)return;const k=b.dataset.hr,v=b.dataset.v;
  if(k==="rhv"){ui.rhv=v;saveUI();keepScroll()}
  else if(k==="mansave")saveManual();else if(k==="prof")details();else if(k==="goal")goalSheet();else if(k==="gsave")saveGoal();
  else if(k==="gg"){gs.goal=v;drawGoal()}else if(k==="gt"){if(gs.type!==v){if(v==="kcal"||gs.type==="kcal")gs.v="";gs.type=v}drawGoal()}
  else if(k==="keep"){const x=est();D("meta").cg.tdee=x.T.v;touch("meta");keepScroll()}
  else if(k==="profsave"){const h=num($("#rp_h").value),a=num($("#rp_a").value);if(!(h>120&&h<230)){toast("Enter your height in cm");return}if(!(a>13&&a<110)){toast("Enter your age");return}const m=D("meta");m.np={...(m.np||{}),h,a,sex:$("#rp_s").value,act:+$("#rp_x").value};touch("meta");closeSheet();keepScroll();toast("Details saved")}
  else if(k==="goals"){const c=K.cfg();sheet(`<h3>Daily goals</h3><div class="fgrid">${K.field("Steps, training days","goalT","text",c.goalT,'inputmode="numeric"')}${K.field("Steps, rest days","goalR","text",c.goalR,'inputmode="numeric"')}</div>${K.field("Sleep, hours","sleep","text",Math.round(c.sleep/6)/10,'inputmode="decimal"')}<button class="btn acc cbig" data-act="close">Done</button>`)}
});
document.addEventListener("input",e=>{if(e.target.id==="rg_v"&&gs){gs.v=e.target.value;$("#rg_o").innerHTML=goalOut()}});
document.addEventListener("change",e=>{if(e.target.id==="rm_day"){const d=e.target.value;if(d&&d<=today())manual(d)}});

const css=document.createElement("style");css.textContent=`.rtag{flex:none;font:600 10.5px/1.5 Inter,sans-serif!important;color:var(--mut)!important;border:1px solid var(--line);border-radius:6px;padding:0 5px;white-space:nowrap;display:inline-block}.rtag.ok{color:var(--acc2)!important}.rtag.est{border-style:dashed;border-color:var(--mut)}
.rbig{display:flex;align-items:baseline;flex-wrap:wrap;gap:0 8px;margin-top:2px}.rbig b{font:800 40px/1.05 "Barlow Condensed",sans-serif}.rbig b.neg{color:var(--red)}.rbig small{font-size:20px;color:var(--mut)}.rbig span{font-size:13.5px;color:var(--mut)}
.rfoot{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:8px;font-size:13.5px}
.rrow{display:flex;align-items:center;gap:8px;padding:7px 0;font-size:14px}.rrow>span:first-child{flex:1}.rrow>b{white-space:nowrap;font-variant-numeric:tabular-nums}.rrow i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:7px;vertical-align:-1px}.rrow small{display:block;font-size:12px;line-height:1.3;color:var(--mut)}
.rsep{border-top:1px solid var(--line);margin:4px 0}.rstack{height:14px;margin:10px 0 4px}.rstack i{min-width:0}.rnote p{font-size:13px;color:var(--mut);margin:6px 0 10px}
.rstg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 16px;font-size:13px}.rstg div{display:flex;justify-content:space-between;gap:6px}.rstg b,.rstg span{white-space:nowrap;flex:none}@media (max-width:350px){.rstg{gap:4px 10px;font-size:12px}}.field input::-webkit-calendar-picker-indicator{margin:0;padding:0;width:16px}.field input[type=time],.field input[type=date]{padding-left:8px;padding-right:4px;font-size:clamp(14px,4.2vw,16px)}.rstg i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:6px;vertical-align:-1px}
.rhist{margin-bottom:8px;padding:0 14px}.rhist>details>summary{display:grid;grid-template-columns:minmax(0,1fr) auto 14px;align-items:center;gap:0 8px;padding:12px 0;min-height:56px;cursor:pointer;list-style:none}.rhist>details>summary::-webkit-details-marker{display:none}.rhist>details>summary span{font-weight:600}.rhist>details>summary small{grid-column:1/3;font-size:12px;color:var(--mut)}.rhist>details>summary::after{content:"";grid-column:3;grid-row:1/3;width:7px;height:7px;border:solid var(--mut);border-width:0 2px 2px 0;transform:rotate(45deg)}.rhist>details[open]>summary::after{transform:rotate(-135deg)}.rhist>details[open]{padding-bottom:12px}
.hkey i.ln{height:2px;width:16px;border-radius:1px;background:var(--ink);vertical-align:3px}.rlegend{font-size:12px;line-height:1.7;margin:14px 2px}.hmet .tile{overflow-wrap:anywhere}`;document.head.append(css);
window.HR={view,food,week,_:{est,energy,balOf,profile}};
if(ui.tab==="prog"||ui.tab==="food")render();
})();
