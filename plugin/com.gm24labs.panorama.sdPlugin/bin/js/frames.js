import { createCanvas } from "@napi-rs/canvas";

import { settings, log } from "./config.js";
import { advanceVideos, paintBackground } from "./drawing/background.js";
import { drawStrip } from "./views/strip.js";
import { WIDTH, STRIP_Y, keyX, keyY, drawText } from "./drawing/canvas.js";
import { drawKey } from "./views/keys.js";
import {
  toast,
  targetPage,
  state,
  setMotion,
  setPosition,
  setTime,
  toastStart,
  slideStart,
  ui,
  motion,
  position,
  slideDirection,
  smooth,
  time,
} from "./state.js";
import { dockApps } from "./features/apps.js";
import {
  updateSpectrum,
  coverProgress,
  spectrum,
  setCoverProgress,
  setTimeStep,
  setTrackPosition,
  setBeat,
  trackPosition,
  beat,
} from "./features/audio.js";
import { visibleKeys } from "./features/folders.js";
import { currentUsage } from "./features/claude.js";
import { wallpapersReady } from "./features/wallpapers.js";
import { drawIncomingCall, call } from "./features/calls.js";
import { drawNotifications } from "./features/notifications.js";
import { MAX_WAIT, createThrottle } from "./throttle.js";
import { BASE, packetsPerSecond, allocate } from "./budget.js";
import { sendEvent, socket, uuid, visibleActions } from "./streamdeck.js";
import { max, min, ease } from "./util.js";

const keyCanvas = createCanvas(144, 144);
const keyCtx = keyCanvas.getContext("2d");
const stripCanvas = createCanvas(800, 100);
const stripCtx = stripCanvas.getContext("2d");
const quarterCanvas = createCanvas(200, 100);
const quarterCtx = quarterCanvas.getContext("2d");
const finalKeyCanvas = createCanvas(144, 144);
const finalKeyCtx = finalKeyCanvas.getContext("2d");
const finalStripCanvas = createCanvas(800, 100);
const finalStripCtx = finalStripCanvas.getContext("2d");

/* last step: stronger color on everything, icons included */
export function applyIntensity() {
  finalKeyCtx.filter =
    finalStripCtx.filter = `saturate(${1 + settings.col * 0.0032}) contrast(${1 + settings.col * 0.0006})`;
}

const startTime = performance.now();
let frameNumber = 0;
let lastFrame = startTime;
/* reset() goes back to the basic smoothing, which leaves jagged edges when an icon or a cover is shrunk */
function resetCanvas(ctx) {
  ctx.reset();
  ctx.imageSmoothingQuality = "high";
}

/* The Stream Deck app compresses every image again before the cable, so what it receives must be almost
   lossless. Only at 100 does the encoder keep color at full resolution (4:4:4); PNG looks the same and takes
   four times longer. */
const JPEG_QUALITY = 100;

const emptyMetrics = () => ({ n: 0, ms: 0, section: 0, key: 0, skipped: 0, packets: 0 });
let metrics = emptyMetrics();

/* encoding in threads keeps the main one free to handle touches; encode() copies the canvas before returning */
async function sendImage(v, c, canvas, ev, mk) {
  if (v.busy) return;
  v.busy = true;
  try {
    const b = await canvas.encode("jpeg", JPEG_QUALITY);
    const h = b.toString("base64");
    if (h === v.h || visibleActions.get(c) !== v) return;
    v.h = h;
    metrics[v.k === "Encoder" ? "section" : "key"]++;
    sendEvent({ event: ev, context: c, payload: mk("data:image/jpeg;base64," + h) });
  } catch (e) {
    log("ERROR image", e.message);
  } finally {
    v.busy = false;
  }
}

