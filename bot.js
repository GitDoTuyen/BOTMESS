// ============================================
//   BOT.JS - ENTRY POINT CHÍNH
//   Chạy: node bot.js
// ============================================

require('dotenv').config();
const chalk = require('chalk');
const moment = require('moment-timezone');
const logger = require('./core/logger');
const { startMessenger } = require('./core/messenger');

// === BANNER ===
console.log(chalk.cyan(`
╔══════════════════════════════════════════╗
║                                          ║
║     🐔  CHICKENBOT  🐔                   ║
║     Facebook Messenger AI Bot            ║
║     Được tạo bởi: DoTuyen               ║
║                                          ║
╚══════════════════════════════════════════╝
`));

const now = moment().tz('Asia/Ho_Chi_Minh').format('HH:mm:ss DD/MM/YYYY');
console.log(chalk.yellow(`⏰ Khởi động lúc: ${now} (GMT+7)\n`));

// Kiểm tra GEMINI_API_KEY(S)
const apiKeys = process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || '';
if (!apiKeys || apiKeys === 'PASTE_GEMINI_API_KEY_HERE') {
  console.log(chalk.red('❌ Lỗi: Chưa cài GEMINI_API_KEYS trong file .env'));
  console.log(chalk.yellow('📖 Lấy API key MIỄN PHÍ tại: https://aistudio.google.com/app/apikey'));
  console.log(chalk.yellow('💡 Hỗ trợ nhiều key: GEMINI_API_KEYS=key1,key2,key3'));
  process.exit(1);
} else {
  const keyCount = apiKeys.split(',').filter(k => k.trim()).length;
  console.log(chalk.green(`🔑 Đã cài ${keyCount} API key(s). ${keyCount > 1 ? '🔄 Multi-key rotation: BẬT' : '⚠️  Nên thêm key dự phòng!'}`));
}

// Xử lý lỗi không bắt được
process.on('uncaughtException', (err) => {
  logger.error('💥 Uncaught Exception: ' + err.message);
  logger.error(err.stack);
});

process.on('unhandledRejection', (reason) => {
  logger.error('💥 Unhandled Rejection: ' + String(reason));
});

// Tắt bot sạch sẽ khi nhấn Ctrl+C
process.on('SIGINT', () => {
  console.log(chalk.yellow('\n\n👋 Đang tắt bot...'));
  logger.info('Bot dừng theo yêu cầu (SIGINT).');
  process.exit(0);
});

// Khởi động trực tiếp bằng Browser Mode
// (fca-unofficial không hoạt động do Facebook không cấp eai_ cookie cho account mới)
logger.info('🚀 Bắt đầu khởi động ChickenBot (Browser Mode)...');

const { startMessengerBrowser } = require('./core/messenger-browser');
startMessengerBrowser().then(() => {
  logger.info('✅ Browser Mode đang hoạt động!');
}).catch(e => {
  logger.error('❌ Lỗi khởi động: ' + e.message);
  logger.error(e.stack);
  process.exit(1);
});
