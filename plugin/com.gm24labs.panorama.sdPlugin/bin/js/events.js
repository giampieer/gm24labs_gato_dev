import { macState, requestAccessibility } from "./helper.js";
import { PAGES, WIDGET } from "./catalog.js";
import { settings, saveSettings } from "./config.js";
import { turnDial, turnPressedDial, pressDial, pressKey } from "./controls.js";
import { onPong, applyIntensity, restartPacing } from "./frames.js";
import { wallpapers } from "./drawing/background.js";
import {
  setTargetPage,
  setSlideStart,
  setPosition,
  setSlideDirection,
  ui,
  currentPage,
  slideDirection,
  time,
} from "./state.js";
import { appNames } from "./features/apps.js";
import { refreshWeather, setForecast, setLastLocation, setLastWeather } from "./features/weather.js";
import { VARIANTS, pickFile, wallpaperName, recolor } from "./features/wallpapers.js";
import { call } from "./features/calls.js";
import { openNotification, dismissNotifications, hasNotification } from "./features/notifications.js";
import { loadChat, seenChats } from "./features/chat.js";
import { touchMonito } from "./features/monito.js";
import {
  WIDGETS,
  cycleWidget,
  describeDial,
  setWidget,
  isSectionCovered,
  sections,
} from "./features/widgets.js";
import { setPreviousNet } from "./features/system.js";
import { sendEvent, requestProfile, visibleActions } from "./streamdeck.js";
import { floor, max, min } from "./util.js";

const DOTS_TOP = 86;
let panel = null;
const turnedWhilePressed = [false, false, false, false];

function onPageShown(p) {
  dismissNotifications();
  if (call?.e === "active" && call.visible && Date.now() - call.t0 > 1500) {
    call.visible = false;
  }
  const i = PAGES.findIndex((q) => q.id === p);
  if (i < 0 || i === currentPage()) return;
  const n = PAGES.length;
  setSlideDirection((i - currentPage() + n) % n <= n / 2 ? 1 : -1);
  setTargetPage(i);
  setSlideStart(time);
  setPosition(i - slideDirection);
  if (sections().includes(WIDGET.WEATHER)) {
    refreshWeather();
  }
}

function sendSettings(c, m) {
  return sendEvent({
    event: "sendToPropertyInspector",
    context: c,
    payload: {
      m,
      ax: !!macState.ax,
      s: {
        dim: settings.dim,
        mot: settings.mot,
        myApps: settings.myApps,
        chat: settings.chat,
        city: settings.city,
        wHide: settings.wHide,
        notif: settings.notif || 0,
        apps: settings.apps,
        col: settings.col,
        fps: settings.fps,
        useLocation: settings.useLocation,
      },
      apps: Object.entries(appNames).sort((a, b) => a[1].localeCompare(b[1], "es")),
      page: PAGES[currentPage()].n,
      widgets: WIDGETS.map((w) => [w[0], w[1]]),
      widgetsByPage: settings.widgetsByPage[currentPage()],
      chats: [...seenChats],
      videos: wallpapers.map((b, i) => [i, b.n, b.v]).filter((b) => b[2]),
      video: settings.tb[currentPage()],
      wallpapers: wallpapers.map((b, i) => [i, wallpaperName(i), b.v]).filter((b) => !b[2]),
      wallpaper: settings.bg[currentPage()],
    },
  });
}

/* the open panel shows the permission as soon as it changes */
export function onPermissionChanged() {
  if (panel) sendSettings(panel);
}

