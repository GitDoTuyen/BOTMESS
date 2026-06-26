// ============================================
//   CORE/SCHEDULER.JS - LỊCH NGỦ/THỨC GMT+7
// ============================================

const cron = require('node-cron');
const moment = require('moment-timezone');
const fs = require('fs-extra');
const path = require('path');
const settings = require('../config/settings');
const personality = require('../config/personality');
const { getRandomQuote } = require('../config/quotes');
const logger = require('./logger');

const TZ = settings.timezone; // 'Asia/Ho_Chi_Minh'
const statePath = path.resolve('./data/scheduler_state.json');

let isSleeping = false;
let apiRef = null; // fca api instance
let manualOverride = false; // Admin dùng !sleep/!wake thủ công

function setApi(api) {
  apiRef = api;
}

function getIsSleeping() {
  return isSleeping;
}

function loadState() {
  try {
    if (fs.existsSync(statePath)) {
      const data = fs.readJsonSync(statePath);
      isSleeping = data.isSleeping ?? false;
      manualOverride = data.manualOverride ?? false;
      logger.info(`[Scheduler] Loaded state from disk: isSleeping=${isSleeping}, manualOverride=${manualOverride}`);
    }
  } catch (e) {
    logger.error('[Scheduler] Error loading state from disk: ' + e.message);
  }
}

function saveState() {
  try {
    fs.ensureDirSync(path.dirname(statePath));
    fs.writeJsonSync(statePath, { isSleeping, manualOverride }, { spaces: 2 });
  } catch (e) {
    logger.error('[Scheduler] Error saving state to disk: ' + e.message);
  }
}

function setManualSleep(state) {
  manualOverride = true;
  isSleeping = state;
  saveState();
  logger.info(`[Scheduler] Admin override: Bot ${state ? 'NGỦ' : 'THỨC'} thủ công.`);
}

function resetManualOverride() {
  manualOverride = false;
  saveState();
}

// Lấy danh sách thread cần gửi (từ groups.json whitelist)
function getActiveThreadIds() {
  try {
    const groupsConfig = fs.readJsonSync(path.resolve(settings.paths.groups));
    const groups = groupsConfig.active_groups || [];
    return groups.filter(id => id && !id.includes('PASTE'));
  } catch (e) {
    logger.error('[Scheduler] Lỗi đọc groups.json: ' + e.message);
    return [];
  }
}

