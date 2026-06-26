const puppeteer = require('puppeteer-core');
const fs = require('fs-extra');
const path = require('path');

const BROWSER_PATHS = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];

function findBrowser() {
  for (const p of BROWSER_PATHS) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function run() {
  const browserPath = findBrowser();
  if (!browserPath) return;

  const isEdge = browserPath.toLowerCase().includes('edge');
  const userDataDir = isEdge
    ? process.env.LOCALAPPDATA + '\\Microsoft\\Edge\\User Data'
    : process.env.LOCALAPPDATA + '\\Google\\Chrome\\User Data';

  const browser = await puppeteer.launch({
    executablePath: browserPath,
    headless: false,
    defaultViewport: { width: 1200, height: 800 },
    userDataDir,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--profile-directory=Default',
    ],
  });

  const pages = await browser.pages();
  const page = pages[0] || (await browser.newPage());
  await page.setBypassCSP(true);

  const url = 'https://www.facebook.com/messages/t/2060577258210279/';
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });

  await new Promise(r => setTimeout(r, 10000));

  const result = await page.evaluate(() => {
    // Let's find any message node first
    const msgNodes = document.querySelectorAll('div[aria-roledescription="tin nhắn"], div[aria-roledescription="message"]');
    if (msgNodes.length === 0) return { error: 'No message nodes found' };

    const target = msgNodes[msgNodes.length - 1]; // Let's take the last message node
    
    // We want to find a key where el[key].stateNode === el
    // Let's test on target and all its descendants
    const elements = [target, ...Array.from(target.querySelectorAll('*'))];
    
    const reports = [];

    for (const el of elements) {
      // Collect all keys from el, including non-enumerable and prototype keys
      const keys = [];
      let obj = el;
      while (obj && obj !== Object.prototype) {
        for (const k of Object.getOwnPropertyNames(obj)) {
          if (!keys.includes(k)) keys.push(k);
        }
        obj = Object.getPrototypeOf(obj);
      }

      for (const k of keys) {
        try {
          const val = el[k];
          if (val && typeof val === 'object' && val.stateNode === el) {
            // Found it!
            reports.push({
              found: true,
              tagName: el.tagName,
              className: el.className,
              keyName: k,
              valType: typeof val,
              valConstructor: val.constructor ? val.constructor.name : 'Unknown',
              keysOfVal: Object.keys(val).slice(0, 20)
            });
          }
        } catch (e) {
          // ignore property access errors
        }
      }
    }

    return {
      searchedElements: elements.length,
      reports: reports
    };
  });

  console.log('Fiber Key Search Result:', JSON.stringify(result, null, 2));
  await browser.close();
}

run().catch(console.error);
