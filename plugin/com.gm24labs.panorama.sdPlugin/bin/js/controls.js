import { execFile } from "node:child_process";

import { openTarget, runAppleScript, sendToHelper, macState, lastChange } from "./helper.js";
import { PAGES, WIDGET } from "./catalog.js";
import { settings, saveSettings } from "./config.js";
import { wallpapers } from "./drawing/background.js";
import { openFolder, visibleKeys, pageCount } from "./features/folders.js";
import { showToast, state, ui, currentPage, time } from "./state.js";
import { changeView, visibleSeries, savingsView } from "./features/savings.js";
import { dockApps, appStates, appNames } from "./features/apps.js";
import { SOURCES, selectTrack, hasSeveral, currentTrack, tracks } from "./features/audio.js";
import { selectedDevice, isConnected, setSelectedDevice, sortedDevices } from "./features/bluetooth.js";
import { selectAccount, currentUsage } from "./features/claude.js";
import { openEmulator, refreshEmulators } from "./features/emulators.js";
import { pickFile, wallpaperName } from "./features/wallpapers.js";
import { ZONES } from "./features/clock.js";
import {
  ITERM,
  YES_OPTION,
  COMMANDS,
  ASKS_PERMISSION,
  openSession,
  quoteAppleScript,
  typeInClaude,
  setPlanMode,
  readSession,
  planMode,
} from "./features/iterm.js";
import { call } from "./features/calls.js";
import { turnMonito, pressMonito } from "./features/monito.js";
import { cycleWidget, turnMac, callOnTop, isSectionCovered, sections } from "./features/widgets.js";
import { openNotification, dismissNotifications, hasNotification } from "./features/notifications.js";
import { toggleChat } from "./features/chat.js";
import { turnTerminal, goToTab, readTerminal, tabs, pressTerminalDial } from "./features/terminal.js";
import { goToDisplay, watchDisplays } from "./features/displays.js";
import { goToPage } from "./streamdeck.js";
import { abs, cycle, max, min } from "./util.js";

const KEYBOARD_SHORTCUTS = {
  shot: [20, ["cmd", "shift"]],
  area: [21, ["cmd", "shift"]],
  spot: [49, ["cmd"]],
  lock: [12, ["cmd", "ctrl"]],
  desk: [103, ["fn"]],
  emoji: [49, ["cmd", "ctrl"]],
  quit: [53, ["cmd", "alt"]],
  clip: [8, ["cmd", "shift"]],
};

export async function pressKey(i, ctx) {
  const view = ui.view;
  try {
    await runKey(i, ctx);
  } finally {
    if (ui.view !== view) onViewChanged();
  }
}

/* each live folder only works while it is on screen */
function onViewChanged() {
  watchDisplays(ui.view === "displays");
  readTerminal();
}

