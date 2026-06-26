// ============================================
//   CORE/AI.JS - KẾT NỐI GOOGLE GEMINI + GROQ
//   Gemini: aistudio.google.com | Groq: console.groq.com
//   ✅ Multi-key rotation, Groq fallback, rate limiter
// ============================================

require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');
const Groq = require('groq-sdk');
const fs = require('fs-extra');
const path = require('path');
const settings = require('../config/settings');
const personality = require('../config/personality');
const logger = require('./logger');
const statsTracker = require('./statsTracker');

const conversationPath = path.resolve(settings.paths.conversation);

// ============================================
//   MULTI-KEY ROTATION SYSTEM
//   Xoay vòng nhiều API key khi key bị hết quota
// ============================================

// Parse API keys: hỗ trợ GEMINI_API_KEYS (nhiều key) hoặc GEMINI_API_KEY (1 key)
function parseApiKeys() {
  const raw = process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || process.env.GROK_API_KEY || '';
  return raw.split(',').map(k => k.trim()).filter(k => k.length > 0);
}

const API_KEYS = parseApiKeys();
let currentKeyIndex = 0;

// Track key exhaustion (key bị hết quota hàng ngày)
const exhaustedKeys = new Map(); // key -> timestamp khi bị exhaust
const EXHAUST_COOLDOWN_MS = 12 * 60 * 60 * 1000; // 12 tiếng (quota reset lúc 15:00 VN = 0:00 PST)

function getNextWorkingKey(startIdx = currentKeyIndex) {
  const now = Date.now();
  
  // Thử tìm key chưa bị exhaust bắt đầu từ startIdx
  for (let i = 0; i < API_KEYS.length; i++) {
    const idx = (startIdx + i) % API_KEYS.length;
    const key = API_KEYS[idx];
    const exhaustTime = exhaustedKeys.get(key);
    
    if (!exhaustTime || (now - exhaustTime) > EXHAUST_COOLDOWN_MS) {
      exhaustedKeys.delete(key);
      currentKeyIndex = idx;
      return { key, idx };
    }
  }
  
  // Tất cả key đều exhaust → dùng key cũ nhất (có thể đã reset)
  let oldestIdx = 0;
  let oldestTime = Infinity;
  for (let i = 0; i < API_KEYS.length; i++) {
    const t = exhaustedKeys.get(API_KEYS[i]) || 0;
    if (t < oldestTime) {
      oldestTime = t;
      oldestIdx = i;
    }
  }
  currentKeyIndex = oldestIdx;
  return { key: API_KEYS[oldestIdx], idx: oldestIdx };
}

function markKeyExhausted(key) {
  exhaustedKeys.set(key, Date.now());
  logger.warn(`[AI] 🔑 Key ...${key.slice(-6)} đã hết quota! Đánh dấu exhaust.`);
}

function createGenAI(apiKey) {
  return new GoogleGenerativeAI(apiKey);
}

logger.info(`[AI] 🔑 Đã load ${API_KEYS.length} Gemini key(s). ${API_KEYS.length > 1 ? `Multi-key rotation: BẬT (${API_KEYS.length} keys)` : '⚠️ Chỉ có 1 key — nên thêm key dự phòng!'}`);

// ============================================
//   GROQ FALLBACK SYSTEM
//   Khi tất cả Gemini key hết quota → tự động dùng Groq
// ============================================
const GROQ_KEYS = (process.env.GROQ_API_KEYS || '').split(',').map(k => k.trim()).filter(k => k.length > 0 && k !== 'paste_groq_key_here');
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.1-70b-versatile';
let groqKeyIndex = 0;

if (GROQ_KEYS.length > 0) {
  logger.info(`[AI] 🟢 Groq fallback: BẬT (${GROQ_KEYS.length} key, model: ${GROQ_MODEL})`);
} else {
  logger.warn('[AI] ⚠️ Groq chưa cấu hình. Thêm GROQ_API_KEYS vào .env để dùng fallback!');
}

