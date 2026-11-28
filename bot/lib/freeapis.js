'use strict';
/**
 * SHYAM-MD — free fallback sources (no API key).
 * Every source here was live-checked on 2026-11-28.
 * Each function tries its sources in order and returns the first hit.
 * On total failure it throws ONE short error, so the command can reply fast.
 */
const crypto = require('crypto');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const DC    = 'https://apis.davidcyril.name.ng';
const ADEEL = 'https://adeel-xtech-apis.vercel.app/api';

async function getJson(url, timeoutMs = 20000, headers = {}) {
    const res = await fetch(url, {
        signal: AbortSignal.timeout(timeoutMs),
        headers: { 'User-Agent': UA, Accept: 'application/json', ...headers }
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
}

const enc = encodeURIComponent;
const isHttp = u => typeof u === 'string' && /^https?:\/\//i.test(u);

/** Run sources one by one; first one that returns a value wins. */
async function firstOk(label, sources) {
    for (const fn of sources) {
        try {
            const out = await fn();
            if (out) return out;
        } catch { /* try next source */ }
    }
    throw new Error(label + ': all sources failed, try again later');
}

// ── TikTok ────────────────────────────────────────────────────────────────
function tiktok(url) {
    return firstOk('TikTok', [
        async () => {
            const d = await getJson('https://www.tikwm.com/api/?url=' + enc(url) + '&hd=1', 15000);
            const v = d?.data?.hdplay || d?.data?.play;
            if (d?.code !== 0 || !v) return null;
            return { url: isHttp(v) ? v : 'https://www.tikwm.com' + v, title: d.data.title || 'TikTok', author: d.data.author?.unique_id || '' };
        },
        async () => {
            const d = await getJson(ADEEL + '/ttdl?url=' + enc(url), 20000);
            if (!d?.status || !isHttp(d?.result?.video)) return null;
            return { url: d.result.video, title: d.result.title || 'TikTok', author: d.result.author || '' };
        },
        async () => {
            const d = await getJson(DC + '/download/tiktok?url=' + enc(url), 20000);
            if (!d?.success || !isHttp(d?.result?.video)) return null;
            return { url: d.result.video, title: d.result.desc || 'TikTok', author: d.result.author?.nickname || '' };
        }
    ]);
}

// ── Facebook ──────────────────────────────────────────────────────────────
function facebook(url) {
    return firstOk('Facebook', [
        async () => {
            const d = await getJson(DC + '/facebook?url=' + enc(url), 20000);
            const dl = d?.result?.downloads || {};
            const pick = dl.hd?.url ? dl.hd : dl.sd;
            if (!d?.success || !isHttp(pick?.url)) return null;
            return { url: pick.url, title: d.result.title || 'Facebook Video', quality: pick.quality || 'SD' };
        },
        async () => {
            const d = await getJson('https://noobs-api.top/dipto/alldl?url=' + enc(url), 40000);
            if (!isHttp(d?.result)) return null;
            return { url: d.result, title: 'Facebook Video', quality: 'HD' };
        }
    ]);
}

// ── Instagram ─────────────────────────────────────────────────────────────
function instagram(url) {
    return firstOk('Instagram', [
        async () => {
            const d = await getJson(ADEEL + '/igdl?url=' + enc(url), 25000);
            const item = Array.isArray(d?.result) ? d.result.find(x => isHttp(x?.download_url)) : null;
            if (!d?.status || !item) return null;
            return { url: item.download_url.replace(/^http:\/\//i, 'https://'), isVideo: item.type !== 'image' };
        }
    ]);
}

// ── Twitter / X ───────────────────────────────────────────────────────────
function twitter(url) {
    return firstOk('Twitter', [
        async () => {
            const m = String(url).match(/(?:twitter|x)\.com\/([^/?#]+)\/status(?:es)?\/(\d+)/i);
            if (!m) return null;
            // FxTwitter blocks browser user-agents; it asks bots to identify themselves.
            const d = await getJson('https://api.fxtwitter.com/' + m[1] + '/status/' + m[2], 15000, { 'User-Agent': 'SHYAM-MD-Bot/1.2' });
            const v = d?.tweet?.media?.videos?.[0];
            if (!isHttp(v?.url)) return null;
            return { url: v.url, quality: v.height ? v.height + 'p' : 'HD' };
        }
    ]);
}

// ── YouTube video (mp4 with sound) ────────────────────────────────────────
function ytVideo(url) {
    return firstOk('YouTube', [
        async () => {
            const d = await getJson(DC + '/download/ytmp4?url=' + enc(url), 30000);
            if (!d?.success || !isHttp(d?.result?.download_url)) return null;
            return { url: d.result.download_url, title: d.result.title || 'video', quality: d.result.quality || '360p', thumbnail: d.result.thumbnail || '' };
        }
    ]);
}

// ── Spotify track ─────────────────────────────────────────────────────────
function spotify(url) {
    return firstOk('Spotify', [
        async () => {
            const d = await getJson(DC + '/spotifydl?url=' + enc(url), 25000);
            if (!d?.success || !isHttp(d?.DownloadLink)) return null;
            return { url: d.DownloadLink, title: d.title || 'track', artist: d.channel || '', thumbnail: d.thumbnail || '' };
        }
    ]);
}

// ── JioSaavn: song NAME -> full song (m4a) ────────────────────────────────
function saavnUrl(encrypted) {
    try {
        const k = Buffer.from('38346591');
        const d = crypto.createDecipheriv('des-ede3-ecb', Buffer.concat([k, k, k]), null);
        const out = Buffer.concat([d.update(Buffer.from(encrypted, 'base64')), d.final()]).toString('utf8');
        return isHttp(out) ? out : '';
    } catch { return ''; }
}
const unHtml = s => String(s || '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#0?39;/g, "'");
const words  = s => String(s || '').toLowerCase().replace(/[^a-z0-9\u0900-\u097f ]+/g, ' ').split(/\s+/).filter(Boolean);
const FILLER  = new Set(['song', 'songs', 'full', 'audio', 'video', 'lyrics', 'mp3', 'gana', 'gaana', 'official', 'hd']);
const VARIANT = /\b(lofi|lo-fi|remix|slowed|reverb|cover|karaoke|instrumental|mashup|8d|nightcore|sped|piano|tribute)\b/i;

/** Returns null (never throws) when no confident match — caller then uses YouTube. */
async function saavnSong(query) {
    try {
        const q = String(query || '').trim();
        if (!q || isHttp(q)) return null;
        const d = await getJson('https://www.jiosaavn.com/api.php?__call=search.getResults&_format=json&_marker=0&api_version=4&ctx=web6dot0&n=8&q=' + enc(q), 8000);
        let qw = words(q).filter(w => !FILLER.has(w));
        if (!qw.length) qw = words(q);
        if (!qw.length) return null;
        let best = null, bestSc = 0;
        (d?.results || []).forEach((s, i) => {
            if (s?.type !== 'song') return;
            const mi = s.more_info || {};
            const link = saavnUrl(mi.encrypted_media_url);
            if (!link) return;
            if ((Number(s.play_count) || 0) < 20000) return;                 // skips unknown covers
            const title  = unHtml(s.title);
            const artist = unHtml((mi.artistMap?.primary_artists || []).map(a => a?.name).filter(Boolean).join(', '));
            if (VARIANT.test(title + ' ' + (mi.album || '')) && !VARIANT.test(q)) return;
            const hay = ' ' + words(title + ' ' + artist + ' ' + (mi.album || '')).join(' ') + ' ';
            const sc  = qw.filter(w => hay.includes(' ' + w + ' ')).length / qw.length - i * 0.01;
            if (sc > bestSc) {
                bestSc = sc;
                best = { url: link.replace(/_96\.(mp4|m4a)$/i, '_160.$1'), title, artist, thumbnail: String(s.image || '').replace('150x150', '500x500') };
            }
        });
        return bestSc >= 0.7 ? best : null;                                   // wrong song se achha: null
    } catch { return null; }
}

// ── APK search (Aptoide's own public API) ─────────────────────────────────
async function aptoideSearch(query, limit = 15) {
    const d = await getJson('https://ws75.aptoide.com/api/7/apps/search?query=' + enc(query) + '&limit=' + limit, 15000);
    if (d?.info?.status !== 'OK') throw new Error('APK search failed');
    return { status: true, result: d };
}

// ── Text to speech (Google Translate voice, max ~200 chars per call) ──────
function ttsUrl(text, lang = 'en') {
    return 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=' + enc(lang) + '&q=' + enc(String(text).slice(0, 200));
}

// ── Any audio/video buffer -> 128kbps MP3 (uses temp files, so mp4/m4a work) ──
function toMp3(inputBuffer) {
    const fs = require('fs'), os = require('os'), path = require('path');
    const { spawn } = require('child_process');
    const id  = crypto.randomBytes(6).toString('hex');
    const src = path.join(os.tmpdir(), 'shyam_' + id + '.in');
    const out = path.join(os.tmpdir(), 'shyam_' + id + '.mp3');
    const clean = () => { for (const f of [src, out]) { try { fs.unlinkSync(f); } catch {} } };
    return new Promise((resolve, reject) => {
        try { fs.writeFileSync(src, inputBuffer); } catch (e) { return reject(e); }
        const ff = spawn('ffmpeg', ['-y', '-i', src, '-vn', '-ar', '44100', '-ac', '2', '-b:a', '128k', '-f', 'mp3', out]);
        const kill = setTimeout(() => { try { ff.kill('SIGKILL'); } catch {} }, 120000);
        ff.stderr.on('data', () => {});
        ff.on('error', e => { clearTimeout(kill); clean(); reject(new Error('ffmpeg not available: ' + e.message)); });
        ff.on('close', code => {
            clearTimeout(kill);
            try {
                if (code !== 0) throw new Error('ffmpeg exited ' + code);
                const buf = fs.readFileSync(out);
                if (!buf.length) throw new Error('ffmpeg gave empty audio');
                clean(); resolve(buf);
            } catch (e) { clean(); reject(e); }
        });
    });
}

module.exports = { tiktok, facebook, instagram, twitter, ytVideo, spotify, saavnSong, aptoideSearch, ttsUrl, toMp3, firstOk };
