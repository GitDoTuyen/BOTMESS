// ============================================
//   TOOLS/TEST-BOT.JS
//   Test toàn bộ bot: AI, Browser, Screenshot
//   Chạy: node tools/test-bot.js
// ============================================

require('dotenv').config();
const puppeteer = require('puppeteer-core');
const fs = require('fs-extra');
const path = require('path');
const { getAIResponse } = require('../core/ai');

const BROWSER_PATHS = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];
function findBrowser() {
  for (const p of BROWSER_PATHS) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

async function main() {
  console.log('\n🧪 ===== AUTOBOT247 TEST =====\n');

  // ─── TEST 1: File config ───
  console.log('📁 [1/4] Kiểm tra file cấu hình...');
  const checks = [
    './data/appstate.json',
    './config/settings.js',
    './config/personality.js',
    './config/admins.json',
    './config/groups.json',
    './.env',
  ];
  let allOk = true;
  for (const f of checks) {
    const exists = fs.existsSync(f);
    console.log(`   ${exists ? '✅' : '❌'} ${f}`);
    if (!exists) allOk = false;
  }

  // ─── TEST 2: Gemini AI ───
  console.log('\n🤖 [2/4] Test Gemini AI...');
  try {
    const reply = await getAIResponse('TestUser', 'Xin chào! Bạn là ai?', 'test_thread');
    if (reply && !reply.includes('bảo trì') && !reply.includes('sự cố')) {
      console.log('   ✅ Gemini AI hoạt động!');
      console.log(`   💬 Reply mẫu: "${reply.slice(0, 100)}"`);
    } else if (reply) {
      console.log('   ⚠️  Gemini AI trả về câu trả lời lỗi/fallback: ' + reply);
    } else {
      console.log('   ❌ Gemini AI không trả về response!');
    }
  } catch (e) {
    console.log('   ❌ Gemini AI lỗi: ' + e.message);
  }

  // ─── TEST 3: Browser + Facebook ───
  console.log('\n🌐 [3/4] Test Browser + Facebook login...');
  const browserPath = findBrowser();
  if (!browserPath) {
    console.log('   ❌ Không tìm thấy Edge/Chrome!');
  } else {
    const isEdge = browserPath.toLowerCase().includes('edge');
    const userDataDir = isEdge
      ? process.env.LOCALAPPDATA + '\\Microsoft\\Edge\\User Data'
      : process.env.LOCALAPPDATA + '\\Google\\Chrome\\User Data';

    let browser2, page2;
    try {
      browser2 = await puppeteer.launch({
        executablePath: browserPath,
        headless: true,
        userDataDir,
        args: ['--no-sandbox', '--profile-directory=Default'],
        defaultViewport: { width: 1366, height: 768 },
      });
      page2 = await browser2.newPage();
      await page2.goto('https://www.facebook.com/messages/', {
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      });

      const url = page2.url();
      const loggedIn = !url.includes('/login') && !url.includes('checkpoint');

      if (loggedIn) {
        console.log('   ✅ Đăng nhập Facebook thành công!');
        console.log(`   🔗 URL: ${url.slice(0, 60)}...`);

        // Chụp screenshot
        const screenshotPath = path.resolve('./data/test-screenshot.png');
        await page2.screenshot({ path: screenshotPath, fullPage: false });
        console.log(`   📸 Screenshot: ${screenshotPath}`);

        // Đếm conversation items
        await page2.waitForTimeout ? await page2.waitForTimeout(2000) : await new Promise(r => setTimeout(r, 2000));
        const convCount = await page2.evaluate(() => {
          const items = document.querySelectorAll('[role="row"], [role="listitem"]');
          return items.length;
        });
        console.log(`   💬 DOM elements tìm thấy: ${convCount}`);
      } else {
        console.log('   ❌ Chưa đăng nhập Facebook!');
        console.log('   👉 Mở Edge > vào facebook.com > đăng nhập > đóng Edge > chạy lại bot');
      }

      await browser2.close();
    } catch (e) {
      console.log('   ❌ Browser lỗi: ' + e.message);
      try { await browser2?.close(); } catch (_) {}
    }
  }

  // ─── TEST 4: Kiểm tra bot process đang chạy ───
  console.log('\n⚙️  [4/4] Kiểm tra bot đang chạy...');
  const { execSync } = require('child_process');
  try {
    const out = execSync('tasklist /FI "IMAGENAME eq node.exe" /FO CSV /NH', { encoding: 'utf8' });
    const nodeProcs = out.trim().split('\n').filter(l => l.includes('node.exe'));
    if (nodeProcs.length > 1) {
      console.log(`   ✅ Có ${nodeProcs.length} Node.js process đang chạy (bot đang hoạt động)`);
    } else {
      console.log('   ⚠️  Chỉ có process test này, bot chưa được start riêng');
      console.log('   👉 Chạy: node bot.js');
    }
  } catch (_) {}

  console.log('\n🏁 ===== KẾT QUẢ TEST =====');
  console.log('Xem file ảnh tại: data/test-screenshot.png');
  console.log('Để chạy bot thật: node bot.js\n');

  process.exit(0);
}

main().catch(e => {
  console.error('❌ Test lỗi:', e.message);
  process.exit(1);
});
