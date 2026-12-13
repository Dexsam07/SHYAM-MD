'use strict';
const free = require("../../lib/freeapis");
const { dlBuffer } = require("../../lib/keithapi");
const { getBotName } = require("../../lib/botname");
const box = (t, lines, bot) => ["╔═|〔  " + t + " 〕", "║", ...lines.map(l => "║ ▸ " + l), "║", "╚═|〔 " + bot + " 〕"].join("\n");

module.exports = {
  name: "pin", aliases: ["pinterest", "pindl"],
  description: "Download Pinterest image/video", category: "download",
  async execute(sock, msg, args, prefix) {
    const jid = msg.key.remoteJid, bot = getBotName(), url = args[0];
    if (!url) return sock.sendMessage(jid, { text: box("PINTEREST", ["*Usage* : " + prefix + "pin <url>"], bot) }, { quoted: msg });
    try {
      const r = await free.pinterest(url);
      const buf = await dlBuffer(r.url);
      const cap = box("PINTEREST", ["*Size* : " + (buf.length/1024/1024).toFixed(2) + " MB"], bot);
      await sock.sendMessage(jid, r.isVideo ? { video: buf, caption: cap } : { image: buf, caption: cap }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(jid, { text: box("PINTEREST", ["*Status* : ❌ Failed", "*Reason* : " + e.message], bot) }, { quoted: msg });
    }
  }
};
