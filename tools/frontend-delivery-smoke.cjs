const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const base=process.env.ADMIN_TEST_URL || 'http://127.0.0.1:5197';
(async()=>{const browser=await chromium.launch();try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));let role='STUDENT';let reason='';
 await page.addInitScript(()=>localStorage.setItem('zineb_tokens',JSON.stringify({access:'fixture',refresh:'fixture'})));
 await page.route('**/api/**',route=>{const req=route.request(),url=new URL(req.url()),p=url.pathname;
  if(p==='/api/auth/me/')return route.fulfill({json:{id:1,username:'actor',role,is_staff:role==='ADMIN'}});
  if(p==='/api/profiles/student/notifications/')return route.fulfill({json:[]});
  if(p==='/api/profiles/experiences/')return route.fulfill({json:[{id:2,title:'Python internship',company:'Atlas',content:'Useful experience',author:'Sara'},{id:3,title:'React internship',company:'Other',content:'Frontend work',author:'Ali'}]});
  if(p==='/api/profiles/ceo/profile/')return route.fulfill({json:{verified:true}});
  if(p==='/api/profiles/ceo/applications/')return route.fulfill({json:[{id:2,student_name:'Sara',offer_title:'Python role',decision:'IN_PROGRESS'},{id:3,student_name:'Ali',offer_title:'React role',decision:'ACCEPTED'}]});
  if(p==='/api/admin/users/2/')return route.fulfill({json:{id:2,username:'Sara',role:'STUDENT',is_active:true}});
  if(p==='/api/admin/users/2/update/'){reason=req.postDataJSON().reason;return route.fulfill({json:{id:2,username:'Sara',role:'STUDENT',is_active:true}});}
  if(p==='/api/admin/audit-log/'){assert.equal(url.searchParams.get('target_user'),'2');return route.fulfill({json:{results:reason?[{id:4,action:'user_update',actor:'actor',details:{reason}}]:[],next:null,previous:null}});}
  throw Error('Unexpected '+p);
 });
 await page.goto(base+'/#reviews');await page.getByRole('heading',{name:'Python internship',exact:true}).waitFor();
 await page.getByLabel('Search reviews',{exact:true}).fill('atlas');assert.equal(await page.getByRole('heading',{name:'React internship',exact:true}).count(),0);
 await page.getByLabel('Search reviews',{exact:true}).fill('not-a-match');await page.getByText('No matching reviews',{exact:true}).waitFor();await page.getByRole('button',{name:'Clear search'}).click();await page.getByRole('heading',{name:'React internship',exact:true}).waitFor();
 role='CEO';await page.goto(base+'/#recruiter/applicants');await page.reload();await page.getByLabel('Search applicants',{exact:true}).fill('sara');await page.getByText('Sara',{exact:true}).waitFor();assert.equal(await page.getByText('Ali',{exact:true}).count(),0);
 role='ADMIN';await page.goto(base+'/#admin/users/2');await page.reload();await page.getByLabel('Reason',{exact:true}).fill('Confirmed by support');await page.getByRole('button',{name:'Save access change',exact:true}).click();await page.getByText('Confirmed by support',{exact:true}).waitFor();assert.equal(reason,'Confirmed by support');
 assert.deepEqual(errors,[]);console.log('PASS: review search/empty/reset, applicant search, account reason/save/audit refresh.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
