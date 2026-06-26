const puppeteer = require('puppeteer-core');
(async () => {
  try {
    const browser = await puppeteer.connect({ browserURL: 'http://localhost:9222' });
    const pages = await browser.pages();
    const page = pages.find(p => p.url().includes('facebook.com'));
    if (!page) { console.log('No FB page found'); process.exit(0); }
    
    const logs = await page.evaluate(() => {
      const logs = [];
      const nodes = document.querySelectorAll('div[aria-roledescription="tin nhắn"], div[aria-roledescription="message"], div[data-scope="messages_table"]');
      const maxScan = Math.min(5, nodes.length);
      for (let idx = nodes.length - maxScan; idx < nodes.length; idx++) {
        const node = nodes[idx];
        const label = node.getAttribute('aria-label') || '';
        const text = node.innerText || '';
        const match = label.match(/^(?:Lúc|At)\s+([^,]+),\s+([^:]+):\s+(.+)$/i);
        let senderName = 'Unknown';
        let msgText = text;
        let msgTime = '';
        if (match) {
          msgTime = match[1].trim();
          senderName = match[2].trim();
          msgText = match[3].trim();
        } else {
          const fallbackMatch = label.match(/^(?:Lúc|At)\s+([^,]+),\s+([^:]+)$/i);
          if (fallbackMatch) {
            msgTime = fallbackMatch[1].trim();
            senderName = fallbackMatch[2].trim();
          }
        }
        const msgId = node.getAttribute('data-message-id') || (senderName + '_' + msgText.slice(0, 20) + '_' + node.offsetTop);
        
        const isFromSelf = senderName === 'Bạn' || senderName === 'You';
        
        let isGroup = false;
        const activeLink = document.querySelector('a[role="link"][tabindex="0"][aria-label*="Nhóm"]');
        if (activeLink) isGroup = true;

        logs.push({
          msgId, senderName, msgText, msgTime, isFromSelf, isGroup
        });
      }
      return logs;
    });
    
    console.log(JSON.stringify(logs, null, 2));
    browser.disconnect();
  } catch (e) {
    console.error(e);
  }
})();
