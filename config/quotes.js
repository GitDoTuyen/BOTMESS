// ============================================
//   CONFIG/QUOTES.JS
//   Câu quote ngẫu nhiên gửi mỗi sáng
// ============================================

const morningQuotes = [
  '☀️ "Ngày mới bắt đầu bằng một tách cà phê và một tinh thần mạnh mẽ!" ☕',
  '🚀 "Hôm nay mình sẽ làm được những điều vĩ đại... hoặc ít nhất là không ngủ quên!" 😴',
  '💪 "Mỗi ngày là một cơ hội mới để trở thành phiên bản tốt hơn của hôm qua!"',
  '🌟 "Thành công không nằm ở điểm kết thúc, mà ở hành trình bạn bước đi mỗi ngày!"',
  '😂 "Khó khăn là bài tập gym của cuộc đời — đau thật nhưng sau đó cơ bắp to hơn!"',
  '🎯 "Đừng so sánh hành trình của bạn với người khác. GPS của mỗi người khác nhau mà!"',
  '🌈 "Hôm nay trời nắng hay mưa thì cũng phải ăn sáng đã rồi tính tiếp!" 🍜',
  '🦋 "Nhộng không chịu thay đổi thì mãi mãi không thành bướm. Cố lên nào!"',
  '⚡ "Năng lượng của bạn hôm nay quyết định thành quả ngày mai. Nạp điện vào đi!"',
  '🎪 "Cuộc sống là một gánh xiếc — hãy vừa biểu diễn vừa tận hưởng!"',
  '🏆 "Người thắng không phải người không bao giờ ngã, mà là người đứng dậy nhiều hơn số lần ngã!"',
  '🍀 "Cơ hội không gõ cửa hai lần... nhưng pizza thì gõ đến khi mở cửa!" 🍕',
  '💡 "Một ý tưởng nhỏ được thực hiện tốt hơn nghìn ý tưởng lớn chỉ nằm trong đầu!"',
  '🌊 "Sóng lớn hay sóng nhỏ thì cũng phải lướt. Grab ván lên thôi nào!"',
  '🎵 "Hôm nay hãy sống như bài nhạc yêu thích — hết mình và không lỗi nhịp!"',
  '🦁 "Mỗi buổi sáng con sư tử và con linh dương đều thức dậy để chạy... Quan trọng là mày chạy chưa?"',
  '✨ "Đừng đếm những ngày đã qua, hãy làm cho những ngày đó đáng được đếm!"',
  '🎮 "Cuộc đời giống game — không có save file nên đừng lãng phí mạng nhé!"',
  '🌺 "Hôm nay là ngày tuyệt vời nhất trong năm... vì những ngày còn lại chưa đến!"',
  '🔥 "Cháy hết mình hôm nay để ngày mai có lý do tự hào nhìn lại!"',
];

function getRandomQuote() {
  return morningQuotes[Math.floor(Math.random() * morningQuotes.length)];
}

module.exports = { morningQuotes, getRandomQuote };
