'use strict';
/**
 * SHYAM-MD — .makemusic
 * Bahari AI-music API band hai aur koi free no-key source nahi mila,
 * isliye bot prompt se seed lekar LOCAL instrumental tune banata hai
 * (ffmpeg sine melody + bass). Gaana/awaaz nahi — sirf dhun.
 */
const crypto = require("crypto");
const fs = require("fs"), os = require("os"), path = require("path");
const { spawn } = require("child_process");
const { getBotName } = require("../../lib/botname");

const SCALES = {
  happy: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25],
  sad: [220.00, 246.94, 261.63, 293.66, 329.63, 349.23, 392.00, 440.00],
  calm: [196.00, 220.00, 261.63, 293.66, 329.63, 392.00, 440.00, 523.25],
  energetic: [329.63, 392.00, 440.00, 493.88, 587.33, 659.25, 783.99, 880.00]
};

function pickScale(text) {
  const t = text.toLowerCase();
  if (/(sad|dard|alone|broken|miss)/.test(t)) return ["Sad", SCALES.sad, 0.42];
  if (/(calm|peace|lo-?fi|sleep|chill|romantic|love)/.test(t)) return ["Calm", SCALES.calm, 0.38];
  if (/(party|dance|energetic|trap|hip-?hop|power)/.test(t)) return ["Energetic", SCALES.energetic, 0.24];
  return ["Happy", SCALES.happy, 0.3];
}

function makeTune(prompt) {
  const [mood, scale, noteDur] = pickScale(prompt);
  const seed = crypto.createHash("sha256").update(prompt.toLowerCase()).digest();
  let s = seed.readUInt32LE(0) || 1;
  const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const notes = 64;
  const inputs = [], filters = [];
  let idx = 0;
  const addTone = (freq, dur, vol, delayMs) => {
    inputs.push("-f", "lavfi", "-i", `sine=frequency=${freq.toFixed(2)}:duration=${dur.toFixed(2)}`);
    filters.push(`[${idx}:a]volume=${vol},adelay=${delayMs}|${delayMs}[a${idx}]`);
    idx++;
  };
  let pos = 0;
  for (let i = 0; i < notes; i++) {
    const f = scale[Math.floor(rnd() * scale.length)];
    addTone(f, noteDur * 1.6, 0.5, Math.round(pos * 1000));
    if (i % 4 === 0) addTone(scale[0] / 2, noteDur * 4, 0.35, Math.round(pos * 1000));
    pos += noteDur;
  }
  const mix = filters.map((_, i) => `[a${i}]`).join("") +
    `amix=inputs=${idx}:duration=longest:normalize=0,afade=t=out:st=${(pos - 1).toFixed(2)}:d=1[out]`;
  const out = path.join(os.tmpdir(), "shyam_tune_" + crypto.randomBytes(5).toString("hex") + ".mp3");
  const args = ["-y", ...inputs, "-filter_complex", filters.join(";") + ";" + mix,
    "-map", "[out]", "-codec:a", "libmp3lame", "-b:a", "128k", out];
  return new Promise((resolve, reject) => {
    const ff = spawn("ffmpeg", args);
    const kill = setTimeout(() => { try { ff.kill("SIGKILL"); } catch {} }, 60000);
    ff.stderr.on("data", () => {});
    ff.on("error", e => { clearTimeout(kill); reject(new Error("ffmpeg nahi mila: " + e.message)); });
    ff.on("close", code => {
      clearTimeout(kill);
      try {
        if (code !== 0) throw new Error("ffmpeg exit " + code);
        const buf = fs.readFileSync(out);
        fs.unlinkSync(out);
        if (!buf.length) throw new Error("empty tune");
        resolve({ buf, mood, seconds: Math.round(pos) });
      } catch (e) { try { fs.unlinkSync(out); } catch {} reject(e); }
    });
  });
}

module.exports = {
  name: "makemusic",
  aliases: ["aimusic", "musicai", "genmusic", "songgen", "aitrack", "musicgen"],
  description: "Prompt se instrumental tune banao (local)",
  category: "ai",
  async execute(sock, msg, args, prefix) {
    const jid = msg.key.remoteJid, bot = getBotName();
    const box = lines => ["╔═|〔  🎵 MAKE MUSIC 〕", "║", ...lines.map(l => "║ ▸ " + l), "║", "╚═|〔 " + bot + " 〕"].join("\n");
    const prompt = args.join(" ").split("|")[0].trim();
    if (!prompt) {
      return sock.sendMessage(jid, { text: box([
        "*Usage* : " + prefix + "makemusic <prompt>",
        "*Example* : " + prefix + "makemusic happy party vibes",
        "*Note* : Instrumental dhun banti hai, awaaz/lyrics nahi"
      ]) }, { quoted: msg });
    }
    try {
      await sock.sendMessage(jid, { react: { text: "🎵", key: msg.key } }).catch(() => {});
      const { buf, mood, seconds } = await makeTune(prompt);
      await sock.sendMessage(jid, {
        document: buf, mimetype: "audio/mpeg",
        fileName: "SHYAM-MD tune.mp3",
        caption: box(["*Prompt* : " + prompt.slice(0, 60), "*Mood* : " + mood,
          "*Length* : ~" + seconds + "s", "*Size* : " + (buf.length / 1024 / 1024).toFixed(2) + " MB"])
      }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(jid, { text: box(["*Status* : ❌ Failed", "*Reason* : " + e.message]) }, { quoted: msg });
    }
  }
};
