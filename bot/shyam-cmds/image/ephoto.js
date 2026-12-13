'use strict';
/**
 * SHYAM-MD — .ephoto text effect image, LOCAL generation (sharp + SVG).
 * Purana ephoto API band ho gaya tha (30s timeout), isliye ab bot khud
 * neon/gradient style image banata hai — koi bahari API nahi, fast reply.
 */
const { getBotName } = require("../../lib/botname");

const STYLES = [
  { name: "Neon Blue",   bg1: "#020617", bg2: "#0c1a3a", fg: "#38bdf8", glow: "#0ea5e9" },
  { name: "Neon Pink",   bg1: "#1a0214", bg2: "#3a0c2e", fg: "#f472b6", glow: "#ec4899" },
  { name: "Neon Green",  bg1: "#02140a", bg2: "#0c3a1e", fg: "#4ade80", glow: "#22c55e" },
  { name: "Gold Royal",  bg1: "#171002", bg2: "#3a2a0c", fg: "#fbbf24", glow: "#f59e0b" },
  { name: "Purple Galaxy", bg1: "#0d021a", bg2: "#2a0c4a", fg: "#c084fc", glow: "#a855f7" },
  { name: "Fire Red",    bg1: "#1a0502", bg2: "#4a150c", fg: "#fb923c", glow: "#ef4444" },
  { name: "Cyan Hacker", bg1: "#02141a", bg2: "#0c3a44", fg: "#22d3ee", glow: "#06b6d4" },
  { name: "Silver Metal", bg1: "#0a0a0c", bg2: "#26262e", fg: "#e5e7eb", glow: "#9ca3af" }
];
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

async function renderText(text, style) {
  const sharp = require("sharp");
  const W = 1280, H = 720;
  const words = text.split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > 16 && line) { lines.push(line); line = w; }
    else line = (line + " " + w).trim();
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, 3);
  const longest = Math.max(...shown.map(l => l.length), 1);
  const fontSize = Math.max(48, Math.min(150, Math.floor(1050 / (longest * 0.62))));
  const lineH = fontSize * 1.25;
  const startY = H / 2 - ((shown.length - 1) * lineH) / 2;
  const tspans = shown.map((l, i) =>
    `<tspan x="${W/2}" y="${startY + i * lineH}">${esc(l.toUpperCase())}</tspan>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${style.bg1}"/><stop offset="1" stop-color="${style.bg2}"/>
    </linearGradient>
    <filter id="glow" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="14" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect x="26" y="26" width="${W-52}" height="${H-52}" fill="none" stroke="${style.glow}" stroke-width="3" rx="24" opacity="0.65"/>
  <text font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="${fontSize}"
        fill="${style.fg}" stroke="${style.glow}" stroke-width="2" text-anchor="middle"
        dominant-baseline="middle" filter="url(#glow)">${tspans}</text>
  <text x="${W/2}" y="${H-58}" font-family="DejaVu Sans, Arial, sans-serif" font-size="30"
        fill="${style.fg}" opacity="0.8" text-anchor="middle">SHYAM-MD</text>
</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

module.exports = {
  name: "ephoto", aliases: ["textpro", "texteffect", "logo"],
  description: "Text effect / logo image banao", category: "image",
  async execute(sock, msg, args, prefix) {
    const jid = msg.key.remoteJid, bot = getBotName();
    const raw = args.join(" ").trim();
    const box = lines => ["╔═|〔  EPHOTO 〕", "║", ...lines.map(l => "║ ▸ " + l), "║", "╚═|〔 " + bot + " 〕"].join("\n");
    if (!raw || raw.toLowerCase() === "list") {
      return sock.sendMessage(jid, { text: box([
        "*Usage* : " + prefix + "ephoto <text>",
        "*Style* : " + prefix + "ephoto <text> | <1-" + STYLES.length + ">",
        "",
        ...STYLES.map((s, i) => (i + 1) + ". " + s.name)
      ]) }, { quoted: msg });
    }
    const parts = raw.split("|").map(x => x.trim()).filter(Boolean);
    const text = parts[0].slice(0, 60);
    let style = STYLES[Math.floor(Math.random() * STYLES.length)];
    const pick = parseInt(parts[1], 10);
    if (pick >= 1 && pick <= STYLES.length) style = STYLES[pick - 1];
    try {
      const img = await renderText(text, style);
      await sock.sendMessage(jid, {
        image: img,
        caption: box(["*Text* : " + text, "*Effect* : " + style.name])
      }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(jid, { text: box(["*Status* : ❌ Failed", "*Reason* : " + e.message]) }, { quoted: msg });
    }
  }
};
