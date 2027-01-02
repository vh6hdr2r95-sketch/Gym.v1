// Energy, calorie balance and recovery sums for Hypertrophy 12. No screens and no storage here, so it can be tested on its own.
// Rule used throughout: a measured number is never topped up with an estimate of the same thing, and every result says where it came from.
(function(root){
"use strict";
const p2=n=>String(n).padStart(2,"0"),ymd=d=>d.getFullYear()+"-"+p2(d.getMonth()+1)+"-"+p2(d.getDate());
const parse=s=>{const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)};
const shift=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return ymd(d)};
const dayNo=s=>Math.round(Date.UTC(...s.split("-").map((x,i)=>i===1?x-1:+x))/864e5);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const ten=x=>Math.round(x/10)*10;
const KCAL_KG=7700; // energy in 1 kg of body-weight change, the usual rule of thumb

/* ---------- resting ---------- */
// Mifflin-St Jeor
function bmr(p){if(!p)return null;const w=+p.w,h=+p.h,a=+p.a;if(!(w>30&&w<350&&h>120&&h<230&&a>13&&a<110))return null;return 10*w+6.25*h-5*a+(p.sex==="f"?-161:5)}

/* ---------- one day ---------- */
/* day: {st,km,ae,be}  p: {w,h,a,sex,act}  lifts: hours lifted in this app
   frac: share of the day that has passed (1 for past days)   phone: active energy came only from an iPhone, which notices walking but not lifting
   Returns {rest,act,total,restBy,actBy}. By: "data" (from the phone or watch) or "est" (this app's estimate). */
function dayEnergy(day,p,{frac=1,lifts=0,phone=false}={}){
  day=day||{};const B=bmr(p);let rest=null,restBy=null,act=null,actBy=null,parts=[];
  if(day.be>0&&(B==null||day.be>=.8*B*frac)){rest=day.be;restBy="data"} // much less than expected means the watch was off for part of the day
  else if(B!=null){rest=B*frac;restBy="est"}
  if(day.ae>0){act=day.ae;actBy="data";parts=["measured"]} // already includes walking and workouts, so neither is added again
  if(!(day.ae>0)||(phone&&lifts>0)){const w=p&&+p.w>30?+p.w:null;let a=0,any=false;
    if(w&&(day.km>0||(day.st>0&&p.h>120))){const km=day.km>0?day.km:day.st*p.h*.414/1e5;a+=.5*w*km;any=true;parts.push("steps")}
    if(w&&lifts>0){a+=2.5*w*Math.min(lifts,3);any=true;parts.push("lifting")}
    if(any&&!(act>=a)){act=a;actBy="est"}else if(act==null)parts=[]} // phone only: the larger of the two is used, never both added
  return {rest:rest==null?null:Math.round(rest),act:act==null?null:Math.round(act),total:rest==null||act==null?null:Math.round(rest)+Math.round(act),restBy,actBy,parts}}

// How much of a normal day's movement has happened by now (awake 6:30 am to 10:30 pm)
const moved=frac=>clamp((frac*24-6.5)/16,0,1);
/* Full-day projection for today = what is already burned + the rest of the day at your resting rate + your usual remaining movement. */
// tdee: pass it when no watch recorded today. Steps alone miss too much, so a usual day is the fairer guess.
function project(now,p,{frac,usualAct,tdee}){
  if(now.rest==null)return null;const B=bmr(p),f=clamp(frac,.02,1);
  const rest=now.rest+(B!=null?B*(1-f):now.rest/f*(1-f));
  if(tdee>0){const total=Math.round(Math.max(tdee,rest+(now.act||0)));return {rest:Math.round(rest),act:total-Math.round(rest),total,by:"tdee"}}
  let u=usualAct,by="history";
  if(u==null){if(B!=null&&p.act>1){u=B*(p.act-1);by="formula"}else if(now.act!=null){u=0;by="none"}else return null}
  const act=(now.act||0)+u*(1-moved(f));return {rest:Math.round(rest),act:Math.round(act),total:Math.round(rest+act),by}}

/* ---------- longer-term TDEE from food and body weight ---------- */
function slope(pts){const n=pts.length,mx=mean(pts.map(p=>p[0])),my=mean(pts.map(p=>p[1]));let sxx=0,sxy=0;pts.forEach(([x,y])=>{sxx+=(x-mx)**2;sxy+=(x-mx)*(y-my)});
  if(!sxx)return null;const b=sxy/sxx,a=my-b*mx,sse=pts.reduce((t,[x,y])=>t+(y-a-b*x)**2,0);return {b,se:n>2?Math.sqrt(sse/(n-2)/sxx):Infinity}}
