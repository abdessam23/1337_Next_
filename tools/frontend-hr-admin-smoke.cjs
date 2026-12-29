// Run only against the disposable QA backend with its synthetic account fixture.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const fixture = JSON.parse(fs.readFileSync(process.env.QA_FIXTURE));
const base = process.env.HR_ADMIN_TEST_URL || 'http://127.0.0.1:5197';
const output = process.env.QA_SCREENSHOTS;

(async () => {
  const browser = await chromium.launch(process.env.QA_CHROMIUM ? { executablePath: process.env.QA_CHROMIUM } : {});
  const errors = [], results = [];
  async function session(role, viewport = { width: 1440, height: 1000 }, locale = 'en') {
    const context = await browser.newContext({ viewport });
    const renewed = await context.request.post(base + '/api/auth/refresh/', { data: { refresh: fixture.users[role].tokens.refresh } });
    assert.equal(renewed.status(), 200);
    const tokens = { ...fixture.users[role].tokens, ...await renewed.json() };
    await context.addInitScript(({ tokens, locale }) => { localStorage.setItem('zineb_tokens', JSON.stringify(tokens)); localStorage.setItem('1337-next.language', locale); localStorage.setItem('1337-next.theme', 'dark'); }, { tokens, locale });
    const page = await context.newPage(); page.setDefaultTimeout(7000);
    page.on('pageerror', error => errors.push(error.message));
    return page;
  }
  async function screenshot(page, name) { if (output) await page.screenshot({ path: path.join(output, name + '.png'), fullPage: true }); }
  try {
    const page = await session('CEO');
    let saves = 0;
    page.on('request', req => { if (/\/api\/profiles\/ceo\/offers\//.test(req.url()) && ['POST', 'PATCH'].includes(req.method())) saves++; });
    await page.goto(base + '/#recruiter/offer-new');
    await page.locator('#offer-title').fill('QA deadline check');
    await page.locator('#offer-location').fill('Rabat');
    await page.locator('#offer-description').fill('Real API deadline browser test');
    const date = page.locator('#offer-deadline');
    const today = new Date().toISOString().slice(0, 10);
    assert.equal(await date.getAttribute('min'), today);
    await date.fill('2020-01-01');
    await page.getByRole('button', { name: 'Publish offer', exact: true }).click();
    assert.equal(saves, 0);
    assert.equal(await date.evaluate(node => node.validity.rangeUnderflow), true);
    assert.equal(await date.evaluate(node => node.validationMessage), 'Choose today or a future date.');
    await screenshot(page, 'deadline-rejected');
    await date.fill(today);
    await page.getByRole('button', { name: 'Publish offer', exact: true }).click();
    await page.getByText('Offer published.', { exact: true }).waitFor();
    const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'QA deadline check', exact: true }) });
    await card.getByRole('button', { name: 'Edit offer', exact: true }).click();
    assert.equal(await date.inputValue(), today);
    const before = saves;
    await date.fill('2020-01-01');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    assert.equal(saves, before);
    await date.fill('2099-12-31');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await page.getByText('Offer published.', { exact: true }).waitFor();
    results.push('Create/edit reject past deadlines before HTTP; today and future dates persist');
    await page.goto(base + '/#recruiter/offers/' + fixture.expired + '/edit');
    await page.locator('#offer-title').fill('');
    await page.getByRole('button', { name: 'Close offer', exact: true }).click();
    await page.getByText('Offer closed.', { exact: true }).waitFor();
    results.push('Expired offers can be closed even with invalid form fields');
    await page.context().close();

    const admin = await session('ADMIN');
    async function register(name) {
      const result = await admin.request.post(base + '/api/auth/register/', { data: { username: name, email: name + '@example.invalid', password: 'QA!p9-Origami-Password', role: 'CEO', company_name: name + ' Company' } });
      assert.equal(result.status(), 201);
    }
    await admin.goto(base + '/#admin');
    let summary = admin.getByRole('region', { name: 'Recruiter account requests', exact: true });
    await summary.getByText('No pending recruiter account requests.', { exact: true }).waitFor();
    await register('qa_new_recruiter'); await register('qa_second_recruiter');
    await admin.evaluate(() => window.dispatchEvent(new Event('focus')));
    await summary.getByText('qa_new_recruiter Company', { exact: true }).waitFor();
    assert.equal(await summary.getByRole('status').locator('strong').innerText(), '2');
    await screenshot(admin, 'admin-request-summary');
    await summary.getByRole('button', { name: 'Review requests', exact: true }).click();
    await admin.getByRole('heading', { name: 'Recruiter requests', exact: true }).waitFor();
    const request = admin.getByRole('article').filter({ has: admin.getByRole('heading', { name: 'qa_new_recruiter Company', exact: true }) });
    await request.getByRole('button', { name: 'Approve', exact: true }).click();
    await admin.getByRole('dialog').getByRole('button', { name: 'Confirm decision', exact: true }).click();
    await admin.getByText('Recruiter approved.', { exact: true }).waitFor();
    await admin.goto(base + '/#admin');
    await summary.getByText('Recruiter waiting for approval', { exact: true }).waitFor();
    assert.equal(await summary.getByRole('status').locator('strong').innerText(), '1');
    assert.equal(await summary.getByText('qa_new_recruiter Company', { exact: true }).count(), 0);
    results.push('Dashboard shows real registrations, refreshes on focus and updates after approval');
    await admin.route('**/api/admin/recruiters/inactive/**', route => route.fulfill({ status: 503, json: { detail: 'QA offline' } }));
    await summary.getByRole('button', { name: 'Refresh requests', exact: true }).click();
    await summary.getByRole('alert').waitFor();
    assert.equal(await summary.getByText('No  recruiter account requests.', { exact: true }).count(), 0);
    await admin.unroute('**/api/admin/recruiters/inactive/**');
    await summary.getByRole('button', { name: 'Try again', exact: true }).click();
    await summary.getByText('qa_second_recruiter Company', { exact: true }).waitFor();
    results.push('Request loading failures show retry instead of a false zero count');
    await admin.context().close();

    for (const [locale, heading] of [['fr', 'Demandes de comptes recruteurs'], ['ar', 'طلبات حسابات مسؤولي التوظيف']]) {
      const mobile = await session('ADMIN', { width: 390, height: 844 }, locale);
      await mobile.goto(base + '/#admin');
      await mobile.getByRole('region', { name: heading, exact: true }).getByText('qa_second_recruiter Company', { exact: true }).waitFor();
      assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await screenshot(mobile, 'admin-requests-' + locale);
      await mobile.context().close();
      results.push('390px ' + locale + ' request summary fits without horizontal overflow');
    }
    assert.deepEqual(errors, []);
    if (output) fs.writeFileSync(path.join(output, 'browser-results.json'), JSON.stringify(results, null, 2));
    console.log(results.map(result => 'PASS ' + result).join('\n'));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
