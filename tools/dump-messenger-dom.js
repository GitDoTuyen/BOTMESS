// tools/dump-messenger-dom.js — Dumps the DOM structure of facebook.com/messages/
const puppeteer = require('puppeteer-core');
const fs = require('fs-extra');
const path = require('path');

const browserPath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const userDataDir = process.env.LOCALAPPDATA + '\\Microsoft\\Edge\\User Data';

(async () => {
  console.log('🔄 Đang khởi động Edge để xem cấu trúc Messenger...');
  
  const browser = await puppeteer.launch({
    executablePath: browserPath,
    headless: false, // Chạy headful để đảm bảo login load đầy đủ
    defaultViewport: { width: 1366, height: 768 },
    userDataDir,
    args: ['--no-sandbox', '--profile-directory=Default'],
  });

  const page = await browser.newPage();
  await page.setUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36 Edg/125.0.0.0'
  );

  console.log('🔄 Đang truy cập facebook.com/messages...');
  await page.goto('https://www.facebook.com/messages/', {
    waitUntil: 'networkidle2',
    timeout: 60000,
  });

  console.log('⏳ Đợi 10 giây để tin nhắn tải hết...');
  await new Promise(r => setTimeout(r, 10000));

  // Lấy HTML rút gọn của body để phân tích
  const bodyHtml = await page.evaluate(() => {
    // Trả về danh sách các element quan trọng và các thuộc tính của chúng
    const elements = [];
    
    // Tìm tất cả các element có text để phân tích cấu trúc tin nhắn
    // Ta tìm các thẻ div có chứa text và xem class/vị trí của chúng
    const divs = Array.from(document.querySelectorAll('div[dir="auto"], div[role="row"], div[role="listitem"], [aria-label]'));
    
    return divs.map(el => {
      const attrs = {};
      for (const attr of el.attributes) {
        attrs[attr.name] = attr.value;
      }
      return {
        tag: el.tagName,
        attrs: attrs,
        text: el.innerText ? el.innerText.slice(0, 100) : '',
        htmlSnippet: el.outerHTML.slice(0, 200)
      };
    });
  });

  await fs.ensureDir('data');
  await fs.writeJson('data/messenger-elements.json', bodyHtml, { spaces: 2 });
  console.log('✅ Đã lưu cấu trúc elements vào data/messenger-elements.json');

  // Chụp thêm screenshot để đối chiếu trực quan
  await page.screenshot({ path: 'data/messenger-live-screenshot.png' });
  console.log('📸 Đã chụp màn hình live tại data/messenger-live-screenshot.png');

  await browser.close();
  console.log('🏁 Xong!');
})().catch(e => {
  console.error('❌ Lỗi:', e.message);
});
