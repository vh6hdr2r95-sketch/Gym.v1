/* Hypertrophy 12: progress photos on the Body tab, adapted from Mat's Hypertrophy 8 app.
   Photos live only in this phone's IndexedDB ("h12-photos"). Nothing here sends them anywhere, and they are left out of backups.
   Body weight shown beside a photo is the normal Body weigh-in for that day, so there is only one weight log. */
(function(){
"use strict";
const {ui,$,esc,num,today,parseD,r1,addDays,fmtD,fmtKg}=window.H12,POSES=[["front","Front"],["side","Side"],["back","Back"]],PN=Object.fromEntries(POSES);
/* ---- storage: "p" one record per photo {id,d,pose,t,b}, "s" one per day {d,note} ---- */
let dbP=null;
const open=()=>dbP||(dbP=new Promise((ok,no)=>{if(!window.indexedDB)return no(new Error("no storage"));const r=indexedDB.open("h12-photos",1);r.onupgradeneeded=()=>{r.result.createObjectStore("p",{keyPath:"id"});r.result.createObjectStore("s",{keyPath:"d"})};r.onsuccess=()=>{r.result.onclose=()=>{dbP=null};r.result.onversionchange=()=>{r.result.close();dbP=null};ok(r.result)};r.onerror=()=>no(r.error)}).catch(e=>{dbP=null;throw e}));
const run=async(st,mode,f)=>{const db=await open();return new Promise((ok,no)=>{const t=db.transaction(st,mode),q=f(t.objectStore(st));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error||new Error("storage"))})};
let list=null,notes={},urls={},fail=false,pose="front",shown=4,cmp={pose:"front",a:"",b:"",mode:"side",x:50},pend=null,loading=false;
async function load(){if(loading)return;loading=true;try{list=await run("p","readonly",s=>s.getAll());notes={};(await run("s","readonly",s=>s.getAll())).forEach(x=>notes[x.d]=x.note);fail=false;mark()}catch(e){list=[];fail=true}loading=false;redraw()}
const redraw=()=>{if(ui.tab==="body"){const y=scrollY;render();scrollTo(0,y)}};
const url=p=>urls[p.id]||(urls[p.id]=URL.createObjectURL(p.b)),drop=id=>{if(urls[id]){URL.revokeObjectURL(urls[id]);delete urls[id]}};
const days=()=>[...new Set((list||[]).map(p=>p.d))].sort().reverse(),of=(d,k)=>(list||[]).filter(p=>p.d===d&&p.pose===k).sort((a,b)=>b.t-a.t)[0];
const kg=d=>{const v=D("body").e[d];return v!=null?fmtKg(v)+" kg":""},gap=(a,b)=>Math.round((parseD(b)-parseD(a))/864e5);
// the newest photo day is kept with the settings, so a reminder doesn't need to open the photos
function mark(){const l=days()[0]||"",m=D("meta");m.ph=m.ph||{every:0};if(m.ph.last!==l){m.ph.last=l;touch("meta")}}
const due=()=>{const p=D("meta").ph;return !!(p&&p.every&&p.last&&gap(p.last,today())>=p.every)};
// a fresh, smaller copy. Redrawing it also removes the location and camera details phones store inside photos
function shrink(f,max=1440){return new Promise((ok,no)=>{const i=new Image(),u=URL.createObjectURL(f);i.onload=()=>{const k=Math.min(1,max/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement("canvas");c.width=Math.round(i.naturalWidth*k);c.height=Math.round(i.naturalHeight*k);c.getContext("2d").drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(b=>b?ok(b):no(new Error("encode")),"image/jpeg",.85)};i.onerror=()=>{URL.revokeObjectURL(u);no(new Error("decode"))};i.src=u})}

/* ---- Body tab card ---- */
const seg=(act,cur,l)=>`<div class="seg" role="group">${l.map(([k,n])=>`<button data-ph="${act}" data-v="${k}" aria-pressed="${k===cur}">${n}</button>`).join("")}</div>`;
const thumb=(p,d)=>`<button data-ph="view" data-id="${p.id}" aria-label="${PN[p.pose]} photo, ${fmtD(d)}"><img src="${url(p)}" alt="" loading="lazy"><i>${PN[p.pose]}</i></button>`;
function card(){
  if(list===null){load();return `<h3 class="blockh">Progress photos</h3><section class="card"><p class="mut" style="margin:0">Loading…</p></section>`}
  if(fail)return `<h3 class="blockh">Progress photos</h3><section class="card"><p class="mut">This browser won’t store photos. Private browsing and full storage are the usual reasons.</p><button class="btn" data-ph="retry">Try again</button></section>`;
  const ds=days(),l=ds[0],ev=(D("meta").ph||{}).every||0;
  return `<h3 class="blockh">Progress photos</h3><section class="card"><p style="font-size:13.5px;margin:0 0 4px;${!l||due()?"color:var(--acc2);font-weight:600":""}">${!l?"Take your first set: front, side and back.":due()?`Your last set was ${gap(l,today())} days ago. Time for new ones.`:`Last set ${fmtD(l)}${ev?`. Next due ${fmtD(addDays(l,ev))}`:""}.`}</p><p class="mut" style="font-size:12.5px;margin:0">Same light, same spot, same distance and same time of day make changes easy to see.</p>
   ${seg("pose",pose,POSES)}<div class="phadd"><label class="btn acc">Take photo<input type="file" data-phin="1" accept="image/*" capture="environment" hidden></label><label class="btn">Choose photo<input type="file" data-phin="1" accept="image/*" hidden></label></div>
   ${ds.length>=2?`<button class="btn" style="width:100%;margin-top:8px;min-height:44px" data-ph="cmp">Compare dates</button>`:""}
   ${ds.slice(0,shown).map(d=>`<div class="phday"><div class="cth"><b>${parseD(d).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"})}<span class="mut">${kg(d)?" · "+kg(d):""}</span></b><button class="btn sm ghost" data-ph="day" data-d="${d}">Edit</button></div><div class="phrow">${POSES.map(([k])=>{const p=of(d,k);return p?thumb(p,d):`<span class="phno">${PN[k]}</span>`}).join("")}</div>${notes[d]?`<p class="mut" style="font-size:13px;margin:6px 0 0;overflow-wrap:anywhere">${esc(notes[d])}</p>`:""}</div>`).join("")}
   ${ds.length>shown?`<button class="btn sm" style="margin-top:10px" data-ph="more">Show ${ds.length-shown} more</button>`:""}
   <label class="field" style="margin-bottom:6px"><span>Remind me in the app</span><select data-phev="1">${[[0,"Off"],[7,"Every week"],[14,"Every 2 weeks"],[28,"Every 4 weeks"]].map(([v,t])=>`<option value="${v}" ${v===ev?"selected":""}>${t}</option>`).join("")}</select></label>
   <p class="mut" style="font-size:12.5px;margin:6px 0 0"><b>Private:</b> photos are stored only on this phone, never uploaded, and not in backup files. Deleting the app or clearing its website data deletes them, so save a copy of any you want to keep.</p></section>`}

/* ---- adding ---- */
async function add(file,d=today(),k=pose,old){toast("Saving photo…");let b;try{b=await shrink(file)}catch(e){toast("That photo couldn’t be opened. Try another one");return}
  const have=old||of(d,k);if(have&&!old){pend={b,d,k,have};const u=URL.createObjectURL(b);sheet(`<h3>Replace this photo?</h3><p class="mut">You already have a ${PN[k].toLowerCase()} photo for ${fmtD(d)}.</p><div class="phcmp"><div><span>Saved</span><img src="${url(have)}" alt="Saved photo"></div><div><span>New</span><img src="${u}" alt="New photo"></div></div><button class="btn acc" style="width:100%;min-height:48px;margin-top:10px" data-ph="swapok">Use the new one</button><button class="btn" style="width:100%;min-height:46px;margin-top:8px" data-act="close">Keep the saved one</button>`);return}
  return put(b,d,k,have)}
async function put(b,d,k,old){const p={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),d,pose:k,t:Date.now(),b};
  try{await run("p","readwrite",s=>{s.put(p);if(old)s.delete(old.id)})}catch(e){toast(e&&e.name==="QuotaExceededError"?"Your phone is out of storage for this app":"Couldn’t save that photo");return}
  if(old){drop(old.id);list=list.filter(x=>x.id!==old.id)}list.push(p);mark();const miss=POSES.map(x=>x[0]).filter(x=>!of(d,x));if(miss.length)pose=miss[0];closeSheet();redraw();
  if(!miss.length&&!old){editDay(d);toast("That’s the full set");if(window.TRN)TRN.event("photos")}else toast(old?"Photo replaced":`Saved. Next: ${PN[miss[0]].toLowerCase()}`)}

/* ---- sheets ---- */
function editDay(d){const v=D("body").e[d];sheet(`<h3>${parseD(d).toLocaleDateString(undefined,{weekday:"short",day:"numeric",month:"long"})}</h3><div class="phrow" style="margin:6px 0 4px">${POSES.map(([k])=>{const p=of(d,k);return p?thumb(p,d):`<label class="phno" style="cursor:pointer">+ ${PN[k]}<input type="file" data-phin="1" data-d="${d}" data-k="${k}" accept="image/*" hidden></label>`}).join("")}</div>
  <label class="field"><span>Body weight in kg, optional. Saved as that day’s weigh-in</span><input id="phKg" inputmode="decimal" autocomplete="off" value="${v!=null?fmtKg(v):""}"></label><label class="field"><span>Notes, optional</span><textarea id="phNote" rows="3" maxlength="500" placeholder="Lighting, pump, how you feel">${esc(notes[d]||"")}</textarea></label><button class="btn acc" style="width:100%;min-height:48px" data-ph="daysave" data-d="${d}">Save</button>`)}
function view(id){const p=list.find(x=>x.id===id);if(!p)return;sheet(`<h3>${PN[p.pose]} · ${fmtD(p.d)}</h3>${kg(p.d)?`<p class="mut" style="margin:0 0 6px">${kg(p.d)}</p>`:""}<img class="phbig" src="${url(p)}" alt="${PN[p.pose]} progress photo"><div class="cacts" style="margin-top:10px"><button class="btn" data-ph="copy" data-id="${p.id}">Save a copy</button><label class="btn" style="display:inline-grid;place-content:center">Replace<input type="file" data-phin="1" data-old="${p.id}" accept="image/*" hidden></label><button class="btn ghost" style="color:var(--red)" data-ph="del" data-id="${p.id}">Delete</button></div>`)}
function compare(){const ds=days().filter(d=>of(d,cmp.pose)).reverse();if(!ds.includes(cmp.a))cmp.a=ds[0];if(!ds.includes(cmp.b)||cmp.b===cmp.a&&ds.length>1)cmp.b=ds[ds.length-1]===cmp.a?ds[0]:ds[ds.length-1];
  const A=ds.length>1&&of(cmp.a,cmp.pose),B=A&&of(cmp.b,cmp.pose),sel=(k,l)=>`<label class="field" style="margin:0"><span>${l}</span><select data-phsel="${k}">${ds.map(d=>`<option value="${d}" ${d===cmp[k]?"selected":""}>${parseD(d).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"2-digit"})}</option>`).join("")}</select></label>`,wa=D("body").e[cmp.a],wb=D("body").e[cmp.b];
  sheet(`<h3>Compare</h3>${seg("cpose",cmp.pose,POSES)}${!A?`<p class="mut">You need ${PN[cmp.pose].toLowerCase()} photos from two different days.</p>`:`<div class="fgrid">${sel("a","Before")}${sel("b","After")}</div>${seg("cmode",cmp.mode,[["side","Side by side"],["slide","Slider"]])}
   ${cmp.mode==="side"?`<div class="phcmp"><div><img src="${url(A)}" alt="Before"><span>${fmtD(cmp.a)}${kg(cmp.a)?" · "+kg(cmp.a):""}</span></div><div><img src="${url(B)}" alt="After"><span>${fmtD(cmp.b)}${kg(cmp.b)?" · "+kg(cmp.b):""}</span></div></div>`
   :`<div class="phsl" style="--x:${cmp.x}%"><img src="${url(B)}" alt="After"><img class="top" src="${url(A)}" alt="Before"><i></i><b>Before</b><b>After</b><input type="range" id="phX" min="0" max="100" value="${cmp.x}" aria-label="Slide between before and after"></div>`}
   <p style="text-align:center;font-size:14px;margin:10px 0 0">${Math.abs(gap(cmp.a,cmp.b))} days apart${wa!=null&&wb!=null?` · <b>${wb-wa>=0?"+":"−"}${r1(Math.abs(wb-wa))} kg</b>`:""}</p>`}`)}
async function copy(id){const p=list.find(x=>x.id===id);if(!p)return;const name=`progress-${p.d}-${p.pose}.jpg`,f=new File([p.b],name,{type:"image/jpeg"});
  try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f]});return}}catch(e){if(e&&e.name==="AbortError")return}
  const a=document.createElement("a");a.href=url(p);a.download=name;document.body.append(a);a.click();a.remove();toast("Saved "+name)}

document.addEventListener("change",e=>{const t=e.target,x=t.dataset||{};
  if(x.phin){const f=t.files&&t.files[0];t.value="";if(!f)return;const old=x.old?list.find(p=>p.id===x.old):null;add(f,old?old.d:x.d||today(),old?old.pose:x.k||pose,old);return}
  if(x.phev){const m=D("meta");m.ph={...(m.ph||{}),every:+t.value};touch("meta");redraw();toast(+t.value?"Reminder on":"Reminder off");return}
  if(x.phsel){cmp[x.phsel]=t.value;compare()}});
document.addEventListener("input",e=>{if(e.target.id==="phX"){cmp.x=+e.target.value;e.target.parentNode.style.setProperty("--x",cmp.x+"%")}});
document.addEventListener("click",async e=>{const a=e.target.closest("[data-ph]");if(!a)return;const k=a.dataset.ph,v=a.dataset.v;
  if(k==="pose"){pose=v;redraw()}
  else if(k==="retry"){list=null;redraw()}
  else if(k==="more"){shown+=8;redraw()}
  else if(k==="view")view(a.dataset.id);
  else if(k==="day")editDay(a.dataset.d);
  else if(k==="copy")copy(a.dataset.id);
  else if(k==="cmp"){cmp.pose=pose;compare()}
  else if(k==="cpose"){cmp.pose=v;compare()}
  else if(k==="cmode"){cmp.mode=v;compare()}
  else if(k==="swapok"){if(pend){const q=pend;pend=null;put(q.b,q.d,q.k,q.have)}}
  else if(k==="del"){if(!a.dataset.sure){a.dataset.sure=1;a.textContent="Tap again to delete";return}const id=a.dataset.id;try{await run("p","readwrite",s=>{s.delete(id)})}catch(_){toast("Couldn’t delete that photo");return}drop(id);list=list.filter(p=>p.id!==id);mark();closeSheet();redraw();toast("Photo deleted")}
  else if(k==="daysave"){const d=a.dataset.d,w=$("#phKg").value.trim(),n=$("#phNote").value.trim();if(w){const x=num(w);if(x==null||x<25||x>400){toast("Enter a weight from 25 to 400 kg");return}if(D("body").e[d]!==r1(x)){D("body").e[d]=r1(x);touch("body")}}
    try{await run("s","readwrite",s=>{n?s.put({d,note:n}):s.delete(d)});n?notes[d]=n:delete notes[d]}catch(_){toast("Couldn’t save the note");return}closeSheet();redraw();toast("Saved")}});

const css=document.createElement("style");css.textContent=`.phadd{display:grid;grid-template-columns:1fr 1fr;gap:8px}.phadd .btn{display:grid;place-content:center;min-height:46px}.phday{border-top:1px solid var(--line);margin-top:12px;padding-top:8px}.phrow{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.phrow button,.phno{position:relative;aspect-ratio:3/4;padding:0;border:0;border-radius:10px;overflow:hidden;background:var(--p2)}.phno{display:grid;place-content:center;color:var(--mut);font-size:13px;border:1px dashed var(--line)}.phrow img{width:100%;height:100%;object-fit:cover;display:block}.phrow i{position:absolute;left:5px;bottom:5px;background:rgba(0,0,0,.65);color:#fff;font-style:normal;font-size:11px;font-weight:600;border-radius:6px;padding:1px 6px}
.phbig{display:block;width:100%;max-height:52vh;object-fit:contain;border-radius:12px;background:#000}.phcmp{display:grid;grid-template-columns:1fr 1fr;gap:8px}.phcmp>div{text-align:center;font-size:13px}.phcmp img{display:block;width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:10px;background:#000;margin:4px 0}
.phsl{position:relative;width:100%;max-width:calc(48vh*.75);margin:0 auto;aspect-ratio:3/4;border-radius:12px;overflow:hidden;background:#000}.phsl img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.phsl .top{clip-path:inset(0 calc(100% - var(--x)) 0 0)}.phsl i{position:absolute;top:0;bottom:0;left:var(--x);width:3px;margin-left:-1.5px;background:var(--acc);pointer-events:none}.phsl i::after{content:"";position:absolute;top:50%;left:50%;width:30px;height:30px;margin:-15px;border-radius:50%;background:var(--acc);box-shadow:0 2px 8px rgba(0,0,0,.5)}.phsl b{position:absolute;top:8px;left:8px;background:rgba(0,0,0,.65);color:#fff;font-size:11.5px;border-radius:6px;padding:2px 7px;pointer-events:none}.phsl b+b{left:auto;right:8px}.phsl input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize;touch-action:pan-y}`;document.head.append(css);
window.PH={card,due};
if(ui.tab==="body")render();
})();
