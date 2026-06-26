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
    
    // Evaluate debugging script in the page
    const result = await page.evaluate(() => {
      try {
        const info = {};
        info.hasOnNewMsg = typeof window.__onNewMsg__ === 'function';
        info.hasScanMessages = typeof scanMessages === 'function';
        
        // Let's print out what global variables are defined
        info.globalVars = Object.keys(window).filter(k => k.includes('scan') || k.includes('Msg') || k.includes('FIBER'));
        
        // Let's run querySelector to see if message nodes exist
        const nodes = document.querySelectorAll('div[aria-roledescription="tin nhắn"], div[aria-roledescription="message"], div[data-scope="messages_table"]');
        info.nodeCount = nodes.length;
        
        // Let's run scanMessages manually if it's accessible or test the DOM
        return info;
      } catch (err) {
        return { error: err.message, stack: err.stack };
      }
    });
    
    console.log('Result:', JSON.stringify(result, null, 2));
    browser.disconnect();
  } catch (e) {
    console.error('Connection error:', e);
  }
})();
