#!/usr/bin/env python3
"""Monthly cookbook updater for Hypertrophy 12. Standard library only: no paid APIs, no installs.

For every enabled source in sources.json it reads robots.txt, walks the sitemap, opens recipe pages it has not
seen (or that changed), and stores FACTS from the page's structured recipe data: name, creator, link, serves,
times, macros and ingredient amounts. It never stores a creator's written method; the app links to the original.

  python3 update-recipes.py                      full update
  python3 update-recipes.py --urls "https://…"   import specific pages
  python3 update-recipes.py --minutes 30         stop after 30 minutes (progress is kept)
  python3 update-recipes.py --selftest           offline check of the parsers
"""
import argparse, datetime as dt, gzip, html, json, os, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request, urllib.robotparser, xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.environ.get("GITHUB_REPOSITORY", "")
UA = "H12CookbookBot/1.0 (personal recipe index; monthly" + ("; +https://github.com/" + REPO if REPO else "") + ")"
TODAY = dt.date.today().isoformat()
P = lambda n: os.path.join(HERE, n)


def load(n, d=None):
    try:
        with open(P(n), encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return d


def save(n, o, indent=None):
    tmp = P(n) + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(o, f, ensure_ascii=False, indent=indent, separators=None if indent else (",", ":"))
    os.replace(tmp, P(n))


# ---------------------------------------------------------------- ingredient lines (same rules as meal-planner.js)
ING, ALIAS = {}, []


def set_ingredients(rows):
    ING.clear(); ALIAS.clear()
    for x in rows:
        ING[x["id"]] = x
        ALIAS.extend((a, x["id"], re.compile(r"(^|[^a-z0-9])" + re.escape(a) + r"(?=$|[^a-z0-9])")) for a in x["a"])
    ALIAS.sort(key=lambda t: -len(t[0]))


FR = {"¼": .25, "½": .5, "¾": .75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": .125, "⅜": .375, "⅝": .625, "⅞": .875, "⅕": .2}
UNITS = {}
for names, u, m in [("g gram grams gm", "g", 1), ("kg", "g", 1000), ("mg", "g", .001), ("oz ounce ounces", "g", 28.35), ("lb lbs pound pounds", "g", 453.6),
                    ("ml millilitre millilitres milliliters", "ml", 1), ("l litre liter", "ml", 1000), ("cup cups", "cup", 1), ("tbsp tbsps tablespoon tablespoons tbs", "tbsp", 1),
                    ("tsp tsps teaspoon teaspoons", "tsp", 1), ("scoop scoops", "scoop", 1), ("slice slices", "slice", 1), ("clove cloves", "clove", 1), ("can cans tin tins", "can", 1),
                    ("pinch dash", "pinch", 1), ("piece pieces", "piece", 1), ("pack packs package", "pack", 1), ("packet packets", "packet", 1), ("block blocks", "block", 1),
                    ("bunch bunches", "bunch", 1), ("stick sticks", "stick", 1), ("sheet sheets", "sheet", 1), ("cube cubes", "cube", 1), ("jar jars", "jar", 1), ("box boxes", "box", 1), ("link links", "link", 1)]:
    for n in names.split():
        UNITS[n] = (u, m)
NUM = r"(?:\d+\s+\d+\s*/\s*\d+|\d+\s*/\s*\d+|\d*\.\d+|\d+)"


def _val(x):
    m = re.match(r"^(?:(\d+)\s+)?(\d+)\s*/\s*(\d+)$", x.strip())
    if m:
        return (int(m[1] or 0) + int(m[2]) / int(m[3])) if int(m[3]) else 0
    return float(x)


def qty(s):
    s = re.sub(r"(\d)\s*([¼½¾⅓⅔⅛⅜⅝⅞⅕])", lambda m: str(int(m[1]) + FR[m[2]]), s)
    s = re.sub(r"[¼½¾⅓⅔⅛⅜⅝⅞⅕]", lambda m: str(FR[m[0]]), s)
    m = re.match(r"^\s*(?:about |approx\.? |~)?(" + NUM + r")(?:\s*(?:-|–|—|to)\s*(" + NUM + r"))?\s*(.*)$", s, re.I | re.S)
    if not m:
        return None, s.strip()
    q = _val(m[1])
    if m[2]:
        b = _val(m[2]); q = (q + b) / 2 if b > q else q
    return q, m[3].strip()


def unit_of(w):
    return UNITS.get(re.sub(r"\.$", "", w.lower())) or (("tbsp", 1) if w == "T" else None)


def match_name(t):
    t = " " + re.sub(r"\s+", " ", re.sub(r"[^a-z0-9%&+áéíñöü\- ]", " ", re.sub(r"[’']", "", t.lower()))) + " "
    for a, i, rx in ALIAS:
        if a in t and rx.search(t):
            return i
    return None


def to_grams(q, u, i):
    if q is None or not u:
        return None
    if u[0] == "g":
        return q * u[1]
    U = ING.get(i, {}).get("u", {})
    if u[0] == "ml":
        return q * u[1] * (U["cup"] / 240 if "cup" in U else U["tbsp"] / 15 if "tbsp" in U else 1)
    if u[0] in U:
        return q * U[u[0]]
    vol = {"cup": 240, "tbsp": 15, "tsp": 5}
    if u[0] in vol:
        for b in vol:
            if b in U:
                return q * U[b] * vol[u[0]] / vol[b]
    if u[0] == "pinch":
        return q * .3
    if u[0] in ("piece", "link") and "each" in U:
        return q * U["each"]
    return None


def parse_line(line):
    t = re.sub(r"\s+", " ", re.sub(r"^[\s\-•*▢☐·]+", "", line)).strip()
    if not t:
        return None
    q, rest = qty(t); name_side, g, est, u = t, None, False, None
    met = re.search(r"(\d+(?:\.\d+)?)\s*(kg|g|grams?|ml|l)\b", t, re.I)
    if q is not None:
        w = rest.split(" ")[0] if rest else ""
        u = unit_of(re.sub(r"[,()]", "", w)); name_side = rest[len(w):] if u else rest
        par = re.search(r"\(([^)]*?)(\d+(?:\.\d+)?)[\s-]*(oz|ounces?|g|grams?|ml|lb)\b[^)]*\)", t, re.I)
        if par and (not u or u[0] in ("can", "pack", "packet", "block", "bunch", "jar", "box", "piece", "link")):
            name_side = name_side.replace(par[0], " ")
            g = to_grams(float(par[2]), unit_of(par[3]), match_name(name_side) or match_name(t))
            if g is not None and not re.search("total", par[0], re.I):
                g *= q
            u = ("g", 1)
    bare = re.split(r"[,;]", re.sub(r"\([^)]*\)", " ", name_side))[0]
    i = next((x for x in (match_name(s) for s in (re.split(r"\s+or\s+", bare, flags=re.I)[0], bare, name_side, t)) if x), None)
    if g is None and met:
        g = to_grams(float(met[1]), unit_of(met[2]), i)
    if g is None and q is not None:
        U = ING.get(i, {}).get("u", {})
        if u:
            g = to_grams(q, u, i); est = u[0] != "g"
        elif "each" in U or "piece" in U:
            g = q * U.get("each", U.get("piece")); est = True
            if re.search(r"\bsmall\b", t, re.I): g *= .75
            if re.search(r"\bextra[- ]large\b", t, re.I): g *= 1.15
    o = {"t": t[:200], "id": i, "g": round(g, 1) if g is not None else None}
    if re.search(r"optional|to taste|for serving|garnish", t, re.I): o["opt"] = 1
    if est: o["est"] = 1
    return o


def calc(ing, servings):
    t = dict(k=0, p=0, c=0, f=0, fi=0); miss = []
    for i in ing:
        x = ING.get(i["id"])
        if x and i["g"] is not None:
            for k in t: t[k] += x[k] * i["g"] / 100
        elif not i.get("opt") and not (x and x["role"] == "free"):
            miss.append(i["t"])
    n = max(1, servings or 1)
    return {k: round(v / n, 1) for k, v in t.items()}, miss


# ---------------------------------------------------------------- reading a page
def walk(o, out):
    if isinstance(o, list):
        for x in o: walk(x, out)
    elif isinstance(o, dict):
        t = o.get("@type"); t = t if isinstance(t, list) else [t]
        if "Recipe" in t: out.append(o)
        for v in o.values():
            if isinstance(v, (dict, list)): walk(v, out)


def ld_recipes(page):
    out = []
    for m in re.finditer(r"<script[^>]*application/ld\+json[^>]*>(.*?)</script>", page, re.S | re.I):
        raw = m[1].strip()
        for t in (raw, html.unescape(raw), re.sub(r"[\x00-\x1f]", " ", raw)):
            try:
                walk(json.loads(t), out); break
            except ValueError:
                continue
    return out


def text(x):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", str(x or "")))).strip()


def wprm_card(page):
    """Fallback for WP Recipe Maker cards when a page has no JSON-LD."""
    if "wprm-recipe-ingredient" not in page: return None
    one = lambda c: (re.search(r'class="[^"]*\b' + c + r'\b[^"]*"[^>]*>(.*?)</', page, re.S) or [None, ""])[1]
    ing = [text(m[1]) for m in re.finditer(r'<li[^>]*class="[^"]*wprm-recipe-ingredient\b[^"]*"[^>]*>(.*?)</li>', page, re.S)]
    n = lambda c: text(one("wprm-recipe-" + c))
    return {"name": n("name"), "recipeIngredient": ing, "recipeYield": n("servings"), "author": n("author"),
            "nutrition": {"calories": n("nutrition-with-unit-calories") or n("calories"), "proteinContent": n("protein"), "carbohydrateContent": n("carbohydrates"), "fatContent": n("fat")}}


def number(x):
    m = re.search(r"\d+(?:\.\d+)?", str(x if x is not None else "").replace(",", ""))
    return float(m[0]) if m else None


def minutes(x):
    m = re.match(r"P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?", str(x or ""))
    v = (int(m[1] or 0) * 1440 + int(m[2] or 0) * 60 + int(m[3] or 0)) if m else 0
    return v or None


def listy(x):
    if not x: return []
    return [text(y) for y in x if text(y)] if isinstance(x, list) else [y.strip() for y in text(x).split(",") if y.strip()]


CATS = [("dessert", r"dessert|cheesecake|brownie|cookie|ice cream|creami|mousse|tiramisu|pudding|mug cake|cupcake|frosting|\bpie\b|cake\b|fudge|donut|sweet"), ("breakfast", r"breakfast|oat|pancake|waffle|french toast|granola|egg bite|brunch|porridge|bagel"),
        ("snack", r"snack|\bbars?\b|balls?\b|\bdips?\b|bites|appeti[sz]er|smoothie|shake|jerky|chips"), ("mealprep", r"meal[- ]?prep"), ("airfryer", r"air[- ]?fry"),
        ("fastfood", r"copycat|fast food|burger|pizza|nugget|mcdonald|chipotle|taco bell|kfc|big mac|fried chicken|crunchwrap")]
ASIAN = r"asian|korean|japanese|chinese|thai|vietnam|indonesia|malaysia|filipino|singapore|sichuan|teriyaki|gochujang|kimchi|bibimbap|ramen|sushi|kimbap|pho\b|banh mi|bulgogi|stir[- ]fry"
EQUIP = [("Air fryer", r"air[- ]?fry"), ("Slow cooker", r"slow cooker|crock ?pot"), ("Pressure cooker", r"instant pot|pressure cook"), ("Oven", r"\boven\b|\bbake[ds]?\b|sheet pan"), ("Microwave", r"microwave|mug cake"),
         ("Blender", r"blender|blend\b"), ("Ninja Creami", r"creami"), ("Grill", r"\bgrill"), ("Frying pan", r"skillet|frying pan|\bwok\b|saut[eé]"), ("No cook", r"no[- ]bake|overnight oats")]


def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:70]


def build(o, page, url, src, creators, lastmod=None):
    """Turn structured data into one database row, with every problem listed in flags."""
    name = text(o.get("name"))
    lines = o.get("recipeIngredient") or o.get("ingredients") or []
    lines = lines if isinstance(lines, list) else str(lines).split("\n")
    ing = [x for x in (parse_line(text(l)) for l in lines) if x]
    if not name or not ing: return None
    y = o.get("recipeYield"); y = y if isinstance(y, list) else [y]
    sv = next((v for v in (number(v) for v in y) if v), None)
    N = o.get("nutrition") or {}; N = N[0] if isinstance(N, list) and N else N if isinstance(N, dict) else {}
    k, p, c, f = (number(N.get(x)) for x in ("calories", "proteinContent", "carbohydrateContent", "fatContent"))
    if k and "kj" in str(N.get("calories")).lower() and "cal" not in str(N.get("calories")).lower(): k = round(k / 4.184)
    flags = []; cm, miss = calc(ing, sv or 1)
    if not sv: flags.append("servings not stated"); sv = 1
    if k and p is not None and c is not None and f is not None:
        src_m, e = "creator", 4 * p + 4 * c + 9 * f
        if k < 20 or abs(e - k) > max(60, .3 * k): flags.append("printed macros don't add up to the calories")
        elif not miss and cm["k"] and not .5 < cm["k"] / k < 1.9: flags.append("macros don't fit the ingredients or servings")
    else:
        k, p, c, f = cm["k"], cm["p"], cm["c"], cm["f"]; src_m = "estimated" if miss or any(i.get("est") for i in ing) else "calculated"
        if miss: flags.append("no printed macros and %d ingredient(s) not recognised" % len(miss))
        if k < 20 or k > 2500: flags.append("calculated calories look wrong")
    au = o.get("author"); au = au[0] if isinstance(au, list) and au else au
    au = text(au.get("name") if isinstance(au, dict) else au)
    im = o.get("image"); im = im[0] if isinstance(im, list) and im else im
    im = im.get("url") if isinstance(im, dict) else im
    cuisine = listy(o.get("recipeCuisine"))[:4]; rc = listy(o.get("recipeCategory"))
    hay = " ".join([name, url, " ".join(rc), " ".join(listy(o.get("keywords"))[:15])]).lower()
    cats = [a for a, rx in CATS if re.search(rx, name.lower() if a == "dessert" and re.search(r"dinner|lunch|main", " ".join(rc).lower()) else hay)]
    for a in ("breakfast", "lunch", "dinner", "snack", "dessert"):
        if any(a in x.lower() for x in rc) and a not in cats: cats.append(a)
    if not {"dessert", "snack", "breakfast"} & set(cats) or {"lunch", "dinner"} & set(cats) or any("main" in x.lower() for x in rc): cats.insert(0, "main")
    if re.search(ASIAN, hay + " " + " ".join(cuisine).lower()) and "Asian" not in cuisine: cuisine.append("Asian")
    pr, co = minutes(o.get("prepTime")), minutes(o.get("cookTime")); tot = minutes(o.get("totalTime")) or ((pr or 0) + (co or 0)) or None
    if tot and tot <= 20: cats.append("quick")
    ins = text(json.dumps(o.get("recipeInstructions") or "", ensure_ascii=False)).lower()
    eq = [a for a, rx in EQUIP if re.search(rx, name.lower() + " " + ins)]
    creator = next((x["id"] for x in creators if au and au.lower() in [z.lower() for z in x.get("authors", [])]), src.get("creator"))
    r = {"id": src["id"] + "-" + (slug(urllib.parse.unquote(urllib.parse.urlparse(url).path)) or slug(name)), "name": name[:120], "creator": creator, "author": au or None, "source": src["id"], "url": url,
         "image": im if isinstance(im, str) and im.startswith("http") else None, "published": str(o.get("datePublished") or "")[:10] or None, "updated": str(o.get("dateModified") or lastmod or "")[:10] or None,
         "added": TODAY, "checked": TODAY, "servings": sv, "prep": pr, "cook": co, "total": tot, "k": round(k), "p": round(p, 1), "c": round(c, 1), "f": round(f, 1), "fi": number(N.get("fiberContent")),
         "su": number(N.get("sugarContent")), "na": number(N.get("sodiumContent")), "macroSrc": src_m, "status": "review" if flags else "verified", "flags": flags, "cuisine": cuisine, "cats": list(dict.fromkeys(cats)), "equip": eq,
         "alg": sorted({a for i in ing if i["id"] for a in ING[i["id"]]["alg"]}), "ing": ing, "method": [], "methodAt": url}
    if "Oven" in eq and "dessert" in cats: r["baked"] = 1
    return r


def key(n):
    return " ".join(sorted(set(re.sub(r"[^a-z0-9 ]", " ", n.lower()).split()) - set("the a an of with and easy best recipe high protein healthy macro friendly low calorie my".split())))


def near(a, b):
    return key(a["name"]) == key(b["name"]) and abs(a["k"] - b["k"]) <= .12 * max(a["k"], b["k"], 1) and abs(a["p"] - b["p"]) <= 6


def merge(db, r, stat):
    """Add or correct a row. Existing ids, 'added' dates and hand-written methods always survive."""
    R = db["recipes"]; old = next((x for x in R if x["id"] == r["id"] or x["url"].rstrip("/") == r["url"].rstrip("/")), None)
    if old:
        keep = {k: old[k] for k in ("id", "added", "method", "methodAt", "note", "label", "altUrls") if old.get(k)}
        same = all(old.get(k) == r.get(k) for k in ("k", "p", "c", "f", "servings", "name")) and [i["t"] for i in old["ing"]] == [i["t"] for i in r["ing"]]
        if old.get("curated"):  # checked by hand: only take corrected numbers, keep the tidied wording
            if r["status"] == "verified" and r["macroSrc"] == "creator":
                old.update({k: r[k] for k in ("k", "p", "c", "f", "servings", "updated", "image") if r.get(k) is not None})
            old["checked"] = TODAY
        else:
            old.clear(); old.update({**r, **keep})
        stat["updated" if not same else "unchanged"] += 1
        return
    dup = next((x for x in R if near(x, r)), None)
    if dup:
        if r["url"] not in dup.setdefault("altUrls", []): dup["altUrls"].append(r["url"])
        stat["duplicates"] += 1; return
    R.append(r); stat["added"] += 1
    if r["status"] == "review": stat["review"] += 1


# ---------------------------------------------------------------- polite fetching
class Blocked(Exception): pass


ROBOTS, LAST = {}, {}


def get(url, delay=0, raw=False, limit=6_000_000):
    host = urllib.parse.urlparse(url).netloc
    wait = LAST.get(host, 0) + delay - time.time()
    if wait > 0: time.sleep(wait)
    LAST[host] = time.time()
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html,application/xml;q=0.9,*/*;q=0.5", "Accept-Encoding": "gzip"})
    with urllib.request.urlopen(req, timeout=30) as r:
        b = r.read(limit)
        if r.headers.get("Content-Encoding") == "gzip" or b[:2] == b"\x1f\x8b": b = gzip.decompress(b)
    return b if raw else b.decode("utf-8", "replace")


def robots(url):
    u = urllib.parse.urlparse(url); base = u.scheme + "://" + u.netloc
    if base not in ROBOTS:
        rp = urllib.robotparser.RobotFileParser()
        try: rp.parse(get(base + "/robots.txt").splitlines())
        except urllib.error.HTTPError as e: rp.parse([] if e.code in (404, 410) else ["User-agent: *", "Disallow: /"])
        ROBOTS[base] = rp
    return ROBOTS[base]


def allowed(url): return robots(url).can_fetch(UA, url)


def sitemap(url, depth=0, seen=None):
    seen = seen if seen is not None else set()
    if url in seen or depth > 3 or len(seen) > 80: return []
    seen.add(url); root = ET.fromstring(get(url, 1, raw=True)); out = []
    tag = lambda e: e.tag.rsplit("}", 1)[-1]
    for e in root:
        loc = next((c.text.strip() for c in e if tag(c) == "loc" and c.text), None); lm = next((c.text for c in e if tag(c) == "lastmod"), None)
        if not loc: continue
        if tag(root) == "sitemapindex":
            if not re.search(r"(category|tag|author|page|product|collection|web-story|image|video)[-_]?s?(itemap|_\d)", loc, re.I): out += sitemap(loc, depth + 1, seen)
        else: out.append((loc, (lm or "")[:10]))
    return out


def import_page(url, src, creators, db, stat, state, lastmod=""):
    """Returns 'recipe', 'none' or raises. Remembers pages without a recipe so they are not opened again."""
    if not allowed(url): raise Blocked("robots.txt does not allow this page")
    page = get(url, src.get("delay", 2)); rs = ld_recipes(page); o = max(rs, key=lambda x: len(x.get("recipeIngredient") or []), default=None) or wprm_card(page)
    r = build(o, page, url, src, creators, lastmod) if o else None
    state[url] = lastmod or TODAY
    if not r: return "none"
    merge(db, r, stat); state[url] += "R"; return "recipe"  # R = held a recipe, so it is read again if the row ever goes missing


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--urls", default=""); ap.add_argument("--minutes", type=float, default=300); ap.add_argument("--max", type=int, default=0, help="page limit per source, 0 = none"); ap.add_argument("--selftest", action="store_true")
    a = ap.parse_args(); set_ingredients(load("ingredients.json")["ingredients"])
    if a.selftest: return selftest()
    db = load("recipes.json"); creators = load("creators.json")["creators"]; reg = load("sources.json"); state = load("update-state.json", {})
    before = json.dumps(db["recipes"], sort_keys=True); end = time.time() + a.minutes * 60
    new = lambda: dict(added=0, updated=0, unchanged=0, duplicates=0, review=0, noRecipe=0, failed=0)
    stats = {}
    urls = re.findall(r"https?://[^\s,]+", a.urls)

    def write():
        db["recipes"].sort(key=lambda r: (r["added"], r["id"])); changed = json.dumps(db["recipes"], sort_keys=True) != before
        if changed: db["updated"] = TODAY; db["rev"] = REV + 1
        db["count"] = len(db["recipes"]); save("recipes.json", db); save("sources.json", reg, 1); save("update-state.json", state)
    REV = db.get("rev", 1)

    if urls:
        st = new(); res = []
        for u in urls:
            host = urllib.parse.urlparse(u).netloc.replace("www.", "")
            src = next((s for s in reg["sources"] if urllib.parse.urlparse(s["url"]).netloc.replace("www.", "") == host), None) or {"id": slug(host), "name": host, "creator": None}
            try:
                if src.get("mode") in ("link-only", "manual"): raise Blocked(src.get("note") or "this source can't be collected automatically")
                res.append((u, import_page(u, src, creators, db, st, state)))
            except Exception as e: res.append((u, "failed: %s" % e)); st["failed"] += 1
        for r in res: print(*r)
        reg["lastManualImport"] = {"date": TODAY, "results": [{"url": u, "result": r} for u, r in res]}; write(); return 0

    queue = {}; have = {u for r in db["recipes"] for u in [r["url"], *r.get("altUrls", [])]}
    for s in reg["sources"]:
        s["lastRun"] = TODAY
        if s.get("mode") != "auto": s["status"] = s.get("mode"); continue
        stats[s["id"]] = new()
        try:
            maps = s.get("sitemaps") or robots(s["url"]).site_maps() or [urllib.parse.urljoin(s["url"], "/sitemap_index.xml"), urllib.parse.urljoin(s["url"], "/sitemap.xml")]; pages, er = [], None
            for m in maps:
                try: pages += sitemap(m)
                except Exception as e: er = e
            if not pages: raise er or RuntimeError("no pages in the sitemap")
            inc, exc = re.compile(s.get("include") or "."), re.compile(s.get("exclude") or r"^$")
            todo = [(u, l) for u, l in dict(pages).items() if inc.search(u) and not exc.search(u) and (u not in state or l > state[u][:10] or state[u].endswith("R") and u not in have)]
            todo.sort(key=lambda x: x[1], reverse=True); queue[s["id"]] = todo[:a.max or None]; s["found"] = len(pages); print(s["id"], len(pages), "pages,", len(todo), "to read", flush=True)
        except Exception as e:
            s["status"] = "failed"; s["error"] = str(e)[:200]; print(s["id"], "FAILED", e, flush=True)
    by = {s["id"]: s for s in reg["sources"]}; streak = {}; n = 0
    while any(queue.values()) and time.time() < end:  # one page from each site in turn, so no site is hurried
        for sid in list(queue):
            if not queue[sid]: continue
            u, l = queue[sid].pop(0); n += 1
            try:
                if import_page(u, by[sid], creators, db, stats[sid], state, l) == "none": stats[sid]["noRecipe"] += 1
                streak[sid] = 0
            except Blocked: state[u] = l or TODAY
            except Exception as e:
                stats[sid]["failed"] += 1; streak[sid] = streak.get(sid, 0) + 1; by[sid]["error"] = "%s: %s" % (u, str(e)[:120])
                if streak[sid] >= 8: queue[sid] = []; by[sid]["status"] = "failed"; print(sid, "stopped after 8 errors in a row:", e, flush=True)
        if n % 60 < len(queue): write()
    for sid, st in stats.items():
        s = by[sid]
        if s.get("status") != "failed" or streak.get(sid, 0) < 8 and sid in queue:
            s["status"] = "partial" if queue.get(sid) else "ok"; s["lastOk"] = TODAY
            if not st["failed"]: s.pop("error", None)
        s["remaining"] = len(queue.get(sid, [])); s["last"] = st; s["recipes"] = sum(r["source"] == sid for r in db["recipes"]); print(sid, s["status"], st, flush=True)
    reg["lastRun"] = TODAY
    if any(by[x]["status"] in ("ok", "partial") for x in stats): reg["lastOk"] = TODAY
    write(); print("total recipes:", len(db["recipes"])); return 0


def selftest():
    ok = 0
    for line, i, g in [("1 1/2 lbs 90% lean ground beef", "beef_mince_lean", 680.4), ("3 tablespoons (66g) gochujang", "gochujang", 66), ("1 can (13.5 oz) light coconut milk", "coconut_milk_lt", 382.7), ("½ cup rolled oats", "oats", 45), ("Beef rump 750 g", "beef_steak", 750), ("2 bunches (8 oz total) baby broccoli", "broccoli", 226.8), ("2–3 large eggs", "egg", 125), ("Zorblatt 5", None, None)]:
        r = parse_line(line); assert (r["id"], r["g"]) == (i, g), (line, r); ok += 1
    page = '<script type="application/ld+json">{"@graph":[{"@type":"WebPage"},{"@type":["Recipe"],"name":"Test &amp; Rice","author":{"name":"A"},"recipeYield":["2","2 bowls"],"prepTime":"PT5M","cookTime":"PT1H10M","recipeIngredient":["300 g chicken breast","1 cup cooked rice","1 tbsp olive oil"],"recipeCategory":"Dinner","recipeInstructions":[{"text":"Secret words"}],"nutrition":{"calories":"330 kcal","proteinContent":"37 g","carbohydrateContent":"23 g","fatContent":"10 g"}}]}</script>'
    r = build(ld_recipes(page)[0], page, "https://x.com/test-rice/", {"id": "x", "creator": None}, [])
    assert r["name"] == "Test & Rice" and r["servings"] == 2 and r["cook"] == 70 and r["status"] == "verified" and r["macroSrc"] == "creator" and "main" in r["cats"], r
    assert "Secret" not in json.dumps(r), "method text must never be stored"
    print("self-test passed (%d line checks)" % ok); return 0


if __name__ == "__main__":
    sys.exit(main())
