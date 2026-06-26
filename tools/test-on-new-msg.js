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
    
    console.log('Sending mock !status command via window.__onNewMsg__...');
    await page.evaluate(() => {
      window.__onNewMsg__({
        senderName: 'Tuyên',
        senderUid: '100058418235036',
        text: '!status',
        threadUrl: window.location.href,
        msgId: 'test_msg_id_' + Date.now(),
        isGroup: false,
        activeLinkLabel: 'Tuyên',
        tags: [],
        innerHTML: 'test',
        debugElements: []
      });
    });
    console.log('Mock command sent. Check PM2 logs/activity.log to see if it was processed.');
    browser.disconnect();
  } catch (e) {
    console.error('Error:', e);
  }
})();
