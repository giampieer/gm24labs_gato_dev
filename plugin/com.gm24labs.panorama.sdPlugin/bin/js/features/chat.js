import { sendToHelper } from "../helper.js";
import { settings } from "../config.js";
import { drawBadge, drawAppIcon, drawText } from "../drawing/canvas.js";
import { showToast, motion, time } from "../state.js";
import { sin } from "../util.js";

/* the WhatsApp chat chosen in the settings: {n name, color, unread, opened on the Mac} */
export const chat = { n: "", color: "#25a55a", unread: 0, opened: false };
/* chats that have written since the plugin started: offered in the settings and never saved */
export const seenChats = new Set();
const WHATSAPP = "net.whatsapp.WhatsApp";
let arrivedAt = -9;
let changedAt = -9;

export function loadChat() {
  const n = settings.chat?.n?.trim() || "";
  if (n !== chat.n) {
    Object.assign(chat, { n, unread: 0 });
  }
}

/* macOS only gives WhatsApp's total: the messages of one chat are counted from its notifications */
export function countMessage(appPath, titles) {
  if (!/WhatsApp\.app$/.test(appPath)) return;
  const l = titles.filter(Boolean).map((t) => t.trim());
  if (l[0]) {
    seenChats.add(l[0]);
  }
  if (!chat.n || !l.some((t) => t.toLowerCase() === chat.n.toLowerCase())) return;
  chat.unread++;
  arrivedAt = time;
}

/* if you move to another app, the next press opens it again */
export function onChatFrontAppChanged(b) {
  if (b !== WHATSAPP && chat.opened && time - changedAt > 3) {
    chat.opened = false;
  }
}

/* the same key opens and closes it */
export function toggleChat() {
  if (!chat.n) return showToast("Elige el chat en los ajustes");
  chat.opened = !chat.opened;
  changedAt = time;
  if (chat.opened) {
    chat.unread = 0;
  }
  sendToHelper({ c: "chat", v: chat.opened, n: chat.n, tel: settings.chat.tel || "" });
}

export function drawChat(ctx, cx, cy) {
  const e = time - arrivedAt;
  /* a new message makes a short hop */
  const y = cy - (e < 0.9 ? Math.abs(sin(e * 7)) * 9 * (1 - e / 0.9) * motion : 0);
  const r = 33;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, y, r, 0, 7);
  ctx.fillStyle = chat.color;
  ctx.fill();
  ctx.restore();
  drawText(ctx, (chat.n[0] || "?").toUpperCase(), cx, y + 12, 34, "#fff", "center", 700);
  drawAppIcon(ctx, "/Applications/WhatsApp.app", "WhatsApp", cx + 25, y + 23, 29, "phone");
  if (chat.unread) {
    drawBadge(ctx, cx + 29, y - 27, chat.unread, time);
  } else if (chat.opened) {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(cx + 47, cy - 41, 4, 0, 7);
    ctx.fill();
  }
}
