// The plugin layers: each file may only import from its own layer or a lower one, and never in a circle.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOT = path.join(import.meta.dirname, "../plugin/com.gm24labs.panorama.sdPlugin/bin/js");
const BASE = ["catalog.js", "config.js", "state.js", "throttle.js", "budget.js", "util.js"];
const CONNECTION = ["helper.js", "streamdeck.js"];
const ENTRY = ["controls.js", "frames.js", "events.js", "main.js"];

/* which layers each one may use */
const ALLOWED = {
  base: ["base"],
  connection: ["base", "connection"],
  drawing: ["base", "drawing"],
  features: ["base", "connection", "drawing", "features"],
  views: ["base", "drawing", "features", "views"],
  entry: ["base", "connection", "drawing", "features", "views", "entry"],
};

function layerOf(f) {
  if (f.includes("/")) return f.split("/")[0];
  if (BASE.includes(f)) return "base";
  if (CONNECTION.includes(f)) return "connection";
  return ENTRY.includes(f) ? "entry" : undefined;
}

const imports = new Map(
  fs
    .readdirSync(ROOT, { recursive: true })
    .filter((f) => f.endsWith(".js"))
    .map((f) => {
      const source = fs.readFileSync(path.join(ROOT, f), "utf8");
      const localImports = [...source.matchAll(/(?:from|import)\s*\(?"(\.[^"]+)"/g)];
      return [f, localImports.map((m) => path.join(path.dirname(f), m[1]))];
    }),
);

test("every file belongs to a layer and only uses the allowed ones", () => {
  for (const [f, targets] of imports) {
    assert.ok(ALLOWED[layerOf(f)], `${f} has no layer: add it to the list in this test`);
    for (const d of targets) {
      assert.ok(
        ALLOWED[layerOf(f)].includes(layerOf(d)),
        `${f} (${layerOf(f)}) cannot use ${d} (${layerOf(d)})`,
      );
    }
  }
});

test("no file is imported in a circle", () => {
  const visited = new Set();
  const visit = (f, trail) => {
    assert.ok(!trail.includes(f), `circle: ${[...trail.slice(trail.indexOf(f)), f].join(" → ")}`);
    if (visited.has(f)) return;
    for (const d of imports.get(f)) visit(d, [...trail, f]);
    visited.add(f);
  };
  for (const f of imports.keys()) visit(f, []);
});
