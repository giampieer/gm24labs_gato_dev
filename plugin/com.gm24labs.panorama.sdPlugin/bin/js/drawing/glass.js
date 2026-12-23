import { createCanvas } from "@napi-rs/canvas";

import { motion, time } from "../state.js";
import { max, min, sin } from "../util.js";

/* Liquid Glass: blurs what is behind, catches light on the edge and carries a thin moving shine. Only for
   things that float (notifications, calls, selection, controls while turning), never for icons. */
const near = createCanvas(220, 60);
const far = createCanvas(80, 24);
const nearCtx = near.getContext("2d");
const farCtx = far.getContext("2d");
const MARGIN = 14;

/* tracePath draws the outline; box = [x, y, width, height] that contains it */
export function drawGlass(ctx, tracePath, [x, y, w, h], { tint, edge = 0, shine = 0 }) {
  const m = ctx.getTransform();
  const toDevice = (a, b) => [m.a * a + m.c * b + m.e, m.b * a + m.d * b + m.f];
  const P = [toDevice(x, y), toDevice(x + w, y), toDevice(x, y + h), toDevice(x + w, y + h)];
  const a = min(...P.map((p) => p[0]));
  const b = min(...P.map((p) => p[1]));
  const an = max(...P.map((p) => p[0])) - a;
  const al = max(...P.map((p) => p[1])) - b;
  if (an < 2 || al < 2) return;
  const L = ctx.canvas;
  const sx = max(0, a - MARGIN);
  const sy = max(0, b - MARGIN);
  const sw = min(L.width, a + an + MARGIN) - sx;
  const sh = min(L.height, b + al + MARGIN) - sy;
  if (sw < 2 || sh < 2) return;
  /* shrinking and enlarging again blurs almost for free */
  const cw = max(2, min(220, Math.round(sw / 4)));
  const ch = max(2, min(60, Math.round(sh / 4)));
  const lw = max(2, min(80, Math.round(sw / 20)));
  const lh = max(2, min(24, Math.round(sh / 20)));
  nearCtx.drawImage(L, sx, sy, sw, sh, 0, 0, cw, ch);
  farCtx.drawImage(near, 0, 0, cw, ch, 0, 0, lw, lh);
  nearCtx.drawImage(far, 0, 0, lw, lh, 0, 0, cw, ch);
  ctx.save();
  ctx.beginPath();
  tracePath(ctx);
  ctx.save();
  ctx.clip();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(near, 0.5, 0.5, cw - 1, ch - 1, sx, sy, sw, sh);
  ctx.restore();
  ctx.fillStyle = tint;
  ctx.fill();
  if (edge) {
    /* the edge catches light and fades inward, with no line */
    ctx.save();
    ctx.clip();
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, "rgba(255,255,255,.045)");
    g.addColorStop(0.45, "rgba(255,255,255,.008)");
    g.addColorStop(1, "rgba(255,255,255,.03)");
    ctx.strokeStyle = g;
    for (const k of [2, 1.4, 0.9, 0.5]) {
      ctx.lineWidth = edge * k;
      ctx.stroke();
    }
    ctx.restore();
  }
  if (shine) {
    const d = 0.5 + 0.22 * motion * sin(time * 0.7);
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, `rgba(255,255,255,${0.5 * shine})`);
    g.addColorStop(max(0.05, d - 0.2), `rgba(255,255,255,${0.06 * shine})`);
    g.addColorStop(min(0.95, d + 0.2), `rgba(255,255,255,${0.1 * shine})`);
    g.addColorStop(1, `rgba(255,255,255,${0.42 * shine})`);
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawRoundGlass(ctx, x, y, w, h, r, o) {
  drawGlass(ctx, (c) => c.roundRect(x, y, w, h, min(r, w / 2, h / 2)), [x, y, w, h], o);
}
