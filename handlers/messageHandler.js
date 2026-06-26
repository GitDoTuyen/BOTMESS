// ============================================
//   HANDLERS/MESSAGEHANDLER.JS
//   Phân loại & xử lý tin nhắn đến
// ============================================

const fs = require('fs-extra');
const path = require('path');
const settings = require('../config/settings');
const personality = require('../config/personality');
const logger = require('../core/logger');
const { getAIResponse } = require('../core/ai');
const antiBan = require('../core/antiBan');
const { getIsSleeping } = require('../core/scheduler');
const { isAdmin, handleAdminCommand } = require('./commandHandler');
const { formatReply, splitMessage } = require('./replyFormatter');
const statsTracker = require('../core/statsTracker');
const gameManager = require('../core/gameManager');
const streakTracker = require('../core/streakTracker');
const keywordManager = require('../core/keywordManager');
const funCommands = require('../core/funCommands');

const groupsPath = path.resolve(settings.paths.groups);
const blacklistPath = path.resolve(settings.paths.blacklist);
const adminsPath = path.resolve(settings.paths.admins);

const notifiedNonWhitelistPath = path.resolve('./config/discovered_groups.json');

// Load danh sách nhóm đã thông báo từ file (persist qua restart)
function loadNotifiedThreads() {
  try {
    const data = fs.readJsonSync(notifiedNonWhitelistPath);
    return new Set(Object.keys(data));
  } catch {
    return new Set();
  }
}

function saveNotifiedThread(threadId, threadName) {
  try {
    let data = {};
    try { data = fs.readJsonSync(notifiedNonWhitelistPath); } catch {}
    data[threadId] = threadName || 'Nhóm Chat';
    fs.writeJsonSync(notifiedNonWhitelistPath, data, { spaces: 2 });
  } catch (e) {
    logger.warn('[MsgHandler] Không lưu được discovered_groups: ' + e.message);
  }
}

const notifiedNonWhitelistThreads = loadNotifiedThreads();

function getOwners() {
  try {
    const cfg = fs.readJsonSync(adminsPath);
    if (Array.isArray(cfg.owner)) {
      return cfg.owner.map(String);
    }
    return [String(cfg.owner)];
  } catch {
    return [];
  }
}

// Kiểm tra thread có trong whitelist không
function isAllowedThread(threadId) {
  try {
    const cfg = fs.readJsonSync(groupsPath);
    const activeGroups = cfg.active_groups || [];

    // Nếu whitelist trống → cho phép tất cả
    if (activeGroups.length === 0 || activeGroups.every(id => id.includes('PASTE'))) {
      return true;
    }

    if (cfg.mode === 'whitelist') {
      return activeGroups.includes(String(threadId));
    } else if (cfg.mode === 'blacklist') {
      return !activeGroups.includes(String(threadId));
    }
    return true;
  } catch (e) {
    logger.error('[MsgHandler] Lỗi đọc groups.json: ' + e.message);
    return true;
  }
}

// Kiểm tra user có bị ban không
function isBanned(uid) {
  try {
    const bl = fs.readJsonSync(blacklistPath);
    return (bl.banned_users || []).includes(String(uid));
  } catch { return false; }
}

// Gửi typing indicator
async function sendTyping(api, threadId) {
  if (!settings.behavior.sendTypingIndicator) return;
  try {
    await new Promise(resolve => {
      api.sendTypingIndicator(threadId, () => resolve());
    });
    await new Promise(r => setTimeout(r, settings.delay.typingMs));
  } catch (e) {
    // Bỏ qua lỗi typing
  }
}

