// ============================================
//   CORE/GAME-MANAGER.JS
//   Mini-games cho nhóm:
//   - Đoán số: !doansố
//   - Bầu chọn: !vote Tiêu đề? A/B/C
// ============================================

const logger = require('./logger');

// Store game sessions theo threadId
const numberGames = new Map();  // threadId → { answer, hints, startedBy, startedAt }
const votePolls  = new Map();   // threadId → { title, options, votes, endAt, msgId }

let apiRef = null;
function setApi(api) { apiRef = api; }

// ─────────────────────────────────────────────
// ĐOÁN SỐ
// ─────────────────────────────────────────────

function startNumberGame(threadId, starterName) {
  if (numberGames.has(threadId)) {
    return { success: false, message: '🎮 Đang có game đoán số rồi! Đoán đi: /guess [số]' };
  }
  const answer = Math.floor(Math.random() * 100) + 1;
  numberGames.set(threadId, {
    answer,
    attempts: 0,
    startedBy: starterName,
    startedAt: Date.now(),
  });
  logger.info(`[Game] Thread ${threadId} bắt đầu đoán số. Đáp án: ${answer}`);
  return {
    success: true,
    message:
      `🎲 *Game Đoán Số bắt đầu!*\n\n` +
      `${starterName} đã khởi động game!\n` +
      `Mình đang nghĩ đến một số từ 1 đến 100...\n\n` +
      `👉 Dùng lệnh: *!guess [số]* để đoán\n` +
      `Ví dụ: !guess 50\n\n` +
      `🏆 Ai đoán đúng là thắng!`,
  };
}

function guessNumber(threadId, guesserName, guessStr) {
  const game = numberGames.get(threadId);
  if (!game) return { success: false, message: '❌ Chưa có game đoán số nào. Dùng !doansố để bắt đầu!' };

  const guess = parseInt(guessStr);
  if (isNaN(guess) || guess < 1 || guess > 100) {
    return { success: false, message: '❌ Hãy đoán một số từ 1 đến 100 nhé!' };
  }

  game.attempts++;
  
  if (guess === game.answer) {
    numberGames.delete(threadId);
    return {
      success: true,
      correct: true,
      message:
        `🎉 *${guesserName} đoán đúng rồi!*\n\n` +
        `Đáp án là **${game.answer}**\n` +
        `Số lần đoán: ${game.attempts}\n\n` +
        `🏆 ${guesserName} thắng! Chúc mừng~ 🎊`,
    };
  }

  const diff = Math.abs(guess - game.answer);
  let hint;
  if (diff <= 3) hint = '🔥 Nóng bỏng tay rồi! Rất gần!';
  else if (diff <= 10) hint = '♨️ Ấm ấm rồi! Gần đúng!';
  else if (diff <= 25) hint = '❄️ Hơi lạnh... còn xa đấy';
  else hint = '🥶 Lạnh toát! Sai nhiều lắm!';

  const direction = guess < game.answer ? '⬆️ Cao hơn' : '⬇️ Thấp hơn';

  return {
    success: true,
    correct: false,
    message: `${guesserName} đoán **${guess}**... ❌ Sai!\n${direction} | ${hint}\n_(Lần thứ ${game.attempts})_`,
  };
}

function stopNumberGame(threadId) {
  const game = numberGames.get(threadId);
  if (!game) return '❌ Không có game đoán số nào đang chạy.';
  numberGames.delete(threadId);
  return `🛑 Game đoán số đã dừng. Đáp án là **${game.answer}**.`;
}

// ─────────────────────────────────────────────
// BẦU CHỌN (VOTE)
// ─────────────────────────────────────────────