// Gửi tin nhắn đến tất cả nhóm trong whitelist
async function broadcastToAllGroups(message) {
  if (!apiRef) return;
  const threads = getActiveThreadIds();
  if (threads.length === 0) {
    logger.warn('[Scheduler] Không có nhóm nào trong whitelist để gửi tin.');
    return;
  }

  for (const threadId of threads) {
    try {
      await new Promise((resolve, reject) => {
        apiRef.sendMessage(message, threadId, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      logger.info(`[Scheduler] ✅ Đã gửi broadcast tới thread: ${threadId}`);
      await new Promise(r => setTimeout(r, 1500)); // Delay giữa các nhóm
    } catch (err) {
      logger.error(`[Scheduler] ❌ Lỗi gửi broadcast tới ${threadId}: ${err.message}`);
    }
  }
}

// Hàm lấy tin chào ngẫu nhiên
function getRandomMsg(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Lấy ngày hôm nay bằng GMT+7
function getTodayLabel() {
  return moment().tz(TZ).format('dddd, DD/MM/YYYY');
}

function startScheduler() {
  // Load state from disk
  loadState();

  // --- CRON NGỦ: 2:00 AM GMT+7 ---
  cron.schedule(
    `${settings.schedule.sleepMinute} ${settings.schedule.sleepHour} * * *`,
    async () => {
      isSleeping = true;
      manualOverride = false;
      saveState();
      logger.info('[Scheduler] 💤 2:00 AM - Bot đi ngủ...');

      const groupsConfig = fs.readJsonSync(path.resolve(settings.paths.groups));
      if (groupsConfig.send_sleep_message !== false) {
        const msg = getRandomMsg(personality.sleepMessages);
        await broadcastToAllGroups(msg);
      }
    },
    { timezone: TZ }
  );

  // --- CRON THỨC: 6:00 AM GMT+7 ---
  cron.schedule(
    `${settings.schedule.wakeMinute} ${settings.schedule.wakeHour} * * *`,
    async () => {
      isSleeping = false;
      manualOverride = false;
      saveState();
      logger.info('[Scheduler] ☀️ 6:00 AM - Bot thức dậy!');

      const groupsConfig = fs.readJsonSync(path.resolve(settings.paths.groups));
      if (groupsConfig.send_wake_greeting !== false) {
        const today = getTodayLabel();
        const baseMsg = getRandomMsg(personality.wakeUpMessages);
        const quote = getRandomQuote();
        const fullMsg = `${baseMsg}\n📅 Hôm nay: ${today}\n\n💬 ${quote}`;
        await broadcastToAllGroups(fullMsg);
      }
    },
    { timezone: TZ }
  );

  logger.info(`[Scheduler] ✅ Đã khởi động scheduler (GMT+7). Ngủ: ${settings.schedule.sleepHour}:00 | Thức: ${settings.schedule.wakeHour}:00`);

  // --- CRON LEADERBOARD: Thứ 2 8:05AM ---
  cron.schedule('5 8 * * 1', async () => {
    try {
      const streakTracker = require('./streakTracker');
      const lb = streakTracker.formatLeaderboard();
      await broadcastToAllGroups(`📊 *Bảng xếp hạng tuần này!*\n\n${lb}`);
      logger.info('[Scheduler] 📊 Đã gửi weekly leaderboard.');
    } catch (e) {
      logger.error('[Scheduler] Lỗi gửi leaderboard: ' + e.message);
    }
  }, { timezone: TZ });


  // Kiểm tra giờ hiện tại khi khởi động
  if (!manualOverride) {
    const now = moment().tz(TZ);
    const hour = now.hour();
    const minute = now.minute();
    const totalMinutes = hour * 60 + minute;
    const sleepStart = settings.schedule.sleepHour * 60 + settings.schedule.sleepMinute; // 120
    const wakeStart = settings.schedule.wakeHour * 60 + settings.schedule.wakeMinute;   // 360

    // Ngủ từ 2:00 đến 5:59 — ngoài khoảng đó là thức
    const isSleepTime = (totalMinutes >= sleepStart && totalMinutes < wakeStart);
    
    // Lưu lại trạng thái trước khi thay đổi để so sánh
    const oldSleepingState = isSleeping;

    if (isSleepTime) {
      isSleeping = true;
      logger.warn(`[Scheduler] ⚠️ Hiện tại là ${now.format('HH:mm')} - Đang trong giờ ngủ (2AM-6AM).`);
    } else {
      isSleeping = false;
      logger.info(`[Scheduler] ✅ Đang trong giờ hoạt động (${now.format('HH:mm')} GMT+7).`);
      
      // Nếu trước đó đang ngủ (trên disk) mà giờ khởi động lại là thức (do qua giờ ngủ trong lúc bot offline)
      // thì thực hiện chào buổi sáng!
      logger.info(`[Scheduler] Kiểm tra chào buổi sáng muộn: oldSleepingState=${oldSleepingState} (${typeof oldSleepingState})`);
      if (oldSleepingState === true || String(oldSleepingState) === 'true') {
        setTimeout(async () => {
          logger.info('[Scheduler] ☀️ Chào buổi sáng muộn do bot vừa online sau giờ ngủ!');
          const groupsConfig = fs.readJsonSync(path.resolve(settings.paths.groups));
          if (groupsConfig.send_wake_greeting !== false) {
            const today = getTodayLabel();
            const baseMsg = getRandomMsg(personality.wakeUpMessages);
            const quote = getRandomQuote();
            const fullMsg = `${baseMsg}\n📅 Hôm nay: ${today}\n\n💬 ${quote}`;
            await broadcastToAllGroups(fullMsg);
          }
        }, 8000); // Trì hoãn 8 giây để Messenger Browser khởi động ổn định trước khi gửi
      }
    }
    saveState();
  } else {
    logger.info(`[Scheduler] ⚠️ Phục hồi trạng thái override thủ công: ${isSleeping ? 'Đang ngủ 😴' : 'Đang hoạt động ✅'}`);
  }

  // --- KIỂM TRA TRẠNG THÁI CHỦ ĐỘNG MỖI 30 GIÂY ---
  setInterval(async () => {
    if (manualOverride) return;

    const now = moment().tz(TZ);
    const hour = now.hour();
    const minute = now.minute();
    const totalMinutes = hour * 60 + minute;
    const sleepStart = settings.schedule.sleepHour * 60 + settings.schedule.sleepMinute; 
    const wakeStart = settings.schedule.wakeHour * 60 + settings.schedule.wakeMinute;   

    const isSleepTime = (totalMinutes >= sleepStart && totalMinutes < wakeStart);

    if (isSleepTime && !isSleeping) {
      isSleeping = true;
      saveState();
      logger.info('[Scheduler/ActiveCheck] 💤 Đã đến giờ ngủ, bot đi ngủ...');
      
      const groupsConfig = fs.readJsonSync(path.resolve(settings.paths.groups));
      if (groupsConfig.send_sleep_message !== false) {
        const msg = getRandomMsg(personality.sleepMessages);
        await broadcastToAllGroups(msg);
      }
    } else if (!isSleepTime && isSleeping) {
      isSleeping = false;
      saveState();
      logger.info('[Scheduler/ActiveCheck] ☀️ Đã đến giờ hoạt động, bot thức dậy!');

      const groupsConfig = fs.readJsonSync(path.resolve(settings.paths.groups));
      if (groupsConfig.send_wake_greeting !== false) {
        const today = getTodayLabel();
        const baseMsg = getRandomMsg(personality.wakeUpMessages);
        const quote = getRandomQuote();
        const fullMsg = `${baseMsg}\n📅 Hôm nay: ${today}\n\n💬 ${quote}`;
        await broadcastToAllGroups(fullMsg);
      }
    }
  }, 30000);
}

module.exports = { startScheduler, getIsSleeping, setApi, setManualSleep, resetManualOverride, broadcastToAllGroups };
