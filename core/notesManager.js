// ============================================
//   CORE/NOTES-MANAGER.JS
//   Ghi chú theo nhóm: !note / !notes / !delnote
// ============================================

const fs = require('fs-extra');
const path = require('path');
const moment = require('moment-timezone');

const NOTES_PATH = path.resolve('./data/notes.json');
const TZ = 'Asia/Ho_Chi_Minh';

function load() {
  try { if (fs.existsSync(NOTES_PATH)) return fs.readJsonSync(NOTES_PATH); } catch (e) {}
  return {};
}
function save(d) {
  try { fs.ensureDirSync(path.dirname(NOTES_PATH)); fs.writeJsonSync(NOTES_PATH, d, { spaces: 2 }); } catch (e) {}
}

function addNote(threadId, content, authorName) {
  if (!content || !content.trim()) return '❌ Nội dung ghi chú không được để trống!';
  const data = load();
  if (!data[threadId]) data[threadId] = [];
  data[threadId].push({
    id: Date.now(),
    content: content.trim(),
    author: authorName,
    createdAt: moment().tz(TZ).format('HH:mm DD/MM/YYYY'),
  });
  save(data);
  return `📝 Đã lưu ghi chú #${data[threadId].length}:\n"${content.trim()}"`;
}

function listNotes(threadId) {
  const data = load();
  const notes = data[threadId] || [];
  if (!notes.length) return '📋 Chưa có ghi chú nào.\nDùng: !note [nội dung]';
  let msg = `📋 *Ghi chú nhóm (${notes.length}):*\n\n`;
  notes.forEach((n, i) => {
    msg += `${i + 1}. "${n.content}"\n   📌 ${n.author} — ${n.createdAt}\n\n`;
  });
  return msg.trim();
}

function deleteNote(threadId, indexStr) {
  const data = load();
  const notes = data[threadId] || [];
  const idx = parseInt(indexStr) - 1;
  if (isNaN(idx) || idx < 0 || idx >= notes.length) {
    return `❌ Số thứ tự không hợp lệ! Hiện có ${notes.length} ghi chú.`;
  }
  const deleted = notes.splice(idx, 1)[0];
  data[threadId] = notes;
  save(data);
  return `🗑️ Đã xóa ghi chú #${idx + 1}:\n"${deleted.content}"`;
}

function clearNotes(threadId) {
  const data = load();
  const count = (data[threadId] || []).length;
  data[threadId] = [];
  save(data);
  return `🗑️ Đã xóa toàn bộ ${count} ghi chú của nhóm.`;
}

module.exports = { addNote, listNotes, deleteNote, clearNotes };
