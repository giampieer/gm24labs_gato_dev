import { createCanvas, loadImage } from "@napi-rs/canvas";
import fs from "node:fs";
import path from "node:path";

import { connection, sendToHelper, macState } from "../helper.js";
import { DATA, dataPath, HOME, settings, runCommand, saveSettings, readData } from "../config.js";
import { appIcons } from "../drawing/icons.js";

/* installed apps: path -> name */
export const appNames = {};
export const dockApps = [];

/* state of each app: "open", "new" or "gone"; no entry means normal */
export const appStates = {};

export function appState(a) {
  return appStates[a]?.s || "ok";
}

export function visibleApps() {
  const g = (a) => appState(a) === "gone";
  const L =
    settings.apps === "all"
      ? [
          ...dockApps,
          ...Object.keys(appNames)
            .filter((a) => !dockApps.includes(a))
            .sort((a, b) => appNames[a].localeCompare(appNames[b], "es")),
        ]
      : [...dockApps];
  const f = Object.keys(appNames)
    .filter((a) => appState(a) === "new" && settings.apps !== "dock")
    .reverse();
  return [...f, ...L.filter((a) => !f.includes(a))].filter((a) => !g(a));
}

export function newAppCount() {
  return Object.keys(appStates).filter((a) => appStates[a].s === "new").length;
}

const pendingIcons = new Map();

export function onIcon(o) {
  pendingIcons.get(o.p)?.();
  pendingIcons.delete(o.p);
}

export const SHORT_NAMES = {
  "Google Chrome": "Chrome",
  "Brave Browser": "Brave",
  "Visual Studio Code": "VS Code",
  "Android Studio": "Android",
  "Microsoft Teams": "Teams",
  "Microsoft Outlook": "Outlook",
  "Beeper Desktop": "Beeper",
  "Spark Desktop": "Spark",
  "Notion Calendar": "Calendario",
  wpsoffice: "WPS",
  SnippetsLab: "Snippets",
  Music: "Música",
  "1Password 7": "1Password",
};
let knownApps = null;

export async function scanApps() {
  knownApps ??= readData(DATA.APPS, null);
  const L = [];
  for (const d of ["/Applications", "/System/Applications", HOME + "/Applications"]) {
    try {
      for (const n of fs.readdirSync(d)) {
        if (n[0] === ".") continue;
        if (n.endsWith(".app")) {
          L.push(d + "/" + n);
        } else if (n.endsWith(".localized")) {
          for (const m of fs.readdirSync(d + "/" + n)) {
            if (m.endsWith(".app")) {
              L.push(d + "/" + n + "/" + m);
            }
          }
        }
      }
    } catch {}
  }
  L.push("/System/Library/CoreServices/Finder.app");
  const x = await runCommand("/usr/bin/defaults", ["export", "com.apple.dock", "-"]);
  const a = x.indexOf("<key>persistent-apps</key>");
  const z = x.indexOf("<key>persistent-others</key>", a);
  const dk = [
    ...x
      .slice(a, z > a ? z : undefined)
      .matchAll(/<key>_CFURLString<\/key>\s*<string>file:\/\/([^<]+?)\/?<\/string>/g),
  ].map((m) => decodeURIComponent(m[1].replace(/&amp;/g, "&")));
  for (const p of dk) {
    if (!L.includes(p) && fs.existsSync(p)) {
      L.push(p);
    }
  }
  for (const p of L) {
    if (!appNames[p]) {
      const n = path.basename(p, ".app");
      appNames[p] = SHORT_NAMES[n] || n;
    }
  }
  for (const p in appNames) {
    if (!L.includes(p) && appStates[p]?.s !== "gone") {
      if (settings.myApps.includes(p)) {
        appStates[p] = { s: "gone" };
      } else {
        delete appNames[p];
        delete appStates[p];
      }
    }
  }
  dockApps.splice(
    0,
    dockApps.length,
    "/System/Library/CoreServices/Finder.app",
    ...dk.filter((p) => appNames[p]),
  );
  if (knownApps) {
    for (const p of L) {
      if (!knownApps.includes(p)) {
        appStates[p] = { s: "new" };
      }
    }
  }
  knownApps = L;
  fs.writeFileSync(dataPath(DATA.APPS), JSON.stringify(L));
  if (!settings.myApps.length) {
    const q = ["Android Studio", "Microsoft Teams", "iTerm"]
      .map((n) => L.find((p) => path.basename(p, ".app") === n))
      .filter(Boolean);
    settings.myApps = [...q, ...dockApps.filter((p) => !q.includes(p))].slice(0, 3);
    saveSettings();
  }
  markOpenApps();
  for (const p of [...settings.myApps, ...dockApps, ...L]) {
    await loadIcon(p);
  }
}

/* keeps only the icon tile, without the light border or the shadow. If the icon does not have the standard
   shape, it is left alone */
function stripIconBorder(x) {
  const opaque = (a, b) => x.getImageData(a, b, 1, 1).data[3] > 250;
  if (![17, 126].every((q) => opaque(q, 72) && opaque(72, q)) || opaque(9, 72) || opaque(72, 9)) return;
  x.filter = "none";
  x.globalCompositeOperation = "destination-in";
  x.beginPath();
  x.roundRect(16.2, 16.2, 111.6, 111.6, 26);
  x.fill();
  x.globalCompositeOperation = "source-over";
}

export async function loadIcon(p) {
  if (!p || appIcons[p] || !connection) return;
  const o = dataPath(DATA.ICONS, Buffer.from(p).toString("base64url").slice(-80) + ".png");
  if (!fs.existsSync(o)) {
    await new Promise((r) => {
      pendingIcons.set(p, r);
      sendToHelper({ c: "icon", p, out: o });
      setTimeout(r, 3000);
    });
  }
  try {
    const i = await loadImage(o);
    const c = createCanvas(144, 144);
    const x = c.getContext("2d");
    x.imageSmoothingQuality = "high";
    x.filter = "saturate(1.22) contrast(1.05)";
    x.drawImage(i, 0, 0, 144, 144);
    stripIconBorder(x);
    appIcons[p] = c;
  } catch {}
}

export function markOpenApps() {
  for (const p in appNames) {
    const s = appStates[p]?.s;
    const on = macState.openApps.includes(p);
    if (on && s !== "gone") {
      appStates[p] = { s: "open" };
    } else if (s === "open") {
      delete appStates[p];
    }
  }
}

let scanTimer = 0;

export function watchApps() {
  setInterval(() => connection && scanApps(), 60000);
  for (const d of ["/Applications", HOME + "/Applications"]) {
    try {
      fs.watch(d, () => {
        clearTimeout(scanTimer);
        scanTimer = setTimeout(() => connection && scanApps(), 1500);
      });
    } catch {}
  }
}
