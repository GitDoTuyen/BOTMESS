// ============================================
//   CORE/ANTIBAN.JS - HỆ THỐNG CHỐNG BAN
// ============================================

const settings = require('../config/settings');
const logger = require('./logger');

class AntiBan {
  constructor() {
    this.replyCount = 0;
    this.hourlyResetTime = Date.now();
    this.recentMessages = [];
    this.isCooldown = false;
    this.cooldownTimer = null;

    // Reset đếm số reply mỗi giờ
    setInterval(() => {
      this.replyCount = 0;
      this.hourlyResetTime = Date.now();
      logger.info(`[AntiBan] Đã reset đếm reply. Giờ mới bắt đầu.`);
    }, 60 * 60 * 1000);
  }

  // Kiểm tra có được phép reply không
  canReply() {
    if (this.isCooldown) {
      logger.warn('[AntiBan] Đang trong cooldown, bỏ qua tin nhắn.');
      return false;
    }
    if (this.replyCount >= settings.rateLimit.maxRepliesPerHour) {
      logger.warn(`[AntiBan] Đã đạt giới hạn ${settings.rateLimit.maxRepliesPerHour} reply/giờ.`);
      return false;
    }
    // Random skip (2%) để giống người thật
    if (Math.random() < settings.behavior.randomSkipChance) {
      logger.info('[AntiBan] Random skip tin nhắn (humanlike behavior).');
      return false;
    }
    return true;
  }

  // Ghi nhận tin nhắn đến, kiểm tra flood
  recordIncoming() {
    const now = Date.now();
    this.recentMessages.push(now);
    // Chỉ giữ tin nhắn trong 1 phút gần nhất
    this.recentMessages = this.recentMessages.filter(t => now - t < 60000);

    if (this.recentMessages.length >= settings.rateLimit.cooldownThreshold && !this.isCooldown) {
      this.activateCooldown();
    }
  }

  // Kích hoạt cooldown
  activateCooldown() {
    this.isCooldown = true;
    const durationMin = Math.round(settings.rateLimit.cooldownDurationMs / 60000);
    logger.warn(`[AntiBan] 🔥 Flood detected! Cooldown ${durationMin} phút.`);

    if (this.cooldownTimer) clearTimeout(this.cooldownTimer);
    this.cooldownTimer = setTimeout(() => {
      this.isCooldown = false;
      this.recentMessages = [];
      logger.info('[AntiBan] ✅ Cooldown kết thúc, tiếp tục hoạt động.');
    }, settings.rateLimit.cooldownDurationMs);
  }

  // Lấy delay ngẫu nhiên (humanlike)
  getRandomDelay() {
    const min = settings.delay.minMs;
    const max = settings.delay.maxMs;
    const base = Math.floor(Math.random() * (max - min + 1)) + min;
    // Thêm jitter ±20%
    const jitter = base * 0.2 * (Math.random() * 2 - 1);
    return Math.round(base + jitter);
  }

  // Sleep trước khi reply
  async waitBeforeReply() {
    const delay = this.getRandomDelay();
    logger.info(`[AntiBan] Chờ ${delay}ms trước khi reply...`);
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  // Tăng đếm reply
  incrementReplyCount() {
    this.replyCount++;
    logger.info(`[AntiBan] Reply count: ${this.replyCount}/${settings.rateLimit.maxRepliesPerHour}`);
  }

  // Lấy thông tin trạng thái
  getStats() {
    return {
      replyCount: this.replyCount,
      maxPerHour: settings.rateLimit.maxRepliesPerHour,
      isCooldown: this.isCooldown,
      recentMsgCount: this.recentMessages.length,
    };
  }
}

module.exports = new AntiBan();
