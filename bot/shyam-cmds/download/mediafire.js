'use strict';
const free = require("../../lib/freeapis");
const { dlBuffer } = require("../../lib/keithapi");
const { getBotName } = require("../../lib/botname");
const box = (t, lines, bot) => ["╔═|〔  " + t + " 〕", "║", ...lines.map(l => "║ ▸ " + l), "║", "╚═|〔 " + bot + " 〕"].join("\n");

module.exports = {
  name: "mf", aliases: ["mediafire", "mfire"],
  description: "Download file from MediaFire", category: "download",
  async execute(sock, msg, args, prefix) {
    const jid = msg.key.remoteJid, bot = getBotName(), url = args[0];
    if (!url) return sock.sendMessage(jid, { text: box("MEDIAFIRE", ["*Usage* : " + prefix + "mf <mediafire_url>"], bot) }, { quoted: msg });
    try {
      const r = await free.mediafire(url);
      const buf = await dlBuffer(r.url);
      const cap = box("MEDIAFIRE", ["*File* : " + r.fileName, "*Size* : " + (r.fileSize || (buf.length/1024/1024).toFixed(2) + " MB")], bot);
      await sock.sendMessage(jid, { document: buf, mimetype: "application/octet-stream", fileName: r.fileName, caption: cap }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(jid, { text: box("MEDIAFIRE", ["*Status* : ❌ Failed", "*Reason* : " + e.message], bot) }, { quoted: msg });
    }
  }
};
