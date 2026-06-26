// ============================================
//   CORE/MESSENGER-BROWSER.JS
//   Bot Messenger dùng Edge/Chrome thật
//   DOM-based message detection + reply
// ============================================

const puppeteer = require('puppeteer-core');
const fs = require('fs-extra');
const path = require('path');
const logger = require('./logger');
const settings = require('../config/settings');
const { getAIResponse } = require('./ai');
const { startScheduler, setApi, getIsSleeping } = require('./scheduler');
const reminderManager = require('./reminderManager');
const gameManager = require('./gameManager');
const birthdayManager = require('./birthdayManager');
const statsTracker = require('./statsTracker');
const streakTracker = require('./streakTracker');

const BROWSER_PATHS = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  process.env.LOCALAPPDATA + '\\Google\\Chrome\\Application\\chrome.exe',
];

function findBrowser() {
  for (const p of BROWSER_PATHS) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

let browser = null;
let page = null;
let isSleeping = false;
const processedMessages = new Set(); // Tránh xử lý trùng
const sentCount = { count: 0, resetAt: Date.now() + 3600000 };
const cooldowns = new Map();

// Đọc admin + groups config
function loadAdmins() {
  try { return fs.readJsonSync('./config/admins.json'); } catch { return { admins: [], owner: '' }; }
}
const discoveredGroupsPath = path.resolve(__dirname, '../config/discovered_groups.json');

// Load danh sách đã thông báo từ file để không gửi lại sau restart
function loadNotifiedThreadsFromFile() {
  try {
    const data = fs.readJsonSync(discoveredGroupsPath);
    return new Set(Object.keys(data));
  } catch {
    return new Set();
  }
}
const notifiedNonWhitelistThreads = loadNotifiedThreadsFromFile();

function saveDiscoveredGroup(threadId, threadName) {
  try {
    let data = {};
    if (fs.existsSync(discoveredGroupsPath)) {
      data = fs.readJsonSync(discoveredGroupsPath);
    }
    // Chỉ lưu nếu chưa tồn tại hoặc tên cập nhật từ 'Nhóm Chat' sang tên thật
    if (!data[String(threadId)] || data[String(threadId)] === 'Nhóm Chat') {
      data[String(threadId)] = threadName || 'Nhóm Chat';
      fs.writeJsonSync(discoveredGroupsPath, data, { spaces: 2 });
      logger.info(`[Browser] Đã lưu nhóm phát hiện mới: ${threadId} -> ${threadName}`);
    }
  } catch (e) {
    logger.error('[Browser] Lỗi khi lưu discovered_groups.json: ' + e.message);
  }
}


function isAllowedThread(threadId) {
  try {
    const cfg = fs.readJsonSync('./config/groups.json');
    const activeGroups = (cfg.active_groups || []).filter(id => id && !id.includes('PASTE') && id.trim() !== '');

    if (cfg.mode === 'whitelist') {
      return activeGroups.includes(String(threadId));
    } else if (cfg.mode === 'blacklist') {
      return !activeGroups.includes(String(threadId));
    }
    return true;
  } catch (e) {
    logger.error('[Browser] Lỗi đọc groups.json: ' + e.message);
    return true;
  }
}

async function scrapeThreadName() {
  if (!page) return 'Nhóm Chat';
  try {
    const rawName = await page.evaluate(() => {
      let t = document.title || '';
      if (t.endsWith(' | Messenger')) t = t.replace(' | Messenger', '');
      if (t.includes('(') && t.includes(')')) t = t.replace(/^\(\d+\)\s+/, '');
      const heading = document.querySelector('span[role="heading"]');
      if (heading && heading.innerText) return heading.innerText.trim();
      return t.trim() || 'Nhóm Chat';
    });

    const clean = (rawName || '').trim();
    const lower = clean.toLowerCase();
    if (
      lower === 'nhóm chat' ||
      lower === 'messenger' ||
      lower === 'facebook' ||
      lower === 'messenger | facebook' ||
      lower === 'facebook | messenger' ||
      lower === 'unknown' ||
      lower === 'null' ||
      lower === 'đang tải...' ||
      lower === 'loading...'
    ) {
      return 'Nhóm Chat';
    }
    return clean;
  } catch (err) {
    return 'Nhóm Chat';
  }
}

// Cache thành viên nhóm - tránh quét lại mỗi tin nhắn (hết hạn sau 10 phút)
const groupMembersCache = new Map();

async function scrapeGroupMembers(threadId) {
  if (!page) return null;
  const cached = groupMembersCache.get(threadId);
  if (cached && Date.now() - cached.updatedAt < 10 * 60 * 1000) return cached;
  try {
    // Click nút mở panel thông tin nhóm
    const opened = await page.evaluate(() => {
      const tries = [
        'div[aria-label="Thông tin về cuộc trò chuyện"]',
        'div[aria-label="Conversation information"]',
        'div[aria-label="Chat info"]',
      ];
      for (const sel of tries) {
        const el = document.querySelector(sel);
        if (el) { el.click(); return true; }
      }
      const all = Array.from(document.querySelectorAll('div[role="button"]'));
      const found = all.find(b => {
        const al = (b.getAttribute('aria-label') || '').toLowerCase();
        return al.includes('thông tin') || al.includes('information');
      });
      if (found) { found.click(); return true; }
      return false;
    });
    if (!opened) return null;
    await sleep(2000);

    // Đọc danh sách thành viên
    const names = await page.evaluate(() => {
      const result = [];
      const btns = document.querySelectorAll(
        '[aria-label^="Nhắn tin cho "], [aria-label^="Message "]'
      );
      btns.forEach(b => {
        const al = b.getAttribute('aria-label') || '';
        const n = al.replace(/^Nhắn tin cho /i, '').replace(/^Message /i, '').trim();
        if (n && !result.includes(n)) result.push(n);
      });
      return result;
    });

    await page.keyboard.press('Escape');
    await sleep(400);

    if (names.length > 0) {
      const res = { names, updatedAt: Date.now() };
      groupMembersCache.set(threadId, res);
      logger.info(`[Browser] ✅ Thành viên nhóm ${threadId} (${names.length}): ${names.join(', ')}`);
      return res;
    }
    return null;
  } catch (err) {
    logger.error('[Browser] scrapeGroupMembers lỗi: ' + err.message);
    try { await page.keyboard.press('Escape'); } catch (_) {}
    return null;
  }
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function randomDelay() {
  const min = settings.delay?.minMs || 2000;
  const max = settings.delay?.maxMs || 5000;
  return sleep(Math.floor(Math.random() * (max - min) + min));
}

function checkRateLimit() {
  if (Date.now() > sentCount.resetAt) {
    sentCount.count = 0;
    sentCount.resetAt = Date.now() + 3600000;
  }
  return sentCount.count < (settings.rateLimit?.maxRepliesPerHour || 50);
}

// === Gửi tin nhắn vào thread hiện tại đang mở ===
async function sendReply(text) {
  if (!page || !text) return false;
  try {
    // Tự động vượt qua các thông báo chặn / dialog "Tiếp tục" của Messenger
    try {
      const clicked = await page.evaluate(() => {
        const buttons = Array.from(document.querySelectorAll('div[role="button"], button'));
        const targetBtn = buttons.find(el => {
          const txt = (el.textContent || '').trim();
          return /^(tiếp tục|continue|bắt đầu|get started|đồng ý|accept)$/i.test(txt);
        });
        if (targetBtn) {
          targetBtn.click();
          return true;
        }
        return false;
      });
      if (clicked) {
        logger.info('[Browser] Đã click nút thông báo/hội thoại mới (Tiếp tục/Continue)...');
        await sleep(1500);
      }
    } catch (e) { /* bỏ qua */ }

    // Tìm input box
    const selectors = [
      'div[contenteditable="true"][aria-label]',
      'div[contenteditable="true"][role="textbox"]',
      'div[contenteditable="true"]',
    ];
    let input = null;
    for (const sel of selectors) {
      input = await page.$(sel);
      if (input) break;
    }
    if (!input) { logger.warn('[Browser] Không tìm thấy input box'); return false; }

    await input.click();
    await sleep(300);

    // Sử dụng document.execCommand('insertText') để dán chữ trực tiếp.
    // Cách này giúp tránh xung đột với bộ gõ Tiếng Việt (Telex, Unikey, EVKey) trên máy người dùng.
    // Xóa văn bản cũ nếu có
    await page.evaluate((el) => {
      el.focus();
      document.execCommand('selectAll', false, null);
      document.execCommand('delete', false, null);
    }, input);

    // Chèn từng dòng bằng insertText và xuống dòng bằng Shift+Enter
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (lines[i]) {
        await page.evaluate((el, val) => {
          document.execCommand('insertText', false, val);
        }, input, lines[i]);
      }
      if (i < lines.length - 1) {
        await page.keyboard.down('Shift');
        await page.keyboard.press('Enter');
        await page.keyboard.up('Shift');
        await sleep(50);
      }
    }

    await sleep(500);
    await page.keyboard.press('Enter');
    sentCount.count++;
    return true;
  } catch (e) {
    logger.error('[Browser] Lỗi gửi reply: ' + e.message);
    return false;
  }
}

// === Mở một conversation và gửi message ===
let _navLock = false; // Khóa để tránh 2 navigation song song

async function sendMessageToThread(threadId, text) {
  if (!page || !text) return;

  // Chờ nếu đang có navigation khác đang chạy
  let waited = 0;
  while (_navLock && waited < 10000) {
    await sleep(300);
    waited += 300;
  }

  _navLock = true;
  try {
    const url = `https://www.facebook.com/messages/t/${threadId}`;
    const currentUrl = page.url();
    if (!currentUrl.includes(String(threadId))) {
      // Thử navigate tối đa 2 lần nếu bị ERR_ABORTED
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
          break;
        } catch (navErr) {
          if (navErr.message.includes('ERR_ABORTED') && attempt < 2) {
            logger.warn(`[Browser] Navigation bị abort, thử lại lần ${attempt + 1}...`);
            await sleep(2000);
          } else {
            throw navErr;
          }
        }
      }
      await sleep(2500);
    }
    await sendReply(text);
    logger.info(`[Browser] ✅ Đã gửi đến thread ${threadId}`);
  } catch (e) {
    logger.error('[Browser] Lỗi sendMessageToThread: ' + e.message);
  } finally {
    _navLock = false;
  }
}

