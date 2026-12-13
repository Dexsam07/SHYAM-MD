'use strict';

const {
  getBotName
} = require("../../lib/botname");
const TYPES = {
  trivia: "trivia",
  math: "math",
  date: "date",
  year: "year",
  random: "random"
};
async function getNumberFact(num, type = "trivia") {
  const n = num === "random" ? Math.floor(Math.random() * 1000) : Number(num);
  const facts = [];
  if (Number.isInteger(n)) {
    facts.push(n + " is an " + (n % 2 === 0 ? "even" : "odd") + " number.");
    if (n > 1) { let prime = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { prime = false; break; } facts.push(prime ? n + " is a prime number." : n + " is a composite number."); }
    facts.push(n + " squared is " + (n * n) + " and cubed is " + (n * n * n) + ".");
    if (n >= 1000 && n <= 2100) facts.push("The year " + n + " was " + (n % 4 === 0 && (n % 100 !== 0 || n % 400 === 0) ? "a leap year." : "not a leap year."));
    const divs = []; for (let i = 1; i <= Math.min(Math.abs(n), 100); i++) if (n % i === 0) divs.push(i);
    if (divs.length) facts.push("Divisors of " + n + " (up to 100): " + divs.join(", ") + ".");
  } else {
    facts.push(n + " in binary (integer part) is " + Math.floor(Math.abs(n)).toString(2) + ".");
  }
  return { number: n, text: facts.join(" ") };
}
module.exports = {
  name: "numfact",
  aliases: ["numberfact", "numtrivia", "mathfact", "numberinfo", "nfact"],
  description: "Get an interesting fact about any number — .numfact <number> [type]",
  category: "utility",
  async execute(_0x1c29d4, _0x148d6b, _0x12a111, _0x58c5a1) {
    const _0x3ec8d2 = _0x148d6b.key.remoteJid;
    const _0x19cf8d = getBotName();
    try {
      await _0x1c29d4.sendMessage(_0x3ec8d2, {
        react: {
          text: "🔢",
          key: _0x148d6b.key
        }
      });
    } catch {}
    const _0x3e2252 = _0x12a111[0] || "random";
    const _0x650040 = TYPES[(_0x12a111[1] || "").toLowerCase()] || "trivia";
    const _0x5ed823 = _0x3e2252 === "random" || /^-?\d+(\.\d+)?$/.test(_0x3e2252);
    if (!_0x5ed823) {
      return _0x1c29d4.sendMessage(_0x3ec8d2, {
        text: ["╔═|〔  NUMBER FACT 🔢 〕", "║", "║ ▸ *Usage*   : " + _0x58c5a1 + "numfact <number> [type]", "║ ▸ *Types*   : trivia | math | year | date", "║ ▸ *Example* : " + _0x58c5a1 + "numfact 42", "║ ▸ *Example* : " + _0x58c5a1 + "numfact 1969 year", "║ ▸ *Example* : " + _0x58c5a1 + "numfact random math", "║", "╚═|〔 " + _0x19cf8d + " 〕"].join("\n")
      }, {
        quoted: _0x148d6b
      });
    }
    try {
      const _0xbefc4b = await getNumberFact(_0x3e2252, _0x650040);
      await _0x1c29d4.sendMessage(_0x3ec8d2, {
        text: ["╔═|〔  NUMBER FACT 🔢 〕", "║", "║ ▸ *Number* : " + _0xbefc4b.number, "║ ▸ *Type*   : " + (_0x650040[0].toUpperCase() + _0x650040.slice(1)), "║", "║ " + _0xbefc4b.text, "║", "╚═|〔 " + _0x19cf8d + " 〕"].join("\n")
      }, {
        quoted: _0x148d6b
      });
    } catch (_0x10bc86) {
      await _0x1c29d4.sendMessage(_0x3ec8d2, {
        text: "╔═|〔  NUMBER FACT 〕\n║\n║ ▸ *Status* : ❌ " + _0x10bc86.message + "\n║\n╚═|〔 " + _0x19cf8d + " 〕"
      }, {
        quoted: _0x148d6b
      });
    }
  }
};