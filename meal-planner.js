/* Hypertrophy 12: macro matching and optimisation engine. Pure functions, no page access, works offline.
   Macros are {k,p,c,f} = kcal, protein, carbs, fat (grams). Ingredient weights in a recipe are for the WHOLE recipe. */
(function(root){
"use strict";
const K=["k","p","c","f"],W={k:1.2,p:1.4,c:.6,f:.6},WS=3.8,FLOOR={k:250,p:20,c:25,f:12};
const r1=x=>Math.round(x*10)/10,r5=x=>Math.round(x/5)*5;
const zero=()=>({k:0,p:0,c:0,f:0});
const add=(a,b,m=1)=>({k:a.k+b.k*m,p:a.p+b.p*m,c:a.c+b.c*m,f:a.f+b.f*m});
const mul=(a,m)=>add(zero(),a,m),sub=(a,b)=>add(a,b,-1);
const rnd=m=>({k:Math.round(m.k),p:r1(m.p),c:r1(m.c),f:r1(m.f)});
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

/* ---------- ingredients ---------- */
let ING={},ALIAS=[];
function setIngredients(list){ING={};ALIAS=[];list.forEach(x=>{ING[x.id]=x;x.a.forEach(a=>ALIAS.push([a,x.id]))});ALIAS.sort((a,b)=>b[0].length-a[0].length)}
const FR={"¼":.25,"½":.5,"¾":.75,"⅓":1/3,"⅔":2/3,"⅛":.125,"⅜":.375,"⅝":.625,"⅞":.875,"⅕":.2};
const UNITS={g:["g",1],gram:["g",1],grams:["g",1],gm:["g",1],kg:["g",1000],mg:["g",.001],oz:["g",28.35],ounce:["g",28.35],ounces:["g",28.35],lb:["g",453.6],lbs:["g",453.6],pound:["g",453.6],pounds:["g",453.6],
 ml:["ml",1],millilitre:["ml",1],millilitres:["ml",1],milliliters:["ml",1],l:["ml",1000],litre:["ml",1000],liter:["ml",1000],cup:["cup",1],cups:["cup",1],tbsp:["tbsp",1],tbsps:["tbsp",1],tablespoon:["tbsp",1],tablespoons:["tbsp",1],tbs:["tbsp",1],tsp:["tsp",1],tsps:["tsp",1],teaspoon:["tsp",1],teaspoons:["tsp",1],
 scoop:["scoop",1],scoops:["scoop",1],slice:["slice",1],slices:["slice",1],clove:["clove",1],cloves:["clove",1],can:["can",1],cans:["can",1],tin:["can",1],tins:["can",1],pinch:["pinch",1],dash:["pinch",1],piece:["piece",1],pieces:["piece",1],pack:["pack",1],packs:["pack",1],package:["pack",1],packet:["packet",1],packets:["packet",1],block:["block",1],blocks:["block",1],bunch:["bunch",1],bunches:["bunch",1],stick:["stick",1],sticks:["stick",1],sheet:["sheet",1],sheets:["sheet",1],cube:["cube",1],cubes:["cube",1],jar:["jar",1],jars:["jar",1],box:["box",1],boxes:["box",1],link:["link",1],links:["link",1]};
const num1=s=>{const m=s.match(/^(\d+)\s*\/\s*(\d+)$/);return m?m[2]>0?m[1]/m[2]:0:parseFloat(s)};
// reads a leading amount such as "1 1/2", "1–2" (average) or ".5"
function qty(s){
  s=s.replace(/(\d)\s*([¼½¾⅓⅔⅛⅜⅝⅞⅕])/g,(_,a,b)=>String(+a+FR[b])).replace(/[¼½¾⅓⅔⅛⅜⅝⅞⅕]/g,b=>String(FR[b]));
  const N="(?:\\d+\\s+\\d+\\s*/\\s*\\d+|\\d+\\s*/\\s*\\d+|\\d*\\.\\d+|\\d+)",m=s.match(new RegExp("^\\s*(?:about |approx\\.? |~)?("+N+")(?:\\s*(?:-|–|—|to)\\s*("+N+"))?\\s*(.*)$","i"));
  if(!m)return {q:null,rest:s.trim()};
  const v=x=>{const y=x.match(/^(\d+)\s+(\d+\s*\/\s*\d+)$/);return y?+y[1]+num1(y[2]):num1(x)};
  let q=v(m[1]);if(m[2]){const b=v(m[2]);if(b>q)q=(q+b)/2}
  return {q,rest:m[3].trim()};
}
const unitOf=w=>{const u=UNITS[w.toLowerCase().replace(/\.$/,"")];return u||(w==="T"?["tbsp",1]:null)};
const reCache={};
function matchName(text){
  const t=" "+text.toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9%&+áéíñöü\- ]/g," ").replace(/\s+/g," ")+" ";
  for(const [a,id] of ALIAS){const i=t.indexOf(a);if(i<0)continue;const re=reCache[a]||(reCache[a]=new RegExp("(^|[^a-z0-9])"+a.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"(?=$|[^a-z0-9])"));if(re.test(t))return id}
  return null;
}
function toGrams(q,u,id){
  if(q==null||!u)return null;const x=ING[id];if(u[0]==="g")return q*u[1];
  const U=x&&x.u||{};
  if(u[0]==="ml"){const d=U.cup?U.cup/240:U.tbsp?U.tbsp/15:1;return q*u[1]*d}
  if(U[u[0]]!=null)return q*U[u[0]];
  const vol={cup:240,tbsp:15,tsp:5};
  if(vol[u[0]])for(const b in vol)if(U[b]!=null)return q*U[b]*vol[u[0]]/vol[b];
  if(u[0]==="pinch")return q*.3;
  if((u[0]==="piece"||u[0]==="link")&&U.each)return q*U.each;
  return null;
}
// "2 lb (900 g) chicken breast, diced" -> {t,id,g,opt,est}. est = weight converted from a volume or count
function parseLine(line){
  const t=line.replace(/^[\s\-•*▢☐·]+/,"").replace(/\s+/g," ").trim(),opt=/optional|to taste|for serving|garnish/i.test(t);
  if(!t)return null;
  let nameSide=t,{q,rest}=qty(t),g=null,est=false,u=null;
  const met=t.match(/(\d+(?:\.\d+)?)\s*(kg|g|grams?|ml|l)\b/i);
  if(q!=null){
    let w=rest.split(" ")[0]||"";u=unitOf(w.replace(/[,()]/g,""));
    if(u)nameSide=rest.slice(w.length);
    else{ // "1 can (15 oz) ..." or "1 (15 oz) can"
      nameSide=rest}
    const par=t.match(/\(([^)]*?)(\d+(?:\.\d+)?)[\s-]*(oz|ounces?|g|grams?|ml|lb)\b[^)]*\)/i);
    if(par&&(!u||["can","pack","packet","block","bunch","jar","box","piece","link"].includes(u[0]))){const pu=unitOf(par[3]);const total=/total/i.test(par[0]);nameSide=nameSide.replace(par[0]," ");const id0=matchName(nameSide)||matchName(t);g=toGrams(+par[2],pu,id0)*(total?1:q);u=["g",1]}
  }
  const bare=nameSide.replace(/\([^)]*\)/g," ").split(/,|;/)[0],parts=bare.split(/\s+or\s+/i);
  let id=null;for(const s of [parts[0],bare,nameSide,t]){id=matchName(s);if(id)break}
  if(g==null&&met){ // a metric weight printed anywhere in the line wins over cups and spoons
    const mu=unitOf(met[2]);if(!(u&&u[0]==="g"&&t.indexOf(met[0])>0&&u[1]!==1&&false))g=toGrams(+met[1],mu,id)}
  if(g==null&&q!=null){
    if(u){g=toGrams(q,u,id);est=u[0]!=="g"}
    else if(id&&ING[id].u.each){g=q*ING[id].u.each;est=true;if(/\bsmall\b/i.test(t))g*=.75;if(/\bextra[- ]large\b/i.test(t))g*=1.15}
    else if(id&&ING[id].u.piece){g=q*ING[id].u.piece;est=true}
  }
  const o={t,id,g:g!=null&&isFinite(g)?r1(g):null};if(opt)o.opt=1;if(est)o.est=1;return o;
}
const per=(id,g)=>{const x=ING[id];return x?{k:x.k*g/100,p:x.p*g/100,c:x.c*g/100,f:x.f*g/100}:zero()};
// macros worked out from the ingredient list; "missing" are lines that could not be counted
function calc(ing,servings){
  let t=zero();const missing=[];(ing||[]).forEach(i=>{if(i.id&&i.g!=null)t=add(t,per(i.id,i.g));else if(!i.opt&&!(i.id&&ING[i.id].role==="free"))missing.push(i.t)});
  return {m:rnd(mul(t,1/Math.max(1,servings||1))),missing};
}
const allergens=ing=>[...new Set((ing||[]).flatMap(i=>i.id&&ING[i.id]?ING[i.id].alg:[]))].sort();
// share of recognised ingredients sold in Australian supermarkets (or Asian grocers when asian=true)
function localShare(r,asian){const l=(r.ing||[]).filter(i=>i.id&&ING[i.id]);return l.length?l.filter(i=>ING[i.id].au||asian&&ING[i.id].asian).length/r.ing.length:0}

