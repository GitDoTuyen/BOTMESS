const puppeteer = require('puppeteer-core');

(async () => {
  try {
    const browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222' });
    const pages = await browser.pages();
    const page = pages.find(p => p.url().includes('facebook.com'));
    if (!page) {
      console.log('No FB page found');
      browser.disconnect();
      return;
    }
    
    // Find the profile name from aria-label or other elements
    const profileInfo = await page.evaluate(() => {
      // Look for the user profile link or image with alt text
      const profileLink = document.querySelector('a[href*="/me/"], a[href*="profile.php"]');
      const profileImage = document.querySelector('div[role="navigation"] img, div[aria-label="Trang cá nhân"] img, div[aria-label="Your profile"] img');
      return {
        url: window.location.href,
        profileLinkHref: profileLink ? profileLink.href : 'Not found',
        profileImageAlt: profileImage ? profileImage.alt : 'Not found',
        pageTitle: document.title
      };
    });
    
    console.log('Bot Browser Profile Info:', profileInfo);
    
    browser.disconnect();
  } catch (e) {
    console.error('Error:', e);
  }
})();
