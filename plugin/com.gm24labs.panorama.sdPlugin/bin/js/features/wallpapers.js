import { createCanvas, loadImage } from "@napi-rs/canvas";
import fs from "node:fs";
import path from "node:path";

import { sendToHelper, macState } from "../helper.js";
import { PAGES } from "../catalog.js";
import { DATA, dataPath, ASSETS, settings, runCommand, saveSettings, log } from "../config.js";
import { analyzeImage, wallpapers } from "../drawing/background.js";
import { showToast, currentPage, time } from "../state.js";
import { min } from "../util.js";

function addWallpaper(n, i) {
  wallpapers.push({ n, i, v: false, ts: 0, ...analyzeImage(i) });
  return wallpapers.length - 1;
}

/* stronger color: makes up for the washed-out black of the device screens */
function intensityFilter() {
  return `saturate(${1 + settings.col * 0.012}) contrast(${1 + settings.col * 0.005})`;
}

/* variants of the Mac wallpaper: name, filter, zoom, mirror */
export const VARIANTS = [
  ["Original", "none", 1, 0],
  ["Atardecer", "hue-rotate(-38deg) saturate(1.15)", 1.25, 0],
  ["Frío", "hue-rotate(185deg) saturate(.85)", 1, 1],
  ["Noche", "hue-rotate(205deg) saturate(.6) brightness(.55)", 1.5, 0],
  ["Verde", "hue-rotate(75deg) saturate(.8)", 1.3, 1],
  ["Violeta", "hue-rotate(245deg) saturate(.8)", 1.15, 0],
  ["Suave", "blur(26px) saturate(1.1)", 1.1, 1],
  ["Menta", "hue-rotate(130deg) saturate(.75)", 1.6, 0],
];

function createVariant(i, [, f, z, m]) {
  const c = createCanvas(1150, 690);
  const ctx = c.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  const iw = i.naturalWidth || i.width;
  const ih = i.naturalHeight || i.height;
  const k = min(iw / 1150, ih / 690) / z;
  const sw = 1150 * k;
  const sh = 690 * k;
  ctx.filter = (f === "none" ? "" : f + " ") + intensityFilter();
  if (m) {
    ctx.translate(1150, 0);
    ctx.scale(-1, 1);
  }
  const o = f.startsWith("blur") ? 60 : 0;
  ctx.drawImage(i, (iw - sw) * 0.75, (ih - sh) * 0.55, sw, sh, -o, -o, 1150 + o * 2, 690 + o * 2);
  return c;
}

function useMacWallpaper(i) {
  VARIANTS.forEach((v, j) => {
    const c = createVariant(i, v);
    const o = wallpapers[j];
    const b = { n: "Fondo del Mac: " + v[0], i: c, v: false, ts: 0, mac: true, ...analyzeImage(c) };
    if (o) {
      b.old = o.i;
      b.ft = time;
      wallpapers[j] = b;
    } else {
      wallpapers.push(b);
    }
  });
}

export function onVideoReady(o) {
  log("video", o.in, o.n);
  const f = settings.files.find((f) => f.path === o.in);
  if (f) {
    f.n_ = o.n;
    loadVideo(f);
  }
}

export function onFilePicked(o) {
  if (o.p) {
    useFile(o.p, pickRequest.allPages, pickRequest.pg).then((m) => {
      showToast(m);
      pickRequest.onDone?.(m);
    });
  }
}

export let wallpapersReady = false;
let recolorTimer = 0;

export function recolor() {
  clearTimeout(recolorTimer);
  recolorTimer = setTimeout(() => {
    loadMacWallpaper();
    settings.files.filter((f) => f.v).forEach(loadVideo);
  }, 300);
}

export async function loadMacWallpaper() {
  const f = macState.wallpaper;
  const o = dataPath(DATA.WALLPAPER);
  let src = path.join(ASSETS, "wallpaper.jpg");
  if (f) {
    const r = await runCommand("/usr/bin/sips", [
      "-s",
      "format",
      "jpeg",
      "-s",
      "formatOptions",
      "best",
      "-Z",
      "1800",
      f,
      "--out",
      o,
    ]);
    if (r && fs.existsSync(o)) {
      src = o;
    }
  }
  try {
    useMacWallpaper(await loadImage(src));
    if (!wallpapersReady) {
      wallpapersReady = true;
      for (const f of settings.files) {
        await loadFile(f);
      }
    }
    log("wallpaper", path.basename(f || src));
  } catch (e) {
    log("ERROR wallpaper", e.message);
  }
}

function blackCanvas() {
  const c = createCanvas(800, 480);
  c.getContext("2d").fillRect(0, 0, 800, 480);
  return c;
}

async function loadFile(f) {
  let i = blackCanvas();
  if (!f.v) {
    try {
      i = await loadImage(f.path);
    } catch {}
  }
  const j = addWallpaper(f.n, i);
  const b = wallpapers[j];
  b.path = f.path;
  if (f.v) {
    b.v = true;
    b.fr = [];
    b.k = 0;
    await loadVideo(f);
  }
  return j;
}

function videoDir(f) {
  return dataPath(DATA.VIDEOS, Buffer.from(f.path).toString("base64url").slice(-60) + "-15");
}

async function loadVideo(f) {
  const b = wallpapers.find((b) => b.path === f.path);
  if (!b) return;
  const d = videoDir(f);
  let l = [];
  try {
    l = fs
      .readdirSync(d)
      .filter((n) => n.endsWith(".jpg"))
      .sort((a, b) => parseInt(a) - parseInt(b));
  } catch {}
  if (!l.length || l.length < (f.n_ || 0)) return;
  {
    const fr = [];
    for (const n of l) {
      const i = await loadImage(path.join(d, n));
      const c = createCanvas(800, 100);
      const x = c.getContext("2d");
      x.filter = intensityFilter();
      x.drawImage(i, 0, 0);
      fr.push(c);
      if (fr.length % 8 === 0) {
        await new Promise((r) => setTimeout(r, 5));
      }
    }
    b.fr = fr;
  }
  b.k = 0;
  b.i = b.fr[0];
  Object.assign(b, analyzeImage(b.i));
}

export function prepareVideo(f) {
  if (f.v && !fs.existsSync(path.join(videoDir(f), "0.jpg"))) {
    sendToHelper({ c: "video", in: f.path, out: videoDir(f) });
  }
}

let pickRequest = {};

/* onDone receives the result as a sentence */
export function pickFile(allPages, onDone) {
  pickRequest = { onDone, allPages, pg: currentPage() };
  sendToHelper({ c: "pick" });
}

async function useFile(p, allPages, pg = currentPage()) {
  const v = /\.(mp4|m4v|mov)$/i.test(p);
  const f = { path: p, n: path.basename(p), v };
  if (!fs.existsSync(p)) return "No encuentro ese archivo.";
  let j = wallpapers.findIndex((b) => b.path === p);
  if (j < 0) {
    settings.files.push(f);
    j = await loadFile(f);
    prepareVideo(f);
  }
  if (v) {
    if (allPages) {
      settings.tb = settings.tb.map(() => j);
    } else {
      settings.tb[pg] = j;
    }
  } else {
    settings.bg[pg] = j;
  }
  saveSettings();
  return (v ? "Video en " : "Imagen en ") + (v && allPages ? "todas las pantallas" : PAGES[pg].n);
}

export function wallpaperName(i) {
  return i === 0
    ? "Fondo del Mac"
    : wallpapers[i].mac
      ? "Fondo del Mac: " + wallpapers[i].n.split(": ")[1].toLowerCase()
      : wallpapers[i].n;
}