function applyRequest(o, c) {
  const p = o.payload || {};
  if (p.permission) return requestAccessibility();
  if (p.set) {
    for (const k of [
      "dim",
      "mot",
      "myApps",
      "chat",
      "city",
      "wHide",
      "notif",
      "apps",
      "col",
      "fps",
      "useLocation",
    ]) {
      if (k in p.set) {
        settings[k] = p.set[k];
        if (k === "city" || k === "useLocation") {
          setLastWeather(0);
          setLastLocation(0);
          setForecast(null);
          refreshWeather();
        }
        if (k === "chat") {
          loadChat();
        }
        if (k === "col") {
          applyIntensity();
          recolor();
        }
      }
    }
  }
  if (p.section && WIDGETS.some((w) => w[0] === p.section[1])) {
    setWidget(min(3, max(0, floor(p.section[0]))), p.section[1]);
  }
  if (p.pick) {
    pickFile(p.allPages, (m) => sendSettings(c, m));
  }
  if ("wallpaper" in p) {
    settings.bg[currentPage()] = +p.wallpaper;
  }
  if (p.sameWallpaper) {
    settings.bg.fill(0);
  }
  if (p.varied) {
    settings.bg = settings.bg.map((_, i) => i % VARIANTS.length);
  }
  if ("fps" in (p.set || {})) {
    restartPacing();
  }
  if ("video" in p) {
    settings.tb[currentPage()] = +p.video;
  }
  if (p.removeVideos) {
    settings.tb = settings.tb.map((b) => (wallpapers[b]?.v ? -1 : b));
  }
  saveSettings();
  sendSettings(c, "");
}

/* a touch on the strip: x from 0 to 800, y from 0 to 100 */
function touchStrip(x, y) {
  const i = min(3, max(0, floor(x / 200)));
  ui.activity[i] = time;
  if (hasNotification() && !(call?.e === "incoming" && call.visible)) return openNotification(x);
  if (isSectionCovered(i)) return pressDial(i);
  /* the dots at the bottom change the widget of that section only */
  if (y >= DOTS_TOP) return cycleWidget(i, x % 200 < 100 ? -1 : 1);
  if (sections()[i] === WIDGET.MONITO) return touchMonito(x % 200, y, 200);
  return pressDial(i);
}

export function onStreamDeckEvent(o) {
  const c = o.context;
  const p = o.payload || {};
  switch (o.event) {
    case "deviceDidConnect":
      if (o.deviceInfo?.type === 7) {
        requestProfile(o.device);
      }
      break;
    case "willAppear": {
      /* each position on the device shows a single action: the previous one is stale even if the app never
         says it left */
      const i =
        p.controller === "Encoder" ? p.coordinates.column : p.coordinates.row * 4 + p.coordinates.column;
      for (const [k, v] of visibleActions)
        if (v.d === o.device && v.k === p.controller && v.i === i) visibleActions.delete(k);
      visibleActions.set(c, { k: p.controller, i, d: o.device, h: "" });
      if (p.settings?.p) {
        onPageShown(p.settings.p);
      }
      if (p.controller === "Encoder") {
        describeDial(c, p.coordinates.column);
      }
      break;
    }
    case "willDisappear":
      visibleActions.delete(c);
      break;
    case "keyDown":
      pressKey(p.coordinates.row * 4 + p.coordinates.column, c);
      break;
    case "dialRotate": {
      const i = p.coordinates.column;
      ui.activity[i] = time;
      if (p.pressed) {
        turnedWhilePressed[i] = true;
        turnPressedDial(i, p.ticks, c);
      } else {
        turnDial(i, p.ticks);
      }
      break;
    }
    case "dialDown":
      turnedWhilePressed[p.coordinates.column] = false;
      ui.activity[p.coordinates.column] = time;
      break;
    case "dialUp":
      if (!turnedWhilePressed[p.coordinates.column]) {
        pressDial(p.coordinates.column);
      }
      break;
    case "touchTap":
      if (p.hold) {
        const i = p.coordinates.column;
        if (!isSectionCovered(i)) {
          cycleWidget(i, 1);
        }
        break;
      }
      touchStrip(p.coordinates.column * 200 + (p.tapPos?.[0] ?? 100), p.tapPos?.[1] ?? 60);
      break;
    case "didReceiveGlobalSettings":
      onPong();
      break;
    case "systemDidWakeUp":
      visibleActions.forEach((v) => (v.h = ""));
      setLastWeather(0);
      setPreviousNet(null);
      break;
    case "propertyInspectorDidAppear":
      panel = c;
      sendSettings(c);
      break;
    case "propertyInspectorDidDisappear":
      if (panel === c) panel = null;
      break;
    case "sendToPlugin":
      applyRequest(o, c);
  }
}
