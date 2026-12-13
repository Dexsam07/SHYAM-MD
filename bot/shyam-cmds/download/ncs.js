'use strict';
const free = require("../../lib/freeapis");
const { dlBuffer } = require("../../lib/keithapi");
const { getBotName } = require("../../lib/botname");
const box = (t, lines, bot) => ["╔═|〔  " + t + " 〕", "║", ...lines.map(l => "║ ▸ " + l), "║", "╚═|〔 " + bot + " 〕"].join("\n");

module.exports = {
  name: "ncs", aliases: ["ncsdl", "ncsmusic"],
  description: "Download NCS music by artist/title", category: "download",
  async execute(sock, msg, args, prefix) {
    const jid = msg.key.remoteJid, bot = getBotName(), q = args.join(" ").trim();
    if (!q) return sock.sendMessage(jid, { text: box("NCS MUSIC", ["*Usage* : " + prefix + "ncs <artist or title>", "*Example* : " + prefix + "ncs alan walker"], bot) }, { quoted: msg });
    try {
      const r = await free.ncs(q);
      let buf = await dlBuffer(r.url);
      try { buf = await free.toMp3(buf); } catch {}
      const title = (r.artist ? r.artist + " - " : "") + r.title;
      const cap = box("NCS MUSIC", ["*Track* : " + title, "*Size* : " + (buf.length/1024/1024).toFixed(2) + " MB"], bot);
      await sock.sendMessage(jid, { document: buf, mimetype: "audio/mpeg", fileName: title.replace(/[^\w\s-]/g,"").trim() + ".mp3", caption: cap }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(jid, { text: box("NCS MUSIC", ["*Status* : ❌ Failed", "*Reason* : " + e.message], bot) }, { quoted: msg });
    }
  }
};
