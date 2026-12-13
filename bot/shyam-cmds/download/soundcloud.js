'use strict';
const free = require("../../lib/freeapis");
const { dlBuffer } = require("../../lib/keithapi");
const { getBotName } = require("../../lib/botname");
const box = (t, lines, bot) => ["╔═|〔  " + t + " 〕", "║", ...lines.map(l => "║ ▸ " + l), "║", "╚═|〔 " + bot + " 〕"].join("\n");

module.exports = {
  name: "sc", aliases: ["soundcloud", "scloud"],
  description: "Download SoundCloud audio", category: "download",
  async execute(sock, msg, args, prefix) {
    const jid = msg.key.remoteJid, bot = getBotName(), url = args[0];
    if (!url) return sock.sendMessage(jid, { text: box("SOUNDCLOUD", ["*Usage* : " + prefix + "sc <soundcloud_url>"], bot) }, { quoted: msg });
    try {
      const r = await free.soundcloud(url);
      let buf = await dlBuffer(r.url);
      try { buf = await free.toMp3(buf); } catch {}
      const cap = box("SOUNDCLOUD", ["*Track* : " + r.title, ...(r.artist ? ["*Artist* : " + r.artist] : []), "*Size* : " + (buf.length/1024/1024).toFixed(2) + " MB"], bot);
      await sock.sendMessage(jid, { document: buf, mimetype: "audio/mpeg", fileName: (r.title.replace(/[^\w\s-]/g,"").trim() || "track") + ".mp3", caption: cap }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(jid, { text: box("SOUNDCLOUD", ["*Status* : ❌ Failed", "*Reason* : " + e.message], bot) }, { quoted: msg });
    }
  }
};
