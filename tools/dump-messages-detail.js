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
    
    const data = await page.evaluate(() => {
      function isRecent(timeStr) {
        if (!timeStr) return false;
        const lower = timeStr.toLowerCase();
        if (lower.includes('ngày') || lower.includes('thg') || lower.includes('/') || lower.match(/[a-z]{3}/)) {
          return false;
        }
        const parts = timeStr.trim().split(':');
        if (parts.length < 2) return false;
        const msgHour = parseInt(parts[0], 10);
        const msgMin = parseInt(parts[1], 10);
        if (isNaN(msgHour) || isNaN(msgMin)) return false;

        const now = new Date();
        const nowHour = now.getHours();
        const nowMin = now.getMinutes();

        const msgTotal = msgHour * 60 + msgMin;
        const nowTotal = nowHour * 60 + nowMin;

        let diff = nowTotal - msgTotal;
        if (diff < 0) {
          diff += 24 * 60;
        }
        return diff <= 3;
      }

      const nodes = document.querySelectorAll('div[aria-roledescription="tin nhắn"], div[aria-roledescription="message"], div[data-scope="messages_table"]');
      return Array.from(nodes).map(n => {
        const label = n.getAttribute('aria-label') || '';
        const text = n.innerText || '';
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
        return {
          msgId: n.getAttribute('data-message-id'),
          label,
          senderName,
          msgText,
          msgTime,
          isRecent: isRecent(msgTime),
          offsetTop: n.offsetTop
        };
      });
    });
    console.log(JSON.stringify(data, null, 2));
    browser.disconnect();
  } catch (e) {
    console.error(e);
  }
})();
