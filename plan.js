/* Hypertrophy 12: the quiz, the plan it builds, and the follow-along stretching and Pilates player.
   The questions, exercise library, split templates and generator come from Mat's Hypertrophy 8 app. Here the plan runs on this app's
   own 12 weeks, exercise tiers, load suggestions and log. A plan is saved as docs.meta.plan; the answers as docs.meta.profile. */
(function(){
"use strict";
const {ui,$,esc,num,today,parseD,saveUI,r1,DAYS,CAT,CLASSIC,DOWN,addDays,fmtD,fmtKg,tierTag,catOf,sortAlts,runs,logged,audio,daysOf}=window.H12;
const meta=()=>D("meta");let qz=null;
// Exercise options per movement pattern and equipment: [name, kind, kg step, muscle, secondary, cue, flags]
// flags: k=knee stress, b=lower-back stress, s=shoulder stress, w=wrist stress; avoid tags: sq barbell squat, dl deadlift, ohp overhead press, pu pull-up, lu lunge
const X=(n,kind,inc,m,m2,cue,f)=>({n,kind,inc,m,m2,cue,f:f||""});
const LIB={
 squat:{gym:[X("Hack squat","plate",5,"quads","glutes","2 s down, pause at the bottom, same depth every rep.","k"),X("45° leg press","plate",5,"quads","glutes","As deep as you can without the hips tucking."),X("Smith machine squat","bb",2.5,"quads","glutes","Feet slightly forward, sit straight down.","k"),X("Barbell back squat","bb",2.5,"quads","glutes","Brace hard, break at hips and knees together.","k b sq")],
  home:[X("Goblet squat","db",2,"quads","glutes","Elbows inside the knees, chest up, sit between the heels.","k"),X("Heel-elevated goblet squat","db",2,"quads","glutes","Heels on a plate or book, upright torso.","k")],
  bw:[X("Bodyweight squat (slow)","bw",0,"quads","glutes","3 s down, 1 s pause. Add a backpack when it gets easy.","k"),X("Wall sit","bw",0,"quads","","Thighs parallel, back flat on the wall. Log seconds as reps.")]},
 hinge:{gym:[X("Smith machine Romanian deadlift","plate",5,"hams","glutes","Soft knees, hinge the hips back, neutral spine. Stop when the hamstrings limit you.","b dl"),X("Barbell Romanian deadlift","bb",5,"hams","glutes","Hips back, soft knees, neutral spine.","b dl"),X("Hip thrust","bb",5,"glutes","hams","Chin tucked, ribs down, squeeze at the top."),X("45° back extension","bw",2.5,"hams","glutes","Round slightly over the pad, drive hips into it.","b")],
  home:[X("Dumbbell Romanian deadlift","db",2,"hams","glutes","Slide the dumbbells down the thighs, hips back.","b dl"),X("Dumbbell hip thrust","db",2,"glutes","hams","Shoulders on the couch, pause at the top.")],
  bw:[X("Single-leg glute bridge","bw",0,"glutes","hams","Drive through the heel, hips level."),X("Single-leg hip hinge","bw",0,"hams","glutes","Reach the free leg back, keep hips square.","b")]},
 glute:{gym:[X("Hip thrust","bb",5,"glutes","hams","Chin tucked, ribs down, squeeze at the top."),X("45° back extension","bw",2.5,"glutes","hams","Round slightly over the pad, drive hips into it.","b")],home:[X("Dumbbell hip thrust","db",2,"glutes","hams","Shoulders on the couch, pause at the top.")],bw:[X("Single-leg glute bridge","bw",0,"glutes","hams","Drive through the heel, hips level.")]},
 lunge:{gym:[X("Bulgarian split squat","db",2,"quads","glutes","Log your weaker leg. Front shin roughly vertical.","k lu"),X("Smith reverse lunge","bb",2.5,"glutes","quads","Long step back, drop the back knee straight down.","k lu"),X("Leg press, single leg","plate",5,"quads","glutes","Foot mid-plate, control the bottom.")],
  home:[X("Dumbbell reverse lunge","db",2,"glutes","quads","Step back, torso tall.","k lu"),X("Dumbbell step-up","db",2,"quads","glutes","Drive through the top foot, no push-off from below.","k")],
  bw:[X("Reverse lunge","bw",0,"glutes","quads","Slow down, light tap of the back knee.","k lu"),X("Step-up","bw",0,"quads","glutes","Knee-height box, control the way down.","k")]},
 quad:{gym:[X("45° leg press","plate",5,"quads","glutes","Feet lower on the plate for more quads."),X("Pendulum squat","plate",5,"quads","","Knees travel forward, stay upright.","k")],
  home:[X("Heel-elevated goblet squat","db",2,"quads","","Slow down, stay upright.","k"),X("Dumbbell split squat","db",2,"quads","glutes","Both feet planted, straight down.","k lu")],
  bw:[X("Split squat","bw",0,"quads","glutes","Slow 3 s lowering.","k lu"),X("Wall sit","bw",0,"quads","","Log seconds as reps.")]},
 quadIso:{gym:[X("Leg extension","machine",2.5,"quads","","Lean back, 1 s squeeze at the top.")],home:[X("Banded Spanish squat","bw",0,"quads","","Band behind the knees, sit back against it.")],bw:[X("Wall sit","bw",0,"quads","","Log seconds as reps.")]},
 hamCurl:{gym:[X("Seated leg curl","machine",2.5,"hams","","Lean forward for more stretch, 3 s up."),X("Lying leg curl","machine",2.5,"hams","","Hips pressed down, slow lowering.")],
  home:[X("Slider leg curl","bw",0,"hams","glutes","Towel on a smooth floor, hips up, pull heels in.")],bw:[X("Slider leg curl","bw",0,"hams","glutes","Towel on a smooth floor, hips up."),X("Nordic curl negative","bw",0,"hams","","Lower as slowly as you can, catch with your hands.","k")]},
 calves:{gym:[X("Leg press calf raise","machine",5,"calves","","Balls of the feet on the plate. Pause in the stretch."),X("Standing calf raise","machine",5,"calves","","2 s pause in the stretch, no bouncing."),X("Seated calf raise","machine",2.5,"calves","","Full stretch, then onto the big toe.")],home:[X("Single-leg dumbbell calf raise","db",2,"calves","","Off a step, pause at the bottom.")],bw:[X("Single-leg calf raise on a step","bw",0,"calves","","Pause at the bottom.")]},
 adductor:{gym:[X("Hip adduction machine","machine",5,"adductors","","Lean forward slightly for more stretch.")],home:[X("Copenhagen plank (short lever)","bw",0,"adductors","abs","Knee on the bench, log seconds per side.")],bw:[X("Copenhagen plank (short lever)","bw",0,"adductors","abs","Knee on a chair, log seconds per side.")]},
 core:{gym:[X("Cable crunch","cable",2.5,"abs","","Ribs to hips, hips stay still."),X("Machine crunch","machine",2.5,"abs","","Curl the ribs to the hips, slow on the way back."),X("Hanging leg raise","bw",0,"abs","","Curl the pelvis up, no swinging.")],home:[X("Dead bug","bw",0,"abs","","Lower back pressed down the whole time."),X("Reverse crunch","bw",0,"abs","","Roll the hips off the floor.")],bw:[X("Dead bug","bw",0,"abs","","Lower back pressed down."),X("Plank","bw",0,"abs","","Squeeze glutes, log seconds.")]},
 hPush:{gym:[X("Flat machine chest press","machine",2.5,"chest","triceps","Handles at mid-chest, deep stretch.","s"),X("Flat dumbbell press","db",2,"chest","triceps","Weight per dumbbell. Elbows about 45°.","s"),X("Barbell bench press","bb",2.5,"chest","triceps","Shoulder blades pinched, touch low chest.","s"),X("Dumbbell floor press","db",2,"chest","triceps","Elbows pause on the floor. Easier on the shoulders.")],
  home:[X("Flat dumbbell press","db",2,"chest","triceps","Weight per dumbbell.","s"),X("Dumbbell floor press","db",2,"chest","triceps","Pause the elbows on the floor.")],bw:[X("Push-up","bw",0,"chest","triceps","Body in one line, chest to the floor.","w"),X("Incline push-up","bw",0,"chest","triceps","Hands on a bench, easier on wrists and shoulders.","w")]},
 incPush:{gym:[X("Incline machine press","machine",2.5,"chest","front delts","Handles to the upper chest, 2–3 s down.","s"),X("Incline dumbbell press","db",2,"chest","front delts","30° bench, weight per dumbbell.","s"),X("Incline Smith machine press","bb",2.5,"chest","front delts","Bar to the upper chest.","s")],
  home:[X("Incline dumbbell press","db",2,"chest","front delts","30° bench, weight per dumbbell.","s")],bw:[X("Feet-elevated push-up","bw",0,"chest","front delts","Feet on a chair, slow lowering.","w s")]},
 vPush:{gym:[X("Machine shoulder press","machine",2.5,"front delts","triceps","Handles to chin height.","s ohp"),X("Seated dumbbell shoulder press","db",2,"front delts","triceps","Slight incline, weight per dumbbell.","s ohp"),X("Landmine press","bb",2.5,"front delts","chest","Kneeling, press up and slightly forward. Kind to shoulders.")],
  home:[X("Seated dumbbell shoulder press","db",2,"front delts","triceps","Weight per dumbbell.","s ohp"),X("Half-kneeling dumbbell press","db",2,"front delts","triceps","One arm at a time, ribs down.","s ohp")],bw:[X("Pike push-up","bw",0,"front delts","triceps","Hips high, head between the hands.","s ohp w")]},
 chestIso:{gym:[X("Seated cable fly","cable",1.25,"chest","","Soft elbows, big stretch, squeeze for a beat."),X("Pec deck fly","machine",2.5,"chest","","Stop just before the handles touch.")],home:[X("Dumbbell fly","db",1,"chest","","Light, deep stretch, slight elbow bend.","s")],bw:[X("Band chest flye","bw",0,"chest","","Band behind you, hug forward.")]},
 hPull:{gym:[X("Chest-supported machine row","machine",2.5,"back","rear delts","Chest on the pad, full reach forward."),X("Seated cable row","cable",2.5,"back","biceps","Tall chest, elbows to the hips."),X("Chest-supported T-bar row","plate",2.5,"back","rear delts","Squeeze at the top for a beat.")],
  home:[X("Chest-supported dumbbell row","db",2,"back","rear delts","Lie face-down on an incline bench."),X("One-arm dumbbell row","db",2,"back","biceps","Hand on the bench, pull to the hip.","b")],bw:[X("Inverted row (sturdy table)","bw",0,"back","biceps","Body straight, chest to the edge."),X("Band row","bw",0,"back","biceps","Band round a post, elbows back.")]},
 upBack:{gym:[X("Wide-grip cable row","cable",2.5,"back","rear delts","Elbows flared ~45°, pull to the upper chest."),X("Chest-supported high row","machine",2.5,"back","rear delts","Pull down and back, chest up.")],home:[X("Dumbbell rear-delt row","db",1,"back","rear delts","Elbows wide, pull to the chest.")],bw:[X("Band face pull","bw",0,"rear delts","back","Pull to the forehead, hands apart.")]},
 vPull:{gym:[X("Medium-grip lat pulldown","cable",2.5,"back","biceps","Full stretch at the top, elbows down to the sides."),X("Neutral-grip lat pulldown","cable",2.5,"back","biceps","Lean back slightly, pull to the chest."),X("Wide-grip pull-up","bw",2.5,"back","biceps","Dead hang to chest up. Log added load.","pu s"),X("Assisted pull-up","machine",2.5,"back","biceps","Full hang at the bottom.")],
  home:[X("Band lat pulldown","bw",0,"back","biceps","Band anchored high, elbows to the ribs."),X("Dumbbell pullover","db",2,"back","chest","Big stretch over the bench.","s")],bw:[X("Pull-up or negative","bw",0,"back","biceps","Use a bar if you have one. Slow lowering.","pu s"),X("Band lat pulldown","bw",0,"back","biceps","Band anchored high.")]},
 sideDelt:{gym:[X("Single-arm cable lateral raise","cable",1.25,"side delts","","Cable behind you, lead with the elbow."),X("Machine lateral raise","machine",2.5,"side delts","","Slow and strict."),X("Cable Y-raise","cable",1.25,"side delts","","Up and out in a Y.")],home:[X("Dumbbell lateral raise","db",1,"side delts","","Slight lean forward, lead with the elbow."),X("Lean-away dumbbell raise","db",1,"side delts","","Hold a doorframe, lean away.")],bw:[X("Band lateral raise","bw",0,"side delts","","Stand on the band, raise to shoulder height.")]},
 rearDelt:{gym:[X("Reverse pec deck","machine",2.5,"rear delts","","Arms out wide, not shoulder blades together."),X("Reverse cable crossover","cable",1.25,"rear delts","","Sweep arms out at shoulder height."),X("Rope face pull","cable",2.5,"rear delts","back","Pull to the forehead.")],home:[X("Dumbbell rear-delt fly","db",1,"rear delts","","Chest on an incline bench.")],bw:[X("Band pull-apart","bw",0,"rear delts","","Arms straight, pull to the chest.")]},
 biceps:{gym:[X("Dumbbell preacher curl","db",1,"biceps","","Upper arm flat on the pad. Lower all the way, slowly."),X("Bayesian cable curl","cable",1.25,"biceps","","Face away from the cable, arm behind you."),X("Machine preacher curl","machine",2.5,"biceps","","Control the bottom."),X("Incline dumbbell curl","db",2,"biceps","","Arms hang behind you, weight per dumbbell."),X("EZ-bar curl","bb",2.5,"biceps","","No swinging."),X("Dumbbell hammer curl","db",2,"biceps","","Thumbs up, across the body.")],
  home:[X("Incline dumbbell curl","db",2,"biceps","","Weight per dumbbell."),X("Dumbbell hammer curl","db",2,"biceps","","Thumbs up."),X("Dumbbell curl","db",2,"biceps","","Twist the pinky up at the top.")],bw:[X("Band curl","bw",0,"biceps","","Stand on the band, elbows pinned.")]},
 triceps:{gym:[X("Overhead cable triceps extension","cable",2.5,"triceps","","Deep stretch behind the head."),X("Bar triceps pushdown","cable",2.5,"triceps","","Elbows pinned, full lockout."),X("Rope triceps pushdown","cable",2.5,"triceps","","Spread the rope at the bottom."),X("Barbell skull crusher","bb",2.5,"triceps","","Bar to the forehead, elbows in.","w")],
  home:[X("Overhead dumbbell extension","db",2,"triceps","","Both hands on one dumbbell."),X("Dumbbell skull crusher","db",1,"triceps","","Lower beside the head.")],bw:[X("Close-grip push-up","bw",0,"triceps","chest","Elbows tucked to the ribs.","w"),X("Band pressdown","bw",0,"triceps","","Band anchored high.")]}
};
const SUBS={glute:["hinge","lunge"],lunge:["hinge","quad","hamCurl"],squat:["quad","hinge"],quad:["hinge","quadIso"],quadIso:["hamCurl"],hinge:["hamCurl"],vPush:["incPush","sideDelt"],hPush:["incPush","chestIso"],incPush:["chestIso"],vPull:["hPull","upBack"],triceps:["chestIso"],hPull:["upBack"]};
// Pilates and stretching: [move, seconds, cue, sides]
const MOVES={
 catcow:["Cat-cow",45,"Slowly round then arch the spine, breathing with each move."],child:["Child's pose",45,"Knees wide, reach long, breathe into your back."],
 wgs:["World's greatest stretch",35,"Lunge, elbow to the instep, then rotate the arm up.",1],hipflex:["Kneeling hip flexor stretch",40,"Squeeze the back glute, tuck the pelvis, lean gently forward.",1],
 fig4:["Figure-4 glute stretch",40,"On your back, ankle over knee, pull the leg in.",1],hamstr:["Lying hamstring stretch",40,"Strap or towel round the foot, leg straight up.",1],
 thread:["Thread the needle",30,"On all fours, slide one arm under and rotate.",1],pec:["Doorway chest stretch",35,"Forearm on the frame, step through gently.",1],
 lat:["Kneeling lat stretch",40,"Elbows on a bench, sink the chest down."],xbody:["Cross-body shoulder stretch",30,"Pull the arm across, shoulder down.",1],
 calf:["Wall calf stretch",30,"Back heel down, knee straight.",1],nn9090:["90/90 hip switches",45,"Sit tall, rotate both knees side to side slowly."],
 squat:["Deep squat hold",40,"Heels down, elbows push the knees out, chest up."],neck:["Neck side stretch",20,"Ear towards the shoulder, other shoulder down.",1],
 openbook:["Open book",30,"Side-lying, knees stacked, open the top arm across.",1],fold:["Seated forward fold",45,"Hinge from the hips, long spine."],
 quadst:["Side-lying quad stretch",30,"Heel to bum, knees together.",1],
 hundred:["The Hundred",60,"Legs at tabletop or extended, pump the arms, breathe in for 5, out for 5."],rollup:["Roll-up (or half roll-back)",45,"Peel the spine down one bone at a time."],
 slstretch:["Single-leg stretch",45,"Head up, switch legs with control, lower back down."],dlstretch:["Double-leg stretch",40,"Reach arms and legs out, circle back in."],
 criss:["Criss-cross",45,"Elbow towards the opposite knee, slow and controlled."],circles:["Single-leg circles",30,"Hips still, draw small circles both ways.",1],
 spine:["Spine stretch forward",40,"Sit tall, roll forward from the head, stack back up."],saw:["Saw",40,"Rotate, reach the pinky past the opposite foot."],
 swan:["Swan prep",30,"On your front, lift the chest with your back, not your arms."],swim:["Swimming",40,"Opposite arm and leg flutter, long neck."],
 sideleg:["Side-lying leg lifts",45,"Hips stacked, lift the top leg without rocking.",1],bridge:["Shoulder bridge",45,"Peel the spine up, squeeze glutes, roll down slowly."],
 plank:["Plank",40,"One straight line, ribs down, squeeze glutes."],sideplank:["Side plank",25,"Hips high, knees down to make it easier.",1],
 deadbug:["Dead bug",45,"Lower back glued down, opposite arm and leg."],birddog:["Bird dog",40,"Reach long, hips level, slow.",1],teaser:["Teaser prep",30,"Balance on the sit bones, reach forward."]
};
const ROUTINES={
 coolUp:["Upper-body cool-down","After upper days",["pec","lat","xbody","thread","neck","child"]],
 coolLow:["Lower-body cool-down","After leg days",["hipflex","fig4","hamstr","quadst","calf","child"]],
 morning:["Morning mobility","Wake the body up",["catcow","wgs","nn9090","squat","openbook","thread"]],
 hips:["Hips & lower back","Tight hips, stiff back",["catcow","hipflex","fig4","nn9090","squat","child","bridge"]],
 desk:["Desk-day reset","After sitting all day",["neck","pec","openbook","hipflex","catcow"]],
 pilCore:["Pilates core","Core-focused mat Pilates",["hundred","rollup","slstretch","dlstretch","criss","deadbug","plank","sideplank","spine"]],
 pilFull:["Pilates full body","Full-body mat Pilates",["hundred","rollup","slstretch","dlstretch","criss","circles","bridge","swan","swim","sideleg","plank","sideplank","birddog","saw","spine","child"]]
};
function routineSteps(key){const r=ROUTINES[key];if(!r)return [];const out=[];r[2].forEach(id=>{const m=MOVES[id];if(!m)return;if(m[3]){out.push({n:m[0],s:m[1],c:m[2],side:"Left"});out.push({n:m[0],s:m[1],c:m[2],side:"Right"})}else out.push({n:m[0],s:m[1],c:m[2]})});return out}
const routineMins=key=>Math.round(routineSteps(key).reduce((a,x)=>a+x.s+5,0)/60);
const QZ=[
 {id:"name",q:"First up, what should your trainer call you?",type:"text",ph:"Your first name",opt:1},
 {id:"goal",q:"What's your main goal?",type:"one",o:[["muscle","Build muscle","Get bigger and more defined"],["fat","Lose fat","Lean out while keeping muscle"],["strength","Get stronger","Lift heavier on the big lifts"],["fit","Feel fitter","Healthier, more energy"],["mobility","Move better","Mobility, Pilates and posture first"]]},
 {id:"exp",q:"How long have you been training?",type:"one",o:[["new","Brand new"],["lt1","Less than a year"],["y13","1–3 years"],["y3","3+ years"]]},
 {id:"days",q:"How many days a week can you train?",sub:"Include any Pilates or stretch days.",type:"one",o:[["2","2 days"],["3","3 days"],["4","4 days"],["5","5 days"],["6","6 days"]]},
 {id:"split",q:"What training split would you prefer?",sub:"These fit the days you picked. Tap one to see how it works.",type:"split"},
 {id:"prio",q:"Which muscles do you want to bring up?",sub:"Pick up to 3. They go earlier in your sessions and get a little more work.",type:"many",max:3,o:[["none","Keep everything balanced"],["chest","Chest"],["back","Back"],["shoulders","Shoulders"],["biceps","Biceps"],["triceps","Triceps"],["quads","Quads"],["hams","Hamstrings"],["glutes","Glutes"],["calves","Calves"],["abs","Abs"]]},
 {id:"wdays",q:"Which days?",sub:"Pick exactly as many as you chose. Workouts only go on these days.",type:"days",when:a=>!isAlt(a)},
 {id:"avail",q:"Which days could you train?",sub:"You train every other day. Turn off any day that never works and the plan goes around it.",type:"days",free:1,alt:1,when:a=>isAlt(a)},
 {id:"flow",q:"How much Pilates and stretching do you want?",type:"one",o:[["none","Just stretches after workouts","A short cool-down to follow at the end of each session"],["one","1 Pilates or mobility day a week","Swaps one training day for a mat session"],["two","2 Pilates or mobility days a week","Great for posture, core and tight hips"]]},
 {id:"len",q:"How long can each session be?",type:"one",o:[["30","30 minutes"],["45","45 minutes"],["60","60 minutes"],["75","75+ minutes"]]},
 {id:"time",q:"What time do you usually train?",type:"when",def:"07:00"},
 {id:"equip",q:"Where do you train?",type:"one",o:[["gym","A full gym","Machines, cables, barbells, dumbbells"],["home","At home with dumbbells","Plus a bench if you have one"],["bw","Bodyweight and bands","No weights needed"]]},
 {id:"avoid",q:"Anything you'd rather avoid?",type:"many",o:[["sq","Barbell squats"],["dl","Deadlifts"],["ohp","Overhead pressing"],["pu","Pull-ups"],["lu","Lunges"],["none","No, I'm happy with anything"]]},
 {id:"inj",q:"Any sore or injured areas?",sub:"The plan picks moves that go easier on them.",type:"many",o:[["knees","Knees"],["back","Lower back"],["shoulders","Shoulders"],["wrists","Wrists"],["none","None"]]},
 {id:"sport",q:"Do you play a sport?",type:"many",o:[["basketball","Basketball"],["football","Football or soccer"],["running","Running"],["other","Something else"],["none","No"]]},
 {id:"sportDays",q:"Which days do you play?",sub:"Leg days won't land the day before.",type:"days",free:1,when:a=>(a.sport||[]).some(x=>x!=="none")},
 {id:"steps",q:"Want to track your daily steps?",sub:"They come from your phone’s health data when it’s connected. Otherwise type them in.",type:"one",o:[["0","Not for now"],["6000","Yes, aim for 6,000"],["8000","Yes, aim for 8,000"],["10000","Yes, aim for 10,000"],["12000","Yes, aim for 12,000"]]},
 {id:"body",q:"A few numbers for your food and sleep targets",sub:"Optional. Skip if you'd rather not.",type:"body",opt:1},
 {id:"wake",q:"What time do you usually wake up?",type:"time",def:"06:30"},
 {id:"health",q:"Any of these apply to you?",sub:"Just so we can keep you safe.",type:"many",o:[["heart","A heart condition or high blood pressure"],["chest","Chest pain or dizziness when active"],["preg","Pregnant or recently gave birth"],["surgery","Recent surgery or a new injury"],["none","None of these"]]},
 {id:"style",q:"How should your trainer coach you?",type:"one",o:[["hype","Hype me up","Big energy, lots of celebrating"],["tough","Tough love","Straight talk, hold me to it"],["calm","Calm and kind","Gentle nudges, no pressure"]]}
];function permute(a){if(a.length<=1)return [a.slice()];const out=[];a.forEach((x,i)=>permute(a.slice(0,i).concat(a.slice(i+1))).forEach(r=>out.push([x,...r])));return out}
function defaultDays(n){return {2:[2,5],3:[1,3,5],4:[1,2,4,5],5:[1,2,3,5,6],6:[1,2,3,4,5,6]}[n]||[1,3,5]}
/* ---- what the library knows about an exercise, by name ---- */
const INFO={};Object.keys(LIB).forEach(p=>["gym","home","bw"].forEach(q=>(LIB[p][q]||[]).forEach(x=>{const o=INFO[x.n]=INFO[x.n]||{cue:x.cue,m:x.m,f:x.f.split(/\s+/).filter(Boolean),eq:new Set(),p};o.eq.add(q)})));
const CUE={},MUS={};CLASSIC.forEach(d=>d.ex.forEach(e=>{CUE[e.name]=e.cue;MUS[e.name]=e.m;e.alts.forEach(a=>{MUS[a]=MUS[a]||e.m})}));
Object.keys(INFO).forEach(n=>{MUS[n]=MUS[n]||INFO[n].m});
const cue=n=>CUE[n]||INFO[n]&&INFO[n].cue||"";
// exercises Mat's library has no safety notes for. Used to keep them out of plans that avoid a movement or a sore joint
const MORE={"Barbell front squat":"k b sq w","Pendulum squat":"k","Sissy squat":"k","Reverse Nordic":"k","Belt squat":"k","Smith machine good morning":"b","Smith machine Romanian deadlift":"b dl","Weighted dip":"s","Barbell skull crusher":"w","Close-grip bench press":"w s","Smith machine JM press":"w","Neutral-grip pull-up":"pu s","Assisted neutral-grip pull-up":"pu","Assisted pull-up":"pu","Meadows row":"b","Incline barbell press":"s","Smith machine flat press":"s","Converging incline chest press":"s","Nordic ham curl":"k"};
const flagsOf=n=>[...new Set([...(INFO[n]?INFO[n].f:[]),...(MORE[n]||"").split(" ").filter(Boolean)])];
const avoidSet=P=>new Set([...((P&&P.avoid)||[]),...((P&&P.inj)||[]).map(x=>({knees:"k",back:"b",shoulders:"s",wrists:"w"}[x]))].filter(x=>x&&x!=="none"));
const safe=(n,P=meta().profile)=>{const a=avoidSet(P);return !flagsOf(n).some(t=>a.has(t))};
// every known exercise for a muscle that suits the person's equipment and limits, best tier first
function best(m){const P=meta().profile||{},eq=P.equip||"gym";return sortAlts(Object.keys(MUS).filter(n=>MUS[n]===m&&safe(n,P)&&(eq==="gym"?CAT[n]||INFO[n]&&INFO[n].eq.has("gym"):INFO[n]&&INFO[n].eq.has(eq))))}

/* ---- generator ----
   Exercise choice: published or estimated tier first, then stretch, stability, how easily it loads, equipment, sore joints and repeats.
   Sets: few hard ones. A heavy top set and a lighter back-off set on compounds, two or three rising-rep sets on isolation. */
const cap=s=>s?s[0].toUpperCase()+s.slice(1):"",MN={hams:"Hamstrings"},mnm=k=>MN[k]||cap(k),tx=x=>[x.m,x.m2].filter(Boolean).map(mnm).join(" · ");
const HOLD={"Wall sit":[30,45],"Plank":[30,45],"Copenhagen plank (short lever)":[15,30]};
const STRETCH=new Set(["Incline machine press","Flat machine chest press","Flat dumbbell press","Incline dumbbell press","Seated cable fly","Dumbbell fly","Cable crossover","Medium-grip lat pulldown","Neutral-grip lat pulldown","Seated cable row","Chest-supported machine row","Wide-grip cable row","Single-arm cable lateral raise","Cable Y-raise","Reverse cable crossover","Overhead cable triceps extension","Barbell skull crusher","Dumbbell skull crusher","Overhead dumbbell extension","Bayesian cable curl","Machine preacher curl","Dumbbell preacher curl","Incline dumbbell curl","Hack squat","Pendulum squat","Smith machine squat","Bulgarian split squat","Seated leg curl","Smith machine Romanian deadlift","Barbell Romanian deadlift","Dumbbell Romanian deadlift","Leg press calf raise","Standing calf raise","Cable crunch","Hip adduction machine","Goblet squat","Heel-elevated goblet squat"]);
// the muscles someone can choose to bring up, and the isolation or low-fatigue movements that do it
const PRIO={chest:[["chest"],["chestIso","incPush"]],back:[["back"],["upBack","vPull"]],shoulders:[["side delts","rear delts"],["sideDelt","rearDelt"]],biceps:[["biceps"],["biceps"]],triceps:[["triceps"],["triceps"]],quads:[["quads"],["quadIso","quad"]],hams:[["hams"],["hamCurl","hinge"]],glutes:[["glutes"],["glute","lunge"]],calves:[["calves"],["calves"]],abs:[["abs"],["core"]]};
const UP=["chest","back","shoulders","biceps","triceps"],LO=["quads","hams","glutes","calves","abs"];
// movements for each kind of day, most important first. fits = priorities that belong on that day
const DAYT={
 ua:{n:"Upper A",c:["Upper","A"],fits:UP,s:[["incPush","main"],["vPull","main"],["hPull","comp"],["chestIso","iso"],["sideDelt","iso"],["triceps","iso"],["biceps","iso"]]},
 ub:{n:"Upper B",c:["Upper","B"],fits:UP,s:[["hPull","main"],["hPush","main"],["vPull","comp"],["rearDelt","iso"],["biceps","iso"],["triceps","iso"],["sideDelt","iso"],["chestIso","iso"]]},
 la:{n:"Lower A",c:["Lower","A"],fits:LO,s:[["squat","main"],["hamCurl","iso"],["quadIso","iso"],["calves","iso"],["core","iso"],["adductor","iso"]]},
 lb:{n:"Lower B",c:["Lower","B"],fits:LO,s:[["hinge","main"],["quad","comp"],["hamCurl","iso"],["calves","iso"],["adductor","iso"],["core","iso"]]},
 u:{n:"Upper",c:["Upper"],fits:UP,s:[["incPush","main"],["vPull","main"],["hPull","comp"],["sideDelt","iso"],["chestIso","iso"],["biceps","iso"],["triceps","iso"]]},
 l:{n:"Lower",c:["Lower"],fits:LO,s:[["squat","main"],["hamCurl","iso"],["quadIso","iso"],["calves","iso"],["core","iso"],["adductor","iso"]]},
 pu:{n:"Push",c:["Push"],fits:["chest","shoulders","triceps"],s:[["hPush","main"],["incPush","comp"],["sideDelt","iso"],["triceps","iso"],["chestIso","iso"],["triceps","iso"]]},
 pl:{n:"Pull",c:["Pull"],fits:["back","shoulders","biceps"],s:[["vPull","main"],["hPull","main"],["rearDelt","iso"],["biceps","iso"],["upBack","comp"],["biceps","iso"]]},
 lg:{n:"Legs",c:["Legs"],fits:LO,s:[["squat","main"],["hinge","comp"],["hamCurl","iso"],["quadIso","iso"],["calves","iso"],["core","iso"]]},
 pu2:{n:"Push B",c:["Push","B"],fits:["chest","shoulders","triceps"],s:[["incPush","main"],["hPush","comp"],["sideDelt","iso"],["triceps","iso"],["chestIso","iso"],["sideDelt","iso"]]},
 pl2:{n:"Pull B",c:["Pull","B"],fits:["back","shoulders","biceps"],s:[["hPull","main"],["vPull","main"],["biceps","iso"],["rearDelt","iso"],["upBack","comp"],["biceps","iso"]]},
 lg2:{n:"Legs B",c:["Legs","B"],fits:LO,s:[["hinge","main"],["quad","comp"],["hamCurl","iso"],["calves","iso"],["quadIso","iso"],["adductor","iso"],["core","iso"]]},
 uc:{n:"Upper C",c:["Upper","C"],fits:UP,s:[["hPush","main"],["vPull","main"],["sideDelt","iso"],["upBack","comp"],["chestIso","iso"],["triceps","iso"],["biceps","iso"]]},
 lc:{n:"Lower C",c:["Lower","C"],fits:LO,s:[["quad","main"],["hamCurl","iso"],["quadIso","iso"],["calves","iso"],["core","iso"],["adductor","iso"]]},
 fa:{n:"Full body A",c:["Full","body A"],fits:UP.concat(LO),s:[["squat","main"],["hPush","main"],["hPull","comp"],["hamCurl","iso"],["sideDelt","iso"],["biceps","iso"],["triceps","iso"],["core","iso"],["calves","iso"]]},
 fb:{n:"Full body B",c:["Full","body B"],fits:UP.concat(LO),s:[["hinge","main"],["vPull","main"],["incPush","comp"],["quad","comp"],["rearDelt","iso"],["triceps","iso"],["biceps","iso"],["calves","iso"],["sideDelt","iso"]]},
 fc:{n:"Full body C",c:["Full","body C"],fits:UP.concat(LO),s:[["quad","main"],["hPull","main"],["chestIso","iso"],["hamCurl","iso"],["sideDelt","iso"],["biceps","iso"],["triceps","iso"],["core","iso"],["calves","iso"]]},
 fd:{n:"Full body D",c:["Full","body D"],fits:UP.concat(LO),s:[["hPush","main"],["vPull","main"],["lunge","comp"],["hamCurl","iso"],["rearDelt","iso"],["biceps","iso"],["triceps","iso"],["calves","iso"],["core","iso"]]}
};
/* ---- the splits, and what the quiz says about them ---- */
const SPL={
 ulppl:{n:"Upper / Lower / Push / Pull / Legs",sh:"UL/PPL",lifts:[5],rot:[4,6],fr:"5 days a week",wk:["Upper","Lower","","Push","Pull","Legs",""],pro:"Balanced development, each muscle trained about twice a week, and plenty of room to spread exercises out.",con:"Needs five training days, and fatigue has to be managed.",mus:"Everything about evenly. Chest, back and legs each get a broad day and a focused day.",best:"Overall hypertrophy, balanced aesthetics and intermediate lifters.",rec:"Moderate to high. Two rest days, with legs kept apart.",rcon:"Workouts land on different weekdays each week.",rmus:"Everything about evenly, with a broad day and a focused day for most muscles in each round.",d:"45 to 70 min"},
 fb:{n:"Full Body",sh:"Full Body",lifts:[1,2,3],rot:[4,5,6],fr:"2 to 3 days a week",wk:["Full","","Full","","Full","",""],pro:"Each muscle is trained often, scheduling is flexible, and it takes fewer gym visits.",con:"Sessions can run longer, with less room to specialise in one muscle.",mus:"Whole-body growth, led by the big compound lifts.",best:"Beginners, busy people and anyone with few training days.",rec:"Low to moderate. Works best with a rest day between sessions.",rcon:"Your training weekdays change from week to week, and there is less room to specialise.",rrec:"Low to moderate. There is a rest day after every workout.",d:"45 to 75 min"},
 ul4:{n:"Upper / Lower – 4 days",sh:"Upper / Lower",lifts:[4],rot:[3,5,6],fr:"4 days a week",wk:["Upper","Lower","","Upper","Lower","",""],pro:"Balanced development, good recovery and a manageable week.",con:"Upper-body sessions can get long.",mus:"Upper and lower body equally, each twice a week.",best:"Steady hypertrophy, strength and balanced recovery.",rec:"Moderate. Three rest days a week.",rcon:"More planning: on most day counts the workouts shift from week to week.",rmus:"Upper and lower body equally.",d:"45 to 70 min"},
 ppl:{n:"Push / Pull / Legs",sh:"PPL",lifts:[3,6],rot:[4,5],fr:"3 or 6 days a week, or rotating over 4 to 5",wk:["Push","Pull","Legs","Push","Pull","Legs",""],pro:"Focused sessions that are easy to organise, with muscles that work together trained together.",con:"Six days is a big commitment. On three days, each muscle is trained only once a week.",rcon:"Workouts land on different weekdays each week.",mus:"Chest, shoulders and triceps, then back and biceps, then legs.",best:"Bodybuilding and focused muscle-group work.",rec:"High on 6 days. Low on 3 days.",d:"40 to 65 min"},
 ular:{n:"Upper / Lower + Arms & Weak Points – 5 days",sh:"Upper / Lower + Arms",lifts:[5],rot:[4,6],fr:"5 days a week",wk:["Upper","Lower","","Upper","Lower","Arms+",""],pro:"Balanced overall growth, plus a day for the muscles you choose to bring up.",con:"Arms and shoulders overlap with upper days, so fatigue needs care.",mus:"Arms, side and rear delts, and the priority muscles you pick next.",best:"Aesthetic bodybuilding, arms, shoulders and better proportions.",rec:"Moderate to high. The fifth day is mostly lighter isolation work.",rcon:"Workouts land on different weekdays each week, and arms and shoulders overlap with upper days.",d:"45 to 70 min"}
};
// the name without its usual day count when it runs on a different number of days
const sname=(k,n)=>k==="fb"&&n>3?"Full Body – every other day":SPL[k].lifts.includes(n)?SPL[k].n:SPL[k].n.replace(/ – \d days$/,"");
const SEQ={ulppl:["Upper","Lower","Push","Pull","Legs"],ul4:["Upper","Lower"],ppl:["Push","Pull","Legs"],ular:["Upper","Lower","Upper","Lower","Arms+"],fb:["Full"]};
// full body on 4 or more days means every other day, never back to back
const isAlt=a=>splitOf(a)==="fb"&&liftN(a)>3;
const isRot=(k,n)=>!SPL[k].lifts.includes(n)&&(SPL[k].rot||[]).includes(n);
// how the rotating version works on n days
function rotNote(k,n){if(k==="fb")return "Full body, rest, full body, rest, and so on. That’s 4 workouts one week and 3 the next, so the weekdays shift. Four different full-body workouts take turns. You pick which weekdays are available in a moment.";
  if(k==="ul4"&&n===6)return "Three upper and three lower workouts, alternating, so each muscle is trained three times a week with fewer sets each time.";
  return `${SEQ[k].map(x=>x==="Arms+"?"Arms & Weak Points":x).join(", ")} in order, over ${n} days. Each week starts where the last one stopped, so the days change from week to week.`}
const flowN=a=>Math.min(a.flow==="two"?2:a.flow==="one"?1:0,Math.max(0,(+a.days||4)-1)),liftN=a=>Math.max(1,Math.min(6,+a.days||4)-flowN(a));
const canDo=(s,n)=>!!SPL[s]&&(SPL[s].lifts.includes(n)||(SPL[s].rot||[]).includes(n));
const rowOf=w=>{const x=(w||[]).slice().sort((a,b)=>(a+6)%7-(b+6)%7);return x.length>1&&x.every((d,i)=>!i||((d-x[i-1])+7)%7===1)};
// how hard someone can push their recovery, from what the app already knows
function recovery(P){let r=0;if((P.sportDays||[]).length>=3)r--;if(P.goal==="fat")r--;if((+((P.body||{}).a||(meta().np||{}).a))>=50)r--;if(P.exp==="y3")r++;
  try{const s=K().st.days,v=Object.keys(s).sort().slice(-7).map(d=>window.HealthData.slept(s[d].s)).filter(x=>x>0);if(v.length>=4){const m=v.reduce((a,b)=>a+b,0)/v.length;if(m<390)r--;else if(m>=450)r++}}catch(e){}return r}
function recommend(a){const n=liftN(a),p=a.prio||[],rec=recovery(a),arms=p.some(x=>["shoulders","biceps","triceps"].includes(x)),isNew=a.exp==="new"||a.exp==="lt1",tight=a.wdays&&a.wdays.length===+a.days&&rowOf(a.wdays),s={};
  for(const k in SPL)if(canDo(k,n))s[k]=1;
  if(s.fb)s.fb+=n>3?.2:2+(isNew?1:0)-(tight&&n===3?2.2:0)-(n===3&&+a.len===30?.6:0);
  if(s.ul4)s.ul4+=n!==4?.35:2+(a.goal==="strength"?.3:0);
  if(s.ppl)s.ppl+=n===6?2:n===3?(a.exp==="y3"?.6:.3):.4;
  if(s.ulppl)s.ulppl+=n!==5?.3:1.5+(p.some(x=>!["shoulders","biceps","triceps"].includes(x))?.4:0)+(+a.len===45?.2:0);
  if(s.ular)s.ular+=n!==5?.3+(arms?.3:0):1.4+(arms?1:0)+(a.goal==="muscle"&&!isNew?.2:0)+(rec<0?.3:0)+((a.inj||[]).some(x=>x==="knees"||x==="back")?.3:0);
  const id=Object.keys(s).sort((x,y)=>s[y]-s[x])[0]||"fb",why={fb:n<3?`it trains everything in ${n===1?"one session":"two sessions"}`:"every muscle gets trained three times on three days",ul4:n===4?"four days gives two upper and two lower sessions with good recovery":"upper and lower days alternate, so back-to-back days work different muscles",ppl:n===6?"six days lets you train everything twice":n===3?"your days are back to back, so each one works different muscles":"it rotates across your days",ulppl:"five days trains everything about twice, with balanced recovery",ular:arms?`the fifth day goes to ${p.filter(x=>["shoulders","biceps","triceps"].includes(x)).join(" and ")}`:"the fifth day is lighter and easier to recover from"}[id];
  return {id,why,s}}
const plN=pl=>pl.rot?pl.rot.alt?4:pl.rot.n:pl.days.filter(d=>d.type!=="flow").length;
const splitOf=P=>P.split&&P.split!=="auto"&&canDo(P.split,liftN(P))?P.split:recommend(P).id;
function genPlan(P){
  const lift=liftN(P),flows=flowN(P),eq=P.equip||"gym",sp=splitOf(P),prio=(P.prio||[]).filter(x=>PRIO[x]),len=+P.len||60,rec=recovery(P);
  const keys={ulppl:lift===6?["u","l","pu","pl","lg2","ub","lc","pu2","pl2","lg"]:["u","l","pu","pl","lg2"],ul4:lift>4?["ua","la","ub","lb","uc","lc"]:["ua","la","ub","lb"],ular:lift===6?["ua","la","ub","lb","ar","uc","lc","ub","lb","ar"]:["ua","la","ub","lb","ar"],ppl:lift===3?["pu","pl","lg"]:["pu","pl","lg","pu2","pl2","lg2"],fb:lift>3?["fa","fb","fc","fd"]:["fa","fb","fc"].slice(0,lift)}[sp],alt=sp==="fb"&&lift>3?(P.avail&&P.avail.length>2?P.avail:[0,1,2,3,4,5,6]):null,rot=alt||keys.length>lift;
  const avoid=avoidSet(P),ok=x=>!flagsOf(x.n).some(t=>avoid.has(t)),pid="p"+Date.now().toString(36).slice(-5)+Math.random().toString(36).slice(2,5);
  const isNew=P.exp==="new",newish=isNew||P.exp==="lt1",str=P.goal==="strength",mob=P.goal==="mobility",floor=isNew||mob?2:newish||(P.health||[]).some(x=>x!=="none")?(P.health||[]).some(x=>x!=="none")?2:1:0;
  const used={},vol={},topM=new Set(prio.flatMap(x=>PRIO[x][0]));
  /* choosing an exercise */
  const score=(x,role,i)=>{const c=CAT[x.n];let s=c?{S:3,A:2.2,B:1.2}[c.t]+(c.v>0?.2:0):1.7;if(STRETCH.has(x.n))s+=.35;
    const st=["machine","cable","plate"].includes(x.kind);if(role==="main"&&str)s+=x.kind==="bb"?1.3:0;else if(st)s+=.3;
    if(newish)s+=x.kind==="bb"?-1:st?.4:0;if(rec<0&&x.kind==="bb"&&role!=="iso")s-=.5;if(role!=="iso"&&x.kind==="bw"&&eq==="gym")s-=.8;
    return s-(used[x.n]||0)*1.5-i*.02};
  const cands=pat=>(LIB[pat][eq]||LIB[pat].gym).filter(ok);
  /* sets and reps for its job */
  const setsFor_=(x,role,pat,extra)=>{const h=HOLD[x.n];if(h)return [["Set 1",...h],["Set 2",...h],...(extra?[["Set 3",...h]]:[])];
    const R=(l,...r)=>{const o=r.slice(0,l.length).map((v,i)=>[l[i],...v]);return o},two=["Working","Last"];let o;
    if(x.kind==="bw"&&!x.inc)o=role==="iso"?R(two,[10,20],[10,20]):R(["Set 1","Set 2"],[6,15],[6,15]);
    else if(role!=="iso"){const heavy=x.kind==="bb"||x.kind==="plate"&&role==="main";
      if(newish||mob)o=R(["Set 1","Set 2"],[8,12],[8,12]);else if(str&&role==="main")o=R(["Top","Back-off"],[4,6],[6,8]);else o=heavy?R(["Top","Back-off"],[6,8],[8,12]):R(["Top","Back-off"],[6,10],[10,12])}
    else if(pat==="sideDelt"||pat==="rearDelt")o=R(two,[10,15],[12,20]);
    else if(pat==="core")o=R(two,[10,15],[12,15]);
    else if(pat==="calves"&&/Seated/.test(x.n))o=R(two,[12,15],[15,20]);
    else o=R(two,[10,12],[12,15]);
    if(extra){if(o[1][0]==="Last")o.splice(1,0,["Working",...o[1].slice(1)]);else o.push([o[1][0]==="Set 2"?"Set 3":"Back-off",...o[1].slice(1)])}return o};
  const restOf=(role,x,pat)=>{const q=len<=45?-30:0;return role==="main"?(newish?150:180)+q:role==="comp"?150+q:["sideDelt","rearDelt","core","biceps","triceps"].includes(pat)?len<=30?60:90:len<=30?75:x.kind==="bw"?90:105};
  // rep time, rest and walking to the next station
  const mins=ex=>Math.round(6+ex.reduce((t,e)=>t+e.sets.length*(40+e.rest)/60+1.2-e.rest/120,0));
  const mk=(pat0,role,here,extra)=>{let pat=pat0,l=cands(pat);if(!l.length)for(const y of (SUBS[pat]||[]))if(cands(y).length){pat=y;l=cands(y);break}
    l=l.filter(x=>!here.has(x.n));if(!l.length)return null; // nothing safe, or already in today: leave it out
    const x=l.map((x,i)=>[x,score(x,role,i)]).sort((a,b)=>b[1]-a[1])[0][0];here.add(x.n);used[x.n]=(used[x.n]||0)+1;
    const c=CAT[x.n],own=CLASSIC.flatMap(d=>d.ex).find(e=>e.name===x.n),h=HOLD[x.n];
    return {pat,role,name:x.n,tx:tx(x),m:x.m,...(x.m2?{m2:x.m2}:{}),rest:restOf(role,x,pat),sets:setsFor_(x,role,pat,extra),kind:x.kind,inc:c?c.inc:x.inc||1,cue:x.cue+(h?" Count seconds as reps.":""),...(role==="iso"?{iso:1}:{}),...(role==="iso"&&!["machine","cable"].includes(x.kind)?{nf:1}:{}),...(x.kind==="bw"&&!x.inc?{bw:1}:{}),
      alts:sortAlts([...new Set([...cands(pat).filter(y=>y.n!==x.n).map(y=>y.n),...(eq==="gym"&&own?own.alts.filter(n=>safe(n,P)):[])])]).slice(0,7)}};
  const load=ex=>{const v={};ex.forEach(e=>{v[e.m]=(v[e.m]||0)+e.sets.length;if(e.m2)v[e.m2]=(v[e.m2]||0)+e.sets.length/2});return v};
  const capOf=m=>((topM.has(m)?14:10)+(rec>0?2:rec<0?-2:0)-(newish?2:0))*keys.length/(alt?3.5:lift); // a week's sets, scaled to the whole rotation
  const make=(key,i)=>{let T=DAYT[key],slots;
    if(key==="ar"){ // the fifth day: the chosen muscles first, then arms and delts to fill the time
      const first=(prio.length===1?PRIO[prio[0]][1]:prio.flatMap(p=>p==="shoulders"?PRIO[p][1]:[PRIO[p][1][0]])).map(x=>[x,["vPull","incPush","upBack","lunge","quad","hinge","glute"].includes(x)?"comp":"iso",1]);
      slots=[...first,["biceps","iso"],["triceps","iso"],["sideDelt","iso"],["biceps","iso"],["triceps","iso"],["rearDelt","iso"]];T={n:"Arms & weak points",c:["Arms","& WP"],fits:UP.concat(LO)}}
    else{slots=T.s.map(x=>x.slice());
      prio.filter(p=>T.fits.includes(p)).reverse().forEach(p=>{const ps=p==="shoulders"?(key[0]==="p"&&key[1]==="l"?["rearDelt"]:key[0]==="p"?["sideDelt"]:["sideDelt","rearDelt"]):PRIO[p][1],iso=ps[0],at=slots.findIndex(x=>x[0]===iso);
        if(at>=0){const x=slots.splice(at,1)[0];slots.splice(key[0]==="f"?2:Math.min(2,slots.length),0,[x[0],x[1],1])}else slots.splice(2,0,[iso,iso==="glute"?"comp":"iso",1])});
      if(str&&key!=="lb"&&["ub","pu","u"].includes(key)&&!avoid.has("ohp"))slots.splice(2,0,["vPush","comp"])}
    const here=new Set(),ex=[];let given=0;
    slots.forEach(([pat,role,pr])=>{if(ex.length>=(key==="ar"?7:8))return;const extra=pr&&given<(len>=60?2:1)&&rec>=0&&!isNew&&len>=45;const e=mk(pat,role,here,extra);if(!e)return;const lim=capOf(e.m);
      if(ex.length>=3&&(vol[e.m]||0)+e.sets.length>lim*(pr?1.25:1)){here.delete(e.name);used[e.name]--;return}if(extra)given++;if(pr)e.pr=1;vol[e.m]=(vol[e.m]||0)+e.sets.length;ex.push(e)});
    // too long for the time available: the least important work goes first, never the two main lifts or a chosen muscle
    while(mins(ex)>len*1.08&&ex.length>3){let j=-1;for(let k=ex.length-1;k>1;k--)if(!ex[k].pr){j=k;break}if(j<0)j=ex.length-1;const x=ex.splice(j,1)[0];vol[x.m]-=x.sets.length;used[x.name]--}
    const v=load(ex),low=(v.quads||0)+(v.hams||0)+(v.glutes||0)>=4&&!["u","p","a"].includes(key[0]);
    ex.forEach((e,j)=>{e.id=pid+"d"+i+"e"+j;delete e.pat;delete e.role;delete e.pr});
    const base=T.c[0]==="Full"?"":key==="ar"?"Arms & weak points":T.c[0],kb=k=>k==="ar"?"Arms":DAYT[k].c[0],same=keys.filter(k=>kb(k)===T.c[0]),ltr="ABCDEF"[keys.slice(0,i).filter(k=>kb(k)===T.c[0]).length];
    return {id:pid+"d"+i,name:!base?T.n:same.length>1?base+" "+ltr:base,card:!base||same.length<2?(key==="ar"?T.c:base?[T.c[0]]:T.c):[T.c[0],ltr],focus:[...new Set(ex.map(e=>e.m))].slice(0,3).map(mnm).join(" · "),ex,tpl:key,low,min:mins(ex)}};
  const sessions=keys.map(make);
  for(let f=0;f<flows;f++){const r=f===0?(len>=45?"pilFull":"pilCore"):"hips";sessions.push({id:pid+"f"+f,name:f===0?"Pilates":"Mobility",card:f===0?["Pilates"]:["Stretch"],focus:ROUTINES[r][1],ex:[],type:"flow",routine:r,min:routineMins(r)})}
  /* weekdays: only the days picked, keeping the same muscles and hard leg days apart, and legs off the day before sport */
  const days=lift+flows,wd=(P.wdays&&P.wdays.length===days?P.wdays:defaultDays(days)).slice().sort((a,b)=>((a+6)%7)-((b+6)%7)),sport=new Set(P.sportDays||[]),sched=["","","","","","",""];
  const clash=(a,b)=>{const x=load(a.ex),y=load(b.ex);let s=0;for(const m in x)if(y[m])s+=Math.min(x[m],y[m])*(["quads","hams","glutes","back","chest"].includes(m)?1.3:.8);return s+(a.low&&b.low?4:0)};
  let R=null;
  if(alt){const x=altWeeks(alt,mondayOf(new Date()),sessions.filter(s=>s.type==="flow").map(s=>s.id));R={n:x.n,n2:x.n2,len:keys.length,alt:alt.slice()};sched.splice(0,7,...x.s)}
  else if(rot){R={n:lift,len:keys.length};const sl=wd.slice();sessions.filter(s=>s.type==="flow").forEach(s=>{const i=sl.findIndex((d,k)=>k>0&&((d-sl[k-1])+7)%7===1);sched[sl.splice(i<0?sl.length-1:i,1)[0]]=s.id});sl.forEach((d,i)=>{sched[d]="r"+i})}
  else{const C=sessions.map(a=>sessions.map(b=>a===b?0:clash(a,b))),isP=s=>s.ex.slice(0,4).some(e=>topM.has(e.m));let best=null;
    permute(sessions.map((_,i)=>i)).forEach(pm=>{let sc=0;pm.forEach((si,k)=>{const s=sessions[si],d=wd[k],nx=pm[(k+1)%pm.length],gap=((wd[(k+1)%wd.length]-d)+7)%7||7,pg=((d-wd[(k-1+wd.length)%wd.length])+7)%7||7;
        if(pm.length>1)sc+=C[si][nx]*(gap===1?1:gap===2?.3:0);if(s.low&&sport.has((d+1)%7))sc+=6;if(s.low&&sport.has(d))sc+=3;if(s.type==="flow"&&gap===1&&pg===1)sc-=1;if(pg>1&&isP(s)&&s.type!=="flow")sc-=.4;sc+=Math.abs(si-k)*.12});
      if(!best||sc<best.sc)best={sc,pm}});
    const ord=best.pm.map(i=>sessions[i]);ord.forEach((s,k)=>{sched[wd[k]]=s.id});sessions.splice(0,sessions.length,...ord)}
  return {v:4,pid,made:Date.now(),days:sessions,sched,goal:P.goal,split:sp,prio,floor,...(R?{rot:R}:{})}}

/* ---- quiz ---- */
const GOALT={muscle:"building muscle",fat:"losing fat",strength:"getting stronger",fit:"feeling fitter",mobility:"moving better"};
const K=()=>window.HL&&window.HL._,lastKg=()=>{const e=D("body").e,k=Object.keys(e).sort().pop();return k?e[k]:null};
function ovl(id,label){let e=$("#"+id);if(!e){e=document.createElement("div");e.id=id;e.className="ovl";e.setAttribute("role","dialog");e.setAttribute("aria-modal","true");e.setAttribute("aria-label",label);e.innerHTML='<div class="ovlbox"></div>';document.body.append(e)}return e}
const openO=(id,l)=>{ovl(id,l).classList.add("on");document.body.style.overflow="hidden"},shutO=id=>{const e=$("#"+id);if(e)e.classList.remove("on");document.body.style.overflow=""};
function openQuiz(){const m=meta(),c=K()?K().cfg():{};closeSheet();
  qz={i:0,a:JSON.parse(JSON.stringify(m.profile||{}))};const a=qz.a,np=m.np||{};
  a.wake=c.wakeR||a.wake||"06:30";a.time=a.time||"07:00";if(!a.when&&m.profile&&m.profile.time)a.when="set";if(a.goal==="mobility"&&!a.flow)a.flow="two";a.body={w:lastKg()||"",h:np.h||"",a:np.a||"",sex:np.sex||""};qz.was={wake:c.wakeR||"",steps:a.steps,when:a.when,time:a.time};openS="";
  openO("quiz","Personal plan quiz");renderQuiz()}
function closeQuiz(){shutO("quiz");qz=null}
let openS="";const qList=()=>QZ.filter(q=>!q.when||q.when(qz.a)),box=()=>$("#quiz .ovlbox");
const qtop=(i,n)=>`<div class="qtop"><button class="btn sm ghost" data-q="back">${i?"‹ Back":"Close"}</button><div class="qbar"><span style="width:${i/n*100}%"></span></div><span class="mut" style="font-size:12px">${i<n?i+1+"/"+n:""}</span>${i?'<button class="btn sm ghost" data-q="quit" aria-label="Close the quiz">✕</button>':""}</div>`;
function renderQuiz(){
  const L=qList();if(qz.i>=L.length)return renderPreview();
  const q=L[qz.i],v=qz.a[q.id];let h=qtop(qz.i,L.length)+`<h2 class="qq">${esc(q.q)}</h2>${q.sub?`<p class="mut qs">${esc(q.sub)}</p>`:""}<div class="qbody">`;
  if(q.type==="one")h+=q.o.map(([k,l,d])=>`<button class="qopt" data-q="one" data-v="${k}" aria-pressed="${v===k}"><b>${esc(l)}</b>${d?`<span>${esc(d)}</span>`:""}</button>`).join("");
  else if(q.type==="many"){const s=new Set(v||[]);h+=q.o.map(([k,l])=>`<button class="qopt" data-q="many" data-v="${k}" aria-pressed="${s.has(k)}"><b>${esc(l)}</b></button>`).join("")}
  else if(q.type==="days"){const need=q.free?0:+qz.a.days,s=new Set(v&&(!need||v.length===need)?v:need?defaultDays(need):q.alt?[0,1,2,3,4,5,6]:[]);qz.a[q.id]=[...s];
    h+=`<div class="qdays">${[1,2,3,4,5,6,0].map(d=>`<button data-q="day" data-v="${d}" aria-pressed="${s.has(d)}">${DOWN[d]}</button>`).join("")}</div>${q.alt?`<div id="qalt">${altText([...s])}</div>`:""}${need?`<p class="mut" id="qneed" style="text-align:center">${s.size} of ${need} picked</p>`:""}`}
  else if(q.type==="split")h+=splitHTML();
  else if(q.type==="when")h+=whenHTML(v||q.def);
  else if(q.type==="time")h+=`<input id="qtime" type="time" class="qin" value="${esc(v||q.def)}" aria-label="${esc(q.q)}">`;
  else if(q.type==="text")h+=`<input id="qtext" type="text" class="qin" maxlength="24" autocomplete="given-name" placeholder="${esc(q.ph)}" value="${esc(v||"")}" aria-label="${esc(q.q)}">`;
  else if(q.type==="body"){const b=v||{};h+=`<div class="fgrid"><label class="field"><span>Weight (kg)</span><input id="qbw" inputmode="decimal" value="${esc(b.w||"")}"></label><label class="field"><span>Height (cm)</span><input id="qbh" inputmode="numeric" value="${esc(b.h||"")}"></label><label class="field"><span>Age</span><input id="qba" inputmode="numeric" value="${esc(b.a||"")}"></label><label class="field"><span>Sex</span><select id="qbs"><option value="">Prefer not to say</option><option value="m" ${b.sex==="m"?"selected":""}>Male</option><option value="f" ${b.sex==="f"?"selected":""}>Female</option></select></label></div>`}
  h+=`</div><button class="btn acc qnext" data-q="next">${q.opt?"Next (or skip)":q.type==="split"&&qz.a.split?"Choose this split":"Next"}</button>`;box().innerHTML=h;$("#quiz").scrollTop=0}
/* ---- the split question ---- */
const auto={n:"Recommend the best split for me"},REC='<em class="srec">Recommended for you</em>';
const wkRow=w=>`<div class="swk">${w.map((x,i)=>`<span class="${x?"on":""}"><i>${"MTWTFSS"[i]}</i>${x||"Rest"}</span>`).join("")}</div>`;
// what an example week looks like on the number of days this person has
function example(k,n){if(!isRot(k,n)&&(k!=="fb"||n===3)&&(k!=="ppl"||n===6))return SPL[k].wk;if(k==="fb"&&n>3)return ["Full","","Full","","Full","","Full"];const w=["","","","","","",""];defaultDays(n).slice(0,n).forEach((d,i)=>{w[(d+6)%7]=SEQ[k][i%SEQ[k].length]});if(n===1)return ["Full","","","","","",""];return w}
// only splits that work on the days from question 4. With Pilates days saved from an earlier quiz, the days left for lifting count too
const fits=(k,a)=>canDo(k,+a.days)||canDo(k,liftN(a));
function splitHTML(){const a=qz.a;if(a.split&&a.split!=="auto"&&!fits(a.split,a)){qz.gone=a.split;a.split=openS=""}else if(a.split)qz.gone="";
  const r=recommend(a),f=flowN(a),row=(l,v)=>`<dt>${l}</dt><dd>${esc(v)}</dd>`,note=t=>`<p class="snote" style="margin:0 0 8px">${t}</p>`;
  const pre=(qz.gone?note(`Your earlier choice, ${esc(SPL[qz.gone].n)}, doesn’t fit ${a.days} days, so please pick again.`):"")+(f?note(`Your saved answers include ${f} Pilates or mobility day${f>1?"s":""}, so splits for ${liftN(a)} lifting day${liftN(a)>1?"s":""} are shown too.`):"");
  const at=k=>canDo(k,liftN(a))?liftN(a):+a.days,all=Object.keys(SPL).filter(k=>fits(k,a)),R1=all.filter(k=>!isRot(k,at(k))),R2=all.filter(k=>isRot(k,at(k)));
  const cardOf=k=>{const x=SPL[k],n=at(k),rt=isRot(k,n),on=a.split===k,op=openS===k;return `<div class="scard ${on?"on":""}"><button class="qopt" data-q="split" data-v="${k}" aria-pressed="${on}" aria-expanded="${op}"><b>${esc(sname(k,n))}</b><span>${rt?k==="fb"?"4 then 3 workouts a week, always a rest day between":k==="ul4"&&n===6?"3 upper and 3 lower days a week":`Rotates over ${n} days a week`:`${n} lifting day${n>1?"s":""} a week`}${r.id===k?REC:""}</span></button>${op?`<div class="sinfo">${wkRow(example(k,n))}${rt?`<p class="snote">${esc(rotNote(k,n))}</p>`:""}<dl>${row("Advantages",x.pro)}${row("Disadvantages",rt?x.rcon||x.con:x.con)}${row("Muscle development",rt?x.rmus||x.mus:x.mus)}${row("Best for",x.best)}${row("Recovery",rt?x.rrec||"Depends on your days. Put rest days wherever you need them most.":x.rec)}${row("Session length",rt&&x.rd||x.d)}</dl></div>`:""}</div>`};
  return pre+R1.map(cardOf).join("")+(R2.length?`<h3 class="rhead">Rotating options</h3>${R2.map(cardOf).join("")}`:"")
   +`<div class="scard ${a.split==="auto"?"on":""}"><button class="qopt" data-q="split" data-v="auto" aria-pressed="${a.split==="auto"}"><b>${auto.n}</b><span>${a.split==="auto"?`From your answers so far: ${esc(sname(r.id,liftN(a)))}, because ${esc(r.why)}. It’s checked again once you’ve answered everything.`:"Chosen from your days, goal, experience, equipment and recovery."}</span></button></div>${all.length<5?`<p class="snote">Want a different split? Go back and change how many days you train.</p>`:""}`}
// a split that can't work with the days chosen: say why, and let the person decide what gives
function clash2(){const a=qz.a,k=a.split;if(!k||k==="auto"||canDo(k,liftN(a)))return "";const f=flowN(a),n=liftN(a),x=SPL[k],okN=x.lifts.concat(x.rot||[]).sort((a,b)=>a-b),need=okN.reduce((b,v)=>Math.abs(v-n)<Math.abs(b-n)?v:b),tot=need+f,alt=recommend(a).id;
  return `<div class="sclash" role="alert"><b>This one doesn’t fit your week yet.</b><p>${esc(x.sh)} works with ${okN.filter(v=>v>1).join(", ").replace(/, (\d)$/," or $1")} lifting days. You chose ${a.days} day${+a.days===1?"":"s"}${f?`, and ${f} of them ${f>1?"are":"is"} Pilates or mobility, which leaves ${n}`:""}.</p>${tot>=2&&tot<=6?`<button class="btn sm acc" data-q="fixdays" data-v="${tot}">Train ${tot} days a week instead</button>`:""}<button class="btn sm" data-q="fixsplit" data-v="${alt}">Use ${esc(sname(alt,n))}</button>${f&&canDo(k,+a.days)?`<button class="btn sm" data-q="fixflow">Keep the split, skip the Pilates days</button>`:""}</div>`}
function renderClash(){box().innerHTML=qtop(qz.i,qList().length)+`<h2 class="qq">One thing to sort out</h2><p class="mut qs">Nothing changes until you choose.</p><div class="scard on" style="padding:14px"><b>${esc(SPL[qz.a.split].n.replace(/ – \d days$/,""))}</b>${clash2()}</div>`;$("#quiz").scrollTop=0}
function whenHTML(v){const w=qz.a.when;return `<button class="qopt" data-q="when" data-v="set" aria-pressed="${w==="set"}"><b>Specific time</b><span>I train at about the same time</span></button>${w==="set"?`<div class="field" style="margin:4px 0 10px"><input id="qtime" type="time" class="qin" value="${esc(v)}" aria-label="Usual training time"></div>`:""}<button class="qopt" data-q="when" data-v="flex" aria-pressed="${w==="flex"}"><b>Flexible, it varies</b><span>Any time of day. Advice uses “before” and “after” your workout instead of clock times</span></button>`}
function quizCollect(){const q=qList()[qz.i],a=qz.a;
  if(q.type==="split"){if(!a.split){toast("Pick a split, or let the app recommend one");return false}}
  if(q.type==="when"){if(!a.when){toast("Pick one to continue");return false}if($("#qtime"))a.time=$("#qtime").value||q.def}
  if(q.type==="time")a[q.id]=$("#qtime").value||q.def;
  if(q.type==="text")a[q.id]=($("#qtext").value||"").trim().slice(0,24);
  if(q.type==="body"){const g=(id,lo,hi,n)=>{const t=$(id).value.trim();if(!t)return "";const v=num(t);if(v==null||v<lo||v>hi){toast(`Check your ${n}`);$(id).focus();return null}return v},w=g("#qbw",25,400,"weight"),h=w===null?null:g("#qbh",120,230,"height"),y=h===null?null:g("#qba",14,109,"age");if(w===null||h===null||y===null)return false;a.body={w,h,a:y,sex:$("#qbs").value}}
  if(q.type==="one"&&!a[q.id]){toast("Pick one to continue");return false}
  if(q.type==="many"&&!(a[q.id]||[]).length){toast("Pick at least one");return false}
  if(q.alt&&!altOk(a.avail)){toast("Leave enough days on for at least 3 workouts a week");return false}
  if(q.type==="days"&&!q.free&&(a[q.id]||[]).length!==+a.days){toast("Pick "+a.days+" days");return false}
  return true}
const clean=a=>({...a,prio:(a.prio||[]).filter(x=>x!=="none"),avoid:(a.avoid||[]).filter(x=>x!=="none"),inj:(a.inj||[]).filter(x=>x!=="none"),sportDays:(a.sport||[]).some(x=>x!=="none")?a.sportDays||[]:[]});
// every other day: both weeks of the fortnight, for the days that are free
const altOk=l=>{const x=altWeeks(l||[],monday(),[]);return x.n>2&&x.n2>2};
const altText=l=>{const x=altWeeks(l,monday(),[]),t=a=>[1,2,3,4,5,6,0].filter(d=>a[d]).map(d=>DOWN[d]).join(", ")||"none";return `<p class="snote" style="text-align:center">If you start on a Monday:<br><b>One week:</b> ${t(x.s)}<br><b>Next week:</b> ${t(x.sB)}</p>`};
const weekStrip=(pl,sp,st)=>{if(!pl.rot||!pl.rot.alt)return week7(pl,sp);const x=altWeeks(pl.rot.alt,st,pl.days.slice(pl.rot.len).map(d=>d.id));
  return `<div class="fsec">Week 1</div>${week7({...pl,sched:x.s},sp)}<div class="fsec">Week 2</div>${week7({...pl,sched:x.sB.map(v=>/^r\d$/.test(v)?"r"+(x.n+ +v[1])%pl.rot.len:v)},sp)}`};
const week7=(pl,sp)=>`<div class="sched" style="margin-bottom:12px">${[1,2,3,4,5,6,0].map(d=>{const v=pl.sched[d],x=pl.rot&&/^r\d$/.test(v)?pl.days[+v[1]]:pl.days.find(y=>y.id===v);return `<div class="sday ${x?"on":""}"><b>${DOWN[d]}</b><span>${(x?x.card:[(sp||[]).includes(d)?"Sport":"Rest"]).map(t=>`<i>${esc(t)}</i>`).join("")}</span></div>`}).join("")}</div>`;
const srT=e=>{const g=[];e.sets.forEach(x=>{const r=x[1]+"–"+x[2],l=g[g.length-1];if(l&&l[0]===r)l[1]++;else g.push([r,1])});return `${e.sets.length} sets: `+g.map(([r,n])=>`<span style="white-space:nowrap">${n>1&&g.length>1?n+" × ":""}${r}</span>`).join(", ")};
const dayRows=pl=>pl.days.map(d=>{const w=DOWN[pl.sched.indexOf(d.id)];return `<details class="pday"><summary><b>${w?w+" · ":""}${esc(d.name)}</b> <span class="mut">${esc(d.focus)} · ${d.type==="flow"?routineMins(d.routine)+" min":d.ex.length+" exercises"+(d.min?", about "+d.min+" min":"")}</span></summary>${d.type==="flow"?`<p class="mut">${ROUTINES[d.routine][2].map(k=>esc(MOVES[k][0])).join(" · ")}</p>`:`<ol>${d.ex.map(e=>`<li><span class="pex"><span>${esc(e.name)} <span class="mut">${srT(e)}</span></span>${tierTag(e.name)}</span></li>`).join("")}</ol>`}</details>`}).join("");
const monday=()=>mondayOf(new Date());
function renderPreview(){const P=clean(qz.a),L=qList().length,plan=qz.plan=genPlan(P),fl=(P.health||[]).filter(x=>x!=="none"),has=logged()>0,early=[1,2,3].includes(new Date().getDay()),c=K()?K().cfg():null;
  const also=[c&&P.wake&&P.wake!==qz.was.wake?"wake-up time":"",c&&+P.steps&&P.steps!==qz.was.steps?"step goal":""].filter(Boolean);
  const rc=recommend(P),bet=P.split!=="auto"&&rc.id!==plan.split&&rc.s[rc.id]-(rc.s[plan.split]||0)>=.5,X=SPL[plan.split],notes=[];
  if(plan.prio.length)notes.push(`Extra work for ${plan.prio.map(x=>mnm(x).toLowerCase()).join(", ")}.`);
  if(plan.rot&&plan.rot.alt)notes.push("You train every other day, with a rest day after each workout. Four full-body workouts take turns."+(plan.rot.alt.length<7?" Days you turned off are skipped.":""));
  else if(plan.rot)notes.push(`Your ${plan.rot.len} workouts rotate over ${plan.rot.n} lifting days, so each week starts where the last one stopped. Week 1 is shown.`);
  if(plan.floor)notes.push(`No set goes to failure. You keep at least ${plan.floor} clean rep${plan.floor>1?"s":""} in reserve.`);
  if(plan.split==="fb"&&!plan.rot&&liftN(P)>1&&rowOf(P.wdays))notes.push("Full-body days work best with a rest day between. Your days are back to back, so go easier on the second one.");
  if(P.exp==="new"&&liftN(P)>4)notes.push("You can grow well on 3 or 4 days at first. Drop a day any time it feels like too much.");
  box().innerHTML=qtop(L,L)+`<h2 class="qq">${P.name?esc(P.name)+", here’s":"Here’s"} your plan</h2><p class="mut qs">${plan.rot?plan.rot.alt?"Every other day":plan.rot.n+plan.days.length-plan.rot.len+" days a week":plan.days.length+" days a week"} for 12 weeks, built for ${GOALT[P.goal]||"you"}${P.equip==="home"?" at home":P.equip==="bw"?" with bodyweight":""}.</p><div class="ssum"><b>${esc(sname(plan.split,liftN(P)))}</b>${P.split==="auto"?`<span>Chosen because ${esc(rc.why)}.</span>`:""}${notes.map(x=>`<span>${esc(x)}</span>`).join("")}</div>${bet?`<div class="ssum"><span>With all your answers in, <b>${esc(sname(rc.id,liftN(P)))}</b> may suit you better, because ${esc(rc.why)}.</span><button class="btn sm" data-q="try" data-v="${rc.id}">See that plan</button></div>`:""}
   ${fl.length?`<div class="note dl">${fl.includes("chest")?"<b>Chest pain or dizziness during exercise needs a medical check before you train.</b>":"Because of what you ticked, please check with your doctor before starting."} Stop any exercise that doesn’t feel right.</div>`:""}
   <div id="qwk">${weekStrip(plan,P.sportDays,early?monday():addDays(monday(),7))}</div>${dayRows(plan)}<p class="mut" style="font-size:12.5px;margin:8px 2px">S, A and B are Jeff Nippard’s published tiers. ~ est. is this app’s own estimate, not his. Unranked means neither. Picks also weigh stretch, stability, equipment and your limits.</p>
   <label class="field" style="margin-top:12px"><span>Week 1 starts</span><select id="qstart"><option value="${monday()}" ${early?"selected":""}>This week, from Monday ${fmtD(monday())}</option><option value="${today()}">Today, ${fmtD(today())}</option><option value="${addDays(monday(),7)}" ${early?"":"selected"}>Next Monday, ${fmtD(addDays(monday(),7))}</option></select></label>
   <div class="note"><b>Your plan is fully customisable.</b> You can change your workout days, swap exercises, adjust sets and reps, and modify your training program at any time within the app. You’re not locked into this routine.</div>
   <button class="btn acc qnext" data-q="go">Start this plan</button><button class="btn" style="width:100%;margin-top:8px;min-height:46px" data-q="keep">Keep my current plan, just save my answers</button>
   <p class="mut" style="font-size:12.5px;text-align:center;margin-top:10px">${has?"Your current program is set aside with every workout in it, and you can go back to it. ":""}${also.length?`Also sets your ${also.join(" and ")}. `:""}Your calorie target doesn’t change. Not medical advice.</p>`;$("#quiz").scrollTop=0}
function saveProfile(a){const m=meta(),b=a.body||{};m.profile={...a,body:undefined};
  if(b.h||b.a||b.sex)m.np={...(m.np||{}),...(b.h?{h:b.h}:{}),...(b.a?{a:b.a}:{}),...(b.sex?{sex:b.sex}:{})};
  if(b.w&&!lastKg()){D("body").e[today()]=r1(+b.w);touch("body")}
  if(K()){const c=K().cfg(),min=K().t2m;
    if(a.wake&&(a.wake!==qz.was.wake||a.when!==qz.was.when||a.when==="set"&&a.time!==qz.was.time)){const u=min(a.wake),g=a.when==="flex"?0:min(a.time)-30,w=Math.min(u,g>0?g:u);c.wakeR=a.wake;c.wakeT=`${String(Math.floor(w/60)).padStart(2,"0")}:${String(w%60).padStart(2,"0")}`}
    if(+a.steps&&a.steps!==qz.was.steps){const st=K().st,t=today();for(const d in st.days)if(d<t&&st.days[d].st!=null&&!st.days[d].g)st.days[d].g=K().goalOf(d);c.goalT=c.goalR=+a.steps;if(st.days[t])st.days[t].g=+a.steps}
    K().save()}
  touch("meta")}
// Pilates days can leave too few lifting days for the chosen split, so that is checked before moving on
function forward(){const id=qList()[qz.i].id;if(id==="flow"&&clash2())return renderClash();if(id==="split")openS="";qz.i++;renderQuiz()}
document.addEventListener("click",e=>{const a=e.target.closest("[data-q]");if(!a||!qz)return;const k=a.dataset.q,L=qList();
  if(k==="quit"){closeQuiz();return}
  if(k==="back"){if(!qz.i)return closeQuiz();qz.i=Math.min(qz.i,L.length)-1;return renderQuiz()}
  if(k==="split"){const v=a.dataset.v,same=qz.a.split===v;openS=same&&openS===v?"":v;qz.a.split=v;const y=$("#quiz").scrollTop,top=a.getBoundingClientRect().top;renderQuiz();const b=document.querySelector(`#quiz [data-q="split"][data-v="${v}"]`);$("#quiz").scrollTop=y;$("#quiz").scrollTop+=b.getBoundingClientRect().top-Math.min(top,Math.max(90,top));return}
  if(k==="when"){if($("#qtime"))qz.a.time=$("#qtime").value||qz.a.time;qz.a.when=a.dataset.v;return renderQuiz()}
  if(k==="fixdays"||k==="fixsplit"||k==="fixflow"){const x=qz.a;if(k==="fixdays"){x.days=a.dataset.v;delete x.wdays;qz.i=qList().findIndex(q=>q.type==="days"&&q.id!=="sportDays");toast("Now pick your "+x.days+" days")}else if(k==="fixsplit"){x.split=a.dataset.v;qz.i++}else{x.flow="none";qz.i++}return renderQuiz()}
  if(k==="try"){qz.a.split=a.dataset.v;return renderPreview()}
  if(k==="one"){const at=qz.i;qz.a[L[at].id]=a.dataset.v;a.parentNode.querySelectorAll(".qopt").forEach(b=>b.setAttribute("aria-pressed",b===a));setTimeout(()=>{if(qz&&qz.i===at)forward()},180);return}
  if(k==="many"){const q=L[qz.i],v=a.dataset.v;let s=new Set(qz.a[q.id]||[]);if(v==="none")s=new Set(s.has("none")?[]:["none"]);else{s.delete("none");if(!s.has(v)&&q.max&&s.size>=q.max){toast(`Up to ${q.max}. Tap one to remove it first`);return}s.has(v)?s.delete(v):s.add(v)}qz.a[q.id]=[...s];a.parentNode.querySelectorAll(".qopt").forEach(b=>b.setAttribute("aria-pressed",s.has(b.dataset.v)));return}
  if(k==="day"){const q=L[qz.i],d=+a.dataset.v,s=new Set(qz.a[q.id]||[]);s.has(d)?s.delete(d):s.add(d);qz.a[q.id]=[...s];a.setAttribute("aria-pressed",s.has(d));const n=$("#qneed");if(n)n.textContent=s.size+" of "+qz.a.days+" picked";const t=$("#qalt");if(t)t.innerHTML=altText([...s]);return}
  if(k==="next"){if(!quizCollect())return;return forward()}
  if(k==="keep"){saveProfile(qz.a);closeQuiz();render();toast("Answers saved");return}
  if(k==="go"){const pl=qz.plan,st=$("#qstart").value;saveProfile(qz.a);closeQuiz();switchPlan(pl,st);render();scrollTo(0,0);toast("Your plan is ready");if(window.TRN)TRN.first()}});
document.addEventListener("change",e=>{if(e.target.id==="qstart"&&qz&&qz.plan)$("#qwk").innerHTML=weekStrip(qz.plan,clean(qz.a).sportDays,e.target.value)});
document.addEventListener("keydown",e=>{if(qz&&e.key==="Enter"&&e.target.closest("#quiz input")){e.preventDefault();$('#quiz [data-q="next"]').click()}});

/* ---- Program tab: Your plan ---- */
const clockT=t=>{const p=String(t||"").split(":").map(Number);return p.length===2?new Date(2026,0,1,p[0],p[1]).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}):""};
const lastClassic=()=>{const old=[...runs()].reverse().find(r=>!r.plan&&Object.keys(r.w).length);return old||null};
function card(){const m=meta(),pl=m.plan,P=m.profile||{};
  if(!pl)return `<div class="card" style="margin-bottom:12px"><h3 style="font-size:24px">Your plan</h3><p class="mut" style="margin:4px 0 10px;font-size:13.5px">You’re on the original 12-week program. A 2-minute quiz can build one around your goal, days, equipment, sport and sore spots. Your current program and workouts are kept.</p><button class="btn acc" data-pq="quiz">${m.profile?"Retake the quiz":"Take the quiz"}</button></div>`;
  const q=k=>{const x=(QZ.find(z=>z.id===k)||{}).o||[],v=P[k];return [].concat(v||[]).filter(y=>y!=="none").map(y=>(x.find(o=>o[0]===y)||[])[1]).filter(Boolean).join(", ")},row=(l,v)=>v?`<tr><td class="mut">${l}</td><td style="text-align:right">${esc(v)}</td></tr>`:"";
  return `<div class="card" style="margin-bottom:12px"><h3 style="font-size:24px">Your plan</h3><p class="mut" style="margin:4px 0 8px;font-size:13.5px">Made ${new Date(pl.made).toLocaleDateString(undefined,{day:"numeric",month:"long",year:"numeric"})} for ${GOALT[pl.goal]||"you"}, ${pl.rot&&pl.rot.alt?"training every other day":daysOf(1).length+" days a week"}. Changing it keeps everything you’ve logged.</p>
   <details class="tools" style="margin:0 0 8px"><summary>Summary</summary><div class="tb"><table>${row("Split",pl.split?sname(pl.split,plN(pl))+(pl.rot&&!pl.rot.alt?", rotating":""):"")}${row("Goal",q("goal"))}${row("Priority",(pl.prio||[]).map(mnm).join(", "))}${row("Experience",q("exp"))}${row("Session length",q("len"))}${row("Training time",P.when==="flex"?"Varies":P.when==="set"?clockT(P.time):"")}${row("Equipment",q("equip"))}${row("Avoiding",q("avoid"))}${row("Easier on",q("inj"))}${row("Sport",q("sport"))}</table>${dayRows({days:daysOf(curWeek()),sched:sched()})}</div></details>
   <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-pq="quiz">Retake the quiz</button><button class="btn ghost" data-pq="classic">Back to the original plan</button></div></div>`}
