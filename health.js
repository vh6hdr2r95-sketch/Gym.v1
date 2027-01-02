// Apple Health and Health Connect for Hypertrophy 12. Everything here runs and stays on the phone: nothing is sent anywhere.
// Part 1 (HealthData) reads the Shortcut's text and Apple's export file, and works out daily totals without double counting.
// Part 2 draws the Sleep, Steps and Health screens inside the Progress tab.
(function(root){
"use strict";
/* ================= PART 1: DATA ================= */
const DAYMS=864e5,p2=n=>String(n).padStart(2,"0"),ymd=d=>d.getFullYear()+"-"+p2(d.getMonth()+1)+"-"+p2(d.getDate());
const shift=(s,n)=>{const [y,m,d]=s.split("-").map(Number);return ymd(new Date(y,m-1,d+n))};
const rnd=(x,k)=>Math.round(x*k)/k;
// k: "sum" adds up over a day, "avg" averages, "last"/"first" take one reading
const METRICS={
  st:{n:"Steps",k:"sum",u:"",d:0,xml:"StepCount",a:["steps","step","stepcount"]},
  km:{n:"Walking + running distance",k:"sum",u:"km",d:2,xml:"DistanceWalkingRunning",a:["distance","walkingrunningdistance","walkingdistance"]},
  ae:{n:"Active energy",k:"sum",u:"kcal",d:0,xml:"ActiveEnergyBurned",a:["active","activeenergy","activecalories"]},
  be:{n:"Resting energy",k:"sum",u:"kcal",d:0,xml:"BasalEnergyBurned",a:["restingenergy","basal","basalenergy","restingcalories"]},
  ex:{n:"Exercise minutes",k:"sum",u:"min",d:0,xml:"AppleExerciseTime",a:["exercise","exerciseminutes","exercisetime"]},
  rhr:{n:"Resting heart rate",k:"last",u:"bpm",d:0,xml:"RestingHeartRate",a:["restinghr","restingheartrate","rhr","resting"]},
  hr:{n:"Heart rate",k:"avg",u:"bpm",d:0,xml:"",a:["heartrate","heart","hr"]},
  hrv:{n:"Heart rate variability",k:"avg",u:"ms",d:0,xml:"HeartRateVariabilitySDNN",a:["hrv","heartratevariability"]},
  rr:{n:"Respiratory rate",k:"avg",u:"breaths/min",d:1,xml:"RespiratoryRate",a:["respiratory","respiratoryrate","breathing"]},
  ox:{n:"Blood oxygen",k:"avg",u:"%",d:0,xml:"OxygenSaturation",a:["oxygen","bloodoxygen","spo2","oxygensaturation"]},
  vo:{n:"VO₂ max",k:"last",u:"mL/kg/min",d:1,xml:"VO2Max",a:["vo2","vo2max","cardiofitness"]},
  kg:{n:"Body weight",k:"first",u:"kg",d:1,xml:"BodyMass",a:["weight","bodyweight","bodymass"]},
  bf:{n:"Body fat",k:"first",u:"%",d:1,xml:"BodyFatPercentage",a:["bodyfat","bodyfatpercentage"]}
};
const ALIAS={sleep:"sleep",sleepanalysis:"sleep",workouts:"wo",workout:"wo"},XMLT={};
Object.keys(METRICS).forEach(k=>{METRICS[k].a.forEach(a=>ALIAS[a]=k);if(METRICS[k].xml)XMLT["HKQuantityTypeIdentifier"+METRICS[k].xml]=k});
const LIMIT={st:200000,km:300,ae:15000,be:15000,ex:1440,rhr:[20,200],hr:[25,250],hrv:[1,400],rr:[3,60],ox:[50,100],vo:[8,100],kg:[25,400],bf:[2,75]};
const MON={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
// ISO dates first; also the plain dates Shortcuts writes when ISO isn't chosen ("20 Jan 2026 at 12:18 am")
function when(t){
  t=String(t||"").replace(/[\u202f\u00a0]/g," ").trim();let m=t.match(/^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d)(?:\.\d+)?)?\s*(Z|[+-]\d\d:?\d\d)?$/);
  if(m){if(!m[7])return new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5],+(m[6]||0)).getTime();
    const u=Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5],+(m[6]||0));if(m[7]==="Z")return u;const o=m[7].replace(":","");return u-(o[0]==="-"?-1:1)*(+o.slice(1,3)*60+ +o.slice(3,5))*6e4}
  if(m=t.match(/^(\d{4})-(\d\d)-(\d\d)$/))return new Date(+m[1],m[2]-1,+m[3]).getTime();
  let y,mo,d;
  if(m=t.match(/(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})/)){d=+m[1];mo=MON[m[2].toLowerCase()];y=+m[3]}
  else if(m=t.match(/([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/)){d=+m[2];mo=MON[m[1].toLowerCase()];y=+m[3]}
  else if(m=t.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4})/)){d=+m[1];mo=m[2]-1;y=+m[3];if(y<100)y+=2000;if(mo>11){const q=d;d=mo+1;mo=q-1}}
  else return NaN;
  if(mo==null)return NaN;const c=t.slice(m.index+m[0].length).match(/(\d{1,2})[:.](\d\d)(?:[:.](\d\d))?\s*([ap])?\.?m?/i);let h=0,mi=0,s=0;
  if(c){h=+c[1];mi=+c[2];s=+(c[3]||0);if(c[4])h=h%12+(/p/i.test(c[4])?12:0)}
  return new Date(y,mo,d,h,mi,s).getTime();
}
function numUnit(t){t=String(t||"").replace(/[\u202f\u00a0]/g," ").trim();const m=t.match(/^(-?[\d.,]+)\s*(.*)$/);if(!m)return null;let n=m[1];
  n=/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(n)?n.replace(/,/g,""):n.replace(",",".");n=parseFloat(n);return isFinite(n)?{n,u:m[2].trim().toLowerCase()}:null}
function convert(k,n,u){u=(u||"").toLowerCase();
  if(k==="ae"||k==="be"){if(/^kj|kilojoule/.test(u))return n/4.184;if(u==="cal"&&n>3e4)return n/1000;return n}
  if(k==="km"){if(/^mi/.test(u))return n*1.609344;if(u==="m"||/^met/.test(u))return n/1000;if(u==="ft")return n*.0003048;return n}
  if(k==="kg"){if(/^lb|pound/.test(u))return n*.45359237;if(/^st/.test(u))return n*6.35029;if(u==="g")return n/1000;return n}
  if(k==="ex"){if(/^h/.test(u))return n*60;if(/^s/.test(u))return n/60;return n}
  if((k==="ox"||k==="bf")&&n<=1)return n*100;return n}
const STAGE=t=>{t=String(t).toLowerCase();return /deep/.test(t)?"d":/rem/.test(t)?"r":/core/.test(t)?"c":/awake/.test(t)?"w":/in ?bed/.test(t)?"b":/asleep|sleep/.test(t)?"u":null};
const cleanSrc=s=>String(s||"").replace(/[\u202f\u00a0]/g," ").replace(/[’]/g,"'").trim()||"Unknown source";
const kindOf=(name,dev)=>/watch/i.test(name)||/watch/i.test(dev||"")?0:/iphone/i.test(name)||/iphone/i.test(dev||"")?1:2;

/* Collects samples. Daily totals are built minute by minute: for each minute only the best-ranked device counts,
   so steps recorded by both the Watch and the iPhone are counted once, and gaps are still filled by the other device. */
function Collector(){
  const sum={},pts={},sleep=[],wo=[],hr=[],kinds={},counts={},seen=new Set(),span={},names={};
  const note=(src,k,s)=>{const o=names[src]=names[src]||{last:0,m:{}};o.m[k]=(o.m[k]||0)+1;if(s>o.last)o.last=s};
  const c={kinds,counts,span,names,sleep,wo,hr,sum,pts,
    src(name,dev){const s=cleanSrc(name);const k=kindOf(s,dev);if(!(s in kinds)||k<kinds[s])kinds[s]=k;return s},
    // day + minute of day in local time, length in minutes
    addSum(k,day,min,len,v,src,ms){if(!(v>0)||!(len>=0)||len>1500)return;counts[k]=(counts[k]||0)+1;note(src,k,ms);
      const sp=span[k]=span[k]||[day,day];if(day<sp[0])sp[0]=day;if(day>sp[1])sp[1]=day;
      let end=min+len;const a=Math.floor(min),n=Math.max(1,Math.ceil(end-1e-9)-a);const whole=len>0?len:1;let D=null,cur=null;
      for(let i=0;i<n;i++){const m=a+i,off=Math.floor(m/1440),dd=off?shift(day,off):day;if(cur!==off){cur=off;const x=sum[k]=sum[k]||{},y=x[dd]=x[dd]||{};D=y[src]=y[src]||new Float32Array(1440)}
        const w=len>0?(Math.min(m+1,end)-Math.max(m,min))/whole:1;D[m-off*1440]+=v*w}},
    addPt(k,day,s,v,src){const L=LIMIT[k];if(!(v>=L[0]&&v<=L[1]))return;counts[k]=(counts[k]||0)+1;note(src,k,s);const sp=span[k]=span[k]||[day,day];if(day<sp[0])sp[0]=day;if(day>sp[1])sp[1]=day;
      const x=pts[k]=pts[k]||{},y=x[day]=x[day]||{},z=y[src]=y[src]||[0,0,v,s,v,s];z[0]+=v;z[1]++;if(s>=z[3]){z[2]=v;z[3]=s}if(s<z[5]){z[4]=v;z[5]=s}},
    addSleep(g,s,e,src){if(!g||!(e>s)||e-s>DAYMS)return;counts.sleep=(counts.sleep||0)+1;note(src,"sleep",e);sleep.push({g,s,e,src})},
    addWo(w){if(!(w.e>w.s)||w.e-w.s>DAYMS)return;counts.wo=(counts.wo||0)+1;note(w.src,"wo",w.e);wo.push(w)},
    addHr(s,v,src){if(!(v>=25&&v<=250))return;counts.hr=(counts.hr||0)+1;note(src,"hr",s);hr.push([s,v])},
    add(k,s,e,v,src){const id=k+s+"|"+e+"|"+v+"|"+src;if(seen.has(id))return;seen.add(id);const d=new Date(s),day=ymd(d);
      if(METRICS[k].k==="sum")c.addSum(k,day,d.getHours()*60+d.getMinutes()+d.getSeconds()/60,(e-s)/6e4,v,src,e);else c.addPt(k,day,s,v,src)}
  };return c}

const ORDER=(srcs,kinds,prio)=>[...srcs].sort((a,b)=>{const f=s=>{const i=(prio||[]).indexOf(s);return i<0?50+(kinds[s]??2):i};return f(a)-f(b)||(a<b?-1:1)});
// one night is filed under the day you wake up; anything ending after 6 pm belongs to the next morning
const nightOf=e=>{const d=new Date(e);return d.getHours()>=18?shift(ymd(d),1):ymd(d)};
function buildNight(list,kinds,prio){
  const by={};list.forEach(x=>(by[x.src]=by[x.src]||[]).push(x));
  const asleep=l=>l.some(x=>"dcru".includes(x.g)),staged=l=>l.some(x=>"dcr".includes(x.g));
  // one device per night: the best-ranked one with sleep stages, else the best-ranked one with any sleep
  const names=ORDER(Object.keys(by),kinds,prio),src=names.find(n=>staged(by[n]))||names.find(n=>asleep(by[n]));
  if(!src)return null;
  const pr={d:0,r:1,c:2,w:3,u:4},l=by[src].filter(x=>x.g!=="b").sort((a,b)=>pr[a.g]-pr[b.g]||a.s-b.s),out=[];
  // clip overlaps so no minute is counted twice
  l.forEach(x=>{let parts=[[x.s,x.e]];out.forEach(o=>{const nx=[];parts.forEach(([s,e])=>{if(o.e<=s||o.s>=e)nx.push([s,e]);else{if(o.s>s)nx.push([s,o.s]);if(o.e<e)nx.push([o.e,e])}});parts=nx});parts.forEach(([s,e])=>out.push({g:x.g,s,e}))});
  out.sort((a,b)=>a.s-b.s);
  // the longest stretch is the night, anything more than 3 h away from it is a nap
  const cl=[];out.forEach(x=>{const c=cl[cl.length-1];if(c&&x.s-c.e<=108e5){c.l.push(x);c.e=Math.max(c.e,x.e)}else cl.push({l:[x],s:x.s,e:x.e})});
  const slp=c=>c.l.reduce((t,x)=>t+(x.g==="w"?0:x.e-x.s),0);cl.sort((a,b)=>slp(b)-slp(a));const M=cl[0];
  let L=M.l;while(L.length&&L[0].g==="w")L=L.slice(1);while(L.length&&L[L.length-1].g==="w")L=L.slice(0,-1);if(!L.length)return null;
  const t={d:0,c:0,r:0,u:0,w:0};L.forEach(x=>t[x.g]+=(x.e-x.s)/6e4);const nap=cl.slice(1).reduce((a,c)=>a+slp(c),0)/6e4;
  const b=L[0].s,e=L[L.length-1].e;
  const seg=[];L.forEach(x=>{const s=Math.round((x.s-b)/6e4),q=Math.round((x.e-b)/6e4),z=seg[seg.length-1];if(q<=s)return;if(z&&z[0]===x.g&&s-z[2]<=1)z[2]=q;else seg.push([x.g,s,q])});
  const r={a:Math.round(t.d+t.c+t.r+t.u),b,e,src};["d","c","r","u","w"].forEach(k=>{if(t[k]>=.5)r[k]=Math.round(t[k])});if(nap>=10)r.nap=Math.round(nap);
  return {r,seg}}

// Merge collected samples into the saved store. partial=true: the oldest day may be cut off mid-day (Shortcut's "last N days").
// o.o[k] records how a reading arrived: "m" synced straight from the phone, "i" imported, "h" entered by hand. Synced and imported readings replace hand entries.
function commit(st,c,{partial=false,now=Date.now(),sessions=[],via="i"}={}){
  st.days=st.days||{};st.seg=st.seg||{};st.wo=st.wo||[];st.src=st.src||{};const prio=st.cfg&&st.cfg.prio,done={},off=new Set((st.cfg&&st.cfg.hide)||[]);
  const kinds={};Object.keys(st.src).forEach(s=>kinds[s]=st.src[s].k??2);Object.assign(kinds,c.kinds);
  const byHand=(d,k)=>{const x=st.days[d];return !!(x&&(k==="s"?x.s&&x.s.o==="h":x.o&&x.o[k]==="h"))};
  const day=d=>st.days[d]=st.days[d]||{},put=(d,k,v,srcs)=>{const o=day(d);o[k]=v;(o.q=o.q||{})[k]=srcs;(o.o=o.o||{})[k]=via;done[k]=(done[k]||0)+1};
  for(const k in c.sum){if(off.has(k))continue;const sp=c.span[k],M=METRICS[k];
    for(const d in c.sum[k]){const by=c.sum[k][d],names=ORDER(Object.keys(by),kinds,prio),used={};let t=0;
      for(let m=0;m<1440;m++)for(const n of names)if(by[n][m]>0){t+=by[n][m];used[n]=(used[n]||0)+by[n][m];break}
      if(!(t>0)||t>LIMIT[k])continue;t=rnd(t,M.d?100:1);const old=byHand(d,k)?null:st.days[d]&&st.days[d][k];
      if(partial&&d===sp[0]&&sp[0]<sp[1]){if(old==null||old>=t)continue} // possibly half a day: never replaces a fuller one
      if(d>sp[1])continue;
      put(d,k,t,Object.keys(used).sort((a,b)=>used[b]-used[a]).slice(0,3))}}
  for(const k in c.pts){if(off.has(k))continue;const sp=c.span[k],M=METRICS[k];
    for(const d in c.pts[k]){const by=c.pts[k][d],n=ORDER(Object.keys(by),kinds,prio)[0],z=by[n];
      if(partial&&d===sp[0]&&sp[0]<sp[1]&&M.k!=="last"&&st.days[d]&&st.days[d][k]!=null&&!byHand(d,k))continue;
      put(d,k,rnd(M.k==="avg"?z[0]/z[1]:M.k==="last"?z[2]:z[4],10),[n])}}
  if(!off.has("hr")&&c.hr.length){const by={};c.hr.forEach(([s,v])=>{const d=ymd(new Date(s)),x=by[d]=by[d]||[0,0];x[0]+=v;x[1]++});
    const ds=Object.keys(by).sort(),q=Object.keys(c.names).filter(n=>c.names[n].m.hr).slice(0,3);
    ds.forEach((d,i)=>{if(partial&&i===0&&ds.length>1&&st.days[d]&&st.days[d].hr!=null)return;put(d,"hr",rnd(by[d][0]/by[d][1],10),q)})}
  if(!off.has("sleep")){const nights={};c.sleep.forEach(x=>{const d=nightOf(x.e);(nights[d]=nights[d]||[]).push(x)});const ks=Object.keys(nights).sort();
    ks.forEach((d,i)=>{const n=buildNight(nights[d],kinds,prio);if(!n)return;const old=byHand(d,"s")?null:st.days[d]&&st.days[d].s;n.r.o=via;
      if(partial&&i===0&&ks.length>1){const f=((now-Math.min(...nights[d].map(x=>x.s)))%DAYMS)/DAYMS,cut=f>1-90/1440;if(old?old.a>=n.r.a:cut)return}
      day(d).s=n.r;st.seg[d]=n.seg;done.sleep=(done.sleep||0)+1})}
  if(!off.has("wo")){let added=0;c.wo.sort((a,b)=>(kinds[a.src]??2)-(kinds[b.src]??2)).forEach(w=>{
      const hs=c.hr.filter(h=>h[0]>=w.s&&h[0]<=w.e);if(w.ha==null&&hs.length>=3){w.ha=Math.round(hs.reduce((a,h)=>a+h[1],0)/hs.length);w.hx=Math.max(...hs.map(h=>h[1]))}
      const o=st.wo.find(x=>Math.min(x.e,w.e)-Math.max(x.s,w.s)>.5*Math.min(x.e-x.s,w.e-w.s));
      if(o){["kcal","km","ha","hx"].forEach(k=>{if(o[k]==null&&w[k]!=null)o[k]=w[k]});if(o.src===w.src){o.s=w.s;o.e=w.e;o.t=w.t}}else{st.wo.push(w);added++}});
    // heart rate samples also fill in workouts and app sessions imported earlier
    st.wo.forEach(w=>{if(w.ha==null&&c.hr.length){const hs=c.hr.filter(h=>h[0]>=w.s&&h[0]<=w.e);if(hs.length>=3){w.ha=Math.round(hs.reduce((a,h)=>a+h[1],0)/hs.length);w.hx=Math.round(Math.max(...hs.map(h=>h[1])))}}});
    st.wo.sort((a,b)=>b.s-a.s);st.wo.length=Math.min(st.wo.length,800);if(c.wo.length)done.wo=added||c.wo.length}
  for(const s in c.names){const o=st.src[s]=st.src[s]||{last:0,m:[]};o.k=kinds[s]??2;o.last=Math.max(o.last,c.names[s].last);o.m=[...new Set([...o.m,...Object.keys(c.names[s].m)])]}
  const ds=Object.keys(st.days).sort();while(ds.length>800)delete st.days[ds.shift()];
  const sg=Object.keys(st.seg).sort();while(sg.length>31)delete st.seg[sg.shift()];
  return done}

