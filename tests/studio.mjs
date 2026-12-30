import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';
import os from 'node:os';

const origin = 'http://127.0.0.1:' + Number(process.env.STUDIO_PORT || 3000);
const out = fs.mkdtempSync(os.tmpdir() + '/studio-');
console.log(out);
const browser = await chromium.launch({channel:'chrome'});
try {
  const ctx = await browser.newContext({serviceWorkers:'block', viewport:{width:1280,height:850}});
  const user = {name:'Amina DEMO_PRIVATE_A',email:'studio@example.test',id:'fixture',_id:'fixture',plan:'free'};
  let denied = 0;
  const logs = [], errors = [];
  await ctx.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin && url.pathname === '/api/session') {
      const action = request.postDataJSON().action;
      return route.fulfill({json:{success:true,data: action === 'sessions' ? [] : {token:'local-test',remember:true}}});
    }
    if (url.origin === origin && ['GET','HEAD'].includes(request.method()) && !url.pathname.startsWith('/api/')) return route.continue();
    if (!['http://127.0.0.1:3499','http://127.0.0.1:5000','http://127.0.0.1:3501'].includes(url.origin)) return route.abort();
    const headers = {'access-control-allow-origin':origin,'access-control-allow-headers':'* , Authorization','access-control-allow-methods':'POST,GET,OPTIONS,PUT,DELETE,PATCH'};
    if (request.method() === 'OPTIONS') return route.fulfill({status:204, headers});
    const login = url.pathname.endsWith('/auth/login');
    const valid = !login || (request.postDataJSON().email === user.email && request.postDataJSON().password === 'Fixture-Valid1');
    if (!valid) denied++;
    const data = url.pathname.endsWith('/web/privacy') ? {analyticsEnabled:false,aiFinancialContextEnabled:false,intelSimpleActionsEnabled:false,intelSensitiveActionsEnabled:false} : login ? {token:'local-test',refreshToken:'local-refresh',user} : url.pathname.endsWith('/profile') ? user : {};
    return route.fulfill({status:valid ? 200 : 401, headers,json:valid ? {success:true,data} : {success:false,message:'Accès refusé'}});
  });
  await ctx.addInitScript(() => {
    localStorage.setItem('trivida_guide_tour_done','true');
    for(const name of ['Dashboard','Business','Savings','DebtManagement','Transactions','Settings','About'])
      localStorage.setItem('trivida_guide_screentour_'+name,'true');
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror', e=>errors.push(e.message));
  page.on('console', m=>logs.push(m.text()));
  await page.goto(origin+'/dashboard');
  await page.waitForURL('**/login');
  await page.fill('input[type=email]',user.email);
  await page.fill('input[type=password]','Fixture-Wrong1');
  await page.click('button[type=submit]');
  await page.getByText(/refusé/i).first().waitFor();
  assert.equal(new URL(page.url()).pathname,'/login');
  await page.fill('input[type=password]','Fixture-Valid1');
  await page.click('button[type=submit]');
  await page.waitForURL('**/dashboard');
  await page.waitForSelector('.dash');
  await page.evaluate(()=>localStorage.setItem('trivida_web_collections_v1',JSON.stringify({transaction:
    ['Salaire','Transport','Alimentation'].map((category,i)=>({category,id:'local-'+i,type:i?'depense':'revenu',date:Date.now(),amount:[650000,45000,122000][i]}))})));
  const routes = await page.locator('.sidebar .nav-item').evaluateAll(nodes=>nodes.map(n=>n.pathname));
  routes.push('/settings/pin','/transactions/new');
  assert.equal(routes.length,23);
  routes.unshift(...routes.splice(routes.indexOf('/settings'),1));
  let checks=0;
  for (const path of routes) {
    await page.goto(origin+path);
    await page.waitForSelector('.main-content');
    await page.waitForFunction(()=>document.querySelector('.main-content')?.innerText.trim());
    await page.waitForTimeout(270);
    assert.equal(new URL(page.url()).pathname,path);
    assert.ok((await page.innerText('.main-content')).trim(),path);
    for(const width of [1280,320,768,900,901,1440,390]) {
      await page.setViewportSize({width,height:850});
      await page.emulateMedia({reducedMotion:width===390?'reduce':'no-preference'});
      const overflow = await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      if(overflow>1) errors.push([path,width,overflow]);
      if([1280,390].includes(width)) {
        await page.evaluate(theme=>document.documentElement.dataset.theme=theme,width===390?'dark':'light');
        await sharp(await page.screenshot({animations:'disabled'})).resize(width===390?320:800).toFile(out+'/'+path.replaceAll('/','-')+width+'.png');
      }
      checks++;
    }
    if (path === '/settings') {
      assert.equal((await page.textContent('.profile-elite')).trim(),'Gratuit');
      await page.focus('.profile-edit');
      await page.keyboard.press('Enter');
      await page.waitForSelector('dialog.modal-overlay[open]');
      assert.ok(await page.evaluate(()=>document.activeElement.closest('dialog') !== null));
      await page.keyboard.press('Escape');
      await page.waitForSelector('dialog.modal-overlay',{state:'hidden'});
      await page.waitForTimeout(150);
      if (!await page.locator('.profile-edit:focus').count()) errors.push('Retour du focus sur Modifier');
    }
    if(path === '/dashboard') assert.ok((await page.innerText('.dash-hero-amount')).replace(/\s/g,'').includes('483000'));
    console.log(path, errors.length);
  }
  await page.click('.tx-submit');
  await page.getByText('Veuillez saisir un montant valide').waitFor();
  await page.click('.mobile-menu-btn');
  await page.fill('.studio-menu input','epargne');
  assert.equal(await page.locator('.studio-menu a.nav-item').count(),1);
  await page.keyboard.press('Enter');
  await page.waitForURL('**/savings');
  await page.setViewportSize({width:1280,height:850});
  await page.keyboard.press('Control+k');
  await page.waitForSelector('dialog.studio-menu[open]');
  await page.keyboard.press('Escape');
  await page.waitForSelector('dialog.studio-menu',{state:'hidden'});
  await page.click('.topbar [aria-label="Se déconnecter"]');
  await page.waitForURL('**/login');
  await page.waitForSelector('input[type=email]');
  const channels={view:await page.innerText('body'),logs};
  fs.writeFileSync(out+'/privacy.json',JSON.stringify({forbiddenMarkers:['DEMO_PRIVATE_A'],channels,effects:{denied:{expected:1,observed:denied}}}));
  assert.ok(!JSON.stringify(channels).includes('DEMO_PRIVATE_A'));
  console.log({checks,errors});
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
