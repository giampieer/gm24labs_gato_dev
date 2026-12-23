import fs from "node:fs";

import { DATA, dataPath, HOME, settings, saveSettings, readData, describeError, log } from "../config.js";
import { stripAccent } from "../drawing/background.js";
import { STRIP_Y, drawDigits, fillRoundRect, drawText } from "../drawing/canvas.js";
import { motion, pulse, smooth, time } from "../state.js";
import { TAU, colorCss, cos, floor, hoursMinutesSeconds, max, mix, min, round, sin, ease } from "../util.js";

/* Claude Code accounts */
export const ACCOUNT_COLORS = [
  [240, 100, 56],
  [79, 140, 255],
  [55, 178, 122],
  [176, 124, 240],
  [224, 165, 46],
  [232, 93, 158],
];
/* usage per account: {s 0 ready, 1 working, 2 waiting for permission; at since when; tok tokens today; ctx
   context used, 0 to 1; ctk context in tokens} */
const accountUsage = [];

export function usageOf(i) {
  return accountUsage[i] || (accountUsage[i] = { s: 0, at: 0, tok: 0, ctx: 0, ctk: 0 });
}

export const currentUsage = {};

for (const k of ["s", "at", "tok", "ctx", "ctk"]) {
  Object.defineProperty(currentUsage, k, {
    get: () => usageOf(settings.sel)[k],
    set: (v) => {
      usageOf(settings.sel)[k] = v;
    },
  });
}

export function currentAccount() {
  return settings.acc[settings.sel];
}

export function waitingAccount() {
  return settings.acc.findIndex((_, i) => usageOf(i).s === 2);
}

/* limits per account: {p5, p7 share from 0 to 1; r5, r7 reset time in seconds} */
const limits = [];

export function limitProgress(i) {
  return limits[i] ? [limits[i].p5, limits[i].p7] : [0, 0];
}