// Readings sent by the iPhone app. Apple Health has already merged the devices' daily totals, so they are stored as they are.
function commitNative(st,r,opt={}){
  const off=new Set((st.cfg&&st.cfg.hide)||[]),done={},c=Collector();
  for(const k in r.q||{}){const M=METRICS[k];if(!M||off.has(k))continue;const L=LIMIT[k];
    for(const d in r.q[k]){const v=r.q[k][d];if(typeof v!=="number"||!isFinite(v)||(Array.isArray(L)?v<L[0]||v>L[1]:v<=0||v>L))continue;
      const was=st.days[d]&&st.days[d].o&&st.days[d].o[k];if(k==="rhr"&&r.est&&r.est.rhr&&r.est.rhr[d]&&(was==="m"||was==="h"))continue; // an estimate never replaces a real reading
      const o=st.days[d]=st.days[d]||{};o[k]=rnd(v,M.k==="sum"?(M.d?100:1):10);const q=(r.src&&r.src[k]&&r.src[k][d])||[];(o.q=o.q||{})[k]=q.map(cleanSrc).slice(0,3);(o.o=o.o||{})[k]=r.est&&r.est[k]&&r.est[k][d]?"e":"m";done[k]=(done[k]||0)+1;
      q.forEach(n=>{const z=c.src(n),e=c.names[z]=c.names[z]||{last:0,m:{}};e.m[k]=1;const [y,m,dd]=d.split("-").map(Number),t=new Date(y,m-1,dd,12).getTime();if(t>e.last)e.last=t})}}
  (r.sleep||[]).forEach(([g,s,e,n,dev])=>c.addSleep(g,s,e,c.src(n,dev)));
  if(r.wo&&r.wo.length&&!off.has("wo")){st.wo=(st.wo||[]).filter(w=>w.s<r.from);r.wo.forEach(w=>{const x={t:w.t||"Workout",s:w.s,e:w.e,src:c.src(w.src,w.dev)};["kcal","km","ha","hx"].forEach(k=>{if(w[k]>0)x[k]=k==="km"?rnd(w[k],100):Math.round(w[k])});c.addWo(x)})}
  return {...done,...commit(st,c,{...opt,via:"m"})}}

