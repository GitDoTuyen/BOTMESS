// ============================================
//   CORE/NEWS-SERVICE.JS
//   !tintuc - Lấy tin tức VnExpress RSS
//   !usd / !eur - Tỷ giá ngoại tệ
// ============================================

const axios = require('axios');
const logger = require('./logger');

// ─── TIN TỨC ─────────────────────────────────
async function getNews(count = 5) {
  try {
    const res = await axios.get('https://vnexpress.net/rss/tin-moi-nhat.rss', { timeout: 8000 });
    const xml = res.data;
    const items = [...xml.matchAll(/<item>[\s\S]*?<\/item>/g)].slice(0, count);
    if (!items.length) return '❌ Không lấy được tin tức lúc này.';

    let msg = `📰 *Tin nóng VnExpress (${count} bài):*\n\n`;
    items.forEach((item, i) => {
      const title = (item[0].match(/<title><!\[CDATA\[(.+?)\]\]><\/title>/) || item[0].match(/<title>(.+?)<\/title>/))?.[1]?.trim() || 'N/A';
      msg += `${i + 1}. ${title}\n`;
    });
    msg += `\n🔗 Xem thêm: vnexpress.net`;
    return msg;
  } catch (e) {
    logger.warn('[News] Lỗi lấy tin: ' + e.message);
    return '❌ Không lấy được tin tức. Thử lại sau!';
  }
}

// ─── TỶ GIÁ ──────────────────────────────────
const CURRENCY_NAMES = {
  USD: '🇺🇸 Đô la Mỹ', EUR: '🇪🇺 Euro', GBP: '🇬🇧 Bảng Anh',
  JPY: '🇯🇵 Yên Nhật', KRW: '🇰🇷 Won Hàn', CNY: '🇨🇳 Nhân dân tệ',
  THB: '🇹🇭 Baht Thái', SGD: '🇸🇬 Đô Singapore', AUD: '🇦🇺 Đô Úc',
};

async function convertCurrency(amount, fromCurrency, toCurrency = 'VND') {
  try {
    const from = fromCurrency.toUpperCase();
    const to = toCurrency.toUpperCase();
    const res = await axios.get(`https://api.exchangerate-api.com/v4/latest/${from}`, { timeout: 8000 });
    const rate = res.data.rates[to];
    if (!rate) return `❌ Không hỗ trợ tiền tệ "${to}".`;

    const result = (amount * rate).toLocaleString('vi-VN', { maximumFractionDigits: 0 });
    const fromName = CURRENCY_NAMES[from] || from;
    const toName = CURRENCY_NAMES[to] || to;
    return (
      `💱 *Tỷ giá ngoại tệ*\n\n` +
      `${fromName} (${from})\n` +
      `➡️ ${toName} (${to})\n\n` +
      `**${amount.toLocaleString()} ${from}** = **${result} ${to}**\n\n` +
      `📊 Tỷ lệ: 1 ${from} = ${rate.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} ${to}`
    );
  } catch (e) {
    logger.warn('[Currency] Lỗi tỷ giá: ' + e.message);
    return '❌ Không lấy được tỷ giá lúc này. Thử lại sau!';
  }
}

// Parse: "!usd 100" hoặc "!usd 100 eur"
function parseCurrencyCommand(cmd, args) {
  const currency = cmd.replace('!', '').toUpperCase(); // USD, EUR...
  const amount = parseFloat(args[0]) || 1;
  const toCurrency = args[1] ? args[1].toUpperCase() : 'VND';
  return { amount, fromCurrency: currency, toCurrency };
}

module.exports = { getNews, convertCurrency, parseCurrencyCommand };
