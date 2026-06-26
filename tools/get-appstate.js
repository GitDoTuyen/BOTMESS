// ============================================
//   TOOLS/GET-APPSTATE.JS
//   Lấy appstate từ email/password Facebook
//   Chạy: node tools/get-appstate.js
// ============================================

const login = require('fca-utils');
const fs = require('fs-extra');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise(r => rl.question(q, r));

function saveAndExit(api) {
  const appState = api.getAppState();
  const outPath = path.resolve('./data/appstate.json');
  fs.writeJsonSync(outPath, appState, { spaces: 2 });
  console.log('\n✅ Lấy appstate thành công!');
  console.log(`💾 Đã lưu vào: ${outPath}`);
  const uid = appState.find(c => c.key === 'c_user')?.value || 'N/A';
  console.log(`👤 UID: ${uid}`);
  console.log('\n🚀 Giờ chạy: node bot.js\n');
  rl.close();
  process.exit(0);
}

async function main() {
  console.log('\n🔐 Lấy Appstate từ Email/Password Facebook\n');
  console.log('⚠️  Dùng account PHỤ, không dùng account chính!\n');

  const email = await ask('📧 Email Facebook: ');
  const password = await ask('🔑 Password: ');

  console.log('\n⏳ Đang đăng nhập...\n');

  login({ email: email.trim(), password: password.trim() }, (err, api) => {
    if (err) {
      if (err.error === 'login-approval') {
        console.log('📱 Facebook yêu cầu xác nhận 2FA!');
        ask('🔑 Nhập mã OTP: ').then(code => {
          err.continue(code.trim(), (err2, api2) => {
            if (err2) { console.error('❌ OTP sai:', err2); rl.close(); return; }
            saveAndExit(api2);
          });
        });
        return;
      }
      console.error('❌ Lỗi đăng nhập:', JSON.stringify(err, null, 2));
      rl.close();
      return;
    }
    saveAndExit(api);
  });
}

main();
