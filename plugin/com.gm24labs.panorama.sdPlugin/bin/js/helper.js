import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

import { PLUGIN_DIR, PROFILE, settings, saveSettings, describeError, log } from "./config.js";
import { showToast } from "./state.js";

export const macState = {
  vol: 0.5,
  mute: false,
  mic: true,
  bri: 0.5,
  playingApps: [],
  wallpaper: "",
  openApps: [],
};
export let connection = null;
let buffered = "";
let lastScript = 0;
const pendingScripts = new Map();
const HELPER_ID = "com.gm24labs.panorama.ayudante";
const HELPER_BINARY = path.join(PLUGIN_DIR, "bin/Panorama.app/Contents/MacOS/Panorama");
const SOCKET_PATH = path.join(os.tmpdir(), `panorama-${process.pid}.sock`);

export function sendToHelper(o) {
  return connection && connection.write(JSON.stringify(o) + "\n");
}

/* macOS ties each permission to the exact helper binary. When it changes, Screen Recording still looks on but
   is refused, and macOS never asks again until the old entry is removed. The others do ask by themselves. */
export function forgetOldScreenPermission(binary) {
  const hash = createHash("sha256").update(binary).digest("hex");
  if (settings.helperHash === hash) return;
  settings.helperHash = hash;
  saveSettings();
  try {
    execFileSync("/usr/bin/tccutil", ["reset", "ScreenCapture", HELPER_ID], { stdio: "ignore" });
  } catch (e) {
    log("ERROR tccutil", e.message);
  }
}

export function startHelper(onReady) {
  try {
    fs.unlinkSync(SOCKET_PATH);
  } catch {}
  process.on("exit", () => {
    try {
      fs.unlinkSync(SOCKET_PATH);
    } catch {}
  });
  net
    .createServer((s) => {
      connection = s;
      /* the previous helper may have closed halfway through a message */
      buffered = "";
      log("helper connected");
      /* a letter with an accent takes two bytes, and they may arrive in separate reads */
      s.setEncoding("utf8");
      s.on("data", (d) => {
        buffered += d;
        let i;
        while ((i = buffered.indexOf("\n")) >= 0) {
          const l = buffered.slice(0, i);
          buffered = buffered.slice(i + 1);
          try {
            receive(JSON.parse(l));
          } catch (e) {
            log("ERROR helper", describeError(e));
          }
        }
      });
      s.on("error", () => {});
      s.on("close", () => {
        if (connection === s) {
          connection = null;
          setTimeout(launchHelper, 3000);
        }
      });
      onReady();
    })
    .listen(SOCKET_PATH, () => {
      fs.chmodSync(SOCKET_PATH, 0o600);
      launchHelper();
    });
  /* the Elgato package does not keep the executable permission */
  try {
    fs.chmodSync(HELPER_BINARY, 0o755);
  } catch (e) {
    log("chmod", e.message);
  }
  /* in a new version, the helper must ask for Accessibility again even if it weighs the same as the previous
     one */
  if (process.platform === "darwin" && !process.env.PANORAMA_DATA && settings.askedProfile !== PROFILE) {
    settings.askedProfile = PROFILE;
    saveSettings();
    try {
      execFileSync("/usr/bin/defaults", ["delete", HELPER_ID, "prompted"], { stdio: "ignore" });
    } catch {}
  }
  if (process.platform === "darwin" && !process.env.PANORAMA_DATA) {
    forgetOldScreenPermission(fs.readFileSync(HELPER_BINARY));
  }
  setTimeout(() => {
    if (!connection) {
      log("no helper");
      showToast("macOS bloqueó el ayudante");
      onReady();
    }
  }, 6000);
}

function launchHelper() {
  return (
    !connection &&
    execFile(
      "/usr/bin/open",
      ["-g", "-n", path.join(PLUGIN_DIR, "bin/Panorama.app"), "--args", SOCKET_PATH],
      (e) => e && log("the helper does not open", e.message),
    )
  );
}

/* background: off the helper's main thread, for reads that repeat */
export function runAppleScript(s, background = false, js = false) {
  return new Promise((r) => {
    const id = ++lastScript;
    pendingScripts.set(id, r);
    sendToHelper({ c: "as", id, s, background, js });
    setTimeout(() => {
      if (pendingScripts.delete(id)) {
        r({ ok: false, r: "" });
      }
    }, 8000);
  });
}

export const lastChange = [-9, -9];

/* each feature registers the helper messages it cares about: handlers[type] = o => … */
export const handlers = {
  as(o) {
    pendingScripts.get(o.id)?.(o);
    pendingScripts.delete(o.id);
  },
  toast(o) {
    showToast(o.m);
  },
};

function receive(o) {
  return handlers[o.t]?.(o);
}

export function onShapeChanged(o) {
  log("unreadable macOS notification, shape:", o.x);
}

/* opens the Accessibility list and reveals the helper in Finder so it can be dragged; first clears any
   permission left by an earlier version, because macOS shows it as on even though it is no longer valid */
export function requestAccessibility() {
  if (macState.ax) return;
  execFile("/usr/bin/tccutil", ["reset", "Accessibility", HELPER_ID], () => {
    openTarget("x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility");
    setTimeout(() => execFile("/usr/bin/open", ["-R", path.join(PLUGIN_DIR, "bin/Panorama.app")]), 1500);
  });
}

export function openTarget(p) {
  return execFile("/usr/bin/open", [p]);
}