/* ---------- scoring ---------- */
const macrosOf=r=>({k:r.k||0,p:r.p||0,c:r.c||0,f:r.f||0});
// 0-100. Each macro scores by how far it is from the target relative to that target; calories and protein count most.
function match(m,t){let e=0;K.forEach(x=>{e+=W[x]*Math.min(1,Math.abs(m[x]-t[x])/Math.max(t[x],FLOOR[x]))});return Math.round(100*(1-e/WS))}
function err(m,t){let e=0;K.forEach(x=>{const d=(m[x]-t[x])/Math.max(t[x],FLOOR[x]);e+=W[x]*d*d*(x==="k"&&d>0?1.35:x==="p"&&d<0?1.25:1)});return e}

/* ---------- the three portion modes ---------- */
function scaled(r,s){const m=macrosOf(r);return {mode:s===1?"orig":"scale",s,m:rnd(mul(m,s))}}
function bestScale(r,t,lo=.5,hi=2){
  const m=macrosOf(r);let a=0,b=0;K.forEach(x=>{const d=Math.max(t[x],FLOOR[x]);a+=W[x]*m[x]*m[x]/d/d;b+=W[x]*m[x]*t[x]/d/d});
  return scaled(r,clamp(Math.round((a?b/a:1)*20)/20,lo,hi));
}
// how far each kind of ingredient may move before it becomes a different dish
const LIM={protein:[.65,1.6],starch:[.4,1.6],fat:[.5,1.25],cheese:[.5,1.4],dairy:[.65,1.4],sauce:[.7,1.2]};
const CAP={protein:300,starch:350,fat:25,cheese:70,dairy:350,sauce:120}; // grams in one serving
const isSweet=r=>(r.cats||[]).some(c=>c==="dessert");
const isBaked=r=>!!r.baked||/\b(cake|pie|brownie|cookie|muffin|bread|biscuit|bagel|loaf|donut|doughnut|cupcake|waffle|pancake|roll)s?\b/i.test(r.name)&&!/no[- ]bake|cheesecake jar|ice cream/i.test(r.name)&&(r.ing||[]).some(i=>i.id&&(ING[i.id]||{}).role==="baking"||i.id==="egg"||i.id==="egg_white"||i.id==="oats");
function adjustable(r){
  if(isBaked(r))return []; // changing ratios would change how it sets, so baked recipes only scale
  const n=Math.max(1,r.servings||1),sw=isSweet(r);
  return (r.ing||[]).map((i,ix)=>{const x=i.id&&ING[i.id];if(!x||i.g==null||!LIM[x.role]||x.id==="egg")return null;const g=i.g/n;if(g<2)return null;
    let [lo,hi]=LIM[x.role];if(sw){lo=Math.max(lo,.75);hi=Math.min(hi,1.25)}
    hi=Math.max(1,Math.min(hi,CAP[x.role]/g));return {ix,id:x.id,g,lo,hi,per:per(x.id,g),role:x.role}}).filter(Boolean);
}
// bounded least squares by coordinate descent, with a pull back towards the creator's amounts
function optimise(r,t){
  const adj=adjustable(r),base=macrosOf(r);if(!adj.length)return {...bestScale(r,t,.5,1.75),mode:"opt",locked:1};
  const D={};K.forEach(x=>D[x]=W[x]/Math.pow(Math.max(t[x],FLOOR[x]),2));
  let best=null;
  for(const s of [.75,1,1.25,1.5]){
    const b=mul(base,s),xs=adj.map(()=>1);let cur={...b};
    for(let it=0;it<40;it++){let mv=0;adj.forEach((a,j)=>{const q=mul(a.per,s);let num=.012,den=.012;K.forEach(x=>{const rest=cur[x]-q[x]*(xs[j]-1);num+=D[x]*q[x]*(t[x]-rest+q[x]);den+=D[x]*q[x]*q[x]});
      const v=clamp(num/den,a.lo,Math.max(1,Math.min(a.hi,CAP[a.role]/(a.g*s))));if(v!==xs[j]){cur=add(cur,q,v-xs[j]);mv+=Math.abs(v-xs[j]);xs[j]=v}});if(mv<.002)break}
    // round to amounts you can weigh, then recount from those exact amounts
    let m={...b};const g={};
    adj.forEach((a,j)=>{const o=a.g*s,step=a.role==="fat"||a.role==="sauce"||o<30?1:5;let w=Math.round(o*xs[j]/step)*step;if(Math.abs(w-o)<step/2+.01)w=o;else{g[a.ix]=w;m=add(m,a.per,(w-o)/a.g)}});
    K.forEach(x=>m[x]=Math.max(0,m[x]));
    const e=err(m,t)+.03*Math.abs(s-1);if(!best||e<best.e-1e-9)best={e,mode:"opt",s,g,m:rnd(m)};
  }
  delete best.e;return best;
}
function portion(r,t,mode){return mode==="orig"?scaled(r,1):mode==="opt"?optimise(r,t):bestScale(r,t)}
// original and adjusted amounts for one serving, side by side
function compare(r,v){const n=Math.max(1,r.servings||1);return (r.ing||[]).map((i,ix)=>{const o=i.g==null?null:i.g/n,a=o==null?null:v.g&&v.g[ix]!=null?v.g[ix]:o*v.s;return {t:i.t,id:i.id,n:i.id&&ING[i.id]?ING[i.id].n:null,o:o==null?null:r1(o),a:a==null?null:r1(a),opt:i.opt,est:i.est}})}

