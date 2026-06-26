const puppeteer = require('puppeteer-core');

(async () => {
  try {
    const browser = await puppeteer.connect({ browserURL: 'http://localhost:9222' });
    const pages = await browser.pages();
    const page = pages.find(p => p.url().includes('facebook.com'));
    if (!page) {
      console.log('No FB page found');
      browser.disconnect();
      return;
    }
    
    console.log('Inserting a mock message element into the DOM...');
    await page.evaluate(() => {
      // Find the message container/table
      const container = document.querySelector('div[role="main"]') || document.body;
      
      const msgId = 'mock_msg_' + Date.now();
      const div = document.createElement('div');
      div.setAttribute('aria-roledescription', 'tin nhắn');
      div.setAttribute('aria-label', `Lúc ${new Date().getHours()}:${String(new Date().getMinutes()).padStart(2, '0')}, Đỗ Tuyên: !status`);
      div.setAttribute('data-message-id', msgId);
      div.innerText = '!status';
      
      container.appendChild(div);
      console.log('Inserted div with msgId:', msgId);
      
      // Cleanup after 3 seconds
      setTimeout(() => div.remove(), 3000);
    });
    
    console.log('Waiting 5 seconds to see if the bot processes the message...');
    await new Promise(r => setTimeout(r, 5000));
    browser.disconnect();
  } catch (e) {
    console.error('Error:', e);
  }
})();
