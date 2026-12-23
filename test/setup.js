// Loaded before each test: temporary folders and a simulated macOS. Nothing touches the Mac or the real
// settings.
import childProcess from "node:child_process";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import os from "node:os";
import path from "node:path";

const home = fs.mkdtempSync(path.join(os.tmpdir(), "gato-"));
const dataDir = path.join(home, "data");
fs.mkdirSync(dataDir);
process.env.HOME = home;
process.env.PANORAMA_DATA = dataDir;
delete process.env.ANDROID_HOME;
delete process.env.ANDROID_SDK_ROOT;
fs.writeFileSync(
  path.join(dataDir, "ahorro.json"),
  JSON.stringify({
    anio: 2026,
    fecha: "21/12",
    simbolo: "$",
    total: [100, 250, 1500],
    mes: [100, 150, 1250],
  }),
);
process.on("exit", () => fs.rmSync(home, { recursive: true, force: true }));

/** Programs the plugin tried to run: [program, arguments]. */
export const executed = [];
childProcess.execFile = (program, args, options, onDone) => {
  executed.push([program, args]);
  const respond = typeof options === "function" ? options : onDone;
  if (respond) queueMicrotask(() => respond(new Error("simulated"), "", ""));
};
childProcess.execFileSync = (program, args) => {
  executed.push([program, args]);
  return "";
};
childProcess.spawn = (program, args) => {
  executed.push([program, args]);
  return { on() {}, unref() {} };
};
syncBuiltinESMExports();

globalThis.fetch = async () => {
  throw new Error("no network in tests");
};