export function drawStar(ctx, cx, cy, r, c, busy = currentUsage.s === 1) {
  ctx.save();
  ctx.translate(cx, cy);
  if (busy) {
    ctx.rotate(time * 0.6);
  }
  ctx.strokeStyle = c;
  ctx.lineCap = "round";
  ctx.lineWidth = r * 0.16;
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU;
    const l = r * (0.86 + 0.14 * sin(time * (busy ? 5 : 1.6) + i * 1.9));
    ctx.beginPath();
    ctx.moveTo(cos(a) * r * 0.2, sin(a) * r * 0.2);
    ctx.lineTo(cos(a) * l, sin(a) * l);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawAvatar(ctx, i, a, b, r, al = 1) {
  const q = settings.acc[i];
  if (!q) return;
  ctx.save();
  ctx.globalAlpha *= al;
  ctx.fillStyle = colorCss(mix(ACCOUNT_COLORS[i % 6], [0, 0, 0], 0.16));
  ctx.beginPath();
  ctx.arc(a, b, r, 0, TAU);
  ctx.fill();
  drawText(ctx, (q.n.trim()[0] || "?").toUpperCase(), a, b + r * 0.42, r * 1.2, "#fff", "center", 700);
  ctx.restore();
}

let accountChangeStart = -9;
let accountDirection = 1;

/* selected account and its two limits */
export function drawClaude(ctx, x0) {
  const i = settings.sel;
  const accent = colorCss(stripAccent());
  const sw = motion ? ease(min(1, max(0, (time - accountChangeStart) / 0.25))) : 1;
  const working = currentUsage.s === 1;
  const q = currentAccount();
  ctx.translate(0, (1 - sw) * 70 * accountDirection);
  ctx.globalAlpha = max(0, sw);
  drawAvatar(ctx, i, x0 + 38, STRIP_Y + 38, 21 + (working ? 1.2 * motion * sin(time * 4) : 0));
  if (working && motion) {
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(x0 + 38, STRIP_Y + 38, 27, time * 3, time * 3 + 1.5);
    ctx.stroke();
  }
  drawText(ctx, q.n, x0 + 38, STRIP_Y + 82, 14, "#fff", "center", 700, 68);
  if (q.c === "nodata") {
    [
      ["Contexto", smooth.ctk],
      ["Tokens hoy", smooth.tok],
    ].forEach(([l, v], j) => {
      drawText(ctx, l, x0 + 80, STRIP_Y + 20 + j * 38, 14, "#fff", "left", 500);
      drawDigits(ctx, round(v).toLocaleString("en-US"), x0 + 80, STRIP_Y + 40 + j * 38, 19);
    });
    return;
  }
  const v = limitProgress(i);
  const secondsLeft = (r) => max(0, ((limits[i]?.[r] || 0) * 1e3 - Date.now()) / 1e3);
  const w7 = secondsLeft("r7");
  [
    ["5 h", v[0], hoursMinutesSeconds(secondsLeft("r5"))],
    ["7 d", v[1], floor(w7 / 86400) + " d " + floor((w7 / 3600) % 24) + " h"],
  ].forEach(([l, p, t], j) => {
    const a = x0 + 78;
    const y = STRIP_Y + 27 + j * 37;
    const c = p >= 1 ? "#ff8078" : p >= 0.8 ? "#ffc24d" : accent;
    drawText(ctx, l, a, y, 12, "rgba(255,255,255,.85)", "left", 500);
    drawText(ctx, p >= 1 ? "Lleno" : round(p * 100) + "%", a + 21, y, 14, "#fff", "left", 700);
    drawDigits(ctx, t, a + 114, y, 12, "#fff", "right", 600);
    ctx.fillStyle = "rgba(255,255,255,.24)";
    fillRoundRect(ctx, a, y + 7, 112, 7, 3.5);
    ctx.fillStyle = c;
    ctx.globalAlpha = sw * (p >= 1 ? 0.55 + 0.45 * pulse(4) : 1);
    fillRoundRect(ctx, a, y + 7, max(p > 0 ? 7 : 0, 112 * min(1, p) * sw), 7, 3.5);
    ctx.globalAlpha = sw;
  });
}

const CCS_DIR = HOME + "/.ccs/instances";

function findAccounts() {
  let l = [];
  try {
    l = fs
      .readdirSync(CCS_DIR)
      .filter((n) => fs.existsSync(CCS_DIR + "/" + n + "/projects"))
      .map((n) => [n, CCS_DIR + "/" + n]);
  } catch {}
  if (!l.length) {
    l = [["claude", HOME + "/.claude"]];
  }
  return l.sort((a, b) => (b[0] === "personal") - (a[0] === "personal"));
}

export const accounts = findAccounts();

settings.acc = accounts.map(([n]) => ({ n, c: "nodata" }));
settings.sel = min(settings.sel, settings.acc.length - 1);

export const histories = accounts.map(() => ({ f: new Map(), u: new Map(), day: "", cwd: "" }));
let reading = false;

async function readHistory() {
  if (reading) return;
  reading = true;
  try {
    for (let i = 0; i < accounts.length; i++) {
      const h = histories[i];
      const q = usageOf(i);
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      if (h.day !== +d) {
        h.day = +d;
        h.u.clear();
        h.f.clear();
      }
      let last = null;
      const root = accounts[i][1] + "/projects";
      let dirs = [];
      try {
        dirs = fs.readdirSync(root);
      } catch {}
      for (const p of dirs) {
        let l = [];
        try {
          l = fs.readdirSync(root + "/" + p);
        } catch {}
        for (const n of l) {
          if (!n.endsWith(".jsonl")) continue;
          const f = root + "/" + p + "/" + n;
          let s;
          try {
            s = fs.statSync(f);
          } catch {
            continue;
          }
          if (!last || s.mtimeMs > last.m) {
            last = { f, m: s.mtimeMs };
          }
          if (s.mtimeMs < +d) continue;
          const o = h.f.get(f) || { p: 0, r: "" };
          if (s.size <= o.p) {
            h.f.set(f, o);
            continue;
          }
          const fh = await fs.promises.open(f);
          try {
            while (o.p < s.size) {
              const b = Buffer.alloc(min(4e6, s.size - o.p));
              const { bytesRead } = await fh.read(b, 0, b.length, o.p);
              if (!bytesRead) break;
              o.p += bytesRead;
              const t = o.r + b.toString("latin1", 0, bytesRead);
              const k = t.lastIndexOf("\n");
              o.r = t.slice(k + 1);
              for (const ln of t.slice(0, k + 1).split("\n")) {
                if (!ln.includes('"assistant"') || !ln.includes('"usage"')) continue;
                try {
                  const j = JSON.parse(ln);
                  const u = j.message?.usage;
                  if (j.type !== "assistant" || !u) continue;
                  o.st = j.message.stop_reason;
                  if (j.cwd) {
                    o.cwd = Buffer.from(j.cwd, "latin1").toString();
                  }
                  if (!j.isSidechain) {
                    o.c =
                      (u.input_tokens || 0) +
                      (u.cache_read_input_tokens || 0) +
                      (u.cache_creation_input_tokens || 0);
                  }
                  if (Date.parse(j.timestamp) >= +d) {
                    h.u.set(
                      j.message.id,
                      (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_creation_input_tokens || 0),
                    );
                  }
                } catch {}
              }
            }
          } finally {
            await fh.close();
          }
          h.f.set(f, o);
        }
      }
      let t = 0;
      for (const v of h.u.values()) {
        t += v;
      }
      q.tok = t;
      const o = last && h.f.get(last.f);
      if (o) {
        q.ctk = o.c || 0;
        q.ctx = min(1, q.ctk / (q.ctk > 2e5 ? 1e6 : 2e5));
        h.cwd = o.cwd || h.cwd;
        if (q.s !== 2) {
          q.s = Date.now() - last.m < (o.st === "end_turn" ? 4e3 : 9e4) ? 1 : 0;
        }
      } else if (q.s !== 2) {
        q.s = 0;
      }
      const L = readData(DATA.LIMITS + "/" + accounts[i][0] + ".json", null);
      if (L?.five_hour || L?.seven_day) {
        const now = Date.now() / 1e3;
        const g = (w) => (w && w.resets_at > now ? w.used_percentage / 100 : 0);
        limits[i] = {
          p5: g(L.five_hour),
          p7: g(L.seven_day),
          r5: L.five_hour?.resets_at,
          r7: L.seven_day?.resets_at,
        };
        settings.acc[i].c = limits[i].p5 >= 1 ? "limit" : limits[i].p7 >= 1 ? "week" : "ok";
      }
    }
  } catch (e) {
    log("ERROR claude", describeError(e));
  }
  reading = false;
}

/* live: macOS reports as soon as Claude writes to its history; every 10 s it is checked again just in case */
let historyTimer = 0;

function onHistoryChanged() {
  if (!historyTimer) {
    historyTimer = setTimeout(() => {
      historyTimer = 0;
      if (reading) {
        onHistoryChanged();
      } else {
        readHistory();
      }
    }, 250);
  }
}

export function startClaude() {
  setInterval(readHistory, 10000);
  readHistory();
  for (const d of [...accounts.map((i) => i[1] + "/projects"), dataPath(DATA.LIMITS)]) {
    try {
      fs.watch(d, { recursive: true }, onHistoryChanged);
    } catch {}
  }
}

export function selectAccount(i) {
  const n = settings.acc.length;
  i = ((i % n) + n) % n;
  accountDirection = i > settings.sel ? 1 : -1;
  accountChangeStart = time;
  settings.sel = i;
  saveSettings();
}
