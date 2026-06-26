// ============================================
//   CORE/BIRTHDAY-MANAGER.JS
//   Lưu sinh nhật + tự chúc mừng lúc 8AM
// ============================================

const fs = require('fs-extra');
const path = require('path');
const moment = require('moment-timezone');
const cron = require('node-cron');
const logger = require('./logger');

const BDAYS_PATH = path.resolve('./data/birthdays.json');
const TZ = 'Asia/Ho_Chi_Minh';
let apiRef = null;

function setApi(api) { apiRef = api; }
function load() {
  try { if (fs.existsSync(BDAYS_PATH)) return fs.readJsonSync(BDAYS_PATH); } catch (e) {}
  return {};
}
function save(d) {
  try { fs.ensureDirSync(path.dirname(BDAYS_PATH)); fs.writeJsonSync(BDAYS_PATH, d, { spaces: 2 }); } catch (e) {}
}

function addBirthday(threadId, day, month, name, addedBy) {
  day = parseInt(day); month = parseInt(month);
  if (isNaN(day) || isNaN(month) || day < 1 || day > 31 || month < 1 || month > 12)
    return '❌ Ngày/tháng không hợp lệ! Ví dụ: !birthday 10/7 Tên người';
  const data = load();
  if (!data[threadId]) data[threadId] = [];
  const idx = data[threadId].findIndex(b => b.name.toLowerCase() === name.toLowerCase());
  const entry = { name, day, month, addedBy };
  if (idx >= 0) { data[threadId][idx] = entry; save(data); return `✏️ Đã cập nhật sinh nhật: **${name}** — ${day}/${month} 🎂`; }
  data[threadId].push(entry); save(data);
  return `🎂 Đã lưu sinh nhật: **${name}** — **${day}/${month}** ✅`;
}

function removeBirthday(threadId, name) {
  const data = load();
  if (!data[threadId]) return `❌ Không tìm thấy "${name}".`;
  const before = data[threadId].length;
  data[threadId] = data[threadId].filter(b => b.name.toLowerCase() !== name.toLowerCase());
  if (data[threadId].length === before) return `❌ Không tìm thấy "${name}".`;
  save(data);
  return `✅ Đã xóa sinh nhật của **${name}**.`;
}

function listBirthdays(threadId) {
  const data = load();
  const list = data[threadId] || [];
  if (!list.length) return '🎂 Chưa có sinh nhật nào.\nDùng: !birthday [ngày/tháng] [tên]';
  const now = moment().tz(TZ);
  const sorted = list.map(b => {
    let next = moment().tz(TZ).month(b.month - 1).date(b.day).startOf('day');
    if (next.isBefore(now, 'day')) next.add(1, 'year');
    return { ...b, daysLeft: next.diff(now, 'days') };
  }).sort((a, b) => a.daysLeft - b.daysLeft);

  let msg = `🎂 *Sinh nhật nhóm (${sorted.length} người):*\n\n`;
  sorted.forEach(b => {
    const label = b.daysLeft === 0 ? '🎉 HÔM NAY!' : b.daysLeft === 1 ? '⏰ Ngày mai!' : `còn ${b.daysLeft} ngày`;
    msg += `🎂 **${b.name}**: ${b.day}/${b.month} — ${label}\n`;
  });
  return msg;
}

async function checkBirthdays() {
  if (!apiRef) return;
  const now = moment().tz(TZ);
  const data = load();
  for (const [threadId, list] of Object.entries(data)) {
    const hits = list.filter(b => b.day === now.date() && b.month === now.month() + 1);
    for (const b of hits) {
      const msg = `🎉🎂 Hôm nay là sinh nhật của **${b.name}**! 🎂🎉\nChúc mừng sinh nhật! Chúc bạn vui vẻ, hạnh phúc và mạnh khỏe! 🥳🎁`;
      try { await new Promise((r, j) => apiRef.sendMessage(msg, threadId, e => e ? j(e) : r())); } catch (e) {}
    }
  }
}

function startBirthdayChecker() {
  cron.schedule('0 8 * * *', checkBirthdays, { timezone: TZ });
  logger.info('[Birthday] ✅ Birthday checker đã khởi động (check lúc 8AM).');
}

module.exports = { setApi, addBirthday, removeBirthday, listBirthdays, startBirthdayChecker };
