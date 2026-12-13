'use strict';

const { getBotName } = require('../../lib/botname');

const CHANNEL_ID = "120363406449026172@newsletter";
const CHANNEL_LINK = "https://whatsapp.com/channel/0029VbBgXTsKwqSKZKy38w2o";

async function fetchCountry(query) {
    const res = await fetch('https://api.worldbank.org/v2/country?format=json&per_page=300', {
        signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'SHYAM-MD/1.3' }
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const list = (data && data[1]) || [];
    const q = query.toLowerCase();
    const c = list.find(x => x.name?.toLowerCase() === q) || list.find(x => x.name?.toLowerCase().includes(q)) || list.find(x => x.iso2Code?.toLowerCase() === q || x.id?.toLowerCase() === q);
    if (!c) throw new Error('Country not found: ' + query);
    return {
        name: { common: c.name, official: c.name }, capital: c.capitalCity ? [c.capitalCity] : [],
        region: c.region?.value, subregion: c.adminregion?.value, population: 0, area: 0, flag: '',
        languages: {}, currencies: {}, tld: [], idd: {}, timezones: [],
        _extra: [c.incomeLevel?.value, c.lendingType?.value].filter(Boolean).join(' · ')
    };
}

function fmt(n) {
    return n ? Number(n).toLocaleString('en-US') : 'N/A';
}

module.exports = {
    name: 'country',
    aliases: ['countryinfo', 'nation', 'countrydata', 'cinfo'],
    description: 'Get detailed info about any country',
    category: 'search',

    async execute(sock, msg, args, prefix) {

        const chatId = msg.key.remoteJid;
        const name = getBotName();

        const query = args.join(' ').trim();

        if (!query) {
            return sock.sendMessage(chatId, {
                text:
`╔═|〔  COUNTRY INFO 🌍 〕
║
║ ▸ *Usage*   : ${prefix}country <name>
║ ▸ *Example* : ${prefix}country Nigeria
║
║ 🌐 View Channel:
║ 👉 ${CHANNEL_LINK}
║
╚═|〔 ${name} 〕`
            }, { quoted: msg });
        }

        try {
            const c = await fetchCountry(query);

            const cname = c.name?.common || query;
            const official = c.name?.official || cname;
            const capital = (c.capital || []).join(', ') || 'N/A';
            const region = [c.region, c.subregion].filter(Boolean).join(' → ') || 'N/A';
            const pop = fmt(c.population);
            const area = fmt(c.area) + ' km²';
            const flag = c.flag || '';
            const langs = Object.values(c.languages || {}).join(', ') || 'N/A';
            const currency = Object.values(c.currencies || {})
                .map(x => `${x.name} (${x.symbol || '?'})`).join(', ') || 'N/A';
            const tld = (c.tld || []).join(', ') || 'N/A';
            const calling = (c.idd?.root || '') + (c.idd?.suffixes?.[0] || '');
            const timezone = (c.timezones || []).slice(0, 3).join(', ') || 'N/A';
            const borders = (c.borders || []).slice(0, 5).join(', ') || 'None';
            const driving = c.car?.side === 'left' ? '🚗 Left side' : '🚗 Right side';
            const independent = c.independent ? '✅ Yes' : '❌ No';

            const text =
`╔═|〔  COUNTRY INFO 🌍 〕
║
║ ▸ *Country*    : ${flag} ${cname}
║ ▸ *Official*   : ${official}
║ ▸ *Capital*    : ${capital}
║ ▸ *Region*     : ${region}
║ ▸ *Population* : ${pop}
║ ▸ *Area*       : ${area}
║ ▸ *Language*   : ${langs}
║ ▸ *Currency*   : ${currency}
║ ▸ *Calling*    : +${calling}
║ ▸ *TLD*        : ${tld}
║ ▸ *Timezone*   : ${timezone}
║ ▸ *Borders*    : ${borders}
║ ▸ *Driving*    : ${driving}
║ ▸ *Independent*: ${independent}
║
║ 🌐 *View Channel:* ${CHANNEL_LINK}
╚═|〔 ${name} 〕`;

            await sock.sendMessage(chatId, {
                text,
                contextInfo: {
                    forwardedNewsletterMessageInfo: {
                        newsletterJid: CHANNEL_ID,
                        newsletterName: "🇮🇳 DEX SHYAM TECH 𓋜",
                        serverMessageId: 1
                    }
                }
            }, { quoted: msg });

        } catch (e) {
            await sock.sendMessage(chatId, {
                text:
`╔═|〔  COUNTRY INFO 〕
║
║ ▸ *Status* : ❌ ${e.message}
║
║ 🌐 View Channel:
║ 👉 ${CHANNEL_LINK}
║
╚═|〔 ${name} 〕`
            }, { quoted: msg });
        }
    }
};
