// Exécuter avec le serveur de test éphémère de dryApi et la copie Web locale.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({channel:'chrome'});
const site = 'http://127.0.0.1:3500';
const api = 'http://127.0.0.1:3501';
const chats = [], failures = [];
async function open(remember) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 840 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('trivida_guide_tour_done','true');
    for (const name of ['Dashboard','Settings']) localStorage.setItem('trivida_guide_screentour_'+name,'true');
  });
  await ctx.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === site) return route.continue();
    if (url.origin !== api) return route.abort();
    if (url.pathname.includes('/auth/')) return route.continue();
    const headers = {'Access-Control-Allow-Origin':site,'Access-Control-Allow-Headers':'Authorization,Content-Type','Access-Control-Allow-Methods':'PUT,POST,GET,DELETE,OPTIONS'};
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status:204,headers });
    if (url.pathname.endsWith('/ai/chat')) chats.push(route.request().postDataJSON().messages);
    return route.fulfill({ headers, json: {success:true,data:{content:'REPONSE_FICTIVE'}} });
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', e=>failures.push(e.message));
  await page.goto(site+'/login');
  await page.fill('input[type=email]','fixture@example.test');
  await page.fill('input[type=password]','Test-local-2026!');
  if (remember) await page.check('input[type=checkbox]');
  await page.click('button[type=submit]');
  await page.waitForURL('**/dashboard');
  await page.waitForSelector('.dash');
  const cookie = (await ctx.cookies()).find(c=>c.name==='trivida_rt');
  assert.ok(cookie?.httpOnly && cookie.sameSite==='Strict' && cookie.path==='/api/session');
  assert.equal(cookie.expires>0, remember);
  assert.equal(await page.evaluate(()=>localStorage.getItem('trivida_refresh_token')),null);
  return page;
}
const toggle = async page => {
  await page.goto(site+'/settings');
  const sw = page.locator('button[aria-label^="Consulter et analyser"]');
  await sw.waitFor();
  await page.getByText(/Cet appareil/).first().waitFor();
  const response = page.waitForResponse(r=>r.url().endsWith('/web/privacy') && r.request().method()==='PATCH');
  await sw.click();
  assert.equal((await response).status(),200);
};
async function ask(page, message) {
  await page.goto(site+'/ai');
  await page.waitForSelector('.ai-input');
  await page.waitForTimeout(350);
  await page.fill('.ai-input',message);
  await page.click('.ai-send');
  await page.waitForTimeout(600);
}
try {
  assert.equal((await fetch(api+'/fixture/reset',{method:'POST'})).status,204);
  const first = await open(true);
  const second = await open(false);
  const otherTab = await first.context().newPage();
  await otherTab.goto(site + '/dashboard');
  await otherTab.waitForSelector('.dash');
  let rotations = 0;
  first.context().on('request', request => {
    if (request.url() === site + '/api/session' && request.postDataJSON()?.action === 'refresh') rotations++;
  });
  await first.evaluate(()=>{localStorage.trivida_access_token = 'expired';});
  await Promise.all([first.reload(),otherTab.reload()]);
  await first.waitForFunction(()=>localStorage.trivida_access_token !== 'expired');
  await first.waitForTimeout(600);
  assert.equal(rotations,1);
  await otherTab.close();
  console.log('Une rotation pour deux onglets simultanés');
  await first.evaluate(()=>localStorage.setItem('trivida_web_collections_v1',JSON.stringify({transaction:[
    {id:'123',type:'depense',amount:167841,date:Date.now(),category:'Transport',description:'SECRET_FICTIF'}
  ]})));
  await toggle(second);
  await ask(first,'Bilan de ce mois MARQUEUR_FICTIF');
  assert.ok(chats[0][0].content.includes('SITUATION FINANCI'));
  assert.ok(!/167841|SECRET_FICTIF/.test(chats[0][0].content));
  await toggle(second);
  await ask(first,'Et ce mois ?');
  assert.equal(chats[1].length,2);
  assert.ok(!/MARQUEUR_FICTIF|SITUATION FINANCI|REPONSE_FICTIVE/.test(JSON.stringify(chats[1])));
  console.log('Cookies, partage entre navigateurs, minimisation et révocation validés');
  await second.goto(site+'/settings');
  await second.getByText(/Cet appareil/).first().waitFor();
  second.on('dialog', d=>d.accept());
  await second.getByRole('button',{name:'Révoquer',exact:true}).first().click();
  await second.getByRole('button',{name:'Révoquer',exact:true}).first().waitFor({state:'hidden'});
  await first.evaluate(()=>{localStorage.trivida_web_sync_queue='[{"id":"PENDING"}]';localStorage.trivida_access_token='expired';});
  await first.reload();
  await first.waitForURL('**/login');
  assert.ok(await first.evaluate(()=>localStorage.trivida_web_sync_queue?.includes('PENDING')));
  await second.clock.install();
  await second.goto(site+'/settings/pin');
  await second.locator('.pin-input').first().fill('4826');
  await second.locator('.pin-input').last().fill('4826');
  await second.click('.pin-submit');
  await second.waitForSelector('.pin-recovery-code');
  await second.clock.fastForward(310000);
  await second.waitForSelector('.auth-card');
  assert.equal(await second.locator('.app-shell').count(),0);
  await second.fill('.auth-card input','4826');
  await second.click('.auth-card button[type=submit]');
  await second.waitForSelector('.app-shell');
  console.log('Verrouillage PIN après inactivité et déverrouillage validés');
  await second.goto(site+'/settings');
  await second.fill('.auth-card input','4826');
  await second.click('.auth-card button[type=submit]');
  await second.waitForSelector('.set-page');
  await second.getByRole('button',{name:'Déconnecter tous les appareils'}).click();
  await second.waitForURL('**/login');
  assert.deepEqual(failures,[]);
  console.log('Révocation ciblée, expiration, conservation locale et déconnexion générale validées');
} finally { await browser.close(); }
