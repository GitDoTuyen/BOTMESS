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
  if (!browserPath) {
    console.error('No Edge or Chrome found!');
    return;
  }

  const isEdge = browserPath.toLowerCase().includes('edge');
  const userDataDir = isEdge
    ? process.env.LOCALAPPDATA + '\\Microsoft\\Edge\\User Data'
    : process.env.LOCALAPPDATA + '\\Google\\Chrome\\User Data';

  console.log('Using browser:', browserPath);
  console.log('User Data Dir:', userDataDir);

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

  console.log('Navigating to facebook.com/messages...');
  await page.goto('https://www.facebook.com/messages/', {
    waitUntil: 'domcontentloaded',
    timeout: 60000,
  });

  console.log('Waiting 15 seconds for page to fully load...');
  await new Promise(r => setTimeout(r, 15000));

  // Capture screenshot and save it
  const screenshotPath = path.join(__dirname, 'messages-screenshot.png');
  await page.screenshot({ path: screenshotPath });
  console.log('Screenshot saved to:', screenshotPath);

  // List all thread links
  const threads = await page.evaluate(() => {
    const links = Array.from(document.querySelectorAll('a[href*="/messages/t/"]'));
    return links.map(link => ({
      href: link.getAttribute('href'),
      ariaLabel: link.getAttribute('aria-label') || '',
      innerText: (link.innerText || '').trim().replace(/\n/g, ' '),
    }));
  });

  console.log('THREADS FOUND:');
  console.log(JSON.stringify(threads, null, 2));

  await browser.close();
}

run().catch(console.error);
