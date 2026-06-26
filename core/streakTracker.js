// ============================================
//   CORE/STREAK-TRACKER.JS
//   Theo dõi streak ngày liên tiếp + leaderboard
// ============================================

const fs = require('fs-extra');
const path = require('path');
const moment = require('moment-timezone');
const logger = require('./logger');

const STREAKS_PATH = path.resolve('./data/streaks.json');
const TZ = 'Asia/Ho_Chi_Minh';

function today() { return moment().tz(TZ).format('YYYY-MM-DD'); }
function yesterday() { return moment().tz(TZ).subtract(1, 'day').format('YYYY-MM-DD'); }

function load() {
  try {
    if (fs.existsSync(STREAKS_PATH)) return fs.readJsonSync(STREAKS_PATH);
  } catch (e) {}
  return {};
}

function save(data) {
  try {
    fs.ensureDirSync(path.dirname(STREAKS_PATH));
    fs.writeJsonSync(STREAKS_PATH, data, { spaces: 2 });
  } catch (e) {
    logger.error('[Streak] Lỗi lưu: ' + e.message);
  }
}

// Gọi mỗi khi user nhắn tin
function recordActivity(userId, userName) {
  const data = load();
  const todayKey = today();
  const yestKey = yesterday();

  if (!data[userId]) {
    data[userId] = { name: userName, streak: 0, lastDate: null, maxStreak: 0, totalDays: 0 };
  }

  const u = data[userId];
  u.name = userName; // Cập nhật tên

  if (u.lastDate === todayKey) return; // Đã ghi hôm nay rồi

  if (u.lastDate === yestKey) {
    u.streak = (u.streak || 0) + 1; // Tiếp tục streak
  } else {
    u.streak = 1; // Reset streak
  }

  u.lastDate = todayKey;
  u.maxStreak = Math.max(u.maxStreak || 0, u.streak);
  u.totalDays = (u.totalDays || 0) + 1;

  save(data);
}

// Lấy streak của 1 user
function getUserStreak(userId) {
  const data = load();
  return data[userId] || null;
}

// Top streak (sắp xếp theo streak hiện tại)
function getLeaderboard(limit = 10) {
  const data = load();
  const todayKey = today();
  return Object.entries(data)
    .map(([uid, u]) => ({
      uid, name: u.name,
      streak: u.lastDate === todayKey || u.lastDate === yesterday() ? u.streak : 0,
      maxStreak: u.maxStreak || 0,
      totalDays: u.totalDays || 0,
    }))
    .sort((a, b) => b.streak - a.streak || b.totalDays - a.totalDays)
    .slice(0, limit);
}

// Format weekly leaderboard
function formatLeaderboard() {
  const top = getLeaderboard(10);
  const medals = ['🥇','🥈','🥉','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣','🔟'];
  const date = moment().tz(TZ).format('DD/MM/YYYY');

  if (top.length === 0) return '📊 Chưa có dữ liệu streak nào.';

  let msg = `🔥 *Bảng xếp hạng Streak* (${date})\n\n`;
  top.forEach((u, i) => {
    const fire = u.streak >= 7 ? '🔥' : u.streak >= 3 ? '⚡' : '💧';
    msg += `${medals[i]} ${u.name}: ${u.streak} ngày ${fire} (max: ${u.maxStreak})\n`;
  });
  msg += `\n💡 Nhắn tin mỗi ngày để duy trì streak!`;
  return msg;
}

module.exports = { recordActivity, getUserStreak, getLeaderboard, formatLeaderboard };
