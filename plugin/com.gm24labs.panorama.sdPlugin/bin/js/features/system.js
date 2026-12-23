import os from "node:os";

import { runCommand } from "../config.js";
import { stripAccent } from "../drawing/background.js";
import { STRIP_Y, drawText } from "../drawing/canvas.js";
import { state } from "../state.js";
import { colorCss, max, round } from "../util.js";

export const system = {
  cpu: Array(60).fill(0),
  net: Array(60).fill(0),
  mem: 0,
  tot: os.totalmem() / 2 ** 30,
  bat: -1,
  ac: false,
};
let previousCpu = os.cpus();
let previousNet = null;

async function readCpuAndNet() {
  const c = os.cpus();
  let b = 0;
  let t = 0;
  c.forEach((q, i) => {
    const p = previousCpu[i]?.times;
    if (!p) return;
    for (const k in q.times) {
      const d = q.times[k] - p[k];
      t += d;
      if (k !== "idle") {
        b += d;
      }
    }
  });
  previousCpu = c;
  system.cpu.push(t ? b / t : 0);
  system.cpu.shift();
  const s = await runCommand("/usr/sbin/netstat", ["-ibn"]);
  let y = 0;
  const seen = new Set();
  for (const l of s.split("\n")) {
    const q = l.trim().split(/\s+/);
    if (/^en\d/.test(q[0]) && q[2]?.startsWith("<Link") && !seen.has(q[0])) {
      seen.add(q[0]);
      y += +q[6] + +q[9] || 0;
    }
  }
  const now = Date.now();
  if (previousNet) {
    system.net.push(max(0, (y - previousNet[0]) / (now - previousNet[1]) / 1e3));
    system.net.shift();
  }
  previousNet = [y, now];
}

async function readMemoryAndBattery() {
  const v = await runCommand("/usr/bin/vm_stat", []);
  const pg = +v.match(/page size of (\d+)/)?.[1] || 16384;
  const g = (k) => +(v.match(new RegExp(k + ":\\s+(\\d+)"))?.[1] || 0);
  system.mem =
    ((g("Anonymous pages") -
      g("Pages purgeable") +
      g("Pages wired down") +
      g("Pages occupied by compressor")) *
      pg) /
    2 ** 30;
  const p = await runCommand("/usr/bin/pmset", ["-g", "batt"]);
  system.bat = +(p.match(/(\d+)%/)?.[1] ?? -1);
  system.ac = p.includes("AC Power");
}

export function startSystem() {
  setInterval(readCpuAndNet, 1000);
  setInterval(readMemoryAndBattery, 5000);
  readMemoryAndBattery();
}

export function drawSystem(ctx, x0) {
  const accent = stripAccent();
  const h = state.mview ? system.net : system.cpu;
  const top = state.mview ? max(1, ...h) : 1;
  const v = h[59];
  drawText(ctx, state.mview ? "Red" : "Procesador", x0 + 16, STRIP_Y + 31, 18);
  drawText(
    ctx,
    state.mview ? v.toFixed(1).replace(".", ",") + " MB/s" : round(v * 100) + "%",
    x0 + 186,
    STRIP_Y + 31,
    18,
    "#fff",
    "right",
    700,
  );
  ctx.beginPath();
  h.forEach((q, i) => ctx.lineTo(x0 + 16 + (i * 170) / 59, STRIP_Y + 88 - 42 * max(0.03, q / top)));
  ctx.strokeStyle = colorCss(accent);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.lineTo(x0 + 186, STRIP_Y + 90);
  ctx.lineTo(x0 + 16, STRIP_Y + 90);
  ctx.fillStyle = colorCss(accent, 0.28);
  ctx.fill();
}

export function setPreviousNet(value) {
  previousNet = value;
}
