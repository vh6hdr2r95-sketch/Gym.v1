/* Hypertrophy 12: the quiz, the plan it builds, and the follow-along stretching and Pilates player.
   The questions, exercise library, split templates and generator come from Mat's Hypertrophy 8 app. Here the plan runs on this app's
   own 12 weeks, exercise tiers, load suggestions and log. A plan is saved as docs.meta.plan; the answers as docs.meta.profile. */
(function(){
"use strict";
const {ui,$,esc,num,today,parseD,saveUI,r1,DAYS,CAT,CLASSIC,DOWN,addDays,fmtD,fmtKg,tierTag,catOf,sortAlts,runs,logged,audio}=window.H12;
const meta=()=>D("meta");let qz=null;
// Exercise options per movement pattern and equipment: [name, kind, kg step, muscle, secondary, cue, flags]
// flags: k=knee stress, b=lower-back stress, s=shoulder stress, w=wrist stress; avoid tags: sq barbell squat, dl deadlift, ohp overhead press, pu pull-up, lu lunge
const X=(n,kind,inc,m,m2,cue,f)=>({n,kind,inc,m,m2,cue,f:f||""});
const LIB={
 squat:{gym:[X("Hack squat","plate",5,"quads","glutes","2 s down, pause at the bottom, same depth every rep.","k"),X("45° leg press","plate",5,"quads","glutes","As deep as you can without the hips tucking."),X("Smith machine squat","bb",2.5,"quads","glutes","Feet slightly forward, sit straight down.","k"),X("Barbell back squat","bb",2.5,"quads","glutes","Brace hard, break at hips and knees together.","k b sq")],
  home:[X("Goblet squat","db",2,"quads","glutes","Elbows inside the knees, chest up, sit between the heels.","k"),X("Heel-elevated goblet squat","db",2,"quads","glutes","Heels on a plate or book, upright torso.","k")],
  bw:[X("Bodyweight squat (slow)","bw",0,"quads","glutes","3 s down, 1 s pause. Add a backpack when it gets easy.","k"),X("Wall sit","bw",0,"quads","","Thighs parallel, back flat on the wall. Log seconds as reps.")]},
 hinge:{gym:[X("Barbell Romanian deadlift","bb",5,"hams","glutes","Hips back, soft knees, neutral spine.","b dl"),X("Hip thrust","bb",5,"glutes","hams","Chin tucked, ribs down, squeeze at the top."),X("45° back extension","bw",2.5,"hams","glutes","Round slightly over the pad, drive hips into it.","b")],
  home:[X("Dumbbell Romanian deadlift","db",2,"hams","glutes","Slide the dumbbells down the thighs, hips back.","b dl"),X("Dumbbell hip thrust","db",2,"glutes","hams","Shoulders on the couch, pause at the top.")],
  bw:[X("Single-leg glute bridge","bw",0,"glutes","hams","Drive through the heel, hips level."),X("Single-leg hip hinge","bw",0,"hams","glutes","Reach the free leg back, keep hips square.","b")]},
 lunge:{gym:[X("Bulgarian split squat","db",2,"quads","glutes","Log your weaker leg. Front shin roughly vertical.","k lu"),X("Smith reverse lunge","bb",2.5,"glutes","quads","Long step back, drop the back knee straight down.","k lu"),X("Leg press, single leg","plate",5,"quads","glutes","Foot mid-plate, control the bottom.")],
  home:[X("Dumbbell reverse lunge","db",2,"glutes","quads","Step back, torso tall.","k lu"),X("Dumbbell step-up","db",2,"quads","glutes","Drive through the top foot, no push-off from below.","k")],
  bw:[X("Reverse lunge","bw",0,"glutes","quads","Slow down, light tap of the back knee.","k lu"),X("Step-up","bw",0,"quads","glutes","Knee-height box, control the way down.","k")]},
 quad:{gym:[X("45° leg press","plate",5,"quads","glutes","Feet lower on the plate for more quads."),X("Pendulum squat","plate",5,"quads","","Knees travel forward, stay upright.","k")],
  home:[X("Heel-elevated goblet squat","db",2,"quads","","Slow down, stay upright.","k"),X("Dumbbell split squat","db",2,"quads","glutes","Both feet planted, straight down.","k lu")],
  bw:[X("Split squat","bw",0,"quads","glutes","Slow 3 s lowering.","k lu"),X("Wall sit","bw",0,"quads","","Log seconds as reps.")]},
 quadIso:{gym:[X("Leg extension","machine",2.5,"quads","","Lean back, 1 s squeeze at the top.")],home:[X("Banded Spanish squat","bw",0,"quads","","Band behind the knees, sit back against it.")],bw:[X("Wall sit","bw",0,"quads","","Log seconds as reps.")]},
 hamCurl:{gym:[X("Seated leg curl","machine",2.5,"hams","","Lean forward for more stretch, 3 s up."),X("Lying leg curl","machine",2.5,"hams","","Hips pressed down, slow lowering.")],
  home:[X("Slider leg curl","bw",0,"hams","glutes","Towel on a smooth floor, hips up, pull heels in.")],bw:[X("Slider leg curl","bw",0,"hams","glutes","Towel on a smooth floor, hips up."),X("Nordic curl negative","bw",0,"hams","","Lower as slowly as you can, catch with your hands.","k")]},
 calves:{gym:[X("Standing calf raise","machine",5,"calves","","2 s pause in the stretch, no bouncing."),X("Seated calf raise","machine",2.5,"calves","","Full stretch, then onto the big toe.")],home:[X("Single-leg dumbbell calf raise","db",2,"calves","","Off a step, pause at the bottom.")],bw:[X("Single-leg calf raise on a step","bw",0,"calves","","Pause at the bottom.")]},
 adductor:{gym:[X("Hip adduction machine","machine",5,"adductors","","Lean forward slightly for more stretch.")],home:[X("Copenhagen plank (short lever)","bw",0,"adductors","abs","Knee on the bench, log seconds per side.")],bw:[X("Copenhagen plank (short lever)","bw",0,"adductors","abs","Knee on a chair, log seconds per side.")]},
 core:{gym:[X("Cable crunch","cable",2.5,"abs","","Ribs to hips, hips stay still."),X("Hanging leg raise","bw",0,"abs","","Curl the pelvis up, no swinging.")],home:[X("Dead bug","bw",0,"abs","","Lower back pressed down the whole time."),X("Reverse crunch","bw",0,"abs","","Roll the hips off the floor.")],bw:[X("Dead bug","bw",0,"abs","","Lower back pressed down."),X("Plank","bw",0,"abs","","Squeeze glutes, log seconds.")]},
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
 biceps:{gym:[X("Bayesian cable curl","cable",1.25,"biceps","","Face away from the cable, arm behind you."),X("Machine preacher curl","machine",2.5,"biceps","","Control the bottom."),X("Incline dumbbell curl","db",2,"biceps","","Arms hang behind you, weight per dumbbell."),X("EZ-bar curl","bb",2.5,"biceps","","No swinging."),X("Dumbbell hammer curl","db",2,"biceps","","Thumbs up, across the body.")],
  home:[X("Incline dumbbell curl","db",2,"biceps","","Weight per dumbbell."),X("Dumbbell hammer curl","db",2,"biceps","","Thumbs up."),X("Dumbbell curl","db",2,"biceps","","Twist the pinky up at the top.")],bw:[X("Band curl","bw",0,"biceps","","Stand on the band, elbows pinned.")]},
 triceps:{gym:[X("Overhead cable triceps extension","cable",2.5,"triceps","","Deep stretch behind the head."),X("Bar triceps pushdown","cable",2.5,"triceps","","Elbows pinned, full lockout."),X("Rope triceps pushdown","cable",2.5,"triceps","","Spread the rope at the bottom."),X("Barbell skull crusher","bb",2.5,"triceps","","Bar to the forehead, elbows in.","w")],
  home:[X("Overhead dumbbell extension","db",2,"triceps","","Both hands on one dumbbell."),X("Dumbbell skull crusher","db",1,"triceps","","Lower beside the head.")],bw:[X("Close-grip push-up","bw",0,"triceps","chest","Elbows tucked to the ribs.","w"),X("Band pressdown","bw",0,"triceps","","Band anchored high.")]}
};
// session templates: [pattern, role]
const TPL={
 ua:["Upper A","Chest & back",[["incPush","main"],["hPull","main"],["hPush","comp"],["vPull","comp"],["chestIso","iso"],["sideDelt","iso"],["biceps","fin"],["triceps","fin"]]],
 la:["Lower A","Quads · calves · abs",[["squat","main"],["hamCurl","iso"],["quad","comp"],["quadIso","iso"],["calves","iso"],["core","iso"]]],
 ub:["Upper B","Back & shoulders",[["vPull","main"],["vPush","main"],["upBack","comp"],["incPush","comp"],["rearDelt","iso"],["sideDelt","iso"],["biceps","fin"],["triceps","fin"]]],
 lb:["Lower B","Hamstrings & glutes",[["hinge","main"],["lunge","comp"],["hamCurl","iso"],["adductor","iso"],["calves","iso"],["quadIso","iso"]]],
 ar:["Arms & delts","Biceps · triceps · delts",[["sideDelt","iso"],["biceps","iso"],["triceps","iso"],["biceps","iso"],["triceps","iso"],["rearDelt","iso"],["biceps","iso"]]],
 fa:["Full body A","Squat · press · row",[["squat","main"],["hPush","main"],["hPull","comp"],["hamCurl","iso"],["sideDelt","iso"],["core","iso"],["biceps","fin"]]],
 fb:["Full body B","Hinge · incline · pulldown",[["hinge","main"],["incPush","comp"],["vPull","comp"],["lunge","comp"],["rearDelt","iso"],["triceps","fin"],["calves","iso"]]],
 fc:["Full body C","Legs · shoulders · back",[["quad","main"],["vPush","comp"],["upBack","comp"],["hamCurl","iso"],["chestIso","iso"],["sideDelt","iso"],["core","iso"]]],
 pu:["Push","Chest · shoulders · triceps",[["hPush","main"],["incPush","comp"],["vPush","comp"],["chestIso","iso"],["sideDelt","iso"],["triceps","iso"],["triceps","fin"]]],
 pl:["Pull","Back · rear delts · biceps",[["vPull","main"],["hPull","comp"],["upBack","comp"],["rearDelt","iso"],["biceps","iso"],["biceps","fin"]]],
 lg:["Legs","Quads · hams · glutes",[["squat","main"],["hinge","comp"],["quad","comp"],["hamCurl","iso"],["calves","iso"],["core","iso"]]]
};
const SUBS={lunge:["hinge","quad","hamCurl"],squat:["quad","hinge"],quad:["hinge","quadIso"],quadIso:["hamCurl"],hinge:["hamCurl"],vPush:["incPush","sideDelt"],hPush:["incPush","chestIso"],incPush:["chestIso"],vPull:["hPull","upBack"],triceps:["chestIso"],hPull:["upBack"]};
const LOWER=new Set(["la","lb","lg","fa","fb","fc"]);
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
 {id:"wdays",q:"Which days?",sub:"Pick exactly as many as you chose.",type:"days"},
 {id:"flow",q:"How much Pilates and stretching do you want?",type:"one",o:[["none","Just stretches after workouts","A short cool-down to follow at the end of each session"],["one","1 Pilates or mobility day a week","Swaps one training day for a mat session"],["two","2 Pilates or mobility days a week","Great for posture, core and tight hips"]]},
 {id:"len",q:"How long can each session be?",type:"one",o:[["30","30 minutes"],["45","45 minutes"],["60","60 minutes"],["75","75+ minutes"]]},
 {id:"time",q:"What time do you usually train?",type:"time",def:"07:00"},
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

/* ---- generator ---- */
const cap=s=>s?s[0].toUpperCase()+s.slice(1):"",MN={hams:"Hamstrings"},tx=x=>[x.m,x.m2].filter(Boolean).map(k=>MN[k]||cap(k)).join(" · ");
const CARDS={ua:["Upper","A"],la:["Lower","A"],ub:["Upper","B"],lb:["Lower","B"],ar:["Arms","& delts"],fa:["Full","body A"],fb:["Full","body B"],fc:["Full","body C"],pu:["Push"],pl:["Pull"],lg:["Legs"]};
const HOLD={"Wall sit":[30,45],"Plank":[30,45],"Copenhagen plank (short lever)":[15,30]};
function genPlan(P){
  const days=Math.max(2,Math.min(6,+P.days||4)),eq=P.equip||"gym";
  const want=P.flow==="two"?2:P.flow==="one"?1:0;
  const flows=Math.min(Math.max(want,P.goal==="mobility"?2:0),days-1),lift=days-flows;
  const split={1:["fa"],2:["fa","fb"],3:["fa","fb","fc"],4:["ua","la","ub","lb"],5:P.goal==="muscle"||P.goal==="fat"?["ua","la","ub","lb","ar"]:["ua","la","ub","lb","fc"],6:["pu","pl","lg","pu","pl","lg"]}[lift]||["fa","fb"];
  const avoid=avoidSet(P),ok=x=>!x.f.split(/\s+/).some(t=>t&&avoid.has(t));
  const used={},maxSlots={30:4,45:5,60:7,75:9}[+P.len||60]||7,pid="p"+Date.now().toString(36).slice(-5)+Math.random().toString(36).slice(2,5);
  const isNew=P.exp==="new"||P.exp==="lt1",str=P.goal==="strength",mob=P.goal==="mobility";
  const scheme=(role,kind)=>{const bw=kind==="bw";
    if(role==="main"){if(isNew||mob)return {sets:[["Set 1",8,12],["Set 2",8,12],...(isNew&&!mob?[["Set 3",8,12]]:[])],rest:150};
      return str?{sets:[["Top",4,6],["Back-off",6,8]],rest:180}:{sets:[["Top",6,8],["Back-off",10,12]],rest:180}}
    if(role==="comp")return {sets:[["Set 1",bw?10:str?6:8,bw?20:str?10:12],["Set 2",bw?10:str?6:8,bw?20:str?10:12]],rest:150};
    if(role==="fin")return {sets:[["Set 1",10,12],["Set 2",10,12]],rest:60,iso:1};
    return {sets:[["Set 1",bw?12:10,bw?20:15],["Set 2",bw?12:10,bw?20:15]],rest:90,iso:1}};
  // best tier first; exercises with no published or estimated tier keep the library's own order beside the A tier
  const tr=n=>({S:0,A:1,B:2}[catOf(n).t]??1),ranked=l=>l.map((x,i)=>[x,i]).sort((a,b)=>tr(a[0].n)-tr(b[0].n)||a[1]-b[1]).map(a=>a[0]);
  const mkDay=(key,i,dup)=>{
    const [name,focus,slots]=TPL[key],id=pid+"d"+i,here=new Set();
    const ex=slots.slice(0,maxSlots).map(([pat0,role],j)=>{let pat=pat0,all=LIB[pat][eq]||LIB[pat].gym,cand=all.filter(ok);
      // nothing safe for this movement: borrow a related one that is
      if(!cand.length)for(const alt of (SUBS[pat]||[])){const al=(LIB[alt][eq]||LIB[alt].gym).filter(ok);if(al.length){all=LIB[alt][eq]||LIB[alt].gym;cand=al;pat=alt;break}}
      // still nothing: leave the movement out rather than suggest something the person asked to avoid
      if(!cand.length)return null;
      const pool=ranked(cand);used[pat]=used[pat]||0;let pick=pool[used[pat]%pool.length];if(here.has(pick.n))pick=pool.find(x=>!here.has(x.n))||pick;used[pat]++;if(here.has(pick.n))return null;here.add(pick.n);
      const sc=scheme(role,pick.kind),c=CAT[pick.n],h=HOLD[pick.n],own=CLASSIC.flatMap(d=>d.ex).find(e=>e.name===pick.n);
      const alts=[...new Set([...cand.filter(x=>x.n!==pick.n).map(x=>x.n),...(eq==="gym"&&own?own.alts.filter(n=>safe(n,P)):[])])].slice(0,6);
      return {id:id+"e"+j,name:pick.n,tx:tx(pick),m:pick.m,...(pick.m2?{m2:pick.m2}:{}),rest:sc.rest,sets:h?sc.sets.map(x=>[x[0],...h]):sc.sets,kind:pick.kind,inc:c?c.inc:pick.inc||1,cue:(h?pick.cue+" Count seconds as reps.":pick.cue),...(sc.iso||role==="iso"?{iso:1}:{}),...(pick.kind==="bw"&&!pick.inc?{bw:1}:{}),alts};
    }).filter(Boolean);
    return {id,name:name+(dup?" 2":""),card:dup?[CARDS[key][0],"2"]:CARDS[key],focus,ex,tpl:key,low:LOWER.has(key)}};
  const seen={},sessions=split.map((k,i)=>{seen[k]=(seen[k]||0)+1;return mkDay(k,i,seen[k]>1&&lift===6)});
  for(let f=0;f<flows;f++){const r=f===0?(+P.len>=45?"pilFull":"pilCore"):"hips";sessions.push({id:pid+"f"+f,name:f===0?"Pilates":"Mobility",card:f===0?["Pilates"]:["Stretch"],focus:ROUTINES[r][1],ex:[],type:"flow",routine:r})}
  // put sessions on the chosen weekdays: avoid hard legs back to back or the day before sport
  const wd=(P.wdays&&P.wdays.length===days?P.wdays:defaultDays(days)).slice().sort((a,b)=>((a+6)%7)-((b+6)%7)),sport=new Set(P.sportDays||[]);let bst=null;
  permute(sessions.map((_,i)=>i)).forEach(pm=>{let sc=0;pm.forEach((si,pos)=>{const s=sessions[si],d=wd[pos],next=wd[(pos+1)%wd.length],gap=((next-d)+7)%7||7,nx=sessions[pm[(pos+1)%pm.length]];
      if(s.low&&nx&&nx.low&&gap===1)sc+=6;
      if(!s.low&&s.type!=="flow"&&nx&&!nx.low&&nx.type!=="flow"&&gap===1&&lift<6)sc+=1.5;
      if(s.low&&sport.has((d+1)%7))sc+=5;if(s.low&&sport.has(d))sc+=3;
      if(s.type==="flow"&&sport.has((d+1)%7))sc-=1;
      sc+=Math.abs(si-pos)*.15});
    if(!bst||sc<bst.sc)bst={sc,pm}});
  const sched=["","","","","","",""],list=bst.pm.map((si,pos)=>{sched[wd[pos]]=sessions[si].id;return sessions[si]});
  return {v:3,pid,made:Date.now(),days:list,sched,goal:P.goal}}

/* ---- quiz ---- */
const GOALT={muscle:"building muscle",fat:"losing fat",strength:"getting stronger",fit:"feeling fitter",mobility:"moving better"};
const K=()=>window.HL&&window.HL._,lastKg=()=>{const e=D("body").e,k=Object.keys(e).sort().pop();return k?e[k]:null};
function ovl(id,label){let e=$("#"+id);if(!e){e=document.createElement("div");e.id=id;e.className="ovl";e.setAttribute("role","dialog");e.setAttribute("aria-modal","true");e.setAttribute("aria-label",label);e.innerHTML='<div class="ovlbox"></div>';document.body.append(e)}return e}
const openO=(id,l)=>{ovl(id,l).classList.add("on");document.body.style.overflow="hidden"},shutO=id=>{const e=$("#"+id);if(e)e.classList.remove("on");document.body.style.overflow=""};
function openQuiz(){const m=meta(),c=K()?K().cfg():{};closeSheet();
  qz={i:0,a:JSON.parse(JSON.stringify(m.profile||{}))};const a=qz.a,np=m.np||{};
  a.wake=c.wakeR||a.wake||"06:30";a.time=a.time||"07:00";a.body={w:lastKg()||"",h:np.h||"",a:np.a||"",sex:np.sex||""};qz.was={wake:c.wakeR||"",steps:a.steps};
  openO("quiz","Personal plan quiz");renderQuiz()}
function closeQuiz(){shutO("quiz");qz=null}
const qList=()=>QZ.filter(q=>!q.when||q.when(qz.a)),box=()=>$("#quiz .ovlbox");
const qtop=(i,n)=>`<div class="qtop"><button class="btn sm ghost" data-q="back">${i?"‹ Back":"Close"}</button><div class="qbar"><span style="width:${i/n*100}%"></span></div><span class="mut" style="font-size:12px">${i<n?i+1+"/"+n:""}</span>${i?'<button class="btn sm ghost" data-q="quit" aria-label="Close the quiz">✕</button>':""}</div>`;
function renderQuiz(){
  const L=qList();if(qz.i>=L.length)return renderPreview();
  const q=L[qz.i],v=qz.a[q.id];let h=qtop(qz.i,L.length)+`<h2 class="qq">${esc(q.q)}</h2>${q.sub?`<p class="mut qs">${esc(q.sub)}</p>`:""}<div class="qbody">`;
  if(q.type==="one")h+=q.o.map(([k,l,d])=>`<button class="qopt" data-q="one" data-v="${k}" aria-pressed="${v===k}"><b>${esc(l)}</b>${d?`<span>${esc(d)}</span>`:""}</button>`).join("");
  else if(q.type==="many"){const s=new Set(v||[]);h+=q.o.map(([k,l])=>`<button class="qopt" data-q="many" data-v="${k}" aria-pressed="${s.has(k)}"><b>${esc(l)}</b></button>`).join("")}
  else if(q.type==="days"){const need=q.free?0:+qz.a.days,s=new Set(v&&(!need||v.length===need)?v:need?defaultDays(need):[]);qz.a[q.id]=[...s];
    h+=`<div class="qdays">${[1,2,3,4,5,6,0].map(d=>`<button data-q="day" data-v="${d}" aria-pressed="${s.has(d)}">${DOWN[d]}</button>`).join("")}</div>${need?`<p class="mut" id="qneed" style="text-align:center">${s.size} of ${need} picked</p>`:""}`}
  else if(q.type==="time")h+=`<input id="qtime" type="time" class="qin" value="${esc(v||q.def)}" aria-label="${esc(q.q)}">`;
  else if(q.type==="text")h+=`<input id="qtext" type="text" class="qin" maxlength="24" autocomplete="given-name" placeholder="${esc(q.ph)}" value="${esc(v||"")}" aria-label="${esc(q.q)}">`;
  else if(q.type==="body"){const b=v||{};h+=`<div class="fgrid"><label class="field"><span>Weight (kg)</span><input id="qbw" inputmode="decimal" value="${esc(b.w||"")}"></label><label class="field"><span>Height (cm)</span><input id="qbh" inputmode="numeric" value="${esc(b.h||"")}"></label><label class="field"><span>Age</span><input id="qba" inputmode="numeric" value="${esc(b.a||"")}"></label><label class="field"><span>Sex</span><select id="qbs"><option value="">Prefer not to say</option><option value="m" ${b.sex==="m"?"selected":""}>Male</option><option value="f" ${b.sex==="f"?"selected":""}>Female</option></select></label></div>`}
  h+=`</div><button class="btn acc qnext" data-q="next">${q.opt?"Next (or skip)":"Next"}</button>`;box().innerHTML=h;$("#quiz").scrollTop=0}
function quizCollect(){const q=qList()[qz.i],a=qz.a;
  if(q.type==="time")a[q.id]=$("#qtime").value||q.def;
  if(q.type==="text")a[q.id]=($("#qtext").value||"").trim().slice(0,24);
  if(q.type==="body"){const g=(id,lo,hi,n)=>{const t=$(id).value.trim();if(!t)return "";const v=num(t);if(v==null||v<lo||v>hi){toast(`Check your ${n}`);$(id).focus();return null}return v},w=g("#qbw",25,400,"weight"),h=w===null?null:g("#qbh",120,230,"height"),y=h===null?null:g("#qba",14,109,"age");if(w===null||h===null||y===null)return false;a.body={w,h,a:y,sex:$("#qbs").value}}
  if(q.type==="one"&&!a[q.id]){toast("Pick one to continue");return false}
  if(q.type==="many"&&!(a[q.id]||[]).length){toast("Pick at least one");return false}
  if(q.type==="days"&&!q.free&&(a[q.id]||[]).length!==+a.days){toast("Pick "+a.days+" days");return false}
  return true}
const clean=a=>({...a,avoid:(a.avoid||[]).filter(x=>x!=="none"),inj:(a.inj||[]).filter(x=>x!=="none"),sportDays:(a.sport||[]).some(x=>x!=="none")?a.sportDays||[]:[]});
const week7=(pl,sp)=>`<div class="sched" style="margin-bottom:12px">${[1,2,3,4,5,6,0].map(d=>{const x=pl.days.find(y=>y.id===pl.sched[d]);return `<div class="sday ${x?"on":""}"><b>${DOWN[d]}</b><span>${(x?x.card:[(sp||[]).includes(d)?"Sport":"Rest"]).map(t=>`<i>${esc(t)}</i>`).join("")}</span></div>`}).join("")}</div>`;
const dayRows=pl=>pl.days.map(d=>{const w=DOWN[pl.sched.indexOf(d.id)];return `<details class="pday"><summary><b>${w?w+" · ":""}${esc(d.name)}</b> <span class="mut">${esc(d.focus)} · ${d.type==="flow"?routineMins(d.routine)+" min":d.ex.length+" exercises"}</span></summary>${d.type==="flow"?`<p class="mut">${ROUTINES[d.routine][2].map(k=>esc(MOVES[k][0])).join(" · ")}</p>`:`<ol>${d.ex.map(e=>`<li><span class="pex"><span>${esc(e.name)} <span class="mut">${e.sets.length} × ${e.sets[0][1]}–${e.sets[e.sets.length-1][2]}</span></span>${CAT[e.name]?tierTag(e.name):""}</span></li>`).join("")}</ol>`}</details>`}).join("");
const monday=()=>mondayOf(new Date());
function renderPreview(){const P=clean(qz.a),L=qList().length,plan=qz.plan=genPlan(P),fl=(P.health||[]).filter(x=>x!=="none"),has=logged()>0,early=[1,2,3].includes(new Date().getDay()),c=K()?K().cfg():null;
  const also=[c&&P.wake&&P.wake!==qz.was.wake?"wake-up time":"",c&&+P.steps&&P.steps!==qz.was.steps?"step goal":""].filter(Boolean);
  box().innerHTML=qtop(L,L)+`<h2 class="qq">${P.name?esc(P.name)+", here’s":"Here’s"} your plan</h2><p class="mut qs">${plan.days.length} days a week for 12 weeks, built for ${GOALT[P.goal]||"you"}${P.equip==="home"?" at home":P.equip==="bw"?" with bodyweight":""}.</p>
   ${fl.length?`<div class="note dl">${fl.includes("chest")?"<b>Chest pain or dizziness during exercise needs a medical check before you train.</b>":"Because of what you ticked, please check with your doctor before starting."} Stop any exercise that doesn’t feel right.</div>`:""}
   ${week7(plan,P.sportDays)}${dayRows(plan)}<p class="mut" style="font-size:12.5px;margin:8px 2px">S, A and B are Jeff Nippard’s published tiers. ~ est. is this app’s estimate. Best tier first, then your equipment and limits.</p>
   <label class="field" style="margin-top:12px"><span>Week 1 starts</span><select id="qstart"><option value="${monday()}" ${early?"selected":""}>This week, from Monday ${fmtD(monday())}</option><option value="${today()}">Today, ${fmtD(today())}</option><option value="${addDays(monday(),7)}" ${early?"":"selected"}>Next Monday, ${fmtD(addDays(monday(),7))}</option></select></label>
   <button class="btn acc qnext" data-q="go">Start this plan</button><button class="btn" style="width:100%;margin-top:8px;min-height:46px" data-q="keep">Keep my current plan, just save my answers</button>
   <p class="mut" style="font-size:12.5px;text-align:center;margin-top:10px">${has?"Your current program is set aside with every workout in it, and you can go back to it. ":""}${also.length?`Also sets your ${also.join(" and ")}. `:""}Your calorie target doesn’t change. Not medical advice.</p>`;$("#quiz").scrollTop=0}
function saveProfile(a){const m=meta(),b=a.body||{};m.profile={...a,body:undefined};
  if(b.h||b.a||b.sex)m.np={...(m.np||{}),...(b.h?{h:b.h}:{}),...(b.a?{a:b.a}:{}),...(b.sex?{sex:b.sex}:{})};
  if(b.w&&!lastKg()){D("body").e[today()]=r1(+b.w);touch("body")}
  if(K()){const c=K().cfg(),min=K().t2m;
    if(a.wake&&a.wake!==qz.was.wake){const u=min(a.wake),g=min(a.time)-30,w=Math.min(u,g>0?g:u);c.wakeR=a.wake;c.wakeT=`${String(Math.floor(w/60)).padStart(2,"0")}:${String(w%60).padStart(2,"0")}`}
    if(+a.steps&&a.steps!==qz.was.steps){const st=K().st,t=today();for(const d in st.days)if(d<t&&st.days[d].st!=null&&!st.days[d].g)st.days[d].g=K().goalOf(d);c.goalT=c.goalR=+a.steps;if(st.days[t])st.days[t].g=+a.steps}
    K().save()}
  touch("meta")}
document.addEventListener("click",e=>{const a=e.target.closest("[data-q]");if(!a||!qz)return;const k=a.dataset.q,L=qList();
  if(k==="quit"){closeQuiz();return}
  if(k==="back"){if(!qz.i)return closeQuiz();qz.i=Math.min(qz.i,L.length)-1;return renderQuiz()}
  if(k==="one"){const at=qz.i;qz.a[L[at].id]=a.dataset.v;a.parentNode.querySelectorAll(".qopt").forEach(b=>b.setAttribute("aria-pressed",b===a));setTimeout(()=>{if(qz&&qz.i===at){qz.i++;renderQuiz()}},180);return}
  if(k==="many"){const q=L[qz.i],v=a.dataset.v;let s=new Set(qz.a[q.id]||[]);if(v==="none")s=new Set(s.has("none")?[]:["none"]);else{s.delete("none");s.has(v)?s.delete(v):s.add(v)}qz.a[q.id]=[...s];a.parentNode.querySelectorAll(".qopt").forEach(b=>b.setAttribute("aria-pressed",s.has(b.dataset.v)));return}
  if(k==="day"){const q=L[qz.i],d=+a.dataset.v,s=new Set(qz.a[q.id]||[]);s.has(d)?s.delete(d):s.add(d);qz.a[q.id]=[...s];a.setAttribute("aria-pressed",s.has(d));const n=$("#qneed");if(n)n.textContent=s.size+" of "+qz.a.days+" picked";return}
  if(k==="next"){if(!quizCollect())return;qz.i++;return renderQuiz()}
  if(k==="keep"){saveProfile(qz.a);closeQuiz();render();toast("Answers saved");return}
  if(k==="go"){const pl=qz.plan,st=$("#qstart").value;saveProfile(qz.a);closeQuiz();switchPlan(pl,st);render();scrollTo(0,0);toast("Your plan is ready");if(window.TRN)TRN.first()}});
document.addEventListener("keydown",e=>{if(qz&&e.key==="Enter"&&e.target.closest("#quiz input")){e.preventDefault();$('#quiz [data-q="next"]').click()}});

/* ---- Program tab: Your plan ---- */
const lastClassic=()=>{const old=[...runs()].reverse().find(r=>!r.plan&&Object.keys(r.w).length);return old||null};
function card(){const m=meta(),pl=m.plan,P=m.profile||{};
  if(!pl)return `<div class="card" style="margin-bottom:12px"><h3 style="font-size:24px">Your plan</h3><p class="mut" style="margin:4px 0 10px;font-size:13.5px">You’re on the original 12-week program. A 2-minute quiz can build one around your goal, days, equipment, sport and sore spots. Your current program and workouts are kept.</p><button class="btn acc" data-pq="quiz">${m.profile?"Retake the quiz":"Take the quiz"}</button></div>`;
  const q=k=>{const x=QZ.find(z=>z.id===k).o,v=P[k];return [].concat(v||[]).filter(y=>y!=="none").map(y=>(x.find(o=>o[0]===y)||[])[1]).filter(Boolean).join(", ")},row=(l,v)=>v?`<tr><td class="mut">${l}</td><td style="text-align:right">${esc(v)}</td></tr>`:"";
  return `<div class="card" style="margin-bottom:12px"><h3 style="font-size:24px">Your plan</h3><p class="mut" style="margin:4px 0 8px;font-size:13.5px">Made ${new Date(pl.made).toLocaleDateString(undefined,{day:"numeric",month:"long",year:"numeric"})} for ${GOALT[pl.goal]||"you"}, ${DAYS.length} days a week. Changing it keeps everything you’ve logged.</p>
   <details class="tools" style="margin:0 0 8px"><summary>Summary</summary><div class="tb"><table>${row("Goal",q("goal"))}${row("Experience",q("exp"))}${row("Session length",q("len"))}${row("Equipment",q("equip"))}${row("Avoiding",q("avoid"))}${row("Easier on",q("inj"))}${row("Sport",q("sport"))}</table>${dayRows({days:DAYS,sched:sched()})}</div></details>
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
.qdays{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;margin:10px 0}.qdays button{border:1px solid var(--line);background:var(--p1);border-radius:12px;height:54px;font-weight:700;font-size:clamp(12px,3.6vw,15px);padding:0}.qdays button[aria-pressed=true]{background:var(--acc);color:var(--accink);border-color:var(--acc)}
.ovl .qin{width:100%;height:56px;border:1px solid var(--line);background:var(--p1);border-radius:14px;padding:0 14px;font-size:20px;font-weight:600}.qnext{width:100%;min-height:54px;font-size:16px}
.pday{background:var(--p1);border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:6px 0}.pday summary{cursor:pointer;list-style:none;font-size:14px;min-height:24px}.pday summary::-webkit-details-marker{display:none}.pday ol{margin:8px 0 2px;padding-left:20px;font-size:13.5px}.pday li{margin:5px 0}.pex{display:flex;justify-content:space-between;gap:8px;align-items:center}
.fring2{position:relative;width:min(220px,58vw);aspect-ratio:1;margin:14px auto 10px}.fring2 svg{width:100%;height:100%}.fring2>div{position:absolute;inset:0;display:grid;place-content:center;text-align:center;line-height:1}.fring2 b{font:800 72px "Barlow Condensed",sans-serif}.fring2 span{font-size:13px}.flctl{display:grid;grid-template-columns:64px 1fr 64px;gap:10px}.flctl .btn{min-height:56px;font-size:18px}`;document.head.append(css);
window.PLAN={banner,card,cool,flowDay,library,cue,best,safe,MUS,openQuiz,openFlow,genPlan,mins:routineMins,name:k=>ROUTINES[k][0],busy:()=>!!(qz||fp)};
if(ui.tab==="train"||ui.tab==="plan")render();
})();
