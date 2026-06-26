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
    
    console.log('Finding input box...');
    const selectors = [
      'div[contenteditable="true"][aria-label]',
      'div[contenteditable="true"][role="textbox"]',
      'div[contenteditable="true"]',
    ];
    let input = null;
    let foundSel = '';
    for (const sel of selectors) {
      input = await page.$(sel);
      if (input) {
        foundSel = sel;
        break;
      }
    }
    
    if (!input) {
      console.log('Input box not found!');
      browser.disconnect();
      return;
    }
    console.log('Found input box using selector:', foundSel);
    
    console.log('Clicking input box...');
    await input.click();
    console.log('Clicked input box successfully.');
    
    console.log('Evaluating focus and execCommand...');
    await page.evaluate((el) => {
      el.focus();
      document.execCommand('selectAll', false, null);
      document.execCommand('delete', false, null);
      document.execCommand('insertText', false, 'Hello from test script!');
    }, input);
    console.log('execCommand evaluated successfully.');
    
    console.log('Pressing Enter to send...');
    await page.keyboard.press('Enter');
    console.log('Enter pressed successfully.');
    
    browser.disconnect();
  } catch (e) {
    console.error('Error during send reply test:', e);
  }
})();
