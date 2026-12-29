// Frame2 regression checks. All backend responses use fixtures.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const base = process.env.DESIGN_TEST_URL || 'http://127.0.0.1:5193';
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1536, height: 900 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    let role = 'STUDENT', registrations = 0, saves = 0, rejectLogin = true;
    await page.route('**/api/**', async route => {
      const request = route.request(), endpoint = new URL(request.url()).pathname;
      const reply = (json, status = 200) => route.fulfill({ status, json });
      if (endpoint === '/api/auth/42/login/') return route.fulfill({ status: 302, headers: { location: base+'/#oauth?access=fixture-access&refresh=fixture-refresh' } });
      if (endpoint.endsWith('/login/')) return rejectLogin ? reply({ detail: 'No active account found with the given credentials' }, 401) : reply({ access: 'fixture-access', refresh: 'fixture-refresh' });
      if (endpoint.endsWith('/me/')) return reply({ id: 7, username: 'student', email: 'student@example.test', role });
      if (endpoint.endsWith('/register/')) {
        registrations++;
        assert.deepEqual(Object.keys(request.postDataJSON()).sort(), ['email', 'password', 'username']);
        return reply({ id: 7 }, 201);
      }
      if (endpoint.endsWith('/refresh/')) return reply({ access: 'fixture-access', refresh: 'fixture-refresh' });
      if (endpoint.endsWith('/logout/')) return reply({});
      if (endpoint.endsWith('/student/profile/')) return reply({ id: 7, profile_details: '', cv_file: null });
      if (endpoint.endsWith('/ceo/profile/')) {
        if (request.method() === 'PATCH') saves++;
        return reply({ id: 7, company_name: 'Atlas Studio', company_description: 'A small product team.' });
      }
      if (endpoint.endsWith('/offers/') || endpoint.endsWith('/experiences/')) return reply([]);
      throw new Error(`Unexpected API: ${endpoint}`);
    });
    const capture = async name => {
      if (process.env.DESIGN_SCREENSHOT_DIR) await page.screenshot({ path: path.join(process.env.DESIGN_SCREENSHOT_DIR, name+'.png'), fullPage: true });
    };
    await page.goto(base);
    await page.getByRole('heading', { name: 'Your community. Your next opportunity.' }).waitFor();
    await capture('frame2-home');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    assert.equal(await page.evaluate(() => document.querySelector('dialog').contains(document.activeElement)), true);
    await capture('frame2-login');
    // The native modal keeps keyboard focus within the form.
    for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.querySelector('dialog').contains(document.activeElement)), true); }
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await dialog.getByRole('button', { name: 'Create account', exact: true }).click();
    await dialog.getByRole('button', { name: 'HR (Recruiter)' }).click();
    assert.equal(await dialog.getByRole('button', { name: 'Create recruiter account' }).isDisabled(), true);
    await dialog.getByRole('button', { name: 'Student' }).click();
    await capture('frame2-register');
    await page.getByLabel('Username', { exact: true }).fill('student');
    await page.getByLabel('Email address', { exact: true }).fill('student@example.test');
    await page.getByLabel('Password', { exact: true }).fill('Fixture-password-782!');
    await page.getByLabel('Confirm password', { exact: true }).fill('different');
    await dialog.getByRole('button', { name: 'Create account', exact: true }).click();
    await page.getByText('Passwords do not match.').waitFor();
    assert.equal(registrations, 0);
    await page.getByLabel('Confirm password', { exact: true }).fill('Fixture-password-782!');
    await dialog.getByRole('button', { name: 'Create account', exact: true }).click();
    await page.getByRole('heading', { name: 'Welcome back.' }).waitFor();
    assert.equal(registrations, 1);
    await page.getByLabel('Username', { exact: true }).fill('student');
    await page.getByLabel('Password', { exact: true }).fill('Fixture-password-782!');
    await dialog.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByText('Invalid username or password.').waitFor();
    rejectLogin = false;
    await dialog.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByRole('heading', { name: 'Welcome, student.' }).waitFor();
    await page.getByRole('button', { name: 'Open student workspace' }).click();
    await page.getByRole('main').waitFor();
    await capture('frame2-student');
    // Restored recruiter identity routes to the correct workspace.
    role = 'CEO'; await page.goto(base+'/#login'); await page.reload();
    await page.getByRole('heading', { name: 'Find the next person for your team.' }).waitFor();
    await capture('frame2-recruiter');
    await page.getByRole('link', { name: 'Company profile', exact: true }).click();
    await page.getByLabel('Company name').fill('Atlas Studio');
    await page.getByRole('button', { name: 'Save profile' }).click();
    await page.getByText('Profile saved.').waitFor(); assert.equal(saves, 1);
    await page.getByRole('link', { name: 'Overview', exact: true }).click();
    await page.getByRole('button', { name: 'Publish an offer' }).click();
    assert.equal(await page.getByRole('button', { name: 'Publish offer', exact: true }).isDisabled(), true);
    await capture('frame2-offer-form');
    role = 'STUDENT';
    await page.evaluate(() => localStorage.removeItem('zineb_tokens'));
    await page.goto(base+'/#login'); await page.reload();
    await page.getByRole('button', { name: 'Sign in with 42' }).click();
    await page.getByRole('heading', { name: 'Welcome, student.' }).waitFor();
    assert.equal(new URL(page.url()).hash, '#login', 'OAuth tokens must be cleared from the URL');
    await page.evaluate(() => localStorage.removeItem('zineb_tokens'));
    await page.goto(base+'/#oauth?error=account_conflict'); await page.reload();
    await page.getByRole('alert').filter({ hasText: 'An account already uses this username or email.' }).waitFor();
    role = 'CEO';
    // Responsive and RTL checks for public and protected layouts.
    for (const locale of ['en', 'fr', 'ar']) {
      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(locale => { localStorage.setItem('1337-next.language', locale); localStorage.removeItem('zineb_tokens'); }, locale);
        for (const hash of ['home', 'login', 'register', 'offers', 'experiences']) {
          await page.goto(base+'/#'+hash); await page.reload();
          await page.locator('h1').first().waitFor();
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${locale}/${width}/${hash}`);
        }
        await page.evaluate(() => localStorage.setItem('zineb_tokens', JSON.stringify({ access: 'fixture-access', refresh: 'fixture-refresh' })));
        for (const hash of ['recruiter', 'recruiter/offer-new', 'recruiter/applicants', 'recruiter/company']) {
          await page.goto(base+'/#'+hash); await page.reload();
          await page.locator('h1').waitFor();
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${locale}/${width}/${hash}`);
        }
      }
    }
    assert.deepEqual(errors, []);
    console.log('Frame2 smoke passed: authentication, validation, recruiter routing, profile saving, disabled unsupported actions, English/French/Arabic and 3 viewport widths.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
