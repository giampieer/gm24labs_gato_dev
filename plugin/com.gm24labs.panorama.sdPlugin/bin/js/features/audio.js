import { loadImage } from "@napi-rs/canvas";
import fs from "node:fs";

import { connection, sendToHelper } from "../helper.js";
import { settings } from "../config.js";
import { analyzeImage } from "../drawing/background.js";
import { lighten, fillRoundRect, drawText } from "../drawing/canvas.js";
import { state, motion, time } from "../state.js";
import { appIcons } from "../drawing/icons.js";
import { loadIcon } from "./apps.js";
import { visibleActions } from "../streamdeck.js";
import { colorCss, floor, max, mix, min, sin, ease } from "../util.js";

/* what is playing: [app, title, artist, duration (0 = live), cover (-1 = no cover), color] */
export const tracks = [["", "Nada suena", "", 0, -1, [150, 160, 175]]];
export let currentTrack = 0;
export let trackPosition = 0;
export let coverProgress = 1;
let previousCover = 0;
export let beat = 0;
const BANDS = 64;
export const spectrum = new Float32Array(BANDS);
export let micLevel = 0;

function drawArtwork(ctx, k, a, b, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(a, b, w, h, min(w, h) * 0.13);
  ctx.clip();
  ctx.translate(a, b);
  ctx.scale(w / 100, h / 100);
  if (k && k.width) {
    const q = min(k.width, k.height);
    ctx.drawImage(k, (k.width - q) / 2, (k.height - q) / 2, q, q, 0, 0, 100, 100);
  } else {
    const c = tracks[currentTrack][5];
    const g = ctx.createLinearGradient(0, 0, 100, 100);
    g.addColorStop(0, colorCss(mix(c, [0, 0, 0], 0.35)));
    g.addColorStop(1, colorCss(mix(c, [0, 0, 0], 0.72)));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 100, 100);
    const z = 62 + 3 * sin(time * 2);
    if (appIcons[tracks[currentTrack][0]]) {
      ctx.drawImage(appIcons[tracks[currentTrack][0]], 50 - z / 2, 50 - z / 2, z, z);
    }
  }
  ctx.restore();
}

export function trackColor() {
  return lighten(tracks[currentTrack][5]);
}

/* just the cover, with the app or browser icon in the corner */
function drawCover(ctx, a, b, s) {
  const t = tracks[currentTrack];
  const z0 = 1 + 0.035 * beat * motion;
  ctx.save();
  ctx.translate(a + s / 2, b + s / 2);
  ctx.scale(z0, z0);
  ctx.translate(-a - s / 2, -b - s / 2);
  if (coverProgress < 1) {
    drawArtwork(ctx, tracks[previousCover][4], a, b, s, s);
    ctx.globalAlpha = ease(coverProgress);
    const q = 1.25 - 0.25 * ease(coverProgress);
    ctx.translate(a + s / 2, b + s / 2);
    ctx.scale(q, q);
    ctx.translate(-a - s / 2, -b - s / 2);
  }
  drawArtwork(ctx, t[4], a, b, s, s);
  ctx.restore();
  const e = s * 0.42 * (coverProgress < 1 ? ease(coverProgress) : 1) * (1 + 0.05 * motion * sin(time * 2.2));
  if (appIcons[t[0]]) {
    ctx.drawImage(appIcons[t[0]], a + s * 0.88 - e / 2, b + s * 0.86 - e / 2, e, e);
  }
}

let lastLevel = -9;

export function onLevel(o) {
  const m = max(...o.b);
  if (m > 0.02) {
    lastLevel = time;
  }
  realBands = o.b;
}

let realBands = null;
let activeSources = [];

function browser(n, b) {
  return [n, b, "nav"];
}

export const SOURCES = {
  "com.apple.Music": ["/System/Applications/Music.app", "com.apple.Music", "mus"],
  "com.spotify.client": ["/Applications/Spotify.app", "com.spotify.client", "mus"],
  "com.apple.TV": ["/System/Applications/TV.app", "com.apple.TV", "mus"],
  "com.apple.podcasts": ["/System/Applications/Podcasts.app", "com.apple.podcasts", ""],
  "com.colliderli.iina": ["/Applications/IINA.app", "com.colliderli.iina", ""],
  "org.videolan.vlc": ["/Applications/VLC.app", "org.videolan.vlc", ""],
  "com.google.Chrome": browser("/Applications/Google Chrome.app", "com.google.Chrome"),
  "com.brave.Browser": browser("/Applications/Brave Browser.app", "com.brave.Browser"),
  "com.microsoft.edgemac": browser("/Applications/Microsoft Edge.app", "com.microsoft.edgemac"),
  "com.apple.Safari": ["/Applications/Safari.app", "com.apple.Safari", "saf"],
  "com.apple.WebKit.GPU": ["/Applications/Safari.app", "com.apple.Safari", "saf"],
  "org.mozilla.firefox": ["/Applications/Firefox.app", "org.mozilla.firefox", ""],
};

