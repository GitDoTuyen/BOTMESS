// ============================================
//   CORE/FUN-COMMANDS.JS
//   Lệnh vui: xúc xắc, lật xu, Magic 8-Ball, Trivia
// ============================================

const { getAIResponse } = require('./ai');

// ─── Xúc xắc ────────────────────────────────
function rollDice(sidesStr) {
  const sides = parseInt(sidesStr) || 6;
  if (sides < 2 || sides > 100) return '❌ Xúc xắc phải từ 2 đến 100 mặt!';
  const result = Math.floor(Math.random() * sides) + 1;
  const emojis = { 1:'1️⃣', 2:'2️⃣', 3:'3️⃣', 4:'4️⃣', 5:'5️⃣', 6:'6️⃣' };
  const display = sides === 6 && emojis[result] ? emojis[result] : `**${result}**`;
  return `🎲 Lăn xúc xắc ${sides} mặt...\n\nKết quả: ${display} / ${sides}`;
}

// ─── Lật xu ─────────────────────────────────
function flipCoin(requesterName) {
  const result = Math.random() < 0.5;
  const side = result ? 'Mặt ngửa 🌕' : 'Mặt sấp 🌑';
  return `🪙 ${requesterName} lật xu...\n\nKết quả: **${side}**`;
}

// ─── Magic 8-Ball ───────────────────────────
const MAGIC8_ANSWERS = [
  // Tích cực
  '✅ Chắc chắn rồi!', '✅ Đúng vậy!', '✅ Tất nhiên!', '✅ Không nghi ngờ gì!',
  '✅ Theo tao thì đúng!', '🔮 Dấu hiệu tốt lắm!', '🔮 Chắc chắn có!',
  // Trung lập
  '🤔 Hỏi lại sau đi...', '🤔 Không thể nói lúc này.', '🌫️ Hơi mờ nhạt, thử lại.',
  '🌫️ Tập trung rồi hỏi lại.', '🤷 Khó trả lời quá!',
  // Tiêu cực
  '❌ Đừng tính tới.', '❌ Theo quan điểm tao: Không.', '❌ Chắc là không rồi.',
  '❌ Triển vọng không tốt.', '❌ Rất đáng ngờ!', '💀 Tao thấy khó lắm.',
];

function magic8Ball(question) {
  if (!question || question.trim().length === 0) {
    return '🔮 Hỏi gì đi rồi tao mới trả lời được chứ! Ví dụ: !ask Tao có nên ngủ không?';
  }
  const answer = MAGIC8_ANSWERS[Math.floor(Math.random() * MAGIC8_ANSWERS.length)];
  return `🎱 *Magic 8-Ball*\n\n❓ "${question}"\n\n${answer}`;
}

// ─── Trivia (AI-powered) ─────────────────────
const triviaGames = new Map(); // threadId → { question, answer, startedAt }

async function startTrivia(threadId, categoryHint) {
  if (triviaGames.has(threadId)) {
    const g = triviaGames.get(threadId);
    return `❓ Vẫn còn câu hỏi chưa trả lời!\n\n"${g.question}"\n\n👉 Trả lời: !tra [đáp án]`;
  }

  const cat = categoryHint ? ` về chủ đề "${categoryHint}"` : ' ngẫu nhiên';
  const prompt = `Tạo 1 câu đố vui${cat} bằng tiếng Việt dạng trắc nghiệm A/B/C/D. Format bắt buộc (chính xác từng dòng):
QUESTION: [câu hỏi]
A: [lựa chọn A]
B: [lựa chọn B]
C: [lựa chọn C]
D: [lựa chọn D]
ANSWER: [chỉ ghi 1 chữ: A hoặc B hoặc C hoặc D]
Không giải thích thêm, chỉ trả về đúng format trên.`;

  try {
    const raw = await getAIResponse('System', prompt, 'trivia_' + threadId, 'bot', 'Trivia');
    const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
    const qLine = lines.find(l => l.startsWith('QUESTION:'));
    const aLine = lines.find(l => l.startsWith('A:'));
    const bLine = lines.find(l => l.startsWith('B:'));
    const cLine = lines.find(l => l.startsWith('C:'));
    const dLine = lines.find(l => l.startsWith('D:'));
    const ansLine = lines.find(l => l.startsWith('ANSWER:'));

    if (!qLine || !ansLine) throw new Error('Format lỗi');

    const question = qLine.replace('QUESTION:', '').trim();
    const answer = ansLine.replace('ANSWER:', '').trim().toUpperCase().charAt(0);

    triviaGames.set(threadId, { question, answer, startedAt: Date.now() });

    let msg = `❓ *Câu đố vui!*\n\n${question}\n\n`;
    if (aLine) msg += `🅰️ ${aLine.replace('A:', '').trim()}\n`;
    if (bLine) msg += `🅱️ ${bLine.replace('B:', '').trim()}\n`;
    if (cLine) msg += `🅲 ${cLine.replace('C:', '').trim()}\n`;
    if (dLine) msg += `🅳 ${dLine.replace('D:', '').trim()}\n`;
    msg += `\n👉 Trả lời: *!tra A* (hoặc B/C/D)`;
    return msg;
  } catch (e) {
    triviaGames.delete(threadId);
    return '❌ Không tạo được câu hỏi lúc này. Thử lại sau nhé!';
  }
}

function answerTrivia(threadId, answererName, choice) {
  const game = triviaGames.get(threadId);
  if (!game) return '❌ Chưa có câu đố nào! Dùng !trivia để bắt đầu.';

  const guess = (choice || '').trim().toUpperCase().charAt(0);
  if (!['A','B','C','D'].includes(guess)) return '❌ Trả lời A, B, C hoặc D thôi nha!';

  if (guess === game.answer) {
    triviaGames.delete(threadId);
    return `🎉 *${answererName} trả lời đúng rồi!*\n\nĐáp án đúng là: **${game.answer}** 🏆\n\nChúc mừng champion! 🥳`;
  } else {
    return `❌ ${answererName} đoán **${guess}** — Sai rồi! Thử lại đi! 😜`;
  }
}

function skipTrivia(threadId) {
  const game = triviaGames.get(threadId);
  if (!game) return '❌ Không có câu đố nào đang chạy.';
  triviaGames.delete(threadId);
  return `🛑 Bỏ qua câu đố.\nĐáp án đúng là: **${game.answer}**`;
}

module.exports = { rollDice, flipCoin, magic8Ball, startTrivia, answerTrivia, skipTrivia, triviaGames };
