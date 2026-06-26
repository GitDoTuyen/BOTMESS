// ============================================
//   CORE/STATS-TRACKER.JS
//   Theo dõi thống kê sử dụng bot
// ============================================

const fs = require('fs-extra');
const path = require('path');
const moment = require('moment-timezone');
const logger = require('./logger');

const STATS_PATH = path.resolve('./data/stats.json');
const TZ = 'Asia/Ho_Chi_Minh';

function getTodayKey() {
  return moment().tz(TZ).format('YYYY-MM-DD');
}

function loadStats() {
  try {
    if (fs.existsSync(STATS_PATH)) return fs.readJsonSync(STATS_PATH);
  } catch (e) {}
  return {};
}

function saveStats(data) {
  try {
    fs.ensureDirSync(path.dirname(STATS_PATH));
    fs.writeJsonSync(STATS_PATH, data, { spaces: 2 });
  } catch (e) {
    logger.error('[Stats] Lỗi lưu stats: ' + e.message);
  }
}

function getToday(data) {
  const key = getTodayKey();
  if (!data[key]) {
    data[key] = {
      totalMessages: 0,
      geminiCalls: 0,
      groqCalls: 0,
      users: {},
      threads: {},
    };
  }
  return data[key];
}

// Ghi nhận tin nhắn đến
function recordMessage(threadId, userId, userName) {
  const data = loadStats();
  const today = getToday(data);
  today.totalMessages++;
  today.users[userId] = { name: userName || 'Ẩn danh', count: (today.users[userId]?.count || 0) + 1 };
  today.threads[threadId] = (today.threads[threadId] || 0) + 1;
  saveStats(data);
}

// Ghi nhận lần gọi API
function recordApiCall(provider) {
  const data = loadStats();
  const today = getToday(data);
  if (provider === 'groq') today.groqCalls++;
  else today.geminiCalls++;
  saveStats(data);
}

// Lấy thống kê hôm nay
function getTodayStats() {
  const data = loadStats();
  const key = getTodayKey();
  return data[key] || { totalMessages: 0, geminiCalls: 0, groqCalls: 0, users: {}, threads: {} };
}

// Lấy top 5 user nhắn nhiều nhất hôm nay
function getTopUsers(limit = 5) {
  const today = getTodayStats();
  return Object.entries(today.users)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, limit)
    .map(([uid, info]) => ({ uid, name: info.name, count: info.count }));
}

// Format thống kê thành text đẹp
function formatStats() {
  const today = getTodayStats();
  const topUsers = getTopUsers(5);
  const date = moment().tz(TZ).format('DD/MM/YYYY');

  let msg = `📊 *Thống kê Bot hôm nay (${date})*\n\n`;
  msg += `💬 Tổng tin nhắn: ${today.totalMessages}\n`;
  msg += `🤖 Gemini calls: ${today.geminiCalls}\n`;
  msg += `🟢 Groq calls: ${today.groqCalls}\n\n`;

  if (topUsers.length > 0) {
    msg += `🏆 *Top nhắn nhiều nhất:*\n`;
    topUsers.forEach((u, i) => {
      const medal = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'][i];
      msg += `${medal} ${u.name}: ${u.count} tin\n`;
    });
  }

  return msg;
}

module.exports = { recordMessage, recordApiCall, getTodayStats, getTopUsers, formatStats };