/* ---------- choosing recipes ---------- */
const TYPES={main:r=>(r.cats||[]).some(c=>["main","breakfast","lunch","dinner"].includes(c)),dessert:r=>(r.cats||[]).includes("dessert"),snack:r=>(r.cats||[]).includes("snack")};
// recipes that suit a slot. Snack slots also accept small desserts and breakfasts so there is always a choice.
function pool(recipes,type){const ok=recipes.filter(r=>r.k>0&&r.status!=="review"),a=ok.filter(TYPES[type]);
  return type==="snack"&&a.length<12?[...a,...ok.filter(r=>!TYPES.snack(r)&&r.k<=420&&(TYPES.dessert(r)||(r.cats||[]).includes("breakfast")))]:a}
// preferences change the ORDER of close matches, never the percentage shown
function prefCost(r,pf){let x=0;if(!pf)return 0;
  if(pf.creators&&pf.creators.length&&!pf.creators.includes(r.creator))x+=.06;
  const t=r.total||((r.prep||0)+(r.cook||0));if(pf.maxTime&&t>pf.maxTime)x+=.25;
  if(pf.have&&pf.have.length){const s=(r.ing||[]).map(i=>i.t).join(" ").toLowerCase();x+=.12*(1-pf.have.filter(h=>s.includes(h)).length/pf.have.length)}
  if(pf.local)x+=.15*(1-localShare(r,pf.asian));
  return x}
