// Run against Vite on port 5187. Provider and API responses are mocked.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    let meCalls = 0, rejectTokens = false;
    await page.route('**/api/**', async route => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith('/42/login/')) return route.fulfill({ status: 302, headers: {
        location: 'http://127.0.0.1:5187/#oauth?access=test-access&refresh=test-refresh',
      } });
      if (path.endsWith('/me/')) {
        meCalls++;
        assert.equal(new URL(page.url()).hash, '#login', 'Callback credentials must be removed before validation');
        assert.equal(route.request().headers().authorization, 'Bearer test-access');
        return route.fulfill({ status: rejectTokens ? 401 : 200, json: rejectTokens ? { detail: 'Invalid' } : {
          id: 42, username: 'student42', email: 'student42@example.test', role: 'STUDENT',
        } });
      }
      if (path.endsWith('/student/profile/')) return route.fulfill({ json: { id: 42, profile_details: '', cv_file: null } });
      throw Error(`Unexpected endpoint ${path}`);
    });
    await page.goto('http://127.0.0.1:5187/#login');
    await page.getByRole('button', { name: 'Sign in with 42', exact: true }).click();
    await page.getByRole('heading', { name: 'Welcome, student42.', exact: true }).waitFor();
    assert.equal(meCalls, 1, 'StrictMode must not consume the callback twice');
    assert.equal(new URL(page.url()).hash, '#login');
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('zineb_tokens'))), { access: 'test-access', refresh: 'test-refresh' });
    await page.evaluate(() => localStorage.removeItem('zineb_tokens'));
    await page.goto('http://127.0.0.1:5187/#oauth?error=account_conflict');
    await page.reload();
    await page.getByRole('alert').filter({ hasText: 'An account already uses this username or email.' }).waitFor();
    assert.equal(meCalls, 1);
    for (const locale of ['fr', 'ar', 'en']) {
      await page.getByRole('combobox').selectOption(locale);
      await page.waitForFunction(value => document.documentElement.lang === value, locale);
      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({ width, height: 900 });
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${locale}/${width} overflow`);
      }
    }
    await page.goto('http://127.0.0.1:5187/#oauth?access=missing-refresh');
    await page.reload();
    await page.getByRole('alert').filter({ hasText: '42 sign-in failed.' }).waitFor();
    assert.equal(meCalls, 1);
    rejectTokens = true;
    await page.goto('http://127.0.0.1:5187/#oauth?access=test-access&refresh=test-refresh');
    await page.reload();
    await page.getByRole('alert').filter({ hasText: '42 sign-in failed.' }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem('zineb_tokens')), null);
    assert.deepEqual(errors, []);
    console.log('PASS: 42 button/navigation, callback validation once, URL scrubbed before API, verified session saved, conflict/malformed/rejected callback errors, EN/FR/AR responsive layouts; no runtime errors. Provider/API mocked.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
