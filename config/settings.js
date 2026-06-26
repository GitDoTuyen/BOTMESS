// ============================================
//   CONFIG/SETTINGS.JS - CÀI ĐẶT CHUNG
//   Chỉnh sửa các giá trị dưới đây tùy ý
// ============================================

require('dotenv').config();

module.exports = {
  // --- THÔNG TIN BOT ---
  botName: process.env.BOT_NAME || 'Autobot247',
  ownerName: process.env.OWNER_NAME || 'DoTuyen',
  timezone: process.env.TIMEZONE || 'Asia/Ho_Chi_Minh', // GMT+7

  // --- LỊCH NGỦ/THỨC (24h, GMT+7) ---
  schedule: {
    sleepHour: parseInt(process.env.SLEEP_HOUR) || 2,     // 2:00 AM
    sleepMinute: parseInt(process.env.SLEEP_MINUTE) || 0,
    wakeHour: parseInt(process.env.WAKE_HOUR) || 6,       // 6:00 AM
    wakeMinute: parseInt(process.env.WAKE_MINUTE) || 0,
  },

  // --- ANTI-BAN: ĐỘ TRỄ REPLY ---
  delay: {
    minMs: parseInt(process.env.MIN_DELAY_MS) || 2000,    // Tối thiểu 2 giây
    maxMs: parseInt(process.env.MAX_DELAY_MS) || 8000,    // Tối đa 8 giây
    typingMs: 800,                                         // Giả lập đang nhập
  },

  // --- ANTI-BAN: GIỚI HẠN TỐC ĐỘ ---
  rateLimit: {
    maxRepliesPerHour: parseInt(process.env.MAX_REPLIES_PER_HOUR) || 50,
    cooldownThreshold: parseInt(process.env.COOLDOWN_THRESHOLD) || 20,
    cooldownDurationMs: parseInt(process.env.COOLDOWN_DURATION_MS) || 300000, // 5 phút
    sessionRotationHours: parseInt(process.env.SESSION_ROTATION_HOURS) || 6,
  },

  // --- AI SETTINGS ---
  ai: {
    model: 'grok-3-mini',         // Hoặc 'grok-3' (mạnh hơn, tốn token hơn)
    maxHistoryLength: 20,          // Số tin nhắn tối đa trong context
    maxOutputTokens: 1024,
    temperature: 0.8,              // Độ sáng tạo (0-1)
    responseLanguage: 'vi',        // 'vi' = Tiếng Việt
  },

  // --- BOT BEHAVIOR ---
  behavior: {
    replyToGroups: true,         // Reply trong nhóm
    replyToDMs: true,            // Reply trong inbox cá nhân
    ignoreOtherBots: true,       // Bỏ qua tin nhắn từ bot khác
    sendTypingIndicator: true,   // Gửi "đang nhập..." trước khi reply
    randomSkipChance: 0.02,      // 2% xác suất bỏ qua tin nhắn (humanlike)
  },

  // --- PATHS ---
  paths: {
    appstate: './data/appstate.json',
    blacklist: './data/blacklist.json',
    conversation: './data/conversation.json',
    stats: './data/stats.json',
    groups: './config/groups.json',
    admins: './config/admins.json',
    logsDir: './logs',
  }
};
