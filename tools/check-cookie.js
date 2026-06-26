// ============================================
//   TOOLS/CHECK-COOKIE.JS
//   Kiểm tra cookie appstate hiện tại có đủ không
//   Chạy: node tools/check-cookie.js
// ============================================

const fs = require('fs-extra');
const path = require('path');

const appstatePath = path.resolve('./data/appstate.json');

try {
  const cookies = fs.readJsonSync(appstatePath);
  
  console.log('\n🔍 Kiểm tra Cookie Appstate\n');
  console.log(`📊 Tổng số cookie: ${cookies.length}`);
  
  const important = ['c_user', 'xs', 'fr', 'datr', 'sb', 'eai_'];
  
  console.log('\n🍪 Các cookie quan trọng:');
  for (const key of important) {
    const found = cookies.find(c => c.key === key);
    if (found) {
      console.log(`  ✅ ${key}: ${found.value.slice(0, 30)}...`);
    } else {
      console.log(`  ❌ ${key}: THIẾU!`);
    }
  }
  
  const hasEai = cookies.some(c => c.key && c.key.startsWith('eai_'));
  const hasXs = cookies.some(c => c.key === 'xs');
  const hasCUser = cookies.some(c => c.key === 'c_user');
  
  console.log('\n📋 Kết quả:');
  if (hasCUser && hasXs) {
    console.log('  ✅ Có đủ cookie cơ bản (c_user + xs)');
    if (hasEai) {
      console.log('  ✅ Có cookie eai_ (MQTT đầy đủ)');
      console.log('\n🚀 Cookie OK! Chạy: node bot.js');
    } else {
      console.log('  ⚠️  Thiếu cookie eai_ - MQTT có thể không kết nối được');
      console.log('\n💡 Hướng dẫn lấy cookie đầy đủ:');
      console.log('  1. Mở Chrome → F12 → Application → Cookies → facebook.com');
      console.log('  2. Tìm cookie bắt đầu bằng "eai_"');
      console.log('  3. Nếu không thấy: dùng extension "EditThisCookie" → Export All');
    }
  } else {
    console.log('  ❌ Thiếu cookie quan trọng!');
  }
  
} catch (e) {
  console.error('❌ Lỗi đọc appstate.json:', e.message);
}
