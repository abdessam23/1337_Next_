// Uses only a disposable QA backend seeded by the isolated browser-test harness.
// QA_FIXTURE must identify its private fixture; never point this test at real accounts.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.env.PROFILE_TEST_URL || 'http://127.0.0.1:5197';
const fixture = JSON.parse(fs.readFileSync(process.env.QA_FIXTURE));
const screenshotDir = process.env.QA_SCREENSHOTS;
const results = [];

(async () => {
  const browser = await chromium.launch(process.env.QA_CHROMIUM ? { executablePath: process.env.QA_CHROMIUM } : {});
  const errors = [];
  async function shot(page, name) {
    if (screenshotDir) await page.screenshot({ path: path.join(screenshotDir, name + '.png'), fullPage: !(await page.getByRole('dialog').count()) });
  }
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const refreshed = await context.request.post(base + '/api/auth/refresh/', { data: { refresh: fixture.users.STUDENT.tokens.refresh } });
    assert.equal(refreshed.status(), 200);
    const tokens = { ...fixture.users.STUDENT.tokens, ...await refreshed.json() };
    await context.addInitScript(tokens => {
      if (!sessionStorage.getItem('qa-session-seeded')) {
        localStorage.setItem('zineb_tokens', JSON.stringify(tokens));
        localStorage.setItem('1337-next.theme', 'dark');
        sessionStorage.setItem('qa-session-seeded', '1');
      }
    }, tokens);
    const page = await context.newPage(); page.setDefaultTimeout(7000);
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base + '/#profile');
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    let dialog = page.getByRole('dialog');
    assert.equal(await dialog.locator('textarea').count(), 0);
    assert.equal(await dialog.getByLabel('Username', { exact: true }).inputValue(), 'qa_student');
    for (const label of ['Email address', 'Current password', 'New password', 'Confirm new password']) await dialog.getByLabel(label, { exact: true }).waitFor();
    await shot(page, 'personal-desktop');
    await dialog.getByLabel('Username', { exact: true }).fill('qa_updated_student');
    await dialog.getByLabel('Email address', { exact: true }).fill('updated@example.invalid');
    await dialog.getByLabel('Current password', { exact: true }).fill('wrong-password');
    await dialog.getByRole('button', { name: 'Update', exact: true }).click();
    await dialog.getByText('Enter your correct current password.', { exact: true }).waitFor();
    assert.equal(await dialog.getByLabel('Username', { exact: true }).inputValue(), 'qa_updated_student');
    results.push('Real account validation preserves unsaved values');
    await dialog.getByLabel('Current password', { exact: true }).fill(fixture.password);
    await dialog.getByLabel('New password', { exact: true }).fill('Changed-QA!p9-Kite');
    await dialog.getByLabel('Confirm new password', { exact: true }).fill('different');
    await dialog.getByRole('button', { name: 'Update', exact: true }).click();
    await dialog.getByText('Passwords do not match.', { exact: true }).waitFor();
    await dialog.getByLabel('Confirm new password', { exact: true }).fill('Changed-QA!p9-Kite');
    await dialog.getByRole('button', { name: 'Update', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
    await page.getByText('Profile saved. Check your new email address to verify it.', { exact: true }).waitFor();
    await page.reload();
    await page.getByText('@qa_updated_student', { exact: true }).waitFor();
    await page.getByText('updated@example.invalid', { exact: true }).waitFor();
    const currentTokens = await page.evaluate(() => JSON.parse(localStorage.getItem('zineb_tokens')));
    assert.notEqual(currentTokens.refresh, tokens.refresh);
    assert.equal((await page.request.post(base + '/api/auth/refresh/', { data: { refresh: tokens.refresh } })).status(), 401);
    assert.equal((await page.request.post(base + '/api/auth/refresh/', { data: { refresh: currentTokens.refresh } })).status(), 200);
    results.push('Username, email and password save through real Django; reload retains the renewed session');

    for (const skill of ['Project management', 'Python', 'react']) {
      await page.getByRole('button', { name: 'Add skill', exact: true }).click();
      dialog = page.getByRole('dialog');
      assert.equal(await dialog.locator('input').count(), 1);
      assert.equal(await dialog.getByLabel('Skill name', { exact: true }).inputValue(), '');
      await dialog.getByLabel('Skill name', { exact: true }).fill(skill);
      if (skill === 'Project management') await shot(page, 'add-skill-desktop');
      await dialog.getByRole('button', { name: 'Add skill', exact: true }).click();
      await dialog.waitFor({ state: 'hidden' });
      await page.getByText('Skill added.', { exact: true }).waitFor();
    }
    await page.reload();
    const skills = page.getByRole('region', { name: 'Skills', exact: true });
    for (const skill of ['Project management', 'Python', 'React']) await skills.getByText(skill, { exact: true }).waitFor();
    assert.equal(await skills.getByText('React', { exact: true }).count(), 1);
    await page.getByRole('button', { name: 'Add skill', exact: true }).click();
    await page.getByRole('dialog').getByLabel('Skill name').fill('Not saved');
    await page.keyboard.press('Escape');
    assert.equal(await skills.getByText('Not saved', { exact: true }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Add skill', exact: true }).evaluate(node => node === document.activeElement), true);
    results.push('One skill per dialog; skills persist, duplicate CV skills stay unique, Escape cancels and restores focus');

    await page.route('**/api/profiles/student/skills/', route => route.fulfill({ status: 503, json: { detail: 'QA failure' } }));
    await page.getByRole('button', { name: 'Add skill', exact: true }).click();
    dialog = page.getByRole('dialog');
    await dialog.getByLabel('Skill name').fill('Retry skill');
    await dialog.getByRole('button', { name: 'Add skill', exact: true }).click();
    await dialog.getByText('Could not add this skill. Please try again.', { exact: true }).waitFor();
    assert.equal(await dialog.getByLabel('Skill name').inputValue(), 'Retry skill');
    await page.unroute('**/api/profiles/student/skills/');
    await dialog.getByRole('button', { name: 'Add skill', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
    await skills.getByText('Retry skill', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Remove CV', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove CV', exact: true }).click();
    await page.getByText('CV removed.', { exact: true }).waitFor();
    await page.reload();
    for (const skill of ['Project management', 'Python', 'React', 'Retry skill']) await skills.getByText(skill, { exact: true }).waitFor();
    await shot(page, 'profile-saved-desktop');
    results.push('Skill failure keeps input for retry; all manual skills survive CV removal');
    await context.close();

    for (const [locale, edit, add] of [['fr', 'Modifier', 'Ajouter une compétence'], ['ar', 'تعديل', 'إضافة مهارة']]) {
      const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await mobile.addInitScript(locale => { localStorage.setItem('1337-next.language', locale); localStorage.setItem('1337-next.theme', 'dark'); }, locale);
      const p = await mobile.newPage(); p.on('pageerror', error => errors.push(error.message));
      await p.goto(base + '/?demo=student#profile');
      await p.getByRole('button', { name: edit, exact: true }).click();
      await p.locator('#personal-username').waitFor();
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.ok(await p.getByRole('dialog').evaluate(node => node.scrollWidth <= node.clientWidth + 1));
      await shot(p, 'personal-mobile-' + locale);
      await p.keyboard.press('Escape');
      await p.getByRole('button', { name: add, exact: true }).click();
      await p.locator('#student-skill-name').fill('TypeScript');
      await shot(p, 'skill-mobile-' + locale);
      await p.getByRole('dialog').getByRole('button', { name: add, exact: true }).click();
      await p.getByRole('dialog').waitFor({ state: 'hidden' });
      await p.getByText('TypeScript', { exact: true }).waitFor();
      if (locale === 'ar') assert.equal(await p.locator('html').getAttribute('dir'), 'rtl');
      results.push('390px ' + locale + ' profile and skill editors fit and save in the demo');
      await mobile.close();
    }
    assert.deepEqual(errors, []);
    if (screenshotDir) fs.writeFileSync(path.join(screenshotDir, 'browser-results.json'), JSON.stringify(results, null, 2));
    console.log(results.map(result => 'PASS ' + result).join('\n'));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
