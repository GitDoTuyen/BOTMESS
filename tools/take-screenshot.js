const puppeteer = require('puppeteer-core');
const path = require('path');

(async () => {
  try {
    const browser = await puppeteer.connect({ browserURL: 'http://localhost:9222' });
    const pages = await browser.pages();
    const page = pages.find(p => p.url().includes('facebook.com'));
    if (!page) {
      console.log('No Facebook page found open on port 9222');
      browser.disconnect();
      return;
    }
    console.log('Page URL:', page.url());
    console.log('Page Title:', await page.title());
    
    // Save screenshot
    const screenshotPath = 'C:\\Users\\dovan\\.gemini\\antigravity\\brain\\17b689a7-ece2-45f4-b8a8-62a95c86a62c\\current_state.png';
    await page.screenshot({ path: screenshotPath });
    console.log('Screenshot saved to:', screenshotPath);
    
    browser.disconnect();
  } catch (e) {
    console.error('Error:', e);
  }
})();
