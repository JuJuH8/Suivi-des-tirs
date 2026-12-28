/* Règles du stand : contrôles et calculs, sans image. */
(function (racine) {
  'use strict';
  const M = racine.Moteur = racine.Moteur || {};

  /* Numéro AVS : 13 chiffres, commence par 756, le dernier est une clé calculée sur les douze autres. */
  function cleAvs(n) {
    if (!/^756\d{10}$/.test(n)) return false;
    let s = 0; for (let i = 0; i < 12; i++) s += +n[i] * (i % 2 ? 3 : 1);
    return (10 - s % 10) % 10 === +n[12];
  }
  const ecrireAvs = n => n.replace(/^(\d{3})(\d{4})(\d{4})(\d{2})$/, '$1.$2.$3.$4');

  /* Date JJ.MM.AAAA plausible pour un tireur (10 à 100 ans). */
  function dateValide(t, annee) {
    const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(t); if (!m) return false;
    const j = +m[1], mo = +m[2], a = +m[3], d = new Date(a, mo - 1, j);
    return d.getFullYear() === a && d.getMonth() === mo - 1 && d.getDate() === j && annee - a >= 10 && annee - a <= 100;
  }

  /* Catégorie d'âge, comme dans le premier suivi : âge atteint dans l'année du tir. */
  const CATEGORIES = [['JJ', 10, 16, 'Adolescent'], ['JS/J', 17, 20, 'Jeune tireur, junior'], ['E/S A', 21, 59, 'Élite, senior'], ['V', 60, 69, 'Vétéran'], ['SV', 70, 120, 'Senior vétéran']];
  function categorie(naissance, annee) {
    const a = /(\d{4})$/.exec(naissance || ''); if (!a) return '';
    const c = CATEGORIES.find(c => annee - a[1] >= c[1] && annee - a[1] <= c[2]); return c ? c[0] : '';
  }

  /* Programmes : nombre de coups et valeur maximale de chaque coup, dans l'ordre du tir. */
  const rep = (n, v) => Array(n).fill(v);
  const PROGRAMMES = {
    'to-300': { coups: 20, max: [...rep(5, 5), ...rep(15, 4)], minimum: 42 },
    'tc-300': { coups: 18, max: rep(18, 4) },
    'to-25': { coups: 20, max: rep(20, 10), minimum: 120 },
    'tc-25': { coups: 18, max: rep(18, 10) }
  };

  /* Vérifie une liste de coups contre le total imprimé et le programme. */
  function verifierCoups(prog, coups, total) {
    const p = PROGRAMMES[prog], s = coups.reduce((a, b) => a + b, 0), pb = [];
    if (coups.length !== p.coups) pb.push(`${coups.length} coups lus au lieu de ${p.coups}`);
    if (coups.some((c, i) => c > (p.max[i] === undefined ? Math.max(...p.max) : p.max[i]))) pb.push('un coup dépasse le maximum');
    if (total === null) pb.push('total non lu'); else if (s !== total) pb.push(`la somme fait ${s}, la feuille dit ${total}`);
    return pb;
  }
  /* Tir obligatoire réussi : assez de points et pas plus de trois zéros. */
  const reussi = (prog, coups, total) => { const p = PROGRAMMES[prog]; return !p.minimum ? null : total >= p.minimum && coups.filter(c => c === 0).length <= 3; };

  let npa = null;
  const plat = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
  function localites(code) {
    if (!npa) { npa = new Map(); for (const l of (racine.NPA_SUISSES || '').split('|')) { const [c, n] = l.split('='); if (n) for (const k of c.split(',')) npa.set(k, n.split(' - ')); } }
    return npa.get(code) || [];
  }
  function ecart(a, b) {
    const p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { let d = p[0]; p[0] = i; for (let j = 1; j <= b.length; j++) { const t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] !== b[j - 1])); d = t; } }
    return p[b.length];
  }
  /* La localité lue est-elle bien celle de ce NPA ? Si oui, on reprend l'orthographe officielle. */
  function confirmerLieu(code, nom) {
    const canton = /\s([A-Z]{2})$/.exec(nom), n = plat(nom.replace(/\s[A-Z]{2}$/, ''));
    let best = null;
    for (const l of localites(code)) { const m = plat(l.replace(/\s[A-Z]{2}$/, '')), e = ecart(n, m); if (e <= Math.max(1, Math.floor(m.length / 6)) && (!best || e < best.e)) best = { l, e }; }
    return best ? { lieu: best.l.replace(/\s[A-Z]{2}$/, '') + (canton ? ' ' + canton[1] : ''), sur: true } : { lieu: nom, sur: false };
  }

  Object.assign(M, { cleAvs, ecrireAvs, dateValide, categorie, CATEGORIES, PROGRAMMES, verifierCoups, reussi, localites, confirmerLieu, ecart, plat });
})(typeof self !== 'undefined' ? self : globalThis);
