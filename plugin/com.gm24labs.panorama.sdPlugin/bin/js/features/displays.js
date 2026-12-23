import { loadImage } from "@napi-rs/canvas";

import { sendToHelper } from "../helper.js";
import { drawIcon } from "../drawing/icons.js";
import { ui, motion, time } from "../state.js";
import { min } from "../util.js";

/* connected displays, left to right as on the desktop: {id, n name, w, h, act has the pointer, x, y pointer
   from 0 to 1, mini thumbnail file} */
export let displays = [];
const thumbnails = new Map();

export function findDisplay(id) {
  return displays.find((p) => String(p.id) === id);
}

export async function onDisplays(o) {
  const before = displays;
  displays = o.l.map((p) => {
    const v = before.find((q) => q.id === p.id);
    return { ...p, px: v?.px ?? p.x, py: v?.py ?? p.y, t: v?.t ?? time };
  });
  if (ui.view === "displays" && ui.sub * 6 >= displays.length) {
    ui.sub = 0;
  }
  for (const p of o.l) {
    if (p.mini && thumbnails.get(p.id)?.v !== p.v) {
      try {
        thumbnails.set(p.id, { v: p.v, i: await loadImage(p.mini) });
      } catch {}
    }
  }
}

/* live thumbnails are requested only while the folder is open */
let watching = false;

export function watchDisplays(v) {
  if (v === watching) return;
  watching = v;
  sendToHelper({ c: "displays", v });
}

/* a helper that just opened starts without thumbnails */
export function reconnectDisplays() {
  watching = false;
  watchDisplays(ui.view === "displays");
}

/* moves the pointer to the center of that display and activates its front window */
export function goToDisplay(id) {
  const p = findDisplay(id);
  if (p) {
    sendToHelper({ c: "display", id: p.id });
  }
}

function drawPointer(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  [
    [0, 0],
    [0, 19],
    [4.6, 15],
    [7.8, 22],
    [11, 20.6],
    [7.9, 13.8],
    [14, 13.4],
  ].forEach(([a, b]) => ctx.lineTo(a, b));
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#000";
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.restore();
}

/* thumbnail with the real proportions; displays without the pointer are dimmer */
export function drawDisplay(ctx, p, cx, cy) {
  const k = min(124 / p.w, 80 / p.h);
  const w = p.w * k;
  const h = p.h * k;
  const a = cx - w / 2;
  const b = cy - h / 2;
  const q = motion ? 1 - 0.002 ** min(0.1, time - p.t) : 1;
  p.t = time;
  p.px += (p.x - p.px) * q;
  p.py += (p.y - p.py) * q;
  const i = thumbnails.get(p.id)?.i;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(a, b, w, h, 9);
  ctx.clip();
  if (i) {
    ctx.drawImage(i, a, b, w, h);
  } else {
    ctx.fillStyle = "rgba(0,0,0,.45)";
    ctx.fillRect(a, b, w, h);
    drawIcon(ctx, "desk", cx, cy, 40);
  }
  if (p.act) {
    drawPointer(ctx, a + p.px * w, b + p.py * h);
  } else {
    ctx.fillStyle = "rgba(0,0,0,.42)";
    ctx.fillRect(a, b, w, h);
  }
  ctx.restore();
}
