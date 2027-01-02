/* Hypertrophy 12: Smart Cookbook and Meal Planner screens (Food tab). Uses the app's own storage, sheets and styles.
   Personal data lives in docs.cook (favourites, imports, plans, notes), separate from the downloadable recipe files. */
(function(){
"use strict";
const {ui,$,esc,num,today,parseD,busy,saveUI,r1,fmonth,MEALS}=window.H12;
const M=window.MealPlanner,Q=window.Cuisines,CACHE="h12-cookbook",TYPES=[["main","Main meals","main meal"],["dessert","Desserts","dessert"],["snack","Snacks","snack"]],MODES=[["orig","Original"],["scale","Adjusted"],["opt","Macro-optimised"]],MAXN={main:6,dessert:3,snack:3};
let DB=null,CR=[],SRC=null,byId=new Map(),ALL=[],loadErr=false,busyUpd=false,cat="rec",q="",shown=20,fl={},sel=new Set(),selOn=false,det=null,imp=null,fitC={};
const store=()=>{const s=D("cook").s;for(const k of ["fav","cooked","mine","plans","notes","cufix"])s[k]=s[k]||{};s.cfg=s.cfg||{};return s},save=()=>touch("cook");
const cfg=()=>{const c=store().cfg;if(!c.main)c.main=3;c.dessert=c.dessert||0;c.snack=c.snack||0;c.mode=c.mode||"scale";c.pf=c.pf||{};c.cu=Array.isArray(c.cu)?c.cu.filter(x=>Q.NAME[x]):[];return c};
const date=()=>ui.fdate||today(),nice=n=>Math.round(n).toLocaleString(),safe=u=>/^https?:\/\//i.test(u||"")?u:"";
const crName=r=>{const c=CR.find(x=>x.id===r.creator);return c?c.name.replace(/ \(.*\)/,""):r.creatorName||r.author||"Your recipe"},srcName=r=>{const s=SRC&&SRC.sources.find(x=>x.id===r.source);return s?s.name:r.source==="mine"?"Added by you":r.source||""};
const mins=r=>r.total||((r.prep||0)+(r.cook||0))||null,has=(r,c)=>(r.cats||[]).includes(c);
const MS={creator:"Creator’s macros",calculated:"Calculated from ingredients",estimated:"Estimated",label:"Macros you entered"};
const typeOf=r=>has(r,"main")||["breakfast","lunch","dinner"].some(c=>has(r,c))?"main":has(r,"dessert")?"dessert":has(r,"snack")?"snack":"main";
const macs=m=>`<b>${nice(m.k)}</b> kcal · P ${Math.round(m.p)} · C ${Math.round(m.c)} · F ${Math.round(m.f)}`;
const again=()=>{const y=scrollY;render();scrollTo(0,y)};
const pill=n=>`<span class="cmatch ${n>=85?"hi":n>=65?"mid":""}">${n}% match</span>`;

/* ---------- cuisines ---------- */
let anyCu=false,cuFor="",cuSet=new Set();
const ctags=r=>Q.tags(r,store().cufix[r.id]),cnames=(r,n=2)=>ctags(r).slice(0,n).map(x=>Q.NAME[x].replace(" (general)",""));
// nothing picked, or everything picked, means no restriction
const limited=()=>{const n=cfg().cu.length;return n>0&&n<Q.IDS.length},cuSig=()=>limited()?[...cfg().cu].sort().join()+(cfg().cuEx?"+":""):"";
const cuAllow=()=>{const s=cfg().cu.join();if(cuFor!==s){cuFor=s;cuSet=Q.expand(cfg().cu)}return cuSet};
const cuOk=(r,type)=>!limited()||(cfg().cuEx&&type&&type!=="main")||Q.allowed(ctags(r),cuAllow());
const cuText=(max=3)=>{const l=cfg().cu.map(x=>Q.NAME[x].replace(" (general)",""));return l.length>max?l.slice(0,max).join(", ")+` + ${l.length-max} more`:l.length>1?l.slice(0,-1).join(", ")+" and "+l[l.length-1]:l[0]||""};
const cuCount=()=>limited()?`${cfg().cu.length} selected`:cfg().cu.length?"All selected":"All cuisines";
const poolN=t=>M.pool(ALL.filter(r=>cuOk(r,t)),t).length;
// main cuisine of a dish, used to spread cuisines over the day and the week
const cuGroup=r=>{if(!r)return null;const t=ctags(r),s=cuAllow();return t.find(x=>x!=="fusion"&&s.has(x))||t[0]||null};
// Asian + Indian: Indian is already covered, so picking it as well means "more of this one"
const cuFav=r=>{const l=cfg().cu;return ctags(r).some(x=>Q.PARENT[x]&&l.includes(x)&&l.includes(Q.PARENT[x]))};
const DN=(a,b)=>Math.round(Math.abs(parseD(a)-parseD(b))/864e5);
// dishes planned within 6 days either side, or eaten in the last 6 days
function recent(dt){const m=new Map(),g=new Map(),s=store(),add=id=>{if(!m.has(id)){m.set(id,.16);const x=cuGroup(byId.get(id));if(x&&limited())g.set(x,Math.min(.04,(g.get(x)||0)+.008))}};
  Object.keys(s.plans).forEach(d=>{if(d!==dt&&DN(d,dt)<=6&&s.plans[d].built)s.plans[d].slots.forEach(x=>x.rid&&add(x.rid))});Object.keys(s.cooked).forEach(id=>{if((s.cooked[id]||[]).some(d=>DN(d,dt)<=6))add(id)});return {recent:m,recentG:g}}
function cuChips(){const c=cfg(),on=new Set(c.cu),cov=cuAllow(),n={};ALL.forEach(r=>{if(r.status!=="review"&&r.k>0)ctags(r).forEach(x=>n[x]=(n[x]||0)+1)});const cnt=id=>{if(!Q.kids(id).length)return n[id]||0;const s=Q.expand([id]);return ALL.filter(r=>r.status!=="review"&&r.k>0&&Q.allowed(ctags(r),s)).length};
  const chip=id=>{const p=on.has(id),inc=!p&&c.cu.length&&cov.has(id);return `<button class="chip cu ${inc?"inc":""}" data-cb="cu" data-v="${id}" aria-pressed="${p||!!inc}">${Q.NAME[id]}<small>${ALL.length?cnt(id).toLocaleString():""}</small></button>`};
  return `<div class="cacts cuact"><button class="btn sm" data-cb="cuall">Select All</button><button class="btn sm" data-cb="cunone" ${c.cu.length?"":"disabled"}>Clear All</button></div>
   <div class="chips"><button class="chip cu" data-cb="cunone" aria-pressed="${!limited()}">All cuisines (no restrictions)</button>${Q.IDS.map(chip).join("")}</div>
   <p class="mut csm">${limited()?`Every main meal will match at least one of these: ${esc(cuText(6))}.`:"Pick as many as you like. A meal only needs to match one of them."} Dashed ones are already covered by a broader choice; tap one to see it more often. Asian includes every regional Asian cuisine, Western includes American, Italian, French and Australian, and Mediterranean includes Greek. The number is how many recipes you have.</p>
   ${limited()&&(c.dessert||c.snack||c.cuEx)?`<div class="chips"><button class="chip" data-cb="cuex" aria-pressed="${!!c.cuEx}">Any cuisine for desserts and snacks</button></div>`:""}`}
// what changed, or what's missing, shown above the plan
function cuNote(dt=date()){const p=planOf(dt),c=cfg();let h="";if(!ALL.length)return "";
  if(p.built&&p.slots.some(s=>s.rid)&&(p.cu||"")!==cuSig()){const out=p.slots.filter(s=>s.rid&&!s.lock&&!cuOk(byId.get(s.rid)||{},s.type)).length,lk=p.slots.filter(s=>s.rid&&s.lock&&!cuOk(byId.get(s.rid)||{},s.type)).length;
    h+=`<div class="note"><b>Your cuisines changed.</b> This plan hasn’t been touched.${out?` ${out} meal${out>1?"s don’t":" doesn’t"} match the new choice.`:""}${lk?` ${lk} locked meal${lk>1?"s":""} will stay either way.`:""}<div class="cacts" style="margin-top:8px"><button class="btn sm acc" data-cb="build">Rebuild with new cuisines</button></div></div>`}
  if(limited())TYPES.forEach(([t,n,one])=>{const want=p.slots.filter(s=>s.type===t).length;if(!want)return;const have=poolN(t),empty=p.built&&(p.cu||"")===cuSig()?p.slots.filter(s=>s.type===t&&!s.rid).length:0,low=have<Math.max(5,want*2);if(!low&&!empty)return;
    h+=`<div class="note"><b>${have?`Only ${have} ${have>1?n.toLowerCase():one}${have>1?" match":" matches"}`:`No ${n.toLowerCase()} match`} ${esc(cuText())}.</b> ${empty?`${empty} slot${empty>1?"s are":" is"} left empty rather than filled with another cuisine.`:have<want?"Some slots will stay empty.":"Expect repeats and looser macro matches."}<div class="cacts" style="margin-top:8px"><button class="btn sm" data-cb="cuopen">Add cuisines</button>${t!=="main"&&!c.cuEx?'<button class="btn sm" data-cb="cuex">Allow any for desserts and snacks</button>':""}</div></div>`});
  return h}
function cuPaint(){const b=$("#cubox"),n=$("#cucount"),x=$("#cunote");if(b)b.innerHTML=cuChips();if(n)n.textContent=cuCount();if(x)x.innerHTML=cuNote()}

/* ---------- recipe files: site copy, saved copy, whichever is newer ---------- */
const J=async(u,o)=>{const r=await fetch(u,o);if(!r.ok)throw new Error(r.status);return r.json()};
async function saved(){try{const c=await caches.open(CACHE),r=await c.match("recipes");return r?await r.json():null}catch(e){return null}}
async function keep(d){try{const c=await caches.open(CACHE);await c.put("recipes",new Response(JSON.stringify(d),{headers:{"Content-Type":"application/json"}}))}catch(e){}}
function repo(){if(window.H12_REPO)return window.H12_REPO;const m=location.hostname.match(/^([\w-]+)\.github\.io$/),p=location.pathname.split("/").filter(Boolean)[0];return m?{user:m[1],name:p&&!/\.html$/.test(p)?p:m[1]+".github.io"}:null}
function index(){const mine=store().mine,m=new Map();((DB&&DB.recipes)||[]).forEach(r=>m.set(r.id,r));Object.keys(mine).forEach(k=>m.set(k,mine[k]));byId=m;ALL=[...m.values()];fitC={}}
async function load(){
  try{const [ing,cr,src]=await Promise.all([J("./ingredients.json"),J("./creators.json"),J("./sources.json")]);M.setIngredients(ing.ingredients);CR=cr.creators;SRC=src}catch(e){loadErr=true}
  const [a,b]=await Promise.all([J("./recipes.json").catch(()=>null),saved()]);DB=a&&b?((b.rev||0)>(a.rev||0)?b:a):a||b;if(!DB)loadErr=true;else if(DB===a)keep(a);
  index();if(ui.tab==="food"&&ui.fview&&ui.fview!=="log"){if(busy())laterRender();else again()}
}
// looks at the site and at the repository itself, so a new monthly database arrives even before the site rebuilds
async function check(){
  if(busyUpd)return;if(!navigator.onLine){toast("You’re offline. Your downloaded recipes still work");return}busyUpd=true;again();
  const t="?t="+Date.now(),rp=repo(),urls=[["./",t]];if(rp)urls.push([`https://raw.githubusercontent.com/${rp.user}/${rp.name}/main/`,t]);let ok=false,best=null,base=null;
  for(const [u,s] of urls)try{const d=await J(u+"recipes.json"+s,{cache:"no-store"});ok=true;if(!best||(d.rev||0)>(best.rev||0)){best=d;base=u}}catch(e){}
  if(base)try{SRC=await J(base+"sources.json"+t,{cache:"no-store"})}catch(e){}
  busyUpd=false;if(!ok){toast("Couldn’t reach the cookbook. Try again later");again();return}
  const n0=DB?DB.recipes.length:0,nw=best&&(!DB||(best.rev||0)>(DB.rev||0));if(nw){DB=best;await keep(best);index()}
  store().checked=Date.now();save();again();toast(nw?`Cookbook updated: ${Math.max(0,DB.recipes.length-n0)} new recipes`:"You have the latest cookbook");
}

/* ---------- what's eaten and what's left ---------- */
function eaten(dt){const d=peekDay(dt),n={main:0,dessert:0,snack:0};if(!d)return n;
  ["b","l","d","s"].forEach(k=>{const l=d[k]||[],own=l.filter(e=>e.cb);own.forEach(e=>{if(n[e.cb.t]!=null)n[e.cb.t]++});
    const t=k==="s"?"snack":"main";if(l.some(e=>!e.cb)&&!own.some(e=>e.cb.t===t))n[t]++});return n}
const left=dt=>{const g=goals(),t=totals(peekDay(dt));return {k:g.kcal-t.kcal,p:g.p-t.p,c:g.c-t.c,f:g.f-t.f}};
function planOf(dt){const P=store().plans;if(!P[dt]){P[dt]={slots:[],over:{}};Object.keys(P).sort().slice(0,-21).forEach(k=>delete P[k])}const p=P[dt];p.over=p.over||{};return p}
const doneN=dt=>{const e=eaten(dt),o=planOf(dt).over;for(const k in e)if(o[k]!=null)e[k]=o[k];return e};
// make the open slots match "meals wanted minus meals eaten"
function shape(dt){const p=planOf(dt),c=cfg(),d=doneN(dt),out=[];TYPES.forEach(([t])=>{const want=Math.max(0,c[t]-d[t]);let l=p.slots.filter(s=>s.type===t);
    if(l.length>want)l=[...l].map((s,i)=>({s,i,w:(s.lock?2:0)+(s.pick?1:0)})).sort((a,b)=>b.w-a.w||a.i-b.i).slice(0,want).sort((a,b)=>a.i-b.i).map(x=>x.s);while(l.length<want)l.push({type:t});out.push(...l)});p.slots=out;return p}
const opts=dt=>{const c=cfg();return {mode:c.mode,dessertKcal:c.dk||0,pf:c.pf,by:byId,ok:limited()?cuOk:null,group:limited()?cuGroup:null,favour:limited()?cuFav:null,...recent(dt||date())}};
const keyOf=dt=>JSON.stringify([left(dt),doneN(dt),cfg().main,cfg().dessert,cfg().snack,DB&&DB.rev]);
function solve(dt,how){const p=shape(dt),r=left(dt);if(!ALL.length)return;const nu=how==="new",old=(p.cu||"")!==cuSig();
  // rebuilding after a cuisine change also lets go of unlocked dishes that no longer match
  if(nu&&old)p.slots.forEach(s=>{if(!s.lock&&s.rid&&!cuOk(byId.get(s.rid)||{},s.type))s.pick=false});
  const o=opts(dt);if(!nu&&old)o.ok=null;const res=nu?M.plan(ALL,p.slots,r,o):!old?M.rebalance(ALL,p.slots,r,o):M.plan(ALL,p.slots,r,{...o,ok:limited()?cuOk:null,keep:true});if(nu||!p.built)p.cu=cuSig();p.tried=keyOf(dt)+cuSig();p.slots=res.slots;p.match=res.match;p.key=keyOf(dt);p.built=1;save()}
// the share of what's left that one more meal of this type should fill
function share(type,dt=date()){const id=type+dt+keyOf(dt)+(cfg().dk||"");if(fitC[id])return fitC[id];const p=shape(dt),sl=p.slots.map(s=>({type:s.type}));if(!sl.some(s=>s.type===type))sl.push({type});M.allocate(sl,left(dt),{dessertKcal:cfg().dk||0});const t=sl.find(s=>s.type===type).t;return fitC[id]=t.k>=80?t:{k:goals().kcal*(type==="main"?.3:.1),p:goals().p*(type==="main"?.3:.08),c:goals().c*(type==="main"?.3:.1),f:goals().f*(type==="main"?.3:.1),none:1}}
const fit=(r,mode=cfg().mode)=>{const t=share(typeOf(r)),v=mode==="orig"?M.scaled(r,1):mode==="opt"?M.optimise(r,t):M.bestScale(r,t,.5,typeOf(r)==="main"?2:1.5);return {v,t,n:M.match(v.m,t)}};
function put(id,type,lock){const dt=date(),p=shape(dt),c=cfg();let i=p.slots.findIndex(s=>s.type===type&&!s.pick&&!s.lock);if(p.slots.some(s=>s.rid===id)){toast("Already in your plan");return false}
  if(i<0){if(c[type]>=MAXN[type]){toast(`You can plan up to ${MAXN[type]} ${type==="main"?"main meals":type+"s"}. Swap one instead`);return false}c[type]=Math.max(c[type]+1,doneN(dt)[type]+1);shape(dt);i=planOf(dt).slots.findIndex(s=>s.type===type&&!s.pick&&!s.lock)}
  const sl=planOf(dt).slots;if(i<0)return false;sl[i]={type,rid:id,pick:true};if(lock)sl[i].wantLock=1;solve(dt);return true}
const portionTxt=(r,v)=>{const l=r.label||"serve";return v.mode==="opt"&&v.g&&Object.keys(v.g).length?`${v.s===1?"1":v.s+" ×"} ${l}, amounts adjusted`:v.s===1?`1 ${l}`:`${v.s} × ${l}`};
function logIt(r,v,type,meal){const dt=date(),d=dayLog(dt),x=k=>r[k]!=null?r1(r[k]*v.s):undefined,e={id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),n:r.name,b:crName(r),qd:portionTxt(r,v),kcal:Math.round(v.m.k),p:r1(v.m.p),c:r1(v.m.c),f:r1(v.m.f),cb:{r:r.id,t:type}};["fi","su","na"].forEach(k=>{const y=x(k);if(y!=null)e[k]=k==="na"?Math.round(y):y});
  d[meal].push(e);touch(fmonth(dt));const s=store();(s.cooked[r.id]=s.cooked[r.id]||[]).push(dt);const p=planOf(dt);if(p.over[type]!=null)p.over[type]++;save()}
const mealGuess=type=>{if(type!=="main")return "s";const d=peekDay(date());const h=new Date().getHours(),o=h<11?["b","l","d"]:h<16?["l","d","b"]:["d","l","b"];return o.find(k=>!d||!(d[k]||[]).length)||o[0]};

/* ---------- planner ---------- */
const step=(lab,k,v,max,min=0,sub="")=>`<div class="cstep"><span>${lab}${sub?`<small>${sub}</small>`:""}</span><button class="btn sm" data-cb="n" data-k="${k}" data-d="-1" ${v<=min?"disabled":""} aria-label="Fewer ${lab}">−</button><b>${v}</b><button class="btn sm" data-cb="n" data-k="${k}" data-d="1" ${v>=max?"disabled":""} aria-label="More ${lab}">+</button></div>`;
const bar=(l,v,g,col)=>`<div class="mac"><span>${l}</span><div class="tr"><b style="width:${Math.max(0,Math.min(100,v/Math.max(1,g)*100))}%;background:${col}"></b></div><span>${Math.round(v)} / ${Math.round(g)}${l==="Energy"?"":" g"}</span></div>`;
const seg=(cb,cur,l)=>`<div class="seg" role="group">${l.map(([k,n])=>`<button data-cb="${cb}" data-v="${k}" aria-pressed="${k===cur}">${n}</button>`).join("")}</div>`;
function planner(){
  const dt=date(),c=cfg(),d=doneN(dt),g=goals(),rem=left(dt),p=shape(dt);
  if(p.built&&ALL.length&&(p.key!==keyOf(dt)||p.slots.some(s=>!s.rid)&&p.tried!==keyOf(dt)+cuSig()))solve(dt);
  let h=`<section class="card"><h3>Meal setup</h3>${step("Main meals","main",c.main,6,1)}${step("Desserts","dessert",c.dessert,3)}${step("Snacks","snack",c.snack,3)}
   <p class="mut csm">Desserts and snacks don’t count as main meals, but their macros count towards your day.</p>
   ${seg("mode",c.mode,MODES)}<p class="mut csm">${{orig:"Uses each creator’s exact serving.",scale:"Scales the whole serving up or down to fit.",opt:"Changes single ingredients (meat, rice, oil, cheese, sauce) within sensible limits. Baked recipes only scale."}[c.mode]}</p>
   <details class="tools" id="cud"><summary>Cuisine Preferences <span class="ccount" id="cucount">${cuCount()}</span></summary><div class="tb" id="cubox">${cuChips()}</div></details>
   <details class="tools"><summary>Food Preferences${c.pf.maxTime||(c.pf.have||[]).length||(c.pf.creators||[]).length||c.pf.local||c.dk?'<span class="ndot"></span>':""}</summary><div class="tb">
    ${c.dessert?`<label class="field"><span>Dessert calories (blank = automatic)</span><input type="text" inputmode="numeric" data-cs="dk" value="${c.dk||""}" placeholder="Automatic"></label>`:""}
    <label class="field"><span>Longest cooking time, minutes</span><input type="text" inputmode="numeric" data-cs="maxTime" value="${c.pf.maxTime||""}" placeholder="Any"></label>
    <label class="field"><span>Ingredients I have (commas between)</span><input type="text" data-cs="have" value="${esc((c.pf.have||[]).join(", "))}" placeholder="chicken, rice, eggs"></label>
    <div class="fsec">Preferred creators</div><div class="chips">${CR.filter(x=>ALL.some(r=>r.creator===x.id)).map(x=>`<button class="chip" data-cb="pfc" data-v="${x.id}" aria-pressed="${(c.pf.creators||[]).includes(x.id)}">${esc(x.name.replace(/ \(.*\)/,""))}</button>`).join("")}</div>
    <div class="chips"><button class="chip" data-cb="pfl" data-v="local" aria-pressed="${!!c.pf.local}">Prioritise Australian supermarkets</button><button class="chip" data-cb="pfl" data-v="asian" aria-pressed="${!!c.pf.asian}">Include Asian grocers</button></div>
    <p class="mut csm">Preferences decide the order of similar matches. The match % is always nutrition only.</p></div></details></section>`;
  h+=`<section class="card"><h3>${dt>today()?"Goals for this day":"Left to eat"}</h3>${g.unset?`<div class="note">These use default goals. <button class="btn sm acc" data-fa="goals">Set goals</button></div>`:""}<div class="cleft">${[["k","kcal"],["p","protein"],["c","carbs"],["f","fat"]].map(([k,n])=>`<div><b class="${rem[k]<0?"neg":""}">${nice(rem[k])}</b><span>${n}</span></div>`).join("")}</div>
   <div class="chips" style="margin-top:10px">${TYPES.map(([t,n])=>c[t]||d[t]?`<span class="ccount ${c[t]&&d[t]>=c[t]?"ok":""}">${n} <b>${d[t]}/${c[t]}</b></span>`:"").join("")}</div>
   <details class="tools"><summary>Fix the eaten count</summary><div class="tb">${TYPES.filter(([t])=>c[t]).map(([t,n])=>step(n+" eaten","over:"+t,d[t],t==="main"?6:3)).join("")}<p class="mut csm">Counted from your food log. Change it if two logged meals were really one. ${Object.values(p.over).some(v=>v!=null)?'<button class="btn sm" data-cb="overx">Back to automatic</button>':""}</p></div></details></section>`;
  if(!ALL.length)return h+`<div class="note">${loadErr?"The recipe files couldn’t be loaded. Connect to the internet once to download them.":"Loading recipes…"}</div>`;
  if(!p.slots.length)return h+`<div class="note">You’ve eaten every meal you planned today. Raise a count above to add another.</div>`;
  h+=`<div id="cunote">${cuNote(dt)}</div><button class="btn acc cbig" data-cb="build">${p.built?"Rebuild unlocked meals":"Build my plan"}</button>`;
  h+=`<button class="btn cbig" data-cb="week">Fill the next 7 days</button>`;
  if(!p.built)return h+`<p class="mut csm" style="text-align:center">Picks ${p.slots.length} recipe${p.slots.length>1?"s":""} that together fit what’s left.</p>`;
  if(rem.k<80)h+=`<div class="note">You’ve reached today’s calories, so nothing will fit well. These are the closest small portions.</div>`;
  TYPES.forEach(([t,n,one])=>{if(!c[t])return;const l=p.slots.map((s,i)=>({s,i})).filter(x=>x.s.type===t);
    h+=`<h3 class="blockh cth">${n}<span class="mut">${d[t]} of ${c[t]} done</span></h3>`;if(!l.length)h+=`<p class="mut csm">All ${n.toLowerCase()} eaten.</p>`;
    l.forEach(({s,i})=>{const r=byId.get(s.rid);if(!r||!s.v){h+=`<div class="note">No ${limited()?"matching ":"suitable "}${one} left for this slot.</div>`;return}
      h+=`<section class="card cslot ${s.lock?"lk":""}"><button class="ctitle" data-cb="view" data-id="${esc(r.id)}" data-s="${i}"><b>${esc(r.name)}</b><small>${esc([cnames(r).join(", "),crName(r)].filter(Boolean).join(" · "))} · ${esc(portionTxt(r,s.v))}${mins(r)?" · "+mins(r)+" min":""}</small></button><div class="cmac"><span>${macs(s.v.m)}</span>${pill(s.match)}</div>
       <div class="cacts">${dt>today()?"":`<button class="btn sm acc" data-cb="logs" data-s="${i}">Log</button>`}<button class="btn sm" data-cb="swap" data-s="${i}">Swap</button><button class="btn sm" data-cb="lock" data-s="${i}" aria-pressed="${!!s.lock}">${s.lock?"Unlock":"Lock"}</button><button class="btn sm ghost" data-cb="rm" data-s="${i}">Remove</button></div></section>`})});
  const t=totals(peekDay(dt)),pl=p.slots.reduce((a,s)=>s.v?M.add(a,s.v.m):a,M.zero()),T={k:t.kcal+pl.k,p:t.p+pl.p,c:t.c+pl.c,f:t.f+pl.f},gp=[["kcal",T.k-g.kcal,40],["g protein",T.p-g.p,4],["g carbs",T.c-g.c,6],["g fat",T.f-g.f,3]],off=gp.filter(x=>Math.abs(x[1])>x[2]);
  h+=`<section class="card"><div class="cmac"><h3>Projected day</h3>${pill(p.match)}</div>${bar("Energy",T.k,g.kcal,"var(--acc)")}${bar("Protein",T.p,g.p,"var(--acc)")}${bar("Carbs",T.c,g.c,"var(--blue)")}${bar("Fat",T.f,g.f,"var(--amb)")}
   <p class="mut csm">${off.length?"Closest realistic fit. Still off by "+off.map(x=>`${x[1]>0?"+":"−"}${nice(Math.abs(x[1]))} ${x[0]}`).join(", ")+".":"On target for calories, protein, carbs and fat."} Includes everything logged and planned.</p></section>`;
  return h;
}

/* ---------- cookbook list ---------- */
const CHIPS=[["rec","For my macros"],["all","All"],["fav","Favourites"],["creator","By creator"],["site","By website"],["recent","Recently added"],["cooked","Cooked"],["hp","High protein"],["lc","Low calorie"],["mealprep","Meal prep"],["breakfast","Breakfast"],["lunch","Lunch"],["dinner","Dinner"],["snack","Snacks"],["dessert","Desserts"],["fastfood","Fast-food swaps"],["airfryer","Air fryer"],["asian","Asian"],["western","Western"],["quick","Quick"],["review","Needs review"]];
const inCu=id=>{const s=Q.expand([id]);return r=>Q.allowed(ctags(r),s)},asian=inCu("asian"),western=inCu("western");
const inCat={rec:r=>anyCu||cuOk(r,typeOf(r)),all:()=>true,creator:()=>true,site:()=>true,recent:()=>true,fav:r=>store().fav[r.id],cooked:r=>(store().cooked[r.id]||[]).length,hp:r=>r.p>=25&&r.p*4/r.k>=.3,lc:r=>r.k<=350,mealprep:r=>has(r,"mealprep"),breakfast:r=>has(r,"breakfast"),lunch:r=>has(r,"lunch")||has(r,"main")&&!has(r,"breakfast"),dinner:r=>has(r,"dinner")||has(r,"main")&&!has(r,"breakfast"),snack:r=>has(r,"snack"),dessert:r=>has(r,"dessert"),fastfood:r=>has(r,"fastfood"),airfryer:r=>has(r,"airfryer")||(r.equip||[]).includes("Air fryer"),asian,western,quick:r=>has(r,"quick")||mins(r)&&mins(r)<=20,review:r=>r.status==="review"};
function list(){
  const w=q.toLowerCase().split(/[\s,]+/).filter(Boolean),iw=(fl.ing||"").toLowerCase().split(",").map(x=>x.trim()).filter(Boolean);
  let l=ALL.filter(r=>(cat==="review"?r.status==="review":cat==="all"||cat==="fav"||r.status!=="review")&&inCat[cat](r)&&(!fl.creator||r.creator===fl.creator)&&(!fl.site||r.source===fl.site)&&(!fl.kmax||r.k<=fl.kmax)&&(!fl.kmin||r.k>=fl.kmin)&&(!fl.pmin||r.p>=fl.pmin)&&(!fl.cmax||r.c<=fl.cmax)&&(!fl.fmax||r.f<=fl.fmax)&&(!fl.ratio||r.p*4/Math.max(1,r.k)*100>=fl.ratio)&&(!fl.time||mins(r)&&mins(r)<=fl.time)&&(!fl.cuisine||Q.allowed(ctags(r),Q.expand([fl.cuisine])))&&(!fl.equip||(r.equip||[]).includes(fl.equip)));
  if(w.length||iw.length||fl.free)l=l.filter(r=>{const ing=r.ing.map(i=>i.t).join(" ").toLowerCase(),hay=(r.name+" "+crName(r)+" "+srcName(r)+" "+cnames(r,9).join(" ")+" "+(r.cats||[]).join(" ")+" "+ing).toLowerCase();return w.every(x=>hay.includes(x))&&iw.every(x=>ing.includes(x))&&(!fl.free||!(r.alg||[]).includes(fl.free))});
  const quick=cfg().mode==="opt"?"scale":cfg().mode;let o=l.map(r=>({r,n:r.k?fit(r,quick).n:0}));if(fl.match)o=o.filter(x=>x.n>=fl.match);
  const loc=r=>fl.local?-M.localShare(r,fl.asian):0;
  if(cat==="recent")o.sort((a,b)=>String(b.r.added||"").localeCompare(a.r.added||"")||String(b.r.published||"").localeCompare(a.r.published||""));
  else if(cat==="rec"||fl.match)o.sort((a,b)=>loc(a.r)*30-a.n-(loc(b.r)*30-b.n));else if(cat==="hp")o.sort((a,b)=>b.r.p/b.r.k-a.r.p/a.r.k);else if(cat==="lc")o.sort((a,b)=>a.r.k-b.r.k);else o.sort((a,b)=>loc(a.r)-loc(b.r)||a.r.name.localeCompare(b.r.name));
  return o;
}
function cardHTML(r){const f=r.k?fit(r):null,id=esc(r.id),s=store();
  return `<section class="card crec">${selOn?`<label class="csel"><input type="checkbox" data-csel="${id}" ${sel.has(r.id)?"checked":""}> Select</label>`:""}<div class="crow">${safe(r.image)?`<img src="${esc(r.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:""}<button class="ctitle" data-cb="view" data-id="${id}"><b>${esc(r.name)}</b><small>${esc(crName(r))}${mins(r)?" · "+mins(r)+" min":""}${r.status==="review"?' · <span style="color:var(--amb)">needs review</span>':""}</small></button><button class="cfav" data-cb="fav" data-id="${id}" aria-pressed="${!!s.fav[r.id]}" aria-label="Favourite">${s.fav[r.id]?"♥":"♡"}</button></div>
   <div class="cmac"><span>${macs(r)} <small class="mut">per ${esc(r.label||"serve")}</small></span>${f?pill(f.n):""}</div>
   <div class="cacts"><button class="btn sm" data-cb="view" data-id="${id}">View Recipe</button><button class="btn sm" data-cb="fitm" data-id="${id}">Fit My Macros</button><button class="btn sm acc" data-cb="addp" data-id="${id}">Add to Plan</button></div>
   <details class="tools"><summary>More</summary><div class="tb cacts"><button class="btn sm" data-cb="logr" data-id="${id}">Log Meal</button><button class="btn sm" data-cb="swapin" data-id="${id}">Swap Recipe In</button><button class="btn sm" data-cb="serv" data-id="${id}">Adjust Serving</button>${safe(r.url)?`<a class="btn sm" href="${esc(r.url)}" target="_blank" rel="noopener">Original Source</a>`:""}</div></details></section>`}
function listHTML(){
  if((cat==="creator"&&!fl.creator)||(cat==="site"&&!fl.site)){const c=cat==="creator",l=c?CR:SRC?SRC.sources:[];return `<section class="card">${l.map(x=>{const n=ALL.filter(r=>(c?r.creator:r.source)===x.id).length;return `<button class="fres" data-cb="by" data-v="${esc(x.id)}" ${n?"":"disabled"}><span><b>${esc(x.name)}</b><small>${esc(n?x.handle||x.url||x.site||"":x.note||"No recipes yet")}</small></span><span><b>${n}</b></span></button>`}).join("")}</section>`}
  const l=list();if(!ALL.length)return `<div class="note">${loadErr?"The recipe files couldn’t be loaded. Connect to the internet once to download them.":"Loading recipes…"}</div>`;
  if(!l.length)return `<div class="note">${{fav:"Tap ♡ on a recipe to save it here.",cooked:"Recipes you log appear here.",review:"Nothing needs review."}[cat]&&!q?{fav:"Tap ♡ on a recipe to save it here.",cooked:"Recipes you log appear here.",review:"Nothing needs review."}[cat]:"No recipes match. Try fewer filters."}</div>`;
  const cn=cat==="rec"&&limited()?`<p class="mut csm">${anyCu?"Showing every cuisine.":`Showing ${esc(cuText())}.`} <button class="btn sm" data-cb="cuany">${anyCu?"Only my cuisines":"Show every cuisine"}</button></p>`:"";
  return cn+`<p class="mut csm">${l.length.toLocaleString()} recipe${l.length>1?"s":""}</p>`+l.slice(0,shown).map(x=>cardHTML(x.r)).join("")+(l.length>shown?`<button class="btn cbig" data-cb="more">Show more</button>`:"");
}
const nFl=()=>Object.values(fl).filter(Boolean).length;
function cook(){
  return `<input class="fin" id="cq" type="search" placeholder="Search recipes or creators" aria-label="Search recipes" value="${esc(q)}">
   <div class="cchips" role="group" aria-label="Categories">${CHIPS.map(([k,n])=>`<button class="chip" data-cb="cat" data-v="${k}" aria-pressed="${k===cat}">${n}</button>`).join("")}</div>
   <div class="cacts" style="margin:8px 0">${`<button class="btn sm" data-cb="filters">Filters${nFl()?` (${nFl()})`:""}</button>${nFl()?'<button class="btn sm ghost" data-cb="fclear">Clear</button>':""}<button class="btn sm" data-cb="selon" aria-pressed="${selOn}">${selOn?"Cancel select":"Select several"}</button><button class="btn sm" data-cb="import">Import Recipe</button>`}</div>
   ${selOn?`<div class="cselbar"><b id="cseln">${sel.size} selected</b><button class="btn sm acc" data-cb="selgo">Optimise together</button></div>`:""}<div id="clist">${listHTML()}</div>${info()}`;
}
function info(){
  if(!DB)return "";const mon=today().slice(0,7),cnt=(k)=>{const m={};ALL.forEach(r=>{const x=r[k]||"other";m[x]=(m[x]||0)+1});return m},cc=cnt("creator"),sc=cnt("source"),n=new Date(),nx=new Date(n.getFullYear(),n.getMonth()+1,1),dd=d=>d?parseD(d).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"}):"Not yet",S=SRC?SRC.sources:[],rev=S.filter(s=>["failed","link-only","manual","partial"].includes(s.status)),rows=l=>`<div class="tb"><table>${l.map(([a,b])=>`<tr><td>${esc(a)}</td><td style="text-align:right"><b>${b}</b></td></tr>`).join("")}</table></div>`,rp=repo();
  return `<h3 class="blockh">Cookbook database</h3><section class="card"><div class="tiles"><div class="tile"><b>${ALL.length.toLocaleString()}</b><span>Recipes</span></div><div class="tile"><b>${Object.keys(cc).filter(x=>CR.some(c=>c.id===x)).length} of ${CR.length}</b><span>Creators with recipes</span></div><div class="tile"><b>${ALL.filter(r=>String(r.added||"").startsWith(mon)).length}</b><span>Added this month</span></div></div>
   ${rows([["Last successful update",dd(SRC&&SRC.lastOk)],["Next scheduled update",nx.toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"})],["Recipes needing review",ALL.filter(r=>r.status==="review").length]])}
   <details class="tools"><summary>Recipes per creator</summary><div class="tb">${rows(CR.map(c=>[c.name,cc[c.id]||0]).sort((a,b)=>b[1]-a[1]))}</div></details><details class="tools"><summary>Recipes per website</summary><div class="tb">${rows(S.map(s=>[s.name,sc[s.id]||0]).sort((a,b)=>b[1]-a[1]))}</div></details>
   <details class="tools"><summary>Sources needing manual review (${rev.length})</summary><div class="tb">${rev.map(s=>`<p style="margin:6px 0"><b>${esc(s.name)}</b>: ${esc(s.error||s.note||s.status)}</p>`).join("")||"None."}</div></details>
   <div class="cacts" style="margin-top:10px"><button class="btn sm acc" data-cb="check" ${busyUpd?"disabled":""}>${busyUpd?"Checking…":"Check for Updates"}</button><button class="btn sm" data-cb="import">Import Recipe</button>${rp?`<a class="btn sm" target="_blank" rel="noopener" href="https://github.com/${rp.user}/${rp.name}/actions">Update runs on GitHub</a>`:""}</div></section>`;
}
const relist=()=>{const e=$("#clist");if(e)e.innerHTML=listHTML()};

/* ---------- recipe sheet ---------- */
function openRec(id,o={}){const r=byId.get(id);if(!r)return;const sl=o.slot!=null?planOf(date()).slots[o.slot]:null,mode=o.mode||(sl&&sl.v?sl.v.mode:"orig");det={id,slot:sl?o.slot:null,mode,type:sl?sl.type:typeOf(r),t:sl&&sl.t||share(typeOf(r)),v:sl&&sl.v&&!o.mode?sl.v:null,open:{}};if(!det.v)setMode(mode);drawRec()}
function setMode(m){const r=byId.get(det.id);det.mode=m;det.v=m==="orig"?M.scaled(r,1):m==="opt"?M.optimise(r,det.t):M.bestScale(r,det.t,.5,2)}
const gt=(x,id)=>x==null?"–":(x<10?r1(x):Math.round(x))+(["milk_lf","milk_skim","almond_milk","broth","coconut_milk_lt","coconut_milk","water"].includes(id)?" ml":" g");
function drawRec(){
  const r=byId.get(det.id),v=det.v,s=store(),cmp=M.compare(r,v),changed=v.s!==1||v.g&&Object.keys(v.g).length,adj=M.adjustable(r).length,cc=M.calc(r.ing,r.servings),n=M.match(v.m,det.t),note=s.notes[r.id]||"";
  sheet(`<h3>${esc(r.name)}</h3><p class="mut" style="margin:0 0 8px">${esc(crName(r))}${srcName(r)!==crName(r)&&srcName(r)?" · "+esc(srcName(r)):""}${r.published?" · "+parseD(r.published).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"}):""}</p>${safe(r.image)?`<img class="chero" src="${esc(r.image)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`:""}
   <div class="chips"><span class="ccount">${r.macroSrc==="creator"?"✓ ":""}${MS[r.macroSrc]||"Macros"}</span>${r.prep?`<span class="ccount">Prep ${r.prep} min</span>`:""}${r.cook?`<span class="ccount">Cook ${r.cook} min</span>`:""}<span class="ccount">Makes ${r.servings}</span>${cnames(r,4).map(x=>`<span class="ccount">${esc(x)}</span>`).join("")}${(r.equip||[]).map(x=>`<span class="ccount">${esc(x)}</span>`).join("")}</div>
   ${r.flags&&r.flags.length?`<div class="note">Needs review: ${esc(r.flags.join("; "))}. It’s kept out of your plans until you correct it. <button class="btn sm" data-cb="edit">Correct it</button></div>`:""}${r.note?`<p class="mut csm">${esc(r.note)}</p>`:""}
   ${seg("dmode",det.mode==="man"?"scale":det.mode,MODES)}${det.mode==="opt"&&!adj?`<p class="mut csm">Changing ratios could spoil how this sets or bakes, so it’s scaled instead.</p>`:""}
   <div class="aprev">${[["k","kcal"],["p","protein"],["c","carbs"],["f","fat"]].map(([k,l])=>`<div><b>${Math.round(v.m[k])}</b><span class="mut" style="font-size:11.5px">${l}${changed?`<br>was ${Math.round(r[k])}`:""}</span></div>`).join("")}</div>
   <div class="cmac"><span class="mut">${esc(portionTxt(r,v))}${r.fi!=null?" · fibre "+r1(r.fi*v.s)+" g":""}</span>${pill(n)}</div><p class="mut csm">${det.t.none?"Compared with a typical meal, as today’s calories are used up.":`Compared with this meal’s share of what’s left: ${nice(det.t.k)} kcal, P ${Math.round(det.t.p)}, C ${Math.round(det.t.c)}, F ${Math.round(det.t.f)}.`}</p>
   <div class="cstep"><span>Servings</span><button class="btn sm" data-cb="sv" data-d="-0.25" ${v.s<=.25?"disabled":""} aria-label="Smaller serving">−</button><b>${v.s}</b><button class="btn sm" data-cb="sv" data-d="0.25" ${v.s>=4?"disabled":""} aria-label="Bigger serving">+</button></div>
   <div class="cacts" style="margin:10px 0">${date()>today()?"":`<button class="btn sm acc" data-cb="logd">Log Meal</button>`}<button class="btn sm" data-cb="${det.slot!=null?"swapd":"addd"}">${det.slot!=null?"Swap":"Add to Plan"}</button><button class="btn sm" data-cb="favd" aria-pressed="${!!s.fav[r.id]}">${s.fav[r.id]?"♥ Saved":"♡ Save"}</button>${safe(r.url)?`<a class="btn sm" href="${esc(r.url)}" target="_blank" rel="noopener">Original Source</a>`:""}</div>
   <details class="tools" data-dk="ing" ${det.open.ing!==false?"open":""}><summary>Ingredients for one serving</summary><div class="tb"><table class="cing"><thead><tr><th></th><th>Original</th><th>Yours</th></tr></thead>${cmp.map(i=>`<tr class="${i.o!=null&&Math.abs(i.a-i.o)>.6?"ch":""}"><td><label><input type="checkbox"> <span>${esc(i.t)}</span></label></td><td>${i.est&&i.o!=null?"~":""}${gt(i.o,i.id)}</td><td>${gt(i.a,i.id)}</td></tr>`).join("")}</table><p class="mut csm">The wording is the creator’s amount for the whole recipe (${r.servings} ${r.servings===1?"serving":"servings"}). Weights are as listed: raw unless it says cooked. ~ means converted from cups, spoons or pieces.${changed&&v.g?" Your macros are recounted from the adjusted weights.":""}${cc.m.k&&r.macroSrc==="creator"?` Independent check from ingredients: ${cc.missing.length?"some items unknown, ":""}about ${cc.m.k} kcal, P ${Math.round(cc.m.p)}.`:""}</p></div></details>
   <details class="tools" data-dk="cu" ${det.open.cu?"open":""}><summary>Cuisine: ${esc(cnames(r,4).join(", ")||"not sorted")}</summary><div class="tb"><p class="mut csm">Wrong? Tap to correct it. The planner uses your choice from now on.</p><div class="chips">${Q.IDS.map(x=>`<button class="chip" data-cb="cufix" data-v="${x}" aria-pressed="${ctags(r).includes(x)}">${Q.NAME[x]}</button>`).join("")}</div>${store().cufix[r.id]?'<button class="btn sm" data-cb="cureset">Back to automatic</button>':""}</div></details>
   <details class="tools" data-dk="met" ${det.open.met?"open":""}><summary>Method</summary><div class="tb">${(r.method||[]).length?`<ol class="cmet">${r.method.map(x=>`<li>${esc(x)}</li>`).join("")}</ol>${r.source!=="mine"?'<p class="mut csm">A short summary. The creator’s full method is on their page.</p>':""}`:`<p>The full method belongs to the creator. ${safe(r.url)?`<a href="${esc(r.url)}" target="_blank" rel="noopener">Read it on their page</a>, then add your own steps below to have them offline.`:"Add your own steps below."}</p>`}<textarea class="cn" id="cnote" rows="3" aria-label="My cooking notes" placeholder="My own steps or notes, saved on this phone">${esc(note)}</textarea></div></details>
   ${(r.alg||[]).length?`<p class="mut csm">Likely contains: ${esc(r.alg.join(", "))}. Worked out from ingredient names, so always check labels.</p>`:""}<div class="cacts"><button class="btn sm ghost" data-cb="edit">${s.mine[r.id]?"Edit recipe":"Correct this recipe"}</button>${s.mine[r.id]?`<button class="btn sm ghost" data-cb="del" style="color:var(--red)">${DB&&DB.recipes.some(x=>x.id===r.id)?"Undo my corrections":"Delete recipe"}</button>`:""}</div>`);
}
function openLog(r,v,type,slot){det={...(det||{}),lg:{id:r.id,v,type,slot,meal:mealGuess(type)}};drawLog()}
function drawLog(){const L=det.lg,r=byId.get(L.id);sheet(`<h3>Log ${esc(r.name)}</h3><p>${macs(L.v.m)}<br><span class="mut">${esc(portionTxt(r,L.v))}</span></p><div class="fsec">Counts as</div>${seg("ltype",L.type,TYPES.map(([k,,n])=>[k,n[0].toUpperCase()+n.slice(1)]))}<div class="fsec">Put it in</div>${seg("lmeal",L.meal,MEALS)}<button class="btn acc cbig" data-cb="loggo">Log Meal</button>`)}
function openSwap(i,any){const dt=date(),p=planOf(dt),s=p.slots[i],o=opts(dt),lim=limited()&&!any&&!(cfg().cuEx&&s.type!=="main");if(any)o.ok=null;const l=M.options(ALL,p.slots,i,left(dt),o,10);det={sw:{i,l}};
  sheet(`<h3>Swap ${esc((byId.get(s.rid)||{}).name||"recipe")}</h3><p class="mut csm">Best fits for the whole day. Your other unlocked meals adjust after you choose.${lim?` Only ${esc(cuText())}.`:any?" Showing every cuisine.":""}</p>${l.map((x,k)=>`<button class="opt swo" data-cb="swgo" data-i="${k}"><span class="swh"><b>${esc(x.r.name)}</b>${pill(x.day)}</span><small>${esc([cnames(x.r).join(", "),crName(x.r)].filter(Boolean).join(" · "))} · ${esc(portionTxt(x.r,x.v))}<br>${macs(x.v.m)}</small></button>`).join("")||`<div class="note">${lim?`No other recipes match ${esc(cuText())}.`:"No other suitable recipes yet."}</div>`}${l.length&&l.length<5?`<p class="mut csm">Only ${l.length} other suitable recipe${l.length>1?"s":""}${lim?" in these cuisines":" in your cookbook so far"}.</p>`:""}${lim?`<button class="btn cbig" data-cb="swany" data-s="${i}">Show other cuisines</button>`:""}<button class="btn cbig" data-cb="browse" data-t="${s.type}">Browse the cookbook</button>`)}
function openFilters(){const num=(k,l)=>`<label class="field"><span>${l}</span><input type="text" inputmode="numeric" data-cf="${k}" value="${fl[k]||""}"></label>`,selx=(k,l,o)=>`<label class="field"><span>${l}</span><select data-cf="${k}"><option value="">Any</option>${o.map(([a,b])=>`<option value="${esc(a)}" ${fl[k]===a?"selected":""}>${esc(b)}</option>`).join("")}</select></label>`,uniq=f=>[...new Set(ALL.flatMap(f))].filter(Boolean).sort().map(x=>[x,x]);
  sheet(`<h3>Filters</h3>${selx("creator","Creator",CR.filter(c=>ALL.some(r=>r.creator===c.id)).map(c=>[c.id,c.name]))}${selx("site","Website",(SRC?SRC.sources:[]).filter(s=>ALL.some(r=>r.source===s.id)).map(s=>[s.id,s.name]))}<div class="fgrid">${num("kmin","Calories from")}${num("kmax","Calories up to")}${num("pmin","Protein at least, g")}${num("cmax","Carbs up to, g")}${num("fmax","Fat up to, g")}${num("ratio","% of calories from protein")}${num("time","Total minutes up to")}${num("match","Macro match at least, %")}</div><label class="field"><span>Must contain (commas between)</span><input type="text" data-cf="ing" value="${esc(fl.ing||"")}" placeholder="chicken, rice"></label>${selx("cuisine","Cuisine",Q.LIST.filter(([i])=>ALL.some(r=>ctags(r).includes(i))).map(([i,n])=>[i,n]))}${selx("equip","Equipment",uniq(r=>r.equip||[]))}${selx("free","Without allergen",uniq(r=>r.alg||[]))}
   <div class="chips"><button class="chip" data-cb="ftog" data-v="local" aria-pressed="${!!fl.local}">Australian supermarket items first</button><button class="chip" data-cb="ftog" data-v="asian" aria-pressed="${!!fl.asian}">Count Asian grocers too</button></div><p class="mut csm">Allergens come from ingredient names. Always check labels.</p><div class="cacts"><button class="btn acc cbig" data-cb="fgo">Show recipes</button></div>`)}

/* ---------- import ---------- */
const TABS=[["link","Link"],["text","Text"],["shot","Screenshot"],["manual","Manual"],["file","File"]];
function openImport(tab="link"){imp={tab};drawImport()}
function drawImport(){const rp=repo(),t=imp.tab,run=rp?`https://github.com/${rp.user}/${rp.name}/actions/workflows/update-recipes.yml`:"";
  const body={link:`<label class="field"><span>Recipe, Reel, TikTok or YouTube link</span><input id="iurl" type="url" inputmode="url" placeholder="https://" value="${esc(imp.url||"")}"></label><button class="btn acc cbig" data-cb="iget">Get recipe</button>${imp.msg?`<div class="note">${imp.msg}</div>`:""}${imp.need?`<label class="field"><span>Paste the caption or recipe text</span><textarea id="itxt" rows="7"></textarea></label><button class="btn acc cbig" data-cb="itext">Read text</button>${run&&imp.site?`<p class="mut csm">Or let the updater fetch it: <a href="${run}" target="_blank" rel="noopener">open the updater on GitHub</a>, tap Run workflow and paste the link.</p>`:""}`:""}`,
   text:`<label class="field"><span>Paste a recipe or caption</span><textarea id="itxt" rows="9" placeholder="Name, serves, macros, ingredients, method"></textarea></label><button class="btn acc cbig" data-cb="itext">Read text</button>`,
   shot:`<label class="btn cbig" style="display:grid;place-content:center">Choose a screenshot<input type="file" accept="image/*" id="ishot" hidden></label>${imp.shot?`<img class="chero" style="max-height:none" src="${imp.shot}" alt="Your screenshot">`:""}<p class="mut csm">On iPhone, press and hold the words in the picture, tap Select All, then Copy. Paste them here.</p><label class="field"><span>Text from the screenshot</span><textarea id="itxt" rows="7"></textarea></label><button class="btn acc cbig" data-cb="itext">Read text</button>`,
   manual:`<p class="mut">Type the ingredients and the app works out the macros.</p><button class="btn acc cbig" data-cb="iman">Start a blank recipe</button>`,
   file:`<label class="btn acc cbig" style="display:grid;place-content:center">Choose a CSV or JSON file<input type="file" accept=".csv,.json,text/csv,application/json" id="ifile" hidden></label><p class="mut csm">CSV columns: name, creator, url, servings, kcal, protein, carbs, fat, category, prep, cook, ingredients, method. Put | between ingredients. Macros are per serving.</p>${imp.msg?`<div class="note">${imp.msg}</div>`:""}`}[t];
  sheet(`<h3>Import Recipe</h3>${seg("itab",t,TABS)}<div style="margin-top:10px">${body}</div>`)}
async function getLink(){const u=($("#iurl").value||"").trim();if(!safe(u)){toast("Paste a full link starting with https://");return}imp.url=u;const soc=/instagram\.com|tiktok\.com|youtu\.?be|facebook\.com/i.test(u);imp.site=!soc;
  if(!soc){imp.msg="Looking at the page…";drawImport();try{const r=await fetch(u,{credentials:"omit"});if(r.ok){const x=M.fromLD(await r.text());if(x&&x.ing.length){review({...x,url:u});return}}}catch(e){}}
  if(!imp||imp.url!==u)return;imp.need=1;imp.msg=soc?"This app won’t let other apps read its posts. Copy the caption and paste it below. The link is kept.":"This website doesn’t let apps read it directly. Copy the recipe text and paste it below. The link is kept.";drawImport()}
const ingToLines=l=>(l||[]).map(i=>typeof i==="string"?i.replace(/^[\s\-•*]+/,""):i.t).join("\n");
function review(x,id){imp={...(imp||{}),rv:{id:id||null,name:x.name||"",creator:x.creator||x.creatorName||"",url:x.url||(imp&&imp.url)||"",servings:x.servings||1,k:x.k,p:x.p,c:x.c,f:x.f,prep:x.prep,cook:x.cook,type:(x.cats||[]).find(c=>["breakfast","dessert","snack"].includes(c))||"main",ing:ingToLines(x.ing),method:(x.method||[]).join("\n"),orig:x,ms:x.macroSrc}};drawReview()}
function readForm(){const v=imp.rv,g=k=>$("#r_"+k);["name","creator","url","ing","method","type"].forEach(k=>{if(g(k))v[k]=g(k).value.trim()});["servings","k","p","c","f","prep","cook"].forEach(k=>{if(g(k))v[k]=num(g(k).value)});return v}
function drawReview(){const v=imp.rv,f=(k,l,m="decimal")=>`<label class="field"><span>${l}</span><input id="r_${k}" type="text" ${m?`inputmode="${m}"`:""} value="${esc(v[k]??"")}"></label>`,P=v.ing.split("\n").map(M.parseLine).filter(Boolean),c=M.calc(P,v.servings||1);
  sheet(`<h3>${v.id?"Edit recipe":"Check the recipe"}</h3>${f("name","Name","")}${f("creator","Creator","")}${f("url","Link","url")}<label class="field"><span>Type</span><select id="r_type">${[["main","Main meal"],["breakfast","Breakfast"],["dessert","Dessert"],["snack","Snack"]].map(([a,b])=>`<option value="${a}" ${v.type===a?"selected":""}>${b}</option>`).join("")}</select></label><div class="fgrid">${f("servings","Servings")}${f("prep","Prep, minutes")}${f("cook","Cook, minutes")}</div>
   <label class="field"><span>Ingredients for the whole recipe, one per line</span><textarea id="r_ing" rows="7" placeholder="500 g chicken breast&#10;300 g cooked rice">${esc(v.ing)}</textarea></label>
   ${P.length?`<div class="tb"><table>${P.map(i=>`<tr><td>${esc(i.t)}</td><td style="text-align:right">${i.id?i.g!=null?`<b>${i.g} g</b>`:i.opt||M.ingredient(i.id).role==="free"?"not counted":'<span style="color:var(--amb)">add a weight</span>':'<span style="color:var(--amb)">not recognised</span>'}</td></tr>`).join("")}</table><p class="mut csm">From ingredients: ${macs(c.m)} per serving${c.missing.length?`, without ${c.missing.length} unknown item${c.missing.length>1?"s":""}`:""}.</p></div>`:""}
   <div class="cacts"><button class="btn sm" data-cb="rcalc">Recount ingredients</button><button class="btn sm" data-cb="ruse" ${P.length?"":"disabled"}>Use counted macros</button></div>
   <div class="fsec">Macros for one serving</div><div class="fgrid">${f("k","Calories")}${f("p","Protein, g")}${f("c","Carbs, g")}${f("f","Fat, g")}</div><label class="field"><span>Method, one step per line</span><textarea id="r_method" rows="5">${esc(v.method)}</textarea></label><button class="btn acc cbig" data-cb="rsave">Save recipe</button>`)}
function toRec(v){const P=v.ing.split("\n").map(M.parseLine).filter(Boolean),c=M.calc(P,v.servings||1),o=v.orig||{},cr=CR.find(x=>[x.name,x.name.replace(/ \(.*\)/,""),x.handle,...(x.authors||[])].some(n=>n&&v.creator&&n.toLowerCase()===v.creator.toLowerCase())),typed=v.k!=null&&v.p!=null&&v.c!=null&&v.f!=null;
  const m=typed?v:{...c.m},same=o.k===v.k&&o.p===v.p&&o.c===v.c&&o.f===v.f,ms=typed?v.used?c.missing.length||P.some(i=>i.est)?"estimated":"calculated":same&&o.macroSrc||"label":c.missing.length||P.some(i=>i.est)?"estimated":"calculated";
  const cats=[...new Set([v.type==="breakfast"?"main":null,v.type,...(o.cats||[]).filter(x=>!["main","breakfast","dessert","snack","lunch","dinner"].includes(x)||v.type==="main"&&["lunch","dinner"].includes(x)||x==="snack"&&v.type==="dessert")].filter(Boolean))];if((v.prep||0)+(v.cook||0)>0&&(v.prep||0)+(v.cook||0)<=20)cats.push("quick");
  return {...o,id:v.id||"mine-"+Date.now().toString(36)+Math.random().toString(36).slice(2,5),name:v.name.slice(0,120),creator:cr?cr.id:o.creator&&!v.creator?o.creator:null,creatorName:v.creator||null,source:v.id&&o.source?o.source:"mine",url:safe(v.url)||null,servings:v.servings>0?v.servings:1,prep:v.prep||null,cook:v.cook||null,total:(v.prep||0)+(v.cook||0)||o.total||null,k:Math.round(m.k),p:r1(m.p),c:r1(m.c),f:r1(m.f),macroSrc:ms,status:"verified",flags:[],cats:[...new Set(cats)],cuisine:o.cuisine||[],equip:o.equip||[],alg:M.allergens(P),ing:P,method:v.method.split("\n").map(x=>x.trim()).filter(Boolean),added:o.added||today(),edited:today()}}
function saveRv(){const v=readForm();if(!v.name){toast("Give it a name");return}const P=v.ing.split("\n").map(M.parseLine).filter(Boolean),typed=[v.k,v.p,v.c,v.f].every(x=>x!=null),c=M.calc(P,v.servings||1);
  if(!typed&&(!P.length||c.missing.length)){toast(P.length?"Some ingredients weren’t recognised. Enter the macros":"Add ingredients or enter the macros");return}
  if(typed&&(v.k<=0||[v.p,v.c,v.f].some(x=>x<0))){toast("Check the macros");return}
  const e=4*v.p+4*v.c+9*v.f;if(typed&&Math.abs(e-v.k)>Math.max(80,v.k*.35)&&!v.sure){v.sure=1;toast("Those macros add up to about "+Math.round(e)+" kcal. Tap Save again if that’s right");return}
  const r=toRec(v);store().mine[r.id]=r;save();index();imp=null;again();openRec(r.id);toast("Recipe saved")}
function importFile(f){f.text().then(t=>{let l=[];try{if(/\.json$/i.test(f.name)||/^\s*[[{]/.test(t)){const j=JSON.parse(t);l=Array.isArray(j)?j:j.recipes||[j]}else l=M.fromCSV(t)}catch(e){}
    let ok=0,bad=0;l.forEach(x=>{const n=(...k)=>{for(const y of k)if(x[y]!=null&&x[y]!=="")return num(x[y]);return null},ty=(x.cats||[]).find(c=>/breakfast|dessert|snack/.test(c)),v={id:null,name:String(x.name||x.title||"").trim(),creator:x.creatorName||x.creator||"",url:x.url||"",servings:n("servings")||1,k:n("k","kcal","calories"),p:n("p","protein"),c:n("c","carbs"),f:n("f","fat"),prep:n("prep"),cook:n("cook"),type:ty?ty.match(/breakfast|dessert|snack/)[0]:"main",ing:ingToLines(x.ing||x.ingredients),method:(Array.isArray(x.method)?x.method:[]).join("\n"),orig:{cats:x.cats||[],cuisine:x.cuisine||[],equip:x.equip||[]}};
      const c=M.calc(v.ing.split("\n").map(M.parseLine).filter(Boolean),v.servings);if(!v.name||[v.k,v.p,v.c,v.f].some(y=>y==null)&&(!v.ing||c.missing.length)){bad++;return}
      if(ALL.some(r=>r.name.toLowerCase()===v.name.toLowerCase()&&Math.abs(r.k-(v.k??c.m.k))<15)){bad++;return}const r=toRec(v);store().mine[r.id]=r;ok++});
    if(ok){save();index()}imp.msg=l.length?`${ok} recipe${ok===1?"":"s"} added.${bad?` ${bad} skipped: missing a name or macros, or already in your cookbook.`:""}`:"That file has no recipes the app can read.";again();drawImport()})}

/* ---------- events ---------- */
document.addEventListener("click",e=>{
  const a=e.target.closest("[data-cb]");if(!a||a.disabled)return;const k=a.dataset.cb,v=a.dataset.v,dt=date(),c=cfg(),p=planOf(dt),i=a.dataset.s!=null?+a.dataset.s:null,r=a.dataset.id?byId.get(a.dataset.id):null;
  if(k==="tab"){if(v!=="plan"&&ui.fdate>today())ui.fdate="";ui.fview=v;saveUI();render();scrollTo(0,0);return}
  if(k==="n"){const f=a.dataset.k,d=+a.dataset.d;if(f.startsWith("over:")){const t=f.slice(5);p.over[t]=Math.max(0,doneN(dt)[t]+d)}else c[f]=Math.min(MAXN[f],Math.max(f==="main"?1:0,c[f]+d));save();if(p.built)solve(dt);again();return}
  if(k==="overx"){p.over={};save();if(p.built)solve(dt);again();return}
  if(k==="mode"){c.mode=v;p.slots.forEach(s=>{if(!s.lock)delete s.mode});save();if(p.built)solve(dt);fitC={};again();return}
  if(k==="cu"||k==="cuall"||k==="cunone"||k==="cuex"){
    if(k==="cu"){const x=c.cu.indexOf(v);x<0?c.cu.push(v):c.cu.splice(x,1)}
    else if(k==="cuall")c.cu=[...Q.IDS];else if(k==="cunone")c.cu=[];else c.cuEx=!c.cuEx;
    save();cuPaint();return}
  if(k==="cuopen"){const d=$("#cud");if(d){d.open=true;d.scrollIntoView({block:"start",behavior:"smooth"})}return}
  if(k==="cuany"){anyCu=!anyCu;shown=20;relist();return}
  if(k==="swany")return openSwap(i,true);
  if(k==="cufix"){const f=store().cufix,x=byId.get(det.id),l=[...ctags(x)],j=l.indexOf(v);j<0?l.push(v):l.splice(j,1);if(l.length)f[x.id]=Q.IDS.filter(y=>l.includes(y));else delete f[x.id];save();drawRec();relist();return}
  if(k==="cureset"){delete store().cufix[det.id];save();drawRec();relist();return}
  if(k==="pfc"){const l=c.pf.creators=c.pf.creators||[],x=l.indexOf(v);x<0?l.push(v):l.splice(x,1);save();a.setAttribute("aria-pressed",x<0);return}
  if(k==="pfl"){c.pf[v]=!c.pf[v];save();a.setAttribute("aria-pressed",c.pf[v]);return}
  if(k==="build"){solve(dt,"new");again();return}
  if(k==="week"){let n=0;for(let j=0;j<7;j++){const x=new Date(parseD(today()));x.setDate(x.getDate()+j);const y=`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`;if(!planOf(y).built){shape(y);if(planOf(y).slots.length){solve(y,"new");n++}}}again();toast(n?`Planned ${n} day${n>1?"s":""}. Use the arrows to see them`:"The next 7 days are already planned");return}
  if(k==="lock"){const s=p.slots[i];s.lock=!s.lock;if(s.lock)s.pick=true;save();again();return}
  if(k==="rm"){const s=p.slots[i];p.slots.splice(i,1);if(s.type==="main"&&c.main<=1){p.slots=[];toast("Keep at least one main meal. Swap it instead")}else c[s.type]--;save();solve(dt);again();return}
  if(k==="swap")return openSwap(i);
  if(k==="swgo"){const x=det.sw.l[+a.dataset.i],s=p.slots[det.sw.i];p.slots[det.sw.i]={type:s.type,rid:x.r.id,mode:s.mode,pick:true};solve(dt);closeSheet();again();toast("Swapped. Day match "+p.match+"%");return}
  if(k==="browse"){closeSheet();if(ui.fdate>today())ui.fdate="";ui.fview="cook";cat=a.dataset.t==="main"?"rec":a.dataset.t;saveUI();render();scrollTo(0,0);return}
  if(k==="logs"){const s=p.slots[i];return openLog(byId.get(s.rid),s.v,s.type,i)}
  if(k==="ltype"){det.lg.type=v;det.lg.meal=mealGuess(v);return drawLog()}
  if(k==="lmeal"){det.lg.meal=v;return drawLog()}
  if(k==="loggo"){const L=det.lg,rr=byId.get(L.id);if(L.slot!=null)p.slots.splice(L.slot,1);else{const j=p.slots.findIndex(s=>s.rid===L.id);if(j>=0)p.slots.splice(j,1)}logIt(rr,L.v,L.type,L.meal);if(p.built)solve(dt);closeSheet();again();toast("Logged "+rr.name);return}
  if(k==="cat"){cat=v;shown=20;if(v!=="creator")delete fl.creator;if(v!=="site")delete fl.site;const s=$(".cchips"),x=s?s.scrollLeft:0;again();const n=$(".cchips");if(n)n.scrollLeft=x;return}
  if(k==="by"){fl[cat==="creator"?"creator":"site"]=v;shown=20;again();return}
  if(k==="more"){shown+=20;relist();return}
  if(k==="filters")return openFilters();
  if(k==="fclear"){fl={};again();return}
  if(k==="ftog"){fl[v]=!fl[v];a.setAttribute("aria-pressed",!!fl[v]);return}
  if(k==="fgo"){shown=20;if((cat==="creator"&&!fl.creator)||(cat==="site"&&!fl.site))cat="all";closeSheet();again();return}
  if(k==="selon"){selOn=!selOn;sel.clear();again();return}
  if(k==="selgo"){if(!sel.size){toast("Tick the recipes you want first");return}p.slots.forEach(s=>{if(!s.lock)s.pick=false});let n=0;[...sel].forEach(id=>{if(put(id,typeOf(byId.get(id))))n++});selOn=false;sel.clear();if(n){ui.fview="plan";saveUI();render();scrollTo(0,0);toast(`${n} recipe${n>1?"s":""} portioned together`)}return}
  if(k==="fav"||k==="favd"){const id=k==="fav"?r.id:det.id,f=store().fav;f[id]?delete f[id]:f[id]=1;save();if(k==="favd")drawRec();else{a.setAttribute("aria-pressed",!!f[id]);a.textContent=f[id]?"♥":"♡"}if(k==="favd")relist();return}
  if(k==="view")return openRec(r.id,{slot:i});
  if(k==="fitm")return openRec(r.id,{mode:c.mode==="orig"?"scale":c.mode});
  if(k==="serv")return openRec(r.id,{mode:"scale"});
  if(k==="addp"){if(r.status==="review"){toast("Check its details first");return openRec(r.id)}if(put(r.id,typeOf(r))){again();toast(`Added to today’s ${typeOf(r)==="main"?"meals":typeOf(r)+"s"}. Day match ${planOf(dt).match}%`)}return}
  if(k==="addd"){const id=det.id,t=typeOf(byId.get(id));if(byId.get(id).status==="review"){toast("Correct it first");return}if(put(id,t)){const s=planOf(dt).slots.find(x=>x.rid===id);if(s&&det.mode!=="man"){s.mode=det.mode;solve(dt)}closeSheet();again();toast("Added to today’s plan")}return}
  if(k==="logr"){const f=fit(r);return openLog(r,M.scaled(r,1),typeOf(r),null)}
  if(k==="logd")return openLog(byId.get(det.id),det.v,det.type,det.slot);
  if(k==="swapd")return openSwap(det.slot);
  if(k==="swapin"){shape(dt);if(!p.slots.length||!p.built){toast("Build a plan first, or use Add to Plan");return}sheet(`<h3>Swap in ${esc(r.name)}</h3><p class="mut">Which one should it replace?</p>${p.slots.map((s,j)=>`<button class="opt" data-cb="swapto" data-id="${esc(r.id)}" data-s="${j}">${esc((byId.get(s.rid)||{}).name||"Empty")} <span class="mut" style="margin-left:auto">${s.type==="main"?"Main meal":s.type==="dessert"?"Dessert":"Snack"}</span></button>`).join("")}`);return}
  if(k==="swapto"){if(p.slots.some(s=>s.rid===r.id)){toast("Already in your plan");return}p.slots[i]={type:p.slots[i].type,rid:r.id,pick:true};solve(dt);closeSheet();again();toast("Swapped in. Day match "+p.match+"%");return}
  if(k==="dmode"){setMode(v);if(det.slot!=null){const s=p.slots[det.slot];s.mode=v;s.lock=false;s.pick=true;solve(dt);det.v=p.slots[det.slot].v;det.t=p.slots[det.slot].t;again()}return drawRec()}
  if(k==="sv"){const x=byId.get(det.id),s=Math.round(Math.max(.25,Math.min(4,det.v.s+ +a.dataset.d))*20)/20;det.mode="man";det.v=M.scaled(x,s);det.v.mode="scale";if(det.slot!=null){const sl=p.slots[det.slot];sl.v=det.v;sl.lock=true;sl.pick=true;sl.match=M.match(sl.v.m,sl.t||det.t);solve(dt);again()}return drawRec()}
  if(k==="edit"){const x=byId.get(det.id);return review({...x,creator:x.creatorName||crName(x)},x.id)}
  if(k==="del"){if(a.dataset.sure){delete store().mine[det.id];save();index();closeSheet();again();toast("Done")}else{a.dataset.sure=1;a.textContent="Tap again to confirm"}return}
  if(k==="check")return check();
  if(k==="import")return openImport();
  if(k==="itab"){imp={tab:v,url:imp.url};return drawImport()}
  if(k==="iget")return getLink();
  if(k==="iman")return review({});
  if(k==="itext"){const t=$("#itxt").value.trim();if(!t){toast("Paste the text first");return}return review(M.parseText(t))}
  if(k==="rcalc"||k==="ruse"){const x=readForm();if(k==="ruse"){const m=M.calc(x.ing.split("\n").map(M.parseLine).filter(Boolean),x.servings||1).m;Object.assign(x,m,{used:1})}const b=$("#sheetBox"),y=b.scrollTop;drawReview();b.scrollTop=y;return}
  if(k==="rsave")return saveRv();
});
document.addEventListener("toggle",e=>{const d=e.target;if(d.dataset&&d.dataset.dk&&det&&det.open)det.open[d.dataset.dk]=d.open},true);
let qT;document.addEventListener("input",e=>{const t=e.target;if(t.id==="cq"){clearTimeout(qT);qT=setTimeout(()=>{q=t.value;shown=20;relist()},150)}
  if(t.id==="cnote"){const n=store().notes;t.value.trim()?n[det.id]=t.value:delete n[det.id];save()}
  if(t.id&&/^r_[kpcf]$/.test(t.id)&&imp&&imp.rv)imp.rv.used=0});
document.addEventListener("change",e=>{const t=e.target,c=cfg();
  if(t.dataset&&t.dataset.cs){const k=t.dataset.cs;if(k==="dk"){const x=num(t.value);c.dk=x>0?Math.min(1500,Math.round(x)):null;t.value=c.dk||""}else if(k==="maxTime"){const x=num(t.value);c.pf.maxTime=x>0?Math.round(x):null;t.value=c.pf.maxTime||""}else c.pf.have=t.value.toLowerCase().split(",").map(x=>x.trim()).filter(Boolean);save();if(planOf(date()).built&&k==="dk"){solve(date());toast("Plan updated")}return}
  if(t.dataset&&t.dataset.cf){const k=t.dataset.cf;fl[k]=t.tagName==="SELECT"||k==="ing"?t.value||null:num(t.value)||null;return}
  if(t.dataset&&t.dataset.csel){t.checked?sel.add(t.dataset.csel):sel.delete(t.dataset.csel);const n=$("#cseln");if(n)n.textContent=sel.size+" selected";return}
  if(t.id==="ishot"&&t.files[0]){const rd=new FileReader();rd.onload=()=>{imp.shot=rd.result;drawImport()};rd.readAsDataURL(t.files[0]);return}
  if(t.id==="ifile"&&t.files[0])importFile(t.files[0])});
/* ---------- for the trainer: picks from this cookbook only, with the recipe's own macros ---------- */
const toToday=()=>{if(ui.fdate&&ui.fdate!==today()){ui.fdate="";saveUI()}};
// o: {type, hp (protein first), have (ingredient words), goal, skip (recipe ids already shown), n}
function suggest(o){
  toToday();const type=o.type||"main",L=left(today()),used=L.k<80,have=(o.have||[]).filter(Boolean),c=cfg();if(!ALL.length)return {list:[],left:L,used,loading:!loadErr};
  let t=share(type);if(type==="main"&&!used&&t.k<400){const s=Math.min(1,Math.max(400,Math.min(L.k,900))/L.k);t={k:L.k*s,p:Math.max(0,L.p)*s,c:Math.max(0,L.c)*s,f:Math.max(0,L.f)*s}}
  const old=recent(today()).recent,fav=store().fav,top=type==="main"?2:1.5,cap=used?200:L.k+25,out=[];let pool=M.pool(ALL.filter(r=>cuOk(r,type)),type);if(type!=="snack")pool=pool.filter(r=>typeOf(r)===type);if(c.pf.maxTime)pool=pool.filter(r=>!mins(r)||mins(r)<=c.pf.maxTime);
  for(const r of pool){if(o.skip&&o.skip.has(r.id))continue;let v=used||c.mode==="orig"?M.scaled(r,1):M.bestScale(r,t,.5,top);
    if(v.m.k>cap){const s=Math.floor(cap/r.k*20)/20;if(s<.5)continue;v=M.scaled(r,s)}
    const need=Math.max(0,L.p),dens=r.p*4/r.k,n=M.match(v.m,t);let sc=used?dens:n/100;const ing=have.length?(r.name+" "+r.ing.map(i=>i.t).join(" ")).toLowerCase():"",got=have.filter(h=>ing.includes(h.replace(/(es|s)$/,"")));
    if(have.length){if(!got.length)continue;sc+=1.5*got.length/have.length}
    if(o.hp){if(dens<.25)continue;sc+=1.2*Math.min(1,v.m.p/Math.max(need,20))+dens}
    if(o.goal==="cut")sc+=.3*dens;else if(o.goal==="bulk")sc+=.15*Math.min(1,v.m.k/Math.max(1,t.k));
    out.push({r,v,n,got,sc:sc+(fav[r.id]?.05:0)-(old.get(r.id)||0)})}
  out.sort((a,b)=>b.sc-a.sc);return {list:out.slice(0,o.n||4).map(x=>({id:x.r.id,name:x.r.name,by:crName(x.r),mins:mins(x.r),s:x.v.s,m:x.v.m,n:x.n,got:x.got,portion:portionTxt(x.r,x.v),src:MS[x.r.macroSrc]||"Macros"})),total:out.length,left:L,used,cu:limited()?cuText():""}}
function show(id,s){const r=byId.get(id);if(!r)return;toToday();ui.tab="food";ui.fview="cook";saveUI();render();scrollTo(0,0);openRec(id,{mode:"scale"});if(s){det.mode="man";det.v=M.scaled(r,s);det.v.mode="scale";drawRec()}}
function logSug(id,s){const r=byId.get(id);if(!r)return;toToday();openLog(r,M.scaled(r,s||1),typeOf(r),null)}
window.CB={suggest,show,log:logSug,have:x=>{if(x){cfg().pf.have=x;save()}return cfg().pf.have||[]},tabs:()=>seg("tab",ui.fview||"log",[["log","Log"],["plan","Planner"],["cook","Cookbook"]]),render:()=>ui.fview==="plan"?planner():cook(),check,_:{get ALL(){return ALL},get DB(){return DB}}};
addEventListener("online",()=>{if(DB)J("./recipes.json").then(d=>{if((d.rev||0)>(DB.rev||0)){DB=d;keep(d);index();if(ui.tab==="food")laterRender()}}).catch(()=>{})});
if(ui.tab==="food")again();load();
})();
