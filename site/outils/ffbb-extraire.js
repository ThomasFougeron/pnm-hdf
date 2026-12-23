/* Relevé FFBB de toutes les équipes de l'ESSM : poules, classements, matchs, logos, comparé au relevé déjà en ligne.
   À exécuter dans un onglet ouvert sur competitions.ffbb.com, avec le Chrome du Mac mini Agents (lecture seule).
   Renvoie un résumé. Les modifications sont dans window.__paquets (textes de 850 caractères au plus), à noter telles
   quelles dans un fichier, un paquet après l'autre ; l'empreinte finale (window.__fin) permet à depot.py de tout vérifier. */
window.__ffbb = await (async () => {
  const CLUB = '/ligues/hdf/comites/0062/clubs/hdf0062008', ORG = '10394';
  const net = s => s.replace(/\\\\/g, '\\').replace(/\\"/g, '"');
  const lire = async u => { const r = await fetch(u); if (r.status === 404) return ''; /* ancienne phase retirée du site */ if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + u); await new Promise(z => setTimeout(z, 200)); return net(await r.text()); };
  const listes = (h, cle) => { const out = []; let de = 0;
    while (true) { const i = h.indexOf('"' + cle + '":[', de); if (i < 0) break; const st = i + cle.length + 3; let j = st + 1, d = 1, s = false;
      for (; j < h.length && d > 0; j++) { const c = h[j]; if (s) { if (c === '\\') { j++; continue } if (c === '"') s = false; continue }
        if (c === '"') s = true; else if (c === '[' || c === '{') d++; else if (c === ']' || c === '}') d--; }
      try { out.push(JSON.parse(h.slice(st, j))) } catch (e) {} de = j; } return out; };
  const id = v => v && typeof v === 'object' ? v.id : v, nb = v => v === null || v === undefined || v === '' ? null : +v;
  // 1. les compétitions où le club est engagé (hors amicaux)
  /* __rapide = { comps: [adresses], nous: [équipes] } : ne relit que ces compétitions (scores-local.mjs) */
  const R = window.__rapide, fiche = R ? '' : await lire(CLUB), ids = R ? R.nous : [...new Set([...fiche.matchAll(new RegExp(CLUB + '/equipes/(\\d{12,})', 'g'))].map(x => x[1]))], comps = {};
  if (R) R.comps.forEach(u => { comps[u] = 1; }); else for (const e of ids) { const t = await lire(CLUB + '/equipes/' + e);
    for (const m of t.matchAll(/((?:\/ligues\/[a-z0-9]+(?:\/comites\/\d+)?)?\/competitions\/[a-z0-9-]+)\?[^"<\s]*poule/gi)) if (!/\/ami/.test(m[1])) comps[m[1]] = 1; }
  window.__comps = Object.keys(comps);
  // 2. pour chacune : phases, poules, classements, puis tous les matchs
  const equipes = {}, poules = [];
  const note = e => { if (!e || !id(e)) return null; const k = id(e), o = e.idOrganisme || {}; const q = equipes[k] = equipes[k] || { nom: e.nomOfficiel || e.nom || '', num: e.numeroEquipe || '' };
    if (o.id) q.org = o.id; const l = e.logo || o.logo; if (id(l)) q.logo = id(l); return k; };
  for (const u of Object.keys(comps)) {
    const t = await lire(u + '/classement');
    const ph = listes(t, 'phases').filter(Array.isArray).sort((a, b) => JSON.stringify(b).length - JSON.stringify(a).length)[0] || [];
    let vus = {}, premier = ph[0] && ph[0].poules && ph[0].poules[0];
    const page = await lire(u + (premier ? '?phase=' + ph[0].id + '&poule=' + premier.id : ''));
    for (const m of listes(page, 'rencontres').flat()) if (m && m.id) vus[m.id] = m;
    const tous = Object.values(vus);
    for (const p of ph) for (const q of p.poules || []) {
      const ms = tous.filter(m => id(m.idPoule) === q.id); (q.classements || []).forEach(c => note(c.idEngagement)); ms.forEach(m => { note(m.idEngagementEquipe1); note(m.idEngagementEquipe2); });
      const nous = new Set([...(q.classements || []).map(c => id(c.idEngagement)), ...ms.flatMap(m => [id(m.idEngagementEquipe1), id(m.idEngagementEquipe2)])].filter(k => k && (equipes[k].org === ORG || ids.includes(k))));
      if (!nous.size) continue;
      poules.push({ comp: u.split('/').pop(), phase: p.nom, phaseId: p.id, poule: q.nom, id: q.id, nous: [...nous],
        cl: (q.classements || []).sort((a, b) => a.position - b.position).filter(c => id(c.idEngagement)).map(c => [id(c.idEngagement), nb(c.points), nb(c.matchJoues), nb(c.gagnes), nb(c.perdus), nb(c.nuls), nb(c.paniersMarques), nb(c.paniersEncaisses), nb(c.penalites) || 0]),
        ms: ms.sort((a, b) => a.date_rencontre < b.date_rencontre ? -1 : 1).map(m => { const a = id(m.idEngagementEquipe1) || null, b = id(m.idEngagementEquipe2) || null, r = [nb(m.numeroJournee), m.date_rencontre.slice(0, 16), a, b, m.joue ? nb(m.resultatEquipe1) : null, m.joue ? nb(m.resultatEquipe2) : null];
          if (nous.has(a) || nous.has(b)) r.push(m.numero, m.salle ? m.salle.libelle : '', m.salle && m.salle.cartographie ? m.salle.cartographie.ville : ''); return r; }) });
    }
  }
  const utiles = new Set(poules.flatMap(p => [...p.cl.map(c => c[0]), ...p.ms.flatMap(m => [m[2], m[3]])]));
  for (const k in equipes) if (!utiles.has(k)) delete equipes[k];
  return { club: 'ESSM Le Portel', maj: new Date().toISOString(), equipes, poules };
})();
/* mise à plat : mêmes lignes et même empreinte que site/outils/releve.py */
await (async () => {
  const F = window.__ffbb, CLE = { C: 3, E: 2, M: 4, P: 2 }, net = v => v === null || v === undefined ? '' : String(v).replace(/\|/g, '/').replace(/\n/g, ' ').trim();
  const sha = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
  const L = [], met = l => L.push(l.map(net).join('|'));
  for (const [k, e] of Object.entries(F.equipes)) met(['E', k, e.nom, e.num, e.org, e.logo]);
  for (const p of F.poules) {
    met(['P', p.id, p.comp, p.phase, p.phaseId, p.poule, [...p.nous].sort().join(',')]); p.cl.forEach((c, i) => met(['C', p.id, c[0], i + 1, ...c.slice(1)]));
    const vus = {}; for (const m of p.ms) { const a = m[2] || 'x' + net(m[0]), b = m[3] || 'x' + net(m[0]), k = a + '>' + b; vus[k] = (vus[k] || 0) + 1; met(['M', p.id, a, b + (vus[k] > 1 ? '#' + vus[k] : ''), m[0], m[1], m[4], m[5], ...m.slice(6, 9), '', '', ''].slice(0, 11)); }
  }
  const r = await fetch('https://www.essm-leportel.fr/site/donnees/ffbb.txt?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('relevé en ligne illisible : HTTP ' + r.status);
  const B = (await r.text()).trimEnd().split('\n').slice(1), champ = (l, n) => l.split('|')[n];
  /* une poule retirée du site FFBB (phase finie) garde ses dernières données */
  const ici = new Set(F.poules.map(p => p.id)), perdues = new Set(B.filter(l => l[0] === 'P' && !ici.has(champ(l, 1))).map(l => champ(l, 1))), garde = B.filter(l => 'CMP'.includes(l[0]) && perdues.has(champ(l, 1)));
  const eq = new Set(L.filter(l => l[0] === 'E').map(l => champ(l, 1))), cite = new Set(garde.flatMap(l => l.split('|').slice(2, 4))); L.push(...garde, ...B.filter(l => l[0] === 'E' && !eq.has(champ(l, 1)) && cite.has(champ(l, 1))));
  L.sort();
  const cle = l => l.split('|').slice(0, CLE[l[0]]).join('|'), rang = {}; B.forEach((l, i) => { rang[cle(l)] = i; });
  const D = [], vu = new Set(); for (const l of L) { const k = cle(l), i = rang[k]; if (i === undefined) D.push('+' + l); else { vu.add(i); if (B[i] !== l) D.push('=' + i + l.slice(k.length)); } }
  B.forEach((l, i) => { if (!vu.has(i)) D.push('-' + i); });
  window.__lignes = L; const paquets = []; let q = ''; for (const l of D) { if (q && q.length + l.length > 849) { paquets.push(q); q = ''; } q += (q ? '\n' : '') + l; } if (q) paquets.push(q);
  window.__paquets = paquets; window.__base = await sha(B.join('\n')); window.__fin = await sha(L.join('\n'));
  const joues = l => l.filter(x => x[0] === 'M' && champ(x, 6) !== '').length;
  window.__resume = 'poules ' + F.poules.length + ' (+ ' + perdues.size + ' gardées) | équipes ' + Object.keys(F.equipes).length + ' | matchs ' + L.filter(l => l[0] === 'M').length + ' | joués ' + joues(L) + ' (en ligne ' + joues(B) + ') | lignes modifiées ' + D.length + ' | paquets ' + paquets.length + ' | relevé ' + F.maj;
})();
[__resume, 'base ' + __base, 'fin ' + __fin]