export function sourceOf(b) {
  return SOURCES[b] || SOURCES[Object.keys(SOURCES).find((k) => b.startsWith(k + "."))];
}

/* What is playing, according to macOS: one entry per source, even for two tabs of the same browser. {id, b
   app, t title, s artist or site, cov cover address, d duration, pos, play} */
const mediaItems = [];
const covers = new Map();
let selectedId = "";

async function readCover(m) {
  let c = covers.get(m.cov);
  if (!c && m.cov) {
    try {
      if (m.cov.startsWith("https://")) {
        const r = await fetch(m.cov, { signal: AbortSignal.timeout(5000) });
        c = await loadImage(Buffer.from(await r.arrayBuffer()));
      } else {
        c = await loadImage(fs.readFileSync(m.cov.split("#")[0]));
      }
      if (covers.size > 40) {
        covers.delete(covers.keys().next().value);
      }
      covers.set(m.cov, c);
    } catch {}
  }
  return c || -1;
}

/* if something is playing, only that counts; if everything is paused, the last thing played stays */
export async function onMedia(o) {
  const playingItems = o.l.filter((m) => m.play);
  const l = playingItems.length ? playingItems : o.l.slice(0, 1);
  state.play = playingItems.length > 0;
  state.none = !l.length;
  for (const m of mediaItems) {
    m.leaving ||= l.some((q) => q.id === m.id) ? 0 : time || 0.001;
  }
  await Promise.all(
    l.map(async (q) => {
      const app = sourceOf(q.b);
      let m = mediaItems.find((v) => v.id === q.id && !v.leaving);
      if (!m) {
        m = { id: q.id, entered: time, cov: -1, col: [150, 160, 175] };
        mediaItems.push(m);
      }
      const changed = m.t !== q.t || m.url !== q.cov;
      Object.assign(m, { b: q.b, app, t: q.t, s: q.s, d: q.d || 0, url: q.cov });
      if (changed) {
        await loadIcon(app?.[0]);
        m.cov = await readCover(q);
        const i = m.cov === -1 ? appIcons[app?.[0]] : m.cov;
        m.col = i ? analyzeImage(i).a : [150, 160, 175];
      }
      m.pos = q.pos || 0;
    }),
  );
  useSelected();
}

function livePlayers() {
  return mediaItems.filter((m) => !m.leaving);
}

function useSelected() {
  const l = livePlayers();
  activeSources = l.map((m) => m.app);
  const m = l.find((q) => q.id === selectedId) || l[0];
  if (!m) return;
  selectedId = m.id;
  const n = [m.app?.[0], m.t, m.s, m.d, m.cov, m.col];
  if (
    tracks[currentTrack].id !== m.id ||
    tracks[currentTrack][1] !== m.t ||
    tracks[currentTrack][4] !== m.cov
  ) {
    tracks.splice(0, tracks.length, tracks[currentTrack], n);
    previousCover = 0;
    currentTrack = 1;
    coverProgress = 0;
    trackPosition = m.pos;
  }
  tracks[currentTrack][3] = m.d;
  /* time runs on its own; it is corrected if someone skipped or a pause made it drift */
  if (Math.abs(m.pos - trackPosition) > 2) {
    trackPosition = m.pos;
  }
  Object.assign(tracks[currentTrack], { id: m.id, b: m.b });
}

export function selectTrack(d) {
  const l = livePlayers();
  selectedId = l[(l.findIndex((m) => m.id === selectedId) + d + l.length) % l.length]?.id;
  useSelected();
}

export function hasSeveral() {
  return livePlayers().length > 1;
}

export function playingNames() {
  return livePlayers()
    .map((m) => m.t)
    .join(", ");
}

/* each cover travels to its own spot: when another arrives, the rest make room */
function moveTowards(m, k, target) {
  const a = m[k];
  if (!a || !motion) return (m[k] = [...target, time]);
  const q = 1 - 0.0008 ** min(0.1, time - a[4]);
  for (let i = 0; i < 4; i++) {
    a[i] += (target[i] - a[i]) * q;
  }
  a[4] = time;
  return a;
}

function presence(m) {
  if (!motion) return m.leaving ? 0 : 1;
  return m.leaving ? 1 - min(1, (time - m.leaving) / 0.25) : ease(min(1, (time - m.entered) / 0.45));
}

function pruneMedia() {
  for (let i = mediaItems.length - 1; i >= 0; i--) {
    if (mediaItems[i].leaving && time - mediaItems[i].leaving > 0.3) {
      mediaItems.splice(i, 1);
    }
  }
}

