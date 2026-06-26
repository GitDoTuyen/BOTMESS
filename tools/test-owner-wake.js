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
    
    console.log('Sending mock !wake command from E2EE UID 61575069118539 via window.__onNewMsg__...');
    await page.evaluate(() => {
      window.__onNewMsg__({
        senderName: 'Tuyên',
        senderUid: '61575069118539',
        text: '!wake',
        threadUrl: window.location.href,
        msgId: 'test_wake_e2ee_' + Date.now(),
        isGroup: false,
        activeLinkLabel: 'Tuyên',
        tags: [],
        innerHTML: 'test',
        debugElements: []
      });
    });
    console.log('Mock command sent.');
    browser.disconnect();
  } catch (e) {
    console.error('Error:', e);
  }
})();
