'use strict';
const free = require("../../lib/freeapis");
const { dlBuffer } = require("../../lib/keithapi");
const { getBotName } = require("../../lib/botname");
const box = (t, lines, bot) => ["╔═|〔  " + t + " 〕", "║", ...lines.map(l => "║ ▸ " + l), "║", "╚═|〔 " + bot + " 〕"].join("\n");

module.exports = {
  name: "tg", aliases: ["telegram", "tgdl"],
  description: "Download Telegram channel/group media", category: "download",
  async execute(sock, msg, args, prefix) {
    const jid = msg.key.remoteJid, bot = getBotName(), url = args[0];
    if (!url) return sock.sendMessage(jid, { text: box("TELEGRAM", ["*Usage* : " + prefix + "tg <t.me/channel/post>"], bot) }, { quoted: msg });
    try {
      const r = await free.telegram(url);
      const buf = await dlBuffer(r.url);
      const cap = box("TELEGRAM", ["*Size* : " + (buf.length/1024/1024).toFixed(2) + " MB"], bot);
      await sock.sendMessage(jid, r.isVideo ? { video: buf, caption: cap } : { image: buf, caption: cap }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(jid, { text: box("TELEGRAM", ["*Status* : ❌ Failed", "*Reason* : " + e.message], bot) }, { quoted: msg });
    }
  }
};
