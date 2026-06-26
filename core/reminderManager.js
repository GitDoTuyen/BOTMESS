// ============================================
//   CORE/REMINDER-MANAGER.JS
//   Quản lý nhắc nhở theo giờ/phút
//   Dùng: !remind 30p Họp nhóm
//         !remind 2h Ăn cơm
// ============================================

const fs = require('fs-extra');
const path = require('path');
const logger = require('./logger');

const REMINDERS_PATH = path.resolve('./data/reminders.json');
let apiRef = null;
let checkInterval = null;

function setApi(api) {
  apiRef = api;
}

function loadReminders() {
  try {
    if (fs.existsSync(REMINDERS_PATH)) return fs.readJsonSync(REMINDERS_PATH);
  } catch (e) {}
  return [];
}

function saveReminders(list) {
  try {
    fs.ensureDirSync(path.dirname(REMINDERS_PATH));
    fs.writeJsonSync(REMINDERS_PATH, list, { spaces: 2 });
  } catch (e) {
    logger.error('[Reminder] Lỗi lưu reminder: ' + e.message);
  }
}

// Parse thời gian: "30p" → 30 phút, "2h" → 120 phút, "1h30p" → 90 phút
function parseDuration(str) {
  str = str.toLowerCase().trim();
  let totalMs = 0;
  const hourMatch = str.match(/(\d+)\s*h/);
  const minMatch = str.match(/(\d+)\s*p/);
  if (hourMatch) totalMs += parseInt(hourMatch[1]) * 60 * 60 * 1000;
  if (minMatch) totalMs += parseInt(minMatch[1]) * 60 * 1000;
  return totalMs;
}

// Thêm reminder mới
// Trả về object { success, message, timeMs }
function addReminder(threadId, userId, userName, durationStr, content) {
  const timeMs = parseDuration(durationStr);
  if (!timeMs || timeMs < 60000) {
    return { success: false, message: '❌ Thời gian không hợp lệ. Ví dụ: !remind 30p Họp nhóm | !remind 2h Ăn cơm' };
  }
  if (timeMs > 24 * 60 * 60 * 1000) {
    return { success: false, message: '❌ Tối đa 24 giờ thôi nha!' };
  }
  if (!content) {
    return { success: false, message: '❌ Bạn cần nhập nội dung nhắc nhở!' };
  }

  const reminders = loadReminders();
  const reminder = {
    id: Date.now(),
    threadId,
    userId,
    userName: userName || 'Bạn',
    content,
    dueAt: Date.now() + timeMs,
    durationStr,
  };
  reminders.push(reminder);
  saveReminders(reminders);

  const mins = Math.round(timeMs / 60000);
  const display = mins >= 60 ? `${Math.floor(mins/60)}h${mins%60 > 0 ? (mins%60)+'p' : ''}` : `${mins}p`;
  return { success: true, message: `⏰ Đã đặt nhắc nhở sau *${display}*:\n"${content}"`, timeMs };
}

// Kiểm tra và gửi reminder đến hạn
async function checkReminders() {
  if (!apiRef) return;
  const now = Date.now();
  let reminders = loadReminders();
  const due = reminders.filter(r => r.dueAt <= now);
  const remaining = reminders.filter(r => r.dueAt > now);

  for (const r of due) {
    try {
      const msg = `⏰ *Nhắc nhở cho ${r.userName}!*\n\n"${r.content}"`;
      await new Promise((resolve, reject) =>
        apiRef.sendMessage(msg, r.threadId, err => err ? reject(err) : resolve())
      );
      logger.info(`[Reminder] ✅ Đã gửi nhắc nhở cho ${r.userName} tại thread ${r.threadId}`);
    } catch (e) {
      logger.error(`[Reminder] Lỗi gửi reminder: ${e.message}`);
    }
  }

  if (due.length > 0) saveReminders(remaining);
}

function startReminderChecker() {
  if (checkInterval) clearInterval(checkInterval);
  checkInterval = setInterval(checkReminders, 30 * 1000); // Check mỗi 30 giây
  logger.info('[Reminder] ✅ Reminder checker đã khởi động (check mỗi 30s).');
}

// Xem danh sách reminder đang chờ của user
function getMyReminders(userId) {
  const reminders = loadReminders();
  return reminders.filter(r => r.userId === userId);
}

module.exports = { setApi, addReminder, startReminderChecker, getMyReminders, parseDuration };