function banner(){const m=meta();if(m.profile||m.quizX||logged()||runs().length)return "";return `<div class="card" style="margin-bottom:12px;border-color:#3d5a2c"><b>Make this plan yours</b><p class="mut" style="margin:4px 0 10px;font-size:13.5px">A 2-minute quiz builds a plan around your goal, days and equipment. Or start with the original below.</p><div style="display:flex;gap:8px"><button class="btn acc sm" data-pq="quiz">Take the quiz</button><button class="btn sm ghost" data-pq="no">Not now</button></div></div>`}
document.addEventListener("click",e=>{const a=e.target.closest("[data-pq]");if(!a)return;const k=a.dataset.pq,old=lastClassic();
  if(k==="quiz")return openQuiz();
  if(k==="no"){meta().quizX=1;touch("meta");render();return}
  if(k==="classic"){sheet(`<h3>Back to the original plan?</h3><p>Your personal plan and its workouts are set aside, not deleted. Personal bests, weigh-ins, food and health data stay as they are.</p>${old?`<button class="btn acc" style="width:100%;min-height:48px" data-pq="resume">Pick up where I left off</button><button class="btn" style="width:100%;min-height:48px;margin-top:8px" data-pq="restart">Start it from week 1</button>`:`<button class="btn acc" style="width:100%;min-height:48px" data-pq="restart">Start the original plan</button>`}`);return}
  if(k==="resume"||k==="restart"){switchPlan(null,today(),k==="resume");closeSheet();render();scrollTo(0,0);toast("Original plan is back")}});