function rank(recipes,type,target,mode,o={}){
  // o.ok: hard rule on what may be suggested (cuisines). o.extra: small nudge towards variety, never part of the match %
  const pc=r=>prefCost(r,o.pf)+(o.extra?o.extra(r):0);
  const l=pool(o.ok?recipes.filter(r=>o.ok(r,type)):recipes,type).filter(r=>!(o.skip&&o.skip.has(r.id))).map(r=>{const v=mode==="orig"?scaled(r,1):bestScale(r,target,.5,type==="main"?2:1.5);return {r,v,e:err(v.m,target)+pc(r)}}).sort((a,b)=>a.e-b.e);
  const top=l.slice(0,o.n||40);
  if(mode==="opt")top.forEach(x=>{x.v=optimise(x.r,target);x.e=err(x.v.m,target)+pc(x.r)});
  top.forEach(x=>x.match=match(x.v.m,target));
  return top.sort((a,b)=>a.e-b.e);
}

/* ---------- the day ---------- */
const DEF={main:1,dessert:.35,snack:.3};
// share out what is left: desserts and snacks get their portion first, mains split the rest
function allocate(slots,rem,cfg){
  const R={k:Math.max(0,rem.k),p:Math.max(0,rem.p),c:Math.max(0,rem.c),f:Math.max(0,rem.f)};
  const open=slots.filter(s=>!s.lock||!s.v),free=open.reduce((a,s)=>a,R),nM=open.filter(s=>s.type==="main").length,ex=open.filter(s=>s.type!=="main");
  const locked=slots.filter(s=>s.lock&&s.v).reduce((a,s)=>add(a,s.v.m),zero()),L={};K.forEach(x=>L[x]=Math.max(0,free[x]-locked[x]));
  const wt=open.reduce((a,s)=>a+DEF[s.type],0)||1,sh=s=>s.type==="dessert"&&cfg.dessertKcal>0&&L.k>0?Math.min(1,cfg.dessertKcal/L.k):DEF[s.type]/wt;
  let ek=ex.reduce((a,s)=>a+sh(s),0);const cap=nM?Math.min(1,cfg.dessertKcal>0?.7:.45):1,fx=ek>cap?cap/ek:1;ek*=fx;
  slots.forEach(s=>{if(s.lock&&s.v){s.t=s.v.m;return}const q=s.type==="main"?(1-ek)/nM:nM?sh(s)*fx:sh(s)/(ek||1)*Math.min(1,cfg.dessertKcal>0?ek:1);
    // treats lean towards carbs and fat, so mains keep more of the protein
    s.t={k:L.k*q,p:L.p*q,c:L.c*q,f:L.f*q};
    if(s.type!=="main"&&nM)s.t.p*=.8});
  const given=slots.filter(s=>s.type!=="main"&&!(s.lock&&s.v)).reduce((a,s)=>a+s.t.p,0);
  if(nM)slots.forEach(s=>{if(s.type==="main"&&!(s.lock&&s.v))s.t.p=Math.max(0,(L.p-given)/nM)});
  return slots;
}
const total=slots=>slots.reduce((a,s)=>s.v?add(a,s.v.m):a,zero());
const nonneg=t=>({k:Math.max(0,t.k),p:Math.max(0,t.p),c:Math.max(0,t.c),f:Math.max(0,t.f)});
// last step for scaled portions: nudge servings alone and in pairs while the day's match keeps improving
function polish(S,R,by,mode){
  const F=m=>{let e=0;K.forEach(x=>{e+=W[x]*Math.min(1.5,Math.abs(m[x]-R[x])/Math.max(R[x],FLOOR[x]))});return e/WS};
  const own=s=>{const q=s.v.m.k/Math.max(s.t.k,120);return .02*Math.max(0,q-1.25,.75-q)*10+.004*Math.abs(q-1)};
  const L=S.filter(s=>s.v&&!s.lock&&s.rid&&(s.mode||mode)==="scale");if(!L.length)return;const cost=()=>F(total(S))+L.reduce((a,s)=>a+own(s),0);let c=cost();
  const tryMove=mv=>{const old=mv.map(([s])=>s.v);for(const [s,d] of mv){const x=Math.round((s.v.s+d)*20)/20;if(x<.5||x>(s.type==="main"?2:1.5)){mv.forEach(([z],i)=>z.v=old[i]);return false}s.v=scaled(by.get(s.rid),x);if(x===1)s.v.mode="orig"}const n=cost();if(n<c-1e-5){c=n;return true}mv.forEach(([z],i)=>z.v=old[i]);return false};
  for(let g=0;g<60;g++){let ok=false;for(const d of [.2,-.2,.05,-.05]){for(const a of L){if(tryMove([[a,d]]))ok=true;for(const b of L)if(a!==b&&(tryMove([[a,d],[b,-d]])||tryMove([[a,d],[b,-d/2]])))ok=true}}if(!ok)break}
}
// slot: {type, rid, mode, lock (nothing may change), pick (recipe chosen by the user: only its portion may change)}
function plan(recipes,slots,rem,cfg={}){
  const by=cfg.by||new Map(recipes.map(r=>[r.id,r])),mode=cfg.mode||"scale",R=nonneg(rem);
  const S0=slots.map(s=>({...s}));S0.forEach(s=>{if(s.rid&&!by.has(s.rid)){s.rid=null;s.v=null;s.pick=s.lock=false}});
  allocate(S0,R,cfg);let best=null;
  const starts=cfg.keep?1:3;
  // variety: avoid dishes from nearby days, and spread the chosen cuisines across the day's main meals
  const near=(r,s,S)=>{let x=cfg.recent&&cfg.recent.get(r.id)||0;if(cfg.group&&s.type==="main"){const g=cfg.group(r);if(g){x+=(cfg.recentG&&cfg.recentG.get(g)||0);S.forEach(o=>{if(o!==s&&o.type==="main"&&o.rid&&cfg.group(by.get(o.rid))===g)x+=.05})}if(cfg.favour&&cfg.favour(r))x-=.06}return x};
  for(let k=0;k<starts;k++){
    const S=S0.map(s=>({...s})),used=()=>new Set(S.filter(s=>s.rid).map(s=>s.rid));
    S.forEach(s=>{if(s.lock&&s.v)return;const md=s.mode||mode;
      if(s.rid&&(s.pick||cfg.keep)){s.v=portion(by.get(s.rid),s.t,md);return}
      s.rid=null;s.v=null;const c=rank(recipes,s.type,s.t,md,{pf:cfg.pf,ok:cfg.ok,extra:r=>near(r,s,S),skip:used(),n:12}),x=c[Math.min(k,c.length-1)];if(x){s.rid=x.r.id;s.v=x.v}});
    for(let pass=0;pass<5;pass++){let moved=false;
      S.forEach(s=>{if(s.lock&&s.v||!s.rid)return;const others=sub(total(S),s.v.m),t=nonneg(sub(R,others)),md=s.mode||mode,lim=type=>type==="main"?1:1;
        // stay near this slot's share so one meal never swallows the day
        const goal={};K.forEach(x=>goal[x]=clamp(t[x],s.t[x]*.55,s.t[x]*1.6+(lim(s.type)-1)));
        const cost=(v,r)=>err(add(others,v.m),R)+.12*err(v.m,s.t)+(prefCost(r,cfg.pf)+(cfg.keep?0:near(r,s,S)))*.5;
        const r0=by.get(s.rid);let cand=[{r:r0,v:portion(r0,goal,md)},{r:r0,v:s.v}];
        if(!s.pick&&!cfg.keep){const sk=used();sk.delete(s.rid);cand=cand.concat(rank(recipes,s.type,goal,md,{pf:cfg.pf,ok:cfg.ok,extra:r=>near(r,s,S),skip:sk,n:20}))}
        let b=null;cand.forEach(x=>{const c=cost(x.v,x.r);if(!b||c<b.c-1e-6)b={...x,c}});
        if(b.r.id!==s.rid||Math.abs(b.v.m.k-s.v.m.k)>1){moved=true;s.rid=b.r.id;s.v=b.v}});
      if(!moved)break}
    polish(S,R,by,mode);
    const m=total(S),e=err(m,R)+S.reduce((a,s)=>a+(s.v?.04*err(s.v.m,s.t):.5),0);if(!best||e<best.e)best={e,S,m};
  }
  const o=best||{S:S0,m:zero()};o.S.forEach(s=>{if(s.v)s.match=match(s.v.m,s.t)});
  return {slots:o.S,m:rnd(o.m),match:o.S.length?match(o.m,R):100,gap:rnd(sub(o.m,rem))};
}
// after a swap: re-portion the other meals first; only change unlocked recipes if the day still misses
function rebalance(recipes,slots,rem,cfg={}){
  const a=plan(recipes,slots,rem,{...cfg,keep:true});
  if(a.match>=88||!slots.some(s=>!s.lock&&!s.pick))return a;
  const b=plan(recipes,slots,rem,cfg);return b.match>=a.match+4?b:a;
}
// options for one slot, scored on how well the WHOLE day fits with that choice
function options(recipes,slots,ix,rem,cfg={},n=8){
  const s=slots[ix],R=nonneg(rem),others=slots.reduce((a,x,i)=>i!==ix&&x.v?add(a,x.v.m):a,zero()),t=nonneg(sub(R,others)),sk=new Set(slots.filter(x=>x.rid).map(x=>x.rid));
  const tt=t.k<60?s.t||t:t;return rank(recipes,s.type,tt,s.mode||cfg.mode||"scale",{pf:cfg.pf,ok:cfg.ok,extra:cfg.recent?r=>cfg.recent.get(r.id)||0:null,skip:sk,n:Math.max(n,30)}).slice(0,n).map(x=>({...x,day:match(add(others,x.v.m),R)}));
}

