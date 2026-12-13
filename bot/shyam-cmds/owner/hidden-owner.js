'use strict';
/**
 * SHYAM-MD — Hidden owner-only commands: custom sticker + photo react.
 * Ye commands menu/list me nahi dikhte (hidden: true) aur sirf owner
 * chala sakta hai. Non-owner chalaye to bot bilkul chup rehta hai.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { getBotName } = require('../../lib/botname');
const photoReact = require('../../lib/photoReact');
const cfg = require('../../config');
const execFileAsync = promisify(execFile);

function isOwner(msg, ctx) {
  if (ctx?.isOwnerUser) return true;
  if (typeof ctx?.isOwner === 'function') { try { if (ctx.isOwner()) return true; } catch {} }
  const sender = String(msg.key.participant || msg.key.remoteJid || '').split('@')[0].split(':')[0];
  const owner = String(cfg.OWNER_NUMBER || '').replace(/\D/g, '');
  return !!owner && sender === owner;
}

function quotedOf(msg) {
  const ci = msg.message?.extendedTextMessage?.contextInfo
    || msg.message?.imageMessage?.contextInfo
    || msg.message?.videoMessage?.contextInfo
    || msg.message?.stickerMessage?.contextInfo;
  return { ci, quoted: ci?.quotedMessage };
}

async function downloadQuoted(sock, msg) {
  const { ci, quoted } = quotedOf(msg);
  if (!quoted) return null;
  const media = quoted.imageMessage || quoted.videoMessage || quoted.stickerMessage;
  if (!media) return null;
  const buf = await downloadMediaMessage(
    { key: { remoteJid: msg.key.remoteJid, id: ci.stanzaId, participant: ci.participant, fromMe: false }, message: quoted },
    'buffer', {}, { logger: undefined, reuploadRequest: sock.updateMediaMessage }
  );
  return { buf, quoted, ci, animated: !!quoted.videoMessage || !!quoted.stickerMessage?.isAnimated };
}

// ── Sticker EXIF (pack name / author) ─────────────────────────────────────
function buildExif(pack, author) {
  const json = Buffer.from(JSON.stringify({
    'sticker-pack-id': crypto.randomBytes(8).toString('hex'),
    'sticker-pack-name': pack,
    'sticker-pack-publisher': author,
    emojis: ['🪀']
  }), 'utf8');
  const exif = Buffer.concat([Buffer.from('Exif\0\0', 'ascii'), Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00]), (() => { const b = Buffer.alloc(4); b.writeUInt32LE(json.length); return b; })(), Buffer.from([0x16, 0x00, 0x00, 0x00]), json]);
  const chunk = Buffer.alloc(8 + exif.length + (exif.length % 2));
  chunk.write('EXIF', 0, 'ascii');
  chunk.writeUInt32LE(exif.length, 4);
  exif.copy(chunk, 8);
  return chunk;
}

function injectExif(webp, pack, author) {
  if (webp.length < 20 || webp.toString('ascii', 0, 4) !== 'RIFF') return webp;
  // purana EXIF chunk hatao
  let offset = 12; const parts = [webp.slice(0, 12)];
  while (offset + 8 <= webp.length) {
    const type = webp.toString('ascii', offset, offset + 4);
    const size = webp.readUInt32LE(offset + 4);
    const total = 8 + size + (size % 2);
    if (type !== 'EXIF') parts.push(webp.slice(offset, offset + total));
    offset += total;
  }
  parts.push(buildExif(pack, author));
  const out = Buffer.concat(parts);
  out.writeUInt32LE(out.length - 8, 4);
  // VP8X me EXIF flag set karo agar hai
  if (out.toString('ascii', 12, 16) === 'VP8X' && out.length > 20) out[20] |= 0x08;
  return out;
}

const cstickerCmd = {
  name: 'csticker',
  aliases: ['customsticker', 'cstiker'],
  description: 'Custom sticker with pack name and author',
  category: 'owner',
  hidden: true,
  async execute(sock, msg, args, prefix, ctx) {
    if (!isOwner(msg, ctx)) return; // chup — command hai hi nahi
    const chatId = msg.key.remoteJid;
    const name = getBotName();
    const dl = await downloadQuoted(sock, msg).catch(() => null);
    if (!dl?.buf?.length) {
      return sock.sendMessage(chatId, { text: `╔═|〔  CUSTOM STICKER 〕\n║\n║ ▸ Photo/video/sticker par reply karke\n║   *${prefix}csticker Pack | Author* likho\n║\n╚═|〔 ${name} 〕` }, { quoted: msg });
    }
    const custom = (args || []).join(' ').trim();
    let pack = 'SHYAM-MD';
    let author = 'Powered by MR SHYAM';
    if (custom) {
      const [p, a] = custom.split('|').map(x => x.trim());
      if (p) pack = p.slice(0, 60);
      if (a !== undefined && a) author = a.slice(0, 60);
    }
    const id = Date.now() + '-' + Math.floor(Math.random() * 1e6);
    const inP = path.join(os.tmpdir(), 'cs-in-' + id);
    const outP = path.join(os.tmpdir(), 'cs-out-' + id + '.webp');
    try {
      fs.writeFileSync(inP, dl.buf);
      const vf = 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2' + (dl.animated ? ',fps=15' : '');
      const ffArgs = ['-y', '-i', inP, '-vf', vf, ...(dl.animated ? ['-t', '6', '-loop', '0', '-an'] : []), '-preset', 'default', outP];
      await execFileAsync('ffmpeg', ffArgs, { timeout: 40000 });
      const webp = injectExif(fs.readFileSync(outP), pack, author);
      await sock.sendMessage(chatId, { sticker: webp }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(chatId, { text: `╔═|〔  CUSTOM STICKER 〕\n║\n║ ▸ ❌ Sticker nahi bana: ${e.message}\n║\n╚═|〔 ${name} 〕` }, { quoted: msg });
    } finally {
      for (const f of [inP, outP]) { try { fs.unlinkSync(f); } catch {} }
    }
  }
};

const sreactCmd = {
  name: 'sreact',
  aliases: ['stickerreact', 'photoreact', 'picreact'],
  description: 'React to a message with your own photo/sticker',
  category: 'owner',
  hidden: true,
  async execute(sock, msg, args, prefix, ctx) {
    if (!isOwner(msg, ctx)) return; // chup — command hai hi nahi
    const chatId = msg.key.remoteJid;
    const name = getBotName();
    const sub = String(args[0] || '').toLowerCase();
    const reply = t => sock.sendMessage(chatId, { text: t }, { quoted: msg });

    if (sub === 'add' || sub === 'set') {
      const dl = await downloadQuoted(sock, msg).catch(() => null);
      if (!dl?.buf?.length) return reply(`╔═|〔  PHOTO REACT 〕\n║\n║ ▸ Photo/sticker par reply karke *${prefix}sreact add* likho\n║\n╚═|〔 ${name} 〕`);
      try {
        const r = await photoReact.addPhoto(dl.buf);
        return reply(r.ok
          ? `╔═|〔  PHOTO REACT 〕\n║\n║ ▸ ✅ Photo add ho gayi (total ${r.total})${r.animated ? ' — animated' : ''}\n║\n╚═|〔 ${name} 〕`
          : `╔═|〔  PHOTO REACT 〕\n║\n║ ▸ ❌ List full hai (${r.total})\n║\n╚═|〔 ${name} 〕`);
      } catch (e) {
        return reply(`╔═|〔  PHOTO REACT 〕\n║\n║ ▸ ❌ ${e.message}\n║\n╚═|〔 ${name} 〕`);
      }
    }
    if (sub === 'list') {
      const files = photoReact.list();
      return reply(`╔═|〔  PHOTO REACT 〕\n║\n║ ▸ Saved photos: ${files.length}\n║ ▸ Add: photo par reply + *${prefix}sreact add*\n║ ▸ Clear: *${prefix}sreact clear*\n║\n╚═|〔 ${name} 〕`);
    }
    if (sub === 'clear' || sub === 'reset') {
      const n = photoReact.clearPhotos();
      return reply(`╔═|〔  PHOTO REACT 〕\n║\n║ ▸ 🗑️ ${n} photo hata di\n║\n╚═|〔 ${name} 〕`);
    }

    const { ci } = quotedOf(msg);
    if (!ci?.stanzaId) {
      return reply(`╔═|〔  PHOTO REACT 〕\n║\n║ ▸ Kisi message par reply karke *${prefix}sreact* likho\n║ ▸ *${prefix}sreact 12* — 12 photo react\n║ ▸ *${prefix}sreact add* — photo save karo\n║ ▸ *${prefix}sreact list / clear*\n║\n╚═|〔 ${name} 〕`);
    }
    const count = parseInt(args[0], 10) || photoReact.DEFAULT_COUNT;
    const key = photoReact.keyFromContext(sock, chatId, ci);
    const r = await photoReact.react(sock, chatId, key, count);
    if (!r.ok) {
      const why = r.reason === 'no-photo'
        ? `Pehle photo save karo: photo par reply + *${prefix}sreact add*`
        : 'React nahi gaya: ' + (r.reason || 'unknown');
      return reply(`╔═|〔  PHOTO REACT 〕\n║\n║ ▸ ❌ ${why}\n║\n╚═|〔 ${name} 〕`);
    }
  }
};

module.exports = [cstickerCmd, sreactCmd];
