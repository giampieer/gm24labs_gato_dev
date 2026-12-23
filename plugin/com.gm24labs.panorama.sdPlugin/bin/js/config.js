import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { PAGES, WIDGET } from "./catalog.js";

export const PLUGIN_DIR = path.resolve(
  path.dirname(fs.realpathSync(fileURLToPath(import.meta.url))),
  "../..",
);
export const ASSETS = path.join(PLUGIN_DIR, "assets");
export const HOME = os.homedir();

/* each person's data lives outside the plugin: it survives updates and never ships in the package */
export const DATA_DIR = process.env.PANORAMA_DATA || path.join(HOME, "Library/Application Support/Panorama");

/* What lives in DATA_DIR. These names are already on people's Macs, so they stay in Spanish. */
export const DATA = {
  SETTINGS: "ajustes.json",
  APPS: "apps.json",
  SAVINGS: "ahorro.json",
  WALLET: "wallet.js",
  WALLPAPER: "fondo.jpg",
  ALBUM: "album.img",
  ICONS: "iconos",
  VIDEOS: "videos",
  LIMITS: "limites",
};

export function dataPath(...parts) {
  return path.join(DATA_DIR, ...parts);
}

export function prepareDataDir() {
  for (const d of ["", DATA.ICONS, DATA.VIDEOS, DATA.LIMITS]) {
    fs.mkdirSync(dataPath(d), { recursive: true });
  }
  try {
    if (fs.statSync(LOG_FILE).size > 5e5) {
      fs.truncateSync(LOG_FILE);
    }
  } catch {}
}

const SAMPLE_VIDEO = path.join(ASSETS, "night-ribbons.mp4");

export function readData(f, d) {
  try {
    return JSON.parse(fs.readFileSync(dataPath(f), "utf8"));
  } catch {
    return d;
  }
}

const LOG_FILE = dataPath("panorama.log");

export function log(...a) {
  try {
    fs.appendFileSync(LOG_FILE, new Date().toISOString() + " " + a.join(" ") + "\n");
  } catch {}
}

/* What went wrong, for the log. A JSON error quotes the text it could not read, which may be an amount or a
   message, so only the place where it happened is kept. */
export function describeError(e) {
  const text = String(e?.stack || e);
  if (!(e instanceof SyntaxError)) return text;
  const frames = text.search(/\n\s+at /);
  return "SyntaxError: unreadable data" + (frames < 0 ? "" : text.slice(frames));
}

/* settings whose name on disk is not the one used in the code */
const DISK_NAMES = {
  myApps: "mias",
  city: "ciudad",
  widgetsByPage: "sec",
  useLocation: "ubi",
  askedProfile: "pidio",
};
const CODE_NAMES = Object.fromEntries(Object.entries(DISK_NAMES).map(([code, disk]) => [disk, code]));

function renameKeys(o, names) {
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [names[k] ?? k, v]));
}

const toDisk = (o) => renameKeys(o, DISK_NAMES);
const fromDisk = (o) => renameKeys(o, CODE_NAMES);

let saveTimer = 0;

/* written aside and then renamed: if the plugin closes halfway, the previous settings are still whole. Only
   their owner can read them, because they hold a phone number. */
function writeSettings() {
  const file = dataPath(DATA.SETTINGS);
  fs.writeFileSync(file + ".new", JSON.stringify(toDisk(settings), null, 1), { mode: 0o600 });
  fs.renameSync(file + ".new", file);
}

export function saveSettings() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(writeSettings, 400);
}

export function runCommand(c, a, o = {}) {
  return new Promise((r) =>
    execFile(c, a, { maxBuffer: 3e7, timeout: 15000, ...o }, (e, s) => r(e ? "" : s)),
  );
}

/* name of the profile shipped in the package, as the manifest declares it */
export const PROFILE = path.basename(
  JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, "manifest.json"), "utf8")).Profiles[0].Name,
);

/* Settings. The names on disk never change between versions, so nobody loses their setup:
   tb and bg       video and wallpaper of each page (index in wallpapers; -1 = no video)
   apps            Apps folder: "dock", "new" (Dock and new ones) or "all"
   acc, sel        Claude Code accounts and which one is selected
   myApps          the three apps on the My apps key
   widgetsByPage   the four widgets of the touch strip on each page
   chat            WhatsApp chat on its key: {n name, tel phone}
   dim, mot, col, fps   dimming, motion, strong color and frames per second
   useLocation, city    weather by location or by city
   files           videos and images the person added
   iterm           watch iTerm for Claude asking permission
   wHide           hide amounts; notif: 0 everything, 1 app only, 2 nothing
   bri, out        brightness and volume, from 0 to 100 */
function defaultSettings() {
  return {
    tb: PAGES.map(() => -1),
    apps: "new",
    acc: [],
    sel: 0,
    btOn: true,
    myApps: [],
    chat: { n: "", tel: "" },
    widgetsByPage: PAGES.map((q) => [WIDGET.BRIGHTNESS, WIDGET.OUTPUT, q.id, WIDGET.MONITO]),
    bg: PAGES.map(() => 0),
    dim: 22,
    mot: 100,
    col: 65,
    fps: 60,
    useLocation: true,
    files: [{ path: SAMPLE_VIDEO, n: "Cintas de noche", v: true }],
    city: "",
    iterm: false,
    wHide: false,
    notif: 0,
    bri: 70,
    out: 64,
  };
}

export const settings = { ...defaultSettings(), ...fromDisk(readData(DATA.SETTINGS, {})) };

const initial = defaultSettings();
PAGES.forEach((p, i) => {
  if (!Array.isArray(settings.widgetsByPage[i]) || settings.widgetsByPage[i].length !== 4) {
    settings.widgetsByPage[i] = initial.widgetsByPage[i];
  }
  settings.bg[i] ??= 0;
  settings.tb[i] ??= -1;
});
