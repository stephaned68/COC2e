const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  // Lecture des fichiers de la fiche (adapte les noms si besoin)
  const htmlContent = fs.readFileSync('dist-roll20/coc2e.html', 'utf8');
  const cssContent = fs.readFileSync('dist-roll20/coc2e.css', 'utf8');

  const campaignId = process.env.ROLL20_CAMPAIGN_ID;
  const sessionCookie = process.env.ROLL20_SESSION;

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();

  // Injection du cookie de session pour contourner le login/captcha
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
  await page.goto(settingsUrl, { waitUntil: 'networkidle' });

  // Vérification que la session est toujours valide
  if (page.url().includes('login')) {
    throw new Error('La session Roll20 a expiré. Mets à jour le secret ROLL20_SESSION.');
  }

  // Clic sur l'onglet HTML Layout et injection via l'API interne d'Ace Editor
  await page.click('a[href="#html"]');
  await page.evaluate((html) => {
    const editor = ace.edit('htmleditor');
    editor.setValue(html, -1);
  }, htmlContent);

  // Clic sur l'onglet CSS Styling et injection
  await page.click('a[href="#css"]');
  await page.evaluate((css) => {
    const editor = ace.edit('csseditor');
    editor.setValue(css, -1);
  }, cssContent);

  // Sauvegarde des modifications
  console.log('Sauvegarde de la fiche...');
  await page.click('#savechanges');
  
  // Attente de la confirmation de sauvegarde
  await page.waitForTimeout(3000);
  console.log('Déploiement terminé avec succès !');

  await browser.close();
})();
