// ============================================
//   HANDLERS/COMMANDHANDLER.JS - LỆNH ADMIN
//   Chỉ hoạt động với UID trong admins.json
// ============================================

const fs = require('fs-extra');
const path = require('path');
const moment = require('moment-timezone');
const settings = require('../config/settings');
const personality = require('../config/personality');
const logger = require('../core/logger');
const { clearHistory, getAIResponse } = require('../core/ai');
const { setManualSleep, resetManualOverride, broadcastToAllGroups } = require('../core/scheduler');
const antiBan = require('../core/antiBan');
const statsTracker = require('../core/statsTracker');
const reminderManager = require('../core/reminderManager');
const gameManager = require('../core/gameManager');
const funCommands = require('../core/funCommands');
const streakTracker = require('../core/streakTracker');
const weatherService = require('../core/weatherService');
const birthdayManager = require('../core/birthdayManager');
const newsService = require('../core/newsService');
const keywordManager = require('../core/keywordManager');
const notesManager = require('../core/notesManager');

const adminsPath = path.resolve(settings.paths.admins);
const groupsPath = path.resolve(settings.paths.groups);
const blacklistPath = path.resolve(settings.paths.blacklist);
const logsDir = path.resolve(settings.paths.logsDir);

const startTime = Date.now();

function loadAdmins() {
  return fs.readJsonSync(adminsPath);
}

function isAdmin(senderUid) {
  try {
    const { admins } = loadAdmins();
    return admins.includes(String(senderUid));
  } catch { return false; }
}

function isOwner(senderUid) {
  try {
    const { owner } = loadAdmins();
    if (Array.isArray(owner)) {
      return owner.map(String).includes(String(senderUid));
    }
    return String(senderUid) === String(owner);
  } catch { return false; }
}

