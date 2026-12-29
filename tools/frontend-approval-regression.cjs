const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    let approved = false;
    await page.addInitScript(() => localStorage.setItem('zineb_tokens', JSON.stringify({access:'fixture',refresh:'fixture'})));
    await page.route('**/api/**', route => {
      const path = new URL(route.request().url()).pathname;
      const data = path === '/api/auth/me/' ? {id:1,username:'recruiter',role:'CEO'} :
        path === '/api/profiles/ceo/profile/' ? {verified:approved,company_name:'Fixture'} :
        path === '/api/profiles/ceo/dashboard/' ? {} : [];
      return route.fulfill({json:data});
    });
    const base = process.env.ADMIN_TEST_URL || 'http://127.0.0.1:5173';
    await page.goto(base + '/#login');
    await page.getByRole('heading',{name:'Recruiter account approval'}).waitFor();
    approved = true;
    await page.getByRole('button',{name:'Refresh',exact:true}).click();
    await page.getByRole('heading',{name:'Recruiter account approval'}).waitFor({state:'detached'});
    await page.goto(base + '/#offers');
    const refresh = page.getByRole('button',{name:'Refresh offers',exact:true});
    await refresh.waitFor();
    for (const width of [1440,390]) {
      await page.setViewportSize({width,height:900});
      const bounds = await refresh.boundingBox();
      assert(bounds.width < 220 && bounds.height < 60, JSON.stringify(bounds));
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    console.log('PASS: approval refresh unlocks workspace; compact offers button at desktop/mobile widths.');
  } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
