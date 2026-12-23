export function shortNumber(n) {
  return n >= 1e6
    ? (n / 1e6).toFixed(2).replace(".", ",") + "M"
    : n >= 1e3
      ? round(n / 1e3) + "k"
      : String(round(n));
}

export const TAU = Math.PI * 2;
export const { sin, cos, min, max, abs, floor, round, PI } = Math;

function linearChannel(v) {
  return (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

export function luminance(c) {
  return 0.2126 * linearChannel(c[0]) + 0.7152 * linearChannel(c[1]) + 0.0722 * linearChannel(c[2]);
}

export function mix(a, b, t) {
  return a.map((v, i) => v + (b[i] - v) * t);
}

export function colorCss(c, a = 1) {
  return `rgba(${c.map(round)},${a})`;
}

export function ease(p) {
  return 1 - (1 - p) ** 3;
}

function twoDigits(n) {
  return String(n).padStart(2, "0");
}

export function hoursMinutesSeconds(s) {
  s = max(0, floor(s));
  return floor(s / 3600) + ":" + twoDigits(floor(s / 60) % 60) + ":" + twoDigits(s % 60);
}

export function minutesSeconds(s) {
  return floor(s / 60) + ":" + twoDigits(floor(s % 60));
}

export function cycle(v, d, n) {
  return (v + d + n) % n;
}
