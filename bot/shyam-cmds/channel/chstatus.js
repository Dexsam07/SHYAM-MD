'use strict';
/**
 * SHYAM-MD — .chstatus (DexBaileys sendChannelStatus)
 * Apne WhatsApp channel par 24-hour status lagao: text, ya photo/video/
 * audio/sticker par reply karke. Channel JID NEWSLETTER_JID env se aata
 * hai, ya pehle argument me de sakte ho.
 *   .chstatus <text>
 *   .chstatus 120363xxxx@newsletter <text>
 *   (photo par reply) .chstatus caption
 * Sirf owner/sudo. Real phone par untested.
 */
const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { getBotName } = require('../../lib/botname');
const cfg = require('../../config');

module.exports = {
  name: 'chstatus',
  aliases: ['channelstatus', 'cstatus'],
  description: 'Post a status on your WhatsApp channel',
  category: 'channel',
  async execute(sock, msg, args, prefix, ctx) {
    const chatId = msg.key.remoteJid;
    const name = getBotName();
    const reply = t => sock.sendMessage(chatId, { text: t }, { quoted: msg });
    if (!ctx?.isOwnerUser && !ctx?.isSudoUser) {
      return reply(`╔═|〔  CHANNEL STATUS 〕\n║\n║ ▸ ❌ Owner/Sudo only\n║\n╚═|〔 ${name} 〕`);
    }
    if (typeof sock.sendChannelStatus !== 'function') {
      return reply(`╔═|〔  CHANNEL STATUS 〕\n║\n║ ▸ ❌ Is Baileys version me channel status nahi hai (DexBaileys chahiye)\n║\n╚═|〔 ${name} 〕`);
    }
    let jid = cfg.NEWSLETTER_JID || process.env.NEWSLETTER_JID || '';
    let rest = args || [];
    if (/^\d{8,}@newsletter$/i.test(rest[0] || '')) { jid = rest[0]; rest = rest.slice(1); }
    const text = rest.join(' ').trim();
    if (!jid) {
      return reply(`╔═|〔  CHANNEL STATUS 〕\n║\n║ ▸ Channel JID set nahi hai.\n║ ▸ NEWSLETTER_JID env me daalo, ya:\n║   *${prefix}chstatus 120363xxxx@newsletter <text>*\n║\n╚═|〔 ${name} 〕`);
    }
    const ci = msg.message?.extendedTextMessage?.contextInfo;
    const quoted = ci?.quotedMessage;
    let content = null;
    try {
      if (quoted && (quoted.imageMessage || quoted.videoMessage || quoted.audioMessage || quoted.stickerMessage)) {
        const buf = await downloadMediaMessage(
          { key: { remoteJid: chatId, id: ci.stanzaId, participant: ci.participant, fromMe: false }, message: quoted },
          'buffer', {}, { logger: undefined, reuploadRequest: sock.updateMediaMessage }
        );
        if (quoted.imageMessage) content = { image: buf, caption: text };
        else if (quoted.videoMessage) content = { video: buf, caption: text };
        else if (quoted.audioMessage) content = { audio: buf, mimetype: quoted.audioMessage.mimetype || 'audio/mpeg', ptt: !!quoted.audioMessage.ptt };
        else content = { sticker: buf };
      } else if (text) {
        content = { text };
      }
      if (!content) {
        return reply(`╔═|〔  CHANNEL STATUS 〕\n║\n║ ▸ *${prefix}chstatus <text>*\n║ ▸ Ya photo/video par reply karke *${prefix}chstatus*\n║\n╚═|〔 ${name} 〕`);
      }
      const r = await sock.sendChannelStatus(jid, content);
      if (r && r.ok === false) throw new Error(r.error || r.code || 'WhatsApp ne refuse kiya');
      return reply(`╔═|〔  CHANNEL STATUS 〕\n║\n║ ▸ ✅ Status lag gaya\n║ ▸ Channel: ${jid}\n║\n╚═|〔 ${name} 〕`);
    } catch (e) {
      return reply(`╔═|〔  CHANNEL STATUS 〕\n║\n║ ▸ ❌ Failed: ${e.message}\n║\n╚═|〔 ${name} 〕`);
    }
  }
};