// Input: "Đi ăn đâu? Lẩu/BBQ/Hải sản"
// hoặc:  "Đi ăn đâu? Lẩu, BBQ, Hải sản"
function startVote(threadId, starterName, rawInput) {
  if (votePolls.has(threadId)) {
    return { success: false, message: '🗳️ Đang có cuộc bầu chọn rồi! Vote đi: !chon [số]' };
  }

  // Tách tiêu đề và các lựa chọn
  let title, optionStr;
  if (rawInput.includes('?')) {
    const parts = rawInput.split('?');
    title = parts[0].trim();
    optionStr = parts.slice(1).join('?').trim();
  } else {
    const firstSlash = rawInput.indexOf('/');
    const firstComma = rawInput.indexOf(',');
    const sep = firstSlash !== -1 ? firstSlash : firstComma;
    if (sep === -1) return { success: false, message: '❌ Định dạng sai!\nVí dụ: !vote Đi ăn đâu? Lẩu/BBQ/Hải sản' };
    const lastSpaceBeforeSep = rawInput.lastIndexOf(' ', sep);
    title = rawInput.slice(0, lastSpaceBeforeSep).trim();
    optionStr = rawInput.slice(lastSpaceBeforeSep).trim();
  }

  const options = optionStr.split(/[/,]/).map(o => o.trim()).filter(o => o.length > 0);
  if (options.length < 2) return { success: false, message: '❌ Cần ít nhất 2 lựa chọn!\nVí dụ: !vote Ăn gì? Phở/Bún/Cơm' };
  if (options.length > 8) return { success: false, message: '❌ Tối đa 8 lựa chọn thôi!' };

  const VOTE_DURATION_MS = 60 * 1000; // 60 giây
  const poll = {
    title: title || 'Bầu chọn',
    options,
    votes: {}, // uid → optionIndex
    startedBy: starterName,
    endAt: Date.now() + VOTE_DURATION_MS,
    threadId,
  };
  votePolls.set(threadId, poll);

  // Auto-close sau 60s
  setTimeout(() => closePoll(threadId), VOTE_DURATION_MS);

  const nums = ['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣'];
  let msg = `🗳️ *Bầu chọn: ${poll.title}*\n\n`;
  options.forEach((opt, i) => { msg += `${nums[i]} ${opt}\n`; });
  msg += `\n👉 Vote bằng: *!chon [số]*\nVí dụ: !chon 1\n⏱️ Kết thúc sau 60 giây!`;

  return { success: true, message: msg };
}

function castVote(threadId, userId, userName, choiceStr) {
  const poll = votePolls.get(threadId);
  if (!poll) return { success: false, message: '❌ Không có cuộc bầu chọn nào đang diễn ra.' };

  const choice = parseInt(choiceStr);
  if (isNaN(choice) || choice < 1 || choice > poll.options.length) {
    return { success: false, message: `❌ Hãy chọn từ 1 đến ${poll.options.length}!` };
  }

  const alreadyVoted = poll.votes[userId] !== undefined;
  poll.votes[userId] = { choice: choice - 1, name: userName };

  return {
    success: true,
    message: alreadyVoted
      ? `🔄 ${userName} đã đổi vote sang **${poll.options[choice - 1]}**`
      : `✅ ${userName} đã vote cho **${poll.options[choice - 1]}**`,
  };
}

async function closePoll(threadId) {
  const poll = votePolls.get(threadId);
  if (!poll) return;
  votePolls.delete(threadId);

  const counts = new Array(poll.options.length).fill(0);
  for (const v of Object.values(poll.votes)) { counts[v.choice]++; }
  const total = counts.reduce((a, b) => a + b, 0);
  const maxVotes = Math.max(...counts);
  const winners = poll.options.filter((_, i) => counts[i] === maxVotes);
  const nums = ['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣'];

  let msg = `🏁 *Kết quả bầu chọn: ${poll.title}*\n\n`;
  poll.options.forEach((opt, i) => {
    const pct = total > 0 ? Math.round(counts[i] / total * 100) : 0;
    const bar = '█'.repeat(Math.round(pct / 10)) + '░'.repeat(10 - Math.round(pct / 10));
    const isWinner = counts[i] === maxVotes && total > 0;
    msg += `${nums[i]} ${opt}: ${counts[i]} vote (${pct}%) ${bar}${isWinner ? ' 🏆' : ''}\n`;
  });
  msg += `\nTổng: ${total} người vote`;
  if (total === 0) msg += '\n😅 Không ai vote cả!';
  else msg += `\n🏆 Chiến thắng: *${winners.join(', ')}*`;

  if (apiRef && total >= 0) {
    try {
      await new Promise((resolve, reject) =>
        apiRef.sendMessage(msg, threadId, err => err ? reject(err) : resolve())
      );
    } catch (e) {
      logger.error('[Game] Lỗi gửi kết quả vote: ' + e.message);
    }
  }
  logger.info(`[Game] Poll "${poll.title}" ở thread ${threadId} kết thúc.`);
}

module.exports = {
  setApi,
  startNumberGame, guessNumber, stopNumberGame,
  startVote, castVote,
  numberGames, votePolls,
};
