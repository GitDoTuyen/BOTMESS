const puppeteer = require('puppeteer-core');
(async () => {
  try {
    const browser = await puppeteer.connect({ browserURL: 'http://localhost:9222' });
    const pages = await browser.pages();
    const page = pages.find(p => p.url().includes('facebook.com'));
    if (!page) { console.log('No FB page found'); process.exit(0); }
    const data = await page.evaluate(() => {
      const nodes = document.querySelectorAll('div[aria-roledescription="tin nhắn"], div[aria-roledescription="message"], div[data-scope="messages_table"]');
      return Array.from(nodes).slice(-5).map(n => ({
        label: n.getAttribute('aria-label'),
        text: n.innerText
      }));
    });
    console.log(JSON.stringify(data, null, 2));
    browser.disconnect();
  } catch (e) {
    console.error(e);
  }
})();
