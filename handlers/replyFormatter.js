// ============================================
//   HANDLERS/REPLYFORMATTER.JS
//   Format câu trả lời trước khi gửi
// ============================================

const settings = require('../config/settings');

// Cắt ngắn nếu quá dài (Facebook giới hạn ~8000 ký tự)
function truncate(text, maxLen = 2000) {
  if (!text) return '';
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen) + '\n... [Tin nhắn bị cắt ngắn]';
}

// Tách tin nhắn dài thành nhiều phần
function splitMessage(text, maxLen = 2000) {
  if (text.length <= maxLen) return [text];
  const parts = [];
  while (text.length > 0) {
    parts.push(text.slice(0, maxLen));
    text = text.slice(maxLen);
  }
  return parts;
}

// Format reply cuối cùng
function formatReply(text) {
  if (!text) return '';
  // Xóa khoảng trắng thừa đầu/cuối
  text = text.trim();
  return text;
}

module.exports = { truncate, splitMessage, formatReply };
