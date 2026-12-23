import fs from "node:fs";
import path from "node:path";

import { connection, runAppleScript, macState } from "../helper.js";
import { settings, runCommand, saveSettings } from "../config.js";
import { showToast, time } from "../state.js";
import { accounts, histories, currentUsage } from "./claude.js";

export let planMode = false;
export const ITERM = 'tell application id "com.googlecode.iterm2"\n';

export function quoteAppleScript(s) {
  return '"' + String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
}

function quoteShell(s) {
  return "'" + s.replace(/'/g, "'\\''") + "'";
}

export const ASKS_PERMISSION = /Do you want|¿Quieres|Would you like/;
export const YES_OPTION = /❯\s*1\.\s*(Yes|Sí)/;

export async function readSession() {
  const r = await runAppleScript(
    ITERM +
      "set s to current session of current window\nreturn (tty of s) & linefeed & (contents of s)\nend tell",
  );
  if (!r.ok) return null;
  const i = r.r.indexOf("\n");
  const tty = r.r.slice(0, i);
  const p = await runCommand("/bin/ps", ["-t", path.basename(tty), "-o", "command="]);
  return { cl: /(^|\/|\s)claude(\s|$)/m.test(p), t: r.r.slice(i + 1).slice(-3000) };
}

async function watchPermission() {
  if (!settings.iterm || !connection || !macState.openApps.some((p) => p.endsWith("/iTerm.app"))) return;
  const s = await readSession();
  const w = s?.cl && ASKS_PERMISSION.test(s.t) && YES_OPTION.test(s.t);
  if (w && currentUsage.s !== 2) {
    currentUsage.s = 2;
    currentUsage.at = time;
  } else if (!w && currentUsage.s === 2) {
    currentUsage.s = 0;
  }
}

export async function typeInClaude(t, enter = true) {
  settings.iterm = true;
  saveSettings();
  const s = await readSession();
  if (!s?.cl) return showToast("Abre Claude en iTerm");
  await runAppleScript(
    ITERM + `tell current session of current window to write text ${t} newline NO\nend tell`,
  );
  if (enter) {
    await new Promise((r) => setTimeout(r, 180));
    await runAppleScript(
      ITERM +
        "tell current session of current window to write text (ASCII character 13) newline NO\nend tell",
    );
  }
}

export const COMMANDS = {
  hist: "/resume",
  undo: "/rewind",
  model: "/model",
  review: "/code-review",
  compact: "/compact",
  commit: "Prepara un commit con los cambios actuales y muéstrame el mensaje antes de confirmarlo.",
  tests: "Ejecuta las pruebas del proyecto y dime qué falla.",
  pr: "Prepara el pull request de esta rama y muéstrame el texto antes de crearlo.",
};

export async function openSession(i, x = "") {
  settings.iterm = true;
  saveSettings();
  const n = settings.acc[i].n;
  const d =
    histories[i].cwd && fs.existsSync(histories[i].cwd) ? "cd " + quoteShell(histories[i].cwd) + " && " : "";
  await runAppleScript(
    ITERM +
      `activate\nset w to (create window with default profile)\ntell current session of w to write text ${quoteAppleScript(d + (accounts[0][0] === "claude" ? "claude" : "ccs " + n) + x)}\nend tell`,
  );
}

export function setPlanMode(value) {
  planMode = value;
}

export function startIterm() {
  setInterval(watchPermission, 4000);
}
