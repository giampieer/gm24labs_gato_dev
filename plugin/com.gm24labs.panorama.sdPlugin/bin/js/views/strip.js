import { paintBackground } from "../drawing/background.js";
import { WIDTH, STRIP_Y } from "../drawing/canvas.js";
import { ui } from "../state.js";
import { drawTerminalDetail, tabs } from "../features/terminal.js";
import { drawSections } from "../features/widgets.js";

export function drawStrip(ctx) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, STRIP_Y, WIDTH, 100);
  ctx.clip();
  paintBackground(ctx, 0, STRIP_Y, WIDTH, 100, 0.34, true);
  ctx.fillStyle = "rgba(0,0,0,.2)";
  ctx.fillRect(0, STRIP_Y, WIDTH, 100);
  if (ui.view === "term" && tabs.length) {
    drawSections(ctx, 2);
    ctx.beginPath();
    ctx.rect(400, STRIP_Y, 400, 100);
    ctx.clip();
    drawTerminalDetail(ctx, 400);
  } else {
    drawSections(ctx);
  }
  ctx.restore();
}
