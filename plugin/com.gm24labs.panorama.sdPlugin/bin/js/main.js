import { onShapeChanged, macState, startHelper, handlers, lastChange } from "./helper.js";
import { WIDGET } from "./catalog.js";
import { settings, prepareDataDir, describeError, log } from "./config.js";
import { startFrames } from "./frames.js";
import { state, time } from "./state.js";
import { onPermissionChanged, onStreamDeckEvent } from "./events.js";
import { onIcon, scanApps, markOpenApps, watchApps } from "./features/apps.js";
import { onLevel, startAudio } from "./features/audio.js";
import { onBluetoothResult, readBluetooth } from "./features/bluetooth.js";
import { startClaude } from "./features/claude.js";
import { refreshWeather, onLocation } from "./features/weather.js";
import { startEmulators } from "./features/emulators.js";
import { onFilePicked, onVideoReady, loadMacWallpaper, prepareVideo } from "./features/wallpapers.js";
import { onCallMessage, checkCalls } from "./features/calls.js";
import { onNotificationFailed, onNotification } from "./features/notifications.js";
import { onFrontApp, startFrontmost } from "./features/frontmost.js";
import { onAudibleTabs, startMedia } from "./features/media.js";
import { loadChat } from "./features/chat.js";
import { startIterm } from "./features/iterm.js";
import { startTerminal } from "./features/terminal.js";
import { onDisplays, reconnectDisplays } from "./features/displays.js";
import { startSystem } from "./features/system.js";
import { sections } from "./features/widgets.js";
import { connectToStreamDeck } from "./streamdeck.js";
import { round } from "./util.js";

function onState(o) {
  const w = macState.wallpaper;
  const permissionChanged = o.ax !== macState.ax;
  Object.assign(macState, o);
  if (permissionChanged) {
    log("Accessibility", o.ax ? "granted" : "not granted");
    onPermissionChanged();
  }
  if (time - lastChange[0] > 1 && o.bri >= 0) {
    settings.bri = round(o.bri * 100);
  }
  if (time - lastChange[1] > 1 && o.vol >= 0) {
    settings.out = round(o.vol * 100);
  }
  state.mute = o.mute;
  state.mic = o.mic;
  if (o.wallpaper !== w) {
    loadMacWallpaper();
  }
  markOpenApps();
  checkCalls();
}

function onConnected() {
  scanApps();
  loadMacWallpaper();
  settings.files.forEach(prepareVideo);
  reconnectDisplays();
}

Object.assign(handlers, {
  state: onState,
  level: onLevel,
  audible: onAudibleTabs,
  call: onCallMessage,
  displays: onDisplays,
  front: onFrontApp,
  notif: onNotification,
  notifFailed: onNotificationFailed,
  shape: onShapeChanged,
  icon: onIcon,
  video: onVideoReady,
  bt: onBluetoothResult,
  location: onLocation,
  picked: onFilePicked,
});

export function startPlugin() {
  prepareDataDir();
  process.on("uncaughtException", (e) => log("ERROR", describeError(e)));
  process.on("unhandledRejection", (e) => log("ERROR", describeError(e)));
  startHelper(onConnected);
  watchApps();
  startAudio();
  startMedia();
  startFrontmost();
  startTerminal();
  loadChat();
  setInterval(readBluetooth, 3000);
  readBluetooth();
  startSystem();
  setInterval(() => {
    if (sections().includes(WIDGET.WEATHER)) {
      refreshWeather();
    }
  }, 2000);
  startClaude();
  startIterm();
  setInterval(checkCalls, 300);
  startEmulators();
  connectToStreamDeck(onStreamDeckEvent);
  startFrames();
}
