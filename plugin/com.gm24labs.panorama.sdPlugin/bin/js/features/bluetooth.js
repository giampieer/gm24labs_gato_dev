import { settings, runCommand } from "../config.js";
import { time } from "../state.js";
import { max, min } from "../util.js";

/* devices: {g icon, n name, a address, s state, b battery, p parts, nc macOS cannot connect it, at}. States:
   on, nobat, low, ing (connecting), off, far */
const btDevices = [];

export function isConnected(d) {
  return ["on", "nobat", "low"].includes(d.s);
}

export let selectedDevice = null;

export function sortedDevices() {
  return [...btDevices].sort((a, b) => (isConnected(b) ? 1 : 0) - (isConnected(a) ? 1 : 0));
}

export function onBluetoothResult(o) {
  const d = btDevices.find((d) => d.a === o.a);
  if (d) {
    d.s = o.ok ? d.s : "far";
    setTimeout(readBluetooth, 1500);
  }
}

function deviceIcon(m, n) {
  const s = (m + " " + n).toLowerCase();
  return (
    [
      ["airpods max", "maxs"],
      ["airpods", "pods"],
      ["headphone", "maxs"],
      ["headset", "maxs"],
      ["audíf", "maxs"],
      ["keyboard", "kb"],
      ["teclado", "kb"],
      ["trackpad", "pad"],
      ["mouse", "mouse"],
      ["watch", "watch"],
      ["iphone", "phone"],
      ["phone", "phone"],
      ["ipad", "tablet"],
      ["homepod", "speaker"],
      ["speaker", "speaker"],
      ["parlante", "speaker"],
      ["apple tv", "tv"],
      ["tv", "tv"],
      ["game", "game"],
      ["controller", "game"],
      ["mando", "game"],
      ["microphone", "mic"],
      ["pencil", "pen"],
      ["stylus", "pen"],
      ["macbook", "laptop"],
      ["imac", "laptop"],
      ["computer", "laptop"],
      ["printer", "printer"],
      ["car", "car"],
      ["health", "health"],
    ].find(([k]) => s.includes(k))?.[1] || "gen"
  );
}

export async function readBluetooth() {
  const [a, r] = await Promise.all([
    runCommand("/usr/sbin/system_profiler", ["SPBluetoothDataType", "-json"]),
    runCommand("/usr/sbin/ioreg", ["-r", "-k", "BatteryPercent", "-l", "-w0"]),
  ]);
  let d;
  try {
    d = JSON.parse(a).SPBluetoothDataType[0];
  } catch {
    return;
  }
  settings.btOn = d.controller_properties?.controller_state !== "attrib_off";
  const bat = {};
  for (const b of r.split("+-o ")) {
    const n = b.match(/"DeviceAddress" = "([^"]+)"/)?.[1];
    const p = b.match(/"BatteryPercent" = (\d+)/)?.[1];
    if (n && p) {
      bat[n.replace(/-/g, ":").toUpperCase()] = +p;
    }
  }
  const L = [];
  for (const [k, on] of [
    ["device_connected", 1],
    ["device_not_connected", 0],
  ]) {
    for (const e of d[k] || []) {
      for (const n in e) {
        const v = e[n];
        const ad = (v.device_address || "").toUpperCase();
        const pc = (q) => parseInt(v[q]) / 100;
        const ps = ["device_batteryLevelLeft", "device_batteryLevelRight", "device_batteryLevelCase"]
          .map(pc)
          .filter((x) => x >= 0);
        const b =
          pc("device_batteryLevelMain") >= 0
            ? pc("device_batteryLevelMain")
            : bat[ad] !== undefined
              ? bat[ad] / 100
              : ps.length
                ? min(...ps.slice(0, 2))
                : -1;
        const g = deviceIcon(v.device_minorType || "", n);
        L.push({
          g,
          n: n.replace(/ de [^()]+$/i, ""),
          a: ad,
          s: on ? (b < 0 ? "nobat" : b <= 0.2 ? "low" : "on") : "off",
          b: max(0, b),
          p: ps.length === 3 ? ps : null,
          nc: ["phone", "tablet", "watch", "tv"].includes(g) || /homepod/i.test(n),
          at: 0,
        });
      }
    }
  }
  const sel = selectedDevice?.a;
  for (const n of L) {
    const o = btDevices.find((b) => b.a === n.a);
    if (o?.s === "ing" && time - o.at < 8 && n.s === "off") {
      n.s = "ing";
      n.at = o.at;
    } else if (o?.s === "far" && n.s === "off" && time - o.at < 12) {
      n.s = "far";
      n.at = o.at;
    }
  }
  btDevices.splice(0, btDevices.length, ...L);
  selectedDevice = btDevices.find((b) => b.a === sel) || sortedDevices()[0] || null;
}

export function setSelectedDevice(value) {
  selectedDevice = value;
}
