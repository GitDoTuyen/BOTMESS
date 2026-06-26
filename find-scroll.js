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

  const scrollInfo = await page.evaluate(() => {
    const list = [];
    const all = Array.from(document.querySelectorAll('*'));
    for (const el of all) {
      if (el.scrollHeight > el.clientHeight) {
        const style = window.getComputedStyle(el);
        const overflow = style.overflowY || style.overflow;
        if (overflow === 'auto' || overflow === 'scroll' || el.tagName === 'DIV') {
          list.push({
            tagName: el.tagName,
            className: el.className,
            id: el.id,
            scrollHeight: el.scrollHeight,
            clientHeight: el.clientHeight,
            scrollTop: el.scrollTop,
            overflowY: style.overflowY,
            ariaLabel: el.getAttribute('aria-label') || ''
          });
        }
      }
    }
    return list.sort((a, b) => b.scrollHeight - a.scrollHeight).slice(0, 15);
  });

  console.log('Scrollable elements:', JSON.stringify(scrollInfo, null, 2));
  await browser.close();
}

run().catch(console.error);