/* intake, weight: {ymd: number}. Uses the 28 days before today. Needs 14 days between weigh-ins, 6 weigh-ins and 10 logged days. */
function adaptive(intake,weight,today,days=28){
  const from=shift(today,-days),to=shift(today,-1),W=Object.keys(weight).filter(d=>d>=from&&d<=to&&weight[d]>0).sort();
  const need={weighs:W.length,span:W.length?dayNo(W[W.length-1])-dayNo(W[0]):0,foods:0};
  let I=Object.keys(intake).filter(d=>d>=from&&d<=to&&intake[d]>0);
  if(W.length>1)I=I.filter(d=>d>=W[0]&&d<=W[W.length-1]);
  const sorted=I.map(d=>intake[d]).sort((a,b)=>a-b),med=sorted[Math.floor(sorted.length/2)]||0,full=I.filter(d=>intake[d]>=med*.5); // half-logged days would drag the answer down
  need.foods=full.length;need.skipped=I.length-full.length;
  if(need.weighs<6||need.span<14||need.foods<10||need.foods<.6*need.span)return {v:null,need};
  const s=slope(W.map(d=>[dayNo(d),weight[d]]));if(!s)return {v:null,need};
  const eat=mean(full.map(d=>intake[d])),v=eat-s.b*KCAL_KG,err=s.se*KCAL_KG;
  if(!(v>900&&v<7000)||err>450)return {v:null,need,noisy:true};
  return {v:ten(v),err:Math.max(50,ten(err)),eat:Math.round(eat),perWeek:s.b*7,need,conf:need.span>=21&&need.foods>=.8*need.span&&err<200?"good":"fair"}}

// Best available maintenance estimate, plus the others for comparison
function tdee({adapt,wear,p}){const B=bmr(p),l=[];
  if(adapt&&adapt.v)l.push({k:"trend",v:adapt.v,t:"Food and weight trend"});
  if(wear&&wear.n>=5)l.push({k:"device",v:ten(wear.v),t:`Average of ${wear.n} full days from your phone or watch`});
  if(B!=null&&p.act>1)l.push({k:"formula",v:ten(B*p.act),t:"Formula: height, weight, age, sex and activity"});
  return l.length?{...l[0],all:l}:null}

/* ---------- goals ---------- */
const GOALS={cut:{n:"Cutting",d:t=>-Math.min(500,.2*t)},maint:{n:"Maintaining",d:()=>0},bulk:{n:"Lean bulking",d:t=>Math.min(300,.1*t)},recomp:{n:"Body recomposition",d:t=>-Math.min(200,.07*t)}};
const floorOf=p=>p&&p.sex==="f"?1300:1500;
function target(goal,type,v,t,p){const lo=floorOf(p);if(type==="kcal")return {kcal:Math.round(v),delta:t?Math.round(v-t):null,low:v<lo};
  if(!t)return null;const d=type==="delta"?+v:GOALS[goal].d(t),raw=ten(t+d),kcal=type==="preset"?Math.max(lo,raw):raw;return {kcal,delta:kcal-t,low:kcal<lo,raised:kcal>raw}}
// Protein and fat stay put where they can; carbs take up the change
function macros(kcal,g,w,goal){const keep=g&&!g.unset;let p=keep&&g.p?g.p:Math.round((w||75)*(goal==="cut"||goal==="recomp"?2.2:1.8)),f=keep&&g.f?g.f:Math.round(kcal*.25/9);
  let c=Math.round((kcal-p*4-f*9)/4);if(c<50){f=Math.max(Math.round((w||75)*.6),Math.min(f,Math.round((kcal-p*4-200)/9)));c=Math.max(0,Math.round((kcal-p*4-f*9)/4))}return {p,c,f}}

/* ---------- history ---------- */
// 7-day rolling average ending on each day; needs at least 3 readings in the window
function rolling(get,end,n,win=7){const out=[];for(let i=n-1;i>=0;i--){const d=shift(end,-i),v=[];for(let j=0;j<win;j++){const x=get(shift(d,-j));if(x!=null)v.push(x)}out.push({d,v:get(d)??null,avg:v.length>=3?mean(v):null})}return out}
const monday=s=>{const d=parse(s);return shift(s,-((d.getDay()+6)%7))};
// average per day inside each week or month
function buckets(get,end,mode,n){const out=[];for(let i=n-1;i>=0;i--){let a,b;if(mode==="w"){a=shift(monday(end),-7*i);b=shift(a,6)}else{const e=parse(end),x=new Date(e.getFullYear(),e.getMonth()-i,1);a=ymd(x);b=ymd(new Date(x.getFullYear(),x.getMonth()+1,0))}
  const v=[];for(let d=a;d<=b&&d<=end;d=shift(d,1)){const x=get(d);if(x!=null)v.push(x)}out.push({d:a,to:b,v:mean(v),n:v.length})}return out}

