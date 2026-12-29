// Fixture-only integration checks. Start Vite on port 5197. No feature flag required.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
(async () => {
 const browser = await chromium.launch({headless:true});
 try {
  const signup = await browser.newPage();
  let submissions = 0;
  await signup.route('**/api/auth/register/', async route => {
    submissions++;
    const data=route.request().postDataJSON();
    assert.equal(data.role,'CEO'); assert.equal(data.company_name,'Fixture company');
    assert.equal(route.request().method(),'POST');
    return route.fulfill({status:201,json:{username:data.username,email:data.email}});
  });
  await signup.goto((process.env.ADMIN_TEST_URL || 'http://127.0.0.1:5197')+'/#register');
  await signup.getByRole('button',{name:'HR (Recruiter)',exact:true}).click();
  await signup.getByLabel('Username',{exact:true}).fill('hr_fixture');
  await signup.getByLabel('Email address',{exact:true}).fill('hr@example.invalid');
  await signup.getByLabel('Password',{exact:true}).fill('Fixture-pass-2026');
  await signup.getByLabel('Confirm password',{exact:true}).fill('wrong-password');
  await signup.getByLabel('Company name',{exact:true}).fill('Fixture company');
  assert.equal(await signup.getByRole('button',{name:'Submit for approval',exact:true}).isEnabled(),true);
  await signup.getByRole('button',{name:'Submit for approval',exact:true}).click();
  await signup.getByText('Passwords do not match.',{exact:true}).waitFor();
  assert.equal(submissions,0);
  await signup.getByLabel('Confirm password',{exact:true}).fill('Fixture-pass-2026');
  await signup.getByRole('button',{name:'Submit for approval',exact:true}).click();
  await signup.getByRole('heading',{name:'Request submitted',exact:true}).waitFor();
  assert.equal(submissions,1);
  assert.equal(await signup.evaluate(()=>localStorage.getItem('zineb_tokens')),null);
  await signup.close();
  const page = await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  let reports=[{id:4,reported_item:'STUDENT_REVIEW',review:12,status:'PENDING',message:'Spam: fixture report'}];
  let approved=false, fail=false;const actions=[];
  await page.addInitScript(()=>localStorage.setItem('zineb_tokens',JSON.stringify({access:'fixture',refresh:'fixture'})));
  await page.route('**/api/**', async route=>{
   const request=route.request(),path=new URL(request.url()).pathname;
   if(path==='/api/auth/me/') return route.fulfill({json:{id:1,username:'fixture-admin',role:'ADMIN',is_staff:true}});
   if(path==='/api/admin/recruiters/inactive/') return route.fulfill({json:{results:approved?[]:[{id:5,username:'fixture-recruiter',company_name:'Fixture company',email:'fixture@example.invalid',is_active:false,verified:false}],next:null,previous:null}});
   if(path==='/api/admin/recruiters/5/approve/') {assert.equal(request.method(),'POST');approved=true;actions.push('approve');return route.fulfill({json:{email_sent:false,user:{id:5,is_active:true,verified:true}}});}
   if(path==='/api/reports/all/') return route.fulfill(fail?{status:503,json:{}}:{json:reports});
   if(path==='/api/reports/resolved/') return route.fulfill({json:[]});
   if(path==='/api/reports/4/hide/') {assert.equal(request.method(),'PATCH');actions.push('hide');reports[0].status='RESOLVED';reports[0].content_status='hidden';return route.fulfill({json:{message:'Deleted'}});}
   throw new Error('Unexpected API request '+path);
  });
  const base=process.env.ADMIN_TEST_URL || 'http://127.0.0.1:5197';
  await page.goto(base+'/#admin/recruiter-requests');
  await page.getByRole('button',{name:'Approve',exact:true}).click();
  await page.getByRole('button',{name:'Confirm decision',exact:true}).click();
  await page.getByRole('status').filter({hasText:'Recruiter approved, but the notification email could not be sent.'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Approve',exact:true}).count(),0);
  await page.goto(base+'/#admin/reports');
  await page.getByText('Spam: fixture report',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Hide content'}).click();
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.deepEqual(actions,['approve']);
  await page.getByRole('button',{name:'Hide content'}).click();
  await page.getByRole('button',{name:'Confirm decision',exact:true}).click();
  await page.getByText('No reports match this view.',{exact:true}).waitFor();
  assert.deepEqual(actions,['approve','hide']);
  fail=true;await page.getByRole('button',{name:'Refresh',exact:true}).click();
  await page.getByRole('heading',{name:'Report queue unavailable'}).waitFor();
  fail=false;await page.getByRole('button',{name:'Try again',exact:true}).click();
  await page.getByText('No reports match this view.',{exact:true}).waitFor();
  await page.getByLabel('Status',{exact:true}).selectOption('RESOLVED');
  await page.getByText('Content hidden',{exact:true}).waitFor();
  await page.getByLabel('Search reports',{exact:true}).fill('no-such-message');
  await page.getByText('No reports match this view.',{exact:true}).waitFor();
  await page.getByLabel('Search reports',{exact:true}).fill('fixture');
  await page.getByText('Spam: fixture report',{exact:true}).waitFor();
  await page.getByLabel("Language",{exact:true}).selectOption("ar");
  for(const width of [1280,390,320]) {
   await page.setViewportSize({width,height:900});
   assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth), 'overflow at '+width);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: enabled recruiter signup, approval/email failure, report hide/cancel/status/search, queue retry, Arabic RTL at 1280/390/320; no page errors.');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