// Text made by the Shortcut: "#steps" then values, start dates, end dates and sources, separated by lines holding only "="
function readText(txt){
  const c=Collector(),warn=[],empty=[],names=[];txt=String(txt||"").replace(/\r\n?|\u2028/g,"\n");
  const parts=txt.split(/^[ \t]*#[ \t]*/m).slice(1);
  if(!parts.length)return {c,warn,empty,names,ok:false};
  parts.forEach(p=>{const i=p.indexOf("\n"),head=(i<0?p:p.slice(0,i)).trim(),k=ALIAS[head.toLowerCase().replace(/[^a-z0-9]/g,"").replace(/₂/g,"2")];
    if(!k){warn.push(`“${head.slice(0,30)}” isn't a name this app knows`);return}
    names.push(k);const cols=(i<0?"":p.slice(i+1)).split(/^[ \t]*=+[ \t]*$/m).map(x=>{const l=x.split("\n").map(y=>y.trim());while(l.length&&!l[0])l.shift();while(l.length&&!l[l.length-1])l.pop();return l});
    const V=cols[0]||[],S=cols[1]||[],E=cols[2]||[],Q=cols[3]||[];
    if(!V.length&&!S.length){empty.push(k);return}
    const label=k==="sleep"?"Sleep":k==="wo"?"Workouts":k==="hr"?"Heart rate":METRICS[k].n;
    if(!S.length||V.length!==S.length){warn.push(`${label}: ${V.length} values but ${S.length} start dates, so it was skipped`);return}
    let bad=0;V.forEach((v,j)=>{const s=when(S[j]);let e=E.length===V.length?when(E[j]):s;if(!isFinite(s)){bad++;return}if(!isFinite(e)||e<s)e=s;
      const src=c.src(Q.length===V.length?Q[j]:Q.length===1?Q[0]:"");
      if(k==="sleep"){const g=STAGE(v);if(g)c.addSleep(g,s,e,src);else bad++;return}
      if(k==="wo"){c.addWo({t:v||"Workout",s,e,src});return}
      const n=numUnit(v);if(!n){bad++;return}
      if(k==="hr")c.addHr(s,n.n,src);else c.add(k,s,e,convert(k,n.n,n.u),src)});
    if(k==="sleep"&&E.length!==V.length)warn.push("Sleep: end dates are missing, so it was skipped");
    if(bad)warn.push(`${label}: ${bad} line${bad>1?"s":""} couldn't be read`)});
  return {c,warn,empty,names,ok:names.length>0}}

// Apple's own export (export.xml). Fed in chunks so a file of several hundred MB never sits in memory.
function XmlReader(sinceYmd){
  const c=Collector();let buf="",cur=null;
  const ent=s=>s.indexOf("&")<0?s:s.replace(/&(amp|lt|gt|quot|apos|#(\d+)|#x([0-9a-f]+));/gi,(m,n,d,h)=>d?String.fromCodePoint(+d):h?String.fromCodePoint(parseInt(h,16)):({amp:"&",lt:"<",gt:">",quot:'"',apos:"'"})[n.toLowerCase()]);
  const at=(t,n)=>{const i=t.indexOf(" "+n+'="');if(i<0)return "";const a=i+n.length+3,b=t.indexOf('"',a);return ent(t.slice(a,b))};
  const srcC=new Map(),src=t=>{const n=at(t,"sourceName"),hit=srcC.get(n);if(hit&&hit.n++<50)return hit.s;const s=c.src(n,at(t,"device"));srcC.set(n,{s,n:hit?51:0});return s};
  // dates look like 2026-01-20 06:42:11 +0800 and are already in the phone's own time
  const local=s=>new Date(+s.slice(0,4),s.slice(5,7)-1,+s.slice(8,10),+s.slice(11,13),+s.slice(14,16),+s.slice(17,19)).getTime();
  function tag(t){
    if(t.startsWith("Record ")){
      const i=t.indexOf('type="'),ty=t.slice(i+6,t.indexOf('"',i+6)),k=XMLT[ty],sl=ty==="HKCategoryTypeIdentifierSleepAnalysis";if(!k&&!sl)return;
      const S=at(t,"startDate");if(S<sinceYmd)return;const E=at(t,"endDate")||S,s=when(S),e=when(E),sr=src(t);
      if(sl){const g=STAGE(at(t,"value").replace("HKCategoryValueSleepAnalysis",""));if(g)c.addSleep(g,s,e,sr);return}
      const v=convert(k,parseFloat(at(t,"value")),at(t,"unit"));
      if(METRICS[k].k==="sum")c.addSum(k,S.slice(0,10),+S.slice(11,13)*60+ +S.slice(14,16)+S.slice(17,19)/60,(e-s)/6e4,v,sr,e);else c.addPt(k,S.slice(0,10),s,v,sr);
    }else if(t.startsWith("Workout ")){const S=at(t,"startDate");cur=null;if(S<sinceYmd)return;
      cur={t:at(t,"workoutActivityType").replace("HKWorkoutActivityType","").replace(/([a-z])([A-Z])/g,"$1 $2")||"Workout",s:when(S),e:when(at(t,"endDate")),src:src(t)};
      const kc=parseFloat(at(t,"totalEnergyBurned")),km=parseFloat(at(t,"totalDistance"));if(kc>0)cur.kcal=Math.round(convert("ae",kc,at(t,"totalEnergyBurnedUnit")));if(km>0)cur.km=rnd(convert("km",km,at(t,"totalDistanceUnit")),100);
      if(t.endsWith("/")){c.addWo(cur);cur=null}
    }else if(cur&&t.startsWith("WorkoutStatistics ")){const ty=at(t,"type");
      if(/IdentifierHeartRate$/.test(ty)){const a=parseFloat(at(t,"average")),x=parseFloat(at(t,"maximum"));if(a>0)cur.ha=Math.round(a);if(x>0)cur.hx=Math.round(x)}
      else if(/ActiveEnergyBurned$/.test(ty)){const v=parseFloat(at(t,"sum"));if(v>0)cur.kcal=Math.round(convert("ae",v,at(t,"unit")))}
      else if(/Distance(WalkingRunning|Cycling|Swimming)$/.test(ty)){const v=parseFloat(at(t,"sum"));if(v>0)cur.km=rnd(convert("km",v,at(t,"unit")),100)}
    }else if(cur&&t.startsWith("/Workout")&&t.length<10){c.addWo(cur);cur=null}
  }
  return {c,seen:0,push(s){buf+=s;let p=0;for(;;){const a=buf.indexOf("<",p);if(a<0){p=buf.length;break}const b=buf.indexOf(">",a);if(b<0){p=a;break}
      const ch=buf.charCodeAt(a+1);if(ch===82||ch===87||ch===47){tag(buf.slice(a+1,b))}else if(ch===72&&buf.startsWith("<HealthData",a))this.seen=1;p=b+1}buf=buf.slice(p)}}}

// Finds export.xml inside the zip and unpacks it as a stream, using only what Safari has built in
async function openExport(file){
  const head=new Uint8Array(await file.slice(0,4).arrayBuffer());
  if(!(head[0]===80&&head[1]===75))return {stream:file.stream(),size:file.size};
  if(typeof DecompressionStream==="undefined")throw new Error("This iPhone's iOS is too old to open the zip here. Unzip it in the Files app and choose export.xml instead.");
  const tl=Math.min(file.size,66000),T=new DataView(await file.slice(file.size-tl).arrayBuffer());let i=tl-22;while(i>=0&&T.getUint32(i,true)!==0x06054b50)i--;
  if(i<0)throw new Error("That zip file looks incomplete. Export it again from the Health app.");
  let n=T.getUint16(i+10,true),cs=T.getUint32(i+12,true),co=T.getUint32(i+16,true);const big=(v,o)=>Number(v.getBigUint64(o,true));
  if(co===0xffffffff||n===0xffff||cs===0xffffffff){const L=i-20;if(L>=0&&T.getUint32(L,true)===0x07064b50){const z=new DataView(await file.slice(big(T,L+8),big(T,L+8)+56).arrayBuffer());n=big(z,32);cs=big(z,40);co=big(z,48)}}
  const C=new DataView(await file.slice(co,co+cs).arrayBuffer());let p=0,best=null;const dec=new TextDecoder();
  for(let k=0;k<n&&p+46<=C.byteLength&&C.getUint32(p,true)===0x02014b50;k++){const m=C.getUint16(p+10,true),nl=C.getUint16(p+28,true),xl=C.getUint16(p+30,true),cl=C.getUint16(p+32,true);
    let z=C.getUint32(p+20,true),u=C.getUint32(p+24,true),o=C.getUint32(p+42,true);const name=dec.decode(new Uint8Array(C.buffer,p+46,nl));
    if(u===0xffffffff||z===0xffffffff||o===0xffffffff){let q=p+46+nl;const end=q+xl;while(q+4<=end){const id=C.getUint16(q,true),l=C.getUint16(q+2,true);if(id===1){let w=q+4;if(u===0xffffffff){u=big(C,w);w+=8}if(z===0xffffffff){z=big(C,w);w+=8}if(o===0xffffffff)o=big(C,w)}q+=4+l}}
    if(/\.xml$/i.test(name)&&!/cda/i.test(name)&&(!best||u>best.u))best={name,m,z,u,o};p+=46+nl+xl+cl}
  if(!best)throw new Error("There's no Apple Health data inside that zip.");
  const h=new DataView(await file.slice(best.o,best.o+30).arrayBuffer()),st=best.o+30+h.getUint16(26,true)+h.getUint16(28,true),body=file.slice(st,st+best.z);
  return {stream:best.m===8?body.stream().pipeThrough(new DecompressionStream("deflate-raw")):body.stream(),size:best.u}}
async function readExport(file,since,onProgress,stop){
  const {stream,size}=await openExport(file),X=XmlReader(since),rd=stream.getReader(),dec=new TextDecoder();let got=0,last=0;
  for(;;){const {done,value}=await rd.read();if(done)break;if(stop&&stop()){rd.cancel().catch(()=>{});return null}
    got+=value.length;X.push(dec.decode(value,{stream:true}));if(got-last>4e6){last=got;onProgress&&onProgress(size?Math.min(99,Math.round(got/size*100)):0);await new Promise(r=>setTimeout(r))}}
  X.push(dec.decode());if(!X.seen)throw new Error("That file isn't an Apple Health export.");return X.c}

/* ---- sums used by the screens ---- */
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const slept=s=>s?s.a+(s.nap||0):null;
function lastDays(days,end,n,f){const o=[];for(let i=n-1;i>=0;i--){const d=shift(end,-i),v=days[d]?f(days[d]):null;o.push({d,v:v??null})}return o}
function sleepDebt(days,end,target){const l=lastDays(days,end,7,x=>slept(x.s)).filter(x=>x.v!=null);return {n:l.length,min:Math.max(0,Math.round(l.reduce((t,x)=>t+target-x.v,0)))}}
// today's reading against your own previous 28 days; needs 7 of them first
function baseline(days,d,k){const v=days[d]&&days[d][k];if(v==null)return null;const l=lastDays(days,shift(d,-1),28,x=>x[k]).map(x=>x.v).filter(x=>x!=null);if(l.length<7)return {v,n:l.length};
  const m=mean(l),sd=Math.max(m*(k==="hrv"?.07:.04),Math.sqrt(mean(l.map(x=>(x-m)**2))));return {v,n:l.length,m,z:(v-m)/sd}}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
/* Readiness (0-100) is this app's own estimate. Each part scores 0-100; missing parts are left out and the rest re-weighted. */
function readiness(days,d,{target,fatigue,felt}){
  const parts=[],today=days[d]||{},s=slept(today.s);
  if(s!=null)parts.push({k:"Last night's sleep",w:35,v:clamp((s/target-.5)/.5*100,0,100),t:"s"});
  const db=sleepDebt(days,d,target);if(db.n>=3)parts.push({k:"7-day sleep",w:15,v:clamp(100-db.min/8.4,0,100),t:"debt"});
  const h=baseline(days,d,"hrv"),r=baseline(days,d,"rhr");
  if(h&&h.m)parts.push({k:"HRV vs your normal",w:25,v:clamp(80+h.z*20,0,100),t:"hrv"});
  if(r&&r.m)parts.push({k:"Resting HR vs your normal",w:15,v:clamp(80-r.z*20,0,100),t:"rhr"});
  if(fatigue!=null)parts.push({k:"Training fatigue",w:10,v:clamp(100-fatigue*100,0,100),t:"fat"});
  if(felt>=1)parts.push({k:"How you feel",w:20,v:(5-felt)*25,t:"felt"});
  const need=parts.some(p=>p.t!=="fat"&&p.t!=="debt");if(!need)return {score:null,parts,hrv:h,rhr:r,debt:db};
  const w=parts.reduce((a,p)=>a+p.w,0);return {score:Math.round(parts.reduce((a,p)=>a+p.w*p.v,0)/w),parts,hrv:h,rhr:r,debt:db}}
// bedtime = wake time - sleep target - extras. Minutes after midnight, may be negative (the evening before)
function bedtime({wake,target,training,extra,debt,wind}){const catchUp=Math.min(30,Math.round(debt/7/5)*5),ex=training?extra:0;return {at:((wake-target-ex-catchUp-wind)%1440+1440)%1440,catchUp,ex,wind}}
function streak(days,end,goalOf){let n=0,d=end;const hit=x=>days[x]&&days[x].st!=null&&days[x].st>=goalOf(x);if(!hit(d))d=shift(d,-1);while(hit(d)){n++;d=shift(d,-1)}return n}

const HealthData={METRICS,when,numUnit,convert,readText,XmlReader,readExport,Collector,commit,commitNative,buildNight,lastDays,sleepDebt,baseline,readiness,bedtime,streak,slept,shift,ymd,mean,clamp};
root.HealthData=HealthData;if(typeof module!=="undefined")module.exports=HealthData;
})(typeof window!=="undefined"?window:globalThis);

/* ================= PART 2: SCREENS ================= */
if(typeof window!=="undefined"&&window.H12)(function(){
"use strict";
const H=window.HealthData,{ui,$,esc,num,today,parseD,busy,saveUI,DAYS,WEEKS,SFULL,DOWL}=window.H12,{METRICS,shift,slept}=H;
const LS="h12-health",PEND="h12-health-pending",SC="H12 Health",HDAYS=400;
const SHARED="H12 Health Sync Access",INSTALL="https://www.icloud.com/shortcuts/f54f799dc4634dff8544e8d8d308cad5"; // the ready-made shortcut. Its name here must match exactly
const EXTRA=["ex","rr","ox","vo","bf","wo"]; // nothing in this app uses these, so they are never imported or offered
const HAND=["kg"],SKIP=[...EXTRA,...HAND]; // body weight is typed in by hand. Weights already imported are kept
const CFG0={goalT:10000,goalR:10000,sleep:480,wakeT:"",wakeR:"",wind:15,extra:15,bak:false,hide:[...SKIP],prio:[]};
const blank=()=>({v:1,on:false,last:0,via:"",cfg:{...CFG0},days:{},seg:{},wo:[],src:{}});
let st=blank();
const load=()=>{try{const x=JSON.parse(localStorage.getItem(LS)||"null");if(x&&x.v===1)st={...blank(),...x,cfg:{...CFG0,...x.cfg}}}catch(e){}};load();
function trim(){if(st.trim)return;st.trim=1;cfg().hide=[...new Set([...(cfg().hide||[]),...EXTRA])];for(const d in st.days){const o=st.days[d];EXTRA.forEach(k=>{delete o[k];if(o.q)delete o.q[k];if(o.o)delete o.o[k]})}st.wo=[];for(const s in st.src)st.src[s].m=st.src[s].m.filter(k=>!EXTRA.includes(k)&&k!=="hr");if(Object.keys(st.days).length)save()}
function save(){try{localStorage.setItem(LS,JSON.stringify(st));return true}catch(e){toast("Your phone's storage for this app is full");return false}}
const cfg=()=>st.cfg;
function upg(){const was=JSON.stringify(st);cfg().hide=[...new Set([...(cfg().hide||[]),...SKIP])];
  // people who already sync keep using the shortcut they built
  if(![SC,SHARED].includes(cfg().sc))cfg().sc=st.via==="shortcut"||(window.H12Cloud&&H12Cloud.on())?SC:SHARED;
  if(cfg().sc===SC)cfg().own=true;
  if(JSON.stringify(st)!==was)try{localStorage.setItem(LS,JSON.stringify(st))}catch(e){}} // decided once and saved, before any key is added. Only people who built their own shortcut ever see its name
const sc=()=>cfg().sc;
trim();upg();
const n0=x=>Math.round(x).toLocaleString();
const hm=m=>{m=Math.round(m);return m<60?m+" min":Math.floor(m/60)+" h"+(m%60?" "+m%60+" min":"")};
const hs=m=>{m=Math.round(m);return Math.floor(m/60)+"h "+m%60+"m"};
const clock=t=>new Date(t).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}),clockM=m=>{m=((Math.round(m)%1440)+1440)%1440;return clock(new Date(2026,0,1,Math.floor(m/60),m%60))};
const dn=(d,o)=>parseD(d).toLocaleDateString(undefined,o||{weekday:"short",day:"numeric",month:"short"}),wd=d=>parseD(d).toLocaleDateString(undefined,{weekday:"short"});
const ago=t=>{const m=Math.round((Date.now()-t)/6e4);return m<1?"just now":m<60?m+" min ago":m<1440?Math.round(m/60)+" h ago":new Date(t).toLocaleDateString(undefined,{day:"numeric",month:"short"})+", "+clock(t)};
const wkOn=d=>sched(weekOfDate(d))[parseD(d).getDay()],isTrain=d=>!!wkOn(d),goalOf=d=>(st.days[d]&&st.days[d].g)||(isTrain(d)?cfg().goalT:cfg().goalR);
const wkNo=d=>weekOfDate(d),B=(k,t,c="",x="")=>`<button class="btn ${c}" data-hl="${k}" ${x}>${t}</button>`;
const seg=(k,cur,l)=>`<div class="seg ${l.length>4?"hv5":""}" role="group">${l.map(([v,t])=>`<button data-hl="${k}" data-v="${v}" aria-pressed="${v===cur}">${t}</button>`).join("")}</div>`;
const VIEWS=[["recov","Recovery"],["train","Training"],["sleep","Sleep"],["steps","Steps"],["health","Health"]];
const ring=(p,r,w,mid,col="var(--acc)")=>{const C=2*Math.PI*r,s=(r+w)*2;return `<div class="hring" style="width:${s}px;height:${s}px"><svg viewBox="0 0 ${s} ${s}" aria-hidden="true"><circle cx="${s/2}" cy="${s/2}" r="${r}" fill="none" stroke="var(--p3)" stroke-width="${w}"/>${p>0?`<circle cx="${s/2}" cy="${s/2}" r="${r}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-Math.min(1,p))}" transform="rotate(-90 ${s/2} ${s/2})"/>`:""}</svg><div>${mid}</div></div>`};
const SG={d:["Deep","#3f6fe0"],c:["Light / Core","#1fa39a"],r:["REM","#a868e8"],w:["Awake","#d9822b"],u:["Asleep, no stages","#77847d"]};
const srcTxt=q=>q&&q.length?`<p class="mut hsrc">Source: ${q.map(esc).join(", ")}</p>`:"";

/* ---------- installed iPhone and Android apps: health data without leaving the app ---------- */
const CAP=window.H12Native||null,NB=!CAP&&window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.h12,native=!!(CAP||NB),droid=!!CAP&&!CAP.ios;
// only an iPhone or iPad browser can open Shortcuts. andWeb = every other browser, where Apple Health isn't offered
const onAndroid=/Android/i.test(navigator.userAgent),iosWeb=!native&&(/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1)),andWeb=!native&&!iosWeb;
const HN=droid||onAndroid?"Health Connect":"Apple Health",hx=t=>droid?String(t).replace(/Apple Health/g,"Health Connect"):t;
const sheet=h=>window.sheet(hx(h)),toast=t=>window.toast(hx(t));
const send=(cmd,a)=>CAP?CAP.call(cmd,a).catch(e=>{throw {code:e&&ERR[e.code]?e.code:"failed",msg:e&&(e.msg||e.message)}}):NB.postMessage({cmd,...a}).then(r=>JSON.parse(r));
const call=(cmd,a,ms=20000)=>{let t;return Promise.race([send(cmd,a),new Promise((_,no)=>{t=setTimeout(()=>no({code:"timeout"}),ms)})]).then(o=>{if(o.err)throw {code:o.err,msg:o.msg};return o},e=>{throw e&&e.code?e:{code:"failed",msg:String(e&&e.message||e)}}).finally(()=>clearTimeout(t))};
const ERR={auth:"Hypertrophy 12 doesn’t have permission to read Apple Health yet. Tap Allow access.",locked:"Apple Health is locked while your phone is locked. Unlock it, then tap Sync Health Data.",unavailable:droid?"Health Connect isn’t ready on this phone. Install or update it from the Play Store, then try again.":"Apple Health isn’t available on this device.",timeout:"Apple Health took too long to answer. Tap Sync Health Data to try again.",ckey:"GitHub didn’t accept the access key. It may have expired. Make a new one and set up automatic sync again.",cperm:"That key can’t do this. Give it Contents: Read and write for your private repository.",crepo:"GitHub can’t find that repository with this key. Check the name and that the key includes it.",cempty:"That repository is empty. Add a README file to it, then try again.",cpublic:"That repository is public, so nothing was synced. Make it private first.",cused:"That repository has other files in it. Automatic sync clears its repository, so make a new empty one just for this.",cname:"Enter the repository as username/name.",ckind:"Use a fine-grained key. It starts with github_pat_.",cbusy:"GitHub is asking for a short break. Try again in a few minutes.",coff:"Couldn’t reach GitHub. Check your internet, then try again.",cfail:"GitHub had a problem. Try again in a few minutes.",cbad:"The last upload couldn’t be read. Check that the Shortcut uploads the Base64 Encoded text.",cnone:"The Shortcut ran, but no new readings arrived. Open Shortcuts and check your shortcut for an error, then run it again.",storage:"This app’s storage is full, so the new readings weren’t saved."};
let syncing=false,quietly=false,looking=false,nerr=null,expires=null,tried=0;
const cloud=()=>!native&&!!window.H12Cloud&&H12Cloud.on();
const connected=()=>native?st.on&&st.via==="native":st.on||cloud();
const busySync=()=>looking||(syncing&&!quietly);
const waiting=()=>connected()&&!st.last;
const stat=()=>waiting()&&!busySync()&&!nerr?["","Waiting for first sync"]:!native&&!cloud()?(st.on?["on",`Connected by ${st.via==="file"?"export file":"Shortcut"}`]:["","Not connected"]):busySync()?["on busy","Syncing…"]:nerr?["bad",nerr.code==="auth"?"Permission needed":"Sync failed"]:connected()?["on","Connected"]:["","Not connected"];
const statHTML=()=>{const [c,t]=stat();return `<span class="hdot ${c}"></span>${t}`};
// installed apps read Apple Health at most every 15 minutes by themselves. A time in the future (the phone's clock was changed) never blocks it
const within=(...t)=>t.some(x=>x>0&&x<=Date.now()+6e4&&Date.now()-x<9e5);
const lastTxt=()=>!st.last?"":native?`Last sync ${ago(st.last)}.`:`Synced ${ago(st.last)}.`;
const syncBtn=(c="acc")=>andWeb&&!cloud()?"":`<button class="btn ${c} hsync" data-hl="sync" ${busySync()?"disabled":""}>${busySync()?'<i class="hspin"></i>Syncing…':"Sync Health Data"}</button>`;
// changes only the status text and buttons, so a sync never closes or moves what you're looking at
function paint(){document.querySelectorAll("[data-hst]").forEach(e=>e.innerHTML=statHTML());document.querySelectorAll(".hsync").forEach(b=>{b.disabled=busySync();b.innerHTML=busySync()?'<i class="hspin"></i>Syncing…':"Sync Health Data"});const x=$("#herr");if(x){x.textContent=nerr?hx(ERR[nerr.code]||"Apple Health couldn’t be read. Tap Sync Health Data to try again."):"";x.hidden=!nerr}}
async function nsync(manual){
  if(!native||syncing||!connected()||(!manual&&(Date.now()-tried<30000||within(droid?st.deep:st.last,st.tried))))return false;
  syncing=true;tried=Date.now();paint();let ok=false;
  try{const days=st.full?Math.min(HDAYS,Math.max(7,Math.ceil((Date.now()-st.last)/864e5)+3)):HDAYS;
    const r=await call("sync",{days},st.full?30000:120000),before=JSON.stringify(st);
    const t=today(),done=H.commitNative(st,r);if(st.days[t]&&!st.days[t].g)st.days[t].g=isTrain(t)?cfg().goalT:cfg().goalR;
    st.full=true;st.tried=st.deep=Date.now();st.miss=r.miss||[];st.none=Object.keys(done).length?0:1;
    if(!st.none)st.last=Date.now(); // only real readings count as a successful sync
    if(!save()){st=JSON.parse(before);throw {code:"storage"}}
    nerr=null;ok=true;syncing=false;if(ui.tab==="prog")softRender();
    if(manual)toast(st.none?"No readings came through":"Apple Health is up to date")
  }catch(e){nerr=e&&e.code?e:{code:"failed"};if(manual)toast("Sync didn’t finish")}
  syncing=false;if(ui.tab==="prog"&&nerr&&nerr.code==="auth")softRender();paint();return ok}
// Android: while the app is on screen it looks for new readings every minute. Older days are re-read every 6 hours, or after a gap
async function liveSync(){
  if(!droid||syncing||!connected()||document.visibilityState!=="visible")return;
  if(!st.full||!within(st.deep)&&(Date.now()-(st.deep||0)>216e5||Date.now()-st.last>1728e5)){nsync();return}
  syncing=quietly=true;let same=true;
  try{const r=await call("live",{days:3}),before=JSON.stringify(st),seen=JSON.stringify([st.days,st.seg]),t=today(),done=H.commitNative(st,r);
    if(st.days[t]&&!st.days[t].g)st.days[t].g=isTrain(t)?cfg().goalT:cfg().goalR;same=seen===JSON.stringify([st.days,st.seg]);
    st.miss=r.miss||[];if(Object.keys(done).length)st.last=Date.now();
    if(!save())st=JSON.parse(before);else nerr=null}catch(e){} // tries again in a minute
  syncing=quietly=false;if(!same&&(ui.tab==="prog"||ui.tab==="food"))softRender();paint()}
// automatic sync: collect what the Shortcut uploaded, store it, then clear the private repository
// Returns how many uploads held readings, or -1 if it failed
async function cloudSync(manual){
  if(!cloud()||syncing||(!manual&&(Date.now()-tried<20000||!navigator.onLine)))return 0;
  const was=nerr&&nerr.code;syncing=true;quietly=!manual;tried=Date.now();paint();let got=0,bad=0,err=0;
  try{const p=await H12Cloud.pull();if(p.files.length){const before=JSON.stringify(st);let at=0;
      for(const f of p.files){const r=H.readText(f.text);if(!r.ok){bad++;continue}
        const m=f.name.match(/(\d{4})-(\d\d)-(\d\d)-(\d\d)(\d\d)(\d\d)/),t=m?new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5],+m[6]).getTime():Date.now(),now=Math.min(t,Date.now());
        if(Object.keys(H.commit(st,r.c,{partial:true,now})).length){got++;at=Math.max(at,now)}}
      if(got){st.on=true;st.via="shortcut";st.last=Math.max(st.last||0,at);const d=today();if(st.days[d]&&!st.days[d].g)st.days[d].g=isTrain(d)?cfg().goalT:cfg().goalR;if(!save()){st=JSON.parse(before);throw {code:"storage"}}}
      if(got||bad)try{await H12Cloud.wipe(p)}catch(e){}}
    if(got||bad||manual||!nerr||nerr.code!=="cnone")nerr=bad&&!got?{code:"cbad"}:null}
  catch(e){err=1;nerr=e&&ERR[e.code]?e:{code:"cfail"};if(nerr.code==="coff"&&!manual)nerr=null}
  syncing=quietly=false;if(ui.tab==="prog"&&(got||manual||was!==(nerr&&nerr.code))||(got&&ui.tab==="food"))softRender();paint();
  if(got)nudge();return err||(bad&&!got)?-1:got}
// picks up what a Shortcuts automation uploaded while this screen is open. Never opens Shortcuts
setInterval(()=>{if(ui.tab==="prog"&&document.visibilityState==="visible"&&!pend())cloudSync()},10000); // cloudSync itself waits at least 20 seconds between looks
function softRender(){if(busy()||$("#sheet").classList.contains("on")){laterRender();return}keepScroll()}
async function connect(){
  try{await call("authorize",{},600000)}catch(e){nerr=e;toast(e.code==="unavailable"?"Apple Health isn’t available here":"Permission wasn’t completed");paint();return}
  st.on=true;st.via="native";st.full=false;nerr=null;save();hello(false);closeSheet();ui.tab="prog";if(!ui.pview||ui.pview==="train")ui.pview="recov";saveUI();render();scrollTo(0,0);nsync(true)}
