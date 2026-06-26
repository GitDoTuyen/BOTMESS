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
    
    console.log('Injecting counter into page context...');
    await page.evaluate(() => {
      window.__scanCounter__ = 0;
      // We cannot easily override scanMessages since it's in a closure,
      // but we can register a new MutationObserver or look at console logs.
      // Wait, let's see if we can check if the page's setInterval is still running.
      // Let's redefine scanMessages? No, we can't.
      // But we can check if the browser logs console messages when we mutate the DOM.
      // Let's add a dummy element to the DOM and see if MutationObserver triggers scanMessages.
      // Wait, we can also just run scanMessages manually via evaluating its logic.
    });
    
    // Let's check if we can log console messages from page.
    console.log('Monitoring page console for 5 seconds...');
    page.on('console', msg => {
      console.log('PAGE CONSOLE:', msg.text());
    });
    
    // Let's mutate the DOM to trigger MutationObserver
    await page.evaluate(() => {
      const div = document.createElement('div');
      div.id = 'trigger-mutation-test';
      document.body.appendChild(div);
      setTimeout(() => div.remove(), 1000);
    });
    
    await new Promise(r => setTimeout(r, 5000));
    browser.disconnect();
  } catch (e) {
    console.error(e);
  }
})();
