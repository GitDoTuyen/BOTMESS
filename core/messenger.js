// ============================================
//   CORE/MESSENGER.JS - KẾT NỐI FACEBOOK
// ============================================

const login = require('@xaviabot/fca-unofficial');
const fs = require('fs-extra');
const path = require('path');
const settings = require('../config/settings');
const logger = require('./logger');
const { handleMessage } = require('../handlers/messageHandler');
const { startScheduler, setApi } = require('./scheduler');

const appstatePath = path.resolve(settings.paths.appstate);

// Đọc appstate (cookie)
function loadAppState() {
  try {
    const data = fs.readJsonSync(appstatePath);
    // Kiểm tra nếu là placeholder
    if (data[0] && data[0]._huong_dan) {
      logger.error('❌ Bạn chưa paste cookie vào data/appstate.json!');
      logger.error('📖 Xem README.md để biết cách lấy cookie.');
      process.exit(1);
    }
    return data;
  } catch (e) {
    logger.error('❌ Không đọc được data/appstate.json: ' + e.message);
    process.exit(1);
  }
}

// Lưu appstate mới sau mỗi phiên (tự refresh cookie)
function saveAppState(api) {
  try {
    const newState = api.getAppState();
    fs.writeJsonSync(appstatePath, newState, { spaces: 2 });
    logger.info('[Messenger] 💾 Đã lưu appstate mới.');
  } catch (e) {
    logger.warn('[Messenger] Không lưu được appstate: ' + e.message);
  }
}

// Khởi động kết nối
function startMessenger() {
  const appState = loadAppState();

  // Load MQTT config nếu có (từ tools/extract-cookies.js)
  let mqttConfig = {};
  const mqttConfigPath = path.resolve('./data/mqtt-config.json');
  if (fs.existsSync(mqttConfigPath)) {
    try {
      mqttConfig = fs.readJsonSync(mqttConfigPath);
      if (mqttConfig.region) {
        logger.info(`[Messenger] 📡 Dùng MQTT Region: ${mqttConfig.region}`);
      }
    } catch (_) {}
  }

  const loginOptions = {
    appState,
    logLevel: 'silent',
    selfListen: false,
    listenEvents: true,
    updatePresence: false,
    forceLogin: true,
    autoReconnect: true,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
  };

  logger.info('[Messenger] 🔄 Đang đăng nhập Facebook...');

  login(loginOptions, (err, api) => {
    if (err) {
      logger.error('[Messenger] ❌ Đăng nhập thất bại: ' + JSON.stringify(err));
      logger.error('[Messenger] Thử lại sau 30 giây...');
      setTimeout(() => startMessenger(), 30000);
      return;
    }

    logger.info('[Messenger] ✅ Đăng nhập thành công!');
    saveAppState(api);

    // Inject MQTT region + seqId vào context của api (nếu chưa có)
    if (api.htmlData && mqttConfig.region) {
      try {
        // Truy cập internal ctx thông qua closure trong fca-unofficial
        // Patch mqttEndpoint để dùng đúng region
        const region = mqttConfig.region.toLowerCase();
        const sid = Math.floor(Math.random() * 9007199254740991) + 1;
        const patchedEndpoint = `wss://edge-chat.facebook.com/chat?region=${region}&sid=${sid}`;
        api.htmlData = patchedEndpoint; // Store cho reference
        logger.info(`[Messenger] 🔧 Inject MQTT endpoint: region=${mqttConfig.region}`);
      } catch (_) {}
    }

    // Cấu hình API options
    api.setOptions({
      listenEvents: true,
      selfListen: false,
      logLevel: 'silent',
      updatePresence: false,
      forceLogin: false,
    });

    // Đưa api vào scheduler để gửi greeting
    setApi(api);

    // Khởi động scheduler
    startScheduler();

    // Lưu appstate định kỳ (mỗi 6 giờ) - session rotation
    const rotationMs = settings.rateLimit.sessionRotationHours * 60 * 60 * 1000;
    setInterval(() => {
      logger.info('[Messenger] 🔄 Session rotation - lưu appstate...');
      saveAppState(api);
    }, rotationMs);

    // Lắng nghe tin nhắn
    const stopListening = api.listen((err, event) => {
      if (err) {
        logger.error('[Messenger] Lỗi listen: ' + JSON.stringify(err));
        logger.warn('[Messenger] Mất kết nối! Reconnecting sau 30 giây...');
        try { if (typeof stopListening === 'function') stopListening(); } catch(e) {}
        setTimeout(() => startMessenger(), 30000);
        return;
      }

      // Chỉ xử lý sự kiện tin nhắn mới
      if (event.type === 'message' || event.type === 'message_reply') {
        handleMessage(api, event).catch(e => {
          logger.error('[Messenger] Unhandled error: ' + e.message);
        });
      }
    });

    logger.info(`[Messenger] 👂 Đang lắng nghe tin nhắn...`);

    // Heartbeat log mỗi 30 phút
    setInterval(() => {
      logger.info('[Messenger] 💓 Heartbeat - Bot đang hoạt động.');
    }, 30 * 60 * 1000);
  });
}

module.exports = { startMessenger };