const HELLO="h12-native-hello";const hello=on=>{try{on===undefined||localStorage.setItem(HELLO,on?"1":"0")}catch(e){}try{return localStorage.getItem(HELLO)!=="0"}catch(e){return false}};
const hasData=()=>Object.keys(D("body").e).length>0||[...Array(WEEKS.length)].some((_,i)=>Object.values(W(i+1).s).some(x=>x&&x.sets&&Object.values(x.sets).some(l=>(l||[]).some(y=>y&&y.d))));
function helloSheet(){const has=hasData();sheet(`<h3>Set up the ${droid?"Android":"iPhone"} app</h3><div class="fsec">1. Bring your data over</div>${has?`<p>Your saved workouts are here.</p>`:`<p>This app starts empty. In your old Home Screen app, tap <b>Progress → Training → Download backup</b>, then choose that file here.</p><label class="btn cbig hfile">Choose backup file<input type="file" id="nrestore" accept="application/json,.json" hidden></label>`}
  <div class="fsec">2. Connect Apple Health</div><p>${droid?"Android will ask what this app can read. Tap <b>Allow all</b>, then <b>Allow</b>. If it asks about background access, allow that too, so readings arrive by themselves.":"iOS will ask what this app can read. Tap <b>Turn On All</b>, then <b>Allow</b>."} It never writes to Apple Health, and your readings stay on this phone.</p>${B("connect","Connect Apple Health","acc cbig")}${B("later","Not now","cbig ghost")}${droid?watchHelp():""}`)}
async function nstart(){
  if(CAP){CAP.listen(()=>droid?liveSync():nsync());if(droid)setInterval(liveSync,60000);if(connected()){try{const c=await call("cached");if(c.q&&c.at>st.last){const d=H.commitNative(st,droid?c:{q:c.q,from:c.at});st.bg=c.at;if(Object.keys(d).length)st.last=c.at;save();if(ui.tab==="prog")softRender()}}catch(e){}call("background").catch(()=>{})}}
  try{const x=await call("status");expires=x.expires||null;if(connected()&&x.ask){nerr={code:"auth"}}}catch(e){}
  if(hello()&&!connected())helloSheet();if(ui.tab==="prog")softRender();if(!nerr)nsync()}

/* ---------- first visit: Android or iPhone? ---------- */
const PICK="h12-device",picked=v=>{try{localStorage.setItem(PICK,v)}catch(e){}};
const APK="https://github.com/vh6hdr2r95-sketch/Gym.v1/releases/latest/download/Hypertrophy-12.apk",REL="https://api.github.com/repos/vh6hdr2r95-sketch/Gym.v1/releases/latest";
const watchHelp=open=>[["Garmin","In Garmin Connect open <b>More → Settings → Health Connect</b> (or <b>Connected Apps</b>) and turn everything on. It needs Android 14 or newer. If it isn’t listed, update Garmin Connect: Garmin hasn’t given it to everyone yet. Garmin may not share HRV, and resting heart rate is estimated from your heart rate if it’s missing."],
  ["Samsung Galaxy Watch","In Samsung Health open <b>Settings → Health Connect</b> and allow everything."],["Fitbit or Pixel Watch","In the Fitbit app open its <b>Health Connect</b> settings and turn on syncing."],
  ["Another watch or ring","Look in its app’s settings for <b>Health Connect</b>. If it isn’t there, that app can’t share with other Android apps."]].map(([n,t])=>`<details class="tools"><summary>${n}</summary><p style="font-size:13.5px">${t}</p></details>`).join("");
function deviceSheet(){const o=[["isdroid","Android"],["isiphone","iPhone"]];if(iosWeb)o.reverse();const sure=onAndroid||iosWeb;
  sheet(`<h3>Which phone do you use?</h3><p>This sets up the version that suits it.${sure?` This looks like ${onAndroid?"an Android phone":"an iPhone"}.`:""}</p>${o.map(([k,t],i)=>B(k,t,"cbig"+(sure&&!i?" acc":""))).join("")}${B("web","Just use the website","cbig ghost")}`)}
function androidSheet(){sheet(`<h3>Get the Android app</h3><p>Android only lets installed apps read your watch and phone’s health data. This one brings in steps, sleep, heart readings and energy by itself.</p>
  ${onAndroid?`<a class="btn acc cbig" style="display:grid;color:var(--accink)" href="${APK}" data-hl="gotapk">Download the app</a>`:`<p class="verdict">Open this page on the Android phone to download it.</p>`}
  <ol class="cmet"><li>Open the downloaded file. If Android asks, allow your browser to install apps.</li><li>Android warns that it isn’t from the Play Store. Tap <b>Install</b>.</li><li>Open <b>Hypertrophy 12</b> and tap <b>Connect Health Connect</b>, then <b>Allow all</b>.</li></ol>
  <p class="mut" style="font-size:13px">On Android 13 or older, install <b>Health Connect</b> from the Play Store first.${hasData()?" The app starts empty: download a backup in Progress → Training and choose it in the app. Progress photos aren’t in backups.":""}</p>
  <div class="fsec">Share your watch’s readings</div>${watchHelp()}${B("web","Keep using the website","cbig ghost")}`)}
function iphoneSheet(){const home=navigator.standalone;sheet(`<h3>Set up your iPhone</h3>${home||!iosWeb?"":`<ol class="cmet"><li>In Safari tap <b>Share → Add to Home Screen</b>.</li><li>Open the app from your Home Screen.</li></ol>`}<p>${home?"Apple Health can send your steps, sleep and heart readings here. You set up one shortcut, once.":"Then connect Apple Health in <b>Progress → Health</b>, to bring in steps, sleep and heart readings."}</p>${home?B("iphsync","Connect Apple Health","acc cbig")+B("iphok","Not now","cbig ghost"):B("iphok","Got it","acc cbig")}`)}
// only people with nothing saved yet are asked, and only once
function firstVisit(){let p=1;try{p=localStorage.getItem(PICK)}catch(e){}if(native||p||connected()||Object.keys(st.days).length||hasData()||D("meta").profile||D("meta").plan||$("#sheet").classList.contains("on"))return;picked("seen");deviceSheet()}
// the Android app carries its own copy of the website, so it says when a newer one is out. Looks once a day
async function newer(){const mine=window.H12_BUILD||0;if(!droid||!mine||!navigator.onLine)return;
  try{const K="h12-newer",t=+(localStorage.getItem(K)||0);if(Date.now()-t<864e5&&t<=Date.now())return;const r=await fetch(REL);if(!r.ok)return;const n=+((await r.json()).tag_name||"").replace(/\D/g,"");if(!(n>mine)){localStorage.setItem(K,Date.now());return} // keeps showing until it's installed
    if($("#upd"))return;const e=document.createElement("section");e.id="upd";e.className="card";e.style.marginBottom="12px";e.setAttribute("role","status");
    e.innerHTML=`<p style="margin:0 0 8px"><b>A new version is ready.</b> Download it and install it over this one. Your data stays as it is.</p><a class="btn acc" style="display:inline-grid;color:var(--accink)" href="${APK}" target="_blank" rel="noopener">Download update</a>`;$("#main").before(e)}catch(e){}}

/* ---------- training links ---------- */
// next workout on the calendar that isn't finished yet
function nextWorkout(){for(let i=0;i<8;i++){const d=shift(today(),i),id=wkOn(d),n=wkNo(d);if(id&&n>=1&&n<=WEEKS.length&&!sessDone(n,id))return {d,id,n,s:W(n).s[id]||{},dl:!!WEEKS[n-1].dl}}return null}
// share of lifts whose recorded RIR says you're finishing closer to failure than planned, or losing strength
function fatigue(){let seen=0,hit=0;const names=[];const n=Math.min(WEEKS.length,Math.max(1,curWeek()));DAYS.forEach(d=>d.ex.forEach(ex=>{const nm=exName(n,d.id,ex);if(names.includes(nm))return;const ses=sessionsOf(n+1>WEEKS.length?WEEKS.length:n+1,d.id,ex,nm);if(ses.length<2||ses[0].past||n-ses[0].n>2)return;if(!ses[0].l.some(x=>num(x.rir)!=null))return;seen++;if(fatigued(ses[0],ses[1])){hit++;names.push(nm)}}));return {v:seen>=3?Math.min(1,hit/seen*2):null,seen,hit,names}}
// the morning check-in (energy, sleep quality, stress, soreness) feeds the same "How you feel" part of the score as the 1-5 buttons
const ciScore=c=>H.clamp((62+((c.q||3)-3)*7+((c.en||3)-3)*9-({some:8,lots:20}[c.sore]||0)-((c.st||3)-3)*5)/104*100,0,100);
const ready=(d=today())=>{const f=fatigue(),o=st.days[d]||{};return {...H.readiness(st.days,d,{target:cfg().sleep,fatigue:f.v,felt:o.ci?5-ciScore(o.ci)/25:o.fe}),f}};
function saveCheck(c,mins){const t=today(),o=st.days[t]=st.days[t]||{};o.ci=c;o.fe=H.clamp(Math.round(5-ciScore(c)/25),1,5);
  // typed hours are only used when no device recorded the night, and a synced night replaces them later
  if(mins!=null&&(!o.s||o.s.o==="h")){const now=new Date(),w=t2m(isTrain(t)?cfg().wakeT:cfg().wakeR),e=parseD(t);e.setMinutes(w!=null&&w<now.getHours()*60+now.getMinutes()?w:now.getHours()*60+now.getMinutes());o.s={a:mins,u:mins,b:e.getTime()-mins*6e4,e:e.getTime(),src:"Morning check-in",o:"h"};delete st.seg[t]}
  return save()}

const FELT=["Fresh","Good","OK","Tired","Exhausted"];
const feltHTML=()=>{const v=(st.days[today()]||{}).fe;return `<div class="fsec">How do you feel today?</div><div class="hfelt" role="group" aria-label="Fatigue today">${FELT.map((t,i)=>`<button data-hl="felt" data-v="${i+1}" aria-pressed="${v===i+1}"><b>${i+1}</b>${t}</button>`).join("")}</div>`};
// where you are in the 12 weeks, for the advice
function weekInfo(){const n=Math.min(WEEKS.length,Math.max(1,curWeek())),w=WEEKS[n-1],nx=WEEKS.find(x=>x.n>n&&x.dl);return {week:{n,dl:!!w.dl,reload:!!w.reload,peak:!!w.peak},toDeload:nx?nx.n-n:null}}
function advice(r=ready()){const o=st.days[today()]||{},b=window.HR?HR.week():{};return Energy.advise({score:r.score,sleep:slept(o.s),target:cfg().sleep,debt:r.debt.min,debtN:r.debt.n,hrvZ:r.hrv&&r.hrv.z,rhrZ:r.rhr&&r.rhr.z,felt:o.fe,lifts:r.f,...b,...weekInfo()})}
const connBtn=()=>`<div class="cacts">${andWeb?"":B("guide",`Connect Apple Health`,"acc")}${B("man","Enter by hand",andWeb?"acc":"")}</div>`;

/* ---------- sleep ---------- */
const wakeAvg=tr=>{const l=[];for(let i=0;i<28;i++){const d=shift(today(),-i),s=st.days[d]&&st.days[d].s;if(s&&isTrain(d)===tr){const x=new Date(s.e);l.push(x.getHours()*60+x.getMinutes())}}return l.length>=3?Math.round(H.mean(l)/5)*5:null};
const t2m=t=>{const m=/^(\d\d):(\d\d)$/.exec(t||"");return m?+m[1]*60+ +m[2]:null};
// after midnight and before 4 am, "tonight" is still the night before today
function bedPlan(){const early=new Date().getHours()<4,tm=early?today():shift(today(),1),id=wkOn(tm),tr=!!id,set=t2m(tr?cfg().wakeT:cfg().wakeR),avg=wakeAvg(tr),wake=set??avg,lab=tr?SFULL[id]:"rest day";if(wake==null)return {wake,lab,early};
  const db=H.sleepDebt(st.days,today(),cfg().sleep);return {wake,lab,set,early,...H.bedtime({wake,target:cfg().sleep,training:tr,extra:cfg().extra,debt:db.n>=3?db.min:0,wind:cfg().wind})}}
function bedCard(){
  const b=bedPlan(),{wake,lab,set}=b;
  if(wake==null)return `<section class="hero"><div class="blk">TONIGHT</div><h2>Set your wake-up time</h2><p class="mut" style="margin:4px 0 10px">Tomorrow: ${esc(lab)}. Your bedtime is worked out from this and your Program calendar.</p><div class="fgrid">${field("Training days","wakeT","time",cfg().wakeT)}${field("Rest days","wakeR","time",cfg().wakeR)}</div></section>`;
  const bits=[`${hm(cfg().sleep)} target`,b.ex?`${b.ex} min extra for training`:"",b.catchUp?`${b.catchUp} min to catch up`:"",b.wind?`${b.wind} min to fall asleep`:""].filter(Boolean);
  return `<section class="hero"><div class="blk">BE IN BED TONIGHT BY</div><h2 id="hbed">${clockM(b.at)}</h2><div style="font-weight:600">${b.early?"Today":"Tomorrow"}: ${esc(lab)} · wake ${clockM(wake)}</div><p class="mut" style="margin:4px 0 0;font-size:13px">${bits.join(" + ")}.${set==null?" Wake time is your recent average: set your own below.":""} Changes when you move workouts in Program.</p></section>`}
function hypno(d,s){const l=st.seg[d];if(!l||!l.length)return "";const T=l[l.length-1][2],Wd=320,row={w:0,r:1,c:2,u:2,d:3},h=22,x=m=>m/T*Wd;
  const step=T>300?120:60,b=new Date(s.b),t0=(60-b.getMinutes())%60;let ax="";for(let m=t0;m<T-15;m+=step)if(x(m)>12)ax+=`<text x="${x(m)}" y="${h*4+15}" text-anchor="middle" font-size="10.5" fill="var(--mut)">${new Date(s.b+m*6e4).toLocaleTimeString([],{hour:"numeric"})}</text>`;
  return `<svg class="chart" viewBox="0 0 ${Wd} ${h*4+20}" role="img" aria-label="Sleep stages through the night">${l.map(([g,a,e])=>`<rect data-tip="${SG[g][0]} · ${clock(s.b+a*6e4)}–${clock(s.b+e*6e4)} · ${hm(e-a)}" x="${x(a)}" y="${row[g]*h+2}" width="${Math.max(1.2,x(e)-x(a)-.6)}" height="${h-4}" rx="2" fill="${SG[g][1]}"/>`).join("")}${ax}</svg>`}
function nightCard(){
  let d=today(),s=st.days[d]&&st.days[d].s;if(!s){const k=Object.keys(st.days).filter(x=>st.days[x].s).sort().pop();if(k){d=k;s=st.days[k].s}}
  if(!s)return `<section class="card hgap"><h3>Last night</h3><p class="mut">No sleep data yet. ${connected()?(native?"If you wear your watch to bed, check that Sleep is allowed in Health permissions.":"Sync to bring it in, or check that Sleep is in your Shortcut."):andWeb?"Enter it by hand to see it here.":"Connect Apple Health, or enter it by hand."}</p>${connected()?syncBtn():connBtn()}</section>`;
  const old=d!==today(),t=cfg().sleep,tot=slept(s),df=tot-t,ks=["d","c","r","u","w"].filter(k=>s[k]),sum=ks.reduce((a,k)=>a+s[k],0);
  return `<section class="card hgap"><div class="cth"><h3>${old?"Night to "+dn(d):"Last night"}</h3><span class="mut">${clock(s.b)} – ${clock(s.e)}</span></div>
  <div class="hbigrow"><div class="big">${Math.floor(tot/60)}<small>h</small> ${tot%60}<small>m</small></div><div class="mut">${Math.abs(df)<5?"On your target":hm(Math.abs(df))+(df<0?" under":" over")+" your "+hm(t)+" target"}${s.nap?`<br>Includes ${hm(s.nap)} of naps`:""}</div></div>
  ${hypno(d,s)}<div class="hstack" role="img" aria-label="${ks.map(k=>SG[k][0]+" "+hm(s[k])).join(", ")}">${ks.map(k=>`<i style="flex:${s[k]};background:${SG[k][1]}"></i>`).join("")}</div>
  <div class="hleg">${ks.map(k=>`<div><i style="background:${SG[k][1]}"></i><span>${SG[k][0]}</span><b>${hm(s[k])}</b><small>${Math.round(s[k]/sum*100)}%</small></div>`).join("")}</div><p class="htip" aria-live="polite"></p>${srcTxt([s.src])}</section>`}