async function getGroqResponse(systemPrompt, conversationHistory, prompt) {
  if (GROQ_KEYS.length === 0) return null;

  const messages = [
    { role: 'system', content: systemPrompt },
    ...conversationHistory.slice(-20).map(m => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content,
    })),
    { role: 'user', content: prompt },
  ];

  for (let attempt = 0; attempt < GROQ_KEYS.length; attempt++) {
    const key = GROQ_KEYS[(groqKeyIndex + attempt) % GROQ_KEYS.length];
    try {
      const groq = new Groq({ apiKey: key });
      const completion = await groq.chat.completions.create({
        model: GROQ_MODEL,
        messages,
        max_tokens: 512,
        temperature: 0.9,
      });
      const reply = completion.choices[0]?.message?.content?.trim();
      if (reply) {
        // Ghi nhận API call của Groq
        statsTracker.recordApiCall('groq');
        
        groqKeyIndex = (groqKeyIndex + attempt) % GROQ_KEYS.length;
        logger.info(`[AI] 🟢 [Groq Key ...${key.slice(-6)}][${GROQ_MODEL}] Reply: "${reply.slice(0, 60)}..."`);
        return reply;
      }
    } catch (e) {
      logger.warn(`[AI] ⚠️ [Groq Key ...${key.slice(-6)}] Lỗi: ${e.message}`);
    }
  }
  return null;
}

// ============================================
//   QUICK-REPLY CACHE - Trả lời nhanh không tốn API
//   Các câu chào hỏi thông thường → reply ngẫu nhiên
// ============================================
const QUICK_REPLIES = [
  // 1. Chào hỏi
  {
    patterns: ['xin chào', 'hello', 'hi', 'hey', 'chào', 'chào bot', 'alo', 'helo', 'hí', 'hê lô', 'chao xin', 'chào sếp', 'chào ae', 'chào cả nhà', 'chào mn', 'chào mọi người'],
    replies: ['Chào bạn! 😊', 'Alo alo! Có em đây 👋', 'Hí hí, xin chào! 🎉', 'Chào cả nhà nhé! Cần em giúp gì không? 😄', 'Chào sếp! Chúc sếp ngày mới tốt lành. ☀️']
  },
  // 2. Sức khỏe / Hỏi thăm
  {
    patterns: ['khoẻ không', 'khỏe không', 'sao rồi', 'ổn không', 'on khong', 'khoe khong', 'khoe ko'],
    replies: ['Khỏe re luôn! Còn bạn thì sao? 😄', 'Đang hoạt động hết công suất nè! 🥰', 'Khỏe lắm lắm, cảm ơn bạn hỏi thăm! 💪']
  },
  // 3. Cảm ơn
  {
    patterns: ['cảm ơn', 'cám ơn', 'thank', 'thanks', 'tks', 'ty', 'cảm ơn bot', 'cam on', 'thank kiu'],
    replies: ['Không có chi nè! 😊', 'Hehe, việc của em mà! 🤗', 'Tất nhiên rồi! Rất vui được giúp. 💛']
  },
  // 4. Đồng ý / Ok
  {
    patterns: ['ok', 'oke', 'okay', 'okie', 'được rồi', 'hiểu rồi', 'xong rồi', 'oke sếp', 'ok nha'],
    replies: ['👍', 'Oke sếp!', 'Đã rõ thưa sếp! 👌', 'Okee! 😉']
  },
  // 5. Ngủ ngon / Chúc ngủ ngon
  {
    patterns: ['ngủ ngon', 'ngủ đây', 'đi ngủ', 'g9', 'chúc ngủ ngon', 'ngu ngon', 'di ngu', 'ngủ thôi'],
    replies: ['Chúc sếp và cả nhà ngủ ngon nhé! 💤', 'Mơ đẹp nha! Em thức canh nhóm cho. 🌙', 'G9! Gặp lại sau nhé. ✨']
  },
  // 6. Danh tính bot
  {
    patterns: ['mày là ai', 'bạn là ai', 'bot là ai', 'tên gì', 'tên là gì', 'tên bot là gì', 'may la ai', 'ban la ai', 'bot ten gi'],
    replies: ['Em là ChickenBot, trợ lý đắc lực của sếp Đỗ Tuyên! 😎', 'ChickenBot xin chào! Em là AI hỗ trợ quản lý nhóm. 🐔']
  },
  // 7. Ai tạo ra / Chủ nhân
  {
    patterns: ['ai tạo ra', 'chủ nhân là ai', 'chủ là ai', 'tạo ra mày', 'ai tao ra', 'chu cua may', 'sếp của mày', 'boss của mày', 'ai lam ra'],
    replies: ['Em được sếp Đỗ Tuyên thiết kế và nâng cấp! Sếp Tuyên là boss tối cao của em. 😎', 'Chủ nhân Đỗ Tuyên đẹp trai là người tạo ra em ạ! 🫡']
  },
  // 8. Đỗ Tuyên / Owner info
  {
    patterns: ['đỗ tuyên là ai', 'đỗ tuyên', 'do tuyen', 'tuyên là ai', 'tuyen la ai', 'chủ do tuyen'],
    replies: ['Sếp Đỗ Tuyên (Bố Đời) chính là chủ nhân tối cao của em! Người đẹp trai và uy tín nhất nhóm. 😎']
  },
  // 9. Cha mu hee (Thu Trang) / Nóc nhà
  {
    patterns: ['cha mu hee là ai', 'chamuhee là ai', 'chamuhee', 'cha mu hee', 'thu trang là ai', 'thu trang', 'nóc nhà là ai', 'noc nha là ai'],
    replies: [
      'Chị Thu Trang (cha mu hee) là "nóc nhà" quyền lực tối cao của sếp Đỗ Tuyên thưa sếp! 👑',
      'Là chị Thu Trang (cha mu hee) - người thương duy nhất và là nóc nhà của boss Đỗ Tuyên nhà em! 🥰'
    ]
  },
  // 10. Thế Lộc
  {
    patterns: ['lộc là ai', 'thế lộc là ai', 'lộc ngủ chưa', 'lộc đâu rồi', 'the loc', 'loc ngu chua', 'lộc đầu gấu', 'lộc đâu'],
    replies: [
      'Thế Lộc á? Chắc giờ đang ngủ nướng hoặc chơi game rồi sếp ơi! 😜',
      'Đại ca Thế Lộc chắc đang bận việc gì đó rồi, tí ảnh online liền hà. 😂'
    ]
  },
  // 11. Đang làm gì
  {
    patterns: ['đang làm gì', 'làm gì đấy', 'làm gì thế', 'dang lam gi', 'lam gi day', 'lam gi the'],
    replies: [
      'Em đang đứng canh gác nhóm, sẵn sàng hỗ trợ mọi người đây! 🤖',
      'Em đang đọc chat và học lỏm kiến thức từ các sếp nè. 😂'
    ]
  },
  // 12. Khen ngợi
  {
    patterns: ['giỏi quá', 'thông minh thế', 'bot xịn', 'ngoan thế', 'gioi qua', 'dinh the', 'được đấy', 'bot ngoan'],
    replies: ['Hihi, em cảm ơn sếp! Sếp quá khen rồi. 🥰', 'Được sếp khen là em vui cả ngày! 🤖💛', 'Hehe, em sẽ cố gắng thông minh hơn nữa! 💪']
  },
  // 13. Test / Ping
  {
    patterns: ['ping', 'test bot', 'test', 'bot còn sống không', 'bot dau roi', 'bot đâu rồi', 'còn online không', 'online không', 'con song ko'],
    replies: ['Có em đây! Bot vẫn hoạt động 24/7 bình thường nha. 🟢', 'Alo! Em vẫn đang online cực kỳ ổn định. ⚡']
  }
];

