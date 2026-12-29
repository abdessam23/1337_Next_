// Browser regression tests with explicit API fixtures. Live API checks are separate.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const base = process.env.ADMIN_TEST_URL || 'http://127.0.0.1:5173';
const options = process.env.QA_CHROMIUM ? { executablePath: process.env.QA_CHROMIUM } : {};
const offers = [
  { id: 1, title: 'React internship', company: 'Atlas', location: 'Rabat', description: 'React interfaces', status: 'PUBLISHED', deadline: '2099-01-01' },
  { id: 2, title: 'Python internship', company: 'Ocean', location: 'Remote', description: 'Python APIs', status: 'PUBLISHED', deadline: null },
  { id: 3, title: 'Expired offer', company: 'Old', description: 'Expired', status: 'PUBLISHED', deadline: '2020-01-01' },
  { id: 4, title: 'Closed offer', company: 'Closed', description: 'Closed', status: 'CANCEL' },
];
const ready = { status: 'ready', matches: [{ offer_id: 2, score: 90 }, { offer_id: 3, score: 99 }, { offer_id: 1, score: 70 }, { offer_id: 4, score: 100 }, { offer_id: 999, score: 100 }] };
(async () => {
  const browser = await chromium.launch(options); let passed = 0;
  async function scenario(name, fn) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const state = { result: ready, failure: false, guest: false, recCalls: 0, errors: [] };
    await context.addInitScript(() => localStorage.setItem('zineb_tokens', JSON.stringify({ access: 'fixture', refresh: 'fixture' })));
    const page = await context.newPage(); page.setDefaultTimeout(5000);
    page.on('pageerror', e => state.errors.push(e.message));
    await page.route('**/api/**', route => {
      const p = new URL(route.request().url()).pathname;
      if (p === '/api/auth/me/') return route.fulfill({ status: state.guest ? 401 : 200, json: { id: 7, role: 'STUDENT', username: 'qa', email: 'qa@example.invalid' } });
      if (p === '/api/auth/refresh/') return route.fulfill({ status: 401, json: {} });
      if (p === '/api/profiles/offers/') return route.fulfill({ json: offers });
      if (p === '/api/profiles/student/applications/' || p === '/api/profiles/student/notifications/') return route.fulfill({ json: [] });
      if (p === '/api/ai/recommendations/') { state.recCalls++; return route.fulfill({ status: state.failure ? 503 : 200, json: state.failure ? { detail: 'Unavailable' } : state.result }); }
      return route.fulfill({ status: 404, json: {} });
    });
    try { await fn(page, state); assert.deepEqual(state.errors, []); passed++; console.log('PASS ' + name); }
    finally { await context.close(); }
  }
  try {
    await scenario('ranked matches, availability, search, saved, hidden and reset', async p => {
      await p.goto(base + '/#offers'); await p.getByText('Recommended', { exact: true }).first().waitFor();
      assert.equal(await p.getByText('Recommended', { exact: true }).count(), 2);
      await p.getByRole('button', { name: 'Recommended for you', exact: true }).click();
      assert.deepEqual(await p.locator('article h2').allTextContents(), ['Python internship', 'React internship']);
      await p.getByRole('article').first().getByRole('button', { name: 'Save', exact: true }).click();
      await p.getByRole('button', { name: /Saved Jobs/ }).click(); assert.equal(await p.getByRole('article').count(), 1);
      await p.getByRole('button', { name: /Saved Jobs/ }).click();
      await p.getByRole('article').first().getByRole('button', { name: 'Not interested', exact: true }).click();
      assert.deepEqual(await p.locator('article h2').allTextContents(), ['React internship']);
      await p.getByRole('button', { name: 'Undo', exact: true }).click();
      await p.getByRole('searchbox').fill('atlas'); assert.deepEqual(await p.locator('article h2').allTextContents(), ['React internship']);
      await p.getByRole('searchbox').fill('no match'); await p.getByText('No recommended opportunities match your filters.', { exact: true }).waitFor();
      await p.getByRole('button', { name: 'Reset filters', exact: true }).click(); assert.equal(await p.getByRole('article').count(), 4);
    });
    await scenario('failed recommendations preserve browsing and retry with no stale badges', async (p, s) => {
      s.failure = true; await p.goto(base + '/#offers'); await p.getByRole('button', { name: 'Retry recommendations', exact: true }).waitFor();
      assert.equal(await p.getByRole('article').count(), 4); assert.equal(await p.getByText('Recommended', { exact: true }).count(), 0);
      s.failure = false; await p.getByRole('button', { name: 'Retry recommendations', exact: true }).click(); await p.getByText('Recommended', { exact: true }).first().waitFor();
      s.failure = true; await p.getByRole('button', { name: 'Refresh offers', exact: true }).click(); await p.getByRole('button', { name: 'Retry recommendations', exact: true }).waitFor();
      assert.equal(await p.getByText('Recommended', { exact: true }).count(), 0);
    });
    await scenario('missing CV links to profile without fabricating recommendations', async (p, s) => {
      s.result = { status: 'cv_required', matches: [] }; await p.goto(base + '/#offers');
      await p.getByText('Add your CV to get recommendations based on your experience.', { exact: true }).waitFor();
      assert.equal(await p.getByRole('link', { name: 'Upload CV', exact: true }).getAttribute('href'), '#profile');
      assert.equal(await p.getByRole('article').count(), 4);
    });
    await scenario('unprocessed CV refreshes to ready', async (p, s) => {
      s.result = { status: 'processing', matches: [] }; await p.goto(base + '/#offers'); await p.getByRole('button', { name: 'Refresh recommendations', exact: true }).waitFor();
      s.result = ready; await p.getByRole('button', { name: 'Refresh recommendations', exact: true }).click(); await p.getByText('Recommended', { exact: true }).first().waitFor();
    });
    await scenario('empty and malformed results stay distinguishable', async (p, s) => {
      s.result = { status: 'ready', matches: [] }; await p.goto(base + '/#offers'); await p.getByText('No recommendations yet. You can still explore all opportunities.', { exact: true }).waitFor();
      s.result = { invalid: true }; await p.getByRole('button', { name: 'Refresh offers', exact: true }).click(); await p.getByRole('button', { name: 'Retry recommendations', exact: true }).waitFor();
    });
    await scenario('guests do not request private recommendations', async (p, s) => {
      s.guest = true; await p.goto(base + '/#offers'); await p.getByRole('heading', { name: 'React internship', exact: true }).waitFor();
      assert.equal(s.recCalls, 0); assert.equal(await p.getByRole('button', { name: 'Recommended for you', exact: true }).count(), 0);
    });
    for (const [locale, label] of [['fr', 'Recommandées pour vous'], ['ar', 'فرص موصى بها لك']]) {
      await scenario('390px translated recommendations: ' + locale, async p => {
        await p.setViewportSize({ width: 390, height: 844 }); await p.goto(base + '/#offers');
        await p.evaluate(locale => { localStorage.setItem('1337-next.language', locale); localStorage.setItem('1337-next.theme', 'dark'); }, locale); await p.reload();
        await p.getByRole('button', { name: label, exact: true }).click(); await p.getByRole('heading', { name: 'Python internship', exact: true }).waitFor();
        assert.equal(await p.locator('article').count(), 2); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        if (locale === 'ar') assert.equal(await p.locator('html').getAttribute('dir'), 'rtl');
        if (process.env.QA_SCREENSHOTS) await p.screenshot({ path: process.env.QA_SCREENSHOTS + '/recommended-' + locale + '.png', fullPage: true });
      });
    }
    console.log(`${passed} recommendation browser scenarios passed.`);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
