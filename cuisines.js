/* Hypertrophy 12: sorts recipes by cuisine and decides which ones match your Cuisine Preferences.
   Websites label cuisines loosely, so a recipe's name and ingredients are checked first and the site's label second. */
(function(root){
"use strict";
// [id, name, broader group it belongs to]
const LIST=[["asian","Asian (general)"],["viet","Vietnamese","asian"],["chinese","Chinese","asian"],["japanese","Japanese","asian"],["korean","Korean","asian"],["thai","Thai","asian"],["taiwanese","Taiwanese","asian"],["indian","Indian","asian"],["malaysian","Malaysian","asian"],["indonesian","Indonesian","asian"],["filipino","Filipino","asian"],
 ["western","Western"],["american","American","western"],["italian","Italian","western"],["mexican","Mexican"],["mediterranean","Mediterranean"],["middle","Middle Eastern"],["greek","Greek","mediterranean"],["french","French","western"],["australian","Australian","western"],["fusion","Fusion"]];
const NAME={},PARENT={},IDS=LIST.map(x=>x[0]);LIST.forEach(([i,n,p])=>{NAME[i]=n;if(p)PARENT[i]=p});
const kids=id=>IDS.filter(x=>PARENT[x]===id);

const RX={
 viet:/vietnam|\bpho\b|b[aá]nh\b|nuoc (?:cham|mam)|bun cha|bún|goi cuon|rice paper roll|summer rolls?\b/,
 korean:/korea|bulgogi|galbi|kalbi|jjim|jjigae|kimchi|bibim|gochu|ssamjang|doenjang|japchae|jajang|\bmandu\b|[kg]imbap|bossam|tteok|yuk-?hoe|gyeran|ramyun|ramyeon|buldak|dakgalbi|[\uac00-\ud7a3]/,
 japanese:/japan|teriyaki|sushi|sashimi|\bramen\b|\budon\b|\bsoba\b|\bmiso\b|katsu|donburi|gyudon|oyakodon|onigiri|okonomiyaki|takoyaki|tempura|yakitori|yakisoba|\byaki\b|natto|ochazuke|chirashi|maguro|\bta(?:ta|da)ki\b|gyoza|tamagoyaki|hibachi|\w+ don\b(?!['’])/,
 chinese:/\bchin(?:a|ese)\b|s[zi]e?chuan|kung pao|general tso|sweet (?:and|&|n) sour|mapo|chow mein|lo mein|chop suey|wonton|dim sum|siu mai|shumai|char siu|xiao ?long|\bbao\b|congee|peking|hoisin|egg drop|hot (?:and|&) sour|orange (?:honey sriracha )?chicken|beef (?:and|&|with) broccoli|broccoli (?:and|&) beef|mongolian|(?<!burrito |mex |southwest |cheeseburger |pie |breakfast |veggie )egg ?rolls?\b|cantonese|hong kong|dan dan|cashew chicken|sesame chicken|moo shu|hot ?pot\b|雞|鍋/,
 thai:/\bthai\b|tom yum|tom kha|\bpad (?:see|kra|thai)|(?:green|red) curry|panang|massaman|\blarb\b|som tam/,
 taiwanese:/taiwan|gua bao|three[- ]cup|lu rou|hot star|bubble tea|\bboba\b/,
 indian:/\bindian?\b|tikka|masala|tandoori|(?<!peanut |sage |garlic |almond )butter chicken|korma|vindaloo|biryani|\bdh?aa?h?l\b|(?<!pizza on )\bnaan\b(?! pizza)|samosa|paneer|\bsaag\b|palak|\bchana\b|\baloo\b|\braita\b|madras|rogan josh|keema|jalfrezi|pakora|\bdosa\b/,
 malaysian:/malaysia|laksa|nasi lemak|rendang|roti canai|hainan|singapore|mee goreng|satay/,
 indonesian:/indones|nasi goreng|rendang|gado gado|sambal|satay|bakso|soto ayam|balinese/,
 filipino:/filipin|sinigang|sawsawan|lumpia|pancit|\bsisig\b|longganisa|halo[- ]halo|\bube\b/,
 asian:/\basian?\b|stir[- ]?fr(?:y|ied)|\bcurr(?:y|ied)\b|firecracker|bang bang|yum yum sauce|(?<!taco |burger |cheeseburger )lettuce wraps?|(?<!air[- ])fried (?:“|")?(?:cauliflower|quinoa)?(?:”|")? ?rice|(?:rice|peanut|ginger|soy sauce|glass) noodles?|\bpoke\b(?! ?cake)|cambodia|spring rolls?|potstickers?|dumplings? (?:soup|bowl)|soy[- ](?:ginger|glazed|braised|garlic)|ginger[- ]soy|sesame[- ]ginger|lemongrass/,
 mexican:/mexic|\btacos?\b|burritos?|enchilada|quesadilla|fajita|nachos?\b|tostada|tamale|carnitas|barbacoa|\btinga\b|pozole|salsa (?:verde|roja|recipe)|guacamole|\bqueso\b|tex-? ?mex|southwest|chipotle|carne asada|chicken mole|huevos|chilaquiles|elote|street corn|taquito|al pastor|churro|tortilla soup|chimichanga|chil[ei] con carne|green chil[ei]/,
 italian:/\bital(?:y|ian)|(?<!thai (?:shrimp|chicken) )\bpasta\b|lasagna|lasagne|spaghetti(?! squash)|linguin|\bpenne\b|fettuc|rigatoni|\bziti\b|\borzo\b|gnocchi|ravioli|tortellini|carbonara|bolognese|alfredo|marinara|parmigian|chicken parm\b|parmesan chicken|chicken parmesan|risotto|\bpesto\b|caprese|bruschetta|tuscan|minestrone|fagioli|piccata|marsala|cacciatore|scampi|primavera|\bpizzas?\b|calzone|stromboli|tiramisu|panna cotta|cannoli|gelato|focaccia|ciabatta|panini|margherita|braciole|tetrazzini|cioppino|marry me chicken|prosciutto/,
 greek:/\bgreek\b(?! yog)|\bgyros?\b|souvlaki|tzatziki|spanakopita|moussaka|stifado|pastitsio|htipiti|avgolemono/,
 mediterranean:/mediterran|paella|\bspanish\b|gazpacho|\btapas\b|\bfeta\b|branzino|halloumi/,
 middle:/middle east|shawarma|hummus|falafel|tahini|tabb?ou?l|kofta|\bkofte|doner|d[oö]ner|lebanese|\bturkish\b|persian|iranian|israeli|shakshuka|za['’]?atar|harissa|morocc|baba gan|fattoush|labneh|freekeh|halal cart|north african/,
 french:/\bfrench\b(?! toast| ?fr(?:y|ies)| vanilla| press| dip| bread pizza)|bourguignon|ratatouille|quiche|cr[eê]pes?\b|coq au|croque|ni[cç]oise|souffl|cassoulet|\bbisque\b|proven[cç]|br[uû]l[eé]e|\bp[aâ]t[eé](?![a-z])/,
 australian:/australia|\baussie\b|lamington|\banzac\b|vegemite|pavlova|\bmeat pie\b|sausage rolls?\b|barramundi|weet-?bix|tim tam|kangaroo|chicken parma\b/,
 american:/\bamerican\b|burgers?\b|\bbbq\b|barbecue|buffalo|mac (?:and|&|n|n['’]|['’]n['’]) ?cheese|macaroni|hot dogs?\b|sloppy joe|philly|cheesesteak|meatloaf|\bcajun\b|creole|jambalaya|gumbo|\branch\b|corn ?bread|pulled (?:pork|chicken)|\bwings\b|nuggets?\b|tenders\b|\btots\b|chowder|\bblt\b|copycat|mcdonald|starbucks|chick-?fil|big mac|crunchwrap|oreo|reese|s['’]mores|pop ?tarts?|rice krisp|cobbler|pumpkin pie|pecan pie|apple pie|key lime|snickerdoodle|brownies?\b|(?<!thai |sweet |red |green |garlic |lime |ginger |hot )\bchili\b(?! (?:lime|garlic|crisp|oil|sauce|flakes|con|crunch|chicken breast))|caesar salad|cobb salad|hash brown|(?<!japanese |korean )pancakes?\b|waffles?\b|french toast|bagels?\b/,
 europe:/\bbritish\b|shepherd|cottage pie|\birish\b|colcannon|\bpolish\b|ukrain|\bgerman\b|schnitzel|stroganoff|goulash|swedish|european|poutine|beef stew|kielbasa/,
 western:/\bbritish\b|shepherd|cottage pie|\birish\b|colcannon|\bpolish\b|ukrain|\bgerman\b|schnitzel|stroganoff|goulash|swedish|\brussian\b|european|poutine|beef stew|mash(?:ed)? |toastie|sandwich|pot roast|steak bites|roast(?:ed)? (?:beef|turkey|pork)|casserole|frittata|omelet|muffins?\b|cookies?\b|cheesecake|cupcakes?|\bcake|oatmeal|\boats\b|granola|smoothie|milkshake|\bshake\b|fudge|crumble|crisp\b|\bpie\b|parfait|chia pudding|avocado toast|scones?\b|energy (?:balls?|bites?)|protein (?:bars?|balls?|bites?)|donuts?|doughnuts?/
};
// foods from elsewhere that none of the choices describe
const ELSE=/caribbean|\bjerk\b|jamaica|plantain|mofongo|\bcuban?\b|puerto ric|peruvian|pollo a la brasa|brazil|moqueca|chimichurri|argentin|colombia|venezuel|arepa|\byucca\b|ethiopia|jollof|west african/;
const ASIA=IDS.filter(x=>x==="asian"||PARENT[x]==="asian");
// distinctive ingredients
const AS_ING=[/soy sauce|soya sauce|\btamari\b|coconut aminos/,/sesame (?:oil|seed)/,/fish sauce/,/oyster sauce/,/hoisin/,/rice (?:wine )?vinegar|mirin|\bsake\b|shaoxing|cooking wine/,/sriracha|gochu|sambal|chilli crisp/,/\bmiso\b|dashi|dasida|\bnori\b|kelp|seaweed/,/kimchi/,/\bcurry\b|garam masala|turmeric.*cumin|lemongrass/,/(?:fresh |ground |minced |grated )?ginger/,/\btofu\b|edamame|bok choy|pak choy|wombok|enoki|shiitake|daikon/,/rice noodle|vermicelli|udon|soba|ramen|glass noodle|wonton|rice paper/];
const MX_ING=[/tortilla/,/\bcumin\b/,/black beans?|pinto/,/jalape|chipotle|poblano|ancho/,/\bsalsa\b|pico de gallo|enchilada/,/cilantro|coriander/,/\blimes?\b/,/taco seasoning|fajita|cotija|queso|chil[ei] powder|chili powder/];
const MD_ING=[/olive oil/,/\bfeta\b/,/\bolives?\b(?! oil)|kalamata|capers/,/chickpea|garbanzo|cannellini|white beans?/,/lemon/,/eggplant|zucchini|artichoke/,/oregano|parsley|\bdill\b|\bmint\b|basil/,/tomato/,/couscous|farro|bulgur|orzo|freekeh/];
const REGION=[["korean",/gochu|dasida|doenjang|kimchi|ssamjang/],["thai",/thai (?:basil|chili|chilli|curry)|red curry paste|green curry paste/],["indian",/garam masala|tikka|\bghee\b|curry leaves/],["japanese",/\bmirin\b|dashi|\bmiso\b|\bnori\b|bonito|teriyaki/],["chinese",/shaoxing|hoisin|oyster sauce|five[- ]spice|chinkiang|sichuan/]];
const hits=(l,s)=>l.reduce((a,r)=>a+(r.test(s)?1:0),0);
const SITE=[[/fusion/,["fusion"]],[/vietnam/,["viet"]],[/chinese|mongolian/,["chinese"]],[/japan/,["japanese"]],[/korea/,["korean"]],[/thai/,["thai"]],[/taiwan/,["taiwanese"]],[/^india|\bindian/,["indian"]],[/malay|singap/,["malaysian"]],[/indones/,["indonesian"]],[/filipin/,["filipino"]],[/tex-?mex|mexic/,["mexican"]],[/italian/,["italian"]],[/greek/,["greek"]],[/spanish/,["mediterranean"]],[/middle east|leban|turk|morocc|persian|israel/,["middle"]],[/french/,["french"]],[/austral/,["australian"]],[/cajun|soul ?food|southern|hawaii/,["american"]],[/british|irish|polish|ukrain|eastern europ|german/,["western"]]];

function classify(r){
  // "… by Aussie Fitness" names the creator, not the food
  const nm=" "+String(r.name||"").normalize("NFC").toLowerCase().replace(/ by [^,(]*$/," ").replace(/[–—]/g,"-").replace(/ [-|] fit men cook.*$/," ")+" ",ing=(r.ing||[]).map(i=>i.t||"").join(" ; ").toLowerCase(),lab=(r.cuisine||[]).map(x=>String(x).toLowerCase()),out=new Set(),sweet=(r.cats||[]).includes("dessert")&&!(r.cats||[]).some(c=>/main|lunch|dinner/.test(c));
  const add=l=>l.forEach(x=>out.add(x)),other=ELSE.test(nm);
  IDS.forEach(id=>{if(id!=="western"&&RX[id]&&RX[id].test(nm))out.add(id)});
  if(RX.europe.test(nm)&&!other)out.add("western");
  // "Korean BBQ" is Korean, not American
  if(out.has("american")&&[...out].some(x=>ASIA.includes(x))&&/\bbbq\b|barbecue/.test(nm)&&!RX.american.test(nm.replace(/\bbbq\b|barbecue/g," ")))out.delete("american");
  if(/\badobo\b/.test(nm)&&/soy sauce/.test(ing)&&/vinegar/.test(ing)&&!/chipotle|adobo sauce/.test(ing))out.add("filipino");
  const a=hits(AS_ING,ing);if(!out.size&&/sriracha/.test(nm)&&a>=3)out.add("asian");
  const named=out.size>0,saysAsian=lab.some(x=>/asian/.test(x)),region=()=>{const f=REGION.filter(([,x])=>x.test(ing)).map(x=>x[0]);return f.length===1?f:["asian"]};
  const spec=[];lab.forEach(x=>SITE.forEach(([rx,t])=>{if(rx.test(x))t.forEach(y=>spec.includes(y)||spec.push(y))}));
  if(named){
    // the site's specific labels may add detail, but not contradict the name
    const asianName=[...out].some(x=>ASIA.includes(x));spec.forEach(x=>{if(ASIA.includes(x)===asianName||(x==="fusion"))out.add(x)});
    if(saysAsian&&!asianName&&a>=3&&!sweet)add(region());
  }else if(spec.length)add(spec);
  else if(!other){
    if(saysAsian&&a>=(/banhminseo/.test(r.source||"")?0:2)&&!sweet)add(region());
    else if(!lab.length&&r.source==="banhminseo"&&a>=2&&!sweet&&!RX.western.test(nm))add(region());
    else if(!lab.some(x=>/american|european|mediterr/.test(x))&&a>=4&&!sweet)add(region());
    else if(lab.some(x=>/latin/.test(x))){if(hits(MX_ING,ing)>=3)out.add("mexican")}
    else if(lab.some(x=>/mediterr/.test(x))&&!sweet&&hits(MD_ING,ing)>=3)out.add("mediterranean");
    else if(lab.some(x=>x==="american"))out.add("american");
    else if(RX.western.test(nm)||lab.some(x=>/european/.test(x))||(!lab.length||lab.some(x=>/international|mediterr/.test(x)))&&a<=1&&hits(MX_ING,ing)<4&&!/banhminseo/.test(r.source||""))out.add("western");
  }
  // a regional match makes the general one unnecessary
  if([...out].some(x=>PARENT[x]==="asian"))out.delete("asian");
  // Asian flavours in a non-Asian dish, or the other way round
  const f=new Set([...out].filter(x=>x!=="fusion").map(x=>ASIA.includes(x)?"a":x==="mexican"?"m":x==="middle"?"e":"w"));
  if(f.has("a")&&f.size>1||/\bfusion\b/.test(nm))out.add("fusion");
  return IDS.filter(x=>out.has(x));
}
const memo=new WeakMap();
// fix: your own correction for this recipe, if you've made one
function tags(r,fix){if(fix&&fix.length)return fix;let t=memo.get(r);if(!t){t=classify(r);memo.set(r,t)}return t}
// every cuisine the chosen ones cover: Asian brings in all the regional Asian cuisines, and so on
function expand(sel){const s=new Set(sel);sel.forEach(x=>kids(x).forEach(k=>s.add(k)));return s}
const API={LIST,IDS,NAME,PARENT,kids,classify,tags,expand,allowed:(t,set)=>t.some(x=>set.has(x))};
root.Cuisines=API;if(typeof module!=="undefined"&&module.exports)module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