// === Inject MutationObserver vào page để bắt tin nhắn mới ===
async function injectMessageWatcher() {
  await page.exposeFunction('__onNewMsg__', async ({ senderName, senderUid, text, threadUrl, msgId, isGroup, activeLinkLabel, tags, innerHTML, debugElements, threadNameFromDom, allSenderUids, isReplyToBot }) => {
    if (!text || processedMessages.has(msgId)) return;
    processedMessages.add(msgId);
    // Giữ Set không quá lớn
    if (processedMessages.size > 500) {
      const first = processedMessages.values().next().value;
      processedMessages.delete(first);
    }

    const threadIdMatch = (threadUrl || '').match(/\/t\/(\d+)/);
    const threadId = threadIdMatch ? threadIdMatch[1] : 'unknown';
    let ownerUids = ['100058418235036', '61575069118539'];
    try {
      const adminsCfg = fs.readJsonSync(path.resolve(settings.paths.admins));
      if (adminsCfg.owner) {
        ownerUids = Array.isArray(adminsCfg.owner) ? adminsCfg.owner.map(String) : [String(adminsCfg.owner)];
      }
    } catch (e) {}

    let finalSenderUid = senderUid;
    if (!finalSenderUid && !isGroup && threadId && /^\d+$/.test(threadId)) {
      finalSenderUid = threadId;
    }

    // Nếu không quét được UID (ví dụ ở nhóm E2EE), thực hiện map từ tên hoặc sinh UID ảo
    if (!finalSenderUid && senderName) {
      const nameLower = senderName.toLowerCase().trim();
      let foundUid = null;
      
      // 1. Kiểm tra nếu là Owner dựa trên tên hiển thị
      if (['bố đời', 'đỗ tuyên', 'tuyên', 'dotuyen', 'bo doi'].includes(nameLower)) {
        foundUid = ownerUids[0];
      } else {
        // 2. Tra cứu trong file streaks.json để tìm ánh xạ tên -> UID đã lưu trước đó
        try {
          const streaksPath = path.resolve('./data/streaks.json');
          if (fs.existsSync(streaksPath)) {
            const data = fs.readJsonSync(streaksPath);
            for (const [uid, info] of Object.entries(data)) {
              if (info.name && info.name.toLowerCase().trim() === nameLower) {
                foundUid = uid;
                break;
              }
            }
          }
        } catch (err) {}
      }
      
      if (foundUid) {
        finalSenderUid = foundUid;
      } else {
        // 3. Nếu là người mới hoàn toàn trong nhóm E2EE, tạo UID ảo dạng số để bot lưu vết hoạt động
        let hash = 0;
        for (let i = 0; i < senderName.length; i++) {
          const char = senderName.charCodeAt(i);
          hash = ((hash << 5) - hash) + char;
          hash = hash & hash;
        }
        const positiveHash = Math.abs(hash).toString().padStart(12, '0').slice(-12);
        finalSenderUid = '999' + positiveHash;
      }
    }

    // Ghi nhận tin nhắn và streak hoạt động cho stats
    try {
      statsTracker.recordMessage(threadId, finalSenderUid || 'unknown', senderName || 'Thành viên');
      if (finalSenderUid) {
        streakTracker.recordActivity(finalSenderUid, senderName || 'Thành viên');
      }
    } catch (e) {
      logger.error('[Stats] Lỗi ghi nhận stats: ' + e.message);
    }
    const senderLower = (senderName || '').toLowerCase();
    const isOwnerSender = finalSenderUid ? ownerUids.includes(String(finalSenderUid)) : (senderLower === 'đỗ tuyên' || senderLower === 'tuyên' || senderLower === 'dotuyen' || senderLower === 'bố đời' || senderLower === 'bo doi');

    // 1. Bộ xử lý lệnh (Command Handler) cho mọi thành viên
    const isCommand = text.trim().startsWith('!');
    if (isCommand) {
      const parts = text.trim().split(/\s+/);
      const command = parts[0].toLowerCase();
      const args = parts.slice(1);

      // Danh sách lệnh công khai cho tất cả thành viên
      const PUBLIC_COMMANDS = ['!menu', '!help', '!ask', '!xuc', '!dice', '!coin', '!tra', '!trivia', '!skiptrivia',
        '!weather', '!thoitiet', '!tintuc', '!news', '!usd', '!eur', '!jpy', '!krw', '!cny', '!gbp',
        '!streak', '!lb', '!leaderboard', '!note', '!notes', '!birthdays', '!sns', '!id', '!getid', '!admins', '!listadmins'];

      const { isAdmin } = require('../handlers/commandHandler');
      const isCmdAllowed = isOwnerSender || isAdmin(finalSenderUid) || PUBLIC_COMMANDS.includes(command);

      if (isCmdAllowed) {
        logger.info(`[Command/Browser] User ${senderName} (${finalSenderUid}) đã gửi lệnh: ${command}`);
        try {
          const { handleAdminCommand } = require('../handlers/commandHandler');
          
          const mockApi = {
            sendMessage: (msg, targetThreadId, callback) => {
              const replyText = typeof msg === 'string' ? msg : msg.body;
              if (String(targetThreadId) === String(threadId)) {
                sendReply(replyText)
                  .then(() => { if (callback) callback(); })
                  .catch(err => { if (callback) callback(err); });
              } else {
                sendMessageToThread(targetThreadId, replyText)
                  .then(() => { if (callback) callback(); })
                  .catch(err => { if (callback) callback(err); });
              }
            },
            getThreadHistory: async (targetThreadId, limit, timestamp, callback) => {
              try {
                const history = await page.evaluate((limitVal) => {
                  const nodes = document.querySelectorAll(
                    'div[aria-roledescription="tin nhắn"], div[aria-roledescription="message"], div[data-scope="messages_table"]'
                  );
                  const list = [];
                  const startIdx = Math.max(0, nodes.length - limitVal);
                  for (let i = startIdx; i < nodes.length; i++) {
                    const node = nodes[i];
                    const label = node.getAttribute('aria-label') || '';
                    const text = node.innerText || '';
                    const match = label.match(/^(?:Lúc|At)\s+([^,]+),\s+([^:]+):\s+(.+)$/i);
                    let senderName = 'Unknown';
                    let msgText = text;
                    if (match) {
                      senderName = match[2].trim();
                      msgText = match[3].trim();
                    } else {
                      const fallbackMatch = label.match(/^(?:Lúc|At)\s+([^,]+),\s+([^:]+)$/i);
                      if (fallbackMatch) {
                        senderName = fallbackMatch[2].trim();
                      }
                    }
                    list.push({
                      senderID: senderName,
                      body: msgText
                    });
                  }
                  return list;
                }, limit || 30);
                
                if (callback) callback(null, history);
                return history;
              } catch (err) {
                if (callback) callback(err);
                return [];
              }
            }
          };

          const mockEvent = {
            threadID: threadId,
            senderID: finalSenderUid || ownerUids[0],
            allSenderUids: allSenderUids,
            tags: tags // Chuyển tiếp mảng tags để lấy ID E2EE
          };

          await handleAdminCommand(mockApi, mockEvent, command, args);
          return;
        } catch (err) {
          logger.error(`[Command/Browser] Lỗi thực thi lệnh ${command}: ` + err.message);
        }
      } else {
        // Lệnh admin nhưng user thường gõ -> bỏ qua không rep
        logger.warn(`[Command/Browser] User ${senderName} không có quyền gọi lệnh admin ${command}`);
        return;
      }
    }

    // 2. Chức năng tự động gửi ID nhóm cho Owner khi Owner nhắn tin trong nhóm CHƯA có trong whitelist
    if (isGroup && isOwnerSender && !isAllowedThread(threadId) && threadId && threadId !== 'unknown') {
      try {
        const owners = ownerUids;
        if (owners.length > 0) {
          const ownerId = owners[0];

          // Dùng notifiedNonWhitelistThreads (persist qua restart) thay vì cooldowns 20s
          if (!notifiedNonWhitelistThreads.has(threadId)) {
            notifiedNonWhitelistThreads.add(threadId);
            
            // Lấy tên nhóm: Ưu tiên dùng threadNameFromDom (chính xác nhất)
            const resolvedName = (threadNameFromDom && !['nhóm chat','messenger','facebook','messenger | facebook'].includes((threadNameFromDom||'').toLowerCase()))
              ? threadNameFromDom
              : await scrapeThreadName();

            // Lưu vào file discovered_groups.json
            saveDiscoveredGroup(threadId, resolvedName);
            
            const notifyMsg = 
              `🔔 *Phát hiện tin nhắn của sếp trong nhóm mới!*\n\n` +
              `▪️ *Tên nhóm*: ${resolvedName}\n` +
              `▪️ *ID nhóm*: \`${threadId}\`\n\n` +
              `💡 *Để duyệt nhóm này hoạt động*, sếp nhắn riêng cho em lệnh:\n` +
              `👉 \`!addgroup ${threadId}\``;
            
            // Đợi 6s để tránh xung đột navigation với quá trình reply
            setTimeout(() => {
              sendMessageToThread(ownerId, notifyMsg)
                .then(() => logger.info(`[Browser] Đã tự động gửi quét ID nhóm ${threadId} cho Owner`))
                .catch(err => logger.error(`[Browser] Lỗi gửi quét ID nhóm cho Owner: ` + err.message));
            }, 6000);
          }
        }
      } catch (e) {
        logger.error(`[Browser] Lỗi xử lý gửi ID nhóm: ` + e.message);
      }
    }

    // --- KIỂM TRA WHITELIST NHÓM ---
    const isDMWithAdmin = !isGroup && (finalSenderUid && ownerUids.includes(String(finalSenderUid)));
    const isAllowed = isDMWithAdmin || isAllowedThread(threadId);

    if (!isAllowed) {
      logger.info(`[Browser] Thread ${threadId} không trong whitelist. Bỏ qua.`);

      // Tự động báo về cho Owner nếu chưa từng báo trong phiên này
      if (!notifiedNonWhitelistThreads.has(threadId)) {
        notifiedNonWhitelistThreads.add(threadId);
        
        try {
          const owners = ownerUids;
          if (owners.length > 0) {
            // Thử lấy tên nhóm thật từ trình duyệt
            let threadName = 'Cá nhân';
            if (isGroup) {
              threadName = await scrapeThreadName();
            }

            // Lưu vào file discovered_groups.json
            saveDiscoveredGroup(threadId, threadName);

            const notifyMsg = 
              `🔔 *Nhóm/Chat mới đang tương tác với Bot*\n\n` +
              `▪️ *ID*: \`${threadId}\`\n` +
              `▪️ *Tên*: ${threadName}\n` +
              `▪️ *Người gửi*: ${senderName}\n` +
              `▪️ *Nội dung*: "${text.slice(0, 100)}"\n\n` +
              `💡 *Để duyệt nhóm này hoạt động*, anh hãy nhắn tin riêng với bot lệnh:\n` +
              `👉 \`!addgroup ${threadId}\``;

            // Gửi tin nhắn riêng báo về cho owner
            const ownerId = owners[0];
            setTimeout(() => {
              sendMessageToThread(ownerId, notifyMsg)
                .then(() => logger.info(`[Browser] Đã nhắn tin báo nhóm mới ${threadId} cho Owner ${ownerId}`))
                .catch(err => logger.error(`[Browser] Không thể báo nhóm mới cho Owner: ${err.message}`));
            }, 1000);
          }
        } catch (e) {
          logger.error(`[Browser] Lỗi tự động báo nhóm mới: ` + e.message);
        }
      }
      return;
    }

    // 1.5 Kiểm tra xem tin nhắn có gọi bot không (chỉ áp dụng với tin nhắn thường trong nhóm chat)
    if (isGroup && !isCommand) {
      let myUid = null;
      try {
        myUid = await page.evaluate(() => {
          return document.cookie.match(/c_user=(\d+)/)?.[1];
        });
      } catch (e) {}

      const checkIsCalled = (textMsg, tId, tagsList, isReplied, botUid) => {
        const textLower = textMsg.toLowerCase();
        
        // 1. Tag bot hoặc tag tên Hoàng Thịnh
        if (tagsList && tagsList.length > 0) {
          const uidToCompare = botUid || '100058418235036';
          const hasBotTag = tagsList.some(tag => String(tag.uid) === String(uidToCompare));
          if (hasBotTag) return true;
        }
        
        // 2. Reply tin nhắn bot
        if (isReplied) return true;

        // 3. Lấy biệt danh của bot trong nhóm từ groups.json
        let botName = 'ChickenBot';
        try {
          const groupsCfg = fs.readJsonSync(path.resolve(settings.paths.groups));
          if (groupsCfg.bot_names && groupsCfg.bot_names[tId]) {
            botName = groupsCfg.bot_names[tId];
          }
        } catch (e) {}

        const botNameLower = botName.toLowerCase();
        
        // Danh sách các từ khóa mặc định luôn kích hoạt bot
        const defaultTriggers = [
          'chickenbot', 'chikenbot', 'chicken', 'chiken', 'gà con', 'gà', 
          'sói xám', 'sói', 'hoàng thịnh', 'hoang thinh', 'thịnh'
        ];

        const triggers = [...defaultTriggers];
        if (!triggers.includes(botNameLower)) {
          triggers.push(botNameLower);
          const firstWord = botNameLower.split(' ')[0];
          if (firstWord.length > 2 && !triggers.includes(firstWord)) {
            triggers.push(firstWord);
          }
        }

        // 4. Kiểm tra trigger gọi tên bot trực tiếp
        const isCalledByName = triggers.some(trigger => textLower.includes(trigger));
        if (isCalledByName) return true;

        // 5. Kiểm tra các câu gọi tự nhiên (ví dụ: "bot ơi", "[tên bot] ơi")
        const escapedTriggers = triggers.map(t => t.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')).join('|');
        const naturalRegex1 = new RegExp(`(${escapedTriggers}).*(ơi|à|này|ê|hử|đâu|nhỉ|thế|nào|đấy|ạ|nhé|nha|không|chưa|gì|sao|ai|nhể)`, 'i');
        const naturalRegex2 = new RegExp(`(ơi|ê|alo|hey|chào|hello|hi|này).*(${escapedTriggers})`, 'i');
        const naturalRegex3 = new RegExp(`^\\s*(${escapedTriggers})\\s*[?!~]*\\s*$`, 'i');

        if (naturalRegex1.test(textLower) || naturalRegex2.test(textLower) || naturalRegex3.test(textLower)) {
          return true;
        }

        return false;
      };

      if (!checkIsCalled(text, threadId, tags, isReplyToBot, myUid)) {
        return;
      }
    }

    // 2. Kiểm tra giờ ngủ của bot
    const { getIsSleeping } = require('./scheduler');
    if (getIsSleeping()) return;

    // 3. Kiểm tra rate limit
    if (!checkRateLimit()) { logger.warn('[Browser] Rate limit, bỏ qua.'); return; }

    // Cooldown per thread
    const now = Date.now();
    if (now - (cooldowns.get(threadId) || 0) < 5000) return;
    cooldowns.set(threadId, now);

    if (text.includes('@')) {
      logger.info(`[Browser] [Debug Tag HTML] innerHTML: ${innerHTML}`);
      logger.info(`[Browser] [Debug Tag Elements] elements: ${JSON.stringify(debugElements)}`);
    }

    // Dọn dẹp tag @Hoàng Thịnh và biệt danh ChickenBot để tránh AI nói về chính mình ở ngôi thứ ba
    const cleanedText = text
      .replace(/@?hoàng thịnh/gi, '')
      .replace(/@?hoang thinh/gi, '')
      .replace(/@?chickenbot/gi, '')
      .replace(/@?chikenbot/gi, '')
      .replace(/@?chicken/gi, '')
      .replace(/@?chiken/gi, '')
      .replace(/@?gà con/gi, '')
      .replace(/@?gà/gi, '')
      .trim() || text;

    // Phân tích thông tin tag người dùng được đề cập trong tin nhắn
    let tagInfo = '';
    if (tags && tags.length > 0) {
      let ownerUids = ['100058418235036', '61575069118539'];
      try {
        const adminsCfg = fs.readJsonSync(path.resolve(settings.paths.admins));
        if (adminsCfg.owner) {
          ownerUids = Array.isArray(adminsCfg.owner) ? adminsCfg.owner.map(String) : [String(adminsCfg.owner)];
        }
      } catch (e) {}
      const nocNhaUid = '100049154145095'; // UID của Thu Trang (cha mu hee)
      
      const tagDescriptions = tags.map(tag => {
        const uidStr = String(tag.uid);
        if (ownerUids.includes(uidStr)) {
          return `Thành viên được tag "${tag.text}" chính là Chủ nhân Đỗ Tuyên`;
        } else if (uidStr === nocNhaUid) {
          return `Thành viên được tag "${tag.text}" chính là "cha mu hee" (Thu Trang) - nóc nhà quyền lực nhất, người thương duy nhất của Đỗ Tuyên (UID: ${nocNhaUid})`;
        } else {
          return `Thành viên được tag "${tag.text}" là một người khác hoàn toàn trong nhóm (KHÔNG PHẢI Đỗ Tuyên, KHÔNG PHẢI Thu Trang, Facebook UID: ${tag.uid || 'không rõ'})`;
        }
      });
      tagInfo = `\n[Thông tin tag liên kết trong tin nhắn này:\n- ${tagDescriptions.join('\n- ')}]`;
    }

    logger.info(`[Browser] 📨 [${senderName}] (UID: ${senderUid}) [Group: ${isGroup}, ActiveLink: ${activeLinkLabel}] → "${cleanedText.slice(0, 60)}" [Tags: ${JSON.stringify(tags)}]`);

    // Lấy thông tin thành viên từ cache (nếu đã quét trước)
    let memberInfo = '';
    if (isGroup) {
      const cachedMembers = groupMembersCache.get(threadId);
      if (cachedMembers && cachedMembers.names.length > 0) {
        memberInfo = `\n[Thành viên nhóm (${cachedMembers.names.length} người): ${cachedMembers.names.join(', ')}]`;
      }
    }

    const finalMsg = cleanedText + tagInfo + memberInfo;
    logger.info(`[Browser] Prompt gửi AI: "${finalMsg.slice(0, 100)}"`);

    try {
      // Lấy tên nhóm hiện tại
      // Ưu tiên: 1) threadNameFromDom (bắt ngay khi phát hiện tin nhắn - chính xác nhất)
      //           2) groups.json đã lưu sẵn
      //           3) scrapeThreadName() (fallback cuối)
      let threadName = 'Nhóm Chat';

      const isGeneric = (name) => {
        if (!name) return true;
        const lower = name.trim().toLowerCase();
        return (
          lower === 'nhóm chat' ||
          lower === 'messenger' ||
          lower === 'facebook' ||
          lower === 'messenger | facebook' ||
          lower === 'facebook | messenger' ||
          lower === 'unknown' ||
          lower === 'null' ||
          lower === 'đang tải...' ||
          lower === 'loading...'
        );
      };

      try {
        const groupsCfg = fs.readJsonSync(path.resolve(settings.paths.groups));
        const savedName = groupsCfg.group_names?.[threadId];

        if (savedName && !isGeneric(savedName)) {
          // Ưu tiên tên đã lưu trong config (do admin đặt thủ công)
          threadName = savedName;
        } else if (threadNameFromDom && !isGeneric(threadNameFromDom)) {
          // Dùng tên scrape từ DOM lúc phát hiện message (chính xác vì đúng trang)
          threadName = threadNameFromDom;
          // Tự động lưu vào groups.json để tăng tốc lần sau
          if (isGroup) {
            try {
              if (!groupsCfg.group_names) groupsCfg.group_names = {};
              groupsCfg.group_names[threadId] = threadName;
              fs.writeJsonSync(path.resolve(settings.paths.groups), groupsCfg, { spaces: 2 });
              logger.info(`[Browser] Tự động lưu tên nhóm "${threadName}" cho ${threadId}`);
            } catch (writeErr) {}
          }
        } else if (page) {
          // Fallback cuối: scrape lại (có thể không chính xác nếu bot đã navigate)
          threadName = await scrapeThreadName();
          if (isGroup && threadName && !isGeneric(threadName)) {
            try {
              if (!groupsCfg.group_names) groupsCfg.group_names = {};
              groupsCfg.group_names[threadId] = threadName;
              fs.writeJsonSync(path.resolve(settings.paths.groups), groupsCfg, { spaces: 2 });
            } catch (writeErr) {}
          }
        }
      } catch (err) {}

      if (!isGroup) {
        threadName = 'Cá nhân';
      }

      const reply = await getAIResponse(senderName, finalMsg, threadId, finalSenderUid, threadName);
      if (reply) {
        await randomDelay();
        const sent = await sendReply(reply);
        if (sent) logger.info(`[Browser] ✅ Đã reply: "${reply.slice(0, 60)}"`);
      }

      // Quét thành viên nếu chưa có trong cache (chạy nến sau khi reply xong)
      if (isGroup && !groupMembersCache.has(threadId)) {
        setTimeout(async () => {
          await scrapeGroupMembers(threadId);
        }, 3000);
      }
    } catch (e) {
      logger.error('[Browser] AI error: ' + e.message);
    }
  });

  // Inject observer script vào page
  await page.evaluateOnNewDocument(() => {
    // Hàm đệ quy quét tất cả ID tiềm năng (chuỗi số 14-16 chữ số) lồng sâu trong cấu trúc object
    function extractIdsFromObject(obj, foundSet, depth) {
      if (!foundSet) return;
      if (!obj || (depth || 0) > 8) return;
      if (typeof obj !== 'object') return;
      for (const k in obj) {
        try {
          const val = obj[k];
          if (!val) continue;
          if (typeof val === 'string' || typeof val === 'number') {
            const valStr = String(val);
            if (/^\d{14,16}$/.test(valStr)) {
              foundSet.add(valStr);
            }
          } else if (typeof val === 'object') {
            if (val instanceof Element || val.constructor?.name === 'SyntheticEvent' || k === 'stateNode' || k === 'return' || k === 'child' || k === 'sibling') {
              continue;
            }
            extractIdsFromObject(val, foundSet, (depth || 0) + 1);
          }
        } catch (e) {}
      }
    }
    window.__extractIdsFromObject__ = extractIdsFromObject;

    // Đăng ký React DevTools Global Hook để lấy React renderer chính thức của Facebook/Messenger
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
      supportsFiber: true,
      inject: function(renderer) {
        window.__REACT_RENDERER__ = renderer;
      },
      onCommitFiberRoot: function(rendererID, root, priorityLevel) {
        if (!window.__MY_FIBER_ROOTS__) {
          window.__MY_FIBER_ROOTS__ = new Set();
        }
        if (root) {
          window.__MY_FIBER_ROOTS__.add(root);
        }
      },
      onCommitFiberUnmount: function() {},
      onCommitFiberPatch: function() {}
    };

    const seen = new Set();
    let lastUrl = window.location.href;
    let urlChangeTime = 0;
    let urlInitialized = false;

    function isRecent(timeStr) {
      if (!timeStr) return false;
      const lower = timeStr.toLowerCase();
      if (lower.includes('ngày') || lower.includes('thg') || lower.includes('/') || lower.match(/[a-z]{3}/)) {
        return false;
      }
      const parts = timeStr.trim().split(':');
      if (parts.length < 2) return false;
      const msgHour = parseInt(parts[0], 10);
      const msgMin = parseInt(parts[1], 10);
      if (isNaN(msgHour) || isNaN(msgMin)) return false;

      const now = new Date();
      const nowHour = now.getHours();
      const nowMin = now.getMinutes();

      const msgTotal = msgHour * 60 + msgMin;
      const nowTotal = nowHour * 60 + nowMin;
      let diff = nowTotal - msgTotal;
      if (diff < -12 * 60) {
        diff += 24 * 60;
      } else if (diff > 12 * 60) {
        diff -= 24 * 60;
      }
      return Math.abs(diff) <= 3;
    }

    setInterval(() => {
      if (window.location.href !== lastUrl) {
        lastUrl = window.location.href;
        urlChangeTime = Date.now();
        urlInitialized = false;
      }
    }, 100);

    function scanMessages() {
      if (Date.now() - urlChangeTime < 2000) {
        return;
      }

      const messageNodes = document.querySelectorAll(
        'div[aria-roledescription="tin nhắn"], div[aria-roledescription="message"], div[data-scope="messages_table"]'
      );

      if (messageNodes.length === 0) return;

      if (!urlInitialized) {
        for (let i = 0; i < messageNodes.length; i++) {
          const node = messageNodes[i];
          const label = node.getAttribute('aria-label') || '';
          const text = node.innerText || '';
          const match = label.match(/^(?:Lúc|At)\s+([^,]+),\s+([^:]+):\s+(.+)$/i);
          let senderName = 'Unknown';
          let msgText = text;
          let msgTime = '';
          if (match) {
            msgTime = match[1].trim();
            senderName = match[2].trim();
            msgText = match[3].trim();
          } else {
            const fallbackMatch = label.match(/^(?:Lúc|At)\s+([^,]+),\s+([^:]+)$/i);
            if (fallbackMatch) {
              msgTime = fallbackMatch[1].trim();
              senderName = fallbackMatch[2].trim();
            }
          }
          const msgId = node.getAttribute('data-message-id') || 
                        (senderName + '_' + msgText.slice(0, 20) + '_' + node.offsetTop);
          
          const isFromSelf = senderName === 'Bạn' || senderName === 'You';
          if (isFromSelf || !isRecent(msgTime)) {
            seen.add(msgId);
          }
        }
        urlInitialized = true;
        return;
      }

      const maxScan = Math.min(5, messageNodes.length);
      for (let idx = messageNodes.length - maxScan; idx < messageNodes.length; idx++) {
        const node = messageNodes[idx];
        const label = node.getAttribute('aria-label') || '';
        const text = node.innerText || '';

        const match = label.match(/^(?:Lúc|At)\s+([^,]+),\s+([^:]+):\s+(.+)$/i);
        let senderName = 'Unknown';
        let msgText = text;
        let msgTime = '';

        if (match) {
          msgTime = match[1].trim();
          senderName = match[2].trim();
          msgText = match[3].trim();
        } else {
          const fallbackMatch = label.match(/^(?:Lúc|At)\s+([^,]+),\s+([^:]+)$/i);
          if (fallbackMatch) {
            msgTime = fallbackMatch[1].trim();
            senderName = fallbackMatch[2].trim();
          }
        }

        const msgId = node.getAttribute('data-message-id') || 
                      (senderName + '_' + msgText.slice(0, 20) + '_' + node.offsetTop);

        if (!msgTime || !senderName || senderName === 'Unknown') {
          // Tin nhắn chưa load đủ thông tin (nhãn, người gửi, thời gian) -> bỏ qua để quét lại sau, không add vào seen
          continue;
        }

        if (seen.has(msgId)) continue;

        const isFromSelf = senderName === 'Bạn' || senderName === 'You';
        const isCmd = msgText.trim().startsWith('!');
        
        if (isFromSelf && !isCmd) {
          seen.add(msgId);
          continue;
        }

        if (!isRecent(msgTime)) {
          seen.add(msgId);
          continue;
        }

        let isGroup = false;
        const activeLink = document.querySelector('a[role="link"][tabindex="0"][aria-label*="Nhóm"], a[role="link"][tabindex="0"][aria-label*="nhóm"], a[role="link"][tabindex="0"][aria-label*="Group"], a[role="link"][tabindex="0"][aria-label*="group"]');
        if (activeLink) {
          isGroup = true;
        }

        let isReplyToBot = false;
        if (isGroup) {
          const childElements = Array.from(node.querySelectorAll('*'));
          for (const el of childElements) {
            const elText = (el.innerText || '').toLowerCase();
            if (
              elText === 'bạn' || 
              elText === 'you' || 
              (elText.includes('đã trả lời') && (elText.includes('bạn') || elText.includes('hoàng thịnh') || elText.includes('hoang thinh'))) ||
              (elText.includes('replied to') && (elText.includes('you') || elText.includes('hoàng thịnh') || elText.includes('hoang thinh')))
            ) {
              isReplyToBot = true;
              break;
            }
          }
        }

        const tags = [];
        const allElements = node.querySelectorAll('*');
        for (const el of allElements) {
          const elText = (el.innerText || '').trim();
          if (elText.startsWith('@') && el.children.length === 0) {
            let uid = null;
            const allUidsSet = new Set();
            let fiberDebugInfo = [];
            try {
              let targetEl = el;
              while (targetEl) {
                let fiber = null;
                // Ưu tiên dùng React DevTools renderer chính thức để tìm Fiber node
                if (window.__REACT_RENDERER__) {
                  try {
                    fiber = window.__REACT_RENDERER__.findFiberByHostInstance(targetEl);
                  } catch (e) {
                    // Không nằm trong cây React của renderer này
                  }
                }

                // Fallback về cách quét thuộc tính DOM nếu renderer chưa sẵn sàng hoặc lỗi
                if (!fiber) {
                  const keys = Object.getOwnPropertyNames(targetEl);
                  const key = keys.find(k => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
                  if (key) {
                    fiber = targetEl[key];
                  }
                }

                // Fallback 2: Quét qua window.__MY_FIBER_ROOTS__
                if (!fiber && window.__MY_FIBER_ROOTS__) {
                  try {
                    function findFiberByDOM(f, targetDOM) {
                      if (!f) return null;
                      if (f.stateNode === targetDOM) return f;
                      let curr = f.child;
                      while (curr) {
                        const res = findFiberByDOM(curr, targetDOM);
                        if (res) return res;
                        curr = curr.sibling;
                      }
                      return null;
                    }
                    for (const root of window.__MY_FIBER_ROOTS__) {
                      const rootFiber = root.current;
                      if (rootFiber) {
                        const found = findFiberByDOM(rootFiber, targetEl);
                        if (found) {
                          fiber = found;
                          break;
                        }
                      }
                    }
                  } catch (err) {}
                }

                if (fiber) {
                  let depth = 0;
                  while (fiber && depth < 20) {
                    const props = fiber.memoizedProps;
                    let propsKeys = [];
                    let foundUidInProps = null;
                    if (props) {
                      propsKeys = Object.keys(props);
                      if (props.popoverProps && props.popoverProps.userId) { foundUidInProps = String(props.popoverProps.userId); }
                      else if (props.id && typeof props.id === 'string' && /^\d{15,16}$/.test(props.id)) { foundUidInProps = props.id; }
                      else if (props.userId && typeof props.userId === 'string' && /^\d{15,16}$/.test(props.userId)) { foundUidInProps = props.userId; }
                      else if (props.fbid && typeof props.fbid === 'string' && /^\d{15,16}$/.test(props.fbid)) { foundUidInProps = props.fbid; }
                      else if (props.personId && typeof props.personId === 'string' && /^\d{15,16}$/.test(props.personId)) { foundUidInProps = props.personId; }
                      else if (props.mention && props.mention.id) { foundUidInProps = String(props.mention.id); }
                      else if (props.user && props.user.id) { foundUidInProps = String(props.user.id); }
                      else if (props.message && props.message.sender_id) { foundUidInProps = String(props.message.sender_id); }
                      
                      if (foundUidInProps) {
                        allUidsSet.add(foundUidInProps);
                      }

                      // Quét thêm toàn bộ thuộc tính để thu thập mọi ID tiềm năng
                      if (typeof window.__extractIdsFromObject__ === 'function') {
                        window.__extractIdsFromObject__(props, allUidsSet);
                      }
                    }
                    fiberDebugInfo.push({
                      depth,
                      type: typeof fiber.type === 'function' ? fiber.type.name : String(fiber.type),
                      propsKeys,
                      foundUid: foundUidInProps
                    });
                    if (foundUidInProps && !uid) {
                      uid = foundUidInProps;
                    }
                    fiber = fiber.return;
                    depth++;
                  }
                }
                targetEl = targetEl.parentElement;
              }
            } catch (e) {
              fiberDebugInfo.push({ error: e.message });
            }
            tags.push({ text: elText, uid: uid, allUids: Array.from(allUidsSet), fiberDebugInfo });
          }
        }

        const debugElements = [];
        const all = node.querySelectorAll('*');
        for (const el of all) {
          const keys = Object.getOwnPropertyNames(el);
          const reactKeys = keys.filter(k => k.toLowerCase().includes('react'));
          debugElements.push({
            tagName: el.tagName,
            innerText: el.innerText || '',
            className: el.className || '',
            role: el.getAttribute('role') || '',
            childrenCount: el.children.length,
            reactKeys: reactKeys
          });
        }
 
        let senderUid = null;
        const allSenderUidsSet = new Set();
        if (msgId && msgId.includes('@msgr.')) {
          senderUid = msgId.split('@')[0];
          allSenderUidsSet.add(senderUid);
        }

        try {
          function findFiberForDOM(domNode) {
            if (!domNode) return null;
            const keys = [...Object.getOwnPropertyNames(domNode), ...Object.getOwnPropertySymbols(domNode)];
            const key = keys.find(k => {
              const str = typeof k === 'symbol' ? (k.description || k.toString()) : String(k);
              return str.startsWith('__reactFiber$') || str.startsWith('__reactInternalInstance$') || str.includes('react');
            });
            if (key && domNode[key]) return domNode[key];
            if (window.__REACT_RENDERER__) {
              try {
                const fiber = window.__REACT_RENDERER__.findFiberByHostInstance(domNode);
                if (fiber) return fiber;
              } catch (e) {}
            }
            if (window.__MY_FIBER_ROOTS__) {
              function findFiberByDOM(fiber, targetDOM) {
                if (!fiber) return null;
                if (fiber.stateNode === targetDOM) return fiber;
                let curr = fiber.child;
                while (curr) {
                  const res = findFiberByDOM(curr, targetDOM);
                  if (res) return res;
                  curr = curr.sibling;
                }
                return null;
              }
              for (const root of window.__MY_FIBER_ROOTS__) {
                const rootFiber = root.current;
                if (rootFiber) {
                  const found = findFiberByDOM(rootFiber, domNode);
                  if (found) return found;
                }
              }
            }
            return null;
          }
          let targetEl = node;
          let fiber = null;
          let searchDepth = 0;
          while (targetEl && searchDepth < 6) {
            fiber = findFiberForDOM(targetEl);
            if (fiber) break;
            targetEl = targetEl.parentElement;
            searchDepth++;
          }
          if (fiber) {
            let curr = fiber;
            let depth = 0;
            while (curr && depth < 20) {
              const props = curr.memoizedProps;
              if (props) {
                if (props.message) {
                  if (props.message.sender_id) { allSenderUidsSet.add(String(props.message.sender_id)); if (!senderUid) senderUid = String(props.message.sender_id); }
                  if (props.message.senderID) { allSenderUidsSet.add(String(props.message.senderID)); if (!senderUid) senderUid = String(props.message.senderID); }
                  if (props.message.sender_fbid) { allSenderUidsSet.add(String(props.message.sender_fbid)); if (!senderUid) senderUid = String(props.message.sender_fbid); }
                  if (props.message.senderFbid) { allSenderUidsSet.add(String(props.message.senderFbid)); if (!senderUid) senderUid = String(props.message.senderFbid); }
                }
                if (props.senderID) { allSenderUidsSet.add(String(props.senderID)); if (!senderUid) senderUid = String(props.senderID); }
                if (props.senderId) { allSenderUidsSet.add(String(props.senderId)); if (!senderUid) senderUid = String(props.senderId); }
                if (props.sender_id) { allSenderUidsSet.add(String(props.sender_id)); if (!senderUid) senderUid = String(props.sender_id); }
                
                // Only allow generic user/fbid properties if they are very close to the node (depth < 8)
                // to prevent matching the logged-in user ID from global layout/page contexts.
                if (depth < 8) {
                  if (props.userId) { allSenderUidsSet.add(String(props.userId)); if (!senderUid) senderUid = String(props.userId); }
                  if (props.userIdString) { allSenderUidsSet.add(String(props.userIdString)); if (!senderUid) senderUid = String(props.userIdString); }
                  if (props.personId) { allSenderUidsSet.add(String(props.personId)); if (!senderUid) senderUid = String(props.personId); }
                  if (props.fbid) { allSenderUidsSet.add(String(props.fbid)); if (!senderUid) senderUid = String(props.fbid); }
                  if (props.uid) { allSenderUidsSet.add(String(props.uid)); if (!senderUid) senderUid = String(props.uid); }
                  if (props.popoverProps && props.popoverProps.userId) { allSenderUidsSet.add(String(props.popoverProps.userId)); if (!senderUid) senderUid = String(props.popoverProps.userId); }
                  if (props.user && props.user.id) { allSenderUidsSet.add(String(props.user.id)); if (!senderUid) senderUid = String(props.user.id); }
                  if (props.user && props.user.uid) { allSenderUidsSet.add(String(props.user.uid)); if (!senderUid) senderUid = String(props.user.uid); }
                  if (props.actorID) { allSenderUidsSet.add(String(props.actorID)); if (!senderUid) senderUid = String(props.actorID); }
                  if (props.actorId) { allSenderUidsSet.add(String(props.actorId)); if (!senderUid) senderUid = String(props.actorId); }
                  if (props.authorID) { allSenderUidsSet.add(String(props.authorID)); if (!senderUid) senderUid = String(props.authorID); }
                  if (props.authorId) { allSenderUidsSet.add(String(props.authorId)); if (!senderUid) senderUid = String(props.authorId); }
                }

                // Quét đệ quy thêm để gom đủ mọi ID lồng sâu trong memoizedProps
                if (typeof window.__extractIdsFromObject__ === 'function') {
                  window.__extractIdsFromObject__(props, allSenderUidsSet);
                }
              }
              curr = curr.return;
              depth++;
            }
          }
        } catch (e) {}

        const myUid = document.cookie.match(/c_user=(\d+)/)?.[1];
        if (senderUid && myUid && String(senderUid) === String(myUid) && !isCmd) {
          seen.add(msgId);
          continue;
        }

        const threadUrl = window.location.href;
        const activeLinkLabel = activeLink ? activeLink.getAttribute('aria-label') : 'null';
        
        // Lấy tên nhóm ngay tại thời điểm phát hiện message (khi đúng page)
        let threadNameFromDom = '';
        try {
          const heading = document.querySelector('span[role="heading"]');
          if (heading && heading.innerText && heading.innerText.trim()) {
            threadNameFromDom = heading.innerText.trim();
          } else {
            let t = document.title || '';
            if (t.endsWith(' | Messenger')) t = t.replace(' | Messenger', '');
            t = t.replace(/^\(\d+\)\s+/, '');
            threadNameFromDom = t.trim();
          }
        } catch (e) {}

        if (typeof window.__onNewMsg__ === 'function') {
          window.__onNewMsg__({ 
            senderName, 
            senderUid, 
            text: msgText, 
            threadUrl, 
            msgId, 
            isGroup, 
            activeLinkLabel, 
            tags, 
            innerHTML: node.innerHTML, 
            debugElements, 
            threadNameFromDom,
            allSenderUids: Array.from(allSenderUidsSet),
            isReplyToBot
          });
          seen.add(msgId);
        }
      }
    }

    function scanUnreadThreads() {
      const rows = document.querySelectorAll('div[role="row"]');
      for (const row of rows) {
        const text = row.innerText || '';
        const isUnread = text.includes('Tin nhắn chưa đọc') || 
                         text.includes('Unread message') || 
                         row.querySelector('span[class*="x1pq812f"]') || 
                         row.querySelector('div[aria-label*="chưa đọc"]');
        
        if (isUnread) {
          const link = row.querySelector('a[role="link"]');
          if (link) {
            link.click();
            break;
          }
        }
      }
    }

    const observer = new MutationObserver(() => {
      clearTimeout(window.__scanTimer__);
      window.__scanTimer__ = setTimeout(scanMessages, 500);
    });

    function startObserver() {
      const target = document.body || document.documentElement;
      if (target) {
        observer.observe(target, { childList: true, subtree: true });
      }
      setInterval(scanMessages, 1000);
      setInterval(scanUnreadThreads, 10000);

      setTimeout(() => {
        try {
          console.log('[DEBUG START] Scanning DOM for React elements...');
          const all = document.querySelectorAll('*');
          let count = 0;
          for (const el of all) {
            const keys = Object.getOwnPropertyNames(el);
            const reactKeys = keys.filter(k => k.toLowerCase().includes('react') || k.startsWith('__'));
            if (reactKeys.length > 0) {
              count++;
              if (count > 20) continue; // limit logs to avoid huge output
              console.log('[DEBUG EL FOUND]', el.tagName, el.className, reactKeys);
              for (const rk of reactKeys) {
                const val = el[rk];
                console.log('[DEBUG VAL TYPE]', rk, typeof val);
                if (val && typeof val === 'object') {
                  const subKeys = Object.keys(val);
                  console.log('[DEBUG VAL KEYS]', rk, subKeys);
                  try {
                    const sample = {};
                    for (const sk of subKeys.slice(0, 15)) {
                      const sv = val[sk];
                      sample[sk] = typeof sv === 'object' && sv !== null ? (Array.isArray(sv) ? 'Array' : Object.keys(sv)) : String(sv);
                    }
                    console.log('[DEBUG VAL SAMPLE]', rk, JSON.stringify(sample));
                  } catch (e) {
                    console.log('[DEBUG VAL SAMPLE ERROR]', rk, e.message);
                  }
                }
              }
            }
          }
          console.log('[DEBUG END] Scanning completed. Found ' + count + ' elements with React keys.');
        } catch (err) {
          console.log('[DEBUG ERROR]', err.message);
        }
      }, 15000);
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startObserver);
    } else {
      startObserver();
    }
  });
}

