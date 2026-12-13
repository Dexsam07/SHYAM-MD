'use strict';
/**
 * SHYAM-MD — Photo React (owner only, hidden)
 * Kisi message par emoji ki jagah apni photo/sticker se react karta hai
 * (WhatsApp sticker reaction, association type 11 = STICKER_ANNOTATION,
 * ek message par zyada se zyada 30).
 * Photos bot/data/reactphotos/ me webp ban kar rehti hain.
 */
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'data', 'reactphotos');
const MAX_PHOTOS = 100;
const MAX_COUNT = 30;
const DEFAULT_COUNT = 16;
const STICKER_ANNOTATION = 11;
const prepared = new Map();
let busy = 0;

function ensureDir() { try { fs.mkdirSync(DIR, { recursive: true }); } catch {} }
function list() {
  try { return fs.readdirSync(DIR).filter(f => f.endsWith('.webp')).sort(); } catch { return []; }
}

async function toWebp(buf) {
  const sharp = require('sharp');
  let animated = false;
  try { animated = ((await sharp(buf, { animated: true }).metadata()).pages || 1) > 1; } catch {}
  const out = await sharp(buf, { animated })
    .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: animated ? 40 : 80, loop: 0 })
    .toBuffer();
  return { buf: out, animated };
}

async function addPhoto(buf) {
  ensureDir();
  const cur = list();
  if (cur.length >= MAX_PHOTOS) return { ok: false, reason: 'full', total: cur.length };
  const c = await toWebp(buf);
  const name = (c.animated ? 'a' : 'p') + Date.now() + '.webp';
  fs.writeFileSync(path.join(DIR, name), c.buf);
  return { ok: true, total: cur.length + 1, bytes: c.buf.length, animated: c.animated };
}

function clearPhotos() {
  const cur = list();
  for (const f of cur) { try { fs.unlinkSync(path.join(DIR, f)); } catch {} }
  prepared.clear();
  return cur.length;
}

function keyFromContext(sock, chatId, ci) {
  const dg = j => String(j || '').split('@')[0].split(':')[0];
  const who = dg(ci && ci.participant);
  const mine = [dg(sock?.user?.id), dg(sock?.user?.lid)].filter(Boolean);
  return {
    remoteJid: chatId,
    id: ci.stanzaId,
    fromMe: !!who && mine.includes(who),
    ...(String(chatId).endsWith('@g.us') && ci.participant ? { participant: ci.participant } : {})
  };
}

async function prepare(sock, name, buf, animated) {
  const hit = prepared.get(name);
  if (hit && Date.now() - hit.at < 6 * 60 * 60 * 1000) return hit.sm;
  const { prepareWAMessageMedia } = require('@whiskeysockets/baileys');
  const m = await prepareWAMessageMedia({ sticker: buf, mimetype: 'image/webp' }, { upload: sock.waUploadToServer });
  const sm = m && m.stickerMessage;
  if (!sm || !sm.mediaKey || !(sm.url || sm.directPath)) throw new Error('sticker upload fail');
  sm.isAnimated = !!animated;
  prepared.set(name, { sm, at: Date.now() });
  return sm;
}

function buildNode(sm, key) {
  return {
    stickerMessage: Object.assign({}, sm, { isAnimated: !!sm.isAnimated }),
    messageContextInfo: {
      messageAssociation: {
        associationType: STICKER_ANNOTATION,
        parentMessageKey: {
          remoteJid: key.remoteJid,
          fromMe: !!key.fromMe,
          id: key.id,
          ...(key.participant ? { participant: key.participant } : {})
        }
      }
    }
  };
}

async function react(sock, jid, key, count) {
  const n = Math.max(1, Math.min(MAX_COUNT, parseInt(count, 10) || DEFAULT_COUNT));
  if (!sock || typeof sock.relayMessage !== 'function' || typeof sock.waUploadToServer !== 'function') {
    return { ok: false, sent: 0, reason: 'no-socket' };
  }
  if (busy >= 2) return { ok: false, sent: 0, reason: 'busy' };
  busy++;
  let sent = 0;
  try {
    const files = list();
    if (!files.length) return { ok: false, sent: 0, reason: 'no-photo' };
    let use = files;
    if (files.length > n) use = files.slice().sort(() => Math.random() - 0.5).slice(0, n);
    const sms = [];
    for (const f of use) {
      try { sms.push(await prepare(sock, f, fs.readFileSync(path.join(DIR, f)), f[0] === 'a')); } catch {}
    }
    if (!sms.length) return { ok: false, sent: 0, reason: 'upload-fail' };
    for (let i = 0; i < n; i++) {
      try {
        await sock.relayMessage(jid, buildNode(sms[i % sms.length], key), {});
        sent++;
      } catch (e) {
        if (!sent) return { ok: false, sent: 0, reason: 'send-fail: ' + (e && e.message) };
        break;
      }
      if (i < n - 1) await new Promise(r => setTimeout(r, 180));
    }
    return { ok: sent > 0, sent };
  } catch (e) {
    return { ok: sent > 0, sent, reason: e && e.message };
  } finally { busy--; }
}

module.exports = { react, addPhoto, clearPhotos, list, buildNode, keyFromContext, MAX_COUNT, DEFAULT_COUNT };