function bars(list,{max,line,unit,tip,lab,stack}){ // list: {d,v}
  const Wd=320,Ht=130,n=list.length,gw=Wd/n,bw=Math.min(24,gw-2),y=v=>Ht-v/max*(Ht-10),every=n>12?Math.ceil(n/6):1;
  let g=`<line x1="0" x2="${Wd}" y1="${Ht}" y2="${Ht}" stroke="var(--line)"/>`;
  list.forEach((o,i)=>{const x=i*gw+(gw-bw)/2;let b="";if(o.v!=null&&o.v>0){if(stack){let y0=Ht;stack(o).forEach(([v,c],j,a)=>{if(!v)return;const h=v/max*(Ht-10),gap=j<a.length-1&&h>4?1.5:0;b+=`<rect x="${x}" y="${y0-h+gap}" width="${bw}" height="${Math.max(.5,h-gap)}" rx="${j===a.length-1?3:1}" fill="${c}"/>`;y0-=h})}else b=`<rect x="${x}" y="${y(o.v)}" width="${bw}" height="${Math.max(1,Ht-y(o.v))}" rx="${Math.min(4,bw/3)}" fill="${o.hit?"var(--acc)":"#6f8a3f"}"/>`}
    g+=`<g data-tip="${esc(tip(o))}"><rect x="${i*gw}" y="0" width="${gw}" height="${Ht+18}" fill="transparent"/>${b}</g>`;if(i%every===0)g+=`<text x="${i*gw+gw/2}" y="${Ht+14}" text-anchor="middle" font-size="10.5" fill="var(--mut)">${esc(lab(o))}</text>`});
  if(line!=null){if(Array.isArray(line))g+=`<path d="${line.map((v,i)=>`M${i*gw} ${y(v)}H${(i+1)*gw}`).join("")}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="4 3" opacity=".7" pointer-events="none"/>`;else g+=`<line x1="0" x2="${Wd}" y1="${y(line)}" y2="${y(line)}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="4 3" opacity=".7" pointer-events="none"/>`}
  return `<svg class="chart" viewBox="0 0 ${Wd} ${Ht+20}" role="img" aria-label="${esc(unit)}">${g}</svg>`}
const table=(head,rows)=>`<details class="tools"><summary>Show numbers</summary><table class="tbl"><thead><tr>${head.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></details>`;
function weekSleep(){
  const l=H.lastDays(st.days,today(),7,x=>slept(x.s)),v=l.map(x=>x.v).filter(x=>x!=null);if(!v.length)return "";const t=cfg().sleep,db=H.sleepDebt(st.days,today(),t);
  const sd=d=>st.days[d].s,max=Math.max(t,...v)*1.08;
  return `<div class="tiles"><div class="tile"><b>${hs(H.mean(v))}</b><span>Average, ${v.length} night${v.length>1?"s":""}</span></div><div class="tile"><b>${db.min?hs(db.min):"None"}</b><span>Estimated sleep deficit, last ${db.n} night${db.n>1?"s":""}</span></div></div>
  <section class="card hgap"><div class="cth"><h3>Last 7 nights</h3><span class="mut">- - ${hm(t)} target</span></div>${bars(l,{max,line:t,unit:"Sleep over the last 7 nights",lab:o=>wd(o.d),tip:o=>o.v==null?dn(o.d)+": no data":`${dn(o.d)}: ${hm(o.v)}${["d","c","r"].filter(k=>sd(o.d)[k]).map(k=>` · ${SG[k][0]} ${hm(sd(o.d)[k])}`).join("")}`,stack:o=>{const s=sd(o.d);return [[s.d,SG.d[1]],[s.c,SG.c[1]],[s.r,SG.r[1]],[(s.u||0)+(s.nap||0),SG.u[1]]].filter(x=>x[0])}})}
  <div class="hkey">${["d","c","r","u"].filter(k=>k!=="u"||l.some(o=>o.v!=null&&(sd(o.d).u||sd(o.d).nap))).map(k=>`<span><i style="background:${SG[k][1]}"></i>${k==="u"?"Naps or no stages":SG[k][0]}</span>`).join("")}</div><p class="htip" aria-live="polite">Tap a night for details.</p>
  ${table(["Night","Asleep","Deep","Light","REM","Awake"],l.filter(o=>o.v!=null).reverse().map(o=>{const s=sd(o.d),f=k=>s[k]?hm(s[k]):"–";return [wd(o.d),hm(o.v),f("d"),f("c"),f("r"),f("w")]}))}</section>`}
