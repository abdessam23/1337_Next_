// Uses synthetic responses; never changes real reviews.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch();try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let reviews=[{id:2,title:'Own anonymous review',company:'Atlas',content:'Original text',is_anonymous:true,author:'Anonymous student',is_owner:true},{id:3,title:'Someone else',company:'Other',content:'Other text',author:'Other student',is_owner:false}];let fail=true,deleted=0;
 await page.addInitScript(()=>localStorage.setItem('zineb_tokens',JSON.stringify({access:'fixture',refresh:'fixture'})));
 await page.route('**/api/**',route=>{const req=route.request(),path=new URL(req.url()).pathname;
  if(path==='/api/auth/me/')return route.fulfill({json:{id:1,username:'fixture',role:'STUDENT'}});
  if(path==='/api/profiles/student/notifications/')return route.fulfill({json:[]});
  if(path==='/api/profiles/experiences/')return route.fulfill({json:reviews});
  if(path==='/api/profiles/experiences/2/' && req.method()==='PATCH'){
   if(fail)return route.fulfill({status:503,json:{detail:'Test failure'}});
   reviews[0]={...reviews[0],...req.postDataJSON()};return route.fulfill({json:reviews[0]});
  }
  if(path==='/api/profiles/experiences/2/' && req.method()==='DELETE'){deleted++;reviews=reviews.filter(r=>r.id!==2);return route.fulfill({status:204,body:''});}
  throw Error('Unexpected request '+path);
 });
 await page.goto((process.env.ADMIN_TEST_URL || 'http://127.0.0.1:5173')+'/#reviews');
 await page.getByLabel('Experience actions',{exact:true}).waitFor();assert.equal(await page.getByLabel('Experience actions',{exact:true}).count(),1);
 await page.getByLabel('Experience actions',{exact:true}).click();
 await page.getByRole('button',{name:'Edit review',exact:true}).click();
 await page.getByLabel('Company',{exact:true}).fill('');assert.equal(await page.getByLabel('Company',{exact:true}).evaluate(e=>e.checkValidity()),false);
 await page.getByLabel('Company',{exact:true}).fill('New company');await page.getByLabel('Title',{exact:true}).fill('Updated review');
 await page.getByRole('button',{name:'Save review',exact:true}).click();await page.getByRole('alert').waitFor();assert.equal(await page.getByLabel('Title',{exact:true}).inputValue(),'Updated review');
 fail=false;await page.getByRole('button',{name:'Save review',exact:true}).click();await page.getByRole('heading',{name:'Updated review',exact:true}).waitFor();
 await page.reload();await page.getByRole('heading',{name:'Updated review',exact:true}).waitFor();
 await page.getByLabel('Experience actions',{exact:true}).click();await page.getByRole('button',{name:'Delete review',exact:true}).click();await page.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(deleted,0);
 await page.getByLabel('Experience actions',{exact:true}).click();await page.getByRole('button',{name:'Delete review',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Delete review',exact:true}).click();
 await page.getByRole('heading',{name:'Updated review',exact:true}).waitFor({state:'detached'});assert.equal(deleted,1);await page.getByRole('heading',{name:'Someone else',exact:true}).waitFor();assert.deepEqual(errors,[]);
 console.log('PASS: anonymous owner controls, required company, failed edit retention/retry, saved edit reload, deletion cancel/confirm; no page errors.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