/* ---------- training advice ---------- */
/* Everything is optional. x: {score,sleep,target,debt,debtN,hrvZ,rhrZ,felt(1 fresh - 5 exhausted),lifts:{hit,seen,names},bal(average kcal a day),tdee,goal,week:{n,dl,reload,peak},toDeload}
   Returns the plan line first, then the reasons. Nothing here changes the program. */
function advise(x){
  const why=[],w=x.week||{},add=(t,bad=1)=>why.push({t,bad});
  if(x.sleep!=null&&x.sleep<x.target*.8)add("Last night’s sleep was well under your target.");
  if(x.debtN>=3&&x.debt>=180)add("You’re more than 3 hours short on sleep this week.");
  if(x.hrvZ!=null&&x.hrvZ<=-1)add("HRV is below your normal range.");
  if(x.rhrZ!=null&&x.rhrZ>=1)add("Resting heart rate is above your normal range.");
  if(x.felt>=4)add(x.felt===5?"You said you feel exhausted.":"You said you feel tired.",x.felt===5?2:1);
  if(x.lifts&&x.lifts.seen>=3&&x.lifts.hit>=2)add(`${x.lifts.hit} lifts are losing strength or finishing closer to failure than planned: ${x.lifts.names.slice(0,3).join(", ")}.`);
  const big=x.bal!=null&&x.tdee&&x.bal<-Math.max(700,.25*x.tdee);if(big)add("You’ve averaged a large calorie deficit this week, which slows recovery.");
  const bad=why.reduce((t,r)=>t+r.bad,0),none=x.score==null&&x.felt==null&&x.sleep==null&&!(x.lifts&&x.lifts.seen>=3);
  const lvl=none?"none":bad>=3||(x.score!=null&&x.score<50)?"low":bad>=1||(x.score!=null&&x.score<75)?"mid":"ok";let plan,more=[];
  if(none)plan=w.dl?"Deload week: do the planned easy sets. Add sleep or a fatigue check-in for advice that fits you.":"Follow the program as written. Add sleep or a fatigue check-in for advice that fits you.";
  else if(w.dl)plan=lvl==="low"?"Deload week and your recovery is low. Keep every set easy, and swap a session for rest if you need it.":"Deload week: stay at 4–5 reps in reserve even if you feel good. The easy week is what sets up the next block.";
  else if(w.reload)plan=lvl==="ok"?"Reload week: bring full sets back at about 90–95% of Week 5 loads and keep 2–3 reps in reserve.":"Reload week and you’re not fully recovered yet. Start nearer 90% of Week 5 loads and keep 3 reps in reserve.";
  else if(lvl==="ok")plan=w.peak?"You look recovered. Train as planned, and keep 1 rep in reserve on main lifts.":"You look recovered. Train as planned.";
  else if(lvl==="mid")plan=w.peak?"Train, but skip the optional near-failure sets and keep 1–2 reps in reserve today.":"Train, but leave about 1 more rep in reserve and don’t chase bests.";
  else plan="Do a shorter, lighter session, or move this workout and rest today.";
  if(lvl==="low"&&!w.dl&&x.toDeload>=1&&x.toDeload<=2)more.push(`Your deload is ${x.toDeload===1?"next week":"in 2 weeks"}. If this lasts 3 or more days, starting it early is reasonable.`);
  if(big)more.push("Eating closer to your target should help more than extra rest days.");
  if(x.goal==="bulk"&&x.bal!=null&&x.bal<-100)more.push("You’re set to lean bulk but have averaged a deficit this week.");
  if(x.rhrZ>=2&&x.felt>=4)more.push("A raised resting heart rate with exhaustion can mean you’re getting sick. Rest, and see a doctor if it continues.");
  return {lvl,plan,why:why.map(r=>r.t),more}}

const Energy={bmr,dayEnergy,project,moved,adaptive,tdee,GOALS,target,macros,rolling,buckets,advise,shift,ymd,mean,floorOf,slope,ten};
root.Energy=Energy;if(typeof module!=="undefined")module.exports=Energy;
})(typeof window!=="undefined"?window:globalThis);