/* ---- follow-along player ---- */
let fp=null;
const side=s=>s.side?", "+s.side.toLowerCase()+" side":"";
function openFlow(key,mark){const steps=routineSteps(key);if(!steps.length)return;closeSheet();
  fp={key,steps,i:0,phase:"ready",end:Date.now()+5000,paused:null,mark,voice:!!meta().voice};unlockAudio();lock();openO("flow","Follow-along session");say(steps[0].n+side(steps[0]));renderFlow()}
function lock(){try{navigator.wakeLock&&navigator.wakeLock.request("screen").then(l=>{if(fp)fp.lock=l;else l.release()}).catch(()=>{})}catch(e){}}
document.addEventListener("visibilitychange",()=>{if(fp&&document.visibilityState==="visible")lock()});
function say(t){try{if(!fp||!fp.voice||!window.speechSynthesis)return;speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(t))}catch(e){}}
const fLeft=()=>fp.paused!=null?fp.paused:(fp.end-Date.now())/1000,ARC=2*Math.PI*88;
function renderFlow(){if(!fp)return;const s=fp.steps[fp.i],nx=fp.steps[fp.i+1],l=Math.max(0,fLeft()),dur=fp.phase==="ready"?5:s.s;
  $("#flow .ovlbox").innerHTML=`<div class="qtop"><button class="btn sm ghost" data-fl="close">Close</button><div class="qbar"><span style="width:${fp.i/fp.steps.length*100}%"></span></div><span class="mut" style="font-size:12px">${fp.i+1}/${fp.steps.length}</span></div><p class="mut" style="margin:4px 0 0;text-align:center;font-size:13px">${esc(ROUTINES[fp.key][0])}</p>
   <div class="fring2"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="88" stroke="var(--p3)" stroke-width="12" fill="none"/><circle id="flA" cx="100" cy="100" r="88" stroke="${fp.phase==="ready"?"var(--amb)":"var(--acc)"}" stroke-width="12" fill="none" stroke-linecap="round" stroke-dasharray="${ARC}" stroke-dashoffset="${ARC*(1-Math.min(1,l/dur))}" transform="rotate(-90 100 100)"/></svg><div><span class="mut">${fp.phase==="ready"?"Get ready":"Go"}</span><b id="flT">${Math.ceil(l)}</b></div></div>
   <h2 class="qq" style="text-align:center">${esc(s.n)}</h2><p style="text-align:center;font-weight:700;color:var(--blue);margin:2px 0 6px;min-height:22px">${s.side?s.side+" side":""}</p><p class="mut" style="text-align:center;max-width:34ch;margin:0 auto 14px;min-height:44px">${esc(s.c)}</p>
   <div class="flctl"><button class="btn" data-fl="prev" aria-label="Previous move">‹</button><button class="btn acc" data-fl="pause">${fp.paused!=null?"Resume":"Pause"}</button><button class="btn" data-fl="next" aria-label="Next move">›</button></div>
   <p class="mut" style="text-align:center;font-size:12.5px;margin-top:12px">${nx?"Next: "+esc(nx.n)+(nx.side?" ("+nx.side.toLowerCase()+")":""):"Last move"}</p><label class="mut" style="display:flex;gap:8px;justify-content:center;align-items:center;font-size:14px;min-height:44px"><input type="checkbox" id="flVoice" ${fp.voice?"checked":""}> Read moves aloud</label>`}
