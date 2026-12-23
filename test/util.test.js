import assert from "node:assert/strict";
import { test } from "node:test";

import {
  shortNumber,
  cycle,
  colorCss,
  hoursMinutesSeconds,
  luminance,
  mix,
  minutesSeconds,
} from "../plugin/com.gm24labs.panorama.sdPlugin/bin/js/util.js";

test("shortNumber shortens thousands and millions", () => {
  assert.equal(shortNumber(950), "950");
  assert.equal(shortNumber(81234), "81k");
  assert.equal(shortNumber(1234567), "1,23M");
});

test("times never show negative values or drop zeros", () => {
  assert.equal(hoursMinutesSeconds(3661), "1:01:01");
  assert.equal(hoursMinutesSeconds(-5), "0:00:00");
  assert.equal(minutesSeconds(65), "1:05");
});

test("cycle wraps around both ways", () => {
  assert.equal(cycle(0, -1, 7), 6);
  assert.equal(cycle(6, 1, 7), 0);
});

test("colors", () => {
  assert.deepEqual(mix([0, 0, 0], [100, 200, 50], 0.5), [50, 100, 25]);
  assert.equal(colorCss([1.4, 2.6, 3], 0.5), "rgba(1,3,3,0.5)");
  assert.equal(luminance([0, 0, 0]), 0);
  assert.ok(Math.abs(luminance([255, 255, 255]) - 1) < 1e-9);
});
