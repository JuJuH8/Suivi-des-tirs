// Un téléphone simulé, aux dimensions d'un iPhone. TELEPHONE=webkit prend le moteur de Safari.
const P = require('playwright-core'); let nav = null;
exports.telephone = async (url, o = {}) => {
  nav = nav || (process.env.TELEPHONE === 'webkit' ? await P.webkit.launch() : await P.chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }), args: ['--no-proxy-server'] }));
  const ctx = await nav.newContext({ viewport: { width: o.w || 390, height: o.h || 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: o.sombre ? 'dark' : 'light', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' });
  const p = await ctx.newPage(), erreurs = []; p.on('console', m => { if (m.type() === 'error') erreurs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => erreurs.push('page ' + (e.stack || e).slice(0, 400))); await p.goto(url); return { p, erreurs, ctx };
};
exports.fermer = async () => { if (nav) await nav.close(); nav = null; };