async function runKey(i, ctx) {
  const k = visibleKeys()[i];
  if (!k) return;
  ui.press[k] = time;
  const j = k.indexOf(":");
  const t = j < 0 ? k : k.slice(0, j);
  const id = k.slice(j + 1);
  if (k === "back") return openFolder(0, ui.view === "accounts" ? "claude" : "root", 0);
  if (k === "more") return openFolder(7, ui.view, (ui.sub + 1) % pageCount());
  if (t === "f") {
    if (id === "emu") {
      refreshEmulators();
    }
    return openFolder(i, id, 0);
  }
  if (t === "e") return openEmulator(id);
  if (t === "p") return goToDisplay(id);
  if (t === "t") return goToTab(id);
  if (t === "w") return toggleChat();
  if (t === "u") return id === "add" ? showToast("Crea la cuenta con ccs en iTerm") : selectAccount(+id);
  if (t === "a") {
    const s = appStates[id]?.s;
    if (s === "gone") {
      settings.myApps[settings.myApps.indexOf(id)] =
        dockApps.find((p) => !settings.myApps.includes(p)) || dockApps[0];
      delete appNames[id];
      delete appStates[id];
      return saveSettings();
    }
    openTarget(id);
    return;
  }
  if (t === "s") {
    if (id === "video") {
      pickFile(false);
    } else if (id === "wallpaper") {
      const l = wallpapers.map((b, i) => i).filter((i) => !wallpapers[i].v);
      const p = currentPage();
      settings.bg[p] = l[(l.indexOf(settings.bg[p]) + 1) % l.length];
      saveSettings();
      showToast(wallpaperName(settings.bg[p]));
    } else if (id === "mic") {
      sendToHelper({ c: "mic", v: state.mic });
      state.mic = !state.mic;
    } else if (id === "rec") {
      execFile("/usr/bin/open", ["-b", "com.apple.screenshot.launcher"]);
    } else if (id === "mission") {
      execFile("/usr/bin/open", ["-a", "Mission Control"]);
    } else if (id === "dark") {
      const r = await runAppleScript(
        'tell application "System Events" to tell appearance preferences to set dark mode to not dark mode',
      );
      if (!r.ok) {
        showToast("Falta permiso para System Events");
      }
    } else if (id === "clip" && !Object.keys(appNames).some((p) => p.endsWith("/Maccy.app"))) {
      showToast("Instala Maccy para el portapapeles");
    } else if (KEYBOARD_SHORTCUTS[id]) {
      sendToHelper({ c: "key", k: KEYBOARD_SHORTCUTS[id][0], m: KEYBOARD_SHORTCUTS[id][1] });
    }
    return;
  }
  if (id === "account") return openFolder(i, "accounts", 0);
  if (id === "savings")
    return goToPage(
      PAGES.findIndex((p) => p.id === WIDGET.SAVINGS),
      ctx,
    );
  if (id === "tokens" || id === "ctx") return goToPage(0, ctx);
  if (id === "new") return openSession(settings.sel);
  if (id === "cont") return openSession(settings.sel, " --continue");
  if (id === "stop") return typeInClaude("(ASCII character 27)", false);
  if (id === "plan") {
    setPlanMode(!planMode);
    return typeInClaude('((ASCII character 27) & "[Z")', false);
  }
  if (id === "ok") {
    settings.iterm = true;
    saveSettings();
    const s = await readSession();
    if (!s?.cl || !ASKS_PERMISSION.test(s.t) || !YES_OPTION.test(s.t))
      return showToast("Claude no espera permiso");
    await runAppleScript(
      ITERM + 'tell current session of current window to write text "1" newline NO\nend tell',
    );
    currentUsage.s = 1;
    return;
  }
  if (COMMANDS[id]) return typeInClaude(quoteAppleScript(COMMANDS[id]));
}

function answerCall(v) {
  if (call.b) {
    sendToHelper({ c: "answer", v });
  } else if (v) {
    openTarget(call.p || "/System/Applications/Phone.app");
  } else {
    call.visible = false;
  }
}

const pendingTicks = [0, 0, 0, 0];

function turnMic(k) {
  const v = min(1, max(0, (macState.micv ?? 0.7) + k * 0.03));
  macState.micv = v;
  sendToHelper({ c: "micv", v });
}

/* turning the dial while pressed: changes the widget of that section */
const pendingPressedTicks = [0, 0, 0, 0];

export function turnPressedDial(i, k) {
  if (isSectionCovered(i)) return;
  pendingPressedTicks[i] += k;
  if (abs(pendingPressedTicks[i]) < 2) return;
  const d = pendingPressedTicks[i] > 0 ? 1 : -1;
  pendingPressedTicks[i] = 0;
  cycleWidget(i, d);
}

