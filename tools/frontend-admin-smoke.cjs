// Run with Vite at ADMIN_TEST_URL (default http://127.0.0.1:5193).
// All account responses are fixtures; no real accounts are modified.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const base = process.env.ADMIN_TEST_URL || 'http://127.0.0.1:5193';
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    let role = 'ADMIN', fail = false, userRequests = 0;
    await page.addInitScript(() => localStorage.setItem('zineb_tokens', JSON.stringify({ access: 'fixture', refresh: 'fixture' })));
    await page.route('**/api/**', async route => {
      assert.equal(route.request().method(), 'GET', 'Screens must not mutate accounts');
      const path = new URL(route.request().url()).pathname;
      if (path === '/api/auth/me/') return route.fulfill({ json: { id: 1, username: 'administrator', role } });
      if (path === '/api/profiles/admin/users/') {
        userRequests++;
        return route.fulfill(fail ? { status: 503, json: {} } : { json: [
          { id: 1, username: 'administrator', role: 'ADMIN', is_active: true, email_verification_status: 'verified' },
          { id: 2, username: 'Salma', email: 'salma@example.test', role: 'STUDENT', is_active: false, email_verification_status: 'pending' },
          { id: 3, username: 'Atlas recruiter', role: 'CEO', is_active: false, email_verification_status: 'verified' },
        ] });
      }
      throw new Error(`Unexpected request ${path}`);
    });
    await page.goto(`${base}/#login`);
    await page.getByRole('heading', { name: 'A healthy community starts here.' }).waitFor();
    if (process.env.ADMIN_SCREENSHOT) await page.screenshot({ path: process.env.ADMIN_SCREENSHOT, fullPage: true });
    await page.getByRole('link', { name: 'Users & access' }).click();
    await page.getByText('Student · Unverified', { exact: true }).waitFor();
    await page.getByText('Recruiter · Suspended', { exact: true }).waitFor();
    await page.getByText('Admin · Active', { exact: true }).waitFor();
    await page.getByRole('textbox', { name: 'Search users' }).fill('salma');
    assert.equal(await page.getByRole('button', { name: /^Manage / }).count(), 1);
    await page.getByRole('button', { name: 'Manage Salma' }).click();
    await page.getByRole('heading', { name: 'Salma · Student' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Save access change' }).isDisabled(), true);
    assert.equal(await page.getByRole('button', { name: 'Delete user' }).isDisabled(), true);
    await page.getByRole('link', { name: 'Create recruiter' }).click();
    await page.getByRole('textbox', { name: 'Username', exact: true }).fill('review-only');
    assert.equal(await page.getByRole('button', { name: 'Create and invite recruiter' }).isDisabled(), true);
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ['admin', 'admin/users', 'admin/users/2', 'admin/recruiter', 'admin/moderation']) {
        await page.goto(`${base}/#${path}`);
        await page.locator('main h1').waitFor();
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${path}: overflow at ${width}`);
      }
    }
    fail = true;
    await page.goto(`${base}/#admin`); await page.reload();
    await page.getByText('Could not load users. Please try again.').waitFor();
    fail = false;
    await page.getByRole('button', { name: 'Retry' }).click();
    await page.getByRole('heading', { name: 'A healthy community starts here.' }).waitFor();
    role = 'STUDENT'; const before = userRequests;
    await page.reload();
    await page.getByRole('heading', { name: 'Administrator access required' }).waitFor();
    assert.equal(userRequests, before, 'Non-admin must not request the directory');
    assert.deepEqual(errors, []);
    console.log('Admin smoke passed: navigation, search, disabled mutations, error/retry, role guard, and 3 viewport widths.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
