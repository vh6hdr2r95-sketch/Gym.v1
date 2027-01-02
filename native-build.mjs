// Builds the iPhone and Android projects from this folder.   node native-build.mjs ios | android
// The website files stay the single source: they are copied into www/, so both apps are always the same app as the website.
import { execSync } from "node:child_process";
import fs from "node:fs";
import zlib from "node:zlib";

const os = process.argv[2], patchOnly = process.argv.includes("--patch-only");
if (!["ios", "android"].includes(os)) { console.error("Use: node native-build.mjs ios   or   node native-build.mjs android"); process.exit(1); }
const run = c => { console.log("> " + c); execSync(c, { stdio: "inherit" }); };
const read = f => fs.readFileSync(f, "utf8"), write = (f, s) => fs.writeFileSync(f, s);
const BUILD = Math.max(0, parseInt(process.env.BUILD_NUMBER || "0", 10) || 0);
const APP_ID = process.env.APP_ID || JSON.parse(read("capacitor.config.json")).appId;
function put(file, find, make, done) { // edits a generated file once, and stops with a clear message if Capacitor's template has changed
  const s = read(file); if (s.includes(done)) return;
  if (!s.includes(find)) throw new Error(`${file}: couldn't find "${find}". Capacitor's project template has changed, so this step needs updating.`);
  write(file, s.replaceAll(find, make));
}

