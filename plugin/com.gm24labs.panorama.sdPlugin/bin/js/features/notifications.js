import path from "node:path";

import { openTarget, sendToHelper } from "../helper.js";
import { settings } from "../config.js";
import { WIDTH, STRIP_Y, setFont, drawAppIcon, drawGlassPanel, drawText } from "../drawing/canvas.js";
import { motion, time } from "../state.js";
import { loadIcon, appNames } from "./apps.js";
import { countMessage } from "./chat.js";
import { max, min, ease } from "../util.js";

export function onNotificationFailed(o) {
  if (o.p) {
    openTarget(o.p);
  }
}

/* no queue: all recent ones are visible at once, the newest on the left */
const active = [];
const COLUMNS = 3;

function liveNotifications() {
  return active.filter((n) => !n.dismissed);
}

export function hasNotification() {
  return liveNotifications().length > 0;
}

export function dismissNotifications() {
  for (const n of liveNotifications()) {
    n.dismissed = time || 0.001;
  }
}

export function openNotification(x = 0) {
  const n =
    liveNotifications().find((q) => q.slot && x >= q.slot[0] && x < q.slot[0] + q.slot[1]) ||
    liveNotifications()[0];
  if (!n) return;
  sendToHelper({ c: "notif", k: n.k, p: n.p });
  n.dismissed = time;
}

const NO_CONTENT =
  /^(ahora|now|hace .*|\d+ ?(s|m|min|h|hr).*( ago)?|ayer.*|yesterday.*|\d{1,2}:\d\d.*|notificaci[oó]n(es)?|notifications?)$/i;

/* The app is identified by its path (o.p), sent by the helper. The name is only plan B: macOS gives it
   translated («Mensajes») while the file is called something else (Messages.app). */
function identifyApp(o, pieces) {
  if (o.p) {
    const file = path.basename(o.p, ".app");
    const short = appNames[o.p];
    return [o.p, short && short !== file ? short : o.app || file];
  }
  const n = (o.app || pieces[0] || "").trim().toLowerCase();
  const l = Object.entries(appNames);
  return (
    l.find((q) => path.basename(q[0], ".app").toLowerCase() === n) ||
    l.find((q) => q[1].toLowerCase() === n) || ["", o.app || ""]
  );
}

export function onNotification(o) {
  const d = o.d || "";
  const x = (o.x || []).filter((q) => q[1] && !NO_CONTENT.test(q[1].trim()));
  const id = (n) => x.find((q) => q[0] === n)?.[1];
  const pieces = d.split(/, |\n/);
  const [p, app] = identifyApp(o, pieces);
  const L = [...new Set(x.length ? x.map((q) => q[1].trim()) : pieces)].filter(
    (t) => t && t !== d && t.toLowerCase() !== app.toLowerCase() && !NO_CONTENT.test(t),
  );
  const ti = (id("title") || L[0] || app || "Notificación").trim();
  const body = (id("body") ? [id("subtitle"), id("body")] : L.filter((t) => t !== ti))
    .filter(Boolean)
    .join(". ")
    .replace(/\s+/g, " ");
  countMessage(p, [ti, id("subtitle")]);
  if (settings.notif === 2) return;
  loadIcon(p);
  const hideContent = settings.notif === 1;
  active.unshift({
    k: o.k,
    p,
    app,
    ti: hideContent ? app || "Notificación" : ti,
    body: hideContent ? "Tienes una notificación nueva" : body,
    arrivedAt: Date.now(),
    duration: min(8, 5 + body.length / 50),
    t: 0,
  });
}

function fitText(ctx, t, w) {
  if (ctx.measureText(t).width <= w) return t;
  while (t.length > 1 && ctx.measureText(t + "…").width > w) {
    t = t.slice(0, -1);
  }
  return t.trimEnd() + "…";
}

function splitLines(ctx, t, w, n) {
  const R = [""];
  for (const p of t.split(" ")) {
    const q = (R.at(-1) + " " + p).trim();
    if (R.length === n || ctx.measureText(q).width <= w) {
      R[R.length - 1] = q;
    } else {
      R.push(p);
    }
  }
  return R.map((l) => fitText(ctx, l, w));
}

function timeAgo(n) {
  const s = Math.floor((Date.now() - n.arrivedAt) / 1000);
  return s < 5 ? "ahora" : s < 60 ? `hace ${s} s` : `hace ${Math.floor(s / 60)} min`;
}

