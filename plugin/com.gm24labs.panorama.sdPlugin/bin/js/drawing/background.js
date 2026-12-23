import { createCanvas } from "@napi-rs/canvas";

import { settings } from "../config.js";
import { HEIGHT, WIDTH, STRIP_Y } from "./canvas.js";
import { motion, currentPage, wrapPage, position, time } from "../state.js";
import { cos, floor, luminance, max, mix, min, round, sin } from "../util.js";

export const wallpapers = [];
const sampleCanvas = createCanvas(48, 28);
const sampleCtx = sampleCanvas.getContext("2d");

export function analyzeImage(i) {
  const g = frameImage(i, 0);
  sampleCtx.drawImage(i, g.x, g.y, WIDTH * g.k, HEIGHT * g.k, 0, 0, 48, 28);
  const d = sampleCtx.getImageData(0, 0, 48, 28).data;
  let b = -1;
  let a = [255, 150, 80];
  const ls = [];
  for (let p = 0; p < d.length; p += 4) {
    const q = [d[p], d[p + 1], d[p + 2]];
    const M = max(...q);
    const v = (M - min(...q)) * (M / 255);
    ls.push(luminance(q));
    if (v > b) {
      b = v;
      a = q;
    }
  }
  while (luminance(a) < 0.42) {
    a = mix(a, [255, 255, 255], 0.12);
  }
  ls.sort((p, q) => p - q);
  const L = ls[floor(ls.length * 0.9)]; /* dims only as much as white text needs to be readable */
  return { a, need: 1 - (0.19 / max(0.19, L)) ** (1 / 2.2) };
}

function wallpaperAt(i) {
  return wallpapers[i] || wallpapers[0];
}

function pageWallpaper(p) {
  return wallpaperAt(settings.bg[p]);
}

function stripWallpaper(p) {
  return wallpapers[settings.tb[p]] || pageWallpaper(p);
}

/* only the videos on screen are played */
const VIDEO_FPS = 15;

export function advanceVideos() {
  const use = new Set([stripWallpaper(currentPage())]);
  wallpapers.forEach((b) => {
    if (!b.v || !b.fr.length || !use.has(b)) return;
    const n = floor(time * VIDEO_FPS * (motion ? 1 : 0)) % b.fr.length;
    if (n < b.k) {
      b.snap = b.fr[b.k];
      b.snapT = time;
    }
    b.k = n;
    b.i = b.fr[n];
  });
}

function frameImage(i, dr) {
  const iw = i.videoWidth || i.naturalWidth || i.width;
  const ih = i.videoHeight || i.naturalHeight || i.height;
  const k = min(iw / WIDTH, ih / HEIGHT) / 1.12;
  const mx = iw - WIDTH * k;
  const my = ih - HEIGHT * k;
  return { k, x: mx / 2 + min(mx / 2, 46 * k) * sin(dr), y: my / 2 + min(my / 2, 26 * k) * cos(dr * 0.8) };
}

function paintSpan(ctx, b, rx, ry, rw, rh, off, extra = 0, own = 0) {
  const a = max(rx, off);
  const e = min(rx + rw, off + WIDTH);
  if (e <= a) return;
  const put = (i) => {
    if (own) {
      const iw = i.videoWidth || i.naturalWidth || i.width;
      const ih = i.videoHeight || i.naturalHeight || i.height;
      const k = min(iw / WIDTH, ih / 100);
      const sy = (ih - 100 * k) * (0.5 + (i.videoWidth || !motion ? 0 : 0.18 * sin(time * 0.2)));
      ctx.drawImage(
        i,
        (iw - WIDTH * k) / 2 + (a - off) * k,
        sy + (ry - STRIP_Y) * k,
        (e - a) * k,
        rh * k,
        a,
        ry,
        e - a,
        rh,
      );
    } else {
      const g = frameImage(i, time * 0.22 * (motion ? 1 : 0));
      ctx.drawImage(i, g.x + (a - off) * g.k, g.y + ry * g.k, (e - a) * g.k, rh * g.k, a, ry, e - a, rh);
    }
  };
  put(b.i);
  /* Mac wallpaper change and end of the video loop: crossfade */
  const q = b.old ? (time - b.ft) / 0.7 : b.snapT ? (time - b.snapT) / 0.5 : 1;
  if (q < 1) {
    ctx.globalAlpha = 1 - max(0, q);
    put(b.old || b.snap);
    ctx.globalAlpha = 1;
  } else if (b.old) {
    b.old = null;
  }
  ctx.fillStyle = `rgba(0,0,0,${max(settings.dim / 100, b.need, extra)})`;
  ctx.fillRect(a, ry, e - a, rh);
}

export function paintBackground(ctx, rx, ry, rw, rh, extra, strip) {
  const f = floor(position);
  const q = position - f;
  const g = strip ? stripWallpaper : pageWallpaper;
  const own = (p) => strip && !!wallpapers[settings.tb[p]];
  const p0 = wrapPage(f);
  const p1 = wrapPage(f + 1);
  if (q > 0.0005 && g(p0) === g(p1) && own(p0) === own(p1))
    return paintSpan(ctx, g(p0), rx, ry, rw, rh, 0, extra, own(p0));
  paintSpan(ctx, g(p0), rx, ry, rw, rh, -q * WIDTH, extra, own(p0));
  if (q > 0.0005) {
    paintSpan(ctx, g(p1), rx, ry, rw, rh, (1 - q) * WIDTH, extra, own(p1));
  }
}

export function keysAccent() {
  return pageWallpaper(wrapPage(round(position))).a;
}

export function stripAccent() {
  return stripWallpaper(wrapPage(round(position))).a;
}