/* 1. website -> www */
const WEB = ["index.html", "manifest.webmanifest", "zxing.min.js", "energy.js", "native-health.js", "cloud.js", "health.js", "recovery.js", "plan.js", "photos.js", "trainer.js", "meal-planner.js", "cuisines.js", "cookbook.js", "recipes.json", "ingredients.json", "creators.json", "sources.json", "icon-192.png", "icon-512.png", "icon-maskable-512.png"];
fs.rmSync("www", { recursive: true, force: true }); fs.mkdirSync("www");
WEB.forEach(f => fs.copyFileSync(f, "www/" + f));
let repo = process.env.GITHUB_REPOSITORY || "";
if (!repo) try { repo = (execSync("git remote get-url origin", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim().match(/github\.com[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?$/) || [])[1] || ""; } catch {}
if (/^[\w.-]+\/[\w.-]+$/.test(repo)) { const [user, name] = repo.split("/"); write("www/index.html", read("www/index.html").replace("<head>", `<head>\n<script>window.H12_REPO=${JSON.stringify({ user, name })};window.H12_BUILD=${BUILD}</script>`)); }
write("www/privacypolicy.html", `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Privacy</title><body style="font:16px/1.5 system-ui;margin:24px;max-width:600px"><h1>Hypertrophy 12 and your health data</h1>${os === "ios" ? "<p>This app reads steps, distance, energy, sleep, heart rate, heart rate variability, workouts, weight, body fat, breathing rate, blood oxygen and VO₂ max to show your recovery and calorie balance.</p>" : "<p>This app reads steps, distance, energy, sleep, heart rate, resting heart rate and heart rate variability to show your recovery and calorie balance.</p>"}<p>It only reads. It never writes to your health records. Readings are stored on this phone. They are not sent to the developer, other users, advertisers or any server.</p><p>Health readings are left out of backup files unless you turn that on. You can delete them in Progress → Health → Disconnect, and remove access at any time in your phone's settings.</p></body></html>`);

/* 2. the small native plugin */
fs.rmSync("native-plugin", { recursive: true, force: true });
fs.mkdirSync("native-plugin/ios/Sources/H12HealthSync", { recursive: true });
fs.mkdirSync("native-plugin/android/src/main/java/app/h12/healthsync", { recursive: true });
fs.copyFileSync("native-ios.swift", "native-plugin/ios/Sources/H12HealthSync/H12HealthSync.swift");
fs.copyFileSync("native-android.kt", "native-plugin/android/src/main/java/app/h12/healthsync/H12HealthSyncPlugin.kt");
// only for the automatic test on an emulator: it may write made-up readings. The app itself never can
if (process.env.H12_TEST) {
  const T = "native-plugin/android/src/androidTest/", P = ["STEPS", "DISTANCE", "ACTIVE_CALORIES_BURNED", "HEART_RATE", "RESTING_HEART_RATE", "HEART_RATE_VARIABILITY", "SLEEP"];
  fs.mkdirSync(T + "java/app/h12/healthsync", { recursive: true });
  fs.copyFileSync("native-android-test.kt", T + "java/app/h12/healthsync/HealthSyncTest.kt");
  write(T + "AndroidManifest.xml", `<manifest xmlns:android="http://schemas.android.com/apk/res/android">
${P.flatMap(p => ["READ_", "WRITE_"].map(x => `    <uses-permission android:name="android.permission.health.${x}${p}" />`)).join("\n")}
    <application>
        <activity android:name="android.app.Activity" android:exported="true">
            <intent-filter><action android:name="androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE" /></intent-filter>
        </activity>
        <activity-alias android:name="app.h12.healthsync.Why" android:targetActivity="android.app.Activity" android:exported="true" android:permission="android.permission.START_VIEW_PERMISSION_USAGE">
            <intent-filter><action android:name="android.intent.action.VIEW_PERMISSION_USAGE" /><category android:name="android.intent.category.HEALTH_PERMISSIONS" /></intent-filter>
        </activity-alias>
    </application>
</manifest>
`);
}
write("native-plugin/package.json", JSON.stringify({ name: "h12-health-sync", version: "1.0.0", private: true, capacitor: { ios: { src: "ios" }, android: { src: "android" } }, peerDependencies: { "@capacitor/core": "^9.0.0" } }, null, 2));
write("native-plugin/Package.swift", `// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "H12HealthSync",
    platforms: [.iOS(.v16)],
    products: [.library(name: "H12HealthSync", targets: ["H12HealthSync"])],
    dependencies: [.package(url: "https://github.com/ionic-team/capacitor.git", from: "9.0.0")],
    targets: [
        .target(name: "H12HealthSync", dependencies: [.product(name: "Capacitor", package: "capacitor")], path: "ios/Sources/H12HealthSync", linkerSettings: [.linkedFramework("HealthKit")])
    ]
)
`);
write("native-plugin/android/src/main/AndroidManifest.xml", `<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND" />
    <uses-permission android:name="android.permission.health.READ_HEALTH_DATA_HISTORY" />
</manifest>
`);
write("native-plugin/android/build.gradle", `import org.jetbrains.kotlin.gradle.dsl.JvmTarget

buildscript {
    repositories {
        google()
        mavenCentral()
    }
    dependencies {
        classpath 'com.android.tools.build:gradle:9.4.1'
    }
}

apply plugin: 'com.android.library'

android {
    namespace = "app.h12.healthsync"
    compileSdk = 37
    defaultConfig { minSdk 26; testInstrumentationRunner "androidx.test.runner.AndroidJUnitRunner" }
    lint { abortOnError = false }
    compileOptions {
        sourceCompatibility JavaVersion.VERSION_21
        targetCompatibility JavaVersion.VERSION_21
    }
}

kotlin {
    compilerOptions { jvmTarget = JvmTarget.JVM_21 }
}

repositories {
    google()
    mavenCentral()
}

dependencies {
    implementation project(':capacitor-android')
    implementation 'androidx.activity:activity:1.13.0'
    implementation 'androidx.health.connect:connect-client:1.1.0'
    implementation 'androidx.work:work-runtime-ktx:2.10.1'
    implementation 'org.jetbrains.kotlinx:kotlinx-coroutines-android:1.11.0'
    androidTestImplementation 'androidx.test.ext:junit:1.2.1'
    androidTestImplementation 'androidx.test:runner:1.6.2'
    androidTestImplementation 'androidx.work:work-testing:2.10.1'
}
`);

/* 3. Capacitor project */
if (!patchOnly) {
  run("npm install --no-audit --no-fund");
  if (!fs.existsSync(os)) run("npx cap add " + os);
  run("npx cap sync " + os);
}

// one flat colour, used for the launch screen
function flat(w, h, [r, g, b]) {
  const T = [...Array(256)].map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const chunk = (t, d) => { const x = Buffer.concat([Buffer.from(t), d]); let c = 0xffffffff; for (const v of x) c = T[(c ^ v) & 255] ^ (c >>> 8); const l = Buffer.alloc(4), e = Buffer.alloc(4); l.writeUInt32BE(d.length); e.writeUInt32BE((c ^ 0xffffffff) >>> 0); return Buffer.concat([l, x, e]); };
  const H = Buffer.alloc(13); H.writeUInt32BE(w, 0); H.writeUInt32BE(h, 4); H[8] = 8; H[9] = 2;
  const row = Buffer.alloc(1 + w * 3); for (let i = 0; i < w; i++) { row[1 + i * 3] = r; row[2 + i * 3] = g; row[3 + i * 3] = b; }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", H), chunk("IDAT", zlib.deflateSync(Buffer.concat(Array(h).fill(row)))), chunk("IEND", Buffer.alloc(0))]);
}
const DARK = [13, 17, 16];

/* 4a. iPhone settings */
if (os === "ios") {
  const A = "ios/App/App/", P = "ios/App/App.xcodeproj/project.pbxproj";
  put(A + "Info.plist", "<key>LSRequiresIPhoneOS</key>", `<key>NSHealthShareUsageDescription</key>
	<string>Shows your steps, sleep, heart readings, energy and workouts next to your training and food. It stays on this iPhone.</string>
	<key>NSHealthUpdateUsageDescription</key>
	<string>Hypertrophy 12 only reads Apple Health. It never adds or changes anything.</string>
	<key>NSCameraUsageDescription</key>
	<string>Scans food barcodes for your food diary, and takes progress photos that stay on this iPhone.</string>
	<key>LSRequiresIPhoneOS</key>`, "NSHealthShareUsageDescription");
  write(A + "App.entitlements", `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>com.apple.developer.healthkit</key>
	<true/>
	<key>com.apple.developer.healthkit.background-delivery</key>
	<true/>
</dict>
</plist>
`);
  put(P, "INFOPLIST_FILE = App/Info.plist;", "CODE_SIGN_ENTITLEMENTS = App/App.entitlements;\n				INFOPLIST_FILE = App/Info.plist;", "CODE_SIGN_ENTITLEMENTS");
  write(P, read(P).replace(/PRODUCT_BUNDLE_IDENTIFIER = [^;]+;/g, `PRODUCT_BUNDLE_IDENTIFIER = ${APP_ID};`));
  // must run at launch, before any screen exists, or iOS stops waking the app for new readings
  put(A + "AppDelegate.swift", "import Capacitor", "import Capacitor\nimport H12HealthSync", "import H12HealthSync");
  const D = read(A + "AppDelegate.swift");
  if (!D.includes("H12HealthBackground")) {
    const n = D.replace(/(didFinishLaunchingWithOptions[^{]*\{\n)/, "$1        H12HealthBackground.shared.start()\n");
    if (n === D) throw new Error("AppDelegate.swift has changed, so background sync couldn't be added.");
    write(A + "AppDelegate.swift", n);
  }
  fs.copyFileSync("native-icon.png", A + "Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png");
  const S = A + "Assets.xcassets/Splash.imageset/"; if (fs.existsSync(S)) fs.readdirSync(S).filter(f => f.endsWith(".png")).forEach(f => write(S + f, flat(400, 400, DARK)));
  console.log("\niPhone project ready. Next: npx cap open ios");
}

/* 4b. Android settings */
if (os === "android") {
  const R = "android/app/src/main/", M = R + "AndroidManifest.xml", keep = ["STEPS", "DISTANCE", "ACTIVE_CALORIES_BURNED", "TOTAL_CALORIES_BURNED", "BASAL_METABOLIC_RATE", "SLEEP", "RESTING_HEART_RATE", "HEART_RATE_VARIABILITY", "HEART_RATE"];
  // the general plugin asks for everything it could ever use; this app only reads the list above and never writes
  const all = [...keep, "RESPIRATORY_RATE", "OXYGEN_SATURATION", "VO2_MAX", "WEIGHT", "BODY_FAT", "EXERCISE", "BLOOD_PRESSURE", "BLOOD_GLUCOSE", "BODY_TEMPERATURE", "HEIGHT", "FLOORS_CLIMBED", "BASAL_BODY_TEMPERATURE", "MINDFULNESS", "HYDRATION", "NUTRITION"];
  const drop = [...all.map(p => "WRITE_" + p), ...all.filter(p => !keep.includes(p)).map(p => "READ_" + p)];
  put(M, '<manifest xmlns:android="http://schemas.android.com/apk/res/android">', `<manifest xmlns:android="http://schemas.android.com/apk/res/android" xmlns:tools="http://schemas.android.com/tools">
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-feature android:name="android.hardware.camera" android:required="false" />
${drop.map(p => `    <uses-permission android:name="android.permission.health.${p}" tools:node="remove" />`).join("\n")}
`, "xmlns:tools");
  put(M, 'android:allowBackup="true"', 'android:allowBackup="false"', 'android:allowBackup="false"'); // keeps health data out of Google's cloud backup
  if (BUILD) { const G = "android/app/build.gradle", s = read(G), n = s.replace(/versionCode \d+/, "versionCode " + BUILD).replace(/versionName "[^"]*"/, `versionName "1.${BUILD}"`); if (n === s && !s.includes("versionCode " + BUILD)) throw new Error("build.gradle has changed, so the version number couldn't be set."); write(G, n); }
  // the strips behind the phone's own status and button bars match the app
  const Y = R + "res/values/styles.xml", y = read(Y), z = y.replace(/(<style name="AppTheme\.NoActionBar"[^>]*>)/, '$1\n        <item name="android:windowBackground">@color/ic_launcher_background</item>');
  if (!y.includes("@color/ic_launcher_background")) { if (z === y) throw new Error("styles.xml has changed, so the dark background couldn't be set."); write(Y, z); }
  fs.mkdirSync(R + "res/drawable-nodpi", { recursive: true });
  fs.copyFileSync("icon-maskable-512.png", R + "res/drawable-nodpi/h12_icon.png");
  for (const f of ["ic_launcher", "ic_launcher_round"]) write(R + `res/mipmap-anydpi-v26/${f}.xml`, `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground><inset android:drawable="@drawable/h12_icon" android:inset="8%"/></foreground>
</adaptive-icon>
`);
  write(R + "res/values/ic_launcher_background.xml", `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#0D1110</color>
</resources>
`);
  fs.readdirSync(R + "res").filter(d => d.startsWith("drawable")).forEach(d => { const f = R + `res/${d}/splash.png`; if (fs.existsSync(f)) write(f, flat(d.includes("land") ? 320 : 200, d.includes("land") ? 200 : 320, DARK)); });
  console.log("\nAndroid project ready. Next: npx cap open android   (or: cd android && ./gradlew assembleDebug)");
}