function drawOne(ctx, n, a, w, total) {
  const alone = total === 1;
  const side = alone ? 68 : total === 2 ? 56 : 46;
  const cx = a + (alone ? 54 : 16 + side / 2);
  /* the icon arrives with a small bounce and stays still */
  const q = min(1, (time - n.t) / 0.6);
  const z = motion ? 1 - 0.35 * Math.exp(-q * 6) * Math.cos(q * 11) * (1 - q) : 1;
  drawAppIcon(ctx, n.p, n.app, cx, STRIP_Y + 50, side * z, "bell");
  const tx = cx + side / 2 + (alone ? 16 : 12);
  const tw = a + w - tx - (alone ? 24 : 12);
  const footer = [n.app !== n.ti && n.app, timeAgo(n)].filter(Boolean).join(", ");
  if (alone) {
    drawText(ctx, footer, a + w - 24, STRIP_Y + 33, 16, "rgba(255,255,255,.8)", "right", 500);
    const available = tw - ctx.measureText(footer).width - 16;
    setFont(ctx, 22, 700);
    drawText(ctx, fitText(ctx, n.ti, available), tx, STRIP_Y + 34, 22, "#fff", "left", 700);
    setFont(ctx, 19, 500);
    const L = splitLines(ctx, n.body, tw, 2);
    L.forEach((l, i) =>
      drawText(
        ctx,
        l,
        tx,
        STRIP_Y + (L.length > 1 ? 59 : 66) + i * 24,
        19,
        "rgba(255,255,255,.94)",
        "left",
        500,
      ),
    );
    return;
  }
  setFont(ctx, 18, 700);
  drawText(ctx, fitText(ctx, n.ti, tw), tx, STRIP_Y + 28, 18, "#fff", "left", 700);
  setFont(ctx, 16, 500);
  splitLines(ctx, n.body, tw, 2).forEach((l, i) =>
    drawText(ctx, l, tx, STRIP_Y + 48 + i * 18, 16, "rgba(255,255,255,.94)", "left", 500),
  );
  setFont(ctx, 14, 500);
  drawText(ctx, fitText(ctx, footer, tw), tx, STRIP_Y + 86, 14, "rgba(255,255,255,.86)", "left", 500);
}

/* four or more: the latest two in full and the rest as app icons */
function drawRest(ctx, L, a, w) {
  const n = min(4, L.length);
  const step = min(48, (w - 68) / n);
  for (let i = n - 1; i >= 0; i--) {
    drawAppIcon(ctx, L[i].p, L[i].app, a + 44 + i * step, STRIP_Y + 40, 46, "bell");
  }
  drawText(ctx, `${L.length} más`, a + 24, STRIP_Y + 84, 16, "#fff", "left", 600);
}

export function drawNotifications(ctx) {
  for (let i = active.length - 1; i >= 0; i--) {
    const n = active[i];
    n.t ||= time;
    if (!n.dismissed && time - n.t > n.duration) {
      n.dismissed = time;
    }
    if (n.dismissed && time - n.dismissed > 0.26) {
      active.splice(i, 1);
    }
  }
  if (!active.length) return;
  const V = liveNotifications();
  const L = V.length ? V : active;
  const total = min(COLUMNS, L.length);
  const w = WIDTH / total;
  const fade = V.length
    ? min(1, (time - min(...active.map((n) => n.t))) / 0.18)
    : 1 - (time - max(...active.map((n) => n.dismissed))) / 0.26;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, STRIP_Y, WIDTH, 100);
  ctx.clip();
  ctx.fillStyle = `rgba(0,0,0,${0.45 * (motion ? max(0, fade) : 1)})`;
  ctx.fillRect(0, STRIP_Y, WIDTH, 100);
  const rest = L.length > COLUMNS ? L.slice(COLUMNS - 1) : [];
  L.slice(0, rest.length ? COLUMNS - 1 : COLUMNS).forEach((n, i) => {
    /* the new one drops in; the ones already there slide to the right */
    const s = (n.slot ||= [i * w, w, time]);
    const k = motion ? 1 - 0.0006 ** min(0.1, time - s[2]) : 1;
    s[0] += (i * w - s[0]) * k;
    s[1] += (w - s[1]) * k;
    s[2] = time;
    const e = motion ? ease(min(1, (time - n.t) / 0.38)) : 1;
    ctx.save();
    ctx.beginPath();
    ctx.rect(s[0], STRIP_Y, s[1], 100);
    ctx.clip();
    ctx.globalAlpha = max(0, V.length ? e : fade);
    ctx.translate(0, -34 * (1 - e));
    drawGlassPanel(ctx, s[0] + 4, STRIP_Y + 4, s[1] - 8, 92, 30);
    drawOne(ctx, n, s[0], s[1], total);
    ctx.restore();
  });
  if (rest.length) {
    ctx.globalAlpha = max(0, V.length ? 1 : fade);
    drawGlassPanel(ctx, (COLUMNS - 1) * w + 4, STRIP_Y + 4, w - 8, 92, 30);
    drawRest(ctx, rest, (COLUMNS - 1) * w, w);
  }
  ctx.restore();
}
