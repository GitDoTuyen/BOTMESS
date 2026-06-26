// tools/test-unread-scanner.js
const fs = require('fs-extra');

async function test() {
  const elements = await fs.readJson('data/messenger-elements.json');
  console.log(`Loaded ${elements.length} elements.`);

  const unreadThreads = [];

  elements.forEach(el => {
    if (el.attrs && el.attrs.role === 'row') {
      const text = el.text || '';
      // check if it is unread
      if (text.includes('Tin nhắn chưa đọc') || text.includes('Unread message')) {
        unreadThreads.push({
          text: text.replace(/\n/g, ' | '),
          html: el.htmlSnippet
        });
      }
    }
  });

  console.log(`Found ${unreadThreads.length} unread threads:`);
  unreadThreads.forEach((t, i) => {
    console.log(`[${i}] ${t.text}`);
  });
}

test().catch(e => console.error(e));