function go(i,sec){fp.i=i;fp.phase="ready";fp.end=Date.now()+sec*1000;fp.paused=null;say(fp.steps[i].n+side(fp.steps[i]));renderFlow()}
setInterval(()=>{if(!fp||fp.paused!=null)return;const l=fLeft();
  if(l<=0){if(fp.phase==="ready"){fp.phase="go";fp.end=Date.now()+fp.steps[fp.i].s*1000;ping(660);return renderFlow()}if(fp.i>=fp.steps.length-1)return finishFlow();ping(880);return go(fp.i+1,5)}
  const t=$("#flT"),c=$("#flA");if(t)t.textContent=Math.ceil(l);if(c)c.setAttribute("stroke-dashoffset",ARC*(1-Math.min(1,l/(fp.phase==="ready"?5:fp.steps[fp.i].s))))},200);
function ping(f){try{const ac=audio();if(!ac)return;const t0=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;o.connect(g);g.connect(ac.destination);g.gain.setValueAtTime(.0001,t0);g.gain.exponentialRampToValueAtTime(.25,t0+.02);g.gain.exponentialRampToValueAtTime(.0001,t0+.18);o.start(t0);o.stop(t0+.2)}catch(e){}}
function finishFlow(){const k=fp.key,mk=fp.mark;closeFlow();beep();if(mk){const s=S(mk.n,mk.day);if(!s.start||!s.fin)s.start=Date.now()-routineMins(k)*6e4;s.fin=Date.now();touch("w"+mk.n);render()}
  sheet(`<h3>Nice work</h3><p>${esc(ROUTINES[k][0])} done, about ${routineMins(k)} minutes.</p><button class="btn acc" style="width:100%;min-height:48px" data-act="close">Done</button>`);if(window.TRN)TRN.event("flow")}