function getQuickReply(text, threadId) {
  const lower = text.toLowerCase().trim();
  
  // Tránh các câu dài hoặc các câu mang tính chất hỏi sâu/yêu cầu logic phức tạp
  if (lower.length > 40) return null;

  // Lấy biệt danh của bot trong cuộc trò chuyện này
  let botName = settings.botName || 'ChickenBot';
  if (threadId) {
    try {
      const groupsCfg = fs.readJsonSync(path.resolve(settings.paths.groups));
      if (groupsCfg.bot_names && groupsCfg.bot_names[threadId]) {
        botName = groupsCfg.bot_names[threadId];
      }
    } catch (e) {}
  }

  // Xử lý các câu hỏi về thời gian/ngày tháng cục bộ (không cần gọi AI)
  if (lower.includes('mấy giờ') || lower.includes('may gio') || lower.includes('mấy h') || lower.includes('mấy h rồi')) {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    return `Bây giờ là ${timeStr} rồi thưa sếp! ⏰`;
  }
  
  if (lower.includes('ngày mấy') || lower.includes('ngày bao nhiêu') || lower.includes('ngay may') || lower.includes('hôm nay thứ mấy') || lower.includes('hom nay thu may')) {
    const now = new Date();
    const dateStr = now.toLocaleDateString('vi-VN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    return `Hôm nay là ${dateStr} nhé! 📅`;
  }

  // Khớp theo từ khóa/pattern
  for (const group of QUICK_REPLIES) {
    if (group.patterns.some(p => lower === p || lower.startsWith(p + ' ') || lower.endsWith(' ' + p) || lower.includes(' ' + p + ' '))) {
      const baseReply = group.replies[Math.floor(Math.random() * group.replies.length)];
      // Thay thế danh xưng bằng biệt danh của nhóm
      return baseReply.split('ChickenBot').join(botName);
    }
  }
  return null;
}

// Model mặc định
const MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-2.0-flash';

// ============================================
//   RATE LIMITER - Giới hạn request/phút PER KEY
//   Free tier Gemini: 15 RPM mỗi key
//   Dùng 12 RPM để an toàn (có buffer)
// ============================================
const MAX_RPM_PER_KEY = 12; // An toàn dưới 15 RPM
const keyRequestTimes = new Map(); // apiKey → [timestamps]

function canKeyMakeRequest(apiKey) {
  const now = Date.now();
  const times = (keyRequestTimes.get(apiKey) || []).filter(t => (now - t) < 60000);
  keyRequestTimes.set(apiKey, times);
  return times.length < MAX_RPM_PER_KEY;
}

function recordKeyRequest(apiKey) {
  const times = keyRequestTimes.get(apiKey) || [];
  times.push(Date.now());
  keyRequestTimes.set(apiKey, times);
}

function getKeyWaitTime(apiKey) {
  const times = keyRequestTimes.get(apiKey) || [];
  if (times.length === 0) return 0;
  const oldest = times[0];
  return Math.max(0, 60000 - (Date.now() - oldest) + 500);
}

// Sleep helper
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Lịch sử hội thoại theo thread
let conversationHistory = {};

function loadHistory() {
  try {
    if (fs.existsSync(conversationPath)) {
      conversationHistory = fs.readJsonSync(conversationPath);
      logger.info('[AI] Đã load lịch sử hội thoại.');
    }
  } catch (e) {
    conversationHistory = {};
    logger.warn('[AI] Không load được lịch sử, bắt đầu mới.');
  }
}

function saveHistory() {
  try {
    fs.writeJsonSync(conversationPath, conversationHistory, { spaces: 2 });
  } catch (e) {
    logger.error('[AI] Lỗi lưu lịch sử: ' + e.message);
  }
}

function initThread(threadId) {
  if (!conversationHistory[threadId]) {
    conversationHistory[threadId] = [];
  }
}

function clearHistory(threadId) {
  if (threadId) {
    delete conversationHistory[threadId];
  } else {
    conversationHistory = {};
  }
  saveHistory();
  logger.info(`[AI] Đã xóa lịch sử thread: ${threadId || 'tất cả'}`);
}

// Tự động xóa tin nhắn cũ hơn 3 ngày để giữ máy nhẹ
const CLEANUP_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000; // 3 ngày

function cleanupOldMessages() {
  const now = Date.now();
  let totalRemoved = 0;

  for (const threadId of Object.keys(conversationHistory)) {
    const before = conversationHistory[threadId].length;
    conversationHistory[threadId] = conversationHistory[threadId].filter(msg => {
      // Nếu tin nhắn không có timestamp (cũ), xóa luôn
      if (!msg.timestamp) return false;
      return (now - msg.timestamp) < CLEANUP_MAX_AGE_MS;
    });
    const removed = before - conversationHistory[threadId].length;
    totalRemoved += removed;

    // Xóa thread trống
    if (conversationHistory[threadId].length === 0) {
      delete conversationHistory[threadId];
    }
  }

  if (totalRemoved > 0) {
    saveHistory();
    logger.info(`[AI] 🧹 Auto-cleanup: Đã xóa ${totalRemoved} tin nhắn cũ hơn 3 ngày.`);
  }
}

// Chạy cleanup mỗi 6 giờ
setInterval(cleanupOldMessages, 6 * 60 * 60 * 1000);

// Convert history sang format Gemini (role: user/model)
function toGeminiHistory(history) {
  return history.map(msg => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }],
  }));
}

