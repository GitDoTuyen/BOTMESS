// ============================================
//   CORE/KEYWORD-MANAGER.JS
//   Keyword auto-reply: !setkw / !dkw / !listkw
// ============================================

const fs = require('fs-extra');
const path = require('path');
const logger = require('./logger');

const KW_PATH = path.resolve('./data/keywords.json');

function load() {
  try { if (fs.existsSync(KW_PATH)) return fs.readJsonSync(KW_PATH); } catch (e) {}
  return {};
}
function save(d) {
  try { fs.ensureDirSync(path.dirname(KW_PATH)); fs.writeJsonSync(KW_PATH, d, { spaces: 2 }); } catch (e) {}
}

// Thêm keyword: !setkw [keyword] → [reply]
// Ví dụ: !setkw pizza → Cần pizza thì gọi 1800-PIZZA nha!
function setKeyword(threadId, raw) {
  const sep = raw.indexOf('→');
  if (sep === -1) return '❌ Định dạng: !setkw [keyword] → [reply]\nVí dụ: !setkw pizza → Gọi 1800-PIZZA nha!';
  const keyword = raw.slice(0, sep).trim().toLowerCase();
  const reply = raw.slice(sep + 1).trim();
  if (!keyword || !reply) return '❌ Keyword và reply không được để trống!';

  const data = load();
  if (!data[threadId]) data[threadId] = {};
  data[threadId][keyword] = reply;
  save(data);
  return `✅ Đã lưu keyword:\n"${keyword}" → "${reply}"`;
}

// Xóa keyword
function deleteKeyword(threadId, keyword) {
  const data = load();
  if (!data[threadId] || !data[threadId][keyword.toLowerCase()]) {
    return `❌ Không tìm thấy keyword "${keyword}".`;
  }
  delete data[threadId][keyword.toLowerCase()];
  save(data);
  return `✅ Đã xóa keyword "${keyword}".`;
}

// Xem danh sách
function listKeywords(threadId) {
  const data = load();
  const kws = data[threadId] || {};
  const entries = Object.entries(kws);
  if (!entries.length) return '📋 Chưa có keyword nào.\nDùng: !setkw [từ] → [trả lời]';
  let msg = `📋 *Danh sách keyword (${entries.length}):*\n\n`;
  entries.forEach(([k, v], i) => { msg += `${i + 1}. "${k}" → "${v}"\n`; });
  return msg;
}

// Kiểm tra tin nhắn có khớp keyword không
function matchKeyword(threadId, text) {
  const data = load();
  const kws = data[threadId] || {};
  const lower = text.toLowerCase();
  for (const [kw, reply] of Object.entries(kws)) {
    if (lower.includes(kw)) return reply;
  }
  return null;
}

module.exports = { setKeyword, deleteKeyword, listKeywords, matchKeyword };