export function turnDial(i, k) {
  if (i < 2) {
    dismissNotifications();
  } else {
    if (callOnTop()) return;
    if (ui.view === "term" && tabs.length) return turnTerminal(i, k);
  }
  const w = sections()[i];
  if (w === WIDGET.BRIGHTNESS) {
    settings.bri = min(100, max(0, settings.bri + k * 3));
    lastChange[0] = time;
    return sendToHelper({ c: "bri", v: settings.bri / 100 });
  }
  if (w === WIDGET.OUTPUT) {
    settings.out = min(100, max(0, settings.out + k * 2));
    lastChange[1] = time;
    if (state.mute && k > 0) {
      sendToHelper({ c: "mute", v: false });
    }
    return sendToHelper({ c: "vol", v: settings.out / 100 });
  }
  if (w === WIDGET.MIC) return turnMic(k);
  /* for the rest, every two ticks count as one */
  pendingTicks[i] += k;
  if (abs(pendingTicks[i]) < 2) return;
  const d = pendingTicks[i] > 0 ? 1 : -1;
  pendingTicks[i] = 0;
  if (w === WIDGET.MONITO) return turnMonito(d);
  if (w === WIDGET.CLAUDE) {
    selectAccount(settings.sel + d);
  } else if (w === WIDGET.NOW_PLAYING) {
    if (hasSeveral()) {
      selectTrack(d);
    } else {
      sendToHelper({ c: "media", v: d > 0 ? "next" : "previous" });
    }
  } else if (w === WIDGET.BLUETOOTH) {
    const L = sortedDevices();
    if (L.length) {
      setSelectedDevice(L[cycle(max(0, L.indexOf(selectedDevice)), d, L.length)]);
    }
  } else if (w === WIDGET.CLOCK) {
    state.city = cycle(state.city, d, ZONES.length);
  } else if (w === WIDGET.MAC) {
    turnMac(d);
  } else if (w === WIDGET.SAVINGS) {
    changeView(() => {
      savingsView.i = min(visibleSeries().length - 1, max(0, savingsView.i + d));
    });
  } else if (w === WIDGET.WEATHER) {
    state.hour = min(5, max(0, state.hour + d));
  }
  saveSettings();
}

export async function pressDial(i) {
  if (hasNotification() && !(call?.e === "incoming" && call.visible)) {
    if (i === 3) return dismissNotifications();
    if (i === 2) return openNotification();
    dismissNotifications();
  }
  if (i > 1 && callOnTop()) return answerCall(i === 3);
  if (i > 1) {
    if (ui.view === "term" && tabs.length) return pressTerminalDial(i);
  }
  const w = sections()[i];
  if (w === WIDGET.MONITO) return pressMonito();
  if (w === WIDGET.MIC) {
    sendToHelper({ c: "mic", v: state.mic });
    state.mic = !state.mic;
    return;
  }
  if (w === WIDGET.BRIGHTNESS) {
    settings.bri = settings.bri > 10 ? 5 : 80;
    lastChange[0] = time;
    return sendToHelper({ c: "bri", v: settings.bri / 100 });
  }
  if (w === WIDGET.OUTPUT) {
    state.mute = !state.mute;
    return sendToHelper({ c: "mute", v: state.mute });
  }
  if (w === WIDGET.CLAUDE) {
    openSession(settings.sel);
  } else if (w === WIDGET.NOW_PLAYING) {
    const b = tracks[currentTrack].b;
    if (!b) return;
    if (SOURCES[b][2] === "mus") {
      runAppleScript(`tell application id "${b}" to playpause`);
    } else {
      sendToHelper({ c: "media" });
    }
    state.play = !state.play;
  } else if (w === WIDGET.BLUETOOTH) {
    const d = selectedDevice;
    if (!d) return;
    if (d.nc && !isConnected(d)) return showToast("Conéctalo desde el dispositivo");
    const on = !isConnected(d);
    if (on) {
      d.s = "ing";
      d.at = time || 0.001;
    }
    sendToHelper({ c: "bt", a: d.a, v: on });
  } else if (w === WIDGET.CLOCK) {
    state.city = 0;
  } else if (w === WIDGET.MAC) {
    execFile("/usr/bin/open", ["-a", "Activity Monitor"]);
  } else if (w === WIDGET.WEATHER) {
    state.day ^= 1;
  } else if (w === WIDGET.SAVINGS) {
    changeView(() => (savingsView.yr = !savingsView.yr));
  }
  saveSettings();
}
