/* Hypertrophy 12: the daily wellness card, the trainer, and the weekly review. The six characters, their lines and voices come from
   Mat's Hypertrophy 8 app. The advice is worked out on the phone from this app's own log, tiers, recovery readings and cookbook:
   there is no AI service, no second tracker and no second recipe list. */
if(window.H12&&window.HL&&window.PLAN)(function(){
"use strict";
const {ui,$,esc,num,today,parseD,busy,saveUI,r1,DAYS,WEEKS,CAT,CLASSIC,MUSCLES,addDays,fmtD,fmtKg,catOf,sortAlts,tierTag,rng,e1rm,runs,dowOf,wL,timerOn,logged}=window.H12;
const K=window.HL._,{cfg,hm,clock,n0}=K,meta=()=>D("meta"),slept=window.HealthData.slept;
const clockM=m=>clock(new Date(2026,0,1,Math.floor(m/60),m%60));
// Six original coaches, each with their own look, coaching voice and speaking voice.
const CHARS={
 tank:{n:"Tank",d:"Rival · never impressed",tone:"tough"},
 ash:{n:"Ash",d:"Discipline · few words",tone:"tough"},
 buddy:{n:"Buddy",d:"Positive · pure hype",tone:"hype"},
 vix:{n:"Vix",d:"Playful · loves to tease",tone:"hype"},
 moss:{n:"Moss",d:"Chill · no rush",tone:"calm"},
 spud:{n:"Spud",d:"Funny · totally deadpan",tone:"calm"}
};
const chKey=ch=>CHARS[ch]?ch:"buddy";
function face(mood,ink,o){
  o=o||{};const ey=o.ey||51,my=o.my||65,ex=o.ex||16;const L=60-ex,R=60+ex;
  const eyes=mood==="sleepy"||o.lazy&&mood==="idle"?`<path d="M${L-6} ${ey+1}q6 4 12 0M${R-6} ${ey+1}q6 4 12 0" stroke="${ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
   :mood==="cheer"?`<path d="M${L-6} ${ey+3}q6-8 12 0M${R-6} ${ey+3}q6-8 12 0" stroke="${ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
   :o.flat&&mood==="idle"?`<path d="M${L-5} ${ey}h10M${R-5} ${ey}h10" stroke="${ink}" stroke-width="3.5" stroke-linecap="round"/>`
   :`<g class="tr-eyes" style="transform-origin:60px ${ey}px"><ellipse cx="${L}" cy="${ey}" rx="4.6" ry="5.6" fill="${ink}"/><ellipse cx="${R}" cy="${ey}" rx="4.6" ry="5.6" fill="${ink}"/><circle cx="${L+2}" cy="${ey-2}" r="1.5" fill="#fff"/><circle cx="${R+2}" cy="${ey-2}" r="1.5" fill="#fff"/></g>`;
  const brows=o.brow?`<path d="M${L-8} ${ey-12}l14 5M${R+8} ${ey-12}l-14 5" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`:"";
  const mouth=mood==="cheer"?`<path d="M${60-11} ${my-1}q11 13 22 0z" fill="${ink}"/>`:mood==="think"||o.flat?`<path d="M54 ${my+2}h12" stroke="${ink}" stroke-width="3.5" stroke-linecap="round"/>`:mood==="sleepy"?`<ellipse cx="60" cy="${my+2}" rx="4" ry="3" fill="${ink}"/>`:o.smirk?`<path d="M52 ${my+1}q9 6 16-3" stroke="${ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`:`<path d="M50 ${my}q10 8 20 0" stroke="${ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
  const z=mood==="sleepy"?`<text x="94" y="22" font-size="16" font-weight="700" fill="${ink}" opacity=".7" class="tr-z">z</text>`:"";
  return brows+eyes+mouth+z;
}
function charSVG(ch,mood){
  mood=mood||"idle";ch=chKey(ch);const ink="#1b2420";let b="",o={};
  if(ch==="tank"){o={brow:1,ey:52,my:86,ex:20};b=`<path d="M16 44L8 26l16 8zM104 44l8-18-16 8z" fill="#7d8792"/><ellipse cx="60" cy="62" rx="44" ry="40" fill="#9aa5b0"/><ellipse cx="60" cy="80" rx="24" ry="16" fill="#b8c1ca"/><path d="M54 66Q58 50 61 36Q65 52 66 66z" fill="#eadfc8"/><circle cx="53" cy="78" r="2.4" fill="${ink}"/><circle cx="67" cy="78" r="2.4" fill="${ink}"/><rect x="18" y="38" width="84" height="7" rx="3.5" fill="#c8243a"/>`}
  else if(ch==="ash"){o={ey:54,my:72,flat:1};b=`<path d="M22 38L28 4l22 26zM98 38L92 4 70 30z" fill="#4c5560"/><path d="M30 14l6 16 8-4zM90 14l-6 16-8-4z" fill="#2c333a"/><path d="M60 22c28 0 44 18 44 42 0 26-20 38-44 38S16 90 16 64c0-24 16-42 44-42z" fill="#5c6671"/><path d="M60 52c14 0 22 10 22 22 0 12-10 20-22 20s-22-8-22-20c0-12 8-22 22-22z" fill="#d7dce1"/><ellipse cx="60" cy="68" rx="6" ry="4.5" fill="${ink}"/><path d="M32 46l12 4M88 46l-12 4" stroke="#d7dce1" stroke-width="3" stroke-linecap="round"/>`;o.my=78}
  else if(ch==="buddy"){o={ey:52,my:72};b=`<path d="M18 36Q4 54 12 82Q22 88 28 70z" fill="#c98a3a"/><path d="M102 36Q116 54 108 82Q98 88 92 70z" fill="#c98a3a"/><ellipse cx="60" cy="60" rx="40" ry="40" fill="#e9b45c"/><ellipse cx="60" cy="76" rx="20" ry="15" fill="#f6dba7"/><ellipse cx="60" cy="66" rx="7" ry="5" fill="${ink}"/>${mood==="cheer"?`<path d="M56 86q4 12 8 0z" fill="#ff7f86"/>`:""}<circle cx="34" cy="64" r="5" fill="#ff8f8f" opacity=".45"/><circle cx="86" cy="64" r="5" fill="#ff8f8f" opacity=".45"/>`;o.my=76}
  else if(ch==="vix"){o={ey:54,my:72,smirk:1};b=`<path d="M20 44L22 6l28 22zM100 44l-2-38-28 22z" fill="#e8743a"/><path d="M26 16l4 18 12-6zM94 16l-4 18-12-6z" fill="#fbe2cf"/><path d="M60 24c30 0 46 18 46 40 0 18-22 36-46 36S14 82 14 64c0-22 16-40 46-40z" fill="#e8743a"/><path d="M14 62c10 2 24 8 46 34 22-26 36-32 46-34-4 22-24 38-46 38S18 84 14 62z" fill="#fbe2cf"/><ellipse cx="60" cy="72" rx="5" ry="3.6" fill="${ink}"/>`;o.my=80}
  else if(ch==="moss"){o={ey:56,my:74,lazy:1};b=`<ellipse cx="60" cy="60" rx="44" ry="42" fill="#8c7a63"/><ellipse cx="60" cy="64" rx="34" ry="30" fill="#d9c7aa"/><path d="M30 52q14-12 26 2q-12 10-26-2zM90 52q-14-12-26 2q12 10 26-2z" fill="#5b4a37"/><ellipse cx="60" cy="66" rx="6" ry="4" fill="${ink}"/><path d="M38 20q6-8 12 0M52 16q6-8 12 0M66 18q6-8 12 0" stroke="#6aa56a" stroke-width="4" fill="none" stroke-linecap="round"/>`;o.my=78}
  else {o={ey:50,my:68,flat:1};b=`<path d="M60 10c30 0 44 20 44 46 0 30-16 50-44 50S14 88 16 56C18 28 32 10 60 10z" fill="#c9a26b"/><circle cx="36" cy="36" r="3" fill="#a8824e"/><circle cx="84" cy="84" r="3.4" fill="#a8824e"/><circle cx="90" cy="40" r="2.4" fill="#a8824e"/><circle cx="30" cy="80" r="2.6" fill="#a8824e"/><path d="M40 92q20 8 40 0" stroke="#a8824e" stroke-width="2" fill="none"/>`}
  return `<svg viewBox="0 0 120 116" class="trsvg ${mood}" aria-hidden="true">${b}${face(mood,ink,o)}</svg>`;
}
const ps=n=>n===1?"":"s";
// sign-offs added now and then, in each coach's own way
const TAGS={tank:[" Hmph."," Don't make me wait."," I'm still stronger, by the way."],ash:[" ..."," Again tomorrow."],buddy:[" LET'S GOOO!"," Best day ever!"," 🐾"],vix:[" Try to keep up."," Cute effort."," 😏"],moss:[" No rush."," Anyway... nap time."],spud:[" Wow."," Riveting."," I'm a potato, by the way."]};
const VO={
 tank:{hi:a=>`Tank. I'm the rival you didn't ask for${a.nm?", "+a.nm:""}. Every rep you skip, I'm doing two. Let's see if you can keep up.`,open:"What. Make it quick, I'm mid-set.",
  pr:a=>`${a.name}: ${a.w} kg × ${a.r}. New best. ...Fine. That was decent. Don't get comfortable.`,fin:a=>`${a.sets} sets${a.prs?", "+a.prs+" new best"+ps(a.prs):""}. Not bad. I did more. Eat your protein.`,
  morning:a=>`Up${a.nm?", "+a.nm:""}. Check in. I've been awake for hours.`,today:a=>`${a.day} today. ${a.dl?"Deload. Easy weights, and no, that doesn't mean slack.":"Skip it and I win."}`,
  hiRd:a=>`Readiness ${a.sc}. Good. Now prove it under the bar.`,loRd:a=>`Readiness ${a.sc}. Ugh. Even I take a light day sometimes. Switch ${a.day} to the lighter version?`,
  sore:"Sore? That's the price of getting stronger. Do the mobility work. Then stop complaining.",short:"No time? One hard set each. Half effort is still zero effort.",tired:"Tired is a feeling, not a reason. Check in and we'll see what you've actually got.",
  moti:a=>`${a.tot} session${ps(a.tot)}. Is that your limit? Because I'm nowhere near mine. Get moving.`,bed:a=>`Lights out by ${a.time}. I sleep like a champion. So should you.`},
 ash:{hi:"Ash. I don't talk much. Show up. Do the work. Every day.",open:"Mm. What is it?",
  pr:a=>`${a.name}: ${a.w} × ${a.r}. Good. Now make it feel easy.`,fin:a=>`${a.sets} sets${a.prs?", "+a.prs+" new best"+ps(a.prs):""}. Done. Same time tomorrow.`,
  morning:"Morning. Check in. Then we work.",today:a=>`${a.day}. ${a.dl?"Deload. Stay sharp, go light.":"No skipping."}`,
  hiRd:a=>`Readiness ${a.sc}. Ready. Go.`,loRd:a=>`Readiness ${a.sc}. Fighting tired is how you get hurt. Lighter ${a.day} today?`,
  sore:"Pain is part of it. Seven minutes of mobility. Then keep going.",short:"One set each. Full focus. Short and sharp beats long and sloppy.",tired:"Check in first. Train smart, not stubborn.",
  moti:a=>`${a.tot} session${ps(a.tot)}. Discipline is a promise to yourself. Keep it.`,bed:a=>`Bed by ${a.time}. Rest is training.`},
 buddy:{hi:a=>`HI${a.nm?" "+a.nm.toUpperCase():""}!! I'm Buddy and I am SO excited to train with you!! This is the best day of my LIFE!`,open:"You're here!! Hi hi hi! What do you need?",
  pr:a=>`NEW PR!! ${a.name}, ${a.w} kg × ${a.r}!! I'm doing zoomies right now!! 🐾`,fin:a=>`WORKOUT DONE!! ${a.sets} sets${a.prs?" and "+a.prs+" PR"+ps(a.prs):""}!! You're the GOODEST lifter!`,
  morning:a=>`GOOD MORNING${a.nm?" "+a.nm.toUpperCase():""}!! How'd you sleep?? Check in with me!`,today:a=>`It's ${a.day} day!! ${a.dl?"Deload week, nice and easy, still fun!":"Let's GOOOO!"}`,
  hiRd:a=>`Readiness ${a.sc}!! You're FULL of energy! Go chase some PRs!!`,loRd:a=>`Readiness ${a.sc}. Aww, low battery day. Want me to switch ${a.day} to the lighter version? Still counts!!`,
  sore:"Sore means you WORKED!! A 7-minute hips and back session will feel SO good!",short:"Short on time? No problem!! One set each, still a WIN!",tired:"Low energy? Let's check in together and find the right session!",
  moti:a=>`You've done ${a.tot} session${ps(a.tot)}!! You're unstoppable!! I believe in you SO much!`,bed:a=>`Bedtime by ${a.time}! Sleep makes muscles! Sweet dreams!!`},
 vix:{hi:a=>`Well, well${a.nm?", "+a.nm:""}. I'm Vix. I'll be watching every rep, so try to look good doing it.`,open:"Oh, you came to me? Cute. What do you need?",
  pr:a=>`${a.name}, ${a.w} × ${a.r}? A new best. Okay... I'm a little impressed. Don't let it go to your head.`,fin:a=>`${a.sets} sets${a.prs?" and "+a.prs+" new best"+ps(a.prs):""}. Not bad at all. I might even brag about you.`,
  morning:a=>`Morning${a.nm?", "+a.nm:""}. Check in, and be honest. I can tell when you're fibbing.`,today:a=>`${a.day} today. ${a.dl?"Deload, so go easy. I'll allow it.":"Don't keep me waiting."}`,
  hiRd:a=>`Readiness ${a.sc}. Ooh, someone's feeling good. Show me.`,loRd:a=>`Readiness ${a.sc}. You look tired. Lighter ${a.day} today? I won't tell anyone.`,
  sore:"Sore already? Adorable. Seven minutes of mobility, then we'll see.",short:"In a hurry? One set each. Quick and pretty, that's my style.",tired:"Low energy? Check in and I'll decide how hard to tease you today.",
  moti:a=>`${a.tot} session${ps(a.tot)}. Honestly? You're more fun to watch every week.`,bed:a=>`Bed by ${a.time}. Beauty sleep is a real thing, you know.`},
 moss:{hi:"Hey... I'm Moss. No rush. We'll get you there, one slow step at a time.",open:"Mm... oh, hey. What's up?",
  pr:a=>`${a.name}, ${a.w} × ${a.r}... a new best. Nice. Told you it'd come.`,fin:a=>`${a.sets} sets${a.prs?", "+a.prs+" new best"+ps(a.prs):""}... done. That deserves a long rest.`,
  morning:"Morning... no rush. Check in whenever you're ready.",today:a=>`${a.day} today. ${a.dl?"Deload week. My favourite kind.":"Take it steady."}`,
  hiRd:a=>`Readiness ${a.sc}. You're well rested. Enjoy it.`,loRd:a=>`Readiness ${a.sc}. Let's take it easy... lighter ${a.day} today?`,
  sore:"Sore? Slow down a bit... seven minutes of gentle mobility. Breathe.",short:"Short on time? That's fine. One set each. Still counts.",tired:"Low energy... same. Let's check in and go gentle.",
  moti:a=>`${a.tot} session${ps(a.tot)}. Slow and steady. You're doing great.`,bed:a=>`Lights out by ${a.time}... honestly, sleep is the best part.`},
 spud:{hi:"I'm Spud. A potato. I will be your trainer. Neither of us expected this.",open:"Oh. Hello. What is it.",
  pr:a=>`${a.name}: ${a.w} × ${a.r}. A new best. I would clap, but I have no hands.`,fin:a=>`${a.sets} sets${a.prs?", "+a.prs+" new best"+ps(a.prs):""}. Workout done. I'm proud of you. This is my proud face.`,
  morning:"Morning. Check in. I've been sitting in the pantry all night.",today:a=>`${a.day} today. ${a.dl?"Deload week. Light weights. Very relaxing. Like being a potato.":"Go lift. I'll be here. Obviously."}`,
  hiRd:a=>`Readiness ${a.sc}. That's a lot. Try not to overdo it. Or do. I'm a potato.`,loRd:a=>`Readiness ${a.sc}. You look like a mashed potato. Lighter ${a.day} today?`,
  sore:"Sore. Yes. That happens. Do seven minutes of mobility. I'd join but I roll everywhere.",short:"No time. One set each. Done. Efficient. Like a microwave potato.",tired:"Tired. Me too. Every day. Check in.",
  moti:a=>`${a.tot} session${ps(a.tot)}. Most people quit. You didn't. That's honestly impressive. I'm not joking. I can't joke.`,bed:a=>`Bed by ${a.time}. Rest is important. I rest constantly.`}
};
// each coach's speaking voice: pitch, pace and voice type
const VX={tank:{p:.7,r:1.1,g:"m"},ash:{p:.5,r:.85,g:"m"},buddy:{p:1.4,r:1.25,g:"m"},vix:{p:1.05,r:.95,g:"f"},moss:{p:.8,r:.75,g:"m"},spud:{p:.95,r:.8,g:"m"}};
try{if(window.speechSynthesis){speechSynthesis.getVoices();speechSynthesis.addEventListener&&speechSynthesis.addEventListener("voiceschanged",()=>speechSynthesis.getVoices())}}catch(e){}
function trVoice(u,ch){const x=VX[chKey(ch)];if(!x)return;u.pitch=x.p;u.rate=x.r;try{const vs=speechSynthesis.getVoices().filter(v=>/^en/i.test(v.lang));if(!vs.length)return;const F=/female|samantha|victoria|karen|zira|susan|tessa|moira|fiona|serena|allison|ava|kate|libby|sonia|jenny|aria/i,M=/\bmale|daniel|david|alex|fred|tom|aaron|arthur|oliver|ryan|george|mark|rishi|gordon/i;const v=x.g==="f"?vs.find(v=>F.test(v.name)):vs.find(v=>M.test(v.name)&&!/female/i.test(v.name));if(v)u.voice=v}catch(e){}}const TR=()=>{const t=meta().tr;return t&&CHARS[t.ch]?t:null},trName=()=>{const t=TR();return t?CHARS[t.ch].n:"Trainer"},userName=()=>(meta().profile||{}).name||"";
const pick=a=>a[Math.floor(Math.random()*a.length)];
function V(k,a){const t=TR();if(!t)return null;const f=VO[t.ch][k];if(!f)return null;return typeof f==="function"?f(a||{}):f}
// one line in the style of the chosen character: h hype, t tough, c calm
function L3(h,t,c){const tr=TR(),r={hype:h,tough:t,calm:c}[tr?CHARS[tr.ch].tone:"calm"],tg=tr&&TAGS[tr.ch];return tg&&Math.random()<.3?r+pick(tg):r}

/* ================= shared readings ================= */
const day0=()=>K.st.days[today()]||{},score=()=>K.ready().score,cw=()=>curWeek(),dayOf=id=>DAYS.find(d=>d.id===id);
const todays=()=>{const id=sched()[new Date().getDay()],n=weekOfDate(today());return id&&dayOf(id)&&n>=1&&n<=WEEKS.length?{id,n,d:dayOf(id),done:sessDone(n,id)}:null};
const water=()=>{const d=peekDay(today());return {v:d?d.w:0,g:goals().w||3000}};
const left=()=>{const g=goals(),t=totals(peekDay(today()));return {k:g.kcal-t.kcal,p:g.p-t.p,g,t}};
// cut, maintain or bulk: the calorie goal if one is set, otherwise the target weight, otherwise the quiz
function aim(){const c=(meta().cg||{}).goal;if(c)return c==="recomp"?"cut":c;const b=bodyWeeks().filter(x=>x.avg!=null).pop(),g=b&&goalFor(b.avg);if(g)return g.mode;return {fat:"cut",muscle:"bulk"}[(meta().profile||{}).goal]||"maint"}
const AIM={cut:"cutting",maint:"maintaining",bulk:"bulking"};

/* ================= daily wellness card ================= */
const C0=2*Math.PI*22;
const ring=(v,max,col,mid,lab,act,aria)=>{const p=Math.min(1,max?Math.max(0,v)/max:0);return `<button class="tring" data-td="${act}" aria-label="${esc(aria)}"><span class="trc"><svg viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="23" stroke="var(--p3)" stroke-width="5" fill="none"/>${p>0?`<circle cx="28" cy="28" r="23" stroke="${col}" stroke-width="5" fill="none" stroke-linecap="round" stroke-dasharray="${C0*23/22}" stroke-dashoffset="${C0*23/22*(1-p)}" transform="rotate(-90 28 28)"/>`:""}</svg><b>${mid}</b></span><small>${lab}</small></button>`};
function todayCard(){
  const t=TR(),h=new Date().getHours(),nm=userName(),sc=score(),o=day0(),g=K.goalOf(today()),s=o.st,w=water(),sl=slept(o.s),sg=cfg().sleep,bp=K.bedPlan(),chk=o.ci||o.fe;
  const noSteps=s==null&&(meta().profile||{}).steps==="0",k1=x=>x>=1000?r1(x/1000)+"k":String(x);
  const say=sc==null?"":sc>=75?" · ready to push":sc>=50?" · train as planned, don’t chase bests":" · lighter session suggested";
  const wk=new Date().getDay(),rev=(wk===0||wk===1)&&meta().reviewSeen!==weekKey();
  return `<section class="card tdc"><div class="tdh">${t?`<button class="tdav" data-tra="chat" aria-label="Open ${esc(trName())}, your trainer">${charSVG(t.ch,sc!=null&&sc<50?"think":"idle")}</button>`:""}<div style="flex:1;min-width:0"><b>${h<5?"Still up":h<12?"Good morning":h<18?"Good afternoon":"Good evening"}${nm?", "+esc(nm):""}</b><span class="mut">${t?esc(trName())+" is with you today":"Your day at a glance"}</span></div>${t?"":`<button class="btn sm" data-tra="settings">Meet your trainer</button>`}</div>
   <div class="trings">${ring(sc||0,100,sc==null?"var(--p3)":sc<50?"var(--red)":sc<75?"var(--amb)":"var(--acc)",sc==null?"–":sc,chk?"Readiness":"Check in","ready",sc==null?"Readiness: not checked in yet":`Readiness ${sc} out of 100`)}${ring(s||0,g,"var(--acc)",s==null?(noSteps?"+":"–"):k1(s),noSteps?"Track steps":`of ${k1(g)} steps`,"steps",`Steps ${s==null?"not recorded":s} of ${g}`)}${ring(w.v,w.g,"var(--blue)",`${+(w.v/1000).toFixed(w.v%1000%100?2:1)}L`,`of ${wL(w.g)}L water`,"water",`Water ${w.v} of ${w.g} millilitres`)}${ring(sl||0,sg,"#8f9dff",sl==null?"–":`${Math.floor(sl/60)}:${String(Math.round(sl%60)).padStart(2,"0")}`,`of ${r1(sg/60)}h sleep`,"sleep",`Sleep ${sl==null?"not recorded":hm(sl)} of ${hm(sg)}`)}</div>
   <div class="tdf mut">${bp.wake==null?'<button class="tlink" data-td="sleep">Set your wake-up time</button> to get a bedtime':`In bed by <b>${clockM(bp.at)}</b>${esc(say)}`}</div>${rev?`<button class="tlink" style="display:block;margin-top:6px" data-tra="review">Your week in review is ready ›</button>`:""}</section>`}
document.addEventListener("click",e=>{const a=e.target.closest("[data-td]");if(!a)return;const k=a.dataset.td;
  if(k==="water")return openWater(today());
  if(k==="ready")return openCheckin();
  ui.tab="prog";ui.pview=k;saveUI();closeSheet();render();scrollTo(0,0)});

/* ---- check-in: saved with the health readings, and part of the one readiness score ---- */
let ci={};
function openCheckin(){const o=day0(),sl=slept(o.s),typed=!o.s||o.s.o==="h",sc=score();ci={...(o.ci||{})};
  const row=(id,l,lo,hi)=>`<div class="cir"><span>${l}</span><div class="seg" role="group" aria-label="${l}, 1 ${lo} to 5 ${hi}">${[1,2,3,4,5].map(n=>`<button data-ci="${id}" data-v="${n}" aria-pressed="${ci[id]===n}">${n}</button>`).join("")}</div><div class="cil"><span>${lo}</span><span>${hi}</span></div></div>`;
  sheet(`<h3>Daily check-in</h3><p class="mut" style="margin:0 0 6px">${sc!=null?`Readiness now: <b style="color:var(--ink)">${sc}</b>. `:""}Takes 30 seconds. It feeds the same readiness score as your sleep and heart readings.</p>
   ${typed?`<label class="field"><span>Hours slept last night</span><input id="ciSl" inputmode="decimal" autocomplete="off" value="${sl!=null?r1(sl/60):""}" placeholder="e.g. 7.5"></label>`:`<p>Sleep: <b>${hm(sl)}</b> <span class="mut">from your health data</span></p>`}
   ${row("q","Sleep quality","Awful","Great")}${row("en","Energy","Flat","Buzzing")}${row("st","Stress","Calm","Very stressed")}
   <div class="cir"><span>Soreness</span><div class="seg" role="group" aria-label="Soreness">${[["none","None"],["some","A bit"],["lots","A lot"]].map(([k,l])=>`<button data-ci="sore" data-v="${k}" aria-pressed="${ci.sore===k}">${l}</button>`).join("")}</div></div>
   <button class="btn acc" style="width:100%;min-height:48px;margin-top:8px" data-cisave="1">See my readiness</button><button class="btn ghost" style="width:100%;margin-top:6px" data-td="recov">Open full recovery details</button>`)}
function saveCheckin(){const el=$("#ciSl"),t=el?el.value.trim():"";let m=null;if(t){const v=num(t);if(v==null||v<=0||v>16){toast("Enter hours slept, up to 16");el.focus();return}m=Math.round(v*60)}
  if(!["q","en","st","sore"].some(k=>ci[k]!=null)&&m==null){toast("Pick at least one");return}
  if(ci.q==null&&ci.en==null&&ci.st==null&&ci.sore==null){const o=day0();K.saveCheck({},m);delete K.st.days[today()].ci;if(o.fe==null)delete K.st.days[today()].fe;K.save()}else K.saveCheck({...ci,at:Date.now()},m);
  closeSheet();render();const sc=score(),x=todays();
  if(sc==null)return;if(!TR()){toast(`Readiness ${sc}`);return}
  if(sc<50&&x&&!x.done&&x.d.type!=="flow"&&!S(x.n,x.id).light)trSay(V("loRd",{sc,day:x.d.name}),{mood:"think",acts:[["Yes, lighter","light"],["Keep it full","no"]]});
  else if(sc>=75)trSay(V("hiRd",{sc}),{mood:"cheer"});
  else trSay(L3(`Readiness ${sc}. Solid. Normal session, good form, let's get it.`,`Readiness ${sc}. Train as planned.`,`Readiness ${sc}. A normal session today. Listen to your body.`))}

/* ================= messages ================= */
const LOGK="h12-trlog";let trQ=[],trBusy=false,trT=null,trLog=[];try{const x=JSON.parse(localStorage.getItem(LOGK)||"[]");if(Array.isArray(x))trLog=x}catch(e){}
const keep=(from,text)=>{trLog.push({t:Date.now(),from,text});trLog=trLog.slice(-40);try{localStorage.setItem(LOGK,JSON.stringify(trLog))}catch(e){}};
function trSay(text,o={}){const t=TR();if(!t||t.off||!text)return;
  if(o.once){const m=meta(),d=today();if(!m.said||m.said.d!==d)m.said={d,k:{}};if(m.said.k[o.once])return;m.said.k[o.once]=1;touch("meta")}
  keep("tr",text);trQ.push({text,mood:o.mood||"idle",acts:o.acts,ms:o.ms||5500});if(trQ.length>3)trQ.splice(0,trQ.length-3);if(!trBusy)trNext();speak(text)}
function speak(text){const t=TR();if(!t||!t.voice||!window.speechSynthesis)return;try{const u=new SpeechSynthesisUtterance(text.replace(/[^\w\s.,!?'’-]/g,""));trVoice(u,t.ch);speechSynthesis.speak(u)}catch(e){}}
function trNext(){const bb=$("#trBub");if(!bb||!trQ.length){trBusy=false;if(bb)bb.classList.remove("on");mood("idle");return}
  if($("#sheet").classList.contains("on")||PLAN.busy()){trBusy=true;clearTimeout(trT);trT=setTimeout(trNext,600);return} // wait, so a message never covers an open sheet
  trBusy=true;const m=trQ.shift();mood(m.mood);bb.classList.toggle("act",!!m.acts);
  bb.innerHTML=`<p>${esc(m.text)}</p>${m.acts?`<div class="tracts">${m.acts.map(([l,a])=>`<button class="btn sm ${a==="no"?"ghost":"acc"}" data-tra="${esc(a)}">${esc(l)}</button>`).join("")}</div>`:""}`;bb.classList.add("on");clearTimeout(trT);trT=setTimeout(hush,m.acts?m.ms+6000:m.ms)}
function hush(){const bb=$("#trBub");if(bb)bb.classList.remove("on");clearTimeout(trT);setTimeout(trNext,400)}
const mood=m=>{const w=$("#trBtn"),t=TR();if(w&&t)w.innerHTML=charSVG(t.ch,m)};

/* ---- events from the rest of the app ---- */
function event(type,d={}){if(!TR())return;try{
  if(type==="set"){
    if(d.pr)return trSay(V("pr",d),{mood:"cheer"});
    if(d.moreReps>0)return trSay(L3(`Nice job! ${d.moreReps} more rep${ps(d.moreReps)} than last time on ${d.name}!`,`+${d.moreReps} rep${ps(d.moreReps)} on ${d.name}. That's progress. Keep it coming.`,`${d.moreReps} more rep${ps(d.moreReps)} than last time on ${d.name}. Steady progress.`),{mood:"cheer",once:"rep-"+d.id});
    if(d.moreKg>0)return trSay(L3(`Up ${fmtKg(d.moreKg)} kg on ${d.name}! Stronger already 💪`,`${fmtKg(d.moreKg)} kg heavier on ${d.name}. Good. Own it.`,`${fmtKg(d.moreKg)} kg more on ${d.name} than last time. Nicely done.`),{mood:"cheer",once:"kg-"+d.id});
    return}
  if(type==="finish")return trSay(V("fin",d),{mood:"cheer",once:"fin-"+d.day});
  if(type==="flow")return trSay(L3("Session done! Your body says thank you 🧘","Mobility work done. That's what keeps you lifting long term.","Lovely session. Notice how much looser you feel."),{mood:"cheer"});
  if(type==="water")return trSay(L3("Water goal smashed! 💧","Water goal hit. Good habits win.","You've reached your water goal for today."),{mood:"cheer",once:"water"});
  if(type==="photos")return trSay(L3("Progress photos done! Future you is going to love these 📸","Photos logged. Same pose, same light next time.","Lovely. Your photos are saved. Compare them in a few weeks."),{mood:"cheer",once:"photos"});
  if(type==="weigh"){const all=bodyWeeks().filter(x=>x.avg!=null);if(all.length>1){const a=all[all.length-2],b=all[all.length-1],dl=b.avg-a.avg,g=goalFor(b.avg);if(g&&g.mode!=="maint"&&Math.abs(dl)>=.1){const ok=(g.mode==="cut")===(dl<0);return trSay(ok?L3(`Weekly average ${dl>0?"up":"down"} ${r1(Math.abs(dl))} kg. Right on track to ${fmtKg(g.tg)} kg!`,`Average moved ${r1(Math.abs(dl))} kg the right way. Stay on it.`,`Your weekly average is heading the right way. Steady.`):L3("The average went the other way this week. No stress, one week doesn't define you.","Average went the wrong way. Check your food log honestly.","One week doesn't mean much. Keep logging and we'll see the trend."),{mood:ok?"cheer":"think",once:"weigh"})}}
    return trSay(L3("Weigh-in logged! Consistency is everything.","Logged. Same time every morning.","Thanks for weighing in."),{once:"weigh"})}
}catch(e){}}

/* ---- once a day, when the app is opened ---- */
function daily(){const t=TR();if(!t||t.off||PLAN.busy())return;const h=new Date().getHours(),nm=userName(),o=day0(),x=todays(),wk=WEEKS[cw()-1];
  if(h>=4&&h<12&&!o.ci&&!o.fe)return trSay(V("morning",{nm}),{once:"ci",acts:[["Check in","ci"],["Later","no"]]});
  if(x&&!x.done&&h<20)trSay(V("today",{day:x.d.name,dl:wk.dl}),{once:"today"});
  if(window.PH&&PH.due())trSay(L3("It's progress photo day! 📸","Progress photos are due.","It's been a while since your last progress photos."),{once:"phdue",acts:[["Open Body","body"],["Later","no"]]});
  if(h>=17){const l=left();if(!l.g.unset&&l.t.kcal>0&&l.p>l.g.p*.25)trSay(L3(`${Math.round(l.p)} g of protein to go today! Want some ideas from your cookbook?`,`Protein's short by ${Math.round(l.p)} g. Fix it before bed.`,`About ${Math.round(l.p)} g of protein left today, if you'd like to top up.`),{once:"protein",mood:"think",acts:[["Meal ideas","hp"],["Later","no"]]});
    const b=K.bedPlan();if(b.wake!=null){const now=h*60+new Date().getMinutes(),m=(b.at-now+1440)%1440;if(m>0&&m<75)trSay(V("bed",{time:clockM(b.at)}),{once:"bed",mood:"sleepy"})}}
  const d=new Date().getDay();if((d===0&&h>=16||d===1)&&meta().reviewSeen!==weekKey())trSay(L3("Your week in review is ready! 📊","Weekly review's ready. Let's see how you did.","Your weekly review is ready when you are."),{once:"review",acts:[["See my week","review"],["Later","no"]]})}

/* ================= training coach ================= */
// the workout that training answers are about: today's, else the next unfinished one, else the one open in Train
function target(){const x=K.nextWorkout();if(x&&dayOf(x.id).type!=="flow")return {n:x.n,d:dayOf(x.id),when:x.d===today()?"today":parseD(x.d).toLocaleDateString(undefined,{weekday:"long"})};
  const n=ui.week||cw(),d=DAYS.find(y=>y.id===ui.day&&y.type!=="flow")||DAYS.find(y=>y.type!=="flow");return d?{n,d,when:""}:null}
function openDay(x){ui.tab="train";ui.week=x.n;ui.day=x.d.id;saveUI();render()}
// every ticked set in every program, with its date
function allSets(){const out=[],read=()=>{for(let k=1;k<=WEEKS.length;k++)DAYS.forEach(d=>{const s=W(k).s[d.id];if(!s)return;const dt=s.fin?window.HealthData.ymd(new Date(s.fin)):"";logsIn(k,d).forEach(({e,name,l})=>l.forEach(y=>{if(y.d)out.push({name,m:e.m,w:num(y.w),r:num(y.r),rir:num(y.rir),tr:rng(y.tg),d:y.at||dt,k,dl:!!WEEKS[k-1].dl})}))})};
  runs().forEach(r=>inRun(r,read));read();return out}
const weeksTrained=()=>{const c=cw(),o=[];for(let n=c;n>=1&&o.length<3;n--)if(!WEEKS[n-1].dl&&(n<c||weekDone(n)>=daysOf(n).length-1)&&weekDone(n)>0)o.push(n);return o};
function weak(){const wks=weeksTrained(),cov={},tr={};
  wks.forEach(n=>{const s=muscleSets(n);MUSCLES.forEach(m=>{if(s.plan[m]>=1){const c=cov[m]=cov[m]||[0,0];c[0]+=s.done[m];c[1]+=s.plan[m]}})});
  const by={};allSets().forEach(x=>{if(!x.dl&&x.w>0&&x.r&&x.d){const a=(by[x.name]=by[x.name]||{m:x.m,d:{}});a.d[x.d]=Math.max(a.d[x.d]||0,e1rm(x.w,x.r))}});
  for(const n in by){const ds=Object.keys(by[n].d).sort().slice(-4);if(ds.length<3)continue;const v=ds.map(d=>by[n].d[d]);(tr[by[n].m]=tr[by[n].m]||[]).push((v[v.length-1]/v[0]-1)*100)}
  return MUSCLES.map(m=>{const c=cov[m]&&cov[m][1]?cov[m][0]/cov[m][1]:null,t=tr[m]?tr[m].reduce((a,b)=>a+b,0)/tr[m].length:null;return {m,c,t,bad:(c!=null&&c<.8?1-c:0)+(t!=null&&t<1?.3+Math.min(.5,Math.max(0,-t)/10):0)}}).map(x=>PLAN.prioM().includes(x.m)&&x.bad>0?{...x,bad:x.bad+.25,pr:1}:x).filter(x=>x.c!=null||x.t!=null).sort((a,b)=>b.bad-a.bad)}
const cap=s=>s[0].toUpperCase()+s.slice(1),mname=m=>({hams:"hamstrings"}[m]||m);
const exRow=(n,x="")=>`<div class="trx"><div><b>${esc(n)}</b>${x}</div>${tierTag(n)}</div>`;
const muscles=()=>{const p=PLAN.prioM(),l=[...new Set([...p,...DAYS.flatMap(d=>d.ex.map(e=>e.m))])];return l.length?l:MUSCLES.slice(0,8)};
function lastSession(){let b=null;DAYS.forEach(d=>{for(let k=1;k<=WEEKS.length;k++){const s=W(k).s[d.id];if(s&&s.fin&&d.type!=="flow"&&(!b||s.fin>b.s.fin))b={n:k,d,s}}});return b}

const A={
 // load and rep targets for the next workout, from the same suggestions as "Use load"
 plan(){const x=target();if(!x)return {t:"There's no lifting day in your plan yet."};const wk=WEEKS[x.n-1];let up=0,seen=0;
  const rows=x.d.ex.map(ex=>{const nm=exName(x.n,x.d.id,ex),pl=setsFor(x.n,x.d.id,ex),sg=suggest(x.n,x.d.id,ex,nm,pl);if(sg){seen++;if(sg.up)up++}
    return exRow(nm,`<small>${pl.map((p,i)=>`${sg&&sg.per[i]&&sg.per[i].w>0?fmtKg(sg.per[i].w)+" kg × ":""}${p.lo}–${p.hi}`).join(", ")} · ${esc(pl[0].rirT)}</small><small>${sg?esc(sg.msg):"First time: pick a load you control."}</small>`)}).join("");
  return {t:`${x.d.name}${x.when?" "+x.when:""}, week ${x.n}. ${wk.dl?L3("Deload, so easy does it!","Deload. Light weights, no ego.","Deload week, so keep it light."):!seen?L3("First run, so we're finding your weights today!","First run. Find honest working weights.","First time through, so just find comfortable weights."):up?L3(`${up} lift${ps(up)} ready to go up. Let's GO!`,`${up} lift${ps(up)} earned more weight. Take it.`,`${up} lift${ps(up)} ready for a small step up.`):L3("Same loads, more reps. You've got this!","Same loads. Beat the reps.","Hold the loads and add a rep where you can.")}`,h:rows,a:[["Open this workout","goday"]]}},
 last(){const x=lastSession();if(!x)return {t:L3("No finished workouts yet. Let's change that!","Nothing finished yet. Go lift.","Finish a workout first and I'll look it over.")};
  const up=[],eq=[],dn=[];let hard=0,easy=0;x.d.ex.forEach(ex=>{const nm=exName(x.n,x.d.id,ex),l=(x.s.sets[ex.id]||[]).filter(y=>y.d),b=l2=>Math.max(0,...l2.map(y=>num(y.w)>0&&num(y.r)?e1rm(num(y.w),num(y.r)):0)),now=b(l);if(!l.length)return;
    l.forEach(y=>{const a=num(y.rir),t=rng(y.tg);if(a!=null&&t){if(a<t[0]-.5)hard++;else if(a>t[1]+.5)easy++}});const p=sessionsOf(x.n,x.d.id,ex,nm)[0];if(!p||!now||WEEKS[x.n-1].dl)return;const o=b(p.l);if(!o)return;const c=(now/o-1)*100;(c>1?up:c<-1?dn:eq).push([nm,c])});
  const sec=(t,l,c)=>l.length?`<div class="fsec">${t}</div>${l.map(([n,v])=>`<div class="trx"><div>${esc(n)}</div><b class="${c}">${v>0?"+":""}${r1(v)}%</b></div>`).join("")}`:"",all=up.length+eq.length+dn.length;
  const tip=hard>=2?"Several sets finished closer to failure than planned. Hold those loads next time.":easy>=2?"You had more left than planned on a few sets. Add a rep, then weight.":dn.length>up.length&&dn.length>1?"More lifts went down than up. Check sleep and food before pushing harder.":"Keep loads where you hit the target RIR, and add the smallest jump at the top of the range.";
  return {t:`${x.d.name}, ${fmtD(window.HealthData.ymd(new Date(x.s.fin)))}: ${all?`${up.length} lift${ps(up.length)} up, ${eq.length} steady, ${dn.length} down.`:WEEKS[x.n-1].dl?"a deload, so no comparing today.":"nothing earlier to compare with yet."} ${all?up.length>=dn.length?L3("Love it!","Good. Again.","Nice and steady."):L3("We'll bounce back!","Fix it next time.","One session isn't a trend."):""}`,h:sec("Up since last time",up,"delta up")+sec("Steady",eq,"mut")+sec("Down",dn,"delta down")+`<p class="mut csm">${tip} Change is in estimated 1-rep max.</p>`}},
 rest(){const r=K.ready(),a=K.advice(r),x=target(),s=x&&S(x.n,x.d.id),can=x&&!WEEKS[x.n-1].dl&&!s.light&&!s.adj&&(a.lvl==="low"||a.lvl==="mid");
  return {t:`${r.score!=null?`Readiness ${r.score}. `:""}${a.plan}`,h:(a.why.length?`<ul class="hrec">${a.why.concat(a.more).map(w=>`<li>${esc(w)}</li>`).join("")}</ul>`:r.score==null?"":`<p class="mut csm">Based on your sleep, check-in, recorded RIR and recent lifts.</p>`)+(can?`<p class="mut csm">Nothing changes unless you choose it.</p>`:""),a:[...(r.score==null?[["Check in","ci"]]:[]),...(can?[["Lighter loads, +1 RIR","ease"],["1 set per exercise","light"]]:[]),["Gentle mobility","flow:hips"]]}},
 weak(){const l=weak(),b=l.filter(x=>x.bad>0).slice(0,3);if(!l.length)return {t:L3("I need a couple of finished weeks to spot your weak points. Keep logging!","Not enough logged yet. Finish a week or two first.","Give me a week or two of logged workouts and I'll be able to tell.")};
  if(!b.length)return {t:L3("No weak links right now. Everything's moving!","Nothing lagging. Don't get comfortable.","Nothing is lagging at the moment. Carry on.")};
  return {t:`${cap(mname(b[0].m))} ${b[0].m.endsWith("s")?"are":"is"} the one to watch.`,h:b.map(x=>`<div class="trx"><div><b>${cap(mname(x.m))}</b><small>${[x.pr?"one of your priorities":"",x.c!=null&&x.c<.8?`${Math.round(x.c*100)}% of planned sets done lately`:"",x.t!=null&&x.t<1?(x.t<-1?`strength down ${r1(-x.t)}% over recent sessions`:"strength flat over recent sessions"):""].filter(Boolean).join(", ")}</small><small>${x.c!=null&&x.c<.8?"Finishing the planned sets comes first.":"Hold form, hit the target RIR, and consider a higher-tier exercise."}</small></div><button class="btn sm" data-tra="ex:${x.m}">Exercises</button></div>`).join("")}},
 ex(m){if(!m)return {t:"Which muscle?",h:chips(muscles().map(x=>[cap(mname(x)),"ex:"+x]))};const l=PLAN.best(m).slice(0,7),cur=new Set(DAYS.flatMap(d=>d.ex.map(e=>exName(Math.max(1,cw()),d.id,e)))),slot=target()&&target().d.ex.find(e=>e.m===m);
  return {t:`Best picks for ${mname(m)}, top tier first.`,h:l.map(n=>exRow(n,`<small>${esc([catOf(n).eq,cur.has(n)?"in your plan":""].filter(Boolean).join(" · "))}</small><small>${esc(catOf(n).why||PLAN.cue(n))}</small>`)).join("")+`<p class="mut csm">S, A and B are Jeff Nippard’s published tiers. ~ est. is this app’s estimate. Unranked means neither.</p>`,a:[...(slot?[["Swap one into "+target().d.name,"swap:"+slot.id]]:[]),["Another muscle","ex:"]]}},
 tech(id){const x=target();if(!x)return {t:"There's no lifting day in your plan yet."};if(!id)return {t:`Which lift? These are from ${x.d.name}.`,h:chips(x.d.ex.map(e=>[exName(x.n,x.d.id,e),"tech:"+e.id]))};const ex=x.d.ex.find(e=>e.id===id);if(!ex)return A.tech();const nm=exName(x.n,x.d.id,ex),c=PLAN.cue(nm)||nm===ex.name&&ex.cue;
  return {t:nm+".",h:`${c?`<p>${esc(c)}</p>`:""}${CAT[nm]?`<p class="mut">${esc(CAT[nm].why)}</p>`:""}<ul class="hrec"><li>Lower for 2 to 3 seconds, lift smoothly, and use a full range that feels comfortable.</li><li>Stop the set when form changes, even if reps are left.</li><li>${WEEKS[x.n-1].dl?"Deload week: 4–5 reps in reserve.":`Aim for ${esc(plannedSets(x.n,ex)[0].rirT)} on the first set.`}</li></ul><p class="mut csm">Sharp or lasting pain means stop, and get it checked.</p>`,a:[["Alternatives","swap:"+ex.id],["Another lift","tech:"]]}},
 // what the trainer knows about the plan: split, goal, days, priorities and training time
 about(){const m=meta(),P=m.profile||{},pl=m.plan,w=sched(),sp=pl&&pl.split&&PLAN.split(pl),ds=[1,2,3,4,5,6,0].filter(i=>w[i]).map(i=>H12.DOWN[i]).join(", "),pr=PLAN.prioM().map(mname),row=(l,v)=>v?`<div class="trx"><div class="mut">${l}</div><b style="text-align:right">${esc(v)}</b></div>`:"";
  return {t:L3("Here's the game plan!","This is the plan. Stick to it.","Here's what you're working with."),h:row("Split",sp?sp.n+(pl.rot&&!pl.rot.alt?", rotating":""):pl?"Personal plan":"Original 12-week program")+row("Goal",{muscle:"Build muscle",fat:"Lose fat",strength:"Get stronger",fit:"Feel fitter",mobility:"Move better"}[P.goal])+row("Training days",ds)+row("Training time",P.when==="flex"?"Varies":P.when==="set"?PLAN.clockT(P.time):"")+row("Priorities",pr.length?cap(pr.join(", ")):"Balanced")+row("Week",`${cw()} of ${WEEKS.length}: ${WEEKS[cw()-1].title}`)+`<p class="mut csm">You can move days, swap exercises and change sets or reps at any time.</p>`,a:[["Next workout","plan"],["Weak points","weak"]]}},
 // clock times only when the person trains at a set time
 around(){const P=meta().profile||{},set=P.when==="set"&&P.time,at=m=>{const [h,i]=P.time.split(":").map(Number);return clockM((h*60+i+m+1440)%1440)},w=meta().np&&K.latest?Object.keys(D("body").e).sort().pop():null,kg=w?D("body").e[w]:null,pg=kg?`${Math.round(kg*.3/5)*5} to ${Math.round(kg*.4/5)*5} g`:"25 to 40 g",today_=todays();
  return {t:set?`You usually train around ${clockM(P.time.split(":").reduce((a,b)=>a*60+ +b,0))}, so here's how I'd time it.`:"Your training time varies, so go by your workout, not the clock.",h:`<ul class="hrec"><li><b>Before:</b> a normal meal with carbs and protein 2 to 3 hours before${set?`, about ${at(-180)} to ${at(-120)}`:""}. Short on time? Something small and easy to digest 30 to 60 minutes before.</li><li><b>After:</b> a meal with about ${pg} of protein within a couple of hours${set?`, by about ${at(180)}`:" of finishing"}.</li><li><b>Early session?</b> It’s fine to train before eating if you feel good. Just eat soon after.</li></ul><p class="mut csm">Your day’s total protein and calories matter more than exact timing.${today_&&today_.done?" Today’s workout is done.":""}</p>`,a:[["Meal ideas","eat"],["Snacks","snack"]]}},
 sore(){const x=target();return {t:V("sore")||"",a:[["Hips & back · "+PLAN.mins("hips")+" min","flow:hips"],...(x&&!S(x.n,x.d.id).light?[["Lighter session","light"]]:[])]}},
 short(){const x=target();return {t:V("short")||"",a:x&&!S(x.n,x.d.id).light?[["Switch to lighter","light"]]:[]}},
 tired(){return {t:V("tired")||"",a:[["Check in","ci"],["Should I rest?","rest"]]}},
 moti(){return {t:V("moti",{tot:totalDone()+runs().reduce((a,r)=>a+inRun(r,totalDone),0)})||""}},
 /* ---- food: recipes come from the cookbook only ---- */
 eat(){return food("main")},hp(){return food("main",{hp:true})},dessert(){return food("dessert")},snack(){return food("snack")},
 have(){const h=CB.have();return {t:"What have you got? I'll look through your cookbook.",h:`<label class="field"><span>Ingredients, commas between</span><input id="trHave" autocomplete="off" value="${esc(h.join(", "))}" placeholder="chicken, rice, eggs"></label><button class="btn acc" style="width:100%;min-height:46px" data-tra="havego">Find recipes</button>`}}
};
let shownIds=new Set(),lastFood=null;
function food(type,o={}){if(!window.CB||!CB.suggest)return {t:"The cookbook hasn't loaded yet. Try again in a moment."};
  const more=o.more;if(!more)shownIds=new Set();lastFood=[type,{...o,more:true}];const g=aim(),r=CB.suggest({type,hp:o.hp,have:o.have,goal:g,skip:shownIds,n:3}),L=r.left;r.list.forEach(x=>shownIds.add(x.id));
  if(r.loading)return {t:"Your cookbook is still loading. Try again in a moment.",a:[["Try again",type==="main"?o.hp?"hp":"eat":type]]};
  const what={main:o.hp?"high-protein meal":"meal",dessert:"dessert",snack:"snack"}[type],lf=`${n0(Math.max(0,L.k))} kcal and ${Math.round(Math.max(0,L.p))} g protein`;
  if(!r.list.length)return {t:more?"That's everything that fits.":`Nothing in your cookbook fits${o.have?" those ingredients":r.cu?" "+r.cu+" cuisine":""} and what's left today.`,a:[["Browse the cookbook","cook"],...(o.have?[["Change ingredients","have"]]:[])]};
  const t=r.used?L3(`You've used today's calories, so only go for it if you're hungry! Lightest ${what}s first.`,`Calories are spent. If you must, these are the lightest.`,`You've reached today's calories. If you're still hungry, these are the lightest options.`):L3(`${lf} left today! These fit:`,`${lf} left. Pick one.`,`You have ${lf} left. These would fit nicely.`);
  return {t,h:r.list.map(x=>{const pc=L.p>0?Math.min(100,Math.round(x.m.p/L.p*100)):0;return `<div class="trf"><b>${esc(x.name)}</b><small>${esc(x.by)}${x.mins?" · "+x.mins+" min":""} · ${esc(x.portion)}</small><div class="trm"><span><b>${n0(x.m.k)}</b> kcal · P ${Math.round(x.m.p)} · C ${Math.round(x.m.c)} · F ${Math.round(x.m.f)}</span><span class="cmatch ${x.n>=85?"hi":x.n>=65?"mid":""}">${x.n}% match</span></div><small>${x.got.length?`Uses your ${esc(x.got.join(", "))}. `:""}${L.p>0&&!r.used?`Covers ${pc}% of the protein left. `:""}${esc(x.src)}.</small><div class="cacts"><button class="btn sm acc" data-trf="log" data-id="${esc(x.id)}" data-s="${x.s}">Log this</button><button class="btn sm" data-trf="show" data-id="${esc(x.id)}" data-s="${x.s}">Open recipe</button></div></div>`}).join("")+`<p class="mut csm">From your cookbook, ordered for ${AIM[g]}${r.cu?` and limited to ${esc(r.cu)}`:""}. Servings are sized to what’s left. Logging asks you to confirm first.</p>`,a:[["Show others","more"],...(type==="main"&&!o.hp?[["More protein","hp"]]:[]),["Plan my day","planner"]]}}

/* ================= chat ================= */
const chips=l=>`<div class="chips">${l.map(([n,a])=>`<button class="chip" data-tra="${esc(a)}">${esc(n)}</button>`).join("")}</div>`;
const MENU={train:[["Next workout","plan"],["My plan","about"],["How was my last one?","last"],["Should I rest?","rest"],["Weak points","weak"],["Best exercises","ex:"],["Technique","tech:"],["Short on time","short"],["I'm sore","sore"]],food:[["What should I eat?","eat"],["High protein","hp"],["Use what I have","have"],["Before & after training","around"],["Snacks","snack"],["Desserts","dessert"],["Plan my day","planner"]],me:[["Check in","ci"],["Low energy","tired"],["Motivate me","moti"],["My week","review"],["Trainer settings","settings"]]};
let cat="train",ans=null;
function openChat(){const t=TR();if(!t)return openPicker();const sc=score(),msgs=trLog.slice(-(ans?2:4));
  sheet(`<div class="chath"><div class="chav">${charSVG(t.ch,"idle")}</div><div><h3>${esc(trName())}</h3><span class="mut">Training and food coach${sc!=null?` · readiness ${sc}`:""}</span></div></div>
   <div class="msgs">${msgs.length?msgs.map(m=>`<div class="msg ${m.from==="me"?"me":""}">${esc(m.text)}</div>`).join(""):`<div class="msg">${esc(V("open"))}</div>`}</div>
   ${ans&&ans.h?`<div class="trans">${ans.h}</div>`:""}${ans&&ans.a&&ans.a.length?`<div class="tracts">${ans.a.map(([l,a],i)=>`<button class="btn sm ${i?"":"acc"}" data-tra="${esc(a)}">${esc(l)}</button>`).join("")}</div>`:""}
   <div class="seg" role="group" aria-label="Topics" style="margin-top:14px">${[["train","Training"],["food","Food"],["me","Me"]].map(([k,n])=>`<button data-trc="${k}" aria-pressed="${k===cat}">${n}</button>`).join("")}</div>${chips(MENU[cat])}`)}
function ask(k,arg,label){let r;try{r=A[k](arg)}catch(e){r={t:"I couldn't work that out just now. Try another question."}}if(label)keep("me",label);if(r.t)keep("tr",r.t);ans=r;openChat();speak(r.t)}

function openPicker(){const t=meta().tr||{},sty=(meta().profile||{}).style,cur=CHARS[t.ch]?t.ch:{tough:"tank",calm:"moss"}[sty]||"buddy";sel=cur;
  sheet(`<h3>${CHARS[t.ch]?"Your trainer":"Meet your trainer"}</h3><p class="mut" style="margin:0 0 8px">Same advice, different personality.</p><div class="chgrid">${Object.entries(CHARS).map(([k,c])=>`<button class="chpick" data-trpick="${k}" aria-pressed="${k===cur}">${charSVG(k,k===cur?"cheer":"idle")}<b>${c.n}</b><span>${c.d}</span></button>`).join("")}</div>
   <label class="field"><span>Your first name, optional</span><input id="trNm" maxlength="24" autocomplete="given-name" value="${esc(userName())}"></label><label class="trchk"><input type="checkbox" id="trVo" ${t.voice?"checked":""}> Read messages aloud</label><label class="trchk"><input type="checkbox" id="trOn" ${t.off?"":"checked"}> Show the floating button and messages</label>
   <button class="btn acc" style="width:100%;min-height:48px;margin-top:8px" data-trsave="1">${CHARS[t.ch]?"Save":"Start training with them"}</button>${CHARS[t.ch]?`<button class="btn ghost" style="width:100%;margin-top:6px" data-tra="remove">Turn the trainer off completely</button>`:""}`)}
let sel="buddy";

/* ================= weekly review ================= */
// Monday of the week being reviewed: this week, or last week when it's Monday
const weekKey=()=>mondayOf(new Date(Date.now()-(new Date().getDay()===1?864e5:0)));
const avg=l=>l.length?l.reduce((a,b)=>a+b,0)/l.length:null;
function weekData(mon){const ds=[...Array(7)].map((_,i)=>addDays(mon,i)),end=ds[6],inW=d=>d>=mon&&d<=end,past=ds.filter(d=>d<=today()),H=window.HealthData;let done=0;
  const cnt=()=>{for(let k=1;k<=WEEKS.length;k++)DAYS.forEach(d=>{const s=W(k).s[d.id];if(s&&s.fin&&inW(H.ymd(new Date(s.fin))))done++})};cnt();runs().forEach(r=>inRun(r,cnt));
  const all=allSets(),sets=all.filter(x=>x.d&&inW(x.d)),was={},now={};all.forEach(x=>{if(!(x.w>0&&x.r&&x.d))return;const e=e1rm(x.w,x.r);if(x.d<mon)was[x.name]=Math.max(was[x.name]||0,e);else if(inW(x.d))now[x.name]=Math.max(now[x.name]||0,e)});
  const prs=Object.keys(now).filter(n=>was[n]&&now[n]>was[n]+.01).sort((a,b)=>now[b]/was[b]-now[a]/was[a]),D_=K.st.days,f=past.map(d=>[d,peekDay(d)]).filter(x=>x[1]),ate=f.map(x=>totals(x[1])).filter(x=>x.kcal>0),g=goals(),B=D("body").e,kg=(a,b)=>avg([...Array(7)].map((_,i)=>B[addDays(a,i)]).filter(v=>v!=null));
  const w1=kg(mon),w0=kg(addDays(mon,-7)),sl=past.map(d=>D_[d]&&slept(D_[d].s)).filter(v=>v!=null),stp=past.filter(d=>D_[d]&&D_[d].st!=null);
  return {mon,end,done,plan:sched(weekOfDate(mon)||1).filter(Boolean).length,sets:sets.length,prs,sl:avg(sl),st:avg(stp.map(d=>D_[d].st)),sgo:avg(stp.map(d=>K.goalOf(d))),p:avg(ate.map(x=>x.p)),k:avg(ate.map(x=>x.kcal)),logged:ate.length,wat:f.filter(([,x])=>x.w>=(x.wg||g.w||3000)).length,dW:w1!=null&&w0!=null?w1-w0:null,days:past.length,g}}
function review(mon){const cur=weekKey(),m=mon||cur,x=weekData(m),t=TR(),full=m<mondayOf(new Date())||new Date().getDay()===0;meta().reviewSeen=cur;touch("meta");
  const fo=[];if(full&&x.done<x.plan)fo.push(`Finish all ${x.plan} sessions. Put them in your calendar now.`);if(x.sl!=null&&x.sl<cfg().sleep-30)fo.push(`Get to bed 30 minutes earlier. You averaged ${hm(x.sl)} against a ${hm(cfg().sleep)} target.`);if(x.p!=null&&!x.g.unset&&x.p<x.g.p*.85)fo.push(`Protein: aim for ${x.g.p} g a day. You averaged ${Math.round(x.p)} g on the days you logged.`);if(x.st!=null&&x.st<x.sgo*.85)fo.push(`Steps: a 15-minute walk after lunch closes most of the gap to ${n0(x.sgo)}.`);if(x.logged<Math.min(4,x.days)&&!x.g.unset)fo.push("Log food on more days, so your averages mean something.");if(!fo.length)fo.push(x.done||x.sets?"Everything’s on track. Same again, and add a rep or a little weight where you can.":"Start with one workout. The rest gets easier from there.");
  const T=(v,l,c="")=>`<div class="tile"><b class="${c}">${v}</b><span>${l}</span></div>`;
  sheet(`<div class="chath">${t?`<div class="chav">${charSVG(t.ch,x.done>=x.plan?"cheer":"idle")}</div>`:""}<div><h3>${m===cur?"Your week":"Earlier week"}</h3><span class="mut">${fmtD(m)} to ${fmtD(x.end)}</span></div></div>
   <div class="seg" role="group" style="margin:8px 0"><button data-trw="${addDays(m,-7)}">‹ Week before</button><button data-trw="${addDays(m,7)}" ${addDays(m,7)>mondayOf(new Date())?"disabled":""}>Week after ›</button></div>
   <div class="tiles trt">${T(`${x.done}<small>/${x.plan}</small>`,"Workouts")}${T(x.sets,"Sets logged")}${T(x.prs.length,"New bests")}${T(x.sl!=null?K.hs(x.sl):"–","Average sleep")}${T(x.st!=null?n0(x.st):"–","Average steps")}${T(x.p!=null?Math.round(x.p)+"<small> g</small>":"–","Average protein")}${T(`${x.wat}<small>/${x.days}</small>`,"Water goal days")}${T(x.dW==null?"–":`${x.dW>=0?"+":"−"}${r1(Math.abs(x.dW))}<small> kg</small>`,"Average weight change")}</div>
   <div class="note"><b>Focus for ${full?"next week":"the rest of this week"}</b><br>${esc(fo[0])}</div>${x.prs.length?`<p style="font-size:14px"><b>New bests:</b> ${esc(x.prs.slice(0,5).join(", "))}${x.prs.length>5?` and ${x.prs.length-5} more`:""}</p>`:""}
   ${t&&full?`<p>${esc(x.done>=x.plan?L3("Perfect week! You're becoming unstoppable.","Full week. That's the standard now.","A complete week. Be proud of that."):L3("Good effort. Next week we go one better.","Fix the focus point and move on.","Every week counts, even the imperfect ones. Onwards."))}</p>`:""}<p class="mut csm">Averages use only the days you recorded.</p><button class="btn acc" style="width:100%;min-height:48px" data-act="close">Done</button>`)}
const reviewCard=()=>`<button class="card trrev" data-tra="review"><span><b>Your week in review</b><small class="mut">Workouts, bests, sleep, steps, protein, water and weight</small></span><span class="mut">›</span></button>`;
const card=()=>{const t=meta().tr,on=t&&CHARS[t.ch];return `<div class="card trset"><div class="tdav">${charSVG(on?t.ch:"moss",on?"idle":"sleepy")}</div><div style="flex:1;min-width:0"><b>${on?CHARS[t.ch].n:"No trainer yet"}</b><div class="mut" style="font-size:13px">${on?CHARS[t.ch].d+(t.off?" · button hidden":""):"Pick a character to coach your training and food"}</div></div>${on?`<button class="btn sm" data-tra="chat">Ask</button>`:""}<button class="btn sm ${on?"":"acc"}" data-tra="settings">${on?"Settings":"Meet them"}</button></div>`};

/* ================= events ================= */
document.addEventListener("click",e=>{
  const pk=e.target.closest("[data-trpick]");if(pk){sel=pk.dataset.trpick;document.querySelectorAll("[data-trpick]").forEach(b=>{const on=b===pk;b.setAttribute("aria-pressed",on);b.querySelector("svg").outerHTML=charSVG(b.dataset.trpick,on?"cheer":"idle")});return}
  if(e.target.closest("[data-trsave]")){const m=meta(),first=!m.tr||!CHARS[m.tr.ch],nm=$("#trNm").value.trim().slice(0,24);m.tr={ch:sel,voice:$("#trVo").checked,off:!$("#trOn").checked};if(nm||m.profile)m.profile={...(m.profile||{}),name:nm};touch("meta");ans=null;closeSheet();init();render();trSay(V("hi",{nm}),{mood:"cheer"});if(first)setTimeout(daily,7000);return}
  const c=e.target.closest("[data-ci]");if(c){const k=c.dataset.ci,v=k==="sore"?c.dataset.v:+c.dataset.v,off=ci[k]===v;if(off)delete ci[k];else ci[k]=v;c.parentNode.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b===c&&!off));return}
  if(e.target.closest("[data-cisave]"))return saveCheckin();
  const wk=e.target.closest("[data-trw]");if(wk)return review(wk.dataset.trw);
  const tc=e.target.closest("[data-trc]");if(tc){cat=tc.dataset.trc;ans=null;return openChat()}
  const f=e.target.closest("[data-trf]");if(f){const s=+f.dataset.s;return f.dataset.trf==="log"?CB.log(f.dataset.id,s):CB.show(f.dataset.id,s)}
  if(e.target.closest("#trBtn")){hush();trQ=[];ans=null;return openChat()}
  const a=e.target.closest("[data-tra]");if(!a)return;const raw=a.dataset.tra,i=raw.indexOf(":"),k=i<0?raw:raw.slice(0,i),v=i<0?"":raw.slice(i+1),lab=a.textContent.trim(),inB=!!a.closest("#trBub");if(inB)hush();
  if(k==="no")return;
  if(k==="chat"){ans=null;return openChat()}
  if(k==="ci")return openCheckin();
  if(k==="review")return review();
  if(k==="settings")return openPicker();
  if(k==="remove"){delete meta().tr;touch("meta");closeSheet();trQ=[];place();render();toast("Trainer off. You can pick one again in Program");return}
  if(k==="body"||k==="cook"||k==="planner"){ui.tab=k==="body"?"body":"food";if(k!=="body"){ui.fdate="";ui.fview=k==="cook"?"cook":"plan"}saveUI();closeSheet();render();scrollTo(0,0);return}
  if(k==="goday"){const x=target();if(x)openDay(x);closeSheet();scrollTo(0,0);return}
  if(k==="swap"){const x=target();if(!x||!x.d.ex.some(z=>z.id===v))return;openDay(x);openSwap(v);return}
  if(k==="flow"){closeSheet();return PLAN.openFlow(v)}
  if(k==="light"||k==="ease"){const t=inB&&todays(),x=t?{n:t.n,d:t.d}:target();if(!x)return;const s=S(x.n,x.d.id);if(k==="light")s.light=true;else s.adj={load:.95,rir:1};touch("w"+x.n);openDay(x);closeSheet();scrollTo(0,0);toast(k==="light"?`${x.d.name}: 1 set per exercise`:`${x.d.name}: about 5% lighter, +1 RIR`);return}
  if(k==="havego"){const l=$("#trHave").value.toLowerCase().split(",").map(z=>z.trim()).filter(Boolean);if(!l.length){toast("Type at least one ingredient");return}CB.have(l);ans=food("main",{have:l});keep("me","I have "+l.join(", "));keep("tr",ans.t);return openChat()}
  if(k==="more"){if(!lastFood)return;ans=food(...lastFood);keep("tr",ans.t);return openChat()}
  if(A[k])return ask(k,v,lab)});
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.id==="trHave"){e.preventDefault();document.querySelector('[data-tra="havego"]').click()}});

/* ================= floating button: never sits on top of something you can tap ================= */
let scT=null,lastPos="";
function init(){if(!$("#trb")){const d=document.createElement("div");d.id="trb";d.innerHTML='<button id="trBtn" aria-label="Open your trainer"></button>';const b=document.createElement("div");b.id="trBub";b.setAttribute("role","status");document.body.append(d,b);b.addEventListener("click",e=>{if(!e.target.closest("button"))hush()})}mood("idle");place()}
const TAP="button,input,select,textarea,a,label,summary,[data-tip],video";
function clear(x,y,s){for(const dx of [3,s/2,s-3])for(const dy of [3,s/2,s-3]){const l=document.elementsFromPoint(x+dx,y+dy);for(const el of l){if(el.closest("#trb,#trBub"))continue;if(el.closest(TAP))return false}}return true}
function place(){const el=$("#trb");if(!el)return;const t=TR(),sh=$("#sheet").classList.contains("on")||PLAN.busy(),hide=!t||t.off||sh||busy()||document.visibilityState!=="visible";el.classList.toggle("on",!hide);if(sh&&$("#trBub").classList.contains("on"))hush();if(hide)return;
  const s=52,W0=document.documentElement.clientWidth,nav=document.querySelector("nav.tabs").getBoundingClientRect().top,tm=timerOn()?$("#timer").getBoundingClientRect().height:0,y=nav-tm-s-8,side=Math.max(8,(W0-560)/2+8);
  // right, then left, then a little higher on each side; if everything there can be tapped, it tucks into the page margin
  let p=null;for(const up of [0,34,68]){for(const x of [W0-s-side,side])if(clear(x,y-up,s)){p=[x,y-up,""];break}if(p)break}
  if(!p)p=[W0-12,y,"tuck"];const k=p.join();if(k!==lastPos){lastPos=k;el.style.transform=`translate(${p[0]}px,${p[1]}px)`;el.classList.toggle("tuck",p[2]==="tuck")}}
addEventListener("scroll",()=>{const el=$("#trb");if(!el)return;el.classList.add("mv");clearTimeout(scT);scT=setTimeout(()=>{el.classList.remove("mv");place()},140)},{passive:true});
addEventListener("resize",()=>{lastPos="";place()});setInterval(place,400);

const css=document.createElement("style");css.textContent=`.tdc{margin-bottom:12px;padding:12px}.tdh{display:flex;gap:10px;align-items:center}.tdh b{display:block;font-size:16px;line-height:1.25;overflow-wrap:anywhere}.tdh span{font-size:12.5px}.tdav{width:44px;height:44px;flex:none;background:none;border:0;padding:0}.trings{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-top:10px}.tring{background:var(--p2);border:0;border-radius:12px;padding:8px 2px 7px;display:flex;flex-direction:column;align-items:center}.trc{position:relative;display:block;width:54px;height:54px}.trc svg{width:100%;height:100%;display:block}.trc b{position:absolute;inset:0;display:grid;place-content:center;font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}.tring small{font-size:clamp(10px,2.85vw,11.5px);color:var(--mut);margin-top:5px;line-height:1.15;text-align:center}.tdf{font-size:12.5px;margin-top:9px}.tdf b{color:var(--ink)}.tlink{background:none;border:0;padding:4px 0;color:var(--acc2);font-weight:600;font-size:13px}
:root:not([data-theme=light]) .tlink{color:var(--acc)}.cir{margin:10px 0}.cir>span{font-size:13px;font-weight:600}.cir .seg{margin:4px 0 2px}.cir .seg button{min-height:42px}.cil{display:flex;justify-content:space-between;font-size:11.5px;color:var(--mut)}
#trb{position:fixed;left:0;top:0;width:52px;height:52px;z-index:22;opacity:0;visibility:hidden;transition:opacity .2s,transform .22s}#trb.on{opacity:1;visibility:visible}#trb.mv{opacity:.25;pointer-events:none}#trb.tuck{opacity:.9}#trBtn{width:52px;height:52px;border-radius:50%;border:2px solid var(--line);background:var(--p1);padding:5px;box-shadow:0 6px 18px rgba(0,0,0,.35)}
#trBub{position:fixed;left:50%;top:calc(78px + env(safe-area-inset-top,0px));transform:translate(-50%,-8px);z-index:49;width:max-content;max-width:min(340px,88vw);background:var(--p1);border:1px solid var(--acc);border-radius:16px;padding:10px 14px;font-size:14px;box-shadow:0 8px 24px rgba(0,0,0,.4);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .2s,transform .2s}#trBub.on{opacity:1;visibility:visible;transform:translate(-50%,0)}#trBub.on.act{pointer-events:auto}#trBub p{margin:0}.tracts{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.trsvg{width:100%;height:100%;overflow:visible;display:block}.trsvg.idle{animation:trbob 3.2s ease-in-out infinite}.trsvg.cheer{animation:trjump .7s ease-in-out 3}.trsvg.think{animation:trtilt 2.4s ease-in-out infinite}.trsvg .tr-eyes{animation:trblink 4.5s infinite}@keyframes trbob{50%{transform:translateY(-3px)}}@keyframes trjump{40%{transform:translateY(-8px) scale(1.05)}}@keyframes trtilt{50%{transform:rotate(-5deg)}}@keyframes trblink{0%,94%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}
.chath{display:flex;gap:10px;align-items:center;margin-right:70px}.chath h3{margin:0}.chath span{font-size:12.5px;display:block}.chav{width:52px;height:52px;flex:none}.msgs{display:flex;flex-direction:column;gap:6px;margin:12px 0 8px}.msg{align-self:flex-start;max-width:88%;padding:9px 12px;border-radius:14px 14px 14px 4px;background:var(--p2);font-size:14px;line-height:1.4;overflow-wrap:anywhere}.msg.me{align-self:flex-end;background:var(--done);border-radius:14px 14px 4px 14px}
.chgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:8px 0}.chpick{background:var(--p2);border:1px solid var(--line);border-radius:14px;padding:8px 4px;display:flex;flex-direction:column;align-items:center;gap:2px}.chpick svg{width:60px;height:58px}.chpick b{font-size:14px}.chpick span{font-size:11px;color:var(--mut);text-align:center;line-height:1.2}.chpick[aria-pressed=true]{border-color:var(--acc);box-shadow:inset 0 0 0 1px var(--acc)}.trchk{display:flex;gap:10px;align-items:center;min-height:44px;font-size:14.5px}.trchk input{width:20px;height:20px;accent-color:var(--acc);flex:none}
.trx{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px solid var(--line);font-size:14px}.trx>div{min-width:0}.trx small,.trf small{display:block;font-size:12.5px;color:var(--mut);line-height:1.35;margin-top:2px}.trf{border:1px solid var(--line);background:var(--p2);border-radius:12px;padding:10px 12px;margin:8px 0}.trf>b{font-size:15px;line-height:1.25;display:block}.trm{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13px;margin:6px 0 2px}.trf .cacts{margin-top:8px}
.trset{display:flex;gap:10px;align-items:center;margin-bottom:12px}.trset .btn{flex:none}.trrev{display:flex;width:100%;text-align:left;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px}.trrev b,.trrev small{display:block}.trrev small{font-size:12.5px;margin-top:2px}.trt{grid-template-columns:repeat(auto-fit,minmax(130px,1fr));margin:10px 0}.trt small{font-size:16px;color:var(--mut)}.trt .tile{padding:10px 12px;background:var(--p2)}.trt .tile b{font-size:26px}.seg button[disabled]{opacity:.35}`;document.head.append(css);

window.TRN={today:todayCard,card,reviewCard,event,first:()=>{if(!TR())setTimeout(()=>{if(!$("#sheet").classList.contains("on"))openPicker()},900)},_:{weekData,weak,ask,allSets,get ans(){return ans}}};
if(TR()){init();setTimeout(daily,2500)}
if(["train","prog","plan"].includes(ui.tab)&&!busy())render();
})();
