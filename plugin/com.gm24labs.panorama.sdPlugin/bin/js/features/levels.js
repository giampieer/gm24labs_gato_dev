import { settings } from "../config.js";
import { stripAccent } from "../drawing/background.js";
import { drawIcon } from "../drawing/icons.js";
import { STRIP_Y, drawDigits, fillRoundRect, drawText, drawMarquee } from "../drawing/canvas.js";
import { drawRoundGlass } from "../drawing/glass.js";
import { state, motion, smooth, time } from "../state.js";
import { TAU, colorCss, floor, max, min, round, sin } from "../util.js";
import { trackColor, drawMosaic, spectrum, hasSeveral, playingNames, currentTrack, tracks } from "./audio.js";

export function drawBrightness(ctx) {
  const v = smooth.bri / 100;
  const accent = stripAccent();
  ctx.save();
  ctx.translate(33, STRIP_Y + 28);
  ctx.rotate(time * 0.35);
  ctx.fillStyle = ctx.strokeStyle = "#fff";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(0, 0, 6 + 2 * v, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 8; i++) {
    ctx.rotate(TAU / 8);
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(13 + 6 * v + 1.2 * sin(time * 3 + i), 0);
    ctx.stroke();
  }
  ctx.restore();
  drawText(ctx, "Brillo", 60, STRIP_Y + 35, 20);
  drawDigits(ctx, round(settings.bri) + "%", 184, STRIP_Y + 35, 20, "#fff", "right");
  /* the waves reach exactly the percentage; the rest is a thin line */
  const a = 18;
  const w = 164;
  const y = STRIP_Y + 70;
  const e = a + w * v;
  const wave = (q, k, am) =>
    y + am * min(1, (q - a) / 14) * min(1, max(0, e - q) / 14) * sin((q - a) * 0.085 * k - time * 3.2 * k);
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(255,255,255,.35)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(e, y);
  ctx.lineTo(a + w, y);
  ctx.stroke();
  for (const [k, am, lw, c] of [
    [0.8, 8, 2.5, colorCss(accent, 0.6)],
    [1, 6 + 4 * v, 5, "#fff"],
  ]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(a, y);
    for (let q = a; q < e; q += 3) {
      ctx.lineTo(q, wave(q, k, am * motion));
    }
    ctx.lineTo(e, y);
    ctx.stroke();
  }
  /* the control is white at rest and turns to glass while you turn */
  const g = min(1, Math.abs(settings.bri - smooth.bri) / 3);
  const w2 = 9 + 11 * g;
  const h2 = 9 + 4 * g;
  if (g > 0.05) {
    drawRoundGlass(ctx, e - w2, y - h2, w2 * 2, h2 * 2, h2, {
      tint: "rgba(255,255,255,.18)",
      edge: 5,
      shine: 1,
    });
  }
  ctx.fillStyle = `rgba(255,255,255,${1 - 0.85 * g})`;
  fillRoundRect(ctx, e - w2, y - h2, w2 * 2, h2 * 2, h2);
}

export function drawOutput(ctx) {
  const accent = trackColor();
  const silent = state.none;
  for (let i = 0; i < 24; i++) {
    const h = max(2, min(17, spectrum[floor(i * 2.2)] * 24));
    ctx.fillStyle = colorCss(accent, 0.95);
    fillRoundRect(ctx, 216 + i * 7.1, STRIP_Y + 90 - h, 5, h, 2);
  }
  if (silent) {
    ctx.fillStyle = "rgba(255,255,255,.16)";
    fillRoundRect(ctx, 212, STRIP_Y + 8, 58, 58, 9);
    drawIcon(ctx, "out", 241, STRIP_Y + 37, 34);
  } else {
    drawMosaic(ctx, 212, STRIP_Y + 8, 62);
  }
  const a = 292;
  const w = 96;
  drawText(ctx, "Salida", a, STRIP_Y + 24, 16);
  drawDigits(ctx, state.mute ? "Mudo" : round(settings.out) + "%", a + w, STRIP_Y + 24, 16, "#fff", "right");
  ctx.fillStyle = "rgba(255,255,255,.25)";
  fillRoundRect(ctx, a, STRIP_Y + 33, w, 8, 4);
  ctx.fillStyle = state.mute ? "rgba(255,255,255,.4)" : "#fff";
  fillRoundRect(ctx, a, STRIP_Y + 33, max(8, (w * smooth.out) / 100), 8, 4);
  drawMarquee(
    ctx,
    silent ? "Nada suena" : hasSeveral() ? playingNames() : tracks[currentTrack][1],
    a,
    STRIP_Y + 60,
    w,
    15,
    600,
  );
}
