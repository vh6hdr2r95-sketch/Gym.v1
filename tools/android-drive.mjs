// Taps through the installed Android app on the emulator, over the WebView's debugging port. Used by tools/android-test.sh
import { execSync } from "node:child_process";
import fs from "node:fs";
const sh = c => execSync(c, { encoding: "utf8", maxBuffer: 1e8 }), wait = ms => new Promise(r => setTimeout(r, ms));
const pid = sh("adb shell pidof app.hypertrophy12.gym || true").trim(), sock = pid && sh("adb shell cat /proc/net/unix").match(new RegExp("webview_devtools_remote_" + pid)); if (!sock) throw new Error("The app's web view isn't running");
sh(`adb forward tcp:9333 localabstract:${sock[0]}`);
let page, seen; for (let i = 0; i < 20 && !page; i++) { seen = await (await fetch("http://127.0.0.1:9333/json")).json(); page = seen.find(t => t.webSocketDebuggerUrl && /^https?:\/\/localhost/.test(t.url)); if (!page) await wait(3000); }
if (!page) { console.log(JSON.stringify(seen), sh("adb logcat -d | grep -E 'Capacitor|AndroidRuntime|chromium' | tail -40 || true")); throw new Error("The app's page didn't load"); }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((y, n) => { ws.onopen = y; ws.onerror = n; });
let id = 0; const wanted = {}; ws.onmessage = m => { const r = JSON.parse(m.data); if (wanted[r.id]) wanted[r.id](r); };
const run = x => Promise.race([ask(x), wait(20000).then(() => { throw new Error("No answer from the app to: " + x.slice(0, 80)); })]);
const ask = x => new Promise(y => { wanted[++id] = y; ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression: x, awaitPromise: true, returnByValue: true } })); }).then(r => { if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails)); return r.result.result.value; });
const shot = n => { fs.writeFileSync(`shots/${n}.png`, execSync("adb exec-out screencap -p", { maxBuffer: 1e8 })); if (process.env.SHOW) console.log("IMG " + n + " " + execSync(`convert shots/${n}.png -resize 360x -quality 55 jpg:-`, { maxBuffer: 1e8 }).toString("base64")); };
const bad = [], ok = (n, c, x = "") => { console.log((c ? "PASS " : "FAIL ") + n, c ? "" : JSON.stringify(x)); if (!c) bad.push(n); };
ok("runs as the Android app", await run("HL._.droid"));
ok("asks to connect on first open", /Connect Health Connect/.test(await run("document.querySelector('#sheetBox').innerText")));
await run("document.querySelector('[data-hl=connect]').click()"); await wait(4000);
// Android's own permission screens, tapped the way a person would: Allow all, then Allow
const front = () => /(topResumedActivity|ResumedActivity).*app\.hypertrophy12\.gym/.test(sh("adb shell dumpsys activity activities | grep -E 'ResumedActivity' || true"));
const tapped = [], [W, Hh] = sh("adb shell wm size").match(/(\d+)x(\d+)/).slice(1).map(Number);
for (let i = 0; i < 24 && !front(); i++) {
  sh("adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1 || true"); const xml = sh("adb shell cat /sdcard/u.xml || true");
  const nodes = [...xml.matchAll(/<node [^>]*>/g)].map(m => { const a = k => (m[0].match(new RegExp(` ${k}="([^"]*)"`)) || [])[1] || "", b = (a("bounds").match(/\d+/g) || []).map(Number); return { t: a("text") || a("content-desc"), on: a("enabled") === "true", x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 }; });
  const want = [/^get started$/i, !tapped.some(t => /^allow all$/i.test(t)) && /^allow all$/i, /^allow$/i, /^allow access$/i].filter(Boolean);
  const hit = want.map(w => nodes.find(n => w.test(n.t) && n.on)).find(Boolean);
  if (i < 8) shot("2-permission-" + i);
  if (hit) { tapped.push(hit.t); sh(`adb shell input tap ${hit.x} ${hit.y}`); if (/^allow$/i.test(hit.t)) tapped.push("--"); } else { console.log("On screen:", nodes.map(n => n.t).filter(Boolean).join(" | ")); sh(`adb shell input swipe ${W / 2} ${Math.round(Hh * .7)} ${W / 2} ${Math.round(Hh * .35)} 400`); }
  if (/^allow( access)?$/i.test(hit?.t || "")) tapped.splice(0, tapped.length, ...tapped.filter(t => !/^allow all$/i.test(t))); // the next screen has its own switch
  await wait(3000);
}
console.log("Tapped:", tapped.join(", ")); ok("back in the app after allowing access", front()); await wait(8000); shot("2-after-connect");
const y = await run("H12.addDays(H12.today(),-1)"), d = JSON.parse(await run(`JSON.stringify(HL._.st.days['${y}']||{})`));
console.log(d, await run("JSON.stringify([HL._.st.on,HL._.st.via,HL._.st.last,HL._.st.miss,HL._.err()])"));
ok("steps arrived", d.st === 7300, d); ok("distance arrived", d.km === 3.5, d); ok("energy arrived", d.ae === 310, d); ok("resting heart rate arrived", d.rhr === 49, d); ok("HRV arrived", d.hrv === 45, d); ok("sleep arrived", d.s && d.s.a === 420, d);
await run("document.querySelector('[data-hl=view][data-v=health]').click()"); await wait(1500); shot("3-health");
ok("shows it is connected", /Connected/.test(await run("document.querySelector('[data-hst]').innerText")));
// nothing tapped: a later look must happen by itself
const t = await run("HL._.st.last"); await wait(70000); ok("looks again within a minute by itself", await run("HL._.st.last") > t);
ws.close(); if (bad.length) { console.error("Problems: " + bad.join(", ")); process.exit(1); }
process.exit(0);