function drawClipped(ctx, m, a, b, w, h, r) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(a, b, w, h, r);
  ctx.clip();
  const i = m.cov;
  if (i !== -1) {
    const k = min(i.width / w, i.height / h);
    ctx.drawImage(i, (i.width - w * k) / 2, (i.height - h * k) / 2, w * k, h * k, a, b, w, h);
  } else {
    ctx.fillStyle = colorCss(mix(m.col, [0, 0, 0], 0.6));
    ctx.fillRect(a, b, w, h);
    const z = min(w, h) * 0.66;
    if (appIcons[m.app?.[0]]) {
      ctx.drawImage(appIcons[m.app[0]], a + (w - z) / 2, b + (h - z) / 2, z, z);
    }
  }
  ctx.restore();
}

function drawPauseMark(ctx, a, b, s) {
  ctx.fillStyle = "rgba(0,0,0,.5)";
  fillRoundRect(ctx, a, b, s, s, s * 0.13);
  ctx.fillStyle = "#fff";
  fillRoundRect(ctx, a + s * 0.36, b + s * 0.33, s * 0.1, s * 0.34, 3);
  fillRoundRect(ctx, a + s * 0.54, b + s * 0.33, s * 0.1, s * 0.34, 3);
}

function drawMoreCovers(ctx, n, a, b, w, h, r, z) {
  ctx.fillStyle = "rgba(0,0,0,.66)";
  fillRoundRect(ctx, a, b, w, h, r);
  drawText(ctx, "+" + n, a + w / 2, b + h / 2 + z * 0.36, z, "#fff", "center", 700);
}

const MOSAICS = [
  [[0, 0, 1, 1]],
  [
    [0, 0, 0.5, 1],
    [0.5, 0, 0.5, 1],
  ],
  [
    [0, 0, 0.5, 1],
    [0.5, 0, 0.5, 0.5],
    [0.5, 0.5, 0.5, 0.5],
  ],
  [
    [0, 0, 0.5, 0.5],
    [0.5, 0, 0.5, 0.5],
    [0, 0.5, 0.5, 0.5],
    [0.5, 0.5, 0.5, 0.5],
  ],
];

/* next to the volume: one cover, or every playing one sharing the same square */
export function drawMosaic(ctx, a, b, s) {
  pruneMedia();
  const l = livePlayers();
  if (l.length < 2 && mediaItems.length < 2) {
    if (l[0]) {
      l[0].mos = [0, 0, 1, 1, time];
    }
    drawCover(ctx, a, b, s);
    if (!state.play) {
      drawPauseMark(ctx, a, b, s);
    }
    return;
  }
  const M = MOSAICS[min(4, max(1, l.length)) - 1];
  for (const m of [...mediaItems.filter((q) => q.leaving), ...l.slice(0, 4)]) {
    const i = l.indexOf(m);
    const r = moveTowards(m, "mos", i < 0 ? m.mos || [0.25, 0.25, 0.5, 0.5] : M[i]);
    const p = presence(m);
    const g = 1.5;
    const w = r[2] * s - 2 * g;
    const h = r[3] * s - 2 * g;
    const z = 0.7 + 0.3 * p;
    ctx.save();
    ctx.globalAlpha = p;
    const x = a + r[0] * s + g + (w * (1 - z)) / 2;
    const y = b + r[1] * s + g + (h * (1 - z)) / 2;
    drawClipped(ctx, m, x, y, w * z, h * z, 7);
    if (i === 3 && l.length > 4) {
      drawMoreCovers(ctx, l.length - 3, x, y, w * z, h * z, 7, 16);
    }
    ctx.restore();
  }
}

/* Now Playing with two or more sources: all at once, each with its cover and name */

let timeStep = 0.1;

export function updateSpectrum() {
  const real = time - lastLevel < 3 && realBands;
  const e =
    state.play && !state.none ? 0.55 + 0.25 * sin(time * 0.7) + 0.35 * max(0, sin(time * 5.2)) ** 6 : 0;
  const g = state.mute ? 0 : (settings.out / 100) ** 0.5;
  for (let i = 0; i < BANDS; i++) {
    let q = real
      ? realBands[min(23, floor((i / BANDS) * 24))]
      : e *
        (1.15 - (i / BANDS) * 0.7) *
        (0.5 + 0.42 * sin(time * 3 + i * 0.55) * sin(time * 1.7 + i * 0.23) + 0.16 * sin(time * 9 + i * 1.3));
    q = max(0, q) * g;
    spectrum[i] += (q - spectrum[i]) * (1 - (q > spectrum[i] ? 0.3 : 0.65) ** (timeStep * 10));
  }
  micLevel = state.mic ? 0.25 + 0.15 * sin(time * 2) : 0;
}

let measuring = false;

export function startAudio() {
  setInterval(() => {
    const q = activeSources.length > 0 && state.play && !state.none && visibleActions.size > 0;
    if (q !== measuring && connection) {
      measuring = q;
      sendToHelper({ c: "level", v: q });
    }
  }, 1500);
}

export function setTrackPosition(value) {
  trackPosition = value;
}

export function setCoverProgress(value) {
  coverProgress = value;
}

export function setBeat(value) {
  beat = value;
}

export function setTimeStep(value) {
  timeStep = value;
}