function closeFlow(){if(fp&&fp.lock)try{fp.lock.release()}catch(e){}try{window.speechSynthesis&&speechSynthesis.cancel()}catch(e){}fp=null;shutO("flow")}
document.addEventListener("click",e=>{const f=e.target.closest("[data-flow]");if(f)return openFlow(f.dataset.flow,f.dataset.mark?{n:ui.week,day:ui.day}:null);
  const a=e.target.closest("[data-fl]");if(!a||!fp)return;const k=a.dataset.fl;
  if(k==="close")closeFlow();
  else if(k==="pause"){if(fp.paused!=null){fp.end=Date.now()+fp.paused*1000;fp.paused=null}else fp.paused=Math.max(0,fLeft());renderFlow()}
  else if(k==="next"){if(fp.i>=fp.steps.length-1)finishFlow();else go(fp.i+1,3)}
  else if(k==="prev")go(Math.max(0,fp.i-1),3)});
document.addEventListener("change",e=>{if(e.target.id==="flVoice"&&fp){fp.voice=e.target.checked;meta().voice=fp.voice;touch("meta");say("Voice on")}});
function flowDay(n,day,d){const s=S(n,day),r=ROUTINES[d.routine]||ROUTINES.hips,key=ROUTINES[d.routine]?d.routine:"hips",alt=["pilFull","pilCore","hips","morning"].filter(k=>k!==key);
  return `<section class="ex"><div class="exh"><div><h3>${esc(r[0])}</h3><div class="sub">${routineMins(key)} min · ${routineSteps(key).length} moves, timed for you</div></div></div><ol class="mut" style="font-size:13px;margin:10px 0;padding-left:20px">${r[2].map(k=>`<li>${esc(MOVES[k][0])}</li>`).join("")}</ol>
   <button class="btn acc" style="width:100%;min-height:52px;font-size:16px" data-flow="${key}" data-mark="1">${s.fin?"Do it again":"Start session"}</button>${s.fin?'<button class="btn ghost" style="width:100%;margin-top:6px" data-act="unfinish">Mark as not done</button>':""}<p class="mut" style="font-size:12.5px;margin:12px 0 4px">Or do this instead today:</p><div class="chips">${alt.map(k=>`<button class="chip" data-flow="${k}" data-mark="1">${esc(ROUTINES[k][0])} · ${routineMins(k)} min</button>`).join("")}</div></section>`}