// === API shim cho scheduler (broadcast 6AM) ===
function createApiShim() {
  return {
    sendMessage: (msg, threadId) => sendMessageToThread(threadId, typeof msg === 'string' ? msg : msg.body),
    getUserInfo: () => Promise.resolve({}),
    getThreadInfo: () => Promise.resolve({}),
  };
}

// === Main ===
async function startMessengerBrowser() {
  const browserPath = findBrowser();
  if (!browserPath) {
    logger.error('[Browser] Không tìm thấy Edge/Chrome!');
    process.exit(1);
  }

  const isEdge = browserPath.toLowerCase().includes('edge');
  const userDataDir = isEdge
    ? process.env.LOCALAPPDATA + '\\Microsoft\\Edge\\User Data'
    : process.env.LOCALAPPDATA + '\\Google\\Chrome\\User Data';

  logger.info(`[Browser] 🌐 Dùng ${isEdge ? 'Microsoft Edge' : 'Chrome'} (ẩn nền)`);

  // Inject watcher trước khi launch
  browser = await puppeteer.launch({
    executablePath: browserPath,
    headless: false,
    defaultViewport: null, // null = tự co dãn theo kích thước cửa sổ thật
    userDataDir,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--profile-directory=Default',
      '--window-size=1120,750',   // Cửa sổ rộng hơn nữa theo yêu cầu, nội dung co dãn theo
      '--window-position=0,0',   // Góc trên trái màn hình
      '--remote-debugging-port=9222',
    ],
  });

  page = await browser.newPage();
  await page.setBypassCSP(true);

  page.on('console', msg => {
    logger.info(`[Page Console] ${msg.text()}`);
  });
  page.on('pageerror', err => {
    logger.error(`[Page Error] ${err.toString()}`);
  });

  await page.setUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36 Edg/125.0.0.0'
  );

  // Inject message watcher
  await injectMessageWatcher();

  logger.info('[Browser] 🔄 Đang mở facebook.com/messages...');

  try {
    await page.goto('https://www.facebook.com/messages/', {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
  } catch (_) {
    logger.warn('[Browser] Timeout load, tiếp tục...');
  }

  // Kiểm tra đăng nhập
  const currentUrl = page.url();
  if (currentUrl.includes('/login') || currentUrl.includes('checkpoint')) {
    logger.error('[Browser] ❌ Chưa đăng nhập! Mở Edge, vào facebook.com, đăng nhập rồi đóng Edge, chạy lại bot.');
    process.exit(1);
  }

  logger.info('[Browser] ✅ Đã vào Messenger! Bot đang lắng nghe tin nhắn (cửa sổ ẩn ngoài màn hình)...');

  // Setup scheduler
  const apiShim = createApiShim();
  setApi(apiShim);
  startScheduler();

  // Setup reminder manager & game manager
  reminderManager.setApi(apiShim);
  reminderManager.startReminderChecker();
  gameManager.setApi(apiShim);
  birthdayManager.setApi(apiShim);
  birthdayManager.startBirthdayChecker();
  logger.info('[Browser] ✅ Reminder Manager & Game Manager & Birthday Manager đã khởi động.');



  // Tự động navigate lại mỗi 5 phút để refresh
  setInterval(async () => {
    if (getIsSleeping()) return;
    try {
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 });
    } catch (_) {}
  }, 5 * 60 * 1000);

  // Heartbeat
  setInterval(() => {
    logger.info('[Browser] 💓 Heartbeat - Bot đang hoạt động.');
  }, 30 * 60 * 1000);

  // Export controls
  return {
    setSleeping: (val) => { isSleeping = val; },
    sendMessage: sendMessageToThread,
    page, browser,
  };
}

module.exports = { startMessengerBrowser };
