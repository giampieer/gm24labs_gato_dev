import { drawIcon, appIcons } from "./icons.js";
import { motion, time } from "../state.js";
import { drawRoundGlass } from "./glass.js";
import { PI, TAU, cos, luminance, max, mix, min, sin } from "../util.js";

export const WIDTH = 800;
export const HEIGHT = 480;
export const KEY_SIZE = 150;

export function setFont(ctx, s, w = 600) {
  return (ctx.font = `${w} ${s}px "Avenir Next",Avenir,"Segoe UI",sans-serif`);
}

export function drawText(ctx, t, a, b, s, c = "#fff", al = "left", w = 600, mx) {
  ctx.fillStyle = c;
  ctx.textAlign = al;
  setFont(ctx, s, w);
  if (mx) {
    ctx.fillText(t, a, b, mx);
  } else {
    ctx.fillText(t, a, b);
  }
}

export function fillRoundRect(ctx, a, b, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(a, b, max(0, w), h, r);
  ctx.fill();
}

export function drawRing(ctx, cx, cy, r, v, c, lw = 6) {
  ctx.lineWidth = lw;
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(255,255,255,.22)";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.stroke();
  if (v > 0) {
    ctx.strokeStyle = c;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -PI / 2, -PI / 2 + TAU * min(1, v));
    ctx.stroke();
  }
}

export function lighten(c) {
  while (luminance(c) < 0.42) {
    c = mix(c, [255, 255, 255], 0.12);
  }
  return c;
}

/* fixed-width digits, so clocks do not jitter */
const digitWidths = {};

export function drawDigits(ctx, t, a, b, s, c = "#fff", al = "left", w = 700) {
  setFont(ctx, s, w);
  const k = s + "|" + w;
  const d =
    digitWidths[k] || (digitWidths[k] = max(..."0123456789".split("").map((q) => ctx.measureText(q).width)));
  const L = [...String(t)].map((q) => (/\d/.test(q) ? d : ctx.measureText(q).width));
  const W1 = L.reduce((p, q) => p + q, 0);
  let o = al === "right" ? a - W1 : al === "center" ? a - W1 / 2 : a;
  [...String(t)].forEach((q, i) => {
    drawText(ctx, q, o + L[i] / 2, b, s, c, "center", w);
    o += L[i];
  });
}

export function drawMarquee(ctx, t, a, b, w, s, wt = 700, c = "#fff") {
  ctx.save();
  ctx.beginPath();
  ctx.rect(a, b - s * 1.1, w, s * 1.5);
  ctx.clip();
  setFont(ctx, s, wt);
  const ov = max(0, ctx.measureText(t).width - w + 4);
  drawText(
    ctx,
    t,
    a - ov * (motion ? 0.5 - 0.5 * cos(min(1, ((time * 0.11) % 1) * 1.3) * TAU) : 0),
    b,
    s,
    c,
    "left",
    wt,
  );
  ctx.restore();
}

export function keyBackgroundX(i) {
  return 13 + 219 * (i % 4);
}

export function keyBackgroundY(i) {
  return i < 4 ? 12 : 172;
}

export function keyX(i) {
  return 25 + 200 * (i % 4);
}

export function keyY(i) {
  return i < 4 ? 0 : 180;
}

export function drawBadge(ctx, a, b, n, ph = 0) {
  const z = 1 + 0.1 * motion * max(0, sin(time * 2.6 + ph)) ** 8;
  const v = n >= 99 ? "99+" : n;
  const w = n >= 99 ? 42 : 28;
  ctx.save();
  /* the width grows inward so it stays inside the key */
  ctx.translate(a - (w - 28) / 2, b);
  ctx.scale(z, z);
  ctx.fillStyle = "#e3262e";
  fillRoundRect(ctx, -w / 2, -14, w, 28, 14);
  drawText(ctx, v, 0, 7, 19, "#fff", "center", 700);
  ctx.restore();
}

/* touch strip: x0 = left edge of each 400 px half */
export const STRIP_Y = 380;

export function drawEmpty(ctx, x0, g, a, b) {
  drawIcon(ctx, g, x0 + 34, STRIP_Y + 47 + 2 * motion * sin(time * 2), 36);
  drawMarquee(ctx, a, x0 + 64, STRIP_Y + 43, 126, 17, 700);
  drawMarquee(ctx, b, x0 + 64, STRIP_Y + 65, 126, 14, 500);
}

/* the app icon; if there is none, a circle with its initial */
export function drawAppIcon(ctx, p, n, cx, cy, s, gl) {
  if (appIcons[p]) return ctx.drawImage(appIcons[p], cx - s / 2, cy - s / 2, s, s);
  ctx.fillStyle = "#5b6470";
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.44, 0, TAU);
  ctx.fill();
  if (n) {
    drawText(ctx, n[0].toUpperCase(), cx, cy + s * 0.17, s * 0.48, "#fff", "center", 700);
  } else {
    drawIcon(ctx, gl, cx, cy, s * 0.5, "#fff", 1, 2.2);
  }
}

export function drawGlassPanel(ctx, a, b, w, h, r, al = 0.56) {
  drawRoundGlass(ctx, a, b, w, h, r, { tint: `rgba(16,16,20,${al})`, edge: 9, shine: 1 });
}

export const CALL_GREEN = "#30d158";
export const CALL_RED = "#ff3b30";
