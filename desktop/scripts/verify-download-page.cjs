const {chromium}=require('@playwright/test');
const fs=require('fs');const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});let count=0;
try{for(const scenario of ['available','missing','offline','unsafe']){
const page=await browser.newPage();
await page.route('https://fonts.googleapis.com/**',r=>r.abort());await page.route('https://fonts.gstatic.com/**',r=>r.abort());
await page.route('https://hikibi.test/**',r=>r.fulfill({contentType:r.request().url().endsWith('.js')?'text/javascript':'text/html',body:fs.readFileSync(r.request().url().endsWith('.js')?'docs/release.js':'docs/index.html','utf8')}));
await page.route('https://api.github.com/**',r=>scenario==='offline'?r.fulfill({status:404,body:'{}'}):r.fulfill({json:{tag_name:'test-only',body:'Test notes <script>unsafe</script>',assets:scenario==='missing'?[]:[{name:'HIKIBIBOX_test_x64-setup.exe',state:'uploaded',browser_download_url:scenario==='unsafe'?'https://example.org/unsafe.exe':'https://github.com/Box-Hibi/Hikibi-Box/releases/download/test-only/HIKIBIBOX_test_x64-setup.exe'}]}}));
await page.goto('https://hikibi.test/');await page.waitForFunction(()=>!document.getElementById('release-info').textContent.startsWith('Consultando'));
assert.equal(await page.locator('[data-repo]').first().getAttribute('href'),'https://github.com/Box-Hibi/Hikibi-Box');
assert.equal(await page.locator('[data-dl]').first().getAttribute('aria-disabled'),scenario==='available'?null:'true');
assert.equal(await page.locator('#release-notes script').count(),0);
assert.equal(await page.locator('body').evaluate(e=>getComputedStyle(e).userSelect),'none');assert.equal(await page.locator('.req').first().evaluate(e=>getComputedStyle(e).userSelect),'text');
for(const theme of ['light','dark']){await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);assert.equal(await page.locator('html').getAttribute('data-theme'),theme);await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
await page.close();count++;console.log('PASS '+scenario);
}}finally{await browser.close()}console.log(count+' website scenarios passed (mocked release metadata; not public deployment verification).');})().catch(e=>{console.error(e);process.exitCode=1});