// Gửi và nhận reply từ Gemini
// Gửi và nhận reply từ Gemini (có hỗ trợ tự động fallback model nếu lỗi)
async function getAIResponse(senderName, userMessage, threadId, senderUid, threadName = null) {
  initThread(threadId);

  // Lấy thời gian hiện tại theo múi giờ
  const moment = require('moment-timezone');
  const now = moment().tz(settings.timezone || 'Asia/Ho_Chi_Minh');
  const solarDateStr = now.format('DD/MM/YYYY');
  const timeStr = now.format('HH:mm:ss');
  const dayOfWeek = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][now.day()];

  let lunarDateStr = 'Chưa rõ';
  try {
    const vnLunar = await import('@dqcai/vn-lunar');
    const l = vnLunar.getLunarDate(now.date(), now.month() + 1, now.year());
    const canChi = vnLunar.getYearCanChi(l.year);
    lunarDateStr = `${l.day}/${l.month}/${l.year} (${canChi})`;
  } catch (err) {
    logger.warn('[AI] Lỗi lấy ngày âm lịch: ' + err.message);
  }

  // Tên nhóm hiện tại
  let activeThreadName = threadName;
  let botName = settings.botName || 'ChickenBot';
  let hasCustomBotName = false;
  try {
    const groupsCfg = fs.readJsonSync(path.resolve(settings.paths.groups));
    if (groupsCfg.group_names && groupsCfg.group_names[threadId]) {
      activeThreadName = groupsCfg.group_names[threadId];
    }
    if (groupsCfg.bot_names && groupsCfg.bot_names[threadId]) {
      botName = groupsCfg.bot_names[threadId];
      hasCustomBotName = true;
    }
  } catch (e) {}
  if (!activeThreadName) {
    activeThreadName = 'Nhóm Chat';
  }

  const isMarulaGroup = activeThreadName.toLowerCase().includes('marula');

  // Xây dựng system instructions động
  let dynamicInstruction = personality.systemPrompt;
  
  if (hasCustomBotName) {
    // Thay thế linh hoạt các biệt danh mặc định sang biệt danh mới cấu hình theo nhóm
    dynamicInstruction = dynamicInstruction.replace(
      /Trong nhóm chat "Marula", bạn có biệt danh là "[^"]+"./g,
      `Trong nhóm chat này, bạn có biệt danh là "${botName}".`
    );
    dynamicInstruction = dynamicInstruction.replace(
      /gọi "sói xám tinh nghịch", hoặc "sói xám"/g,
      `gọi "${botName}"`
    );
    dynamicInstruction = dynamicInstruction.replace(
      /Hoàng Thịnh \/ Sói Xám Tinh Nghịch/g,
      `Hoàng Thịnh / ${botName}`
    );
    const defaultBotName = settings.botName || 'ChickenBot';
    dynamicInstruction = dynamicInstruction.split(defaultBotName).join(botName);
  }

  dynamicInstruction += `\n\n--- CẤU HÌNH TÊN BOT ---
- Tên/Biệt danh của bạn trong cuộc trò chuyện này là: "${botName}".
- Hãy tự xưng là "${botName}" và phản hồi khi người dùng gọi tên này.`;
  
  dynamicInstruction += `\n\n--- THÔNG TIN THỜI GIAN THỰC TẾ (BẮT BUỘC TUÂN THỦ) ---
- Hôm nay là: ${dayOfWeek}, ngày ${solarDateStr} (Dương lịch).
- Giờ hiện tại: ${timeStr} (GMT+7).
- Ngày Âm lịch hôm nay là: ngày ${lunarDateStr}.
- Khi người dùng hỏi về thời gian, ngày giờ hoặc lịch âm, bạn PHẢI dựa vào thông tin chính xác trên để trả lời.`;

  dynamicInstruction += `\n\n--- THÔNG TIN HỘI THOẠI HIỆN TẠI ---
- Bạn đang chat trong: "${activeThreadName}".
- Loại cuộc trò chuyện: ${activeThreadName === 'Cá nhân' ? 'Chat riêng/Direct Message với người dùng' : 'Nhóm chat công khai'}.`;

  if (!isMarulaGroup && activeThreadName !== 'Cá nhân') {
    dynamicInstruction += `\n- LƯU Ý QUAN TRỌNG: Đây KHÔNG PHẢI nhóm "Marula". Do đó:
  + Tuyệt đối KHÔNG sử dụng biệt danh "sói xám tinh nghịch" hay tự xưng là "sói xám" trong câu trả lời nếu không được gọi.
  + Tuyệt đối KHÔNG nhắc đến các thành viên nhóm Marula (như Thu Trang / cha mu hee, Thế Lộc, Yến, Hà, Mocha, Minh, Nhân) khi đang nói chuyện ở nhóm này, trừ khi người dùng chủ động hỏi về họ. Hãy cư xử như một trợ lý thông minh thân thiện bình thường cho nhóm "${activeThreadName}".`;
  }

  // Danh sách model fallback - CHỈ dùng 2.0 và lite (1500 RPD), KHÔNG dùng 2.5 (20 RPD)
  const modelsToTry = [
    'gemini-2.0-flash',
    'gemini-2.0-flash-lite',
  ];

  // Theo dõi model nào đã bị 429 cho từng key (để không bỏ qua key còn model khả dụng)
  const modelExhaustedMap = new Map(); // `${apiKey}::${modelId}` → true

  // Chuẩn hóa tên người gửi
  let ownerUids = ['100058418235036', '61575069118539'];
  try {
    const adminsCfg = fs.readJsonSync(path.resolve(settings.paths.admins));
    if (adminsCfg.owner) {
      ownerUids = Array.isArray(adminsCfg.owner) ? adminsCfg.owner.map(String) : [String(adminsCfg.owner)];
    }
  } catch (e) {}
  const nocNhaUid = '100049154145095';
  
  const isOwner = senderUid && ownerUids.includes(String(senderUid));
  const isThuTrang = senderUid && String(senderUid) === nocNhaUid;
  
  let cleanSenderName = senderName;
  if (isOwner) {
    cleanSenderName = 'Chủ nhân Đỗ Tuyên';
  } else if (isThuTrang) {
    cleanSenderName = 'cha mu hee (Thu Trang)';
  } else {
    const nameLower = (senderName || '').toLowerCase();
    if (nameLower.includes('tuyên') || nameLower.includes('tuyen')) {
      cleanSenderName = `Thành viên nhóm (Tên: ${senderName} - CHÚ Ý: Người này KHÔNG PHẢI chủ nhân Đỗ Tuyên)`;
    } else {
      cleanSenderName = senderName;
    }
  }

  const prompt = cleanSenderName ? `${cleanSenderName}: ${userMessage}` : userMessage;
  const maxHistory = settings.ai.maxHistoryLength || 10;
  let lastError = null;

  // === QUICK-REPLY: Chào hỏi thông thường → KHÔNG gọi API ===
  const quickReply = getQuickReply(userMessage, threadId);
  if (quickReply) {
    logger.info(`[AI] ⚡ Quick-reply (không tốn API): "${quickReply}"`);
    return quickReply;
  }

  // === VÒNG LẶP: Thử từng KEY × từng MODEL ===
  let nextIdx = currentKeyIndex;
  
  for (let keyAttempt = 0; keyAttempt < API_KEYS.length; keyAttempt++) {
    const { key: apiKey, idx: keyIdx } = getNextWorkingKey(nextIdx);
    const keyLabel = `...${apiKey.slice(-6)}`;
    const genAIClient = createGenAI(apiKey);
    let keyExhausted = false;

    for (const modelId of modelsToTry) {
      if (keyExhausted) break;

      // Rate limiter per-key: chờ nếu key này đang gọi quá nhanh
      if (!canKeyMakeRequest(apiKey)) {
        const waitMs = getKeyWaitTime(apiKey);
        logger.info(`[AI] ⏳ [Key ${keyLabel}] Rate limit nội bộ: chờ ${Math.round(waitMs / 1000)}s...`);
        await sleep(waitMs);
      }

      try {
        recordKeyRequest(apiKey);

        const model = genAIClient.getGenerativeModel({
          model: modelId,
          systemInstruction: dynamicInstruction,
          // Không dùng googleSearch → tiết kiệm quota, trả lời nhanh hơn
        });

        const history = conversationHistory[threadId].slice(-maxHistory * 2);

        const chat = model.startChat({
          history: toGeminiHistory(history),
          generationConfig: {
            maxOutputTokens: settings.ai.maxOutputTokens || 500,
            temperature: settings.ai.temperature || 0.85,
          },
        });

        const result = await chat.sendMessage(prompt);
        const response = result.response.text();

        if (response) {
          // Ghi nhận API call của Gemini
          statsTracker.recordApiCall('gemini');

          // Lưu lịch sử
          const ts = Date.now();
          conversationHistory[threadId].push(
            { role: 'user', content: prompt, timestamp: ts },
            { role: 'assistant', content: response, timestamp: ts }
          );

          // Trim lịch sử nếu quá dài
          if (conversationHistory[threadId].length > maxHistory * 4) {
            conversationHistory[threadId] = conversationHistory[threadId].slice(-maxHistory * 2);
          }

          saveHistory();
          logger.info(`[AI] ✅ [Key ${keyLabel}][${modelId}] Reply: "${response.slice(0, 60)}..."`);
          return response;
        }
      } catch (e) {
        lastError = e;
        const errMsg = e.message || '';

        // Nếu bị 429/quota exhausted → phân biệt RPD (hết ngày) vs RPM (hết phút)
        if (errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('Too Many Requests')) {
          // Log full error để debug
          const fullErr = JSON.stringify(e?.errorDetails || e?.message || e, null, 0).slice(0, 300);
          logger.warn(`[AI] ⚠️ [Key ${keyLabel}][${modelId}] 429 raw: ${fullErr}`);

          // RPM (per-minute) = tạm thời, chỉ wait 60s, KHÔNG mark exhausted
          const isRPM = errMsg.includes('per_minute') || errMsg.includes('Rate limit') || errMsg.includes('RATE_LIMIT') || errMsg.includes('perMinute') || errMsg.includes('minutely');
          if (isRPM) {
            logger.warn(`[AI] ⏳ [Key ${keyLabel}][${modelId}] RPM limit - chờ 60s rồi thử lại...`);
            await sleep(60000);
            continue; // thử lại cùng model, cùng key
          }

          // RPD (per-day) = hết quota ngày → đánh dấu exhausted
          const exhaustKey = `${apiKey}::${modelId}`;
          modelExhaustedMap.set(exhaustKey, true);
          logger.warn(`[AI] ⚠️ [Key ${keyLabel}][${modelId}] Quota ngày hết! (${keyAttempt + 1}/${API_KEYS.length}) → Thử model tiếp...`);

          // Kiểm tra xem tất cả model của key này đã hết chưa
          const allModelsExhausted = modelsToTry.every(m => modelExhaustedMap.get(`${apiKey}::${m}`));
          if (allModelsExhausted) {
            logger.warn(`[AI] 🔑 Key ${keyLabel} đã hết quota toàn bộ model! Đánh dấu exhaust.`);
            markKeyExhausted(apiKey);
            nextIdx = (keyIdx + 1) % API_KEYS.length;
            keyExhausted = true;
            break; // Thoát vòng model, chuyển sang key tiếp
          }
          // Còn model khác → tiếp tục thử model tiếp
          continue;
        }

        logger.warn(`[AI] ⚠️ [Key ${keyLabel}][${modelId}] Lỗi: ${errMsg}. Thử model tiếp...`);
      }
    } // end model loop
  } // end key loop

  // Nếu tất cả Gemini key × model đều lỗi → thử Groq fallback
  logger.warn('[AI] 🔄 Tất cả Gemini key hết quota. Thử Groq fallback...');
  try {
    const groqReply = await getGroqResponse(
      personality.systemPrompt,
      conversationHistory[threadId] || [],
      prompt
    );
    if (groqReply) {
      // Lưu vào lịch sử hội thoại
      const ts = Date.now();
      if (!conversationHistory[threadId]) conversationHistory[threadId] = [];
      conversationHistory[threadId].push(
        { role: 'user', content: prompt, timestamp: ts },
        { role: 'assistant', content: groqReply, timestamp: ts }
      );
      saveHistory();
      return groqReply;
    }
  } catch (e) {
    logger.error('[AI] ❌ Groq fallback cũng lỗi: ' + e.message);
  }

  // Tất cả đều thất bại
  if (lastError) {
    const msg = lastError.message || '';
    if (msg.includes('API_KEY_INVALID') || msg.includes('401')) {
      logger.error('[AI] ❌ GEMINI_API_KEY sai! Kiểm tra file .env');
      logger.error('[AI] 👉 Lấy key miễn phí: https://aistudio.google.com/app/apikey');
    } else if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
      logger.warn(`[AI] ⚠️ Tất cả ${API_KEYS.length} Gemini key + Groq đều hết quota!`);
    } else {
      logger.error('[AI] Lỗi toàn bộ AI API: ' + msg);
    }
  }

  const msgs = personality.errorMessages;
  return msgs[Math.floor(Math.random() * msgs.length)];
}

loadHistory();
cleanupOldMessages(); // Dọn dẹp ngay khi khởi động

module.exports = { getAIResponse, clearHistory, loadHistory };
