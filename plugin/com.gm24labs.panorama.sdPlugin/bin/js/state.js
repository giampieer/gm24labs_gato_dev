import { PAGES } from "./catalog.js";
import { log } from "./config.js";
import { sin } from "./util.js";

export const ui = { view: "root", sub: 0, flip: null, press: {}, activity: {} };
export const state = {
  mic: true,
  rec: false,
  dark: false,
  mute: false,
  play: true,
  none: true,
  src: 0,
  city: 0,
  hour: 0,
  day: 0,
  mview: 0,
};

/* pages: continuous position, so the background follows the finger */
export let position = 0;
export let targetPage = 0;

export function wrapPage(i) {
  return ((i % PAGES.length) + PAGES.length) % PAGES.length;
}

export function currentPage() {
  return wrapPage(targetPage);
}

export let time = 0;
export let motion = 1;
export const smooth = { bri: 70, out: 60, tok: 0, ctk: 0 };

export function pulse(s, o = 0) {
  return 0.5 + 0.5 * sin(time * s + o);
}

/* short message on the right half of the touch strip */
export let toast = "";
export let toastStart = -9;

export function showToast(m) {
  toast = m;
  toastStart = time;
  log("toast", m);
}

export let slideStart = -9;
export let slideDirection = 1;

export function setPosition(value) {
  position = value;
}

export function setTargetPage(value) {
  targetPage = value;
}

export function setTime(value) {
  time = value;
}

export function setMotion(value) {
  motion = value;
}

export function setSlideStart(value) {
  slideStart = value;
}

export function setSlideDirection(value) {
  slideDirection = value;
}
