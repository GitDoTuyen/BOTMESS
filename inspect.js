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
  console.log('Navigating to:', url);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });

  console.log('Waiting 10 seconds for initial load...');
  await new Promise(r => setTimeout(r, 10000));

  console.log('Targeted scrolling of message area to load history...');
  await page.evaluate(async () => {
    // Target the specific scroll container class we found
    const container = document.querySelector('div.x1odjw0f.x8du1vd.x16o0dkt') || 
                      document.querySelector('div[class*="x1odjw0f"][class*="x16o0dkt"]') ||
                      document.querySelector('div.x78zum5.xdt5ytf.x1iyjqo2.x6ikm8r.x1odjw0f.x8du1vd.x16o0dkt');
    
    if (container) {
      console.log('Found scroll container! Starting scroll loop...');
      for (let i = 0; i < 20; i++) {
        container.scrollTop = 0;
        // Wait 1.5 seconds for history to fetch and render
        await new Promise(r => setTimeout(r, 15000 / 10)); // ~1.5s
        console.log(`Scroll iteration ${i}, new scrollHeight: ${container.scrollHeight}`);
      }
    } else {
      console.log('Targeted scroll container not found!');
    }
  });

  console.log('Waiting 3 seconds after scrolling...');
  await new Promise(r => setTimeout(r, 3000));

  // Screenshot history
  const screenshotPath = path.join(__dirname, 'history-screenshot.png');
  await page.screenshot({ path: screenshotPath });
  console.log('Screenshot of history saved to:', screenshotPath);

  const result = await page.evaluate(() => {
    const report = [];
    const elements = Array.from(document.querySelectorAll('*'));
    report.push(`Total elements in DOM: ${elements.length}`);

    // Find tags (starts with @ and has no children)
    const atElements = elements.filter(el => {
      const text = (el.innerText || '').trim();
      return text.startsWith('@') && el.children.length === 0;
    });

    report.push(`Found ${atElements.length} leaf elements starting with @`);

    for (let i = 0; i < atElements.length; i++) {
      const el = atElements[i];
      const info = {
        index: i,
        tagName: el.tagName,
        className: el.className,
        innerText: el.innerText,
        parents: []
      };

      let curr = el;
      let depth = 0;
      while (curr && depth < 15) {
        const currKeys = Object.getOwnPropertyNames(curr);
        const reactKeys = currKeys.filter(k => k.toLowerCase().includes('react') || k.startsWith('__'));
        
        const parentInfo = {
          depth: depth,
          tagName: curr.tagName,
          className: curr.className,
          reactKeys: reactKeys,
          keysDump: currKeys.filter(k => k.startsWith('__') || k.toLowerCase().includes('fiber') || k.toLowerCase().includes('props')),
          details: {}
        };

        for (const rk of reactKeys) {
          const val = curr[rk];
          const detail = {
            type: typeof val,
            keys: val && typeof val === 'object' ? Object.keys(val).slice(0, 30) : null
          };

          if (val && typeof val === 'object') {
            if (val.memoizedProps) {
              detail.memoizedPropsKeys = Object.keys(val.memoizedProps).slice(0, 30);
              try {
                detail.memoizedPropsDump = JSON.parse(JSON.stringify(val.memoizedProps, (k, v) => {
                  if (v && v.constructor && v.constructor.name === 'FiberNode') return '[FiberNode]';
                  if (typeof v === 'function') return '[Function]';
                  return v;
                }));
              } catch (e) {
                detail.memoizedPropsDump = 'Error stringifying: ' + e.message;
              }
            }
            if (val.return) {
              detail.hasReturn = true;
            }
          }
          parentInfo.details[rk] = detail;
        }

        info.parents.push(parentInfo);
        curr = curr.parentElement;
        depth++;
      }

      report.push(info);
    }

    return report;
  });

  console.log('Inspection completed.');
  await fs.writeJson('inspect-result.json', result, { spaces: 2 });
  console.log('Result saved to inspect-result.json');

  await browser.close();
}

run().catch(console.error);
