/* Le lecteur tourne ici, à part de l'écran, sur cet ordinateur. Il ne fait aucun appel réseau : il reçoit des pixels et renvoie du texte. */
'use strict';
importScripts('npa.js', 'image.js', 'feuille.js', 'ocr.js', 'regles.js', 'lien.js', 'elo.js', 'code.js', 'lire.js', 'lettres.js', '../vendor/tesseract-core.js', '../vendor/zxing-lecteur.js');

const octets = b64 => { const s = atob(b64), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; };
const ouvrirGzip = async o => new Uint8Array(await new Response(new Blob([o]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const lireFichier = async (u, suivre) => {
  const r = await fetch(u); if (!r.ok) throw new Error('moteur introuvable'); const L = []; let n = 0;
  if (r.body && suivre) { const l = r.body.getReader(); for (;;) { const { done, value } = await l.read(); if (done) break; L.push(value); n += value.length; suivre(n); } } else { const b = new Uint8Array(await r.arrayBuffer()); L.push(b); n = b.length; }
  const o = new Uint8Array(n); let p = 0; for (const m of L) { o.set(m, p); p += m.length; } return o;
};
const lireCode = image => ZXingWASM.readBarcodes(image, { formats: ['DataMatrix'], maxNumberOfSymbols: 2, tryHarder: true });

const pret = (async () => {
  const wasm = await lireFichier('../vendor/tesseract-core.wasm', n => postMessage({ q: 'charge', part: Math.min(1, n / 3469078) })), code = await lireFichier('../vendor/zxing_reader.wasm');
  ZXingWASM.prepareZXingModule({ overrides: { wasmBinary: code.buffer }, fireImmediately: false });
  const lettres = {}; for (const l in LETTRES) lettres[l] = await ouvrirGzip(octets(LETTRES[l])); self.LETTRES = null;
  const ocr = await Moteur.ouvrirOcr(TesseractCore, lettres, { wasmBinary: wasm }); postMessage({ q: 'pret' }); return ocr;
})();
pret.catch(e => postMessage({ q: 'panne', m: String(e && e.message || e) }));

onmessage = async ({ data }) => {
  try {
    const ocr = await pret, { id, pixels, w, h, annee } = data, px = new Uint8ClampedArray(pixels);
    let codes = []; try { codes = await Moteur.chercherCode(lireCode, px, w, h); } catch (e) { console.warn('code', e); } // sans le code, l'étiquette se lit quand même
    const r = Moteur.lireFeuille(ocr, px, w, h, { annee, codes, suivi: (n, d) => postMessage({ q: 'etape', id, n, d }) }), image = r.image.buffer; delete r.image;
    postMessage({ q: 'lue', id, r, image }, [image]);
  } catch (e) { postMessage({ q: 'erreur', id: data.id, m: String(e && e.stack || e) }); }
};