/* ---------- reading pasted recipes ---------- */
function macroText(s){
  const t=s.replace(/,(?=\d{3}\b)/g,""),g=(...res)=>{for(const r of res){const m=t.match(r);if(m)return parseFloat(m[1])}return null},N="(\\d+(?:\\.\\d+)?)",R=x=>new RegExp(x,"i");
  const lab=(w,a)=>[R("(?:"+w+")\\s*[:=]\\s*"+N),R(N+"[ \\t]*g(?:rams?)?[ \\t]*(?:of[ \\t]*)?(?:"+w+"|"+a+"\\b)"),R("(?:"+w+"|\\b"+a.toUpperCase()+")[ \\t\\-–]*"+N)];
  return {k:g(R("(?:calories|kcals?|cals?|energy)\\s*[:=\\-–]?\\s*"+N+"(?!\\s*g)"),R(N+"\\s*(?:k?cals?\\b|calories)")),p:g(...lab("protein","p")),c:g(...lab("carb\\w*","c")),f:g(...lab("fats?","f"))};
}
function parseText(txt){
  const lines=txt.replace(/\r/g,"").split("\n").map(x=>x.trim()).filter(Boolean),m=macroText(txt),ing=[],steps=[];let mode="",name="";
  const sv=txt.match(/(?:serves|servings?|makes|yields?)\s*[:\-–]?\s*(\d+)/i)||txt.match(/(\d+)\s*(?:servings|serves)/i);
  lines.forEach((l,i)=>{const h=l.replace(/[:*#_]/g,"").trim().toLowerCase();
    if(/^(ingredients?|what you.?ll need|for the .{2,30}|sauce|marinade|topping|filling)$/.test(h)){mode="i";return}
    if(/^(method|instructions?|directions?|steps?|how to make( it)?|preparation)$/.test(h)){mode="m";return}
    if(/^(macros?|nutrition.*|per serving.*|notes?)$/.test(h)){mode="x";return}
    if(/^#\w/.test(l))return;
    if(/(calories|kcal|protein|carbs?|fats?)\b/i.test(l)&&/\d/.test(l)&&!/powder|yog|cheese|milk/i.test(l)&&l.length<120)return;
    if(!name&&mode===""&&l.length<90&&!/^\d/.test(l)&&!/(serves|servings?|makes)\b/i.test(l)){name=l.replace(/^[#*\s]+|[*]+$/g,"");return}
    const amt=/^[\s\-•*▢☐·]*(\d|[¼½¾⅓⅔⅛])/.test(l);
    if(mode==="m"){steps.push(l.replace(/^(step\s*)?\d+[.):]\s*/i,""));return}
    if(mode==="i"){ing.push(l);return}
    if(mode===""&&amt&&!/^\d+[.)]\s/.test(l)&&l.length<110)ing.push(l);else if(mode===""&&/^\d+[.)]\s/.test(l))steps.push(l.replace(/^\d+[.)]\s*/,""))});
  return {name,servings:sv?+sv[1]:null,...m,ing,method:steps};
}
function csvRows(s){const out=[];let row=[],c="",q=false;for(let i=0;i<s.length;i++){const x=s[i];if(q){if(x==='"'){if(s[i+1]==='"'){c+='"';i++}else q=false}else c+=x}else if(x==='"')q=true;else if(x===","){row.push(c);c=""}else if(x==="\n"||x==="\r"){if(x==="\r"&&s[i+1]==="\n")i++;row.push(c);c="";if(row.some(y=>y.trim()))out.push(row);row=[]}else c+=x}row.push(c);if(row.some(y=>y.trim()))out.push(row);return out}
// spreadsheet columns: name, creator, url, servings, kcal, protein, carbs, fat, category, prep, cook, ingredients, method (use | or new lines inside a cell)
function fromCSV(s){const R=csvRows(s.replace(/^\uFEFF/,""));if(R.length<2)return [];const H=R[0].map(h=>h.trim().toLowerCase()),at=(r,...n)=>{for(const k of n){const i=H.findIndex(h=>h===k);if(i>=0&&r[i]!=null&&r[i].trim()!=="")return r[i].trim()}return ""},nn=x=>{const v=parseFloat(x);return isFinite(v)?v:null},ls=x=>x.split(/\n|\|/).map(y=>y.trim()).filter(Boolean);
  return R.slice(1).map(r=>({name:at(r,"name","recipe","title","recipe name"),creator:at(r,"creator","author"),url:at(r,"url","source","link","source url"),servings:nn(at(r,"servings","serves"))||1,k:nn(at(r,"kcal","calories")),p:nn(at(r,"protein","protein_g")),c:nn(at(r,"carbs","carbohydrates","carbs_g")),f:nn(at(r,"fat","fat_g")),cats:ls(at(r,"category","categories","type").replace(/;/g,"|")).map(x=>x.toLowerCase()),prep:nn(at(r,"prep","prep time")),cook:nn(at(r,"cook","cook time","cooking time")),ing:ls(at(r,"ingredients")),method:ls(at(r,"method","instructions","directions"))})).filter(r=>r.name)}
// schema.org Recipe data found in a page's JSON-LD
function fromLD(html){const out=[];const walk=o=>{if(!o||typeof o!=="object")return;if(Array.isArray(o))return o.forEach(walk);const t=[].concat(o["@type"]||[]);if(t.includes("Recipe"))out.push(o);Object.keys(o).forEach(k=>{if(typeof o[k]==="object")walk(o[k])})};
  for(const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)){try{walk(JSON.parse(m[1].trim()))}catch(e){}}
  const o=out[0];if(!o)return null;const n=x=>{const m=String(x??"").replace(",","").match(/[\d.]+/);return m?+m[0]:null},du=x=>{const m=String(x||"").match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/);return m?((+m[1]||0)*1440+(+m[2]||0)*60+(+m[3]||0))||null:null},N=o.nutrition||{},au=[].concat(o.author||[])[0];
  return {name:String(o.name||"").trim(),creator:au&&(au.name||(typeof au==="string"?au:""))||"",servings:n([].concat(o.recipeYield||[])[0])||null,k:n(N.calories),p:n(N.proteinContent),c:n(N.carbohydrateContent),f:n(N.fatContent),prep:du(o.prepTime),cook:du(o.cookTime),ing:[].concat(o.recipeIngredient||[]).map(String),method:[]};
}
const API={K,r1,zero,add,sub,mul,rnd,setIngredients,ingredient:id=>ING[id],parseLine,matchName,calc,allergens,localShare,match,err,macrosOf,scaled,bestScale,optimise,portion,compare,adjustable,isBaked,TYPES,pool,rank,allocate,plan,rebalance,options,total,macroText,parseText,fromCSV,fromLD};
root.MealPlanner=API;if(typeof module!=="undefined"&&module.exports)module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
