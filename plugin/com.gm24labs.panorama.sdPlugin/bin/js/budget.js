import { max } from "./util.js";

/* How many images fit through the cable. Measured on a Stream Deck + with macOS 27: the app writes about
   1600 packets of 1 KB per second and no more. A quarter of the touch strip takes about 8 and a key about 6;
   with everything at once it does not pass 20 frames per second. Asked for more, the app drops images in
   bursts and looks worse. */
export const BUDGET = 1540;
const PACKETS = { section: 8, key: 6 };
export const BASE = 60;

/* every how many base frames each part is sent. Whole divisors, so that motion is even */
const MODES = {
  idle: { section: 2, key: 6 },
  touching: { section: 3, key: 6 },
  pressing: { section: 2, key: 12 },
  folder: { section: 4, key: 3 },
  page: { section: 3, key: 4 },
  terminal: { section: 4, key: 3 },
};

export function packetsPerSecond(p) {
  const sum = (l, cost) => l.reduce((s, d) => s + (BASE / d) * cost, 0);
  return sum(p.sections, PACKETS.section) + sum(p.keys, PACKETS.key);
}

/* mode: what is moving; sections and keys: indexes of what is in use, which goes at 60; limit: the Fluidez
   setting; factor: 1 normal, less if the app falls behind */
export function allocate({ mode = "idle", sections = [], keys = [], limit = BASE, factor = 1 } = {}) {
  const m =
    MODES[
      mode === "idle" && sections.length ? "touching" : mode === "idle" && keys.length ? "pressing" : mode
    ];
  const minimum = max(1, Math.ceil(BASE / limit));
  const list = (n, inUse, d) =>
    Array.from({ length: n }, (_, i) => max(minimum, Math.ceil((inUse.includes(i) ? 1 : d) / factor)));
  const p = { sections: list(4, sections, m.section), keys: list(8, keys, m.key) };
  /* if it does not fit, what nobody is using yields first; what is in use, only if that is not enough */
  const parts = [
    ...p.sections.map((_, i) => ({ l: p.sections, i, inUse: sections.includes(i) })),
    ...p.keys.map((_, i) => ({ l: p.keys, i, inUse: keys.includes(i) })),
  ];
  while (packetsPerSecond(p) > BUDGET) {
    const idleParts = parts.filter((q) => !q.inUse && q.l[q.i] < 12);
    const yielding = idleParts.length ? idleParts : parts.filter((q) => q.inUse);
    const fastest = Math.min(...yielding.map((q) => q.l[q.i]));
    for (const q of yielding) if (q.l[q.i] === fastest) q.l[q.i]++;
  }
  return p;
}
