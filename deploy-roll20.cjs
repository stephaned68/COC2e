const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const htmlContent = fs.readFileSync('dist-roll20/coc2e.html', 'utf8');
  const cssContent = fs.readFileSync('dist-roll20/coc2e.css', 'utf8');

  const campaignId = process.env.ROLL20_CAMPAIGN_ID;
  const sessionCookie = process.env.ROLL20_SESSION;

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    // Ajout d'un User-Agent classique pour éviter les blocages basiques
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  });

  await context.addCookies([{
    name: 'rack.session',
    value: sessionCookie,
    domain: '.roll20.net',
    path: '/',
    httpOnly: true,
    secure: true
  }]);

  const page = await context.newPage();
  const settingsUrl = `https://app.roll20.net/campaigns/campaignsettings/${campaignId}`;

  console.log(`Navigation vers ${settingsUrl}...`);
  // Correction : 'domcontentloaded' au lieu de 'networkidle' + timeout étendu à 60s
  await page.goto(settingsUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });

  if (page.url().includes('login')) {
    throw new Error('La session Roll20 a expiré ou le cookie est invalide.');
  }

  // Attente explicite que l'éditeur de fiche soit chargé dans la page
  await page.waitForSelector('a[href="#html"]', { timeout: 30000 });

  console.log('Injection du HTML...');
  await page.click('a[href="#html"]');
  await page.evaluate((html) => {
    const editor = ace.edit('htmleditor');
    editor.setValue(html, -1);
  }, htmlContent);

  console.log('Injection du CSS...');
  await page.click('a[href="#css"]');
  await page.evaluate((css) => {
    const editor = ace.edit('csseditor');
    editor.setValue(css, -1);
  }, cssContent);

  console.log('Sauvegarde de la fiche...');
  await page.click('#savechanges');
  
  await page.waitForTimeout(3000);
  console.log('Déploiement terminé avec succès !');

  await browser.close();
})();
