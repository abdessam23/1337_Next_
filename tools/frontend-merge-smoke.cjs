const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    let lists = 0, posts = 0, failList = true, failPost = true;
    const stories = [{ id: 1, author: 'Anonymous student', is_anonymous: true, title: 'A real story', content: 'Stored content', company: '', category: 'Advice', tags: ['Advice'], comments: [] }];
    await page.route('**/api/**', async route => {
      const request = route.request(), url = new URL(request.url());
      const reply = (body, status = 200) => route.fulfill({ status, json: body });
      if (url.pathname.endsWith('/login/')) return reply({ access: 'access', refresh: 'refresh' });
      if (url.pathname.endsWith('/refresh/')) return reply({ access: 'access', refresh: 'refresh' });
      if (url.pathname.endsWith('/me/')) return reply({ id: 7, username: 'student', role: 'STUDENT', email: 'student@example.test' });
      if (url.pathname.endsWith('/student/profile/')) return reply({ id: 7, profile_details: '', cv_file: null });
      if (url.pathname.endsWith('/experiences/')) {
        assert.equal(request.headers().authorization, 'Bearer access');
        if (request.method() === 'GET') {
          lists++;
          if (failList) return reply({ detail: 'Unavailable' }, 503);
          return reply(stories);
        }
        posts++;
        if (failPost) return reply({ content: ['This field is required.'] }, 400);
        await new Promise(r => setTimeout(r, 300));
        const story = { ...request.postDataJSON(), id: 2, author: 'Anonymous student', tags: ['Advice'], comments: [] };
        stories.unshift(story);
        return reply(story, 201);
      }
      if (url.pathname.endsWith('/logout/')) return reply({});
      throw Error('Unexpected endpoint '+url.pathname);
    });
    await page.goto('http://127.0.0.1:5187/#experiences');
    await page.getByRole('heading', { name: 'What helped me prepare for my first technical interview' }).waitFor();
    assert.equal(lists, 0, 'Guest preview must not request private experiences');
    await page.getByRole('button', { name: 'Share an experience', exact: true }).click();
    await page.getByLabel('Title', { exact: true }).fill('Guest preview story');
    await page.getByLabel('Your experience', { exact: true }).fill('Temporary content');
    await page.getByRole('button', { name: 'Share experience', exact: true }).click();
    await page.getByRole('heading', { name: 'Guest preview story', exact: true }).waitFor();
    assert.equal(posts, 0);
    await page.goto('http://127.0.0.1:5187/#login');
    await page.getByLabel('Username', { exact: true }).fill('student');
    await page.getByLabel('Password', { exact: true }).fill('password');
    await page.getByRole('button', { name: 'Sign in', exact: true }).last().click();
    await page.getByRole('button', { name: 'Open student workspace', exact: true }).first().click();
    await page.getByText('Could not load experiences. Please try again.', { exact: true }).waitFor();
    assert.equal(await page.getByRole('heading', { name: 'No stories in this category yet' }).count(), 0);
    failList = false;
    await page.getByRole('button', { name: 'Try again', exact: true }).click();
    await page.getByRole('heading', { name: 'A real story', exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Comments (0)', exact: false }).isDisabled(), true);
    assert.equal(await page.getByText('NaN', { exact: false }).count(), 0);
    await page.getByRole('button', { name: 'Share an experience', exact: true }).click();
    await page.getByLabel('Title', { exact: true }).fill('Saved anonymous story');
    await page.getByLabel('Your experience', { exact: true }).fill('Persistent content');
    await page.getByLabel('Show as anonymous', { exact: true }).check();
    await page.getByRole('button', { name: 'Share experience', exact: true }).click();
    await page.getByRole('alert').filter({ hasText: 'This field is required.' }).waitFor();
    assert.equal(await page.getByLabel('Title', { exact: true }).inputValue(), 'Saved anonymous story');
    failPost = false;
    await page.getByRole('button', { name: 'Share experience', exact: true }).click();
    await page.getByRole('button', { name: 'Sharing experience.', exact: true }).waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('dialog').isVisible(), true);
    await page.getByRole('heading', { name: 'Saved anonymous story', exact: true }).waitFor();
    assert.equal(posts, 2, 'One failed POST and one successful POST');
    assert.equal(stories[0].is_anonymous, true);
    await page.reload();
    await page.getByRole('heading', { name: 'Saved anonymous story', exact: true }).waitFor();
    for (const locale of ['fr', 'ar', 'en']) {
      await page.locator('header select').selectOption(locale);
      await page.waitForFunction(l => document.documentElement.lang === l, locale);
      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({ width, height: 900 });
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${locale}/${width} overflow`);
      }
    }
    await page.getByRole('button', { name: 'Back to account', exact: false }).click();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await page.getByRole('heading', { name: 'Welcome back.', exact: true }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem('zineb_tokens')), null);
    assert.deepEqual(errors, []);
    console.log('PASS: guest isolation/posting; login; failed list/retry; API-backed stories; disabled unavailable actions; form error preserves input; submit pending/Escape; anonymous payload; session restore/reload; EN/FR/AR at 1440/390/320; logout; zero browser errors. API responses mocked.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