// Gửi tin nhắn (hỗ trợ tách nhiều phần nếu dài)
async function sendReply(api, text, threadId) {
  const parts = splitMessage(formatReply(text));
  for (const part of parts) {
    await new Promise((resolve, reject) => {
      api.sendMessage(part, threadId, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
    if (parts.length > 1) await new Promise(r => setTimeout(r, 800));
  }
}

// === MAIN HANDLER ===
async function handleMessage(api, event) {
  try {
    const { threadID, senderID, body, isGroup } = event;

    // Bỏ qua nếu không có nội dung
    if (!body || body.trim() === '') return;

    // Bỏ qua tin nhắn của chính bot
    const botUid = await new Promise(r => api.getCurrentUserID(r));
    if (String(senderID) === String(botUid)) return;

    // Bỏ qua bot khác (tên có chứa "bot" hoặc uid bắt đầu bằng 0)
    if (settings.behavior.ignoreOtherBots && event.senderID === '0') return;

    const text = body.trim();
    const uid = String(senderID);

    // --- Kiểm tra anti-ban incoming ---
    antiBan.recordIncoming();

    // --- Kiểm tra group whitelist ---
    if (!isAllowedThread(threadID)) {
      logger.info(`[MsgHandler] Thread ${threadID} không trong whitelist. Bỏ qua.`);

      // Tự động báo về cho Owner nếu chưa từng báo trong phiên này
      if (!notifiedNonWhitelistThreads.has(threadID)) {
        notifiedNonWhitelistThreads.add(threadID);
        saveNotifiedThread(threadID, isGroup ? 'Nhóm Chat' : 'Cá nhân');
        try {
          const owners = getOwners();
          if (owners.length > 0) {
            // Lấy tên người gửi
            let senderName = 'Bạn';
            try {
              const userInfo = await new Promise((res, rej) =>
                api.getUserInfo(senderID, (err, data) => err ? rej(err) : res(data))
              );
              senderName = userInfo[senderID]?.name || 'Ẩn danh';
            } catch (e) { /* dùng mặc định */ }

            // Lấy tên nhóm/thread (nếu có)
            let threadName = isGroup ? 'Nhóm Chat' : 'Cá nhân';
            try {
              const threadInfo = await new Promise((res, rej) =>
                api.getThreadInfo(threadID, (err, data) => err ? rej(err) : res(data))
              );
              threadName = threadInfo.name || threadName;
            } catch (e) { /* dùng mặc định */ }

            const notifyMsg = 
              `🔔 *Nhóm/Chat mới đang tương tác với Bot*\n\n` +
              `▪️ *ID*: \`${threadID}\`\n` +
              `▪️ *Tên*: ${threadName}\n` +
              `▪️ *Người gửi*: ${senderName}\n` +
              `▪️ *Nội dung*: "${text.slice(0, 100)}"\n\n` +
              `💡 *Để duyệt nhóm này hoạt động*, anh hãy nhắn tin riêng với bot lệnh:\n` +
              `👉 \`!addgroup ${threadID}\``;

            for (const ownerId of owners) {
              api.sendMessage(notifyMsg, ownerId, (err) => {
                if (err) logger.error(`[MsgHandler] Không thể gửi tin báo nhóm mới đến Owner ${ownerId}: ${err.message}`);
                else logger.info(`[MsgHandler] Đã nhắn tin báo nhóm mới ${threadID} cho Owner ${ownerId}`);
              });
            }
          }
        } catch (e) {
          logger.error(`[MsgHandler] Lỗi tự động báo nhóm mới: ` + e.message);
        }
      }
      return;
    }

    // --- Kiểm tra banned user ---
    if (isBanned(uid)) {
      logger.warn(`[MsgHandler] User ${uid} bị ban. Bỏ qua.`);
      return;
    }

    // --- Lệnh Admin (ưu tiên kiểm tra trước) ---
    if (text.startsWith('!') && isAdmin(uid)) {
      const parts = text.split(' ');
      const command = parts[0].toLowerCase();
      const args = parts.slice(1);
      logger.info(`[Admin] ${uid} dùng lệnh: ${command}`);
      await handleAdminCommand(api, event, command, args);
      return;
    }

    // --- Lệnh !help và !info cho user thường ---
    if (text.toLowerCase() === '!help') {
      await sendTyping(api, threadID);
      await antiBan.waitBeforeReply();
      await sendReply(api, personality.helpMessage, threadID);
      antiBan.incrementReplyCount();
      return;
    }

    if (text.toLowerCase() === '!info') {
      await sendTyping(api, threadID);
      await antiBan.waitBeforeReply();
      await sendReply(api, personality.infoMessage, threadID);
      antiBan.incrementReplyCount();
      return;
    }

    // --- Tự động nhận diện đoán số và bầu chọn khi đang có game ---
    const lowerText = text.trim().toLowerCase();
    const isNumeric = /^\d+$/.test(lowerText);

    if (gameManager.numberGames.has(threadID) && isNumeric) {
      // Đang có game đoán số và user chỉ chat số -> Tự động tính là !guess
      await handleAdminCommand(api, event, '!guess', [lowerText]);
      return;
    }

    if (gameManager.votePolls.has(threadID) && isNumeric && !gameManager.numberGames.has(threadID)) {
      // Đang có game vote, không có game đoán số, và user chat số lựa chọn -> Tự động tính là !chon
      await handleAdminCommand(api, event, '!chon', [lowerText]);
      return;
    }

    if (lowerText.startsWith('!guess ') || lowerText.startsWith('!đoán ')) {
      if (gameManager.numberGames.has(threadID)) {
        const parts = text.split(' ');
        await handleAdminCommand(api, event, '!guess', parts.slice(1));
        return;
      }
    }
    if (lowerText.startsWith('!chon ') || lowerText.startsWith('!chọn ')) {
      if (gameManager.votePolls.has(threadID)) {
        const parts = text.split(' ');
        await handleAdminCommand(api, event, '!chon', parts.slice(1));
        return;
      }
    }

    const PUBLIC_COMMANDS = ['!menu', '!help', '!ask', '!xuc', '!dice', '!coin', '!tra', '!trivia', '!skiptrivia',
      '!weather', '!thoitiet', '!tintuc', '!news', '!usd', '!eur', '!jpy', '!krw', '!cny', '!gbp',
      '!streak', '!lb', '!leaderboard', '!note', '!notes', '!birthdays', '!sns', '!id', '!getid', '!admins', '!listadmins'];
    const cmdParts = text.split(' ');
    const cmdName = cmdParts[0].toLowerCase();
    if (PUBLIC_COMMANDS.includes(cmdName)) {
      await handleAdminCommand(api, event, cmdName, cmdParts.slice(1));
      return;
    }

    // --- Bỏ qua các lệnh ! không hợp lệ từ user thường (không phản hồi) ---
    if (text.startsWith('!')) return;

    // --- Kiểm tra giờ ngủ ---
    if (getIsSleeping()) {
      logger.info(`[MsgHandler] Bot đang ngủ. Bỏ qua tin nhắn từ ${uid}.`);
      return;
    }

    // --- Kiểm tra rate limit ---
    if (!antiBan.canReply()) {
      const cooldownMsg = personality.cooldownMessages[
        Math.floor(Math.random() * personality.cooldownMessages.length)
      ];
      try {
        await sendReply(api, cooldownMsg, threadID);
      } catch (e) { /* bỏ qua */ }
      return;
    }

    // --- Lấy tên người gửi ---
    let senderName = 'Bạn';
    try {
      const userInfo = await new Promise((res, rej) =>
        api.getUserInfo(senderID, (err, data) => err ? rej(err) : res(data))
      );
      senderName = userInfo[senderID]?.name || 'Bạn';
    } catch (e) { /* dùng mặc định */ }

    // --- Track stats & streak ---
    statsTracker.recordMessage(threadID, uid, senderName);
    streakTracker.recordActivity(uid, senderName);

    // --- Lấy tên nhóm/thread ---
    let threadName = isGroup ? 'Nhóm Chat' : 'Cá nhân';
    try {
      const groupsCfg = fs.readJsonSync(path.resolve(settings.paths.groups));
      if (groupsCfg.group_names && groupsCfg.group_names[threadID]) {
        threadName = groupsCfg.group_names[threadID];
      } else if (isGroup) {
        const threadInfo = await new Promise((res, rej) =>
          api.getThreadInfo(threadID, (err, data) => err ? rej(err) : res(data))
        );
        threadName = threadInfo.name || threadName;
      }
    } catch (e) { /* dùng mặc định */ }

    // --- Xác định tên bot cho thread hiện tại ---
    let botName = settings.botName || 'Autobot247';
    let hasCustomBotName = false;
    try {
      const groupsCfg = fs.readJsonSync(groupsPath);
      if (groupsCfg.bot_names && groupsCfg.bot_names[threadID]) {
        botName = groupsCfg.bot_names[threadID];
        hasCustomBotName = true;
      }
    } catch (e) {}

    // Nếu là nhóm chat và có cấu hình tên bot riêng, ta chỉ phản hồi khi được gọi/tag/reply
    if (isGroup && hasCustomBotName) {
      const lowerText = text.toLowerCase();
      const lowerBotName = botName.toLowerCase();
      
      let isMentioned = false;
      if (event.mentions) {
        isMentioned = Object.keys(event.mentions).includes(String(botUid));
      }
      
      let isReplyToBot = false;
      if (event.messageReply && String(event.messageReply.senderID) === String(botUid)) {
        isReplyToBot = true;
      }
      
      let isCalledByName = lowerText.includes(lowerBotName);
      if (!isCalledByName) {
        const firstWordOfName = lowerBotName.split(' ')[0];
        if (firstWordOfName.length > 2) {
          isCalledByName = lowerText.includes(firstWordOfName);
        }
      }
      
      if (!isMentioned && !isReplyToBot && !isCalledByName) {
        // Không gọi bot -> bỏ qua
        return;
      }
    }

    // --- Gửi typing indicator ---
    await sendTyping(api, threadID);

    // --- Check keyword auto-reply trước (nếu khớp → reply luôn, bỏ qua AI) ---
    const kwReply = keywordManager.matchKeyword(threadID, text);
    if (kwReply) {
      await antiBan.waitBeforeReply();
      await sendReply(api, kwReply, threadID);
      antiBan.incrementReplyCount();
      logger.info(`[MsgHandler] 🔑 Keyword match → reply không qua AI`);
      return;
    }

    // --- Chờ delay humanlike ---
    await antiBan.waitBeforeReply();

    // --- Mood detection: thêm context nếu user đang buồn ---
    const MOOD_KEYWORDS = ['buồn', 'khóc', 'chán', 'mệt mỏi', 'thất vọng', 'cô đơn', 'tuyệt vọng', 'không vui', 'stress', 'áp lực'];
    const hasSadMood = MOOD_KEYWORDS.some(kw => text.toLowerCase().includes(kw));
    const moodContext = hasSadMood ? ' [Người dùng có vẻ đang buồn hoặc stress, hãy an ủi nhẹ nhàng và vui vẻ một chút]' : '';

    // --- Gọi AI ---
    logger.info(`[MsgHandler] 📨 ${senderName} (${uid}) [Thread: ${threadName}]: "${text.slice(0, 50)}..."`);
    const aiReply = await getAIResponse(senderName, text + moodContext, threadID, uid, threadName);

    // --- Gửi reply ---
    await sendReply(api, aiReply, threadID);
    antiBan.incrementReplyCount();
    logger.info(`[MsgHandler] ✅ Đã reply thread ${threadID}`);

  } catch (error) {
    logger.error('[MsgHandler] Lỗi xử lý tin nhắn: ' + error.message);
  }
}

module.exports = { handleMessage };