const cool=d=>{const k=d.low?"coolLow":"coolUp";return `<button class="btn" style="width:100%;margin-bottom:8px;min-height:46px" data-flow="${k}">Cool-down stretch · ${routineMins(k)} min</button>`};
const library=()=>`<h3 class="blockh">Pilates & stretching</h3><div class="card">${Object.keys(ROUTINES).map(k=>`<button class="fres" data-flow="${k}"><span><b>${esc(ROUTINES[k][0])}</b><small>${esc(ROUTINES[k][1])}</small></span><span><b>${routineMins(k)}</b><small>min</small></span></button>`).join("")}</div>`;

const css=document.createElement("style");css.textContent=`.ovl{position:fixed;inset:0;z-index:45;background:var(--bg);display:none;overflow:auto;overscroll-behavior:contain}.ovl.on{display:block}.ovlbox{max-width:560px;margin:0 auto;padding:calc(12px + env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px)) calc(28px + env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px))}
.qtop{display:flex;align-items:center;gap:10px;margin-bottom:18px}.qtop .btn{min-height:40px}.qbar{flex:1;height:6px;background:var(--p3);border-radius:3px;overflow:hidden}.qbar span{display:block;height:100%;background:var(--acc);transition:width .25s}.qq{font-size:32px;line-height:1.05;margin:0 0 6px}.qs{margin:0 0 14px;font-size:14px}.qbody{margin:10px 0 18px}
.qopt{display:flex;flex-direction:column;gap:2px;width:100%;text-align:left;background:var(--p1);border:1px solid var(--line);border-radius:14px;padding:14px;margin:8px 0;min-height:56px}.qopt b{font-size:16px}.qopt span{font-size:13px;color:var(--mut)}.qopt[aria-pressed=true]{border-color:var(--acc);box-shadow:inset 0 0 0 1px var(--acc);background:var(--done)}
.scard{margin:8px 0;border-radius:14px}.scard .qopt{margin:0}.scard.on{border:1px solid var(--acc);background:var(--p1);overflow:hidden}.scard.on .qopt{border:0;border-radius:0;box-shadow:none}.srec{display:inline-block;font-style:normal;font-size:11.5px;font-weight:600;color:var(--acc2);border:1px solid #3d5a2c;border-radius:6px;padding:0 6px;margin-left:8px;white-space:nowrap}:root:not([data-theme=light]) .srec{color:var(--acc)}
.rhead{font-size:20px;margin:18px 2px 2px}.sinfo{padding:4px 14px 12px}.sinfo dl{margin:10px 0 0;font-size:13.5px;line-height:1.4}.sinfo dt{color:var(--mut);font-size:12px;margin-top:8px}.sinfo dd{margin:0}.snote{font-size:13px;color:var(--mut);margin:10px 0 0}.swk{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.swk span{background:var(--p2);border-radius:8px;padding:5px 0;text-align:center;font-size:clamp(9.5px,2.7vw,11.5px);color:var(--mut);white-space:nowrap}.swk span.on{background:var(--done);color:var(--ink);font-weight:600}.swk i{display:block;font-style:normal;font-weight:500;color:var(--mut);font-size:10.5px}
.sclash{margin:0 14px 14px;border-left:3px solid var(--amb);padding:2px 0 2px 12px;font-size:13.5px}.scard>.sclash{margin-top:10px}.sclash p{margin:4px 0 8px;color:var(--mut)}.sclash .btn{display:block;width:100%;margin-top:6px;min-height:42px;white-space:normal}.ssum{background:var(--p1);border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:0 0 10px;font-size:13.5px}.ssum>b{display:block;font-size:15px}.ssum>span{display:block;color:var(--mut);margin-top:3px}.ssum span b{color:var(--ink)}.ssum .btn{margin-top:8px}
.qdays{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;margin:10px 0}.qdays button{border:1px solid var(--line);background:var(--p1);border-radius:12px;height:54px;font-weight:700;font-size:clamp(12px,3.6vw,15px);padding:0}.qdays button[aria-pressed=true]{background:var(--acc);color:var(--accink);border-color:var(--acc)}
.ovl .qin{width:100%;height:56px;border:1px solid var(--line);background:var(--p1);border-radius:14px;padding:0 14px;font-size:20px;font-weight:600}.qnext{width:100%;min-height:54px;font-size:16px}
.pday{background:var(--p1);border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:6px 0}.pday summary{cursor:pointer;list-style:none;font-size:14px;min-height:24px}.pday summary::-webkit-details-marker{display:none}.pday ol{margin:8px 0 2px;padding-left:20px;font-size:13.5px}.pday li{margin:5px 0}.pex{display:flex;justify-content:space-between;gap:8px;align-items:center}
.fring2{position:relative;width:min(220px,58vw);aspect-ratio:1;margin:14px auto 10px}.fring2 svg{width:100%;height:100%}.fring2>div{position:absolute;inset:0;display:grid;place-content:center;text-align:center;line-height:1}.fring2 b{font:800 72px "Barlow Condensed",sans-serif}.fring2 span{font-size:13px}.flctl{display:grid;grid-template-columns:64px 1fr 64px;gap:10px}.flctl .btn{min-height:56px;font-size:18px}`;document.head.append(css);
window.PLAN={banner,card,cool,flowDay,library,cue,best,safe,MUS,openQuiz,openFlow,genPlan,mins:routineMins,name:k=>ROUTINES[k][0],split:pl=>({...SPL[pl.split],n:sname(pl.split,plN(pl))}),recommend,clockT,mnm,prioM:()=>((meta().plan||{}).prio||(meta().profile||{}).prio||[]).flatMap(x=>PRIO[x]?PRIO[x][0]:[]),busy:()=>!!(qz||fp)};
if(ui.tab==="train"||ui.tab==="plan")render();
})();