// Xử lý lệnh admin
async function handleAdminCommand(api, event, command, args) {
  const threadId = event.threadID;
  const senderUid = String(event.senderID);

  const send = (msg) => new Promise((resolve, reject) => {
    api.sendMessage(msg, threadId, (err) => err ? reject(err) : resolve());
  });

  switch (command) {

    case '!menu':
    case '!help': {
      const isUserAdmin = isAdmin(senderUid) || isOwner(senderUid);

      let msg =
        `🤖 *BẢNG MENU LỆNH - ${settings.botName}* 🤖\n` +
        `━━━━━━━━━━━━━━━━━━━━\n\n` +
        `👥 *I. LỆNH CHO THÀNH VIÊN (PUBLIC)*\n` +
        `🎮 *Trò chơi & Giải trí:*\n` +
        `▪️ \`!xuc [số mặt]\` : Đổ xúc xắc (mặc định 6)\n` +
        `▪️ \`!coin\` : Lật đồng xu (Sấp/Ngửa)\n` +
        `▪️ \`!ask [câu hỏi]\` : Magic 8-Ball đoán tương lai\n` +
        `▪️ \`!trivia [chủ đề]\` : Đố vui trắc nghiệm AI\n` +
        `▪️ \`!tra [đáp án]\` : Trả lời câu đố (A/B/C/D)\n\n` +
        `🔥 *Tương tác & Streak:*\n` +
        `▪️ \`!streak\` : Xem số ngày tương tác liên tiếp\n` +
        `▪️ \`!lb\` / \`!leaderboard\` : BXH streak của nhóm\n\n` +
        `⛅ *Tiện ích hàng ngày:*\n` +
        `▪️ \`!weather [thành phố]\` : Xem thời tiết realtime\n` +
        `▪️ \`!tintuc\` : Tin nóng mới nhất VnExpress\n` +
        `▪️ \`!usd [số tiền]\` : Đổi ngoại tệ sang VND (hoặc \`!eur\`, \`!jpy\`...)\n` +
        `▪️ \`!birthdays\` / \`!sns\` : Xem sinh nhật các thành viên\n` +
        `▪️ \`!id [@tên]\` : Lấy ID Facebook (E2EE/Thường) của bạn hoặc người được tag\n` +
        `▪️ \`!admins\` : Xem danh sách Owner & Admin quản trị bot\n\n` +
        `📝 *Ghi chú nhóm:*\n` +
        `▪️ \`!note [nội dung]\` : Lưu ghi chú nhanh cho nhóm\n` +
        `▪️ \`!notes\` : Xem toàn bộ ghi chú của nhóm\n`;

      if (isUserAdmin) {
        msg +=
          `━━━━━━━━━━━━━━━━━━━━\n\n` +
          `🔐 *II. LỆNH DÀNH CHO ADMIN / OWNER*\n` +
          `⚙️ *Quản lý & Cấu hình bot:*\n` +
          `▪️ \`!status\` : Trạng thái hệ thống (Uptime, Cooldown)\n` +
          `▪️ \`!stats\` : Thống kê ngày (Số tin, API Gemini/Groq, Top user)\n` +
          `▪️ \`!sleep\` / \`!wake\` : Tắt/Bật bot thủ công ngay lập tức\n` +
          `▪️ \`!whitelist\` : Xem danh sách nhóm bot được phép\n` +
          `▪️ \`!addgroup [ID]\` / \`!removegroup [ID]\` : Quản lý nhóm\n` +
          `▪️ \`!nickname [tên]\` : Thiết lập biệt danh bot trong nhóm này\n` +
          `▪️ \`!ban [UID]\` / \`!unban [UID]\` : Chặn/Bỏ chặn thành viên\n` +
          `▪️ \`!clearhistory\` : Xóa lịch sử trò chuyện của AI\n` +
          `▪️ \`!setdelay [ms]\` : Thiết lập độ trễ phản hồi\n` +
          `▪️ \`!reload\` : Tải lại các tệp cấu hình\n` +
          `▪️ \`!logs\` : Xem 10 dòng nhật ký gần nhất\n` +
          `▪️ \`!broadcast [tin]\` : Gửi thông báo đến mọi nhóm\n\n` +
          `⏰ *Nhắc nhở & Quản trị riêng:*\n` +
          `▪️ \`!remind [t/g] [nội dung]\` : Hẹn giờ nhắc nhở (VD: 30p, 2h)\n` +
          `▪️ \`!reminders\` : Xem nhắc nhở của bạn đang chờ gửi\n` +
          `▪️ \`!doanso [stop]\` : Bắt đầu/Dừng game đoán số 1-100\n` +
          `▪️ \`!vote [Câu hỏi]? A/B/C\` : Tạo khảo sát (tự đóng sau 60s)\n` +
          `▪️ \`!roast [tên]\` : AI roast cực gắt thành viên chỉ định\n` +
          `▪️ \`!tomtat\` : AI tóm tắt nhanh 25 tin nhắn gần nhất\n` +
          (isOwner(senderUid) ? `▪️ \`!addadmin [UID]\` : Cấp quyền Admin mới (Owner)\n` : '');
      }

      msg +=
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `🐔 *ChickenBot* — Hỗ trợ sếp DoTuyen vận hành nhóm chat`;
      await send(msg);
      break;
    }

    case '!status': {
      const uptimeMs = Date.now() - startTime;
      const uptimeMin = Math.floor(uptimeMs / 60000);
      const uptimeHour = Math.floor(uptimeMin / 60);
      const stats = antiBan.getStats();
      const now = moment().tz(settings.timezone).format('HH:mm:ss DD/MM/YYYY');
      const msg =
        `📊 *Trạng thái Bot*\n\n` +
        `🕐 Thời gian: ${now} (GMT+7)\n` +
        `⏱️ Uptime: ${uptimeHour}h ${uptimeMin % 60}m\n` +
        `💬 Reply/giờ: ${stats.replyCount}/${stats.maxPerHour}\n` +
        `❄️ Cooldown: ${stats.isCooldown ? 'Đang cooldown' : 'Bình thường'}\n` +
        `📨 Msg gần đây (1p): ${stats.recentMsgCount}\n` +
        `💤 Trạng thái: ${require('../core/scheduler').getIsSleeping() ? 'Đang ngủ 😴' : 'Đang hoạt động ✅'}`;
      await send(msg);
      break;
    }

    case '!stats': {
      await send(statsTracker.formatStats());
      break;
    }

    case '!sleep': {
      setManualSleep(true);
      await send(`😴 Bot đã được tắt thủ công.\nDùng !wake để bật lại.`);
      logger.info(`[Admin] ${senderUid} tắt bot thủ công.`);
      break;
    }

    case '!wake': {
      setManualSleep(false);
      await send(`✅ Bot đã được bật lại!`);
      logger.info(`[Admin] ${senderUid} bật bot thủ công.`);
      break;
    }

    case '!addgroup': {
      const groupId = args[0];
      if (!groupId) { await send('❌ Dùng: !addgroup [ID nhóm]'); break; }
      const cfg = fs.readJsonSync(groupsPath);
      if (!cfg.active_groups.includes(groupId)) {
        cfg.active_groups.push(groupId);
        
        // Thử lấy tên nhóm từ discovered_groups.json để lưu vào config group_names
        let groupName = 'Nhóm được duyệt';
        const discPath = path.resolve(__dirname, '../config/discovered_groups.json');
        if (fs.existsSync(discPath)) {
          try {
            const discGroups = fs.readJsonSync(discPath);
            if (discGroups[groupId]) {
              groupName = discGroups[groupId];
              // Xóa khỏi danh sách nhóm mới phát hiện vì đã được duyệt
              delete discGroups[groupId];
              fs.writeJsonSync(discPath, discGroups, { spaces: 2 });
            }
          } catch (e) {}
        }
        
        if (!cfg.group_names) cfg.group_names = {};
        cfg.group_names[groupId] = groupName;

        fs.writeJsonSync(groupsPath, cfg, { spaces: 2 });
        await send(`✅ Đã thêm nhóm "${groupName}" (${groupId}) vào whitelist.`);
        logger.info(`[Admin] Thêm nhóm ${groupId} (${groupName})`);
      } else {
        await send(`⚠️ Nhóm ${groupId} đã có trong whitelist rồi.`);
      }
      break;
    }

    case '!removegroup': {
      const groupId = args[0];
      if (!groupId) { await send('❌ Dùng: !removegroup [ID nhóm]'); break; }
      const cfg = fs.readJsonSync(groupsPath);
      cfg.active_groups = cfg.active_groups.filter(id => id !== groupId);
      fs.writeJsonSync(groupsPath, cfg, { spaces: 2 });
      await send(`✅ Đã xóa nhóm ${groupId} khỏi whitelist.`);
      logger.info(`[Admin] Xóa nhóm ${groupId}`);
      break;
    }

    case '!nickname':
    case '!bietdanh':
    case '!setname': {
      const newNickname = args.join(' ').trim();
      if (!newNickname) {
        await send('❌ Dùng: !nickname [Biệt danh muốn đặt]');
        break;
      }
      try {
        const cfg = fs.readJsonSync(groupsPath);
        if (!cfg.bot_names) cfg.bot_names = {};
        cfg.bot_names[threadId] = newNickname;
        
        fs.writeJsonSync(groupsPath, cfg, { spaces: 2 });
        await send(`✅ Đã đặt biệt danh của em trong nhóm này thành: "${newNickname}".\nBiệt danh mới đã được lưu và áp dụng ngay lập tức! 🎉`);
        logger.info(`[Admin] Đã đổi biệt danh của bot trong thread ${threadId} thành: "${newNickname}"`);
      } catch (err) {
        await send(`❌ Lỗi lưu cấu hình biệt danh: ${err.message}`);
      }
      break;
    }

    case '!whitelist':
    case '!groups': {
      try {
        const groupsCfg = fs.readJsonSync(groupsPath);
        const active = groupsCfg.active_groups || [];
        const names = groupsCfg.group_names || {};
        
        let msg = `📝 *Cấu hình Whitelist (Chế độ: ${groupsCfg.mode || 'whitelist'})*\n\n`;
        if (active.length === 0) {
          msg += `❌ Chưa có nhóm nào được whitelist.\n`;
        } else {
          active.forEach((id, index) => {
            const name = names[id] || 'Chưa đặt tên';
            msg += `${index + 1}. ID: \`${id}\` - *${name}*\n`;
          });
        }
        
        // Thêm danh sách nhóm lạ phát hiện được từ file discovered_groups.json nếu có
        const discPath = path.resolve(__dirname, '../config/discovered_groups.json');
        if (fs.existsSync(discPath)) {
          const discGroups = fs.readJsonSync(discPath);
          const discIds = Object.keys(discGroups);
          if (discIds.length > 0) {
            msg += `\n🔍 *Nhóm mới phát hiện (Chưa duyệt):*\n`;
            discIds.forEach((id, index) => {
              msg += `▪️ ID: \`${id}\` - *${discGroups[id]}*\n`;
            });
          }
        }
        
        await send(msg);
      } catch (err) {
        await send(`❌ Lỗi đọc whitelist: ${err.message}`);
      }
      break;
    }

    case '!admins':
    case '!listadmins': {
      try {
        const cfg = loadAdmins();
        let owners = [];
        if (Array.isArray(cfg.owner)) {
          owners = cfg.owner;
        } else if (cfg.owner) {
          owners = [cfg.owner];
        }
        const admins = cfg.admins || [];

        let msg = `👑 *DANH SÁCH BAN QUẢN TRỊ BOT* 👑\n`;
        msg += `━━━━━━━━━━━━━━━━━━━━\n\n`;
        msg += `🔑 *Chủ sở hữu tối cao (Owner):*\n`;
        if (owners.length === 0) {
          msg += `▪️ Chưa thiết lập\n`;
        } else {
          owners.forEach(uid => {
            msg += `▪️ UID: \`${uid}\`\n`;
          });
        }

        msg += `\n⚙️ *Danh sách Quản trị viên (Admin):*\n`;
        if (admins.length === 0) {
          msg += `▪️ Chưa có Admin nào được cấp quyền.\n`;
        } else {
          admins.forEach((uid, index) => {
            msg += `▪️ [${index + 1}] UID: \`${uid}\`\n`;
          });
        }
        msg += `\n━━━━━━━━━━━━━━━━━━━━\n`;
        msg += `💡 *Lưu ý*: Chỉ Owner mới có quyền thêm Admin mới bằng lệnh \`!addadmin [UID]\`.`;

        await send(msg);
      } catch (err) {
        await send(`❌ Lỗi đọc danh sách quản trị: ${err.message}`);
      }
      break;
    }

    case '!ban': {
      const uid = args[0];
      if (!uid) { await send('❌ Dùng: !ban [UID]'); break; }
      const bl = fs.readJsonSync(blacklistPath);
      if (!bl.banned_users.includes(uid)) {
        bl.banned_users.push(uid);
        fs.writeJsonSync(blacklistPath, bl, { spaces: 2 });
        await send(`🚫 Đã chặn UID: ${uid}`);
        logger.warn(`[Admin] Ban UID: ${uid}`);
      } else {
        await send(`⚠️ UID ${uid} đã bị chặn rồi.`);
      }
      break;
    }

    case '!unban': {
      const uid = args[0];
      if (!uid) { await send('❌ Dùng: !unban [UID]'); break; }
      const bl = fs.readJsonSync(blacklistPath);
      bl.banned_users = bl.banned_users.filter(u => u !== uid);
      fs.writeJsonSync(blacklistPath, bl, { spaces: 2 });
      await send(`✅ Đã bỏ chặn UID: ${uid}`);
      logger.info(`[Admin] Unban UID: ${uid}`);
      break;
    }

    case '!clearhistory': {
      clearHistory(args[0] || null);
      await send(`🗑️ Đã xóa lịch sử hội thoại AI${args[0] ? ' của thread này' : ' toàn bộ'}.`);
      break;
    }

    case '!setdelay': {
      const ms = parseInt(args[0]);
      if (isNaN(ms) || ms < 500) { await send('❌ Dùng: !setdelay [milliseconds] (tối thiểu 500)'); break; }
      settings.delay.minMs = ms;
      settings.delay.maxMs = ms + 3000;
      await send(`✅ Đã đặt delay: ${ms}ms - ${ms + 3000}ms`);
      logger.info(`[Admin] Đổi delay: ${ms}ms`);
      break;
    }

    case '!reload': {
      // Reload các config file (không reload module đã cache)
      await send(`🔄 Đã reload config từ file. (groups, admins, blacklist)`);
      logger.info('[Admin] Reload config.');
      break;
    }

    case '!logs': {
      try {
        const logFile = path.join(logsDir, 'activity.log');
        const content = fs.readFileSync(logFile, 'utf-8');
        const lines = content.trim().split('\n').slice(-10).join('\n');
        await send(`📋 *10 log gần nhất:*\n\n${lines || 'Chưa có log.'}`);
      } catch (e) {
        await send('❌ Không đọc được file log.');
      }
      break;
    }

    case '!broadcast': {
      const msg = args.join(' ');
      if (!msg) { await send('❌ Dùng: !broadcast [tin nhắn]'); break; }
      await send(`📢 Đang gửi broadcast...`);
      await broadcastToAllGroups(msg);
      await send(`✅ Đã broadcast xong!`);
      break;
    }

    case '!addadmin': {
      if (!isOwner(senderUid)) { await send('❌ Chỉ Owner mới dùng được lệnh này.'); break; }
      const uid = args[0];
      if (!uid) { await send('❌ Dùng: !addadmin [UID]'); break; }
      const admCfg = fs.readJsonSync(adminsPath);
      if (!admCfg.admins.includes(uid)) {
        admCfg.admins.push(uid);
        fs.writeJsonSync(adminsPath, admCfg, { spaces: 2 });
        await send(`✅ Đã thêm admin: ${uid}`);
      } else {
        await send(`⚠️ UID ${uid} đã là admin rồi.`);
      }
      break;
    }

    case '!remind': {
      // !remind 30p Họp nhóm
      if (!args[0]) {
        await send('⏰ Dùng: !remind [thời gian] [nội dung]\nVí dụ: !remind 30p Họp nhóm | !remind 2h Ăn cơm');
        break;
      }
      const durationStr = args[0];
      const content = args.slice(1).join(' ');
      let senderNameR = 'Bạn';
      try {
        const ui = await new Promise((res, rej) => api.getUserInfo(senderUid, (e, d) => e ? rej(e) : res(d)));
        senderNameR = ui[senderUid]?.name || 'Bạn';
      } catch (e) {}
      const result = reminderManager.addReminder(threadId, senderUid, senderNameR, durationStr, content);
      await send(result.message);
      break;
    }

    case '!reminders': {
      const myReminders = reminderManager.getMyReminders(senderUid);
      if (myReminders.length === 0) {
        await send('📭 Bạn không có nhắc nhở nào đang chờ.');
      } else {
        let msg = `⏰ *Nhắc nhở đang chờ (${myReminders.length}):*\n\n`;
        myReminders.forEach((r, i) => {
          const remaining = Math.max(0, Math.ceil((r.dueAt - Date.now()) / 60000));
          msg += `${i + 1}. "${r.content}" — còn ${remaining} phút\n`;
        });
        await send(msg);
      }
      break;
    }

    case '!doansố':
    case '!doanso': {
      let starterName = 'Bạn';
      try {
        const ui = await new Promise((res, rej) => api.getUserInfo(senderUid, (e, d) => e ? rej(e) : res(d)));
        starterName = ui[senderUid]?.name || 'Bạn';
      } catch (e) {}
      if (args[0] === 'stop' || args[0] === 'dừng') {
        await send(gameManager.stopNumberGame(threadId));
      } else {
        const res = gameManager.startNumberGame(threadId, starterName);
        await send(res.message);
      }
      break;
    }

    case '!guess':
    case '!đoán': {
      let guesserName = 'Bạn';
      try {
        const ui = await new Promise((res, rej) => api.getUserInfo(senderUid, (e, d) => e ? rej(e) : res(d)));
        guesserName = ui[senderUid]?.name || 'Bạn';
      } catch (e) {}
      const guessRes = gameManager.guessNumber(threadId, guesserName, args[0]);
      await send(guessRes.message);
      break;
    }

    case '!id':
    case '!getid': {
      // Lấy danh sách owner và bot ID để lọc
      let ownerAndBotUids = [senderUid, threadId];
      let ownerUids = ['100058418235036', '61575069118539'];
      try {
        const adminsCfg = fs.readJsonSync(path.resolve(settings.paths.admins));
        if (adminsCfg.owner) {
          const cfgOwners = Array.isArray(adminsCfg.owner) ? adminsCfg.owner.map(String) : [String(adminsCfg.owner)];
          ownerUids = [...new Set([...ownerUids, ...cfgOwners])];
        }
      } catch (e) {}
      
      ownerAndBotUids = [...new Set([...ownerAndBotUids, ...ownerUids])];

      if (event.tags && event.tags.length > 0) {
        let msg = '🆔 *KẾT QUẢ QUÉT ID THÀNH VIÊN ĐƯỢC TAG:*\n\n';
        
        event.tags.forEach(t => {
          // Lọc bỏ ID người gửi, ID nhóm và ID của Owner/Bot khỏi danh sách ID của người được tag
          const rawIds = t.allUids && t.allUids.length > 0 ? t.allUids : [t.uid];
          const filteredIds = rawIds
            .map(id => String(id))
            .filter(id => id && id !== 'null' && id !== 'undefined' && !ownerAndBotUids.includes(id));
            
          // Nếu sau khi lọc không còn ID nào, ta giữ lại ID chính t.uid
          const finalUserIds = filteredIds.length > 0 ? filteredIds : (t.uid ? [String(t.uid)] : []);

          msg += `👤 *Thành viên*: ${t.text}\n`;
          if (finalUserIds.length === 0) {
            msg += `  ▫️ *ID FB / E2EE*: \`Không xác định được ID\`\n`;
          } else if (finalUserIds.length === 1) {
            msg += `  ▫️ *ID FB / E2EE*: \`${finalUserIds[0]}\`\n`;
          } else {
            // Giả định ID đầu tiên hoặc ID có dạng 1000... là ID FB, ID còn lại là ID E2EE
            const idFb = finalUserIds.find(id => id.startsWith('1000')) || finalUserIds[0];
            const idE2ee = finalUserIds.find(id => id !== idFb) || finalUserIds[1] || idFb;
            msg += `  ▫️ *ID FB*: \`${idFb}\`\n`;
            msg += `  ▫️ *ID E2EE*: \`${idE2ee}\`\n`;
          }
          msg += `  ▫️ *ID Nhóm*: \`${threadId}\`\n\n`;
        });
        await send(msg.trim());
      } else {
        // Khi tự xem ID của bản thân
        const rawIds = event.allSenderUids && event.allSenderUids.length > 0 ? event.allSenderUids : [senderUid];
        const finalIds = [...new Set(rawIds.map(id => String(id)).filter(id => id && id !== 'null' && id !== threadId))];
        
        let idFb = senderUid;
        let idE2ee = senderUid;
        if (finalIds.length > 1) {
          idFb = finalIds.find(id => id.startsWith('1000')) || finalIds[0];
          idE2ee = finalIds.find(id => id !== idFb) || finalIds[1] || idFb;
        }

        await send(
          `🆔 *THÔNG TIN ID CỦA BẠN & NHÓM:*\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `▪️ *ID FB (Cá nhân)*: \`${idFb}\`\n` +
          `▪️ *ID E2EE*: \`${idE2ee}\`\n` +
          `▪️ *ID Nhóm (Thread)*: \`${threadId}\`\n` +
          `━━━━━━━━━━━━━━━━━━━━\n` +
          `💡 *Mẹo*: Để lấy ID của người khác, sếp hãy gõ: \`!id @Tên_Thành_Viên\` (Hoạt động tốt cả trong nhóm E2EE).`
        );
      }
      break;
    }

    case '!vote': {
      let starterName2 = 'Bạn';
      try {
        const ui = await new Promise((res, rej) => api.getUserInfo(senderUid, (e, d) => e ? rej(e) : res(d)));
        starterName2 = ui[senderUid]?.name || 'Bạn';
      } catch (e) {}
      const rawVote = args.join(' ');
      const voteRes = gameManager.startVote(threadId, starterName2, rawVote);
      await send(voteRes.message);
      break;
    }

    case '!chon':
    case '!chọn': {
      let voterName = 'Bạn';
      try {
        const ui = await new Promise((res, rej) => api.getUserInfo(senderUid, (e, d) => e ? rej(e) : res(d)));
        voterName = ui[senderUid]?.name || 'Bạn';
      } catch (e) {}
      const voteChoice = gameManager.castVote(threadId, senderUid, voterName, args[0]);
      await send(voteChoice.message);
      break;
    }

    case '!roast': {
      const target = args.join(' ');
      if (!target) { await send('❌ Dùng: !roast [tên người]'); break; }
      await send(`🔥 Đang chuẩn bị màn roast cho ${target}...`);
      try {
        const roastPrompt = `Hãy roast cực gắt, hài hước, sáng tạo và không thể đỡ được về "${target}" trong nhóm chat này. Roast kiểu bạn bè vui vẻ, dùng ngôn ngữ Gen Z Việt Nam, không quá tục tĩu nhưng phải cực kỳ sắc bén và hài hước. Tối đa 3-4 câu.`;
        const roastReply = await getAIResponse('Admin', roastPrompt, threadId, senderUid, 'Roast Session');
        await send(`🔥 *Roast ${target}* 🔥\n\n${roastReply}`);
      } catch (e) {
        await send('❌ Roast thất bại! AI đang shaking rồi.');
      }
      break;
    }

    case '!tomtat':
    case '!tóm tắt': {
      await send('📝 Đang đọc lịch sử nhóm để tóm tắt...');
      try {
        // Lấy 30 tin nhắn gần nhất từ thread
        const threadHistory = await new Promise((res, rej) =>
          api.getThreadHistory(threadId, 30, null, (e, d) => e ? rej(e) : res(d))
        ).catch(() => null);

        if (!threadHistory || !threadHistory.length) {
          await send('😅 Không đọc được lịch sử nhóm để tóm tắt.');
          break;
        }

        const msgs = threadHistory
          .filter(m => m.body && m.body.trim())
          .slice(-25)
          .map(m => `${m.senderID}: ${m.body}`)
          .join('\n');

        const summaryPrompt = `Đây là 25 tin nhắn gần nhất trong nhóm chat:\n\n${msgs}\n\nHãy tóm tắt ngắn gọn, hài hước và súc tích những gì đã xảy ra trong cuộc trò chuyện này bằng tiếng Việt. Tối đa 5 câu.`;
        const summary = await getAIResponse('Admin', summaryPrompt, threadId, senderUid, 'Summary');
        await send(`📋 *Tóm tắt nhóm gần đây:*\n\n${summary}`);
      } catch (e) {
        await send('❌ Không thể tóm tắt lúc này: ' + e.message);
      }
      break;
    }

    // ─── GAME VUI ─────────────────────────────────────────────────────
    case '!xuc':
    case '!dice': {
      await send(funCommands.rollDice(args[0]));
      break;
    }
    case '!coin': {
      let userName = 'Bạn';
      try { const u = await new Promise((r,j)=>api.getUserInfo(senderUid,(e,d)=>e?j(e):r(d))); userName=u[senderUid]?.name||'Bạn'; } catch(e){}
      await send(funCommands.flipCoin(userName));
      break;
    }
    case '!ask': {
      await send(funCommands.magic8Ball(args.join(' ')));
      break;
    }
    case '!trivia': {
      await send('🤔 Đang tạo câu hỏi...');
      await send(await funCommands.startTrivia(threadId, args.join(' ')));
      break;
    }
    case '!tra': {
      let answerName = 'Bạn';
      try { const u = await new Promise((r,j)=>api.getUserInfo(senderUid,(e,d)=>e?j(e):r(d))); answerName=u[senderUid]?.name||'Bạn'; } catch(e){}
      await send(funCommands.answerTrivia(threadId, answerName, args[0]));
      break;
    }
    case '!skiptrivia': {
      await send(funCommands.skipTrivia(threadId));
      break;
    }

    // ─── STREAK & LEADERBOARD ─────────────────────────────────────────
    case '!streak': {
      const s = streakTracker.getUserStreak(senderUid);
      if (!s) { await send('📊 Bạn chưa có dữ liệu streak nào.'); break; }
      const fire = s.streak >= 7 ? '🔥' : s.streak >= 3 ? '⚡' : '💧';
      await send(`📊 *Streak của ${s.name}*

🔥 Streak hiện tại: ${s.streak} ngày ${fire}
🏆 Cao nhất: ${s.maxStreak} ngày
📅 Tổng ngày hoạt động: ${s.totalDays} ngày`);
      break;
    }
    case '!leaderboard':
    case '!lb': {
      await send(streakTracker.formatLeaderboard());
      break;
    }

    // ─── THỜI TIẾT ────────────────────────────────────────────────────
    case '!weather':
    case '!thoitiet': {
      const city = args.join(' ');
      await send('🌤️ Đang lấy thời tiết...');
      await send(await weatherService.getWeather(city));
      break;
    }

    // ─── SINH NHẬT ────────────────────────────────────────────────────
    case '!birthday':
    case '!sn': {
      // !birthday 10/7 Tên người
      const dateStr = args[0]; // "10/7"
      const name = args.slice(1).join(' ');
      if (!dateStr || !name) { await send('❌ Dùng: !birthday [ngày/tháng] [tên]\nVí dụ: !birthday 10/7 Lộc'); break; }
      const parts = dateStr.split('/');
      let addedBy = 'Admin';
      try { const u = await new Promise((r,j)=>api.getUserInfo(senderUid,(e,d)=>e?j(e):r(d))); addedBy=u[senderUid]?.name||'Admin'; } catch(e){}
      await send(birthdayManager.addBirthday(threadId, parts[0], parts[1], name, addedBy));
      break;
    }
    case '!delsn':
    case '!delbirthday': {
      const name = args.join(' ');
      if (!name) { await send('❌ Dùng: !delsn [tên người]'); break; }
      await send(birthdayManager.removeBirthday(threadId, name));
      break;
    }
    case '!birthdays':
    case '!sns': {
      await send(birthdayManager.listBirthdays(threadId));
      break;
    }

    // ─── TIN TỨC & TỶ GIÁ ────────────────────────────────────────────
    case '!tintuc':
    case '!news': {
      await send('📰 Đang lấy tin tức...');
      await send(await newsService.getNews(5));
      break;
    }
    case '!usd':
    case '!eur':
    case '!jpy':
    case '!krw':
    case '!cny':
    case '!gbp': {
      const { amount, fromCurrency, toCurrency } = newsService.parseCurrencyCommand(command, args);
      await send('💱 Đang lấy tỷ giá...');
      await send(await newsService.convertCurrency(amount, fromCurrency, toCurrency));
      break;
    }

    // ─── KEYWORD AUTO-REPLY ───────────────────────────────────────────
    case '!setkw': {
      const raw = args.join(' ');
      await send(keywordManager.setKeyword(threadId, raw));
      break;
    }
    case '!dkw':
    case '!delkw': {
      const kw = args.join(' ');
      if (!kw) { await send('❌ Dùng: !dkw [keyword]'); break; }
      await send(keywordManager.deleteKeyword(threadId, kw));
      break;
    }
    case '!listkw':
    case '!keywords': {
      await send(keywordManager.listKeywords(threadId));
      break;
    }

    // ─── GHI CHÚ ─────────────────────────────────────────────────────
    case '!note': {
      const content = args.join(' ');
      let noteName = 'Admin';
      try { const u = await new Promise((r,j)=>api.getUserInfo(senderUid,(e,d)=>e?j(e):r(d))); noteName=u[senderUid]?.name||'Admin'; } catch(e){}
      await send(notesManager.addNote(threadId, content, noteName));
      break;
    }
    case '!notes': {
      await send(notesManager.listNotes(threadId));
      break;
    }
    case '!delnote': {
      if (!args[0]) { await send('❌ Dùng: !delnote [số thứ tự]'); break; }
      await send(notesManager.deleteNote(threadId, args[0]));
      break;
    }
    case '!clearnotes': {
      await send(notesManager.clearNotes(threadId));
      break;
    }

    default:
      // Lệnh không hợp lệ → bỏ qua
      break;
  }
}

module.exports = { isAdmin, isOwner, handleAdminCommand };