function drawFrame() {
  const t = performance.now();
  const dt = min(0.3, (t - lastFrame) / 1e3);
  lastFrame = t;
  setTime((t - startTime) / 1e3);
  setTimeStep(dt);
  {
    const q = (time - slideStart) / 0.22;
    setPosition(q < 1 && motion ? targetPage - slideDirection * (1 - ease(max(0, q))) : targetPage);
    const k = 1 - 0.02 ** (dt * 3);
    smooth.bri += (settings.bri - smooth.bri) * k;
    smooth.out += (settings.out - smooth.out) * k;
    for (const n of ["tok", "ctk"]) {
      smooth[n] += ((currentUsage[n] || 0) - smooth[n]) * k;
    }
  }
  setMotion(settings.mot / 100);
  if (!wallpapersReady || !dockApps.length || !visibleActions.size) return;
  for (const k in ui.press) {
    if (time - ui.press[k] > 0.8) {
      delete ui.press[k];
    }
  }
  if (socket?.bufferedAmount > 1.5e6 || (pingStart && t - pingStart > MAX_WAIT)) {
    metrics.skipped++;
    return;
  }
  updateSpectrum();
  advanceVideos();
  setCoverProgress(motion ? min(1, coverProgress + dt * 2) : 1);
  if (state.play && !state.none) {
    setTrackPosition(trackPosition + dt);
  }
  setBeat(beat + (((spectrum[2] + spectrum[4]) / 2) * (state.play ? 1 : 0) - beat) * (1 - 0.5 ** (dt * 10)));
  if (ui.flip && time - ui.flip.t > 0.5) {
    ui.flip = null;
  }
  frameNumber++;
  const plan = allocate(activity());
  metrics.packets += packetsPerSecond(plan);
  const isDue = (d, phase) => (frameNumber + phase) % d === 0;
  let strip = false;
  for (const [c, v] of visibleActions) {
    if (v.k === "Encoder") {
      strip ||= !v.h || isDue(plan.sections[v.i], 0);
      continue;
    }
    if (v.h && !isDue(plan.keys[v.i] ?? 6, v.i)) continue;
    /* if a drawing failed halfway, its transparency does not leak into the next one */
    resetCanvas(keyCtx);
    keyCtx.setTransform(0.96, 0, 0, 0.96, -keyX(v.i) * 0.96, -keyY(v.i) * 0.96);
    drawKey(keyCtx, v.i);
    finalKeyCtx.drawImage(keyCanvas, 0, 0);
    sendImage(v, c, finalKeyCanvas, "setImage", (image) => ({ image, target: 0 }));
  }
  if (strip) {
    resetCanvas(stripCtx);
    stripCtx.setTransform(1, 0, 0, 1, 0, -STRIP_Y);
    if (call?.e === "incoming" && call.visible) {
      paintBackground(stripCtx, 0, STRIP_Y, WIDTH, 100, 0.3, true);
      drawIncomingCall(stripCtx);
    } else {
      drawStrip(stripCtx);
      drawNotifications(stripCtx);
    }
    if (time - toastStart < 3) {
      stripCtx.setTransform(1, 0, 0, 1, 0, 0);
      stripCtx.fillStyle = "rgba(0,0,0,.88)";
      stripCtx.fillRect(400, 0, 400, 100);
      drawText(stripCtx, toast, 600, 57, 21, "#fff", "center", 600, 380);
    }
    stripCtx.setTransform(1, 0, 0, 1, 0, -STRIP_Y);
    finalStripCtx.drawImage(stripCanvas, 0, 0);
    for (const [c, v] of visibleActions) {
      if (v.k === "Encoder" && (!v.h || isDue(plan.sections[v.i], 0))) {
        quarterCtx.drawImage(finalStripCanvas, -200 * v.i, 0);
        sendImage(v, c, quarterCanvas, "setFeedback", (f) => ({ f }));
      }
    }
  }
  metrics.n++;
  metrics.ms += performance.now() - t;
}

const throttle = createThrottle();
let pingStart = 0;
let maxLatency = 0;
let slowdowns = 0;

/* what is moving and what the person is using: that goes first */
export function activity() {
  const sections = Object.keys(ui.activity)
    .filter((i) => time - ui.activity[i] < 0.8)
    .map(Number);
  const list = visibleKeys();
  const keys = Object.keys(ui.press)
    .map((k) => list.indexOf(k))
    .filter((i) => i >= 0);
  const mode = ui.flip
    ? "folder"
    : position !== targetPage
      ? "page"
      : ui.view === "term"
        ? "terminal"
        : "idle";
  return { mode, sections, keys, limit: settings.fps, factor: throttle.factor };
}

export function onPong() {
  if (!pingStart) return;
  const l = performance.now() - pingStart;
  pingStart = 0;
  maxLatency = max(maxLatency, l);
  if (throttle.record(l)) slowdowns++;
}

export function startFrames() {
  applyIntensity();
  setInterval(() => {
    if (pingStart && performance.now() - pingStart > 1500) {
      onPong();
    }
    if (!pingStart && visibleActions.size && socket?.readyState === 1) {
      pingStart = performance.now();
      sendEvent({ event: "getGlobalSettings", context: uuid });
    }
  }, 1000);
  setInterval(logPerformance, 30000);
  scheduleFrames();
}

let nextFrame = performance.now();

function scheduleFrames() {
  try {
    drawFrame();
  } catch (e) {
    log("ERROR frame", e.stack);
  }
  const p = 1e3 / BASE;
  const n = performance.now();
  nextFrame = max(nextFrame + p, n + 4);
  setTimeout(scheduleFrames, nextFrame - n);
}

function logPerformance() {
  if (metrics.n) {
    const keys = [...visibleActions.values()].filter((v) => v.k !== "Encoder").length;
    log(
      `performance: touch strip ${(metrics.section / 120).toFixed(1)} frames/s, keys ${(metrics.key / 30 / max(1, keys)).toFixed(1)}, ${(metrics.ms / metrics.n).toFixed(1)} ms per round, packets ${(metrics.packets / metrics.n).toFixed(0)}/s, skipped ${metrics.skipped}, throttle ${throttle.factor.toFixed(2)}, slowdowns ${slowdowns}, response ${maxLatency.toFixed(0)} ms, memory ${(process.memoryUsage().rss / 1048576).toFixed(0)} MB`,
    );
  }
  metrics = emptyMetrics();
  maxLatency = 0;
  slowdowns = 0;
}

export function restartPacing() {
  throttle.restart();
}
