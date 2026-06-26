// tools/test-parser.js
const fs = require('fs-extra');

async function test() {
  const elements = await fs.readJson('data/messenger-elements.json');
  console.log(`Loaded ${elements.length} elements.`);

  const messageNodes = elements.filter(el => {
    const attrs = el.attrs || {};
    const roledescription = attrs.aria_roledescription || attrs.roledescription || '';
    const scope = attrs.data_scope || attrs.scope || '';
    const label = attrs.aria_label || attrs.label || '';
    
    // We check if it matches message attributes
    return (
      (attrs.class && attrs.class.includes('x1n2onr6') && label.includes('Lúc')) ||
      attrs['aria-roledescription'] === 'tin nhắn' ||
      attrs['aria-roledescription'] === 'message' ||
      attrs['data-scope'] === 'messages_table'
    );
  });

  console.log(`Found ${messageNodes.length} message nodes.`);

  messageNodes.forEach((node, idx) => {
    const attrs = node.attrs || {};
    const label = attrs['aria-label'] || '';
    const text = node.text || '';
    
    // Parse using regex
    // e.g. "Lúc 23:51, Bố Đời: !status"
    const match = label.match(/^(?:Lúc|At)\s+[^,]+,\s+([^:]+):\s+(.+)$/i);
    let senderName = 'Unknown';
    let msgText = text;
    let isIncoming = true;

    if (match) {
      senderName = match[1].trim();
      msgText = match[2].trim();
    } else {
      // Fallback parse for labels like "Lúc 23:34, mocha"
      const fallbackMatch = label.match(/^(?:Lúc|At)\s+[^,]+,\s+([^:]+)$/i);
      if (fallbackMatch) {
        senderName = fallbackMatch[1].trim();
      }
    }

    if (senderName === 'Bạn' || senderName === 'You') {
      isIncoming = false;
    }

    console.log(`[${idx}] Raw label: "${label}"`);
    console.log(`    Parsed -> Sender: "${senderName}" | Msg: "${msgText}" | Incoming: ${isIncoming}`);
  });
}

test().catch(e => console.error(e));