function readyCard(){
  const r=ready(),nw=nextWorkout();
  const adv=advice(r),recs=`<div class="note ${weekInfo().week.dl?"dl":""}" style="margin:10px 0 0">${esc(adv.plan)}</div>${adv.why.length?`<div class="fsec">Why</div><ul class="hrec">${adv.why.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}${adv.more.length?`<ul class="hrec">${adv.more.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}`;
  if(r.score==null)return `<section class="card hgap"><h3>Training readiness</h3>${recs}${feltHTML()}<p class="mut" style="margin:10px 0 0;font-size:12.5px">A score needs a check-in above, or this morning’s sleep, HRV or resting heart rate. HRV and resting heart rate also need 7 earlier days, so they compare with your own normal.</p></section>`;
  const band=r.score>=75?["Ready to train","var(--acc)"]:r.score>=50?["A bit under-recovered","var(--amb)"]:["Low recovery","var(--red)"],now=st.days[today()]||{};
  const val={s:()=>hm(slept(now.s)),debt:()=>r.debt.min?hm(r.debt.min)+" short":"On target",hrv:()=>`${Math.round(r.hrv.v)} vs ${Math.round(r.hrv.m)} ms`,rhr:()=>`${Math.round(r.rhr.v)} vs ${Math.round(r.rhr.m)} bpm`,fat:()=>r.f.hit?`${r.f.hit} of ${r.f.seen} lifts`:"None showing",felt:()=>FELT[now.fe-1]};
  let act="";if(nw){const a=nw.s.adj,w=`${SFULL[nw.id]}, ${nw.d===today()?"today":DOWL[parseD(nw.d).getDay()]}`;
    if((DAYS.find(d=>d.id===nw.id)||{}).type==="flow")act=`<p class="mut" style="margin:10px 0 0;font-size:13px">Next up is ${esc(w)}. It’s a gentle session, so there’s nothing to ease.</p>`;
    else if(nw.dl)act=`<p class="mut" style="margin:10px 0 0;font-size:13px">Next up is ${esc(w)}. It’s a deload week, so it’s already light.</p>`;
    else if(a||nw.s.light)act=`<div class="verdict"><b>${esc(w)}</b>: ${a?"about 5% lighter with 1 more rep in reserve":"1 set per exercise"}. ${B("undo","Undo","sm ghost")}</div>`;
    else if(adv.lvl==="low"||adv.lvl==="mid")act=`<div class="fsec">Change ${esc(w)}?</div><div class="cacts">${B("ease","Lighter loads, +1 RIR","sm")}${B("cut","1 set per exercise","sm")}${B("goplan","Move it in Program","sm ghost")}</div><p class="mut" style="font-size:12.5px;margin:6px 0 0">Nothing changes until you confirm.</p>`}
  return `<section class="card hgap"><h3>Training readiness</h3><div class="hready">${ring(r.score/100,38,8,`<b>${r.score}</b>`,band[1])}<div><b style="font-size:16px">${band[0]}</b><p class="mut" style="margin:2px 0 0;font-size:13px">Estimate from ${r.parts.length} reading${r.parts.length>1?"s":""}. Not a medical score.</p></div></div>
  ${r.parts.map(p=>`<div class="hpart"><span>${p.k}</span><div class="tr"><b style="width:${p.v}%;background:var(--acc2)"></b></div><em>${val[p.t]()}</em></div>`).join("")}${recs}${feltHTML()}${act}</section>`}
const field=(l,k,t,v,x="")=>`<label class="field"><span>${l}</span><input data-hs="${k}" type="${t}" value="${esc(v)}" ${x}></label>`;
function sleepView(){return bedCard()+nightCard()+readyCard()+weekSleep()+`<section class="card hgap"><h3>Sleep settings</h3><div class="fgrid">${field("Sleep target, hours","sleep","text",Math.round(cfg().sleep/6)/10,'inputmode="decimal"')}${field("Time to fall asleep, min","wind","text",cfg().wind,'inputmode="numeric"')}${field("Wake up, training days","wakeT","time",cfg().wakeT)}${field("Wake up, rest days","wakeR","time",cfg().wakeR)}${field("Extra sleep before training, min","extra","text",cfg().extra,'inputmode="numeric"')}</div><p class="mut" style="font-size:12.5px;margin:4px 0 0">Bedtime adds up to 30 minutes when you’re short on sleep. Sleep stages from a watch are estimates.</p></section>`}

/* ---------- steps ---------- */
function stepsView(){
  const t=today(),o=st.days[t]||{},s=o.st,g=goalOf(t),p=s!=null?s/g:0,any=Object.values(st.days).some(x=>x.st!=null),hv=ui.shv||"7";
  const goals=`<section class="card hgap"><h3>Daily goals</h3><div class="fgrid">${field("Training days","goalT","text",cfg().goalT,'inputmode="numeric"')}${field("Rest days","goalR","text",cfg().goalR,'inputmode="numeric"')}</div><p class="mut" style="font-size:12.5px;margin:4px 0 0">Training and rest days come from your Program calendar. A new goal starts today; past days keep theirs.</p></section>`;
  if(!any)return `<section class="card hgap" style="text-align:center">${ring(0,70,13,`<b>–</b><span>no data yet</span>`)}<p>${connected()?(native?"No steps yet. Check that Steps is allowed in Health permissions.":"No steps in your last sync. Check that Steps is in your Shortcut."):andWeb?"Enter your steps by hand from your phone or watch.":"Connect Apple Health to bring in your steps, or enter them by hand."}</p>${connected()?syncBtn():connBtn()}</section>`+goals;
  const l7=H.lastDays(st.days,shift(t,-1),7,x=>x.st).filter(x=>x.v!=null),avg=H.mean(l7.map(x=>x.v)),sk=H.streak(st.days,t,goalOf);
  let h=`<section class="card hgap"><div class="cth"><h3>Today</h3><span class="mut">${isTrain(t)?"Training day":"Rest day"} · goal ${n0(g)}</span></div><div class="hsteps">${ring(p,70,13,s==null?`<b>–</b><span>not synced today</span>`:`<b>${n0(s)}</b><span>steps</span>`)}<div class="hfacts"><div><b>${s==null?"–":Math.floor(p*100)+"%"}</b><span>of goal</span></div><div><b>${s==null?"–":s>=g?"Done":n0(g-s)}</b><span>${s!=null&&s>=g?"goal reached":"steps to go"}</span></div><div><b>${o.km!=null?o.km.toFixed(1)+" km":"–"}</b><span>walking + running</span></div></div></div><p class="mut hsrc">${st.last?"Synced "+ago(st.last)+". ":""}${o.q&&o.q.st?"Source: "+o.q.st.map(esc).join(", "):""}</p>${connected()?syncBtn("sm"):""} ${B("man","Enter by hand","sm ghost")}</section>
  <div class="tiles"><div class="tile"><b>${avg==null?"–":n0(avg)}</b><span>Average, last ${l7.length||7} day${l7.length===1?"":"s"} before today</span></div><div class="tile"><b>${sk} day${sk===1?"":"s"}</b><span>Goal streak</span></div></div>`;
  let list,lab,tip,line,rows;
  if(hv==="12"){list=[];const n=parseD(t);for(let i=11;i>=0;i--){const m=new Date(n.getFullYear(),n.getMonth()-i,1),k=H.ymd(m).slice(0,7),v=Object.keys(st.days).filter(d=>d.startsWith(k)&&d<t&&st.days[d].st!=null).map(d=>[st.days[d].st,goalOf(d)]);const a=H.mean(v.map(x=>x[0]));list.push({d:k+"-01",v:a,n:v.length,hits:v.filter(x=>x[0]>=x[1]).length,hit:a!=null&&a>=H.mean(v.map(x=>x[1]))})}
    lab=o=>parseD(o.d).toLocaleDateString(undefined,{month:"narrow"});const mn=o=>parseD(o.d).toLocaleDateString(undefined,{month:"long",year:"numeric"});tip=o=>o.v==null?mn(o)+": no data":`${mn(o)}: ${n0(o.v)} a day · goal met ${o.hits} of ${o.n} days`;line=null;rows=list.filter(o=>o.v!=null).reverse().map(o=>[mn(o),n0(o.v),`${o.hits}/${o.n}`])}
  else{list=H.lastDays(st.days,t,+hv,x=>x.st).map(o=>({...o,hit:o.v!=null&&o.v>=goalOf(o.d)}));lab=o=>hv==="7"?wd(o.d):String(+o.d.slice(8));tip=o=>o.v==null?dn(o.d)+": no data":`${dn(o.d)}: ${n0(o.v)} steps · ${Math.floor(o.v/goalOf(o.d)*100)}% of goal`;line=list.map(o=>goalOf(o.d));rows=list.filter(o=>o.v!=null).reverse().map(o=>[dn(o.d),n0(o.v),Math.floor(o.v/goalOf(o.d)*100)+"%"])}
  const mx=Math.max(1,...list.map(o=>o.v||0),...(line||[]))*1.08;
  return h+`<section class="card hgap"><h3>History</h3>${seg("shv",hv,[["7","Week"],["30","Month"],["12","Year"]])}${bars(list,{max:mx,line,unit:"Steps",lab,tip})}<div class="hkey"><span><i style="background:var(--acc)"></i>Goal met</span><span><i style="background:#6f8a3f"></i>Below goal</span>${line?"<span>- - Goal</span>":"<span>Daily average</span>"}</div><p class="htip" aria-live="polite">Tap a bar for details.</p>${table([hv==="12"?"Month":"Day",hv==="12"?"Daily average":"Steps",hv==="12"?"Goal met":"Of goal"],rows)}</section>`+goals}

/* ---------- health ---------- */
const latest=k=>{const d=Object.keys(st.days).filter(x=>st.days[x][k]!=null).sort().pop();return d?{d,v:st.days[d][k],q:st.days[d].q&&st.days[d].q[k]}:null};
// readings too old to describe you now. Weight changes slowly, so it gets longer
const stale=(k,d)=>d<shift(today(),k==="kg"||k==="bf"?-14:-3),oldTag='<em class="hold">Out of date</em>';
// a past day's resting energy far below normal means the watch was worn for only part of it
const partDay=l=>{const b=window.HR&&Energy.bmr(HR._.profile(l.d));return !!b&&l.d<today()&&l.v<.8*b};
const val=(k,v)=>METRICS[k].d?v.toFixed(METRICS[k].d===2?1:METRICS[k].d):n0(v);
function sessionTimes(){const o=[];for(let n=1;n<=WEEKS.length;n++)DAYS.forEach(d=>{const s=W(n).s[d.id];if(s&&s.start&&s.fin&&s.fin-s.start<216e5)o.push({s:s.start,e:s.fin,t:`${d.name}, week ${n}`})});
  // workouts from before a program reset still count towards the energy burned on their day
  ((D("past").l)||[]).forEach(r=>{for(const k in r.w)Object.keys(r.w[k].s||{}).forEach(id=>{const s=r.w[k].s[id];if(s&&s.start&&s.fin&&s.fin-s.start<216e5)o.push({s:s.start,e:s.fin,t:`${(planDays(r.plan).find(d=>d.id===id)||{}).name||"Workout"}, earlier program`})})});return o}
const linked=(w,ss)=>ss.find(x=>Math.min(x.e,w.e)-Math.max(x.s,w.s)>.4*Math.min(x.e-x.s||6e4,w.e-w.s));
const freeWeights=()=>{const e=D("body").e;return Object.keys(st.days).filter(d=>st.days[d].kg!=null&&e[d]==null&&d<=today())};
function connCard(){
  if(native){const on=connected(),need=nerr&&nerr.code==="auth",none=on&&st.full&&!syncing?["st","sleep","rhr","hrv","ae","km"].filter(k=>!cfg().hide.includes(k)&&(k==="sleep"?!Object.values(st.days).some(d=>d.s):!latest(k))):[],ex=expires&&new Date(expires),left=ex?(ex-Date.now())/864e5:99;
    return `<section class="card hgap"><div class="cth"><h3>Apple Health</h3><span class="hstat" data-hst>${statHTML()}</span></div>
    <p id="herr" class="verdict" role="alert" ${nerr?"":"hidden"}>${nerr?esc(ERR[nerr.code]||"Apple Health couldn’t be read. Tap Sync Health Data to try again."):""}</p>
    ${on?`<p class="mut" style="margin:4px 0 10px">${st.full?lastTxt():"First sync: this can take a minute."} ${droid?"It updates every minute while the app is open, and about every 15 minutes in the background when Android allows.":`It refreshes when you open the app or this tab${CAP?", and in the background when iOS allows":""}.`}</p>${st.miss&&st.miss.length?`<p class="verdict">Couldn’t read this time: ${esc(st.miss.join(", "))}.</p>`:""}<div class="cacts">${need?B("guide","Allow access","acc"):syncBtn()}${B("perms","Health permissions","ghost")}${droid?B("apps","My watch isn’t showing","ghost"):""}</div>${none.length&&!need?`<p class="mut" style="font-size:12.5px;margin:10px 0 0">Nothing found for ${none.map(k=>k==="sleep"?"sleep":METRICS[k].n.toLowerCase()).join(", ")}. Either it wasn’t recorded or it’s switched off in Health permissions.</p>`:""}`
    :`<p style="margin:4px 0 10px">${droid?"Samsung Health, Fitbit, Garmin and other apps can save to Health Connect.":"Your iPhone, Apple Watch and AirPods already save to Apple Health."} Allow access once and it syncs inside this app.</p>${B("guide","Connect Apple Health","acc cbig")}`}
    <p class="mut" style="font-size:12.5px;margin:10px 0 0">Read-only. Your readings stay on this phone and work offline.</p>
    ${left<31?`<p class="${left<2?"verdict":"mut"}" style="font-size:12.5px;margin:10px 0 0">This install works until <b>${esc(dn(H.ymd(ex)))}, ${clock(ex)}</b>. Before then, connect to your Mac and press Run in Xcode. Your data stays.</p>`:""}</section>`}
  if(andWeb)return `<section class="card hgap"><h3>Health data${onAndroid?" on Android":""}</h3><p style="margin:4px 0 10px">${onAndroid?"A website can’t read Health Connect. Here you can enter readings by hand. The Android app syncs by itself.":"Apple Health works on an iPhone. Here you can enter readings by hand."}</p>${onAndroid?B("getapp","Get the Android app","acc cbig"):""}${B("man","Enter by hand",onAndroid?"cbig":"acc cbig")}${onAndroid?"":`<label class="btn cbig hfile">Import a Health export file<input type="file" id="hfile" accept=".zip,.xml,.txt,application/zip,text/xml,text/plain" hidden></label>`}<p class="mut" style="font-size:12.5px;margin:0">Everything stays on this phone.</p></section>`;
  return `<section class="card hgap"><div class="cth"><h3>Apple Health</h3><span class="hstat" data-hst>${statHTML()}</span></div>
  <p id="herr" class="verdict" role="alert" ${nerr?"":"hidden"}>${nerr?esc(ERR[nerr.code]||ERR.cfail):""}</p>
  ${connected()?`<p class="mut" style="margin:4px 0 10px">${st.last?`Last successful sync: <b style="color:var(--ink)">${dn(H.ymd(new Date(st.last)))}, ${clock(st.last)}</b>`:"Nothing synced yet. Finish the setup, then tap Sync Health Data."}</p>${syncBtn("acc cbig")}`
  :`<p style="margin:4px 0 10px">Your iPhone, Apple Watch and AirPods already save to Apple Health. One shortcut brings those readings here.</p>${B("guide","Connect Apple Health","acc cbig")}`}
  <details class="tools"><summary>${connected()?"Setup & troubleshooting":"Other options"}</summary>${connected()?B("guide",st.last?"Setup & back tap":"Continue setup","cbig")+B("help","Troubleshoot","cbig")+(cloud()?B("cloud","Automatic sync settings","cbig"):B("cloud","Set up automatic sync","cbig")+B("paste","Paste data","cbig")):""}${B("man","Enter by hand","cbig")}<label class="btn cbig hfile">Import a Health export file<input type="file" id="hfile" accept=".zip,.xml,.txt,application/zip,text/xml,text/plain" hidden></label>${connected()?B("off","Disconnect Apple Health","cbig ghost"):""}
  <p class="mut" style="font-size:12.5px;margin:0">${cloud()?"Readings pass through your private GitHub repository, which is cleared after each sync.":"Everything stays on this phone."} It’s read-only: this app never writes to Apple Health.</p></details></section>`}
function healthView(){
  let h=connCard();const ks=Object.keys(METRICS).filter(k=>latest(k)&&!cfg().hide.includes(k));
  if(ks.length){const sel=ks.includes(ui.hsel)?ui.hsel:"";
    h+=`<div class="hmet">${ks.map(k=>{const l=latest(k);return `<button class="tile" data-hl="met" data-k="${k}" aria-pressed="${k===sel}"><span>${METRICS[k].n}</span><b>${val(k,l.v)}<small> ${METRICS[k].u}</small></b><span>${l.d===today()?"Today":dn(l.d)}${k==="be"&&partDay(l)?" · part day":""}${k==="rhr"&&(st.days[l.d].o||{}).rhr==="e"?" · estimated":""}${stale(k,l.d)?" "+oldTag:""}</span></button>`}).join("")}</div>`;
    if(sel){const l=H.lastDays(st.days,today(),30,x=>x[sel]),v=l.filter(x=>x.v!=null),M=METRICS[sel],a=H.mean(v.map(x=>x.v));
      h+=`<section class="card hgap" id="hdet"><div class="cth"><h3>${M.n}</h3><span class="mut">Last 30 days</span></div>${v.length?(M.k==="sum"?bars(l.map(o=>({...o,hit:true})),{max:Math.max(...v.map(x=>x.v))*1.08,unit:M.n,lab:o=>String(+o.d.slice(8)),tip:o=>o.v==null?dn(o.d)+": no data":`${dn(o.d)}: ${val(sel,o.v)} ${M.u}`}):trend(l,sel))+`<p class="htip" aria-live="polite">Average ${val(sel,a)} ${M.u} over ${v.length} day${v.length>1?"s":""}. Tap the chart for a day.</p>`+table(["Day",M.u||"Count"],v.slice().reverse().map(o=>[dn(o.d),val(sel,o.v)])):`<p class="mut">Nothing in the last 30 days.</p>`}${srcTxt(latest(sel).q)}${sel==="rhr"&&(st.days[latest(sel).d].o||{}).rhr==="e"?`<p class="mut hsrc">Estimated: your watch app shares heart rate but not resting heart rate, so this is your lowest half-hour average each day.</p>`:""}${sel==="ae"||sel==="be"?`<p class="mut hsrc">Used in your energy estimate. It never changes your calorie target by itself.</p>`:""}</section>`}
    const fw=freeWeights();if(fw.length)h+=`<section class="card hgap"><h3>Weigh-ins</h3><p class="mut" style="margin:4px 0 10px">${fw.length} weigh-in${fw.length>1?"s":""} from Apple Health ${fw.length>1?"are":"is"} on days you haven’t logged in Body.</p>${B("bw","Add to Body tab","sm")}</section>`}
  if(st.wo.length){const ss=sessionTimes(),n=ui.hwo||6;
    h+=`<section class="card hgap"><h3>Workouts</h3><p class="mut" style="margin:2px 0 4px;font-size:13px">Kept separate from your workout log, so nothing is counted twice.</p>${st.wo.slice(0,n).map(w=>{const k=linked(w,ss);return `<div class="pr"><span><b>${esc(w.t)}</b><br><span class="mut">${dn(H.ymd(new Date(w.s)))}, ${clock(w.s)} · ${hm((w.e-w.s)/6e4)}${w.km?" · "+w.km+" km":""}${w.kcal?" · "+n0(w.kcal)+" kcal":""}</span><br><span class="mut">${k?`<b class="hlink">Same session as ${esc(k.t)}</b> · `:""}${esc(w.src)}</span></span><span class="hhr">${w.ha?`<b>${w.ha}</b> avg bpm${w.hx?`<br>${w.hx} max`:""}`:""}</span></div>`}).join("")}${st.wo.length>n?B("morewo","Show more","sm ghost"):""}</section>`}
  const src=Object.keys(st.src).sort((a,b)=>order(a)-order(b));
  if(src.length)h+=`<section class="card hgap"><h3>Data sources</h3><p class="mut" style="margin:2px 0 4px;font-size:13px">${native?"Apple Health merges readings from your devices, so nothing is counted twice. For sleep, the highest one with sleep stages is used.":"When two devices record the same minutes, only the higher one counts. Reordering applies from the next sync."}</p>${src.map((s,i)=>`<div class="hrow"><span><b>${i+1}. ${esc(s)}</b><small>${st.src[s].m.map(k=>k==="sleep"?"Sleep":k==="wo"?"Workouts":k==="hr"?"Heart rate":METRICS[k].n).join(", ")} · ${dn(H.ymd(new Date(st.src[s].last)))}</small></span>${i?B("up","↑","sm",`data-s="${esc(s)}" aria-label="Move ${esc(s)} up"`):""}</div>`).join("")}</section>`;
  const sw=(k,on,t,x)=>`<button class="hsw" data-hl="tog" data-k="${k}" role="switch" aria-checked="${on}"><span>${t}${x?`<small>${x}</small>`:""}</span><i></i></button>`;
  h+=`<section class="card hgap"><h3>Settings</h3>${sw("nowatch",!!cfg().nowatch,"I don’t use a watch or tracker","Uses your phone’s readings and estimates, and hides HRV.")}${sw("bak",cfg().bak,"Include health data in backups","Off keeps it out of the backup file.")}
  <details class="tools"><summary>What to import</summary>${[["sleep","Sleep"],...Object.keys(METRICS).filter(k=>!SKIP.includes(k)).map(k=>[k,METRICS[k].n])].map(([k,n])=>sw("m:"+k,!cfg().hide.includes(k),n)).join("")}<p class="mut" style="font-size:12.5px">Body weight isn’t imported. Log it in the Body tab.</p></details>
  ${native?"":`<details class="tools"><summary>Apple Health permissions</summary><p style="font-size:13.5px">iOS controls these, not this app. On your iPhone open <b>Settings → Apps → Health → Data Access & Devices → Shortcuts</b> and switch readings on or off. This app only ever sees what your shortcut copies.</p></details>`}
  ${(native&&connected())||(!connected()&&Object.keys(st.src).length)?B("off","Disconnect Apple Health","sm ghost"):""}</section>`;
  return h}
function trend(l,k){const Wd=320,Ht=130,v=l.filter(o=>o.v!=null).map(o=>o.v);let lo=Math.min(...v),hi=Math.max(...v);const p=Math.max((hi-lo)*.15,hi*.01);lo-=p;hi+=p;const gw=(Wd-34)/l.length,x=i=>34+(i+.5)*gw,y=q=>8+(hi-q)/(hi-lo)*(Ht-16);let path="",pen=0,g="";
  [0,.5,1].forEach(f=>{const q=lo+(hi-lo)*f;g+=`<line x1="34" x2="${Wd}" y1="${y(q)}" y2="${y(q)}" stroke="var(--line)"/><text x="30" y="${y(q)+4}" text-anchor="end" font-size="10.5" fill="var(--mut)">${val(k,q)}</text>`});
  let last=-9;l.forEach((o,i)=>{if(o.v!=null){path+=(pen&&i-last<=3?"L":"M")+x(i)+" "+y(o.v);pen=1;last=i}if(i%6===0)g+=`<text x="${x(i)}" y="${Ht+14}" text-anchor="middle" font-size="10.5" fill="var(--mut)">${+o.d.slice(8)}</text>`});
  g+=`<path d="${path}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round"/>`;l.forEach((o,i)=>{g+=`<g data-tip="${dn(o.d)}: ${o.v==null?"no data":val(k,o.v)+" "+METRICS[k].u}"><rect x="${x(i)-gw/2}" y="0" width="${gw}" height="${Ht}" fill="transparent"/>${o.v!=null?`<circle cx="${x(i)}" cy="${y(o.v)}" r="3.5" fill="var(--acc)" stroke="var(--p1)" stroke-width="1.5"/>`:""}</g>`});
  return `<svg class="chart" viewBox="0 0 ${Wd} ${Ht+20}" role="img" aria-label="${METRICS[k].n}, last 30 days">${g}</svg>`}
const order=s=>{const i=cfg().prio.indexOf(s);return i<0?50+(st.src[s].k??2):i};

/* ---------- setup guide ---------- */
const BLOCKS=[["#steps","Steps","Steps"],["#sleep","Sleep","Sleep (Sleep Analysis)"],["#hrv","Heart rate variability","Heart Rate Variability"],["#resting hr","Resting heart rate","Resting Heart Rate"],["#distance","Distance","Walking + Running Distance, unit km"],["#active","Active energy","Active Energy, unit kcal"],["#resting energy","Resting energy","Resting Energy, unit kcal"],["#exercise","Exercise minutes","Exercise Minutes, unit min"],["#weight","Body weight","Weight, unit kg"],["#body fat","Body fat","Body Fat Percentage"],["#respiratory","Respiratory rate","Respiratory Rate"],["#oxygen","Blood oxygen","Blood Oxygen (Oxygen Saturation)"],["#vo2","VO₂ max","Cardio Fitness (VO₂ Max)"],["#workouts","Workouts","Workouts: use Type instead of Value"],["#heart rate","Workout heart rate","Heart Rate, last 1 day only (large)"]];
const KEEP=["#steps","#sleep","#hrv","#resting hr","#distance","#active","#resting energy"]; // everything the Recovery screen uses
const tpl=h=>h+"\n\n=\n\n=\n\n=\n";
const v=t=>`<em class="hvar">${t}</em>`;
const ICL=`<a class="btn acc cbig" style="display:grid;color:var(--accink)" href="${INSTALL}" target="_blank" rel="noopener" data-hl="install">Download Health Sync Shortcut</a>`;
// the setup checklist. The first unfinished step is open; finished ones are ticked and folded away
const KEYURL="https://github.com/settings/personal-access-tokens/new?name=Hypertrophy+12&description=Health+sync+for+my+gym+app&contents=write&expires_in=none";
function setup(){const on=cloud(),r=on?H12Cloud.repo():"",own=sc()===SC,got=!!st.last&&st.via==="shortcut",L=(u,t)=>`<a class="btn cbig" style="display:grid" href="${u}" target="_blank" rel="noopener">${t}</a>`;
  const steps=[
    ["Make your private storage",on,`<p>This is a free, private space on GitHub that only you can open.</p>${L("https://github.com/new?name=gym-health&visibility=private","Open GitHub")}<ol class="cmet"><li>Sign in, or create a free account.</li><li>Keep the name <b>gym-health</b>.</li><li>Choose <b>Private</b>.</li><li>Turn on <b>Add README</b>, then tap <b>Create repository</b>.</li></ol>`],
    ["Make your key",on,`<p>The key (GitHub calls it a token) lets your shortcut save to your storage.</p>${L(KEYURL,"Open the key page")}<ol class="cmet"><li>Under Expiration check that it says <b>No expiration</b>, so your sync never stops.</li><li>Under Repository access choose <b>Only select repositories</b>, then pick <b>gym-health</b>.</li><li>Under Permissions check that <b>Contents</b> says <b>Read and write</b>.</li><li>Tap <b>Generate token</b> and copy it straight away. GitHub shows it once.</li></ol>`],
    ["Paste them here",on,on?`<p>Saved: <b>${esc(r)}</b></p>`:`<label class="field"><span>Storage name</span><input id="cl_r" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="your-github-name/gym-health"></label><label class="field"><span>Key</span><input id="cl_k" type="password" autocomplete="off" placeholder="github_pat_…"></label>${B("cloudgo","Save and check","acc cbig",'data-next="1"')}<p id="cl_m" class="mut" role="alert"></p><p class="mut" style="font-size:13px">Your key stays on this phone. Never share it.</p>`],
    ["Download the shortcut",got||own,`${ICL}<ol class="cmet"><li>Tap <b>Add Shortcut</b>.</li><li>In the Shortcuts app tap <b>•••</b> on <b>${SHARED}</b>.</li><li><b>First box:</b> delete all the text, then paste your key. It starts with <b>github_pat_</b>.</li><li><b>Second box:</b> delete all the text, then paste your storage name, like <b>sam123/gym-health</b>.</li><li>Change nothing else, then go back to save.</li></ol><p class="mut" style="font-size:13px">If it asks for these when you add it, paste them there instead.</p>${on?`<div class="cacts">${B("copykey","Copy my key")}${B("copy","Copy storage name","",`data-c="${esc(r)}"`)}</div>`:`<p class="mut">Finish step 3 first, and buttons to copy both appear here.</p>`}`],
    ["Sync for the first time",got,`<ol class="cmet"><li>In the iPhone <b>Settings</b> app open <b>Apps → Shortcuts → Advanced</b> and turn on <b>Allow Sharing Large Amounts of Data</b>.</li><li>Tap the button below, and choose <b>Allow</b> or <b>Always Allow</b> each time iOS asks.</li><li>When it finishes, tap the small <b>◂</b> at the top left to come back.</li></ol>${on?`${B("runsc","Run the shortcut","acc cbig")}`:`<p class="mut">Finish step 3 first.</p>`}`],
    ["Turn on double back tap",!!cfg().bt,`<p>Tap the back of your iPhone twice to sync, without leaving the app you’re in.</p><ol class="cmet"><li>In the iPhone <b>Settings</b> app open <b>Accessibility → Touch → Back Tap</b>.</li><li>Tap <b>Double Tap</b>.</li><li>Scroll down to Shortcuts and choose <b>${esc(sc())}</b>.</li></ol><p class="mut" style="font-size:13px">Your iPhone must be unlocked. With this app open on Progress, new readings appear by themselves within about half a minute. <b>Sync Health Data</b> checks straight away.</p>${B("btdone","Done","cbig")}`],
    ["Optional: sync by itself",!!cfg().am,`<ol class="cmet"><li>In the Shortcuts app open <b>Automation → + → App</b>.</li><li>Choose 2 or 3 apps you open every day. This app won’t be in the list, and that’s fine.</li><li>Choose <b>Is Opened</b> and <b>Run Immediately</b>.</li><li>Choose <b>${esc(sc())}</b>.</li></ol>${B("amdone","Done","cbig")}`]];
  const now=steps.findIndex(x=>!x[1]),n=steps.filter(x=>x[1]).length;
  sheet(`<h3>Connect Apple Health</h3><p class="mut" style="margin:0 0 6px">${n===steps.length?"All done. Open any step to see it again.":`About 10 minutes, once. ${n} of ${steps.length} done.`}</p>${steps.map(([t,d,h],i)=>`<details class="tools hstep" ${i===now?"open":""}><summary>${d?'<b style="color:var(--acc)">✓</b> ':""}${i+1}. ${t}</summary>${h}</details>`).join("")}
<details class="tools"><summary>I don’t want a GitHub account</summary><p>You can build a shortcut that copies your readings, and paste them in here yourself. Back tap can’t fill them in by itself this way.</p>${B("build","Build it myself","sm")}</details>`);
  const o=document.querySelector("#sheet .hstep[open]");if(o&&now>0)o.scrollIntoView({block:"center"})}
let ownTaps=0; // tapping the Troubleshoot title 5 times brings back the choice of a self-built shortcut
function help(){sheet(`<h3 data-hl="ownshow">Troubleshoot</h3>
${cfg().own?`<div class="fsec">Which shortcut do you use?</div>${[SHARED,SC].map(n=>`<button class="hsw" data-hl="scname" data-v="${esc(n)}" role="radio" aria-checked="${sc()===n}"><span>${esc(n)}<small>${n===SC?"The one you built yourself":"The ready-made one"}</small></span><i></i></button>`).join("")}`:`<div class="fsec">Your shortcut</div><p><b>${esc(sc())}</b></p>`}<p class="mut" style="font-size:13px">The name in Shortcuts must match exactly.</p>
${iosWeb?`<div class="fsec">Run it from here</div>${B("runsc","Run shortcut now","cbig")}<p class="mut" style="font-size:13px">This opens the Shortcuts app. Double back tap does the same without leaving this app.</p>`:""}
<div class="fsec">Coming back after “Run shortcut now”</div><button class="hsw" data-hl="tog" data-k="ret" role="switch" aria-checked="${!!cfg().ret}"><span>Try to come back by itself<small>Only works on some iOS versions. Turn it off if Shortcuts shows an error or Safari opens.</small></span><i></i></button>
<details class="tools"><summary>Shortcuts says it can’t find the shortcut</summary><p>Add it again below, or rename yours to match the name above. If Shortcuts added a number to the end of the name, remove it.</p></details>
<details class="tools"><summary>The shortcut ran, but nothing arrived</summary><p>Open it in Shortcuts and run it there. <b>401</b> means the key is wrong or expired. <b>404</b> means the storage name is wrong, or the key doesn’t include it. <b>422</b> means the date in the file name needs the format <b>yyyy-MM-dd-HHmmss</b>.</p></details>
<details class="tools"><summary>Some readings are missing</summary><p>In the iPhone <b>Settings</b> app open <b>Apps → Health → Data Access & Devices → Shortcuts</b> and turn them on. Sleep, HRV and resting heart rate also need an Apple Watch worn that day. The shortcut must include the reading too.</p></details>
<details class="tools"><summary>I don’t have a watch</summary><p>Your iPhone records steps and distance by itself. For active energy, open Apple’s <b>Fitness</b> app and set a Move goal. AirPods Pro 3 can add heart rate during workouts.</p><p>Type in your resting heart rate and weight with <b>Enter by hand</b>. Then turn on <b>I don’t use a watch or tracker</b> in Progress → Health → Settings.</p></details>
${ICL.replace("Download Health","Reinstall Health")}${B("guide","Show all setup steps","cbig")}${B("off","Disconnect Apple Health","cbig ghost")}`)}
function guide(){sheet(`<h3>Connect Apple Health</h3><p class="mut" style="margin:0 0 6px">You build one shortcut, once. Start with Steps, test it, then add the rest. Wording can differ slightly between iOS versions.</p>
<div class="fsec">1. Allow it</div><p>Open <b>Settings → Apps → Shortcuts → Advanced</b> and turn on <b>Allow Sharing Large Amounts of Data</b>.</p>
<div class="fsec">2. Make the shortcut</div><p>In the <b>Shortcuts</b> app tap <b>+</b>, then rename it to exactly:</p>${copyRow(sc())}
<div class="fsec">3. Add Steps (3 actions)</div><ol class="cmet"><li>Add <b>Find Health Samples</b>. Set Type to <b>Steps</b>. Add the filter <b>Start Date is in the last 3 days</b>. Sort by <b>Start Date</b>, <b>Oldest First</b>. Leave Group By and Limit off.</li>
<li>Add <b>Text</b> and make it look like this. ${B("copy","Copy the layout","sm",`data-c="${esc(tpl("#steps"))}"`)}<pre class="hpre">#steps
${v("Health Samples → Value")}
=
${v("Health Samples → Start Date")}
=
${v("Health Samples → End Date")}
=
${v("Health Samples → Source")}</pre>For each green line, insert the <b>Health Samples</b> variable from above the keyboard, tap it, and choose the detail shown. For both dates pick <b>ISO 8601</b> and turn on <b>Include ISO 8601 Time</b>.</li>
<li>Add <b>Add to Variable</b> and name the variable <b>H12</b>. It should add the Text from the step above.</li></ol>
<div class="fsec">4. Finish it</div><ol class="cmet"><li>Add another <b>Text</b> holding only the <b>H12</b> variable.</li><li>Add <b>Copy to Clipboard</b>.</li><li>Optional: add <b>Open URLs</b> with this link, to jump back here by itself. It works on some iOS versions only, so remove it if it opens nothing.${copyRow("webapp://"+location.host+location.pathname.replace(/index\.html$/,""))}</li></ol>
<div class="fsec">5. Test it</div><p>Tap below. Allow Health access when iOS asks, come back here, then tap <b>Paste health data</b>.</p>${B("runsc","Test the shortcut","acc cbig")}
<div class="fsec">6. Add more readings</div><p>For each one, repeat step 3 above the final Text. Change the Type and the first line. Add Sleep next, then HRV and Resting heart rate, which the readiness score uses.</p>
<table class="tbl"><thead><tr><th>Type in Find Health Samples</th><th>First line</th></tr></thead><tbody>${BLOCKS.filter(([h])=>KEEP.includes(h)).map(([h,,t])=>`<tr><td>${esc(t)}</td><td>${B("copy",esc(h),"sm",`data-c="${esc(tpl(h))}" aria-label="Copy layout for ${esc(h)}"`)}</td></tr>`).join("")}</tbody></table>
<p class="mut" style="font-size:13px">Your watch and phone may both record steps. That’s expected: this app removes the overlap. If a value is missing, open Settings → Apps → Health → Data Access & Devices → Shortcuts.</p>
<div class="fsec">No shortcut? Use the export file</div><p>In the <b>Health</b> app tap your picture, then <b>Export All Health Data</b>. Save the zip to Files and import it in Progress → Health. It’s also the best way to load your past year.</p>`)}
function cloudSheet(){if(!cloud()){setup();return}const r=H12Cloud.repo();
  sheet(`<h3>Automatic sync</h3><p><span class="hdot on"></span>On, using <b>${esc(r)}</b></p><p class="mut">Your shortcut saves readings there. This app collects them, then clears it.</p>${B("guide","Setup & back tap","cbig")}
  <details class="tools"><summary>Replace key</summary><p>Use this if your key was lost or deleted. <a href="${KEYURL}" target="_blank" rel="noopener">Make a new one</a>, then paste it here and in the first box of your shortcut.</p><label class="field"><span>Storage name</span><input id="cl_r" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="your-github-name/gym-health" value="${esc(r)}"></label><label class="field"><span>New key</span><input id="cl_k" type="password" autocomplete="off" placeholder="github_pat_…"></label>${B("cloudgo","Save and check","acc cbig")}<p id="cl_m" class="mut" role="alert"></p></details>
  ${B("cloudoff","Turn off automatic sync","cbig ghost")}`)}
async function cloudGo(){const m=$("#cl_m"),b=document.querySelector('[data-hl="cloudgo"]');m.textContent="Checking…";b.disabled=true;
  try{await H12Cloud.connect($("#cl_r").value,$("#cl_k").value);$("#cl_k").value="";nerr=null;tried=0;keepScroll();if(b.dataset.next){setup();toast("Storage is ready. Now add the shortcut")}else m.textContent="Saved, and your new key works. Put it in your shortcut too.";cloudSync()}catch(e){m.textContent=ERR[e&&e.code]||ERR.cfail}b.disabled=false}
const copyRow=t=>`<div class="hcopy"><code>${esc(t)}</code>${B("copy","Copy","sm",`data-c="${esc(t)}"`)}</div>`;

/* ---------- syncing ---------- */
const pend=()=>{try{const t=+localStorage.getItem(PEND);return t&&Date.now()-t<9e5}catch(e){return false}},setPend=on=>{try{on?localStorage.setItem(PEND,Date.now()):localStorage.removeItem(PEND)}catch(e){}};
let left=false,launching=false,launched=0;
// one-tap retry, shown when a sync didn't work
function nudge(t){let e=$("#hnudge");if(!t){if(e)e.remove();return}
  if(!e){e=document.createElement("section");e.id="hnudge";e.className="card hgap";e.setAttribute("role","status");$("#main").before(e)}
  e.innerHTML=`<p style="margin:0 0 8px">${t}</p><div class="cacts">${B("runsc","Run shortcut again","acc")}${B("nudgeoff","Not now","ghost")}</div>`}
// opens Shortcuts and runs the shortcut. Only ever called by a tap: the app never opens Shortcuts by itself
function sync(){if(launching)return;
  launching=true;launched=Date.now();setPend(true);left=false;nudge();closeSheet();
  const n=encodeURIComponent(sc()),home=navigator.standalone||matchMedia("(display-mode: standalone)").matches,me=(home?"webapp://"+location.host:location.origin)+location.pathname.replace(/index\.html$/,"");
  try{location.href=cfg().ret?`shortcuts://x-callback-url/run-shortcut?name=${n}&x-success=${encodeURIComponent(me)}`:"shortcuts://run-shortcut?name="+n}catch(e){}
  setTimeout(()=>{launching=false;if(left||document.visibilityState!=="visible")return;
    if(cloud()){setPend(false);cloudSync(true).then(n=>{if(left)return;if(n>0)toast("New readings added");else nudge(n<0?esc(ERR[nerr.code]||ERR.cfail):"The Shortcuts app didn’t open. Check that your shortcut is named “"+sc()+"”, then try again.")})}
    else pasteSheet("The Shortcuts app didn’t open here. On your iPhone you can also run “"+sc()+"” yourself, then paste.")},3000)}
// back from Shortcuts: its upload can arrive a little later, so look a few times. This never opens Shortcuts again
let job=0;
async function collect(){const me=++job,first=!st.last;let n=0;
  for(const w of [0,4,6,10,15]){if(w)await new Promise(r=>setTimeout(r,w*1000));if(me!==job||document.visibilityState!=="visible")return;
    for(let i=0;syncing&&i<80;i++)await new Promise(r=>setTimeout(r,500));
    n=await cloudSync(true);if(n)break}
  if(me!==job)return;setPend(false);
  if(n>0){toast("Apple Health is up to date");if(first&&!$("#sheet").classList.contains("on"))setup()}else if(!n){nerr={code:"cnone"};if(ui.tab==="prog")softRender();else nudge(ERR.cnone)}}
// the Sync Health Data button: collects what the shortcut last sent, and never opens Shortcuts. An upload can take a few seconds, so it looks 3 times
async function fetchNow(){if(looking)return;
  job++;setPend(false);nudge();looking=true;paint();let n=0;
  try{for(const w of [0,5,7]){if(w)await new Promise(r=>setTimeout(r,w*1000));
    for(let i=0;syncing&&i<80;i++)await new Promise(r=>setTimeout(r,500));
    if(!cloud())return;n=await cloudSync(true);if(n)break}}
  finally{looking=false;paint()}
  if(n>0)toast("New readings added");else if(n<0)toast("Sync didn’t finish");
  else if(!st.last){if(!busy()&&!$("#sheet").classList.contains("on"))setup();else toast("Nothing sent yet. Run your shortcut first")}
  else toast(Date.now()-st.last<12e4?"Already up to date":iosWeb?"Nothing new yet. Double tap the back of your iPhone first":"Nothing new yet. Run your shortcut first")}
function pasteSheet(msg){sheet(`<h3>Bring in your health data</h3><p>${msg||"When the shortcut has finished, tap the button, then tap <b>Paste</b> if iOS asks."}</p>${B("pastego","Paste health data","acc cbig")}<details class="tools"><summary>Paste it by hand instead</summary><textarea id="hpaste" rows="5" aria-label="Health data" placeholder="Touch and hold here, then Paste"></textarea>${B("pastebox","Import this text","sm")}</details><p id="hmsg" class="mut" aria-live="polite"></p>`)}
const say=t=>{const m=$("#hmsg");if(m)m.textContent=t;else toast(t)};
let sig=t=>{let h=5381;for(let i=0;i<t.length;i++)h=(h*33^t.charCodeAt(i))>>>0;return h+":"+t.length};
function importText(txt,quiet){
  const r=H.readText(txt);if(!r.ok){if(!quiet)say("That isn’t data from the shortcut. Run “"+sc()+"” again, then paste.");return false}
  const g=sig(txt);if(g===st.sig&&Date.now()-st.last>6e4){if(!quiet)say("That’s the same data as last time. Run the shortcut again, then paste.");return false}
  finish(r.c,"shortcut",r.warn,r.empty,g);return true}
function finish(c,via,warn,empty,g){
  const before=JSON.stringify(st);const done=H.commit(st,c,{partial:via==="shortcut"});const got=Object.keys(done);
  if(got.length){st.on=true;st.last=Date.now();st.via=via;if(g)st.sig=g;const t=today();if(st.days[t]&&!st.days[t].g)st.days[t].g=isTrain(t)?cfg().goalT:cfg().goalR;if(!save()){st=JSON.parse(before);return}}
  setPend(false);const nm=k=>k==="sleep"?"Sleep":k==="wo"?"Workouts":METRICS[k]?METRICS[k].n:"Heart rate",u=(k,n)=>k==="sleep"?`${n} night${n>1?"s":""}`:k==="wo"?`${n} workout${n>1?"s":""}`:`${n} day${n>1?"s":""}`;
  render();sheet(`<h3>${got.length?"Synced":"Nothing new came in"}</h3>${got.length?`<table class="tbl"><tbody>${got.map(k=>`<tr><td>${nm(k)}</td><td style="text-align:right">${u(k,done[k])}</td></tr>`).join("")}</tbody></table>`:"<p>The data was read, but it held no usable readings.</p>"}${empty&&empty.length?`<p class="mut">No readings for ${empty.map(nm).join(", ")}. Either none were recorded, or Health access is off for Shortcuts.</p>`:""}${warn&&warn.length?`<div class="verdict">${warn.map(esc).join("<br>")}</div>`:""}<button class="btn acc cbig" data-act="close">Done</button>`)}
async function clip(quiet){let t;try{t=await navigator.clipboard.readText()}catch(e){if(!quiet)say("iOS didn’t allow the paste. Tap again and choose Paste, or paste by hand below.");return}
  if(!t){if(!quiet)say("The clipboard is empty. Wait for the shortcut to finish, then try again.");return}importText(t,quiet)}
let reading=null;
async function importFile(f){
  if(/\.txt$/i.test(f.name)){importText(await f.text());return}
  const job=reading={};sheet(`<h3>Reading your export</h3><p id="hmsg" aria-live="polite">Starting…</p><div class="bar"><span id="hbar" style="width:0"></span></div><p class="mut">Large files take a few minutes. Keep this screen open. It reads the last ${HDAYS} days.</p>${B("stop","Stop","sm")}`);
  try{const c=await H.readExport(f,shift(today(),-HDAYS),p=>{const b=$("#hbar");if(b&&reading===job){b.style.width=p+"%";say(p?p+"% read":"Reading…")}},()=>reading!==job);if(!c||reading!==job)return;reading=null;finish(c,"file",[],[])}
  catch(e){if(reading!==job)return;reading=null;sheet(`<h3>Couldn’t read that file</h3><p>${esc(/Health|zip|iOS/.test(e.message)?e.message:"It may be incomplete or not an Apple Health export. Export it again from the Health app.")}</p><button class="btn acc cbig" data-act="close">Close</button>`)}}
function back(){if(document.visibilityState!=="visible"){left=true;
    if(launched&&Date.now()-launched<2e4&&!pend()){setPend(true);nudge()} // iOS asked first, and the answer took longer than 3 seconds
    return}
  if(native){if(ui.tab==="prog")softRender();droid?liveSync():nsync();return}
  if(pend()){if(!left)return;launched=0;if(cloud()){collect();return}
    ui.tab="prog";if(!ui.pview||ui.pview==="train")ui.pview="recov";saveUI();render();pasteSheet();clip(true)}else autoSync()}
// runs when the app opens and each time it comes back to the front: collects what a back tap or automation uploaded
function autoSync(){if(native)nsync();else if(!launching&&!pend())cloudSync()}
document.addEventListener("visibilitychange",back);addEventListener("pagehide",()=>{left=true});addEventListener("pageshow",e=>{if(e.persisted)back()});

/* ---------- events ---------- */
const keepScroll=()=>{const y=scrollY,o=[...document.querySelectorAll("#main details")].map(d=>d.open);render();document.querySelectorAll("#main details").forEach((d,i)=>{if(o[i])d.open=true});scrollTo(0,y)};
const sessOf=()=>{const nw=nextWorkout();return nw&&{...nw,s:S(nw.n,nw.id)}};
document.addEventListener("click",e=>{
  const g=e.target.closest("[data-tip]");if(g){const p=g.closest("section").querySelector(".htip");if(p)p.textContent=g.dataset.tip;return}
  const b=e.target.closest("[data-hl]");if(!b)return;const k=b.dataset.hl,x=b.dataset;
  if(k==="view"){ui.pview=x.v;saveUI();render();scrollTo(0,0)}
  else if(k==="shv"){ui.shv=x.v;saveUI();keepScroll()}
  else if(k==="met"){ui.hsel=ui.hsel===x.k?"":x.k;saveUI();keepScroll();const d=$("#hdet");if(d)d.scrollIntoView({block:"nearest"})}
  else if(k==="morewo"){ui.hwo=(ui.hwo||6)+20;keepScroll()}
  else if(k==="connect"||(native&&k==="guide"))connect();else if(k==="later"){hello(false);closeSheet()}
  else if(k==="felt"){const t=today(),o=st.days[t]=st.days[t]||{},v=+x.v;delete o.ci;if(o.fe===v)delete o.fe;else o.fe=v;save();keepScroll()}
  else if(k==="apps")sheet(`<h3>Watch and fitness apps</h3><p>Readings reach this app through Health Connect, so your watch’s own app must be sharing with it.</p>${watchHelp(true)}<button class="btn acc cbig" data-act="close">Done</button>`)
  else if(k==="getapp"||k==="isdroid")androidSheet();else if(k==="isiphone")iphoneSheet();else if(k==="web"){picked("web");closeSheet()}
  else if(k==="iphsync"){picked("ios");closeSheet();setup()}else if(k==="iphok"){picked("ios");closeSheet()}else if(k==="gotapk")picked("android")
  else if(k==="perms"&&droid)call("settings").catch(()=>toast("Open Health Connect from Android Settings"));
  else if(k==="perms")sheet(`<h3>Health permissions</h3><p>iOS keeps these switches, and doesn’t tell apps which ones are off.</p><ol class="cmet"><li>Open the iPhone <b>Settings</b> app.</li><li>Tap <b>Apps → Health → Data Access & Devices</b>.</li><li>Tap <b>Hypertrophy 12</b> and turn on what you want to see.</li><li>Come back here. It syncs again by itself.</li></ol><button class="btn acc cbig" data-act="close">Done</button>`)
  else if(k==="guide")setup();else if(k==="build")guide();else if(k==="ownshow"){if(++ownTaps>=5&&!cfg().own){cfg().own=true;save();help()}}else if(k==="btdone"||k==="amdone"){cfg()[k==="btdone"?"bt":"am"]=true;save();setup()}else if(k==="help")help();else if(k==="install"){if(!cfg().own){cfg().sc=SHARED;save()}}
  else if(k==="scname"){cfg().sc=x.v;save();help()}else if(k==="copykey"){try{navigator.clipboard.writeText(H12Cloud.key()).then(()=>toast("Key copied. Paste it only into your shortcut"),()=>toast("Couldn’t copy"))}catch(e){toast("Couldn’t copy")}}
  else if(native&&k==="sync")nsync(true);else if(k==="nudgeoff")nudge();else if(k==="sync"&&cloud())fetchNow();else if(k==="runsc")sync();else if(k==="cloud")cloudSheet();else if(k==="cloudgo")cloudGo();else if(k==="cloudoff"){H12Cloud.off();nerr=null;closeSheet();keepScroll();toast("Automatic sync is off. Your readings are still here")}else if(k==="sync"){if(!connected()&&!$("#sheet").classList.contains("on"))setup();else sync()}else if(k==="paste")pasteSheet();else if(k==="pastego")clip();else if(k==="pastebox")importText($("#hpaste").value)
  else if(k==="stop"){reading=null;closeSheet();toast("Stopped. Nothing was changed")}
  else if(k==="copy"){navigator.clipboard.writeText(x.c).then(()=>toast("Copied")).catch(()=>toast("Couldn’t copy. Type it instead"))}
  else if(k==="tog"){if(x.k.startsWith("m:")){const m=x.k.slice(2),h=cfg().hide;cfg().hide=h.includes(m)?h.filter(y=>y!==m):[...h,m]}else cfg()[x.k]=!cfg()[x.k];save();b.setAttribute("aria-checked",x.k.startsWith("m:")?!cfg().hide.includes(x.k.slice(2)):cfg()[x.k])}
  else if(k==="up"){const l=Object.keys(st.src).sort((a,b)=>order(a)-order(b)),i=l.indexOf(x.s);if(i>0){[l[i-1],l[i]]=[l[i],l[i-1]];cfg().prio=l;save();keepScroll()}}
  else if(k==="bw"){const f=freeWeights();sheet(`<h3>Add ${f.length} weigh-in${f.length>1?"s":""}?</h3><p>Only days with no weigh-in are filled. Your own entries stay as they are, and you can delete any of these in Body.</p>${B("bwgo","Add to Body","acc cbig")}`)}
  else if(k==="bwgo"){const o=D("body").e,f=freeWeights();f.forEach(d=>o[d]=st.days[d].kg);touch("body");closeSheet();render();toast(f.length+" added to Body")}
  else if(k==="goplan"){ui.tab="plan";saveUI();render();scrollTo(0,0)}
  else if(k==="ease"||k==="cut"){const nw=nextWorkout();if(!nw)return;sheet(`<h3>${k==="ease"?"Make it lighter?":"Cut it to 1 set each?"}</h3><p><b>${SFULL[nw.id]}</b>, ${dn(nw.d)}. ${k==="ease"?"Suggested loads drop by about 5% and every set aims for 1 more rep in reserve.":"Each exercise becomes one set."} Only this workout changes, and you can undo it.</p>${B(k+"go","Yes, change this workout","acc cbig")}`)}
  else if(k==="easego"||k==="cutgo"){const w=sessOf();if(!w)return;if(k==="easego")w.s.adj={load:.95,rir:1};else w.s.light=true;touch("w"+w.n);closeSheet();keepScroll();toast(SFULL[w.id]+" updated")}
  else if(k==="undo"){const w=sessOf();if(!w)return;delete w.s.adj;w.s.light=false;touch("w"+w.n);keepScroll();toast("Back to the original plan")}
  else if(k==="unadj"){const s=S(ui.week,ui.day);delete s.adj;touch("w"+ui.week);keepScroll();toast("Back to the original plan")}
  else if(k==="off")sheet(`<h3>Disconnect Apple Health?</h3><p>Syncing stops. ${native?"To remove access completely, also switch it off in Health permissions.":`To remove access completely, also delete the “${esc(sc())}” shortcut${cloud()?" and your key on GitHub. This app forgets the key":""}.`}</p>${B("offkeep","Disconnect, keep my data","cbig")}${B("offdel","Disconnect and delete health data","cbig hdel")}<p class="mut">Your workouts, food and weigh-ins aren’t touched either way.</p>`)
  else if(k==="offkeep"){nerr=null;st.on=false;if(cloud())H12Cloud.off();nudge();setPend(false);save();closeSheet();render();toast("Disconnected")}
  else if(k==="offdel"){nerr=null;const c=cfg();if(cloud())H12Cloud.off();nudge();st=blank();st.cfg={...c,prio:[]};setPend(false);save();closeSheet();render();toast("Health data deleted")}
});
document.addEventListener("click",e=>{if(native&&e.target.closest('[data-tab="prog"]'))droid?liveSync():nsync()});
document.addEventListener("change",e=>{const t=e.target;if(t.id==="hfile"&&t.files&&t.files[0]){importFile(t.files[0]);t.value="";return}
  const k=t.dataset&&t.dataset.hs;if(!k)return;const c=cfg();
  if(k==="wakeT"||k==="wakeR")c[k]=t.value;
  else{let n=num(String(t.value).replace(/(\d),(\d{3})\b/g,"$1$2"));const lim={goalT:[500,100000],goalR:[500,100000],sleep:[4,12],wind:[0,90],extra:[0,120]}[k];if(n==null||n<lim[0]||n>lim[1]){toast(`Enter a number from ${lim[0].toLocaleString()} to ${lim[1].toLocaleString()}`);n=null}
    if(n!=null){if(k==="sleep")c.sleep=Math.round(n*60);else c[k]=Math.round(n);
      // past days keep the goal they had
      if(k==="goalT"||k==="goalR"){const d=today();if(st.days[d])st.days[d].g=isTrain(d)?c.goalT:c.goalR}}}
  save();setTimeout(()=>{if(!busy())keepScroll();else laterRender()},0)});
// before a goal changes, write the old goal onto past days that don't have one yet
document.addEventListener("focusin",e=>{const k=e.target.dataset&&e.target.dataset.hs;if(k==="goalT"||k==="goalR"){const t=today();for(const d in st.days)if(d<t&&st.days[d].st!=null&&!st.days[d].g)st.days[d].g=isTrain(d)?cfg().goalT:cfg().goalR;save()}});

const css=document.createElement("style");css.textContent=`.hgap{margin-bottom:12px}.tile em.hold,em.hold{font-style:normal;font-size:12px;font-weight:600;color:var(--amb);white-space:nowrap}.seg.hv5 button{padding:9px 1px;font-size:clamp(11px,3.3vw,13.5px)}.hfelt{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px}.hfelt button{background:var(--p2);border:1px solid var(--line);border-radius:10px;min-height:50px;padding:5px 1px;font-size:clamp(9.5px,2.75vw,12px);color:var(--mut)}.hfelt b{display:block;color:var(--ink);font-size:16px}.hfelt button[aria-pressed=true]{border-color:var(--acc);box-shadow:inset 0 0 0 1px var(--acc);color:var(--ink)}.card.hgap>h3,.card.hgap .cth h3{font-size:22px}.cth{gap:8px;margin-bottom:4px}
.hring{position:relative;flex:none;margin:0 auto}.hring svg{width:100%;height:100%;display:block}.hring>div{position:absolute;inset:0;display:grid;place-content:center;text-align:center;line-height:1.05}.hring b{font:800 34px "Barlow Condensed",sans-serif}.hring span{font-size:12px;color:var(--mut)}
.hsteps{display:flex;gap:16px;align-items:center;margin:8px 0}.hsteps .hring{margin:0}.hfacts{flex:1;display:grid;gap:10px}.hfacts b{display:block;font:800 24px "Barlow Condensed",sans-serif;line-height:1.05}.hfacts span{font-size:12.5px;color:var(--mut)}
.hbigrow{display:flex;align-items:center;gap:14px;margin:6px 0 10px;font-size:13px}.hbigrow .big{flex:none}.hbigrow small{font-size:20px;color:var(--mut)}
.hstack{display:flex;gap:2px;height:12px;margin:8px 0 6px}.hstack i{border-radius:3px;min-width:2px}
.hleg>div{display:grid;grid-template-columns:12px 1fr auto 40px;gap:8px;align-items:center;font-size:13.5px;padding:5px 0;border-bottom:1px solid var(--line)}.hleg>div:last-child{border:0}.hleg i,.hkey i{width:11px;height:11px;border-radius:3px;display:inline-block}.hleg small{color:var(--mut);text-align:right}
.hkey{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;color:var(--mut);margin-top:4px}.hkey i{margin-right:5px;vertical-align:-1px}.htip{font-size:13px;min-height:19px;margin:8px 0 0}.htip:empty{display:none}.hsrc{font-size:12px;margin:8px 0 6px}
.hready{display:flex;gap:14px;align-items:center;margin:8px 0 10px}.hready .hring{margin:0}.hpart{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr) minmax(82px,auto);gap:8px;align-items:center;font-size:12.5px;padding:5px 0}.hpart em{font-style:normal;color:var(--mut);text-align:right}
.hrec{margin:10px 0 0;padding-left:18px;font-size:14px}.hrec li{margin:4px 0}
.hmet{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:12px}.hmet .tile{text-align:left}.hmet .tile b{margin:3px 0}.hmet .tile small{font:500 12.5px Inter,sans-serif;color:var(--mut)}.hmet .tile[aria-pressed=true]{border-color:var(--acc)}
.hstat{white-space:nowrap}.hdot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--mut);margin-right:6px}.hdot.on{background:var(--acc)}.hdot.bad{background:var(--red)}.hdot.busy{animation:hpulse 1s ease-in-out infinite}@keyframes hpulse{50%{opacity:.25}}.hspin{display:inline-block;width:14px;height:14px;margin-right:8px;vertical-align:-2px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:hspin .8s linear infinite}@keyframes hspin{to{transform:rotate(1turn)}}@media (prefers-reduced-motion:reduce){.hspin,.hdot.busy{animation-duration:3s}}.btn[disabled].hsync{opacity:.75}.hfile{display:grid;place-items:center;margin-top:10px}
.hrow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid var(--line);font-size:14px}.hrow:last-child{border:0}.hrow small,.hsw small{display:block;font-size:12px;color:var(--mut);font-weight:400;line-height:1.35}.hrow .btn{min-width:44px;min-height:40px}
.hsw{display:flex;width:100%;align-items:center;justify-content:space-between;gap:12px;background:none;border:0;border-bottom:1px solid var(--line);padding:9px 0;min-height:48px;text-align:left;font-size:14px;font-weight:600}.hsw i{flex:none;width:44px;height:26px;border-radius:13px;background:var(--p3);position:relative}.hsw i::after{content:"";position:absolute;width:20px;height:20px;border-radius:50%;left:3px;top:3px;background:var(--mut)}.hsw[aria-checked=true] i{background:var(--acc)}.hsw[aria-checked=true] i::after{left:21px;background:var(--accink)}
.hlink{color:var(--acc2)}.pr>span:first-child{flex:1;min-width:0;overflow-wrap:anywhere}.hhr{flex:none;text-align:right;white-space:nowrap;color:var(--mut);font-size:12.5px}.hhr b{color:var(--ink);font-size:16px}
.hpre{background:var(--p2);border:1px solid var(--line);border-radius:10px;padding:10px;margin:8px 0;font:13px/1.6 ui-monospace,Menlo,monospace;white-space:pre-wrap}.hvar{font-style:normal;color:var(--acc2)}.hcopy{display:flex;align-items:center;gap:8px;background:var(--p2);border-radius:10px;padding:6px 6px 6px 10px;margin:6px 0}.hcopy code{flex:1;overflow-wrap:anywhere;font-size:13px}.hdel{color:var(--red)}.sheet p{margin:6px 0 10px}`;document.head.append(css);

window.HL={tabs:()=>seg("view",ui.pview||"recov",VIEWS),view:()=>hx(({recov:()=>window.HR?HR.view():"",sleep:sleepView,steps:stepsView,health:healthView})[ui.pview||"recov"]?.()||""),
  backup:()=>cfg().bak&&Object.keys(st.days).length?{health:st}:{},restore:x=>{if(x&&x.v===1&&x.days){st={...blank(),...x,cfg:{...CFG0,...x.cfg}};trim();upg();if(native){if(st.via!=="native")st.on=false;st.full=false}save()}},
  // called by the iPhone app when Apple Health gets new readings while the app is open
  changed:()=>nsync(),native,share:(name,text)=>call("share",{name,text},600000),restored:()=>{if(native&&hello()&&!connected())helloSheet()},_:{get st(){return st},cloud,save,cfg,connected,native,andWeb,droid,HN,hrvKind:CAP?CAP.hrv:"SDNN",readyCard,goalOf,stale,oldTag,statHTML,syncBtn,connBtn,syncing:()=>syncing,err:()=>nerr&&hx(ERR[nerr.code]||"Apple Health couldn’t be read. Tap Sync Health Data to try again."),latest,sessionTimes,keepScroll,ring,table,B,SG,hm,hs,clock,dn,wd,ago,n0,field,hx,sheet,ready,nextWorkout,importText,fatigue,advice,bedPlan,saveCheck,isTrain,t2m}};
if(ui.tab==="prog")render();
// opened again by the shortcut's last step
if(native){nstart();newer()}else if(pend()){left=true;back()}else setTimeout(autoSync,1200);
firstVisit();
})();
