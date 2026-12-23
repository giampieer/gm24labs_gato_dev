import { execFile, spawn } from "node:child_process";
import fs from "node:fs";

import { sendToHelper } from "../helper.js";
import { HOME, runCommand, log } from "../config.js";
import { drawIcon } from "../drawing/icons.js";
import { fillRoundRect } from "../drawing/canvas.js";
import { KEYS_PER_PAGE } from "../catalog.js";
import { showToast, ui, motion, time } from "../state.js";
import { visibleActions } from "../streamdeck.js";
import { PI, TAU, colorCss, max, mix, min, sin } from "../util.js";

/* emulators: {id, n name, a is Android, tab tablet, on running, startedAt when it was asked to open} */
export let emulators = [];
export const ANDROID_GREEN = [52, 190, 110];

export function findEmulator(i) {
  return emulators.find((e) => e.id === i);
}

export function drawAndroid(ctx, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = ctx.strokeStyle = "#fff";
  ctx.lineCap = "round";
  ctx.lineWidth = s * 0.09;
  ctx.beginPath();
  ctx.arc(0, s * 0.2, s * 0.5, PI, TAU);
  ctx.fill();
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(k * s * 0.24, -s * 0.2);
    ctx.lineTo(k * s * 0.38, -s * 0.44);
    ctx.stroke();
  }
  ctx.fillStyle = "#0c3b22";
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(k * s * 0.2, -s * 0.03, s * 0.065, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/* phone or tablet. status: 0 off, 1 opening, 2 on */
export function drawMobile(ctx, cx, cy, w, h, and, status, rot) {
  const c = and ? [20, 150, 85] : [60, 110, 245];
  const o = status === 2 ? 0 : 0.3;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = "#fff";
  fillRoundRect(ctx, -w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 13);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 9);
  ctx.clip();
  const g = ctx.createLinearGradient(-w / 2, -h / 2 + h * 0.3 * motion * sin(time * 1.3), w / 2, h / 2);
  g.addColorStop(0, colorCss(mix(c, [0, 0, 0], o)));
  g.addColorStop(1, colorCss(mix(and ? [8, 90, 90] : [140, 60, 225], [0, 0, 0], o)));
  ctx.fillStyle = g;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  if (status === 2) {
    const q = (time * 0.45) % 1;
    ctx.fillStyle = `rgba(255,255,255,${0.3 * motion * sin(q * PI)})`;
    ctx.fillRect(-w / 2, -h / 2 + h * q - 7, w, 14);
  }
  ctx.restore();
  const s = min(w, h);
  if (status === 1) {
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 0, 13, time * 5, time * 5 + 4);
    ctx.stroke();
  } else if (and) {
    drawAndroid(ctx, 0, 1 + 1.5 * motion * sin(time * 2), s * 0.62);
  } else {
    drawIcon(ctx, "apple", 0, 1.5 * motion * sin(time * 2) - 1, s * 0.68, "#fff", 1, 2.2);
  }
  if (status === 2) {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(w / 2 + 2, -h / 2 - 1, 11, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#1f9d52";
    ctx.beginPath();
    ctx.arc(w / 2 + 2, -h / 2 - 1, 7 + motion * sin(time * 3), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

const ANDROID_SDK = [
  process.env.ANDROID_HOME,
  process.env.ANDROID_SDK_ROOT,
  HOME + "/Library/Android/sdk",
].find((d) => d && fs.existsSync(d + "/emulator/emulator"));
const AVD_DIR = process.env.ANDROID_AVD_HOME || HOME + "/.android/avd";
const SIMULATORS_DIR = HOME + "/Library/Developer/CoreSimulator/Devices";
let hasXcode = null;
let refreshing = false;
let refreshAgain = false;

export async function refreshEmulators() {
  if (refreshing) {
    refreshAgain = true;
    return;
  }
  refreshing = true;
  try {
    const N = [];
    if (ANDROID_SDK) {
      const l = (await runCommand(ANDROID_SDK + "/emulator/emulator", ["-list-avds"]))
        .split("\n")
        .map((s) => s.trim())
        .filter((s) => /^[\w.-]+$/.test(s));
      const ps = l.length ? await runCommand("/bin/ps", ["-axo", "pid=,command="]) : "";
      for (const n of l) {
        let c = "";
        try {
          const dir =
            fs.readFileSync(AVD_DIR + "/" + n + ".ini", "utf8").match(/^path=(.*)$/m)?.[1] ||
            AVD_DIR + "/" + n + ".avd";
          c = fs.readFileSync(dir + "/config.ini", "utf8");
        } catch {}
        const g = (k) => +(c.match(new RegExp("^" + k.replace(/\./g, "\\.") + " *= *(\\d+)", "m"))?.[1] || 0);
        const w = g("hw.lcd.width");
        const h = g("hw.lcd.height");
        const p = ps
          .split("\n")
          .find((q) => /qemu-system|emulator/.test(q) && (q + " ").match(/(?:-avd |@)([\w.-]+) /)?.[1] === n);
        N.push({
          id: "and:" + n,
          n: n.replace(/_/g, " "),
          a: true,
          tab: w && h ? max(w, h) / min(w, h) < 1.7 : /tablet|fold/i.test(n),
          on: !!p,
          pid: p ? parseInt(p) : 0,
        });
      }
    }
    if (hasXcode === null) {
      const d = (await runCommand("/usr/bin/xcode-select", ["-p"])).trim();
      hasXcode = !!d && fs.existsSync(d + "/usr/bin/simctl");
    }
    if (hasXcode) {
      let j = {};
      try {
        j =
          JSON.parse(await runCommand("/usr/bin/xcrun", ["simctl", "list", "devices", "available", "-j"]))
            .devices || {};
      } catch {}
      const I = [];
      for (const r in j) {
        if (/SimRuntime\.iOS/.test(r)) {
          for (const d of j[r]) {
            I.push({
              id: "ios:" + d.udid,
              n0: d.name,
              v: r.split("iOS-")[1].replace(/-/g, "."),
              tab: /ipad/i.test(d.name),
              on: d.state === "Booted",
              sub: d.state === "Booting",
            });
          }
        }
      }
      const short = (s) => s.replace(/ ?\([^)]*\)/g, "").replace("-inch", "″");
      for (const d of I) {
        const ig = I.filter((q) => short(q.n0) === short(d.n0));
        d.n = ig.length < 2 ? short(d.n0) : short(d.n0) + " " + d.v;
      }
      I.sort((a, b) => a.tab - b.tab || b.n0.localeCompare(a.n0, "es", { numeric: true }));
      N.push(...I);
    }
    for (const e of N) {
      const v = findEmulator(e.id);
      if (v?.startedAt !== undefined && !e.on) {
        e.startedAt = v.startedAt;
      }
    }
    emulators = N;
    if (ui.view === "emu") {
      const lastPage = max(0, Math.ceil(emulators.length / KEYS_PER_PAGE) - 1);
      ui.sub = min(ui.sub, lastPage);
    }
  } catch (e) {
    log("ERROR emulators", e.message);
  }
  refreshing = false;
  if (refreshAgain) {
    refreshAgain = false;
    refreshEmulators();
  }
}

export function openEmulator(id) {
  const e = findEmulator(id);
  if (!e) return showToast("Crea uno en Android Studio o Xcode");
  if (e.a) {
    if (e.on) return sendToHelper({ c: "focus", pid: e.pid });
    if (e.startedAt !== undefined && time - e.startedAt < 90) return;
    e.startedAt = time;
    const p = spawn(ANDROID_SDK + "/emulator/emulator", ["-avd", id.slice(4)], {
      detached: true,
      stdio: "ignore",
      env: { ...process.env, ANDROID_HOME: ANDROID_SDK, ANDROID_SDK_ROOT: ANDROID_SDK },
    });
    p.on("error", () => {
      delete e.startedAt;
      showToast("No se pudo abrir " + e.n);
    });
    p.on("exit", (c) => {
      const q = findEmulator(id);
      if (q) {
        delete q.startedAt;
        q.on = false;
      }
      if (c) {
        showToast("No se pudo abrir " + e.n);
      }
    });
    p.unref();
  } else {
    const u = id.slice(4);
    const v = () => execFile("/usr/bin/open", ["-a", "Simulator", "--args", "-CurrentDeviceUDID", u]);
    if (e.on) return v();
    if (e.startedAt !== undefined && time - e.startedAt < 90) return;
    e.startedAt = time;
    execFile("/usr/bin/xcrun", ["simctl", "boot", u], { timeout: 9e4 }, (er) => {
      if (er && !/current state: Booted/.test(er.message)) {
        const q = findEmulator(id);
        if (q) {
          delete q.startedAt;
        }
        return showToast("No se pudo abrir " + e.n);
      }
      v();
      refreshEmulators();
    });
  }
  log("opening emulator", e.n);
  setTimeout(refreshEmulators, 2500);
}

let refreshTimer = 0;

function onEmulatorsChanged() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(refreshEmulators, 800);
}

export function startEmulators() {
  refreshEmulators();
  for (const d of [AVD_DIR, SIMULATORS_DIR]) {
    try {
      fs.watch(d, onEmulatorsChanged);
    } catch {}
  }
  setInterval(() => {
    if (
      visibleActions.size &&
      (ui.view === "emu" || emulators.some((e) => e.startedAt !== undefined && !e.on))
    ) {
      refreshEmulators();
    }
  }, 3000);
  setInterval(() => visibleActions.size && refreshEmulators(), 30000);
}
