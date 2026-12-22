/* Dernières publications de la page Facebook du club, sans compte (lecture seule).
   À exécuter dans un onglet ouvert sur https://www.facebook.com/ESSMAssociationOfficiel, avec le Chrome du Mac mini Agents.
   Ferme la fenêtre de connexion avec sa croix, ne remplit et n'envoie jamais rien.
   Résultat : window.__posts, un texte par publication (date | identifiants | nombre de photos | texte), du plus récent au plus ancien. */
window.__posts = await (async () => {
  const pause = n => new Promise(z => setTimeout(z, n)), MSG = '[data-ad-preview=message],[data-ad-comet-preview=message]', MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const fermer = () => document.querySelectorAll('[role=dialog] [aria-label="Fermer"]').forEach(x => x.click()), propre = t => (t || '').replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  const titres = () => [...document.querySelectorAll('h2')].filter(h => /ESSM Le Portel Association/.test(h.innerText) && !h.closest('[role=dialog]'));
  const vus = new Map(), noter = () => { const T = titres(); for (const h of T) {
    let c = h; while (c.parentElement && !T.some(x => x !== h && c.parentElement.contains(x)) && c.parentElement !== document.body) c = c.parentElement;
    const t = propre(c.innerText), ids = [...new Set([...c.querySelectorAll('a[href]')].map(a => { const r = /fbid=(\d+)/.exec(a.href) || /posts\/(pfbid\w+)/.exec(a.href) || /set=(a\.\d+)/.exec(a.href) || /(reel\/\d+|videos\/\d+)/.exec(a.href); return r && r[1]; }).filter(Boolean))];
    if (!ids.length) continue; const j = /(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) (\d{1,2}) (\S+) (\d{4}) à (\d{1,2}):(\d\d)/i.exec(t), p = /(?:^|\n)\+(\d+)(?:\n|$)/.exec(t), nb = /a (\d+) nouvelles photos/.exec(t), ph = ids.filter(i => /^\d+$/.test(i));
    const date = j ? j[3] + '-' + String(MOIS.indexOf(j[2].toLowerCase()) + 1).padStart(2, '0') + '-' + j[1].padStart(2, '0') + ' ' + j[4].padStart(2, '0') + 'h' + j[5] : 'date non lue';
    const m = [...c.querySelectorAll(MSG)].map(e => propre(e.innerText)).filter(Boolean), autres = [...c.querySelectorAll('h3,h4')].map(x => propre(x.innerText)).filter(x => x && !/ESSM Le Portel Association/.test(x) && x.length < 60).slice(0, 1);
    const album = [...c.querySelectorAll('a[href*="set=a."]')].map(x => propre(x.innerText)).filter(x => x && x.length < 80)[0];
    const texte = [nb ? '(album' + (album ? ' « ' + album + ' »' : '') + ')' : '', autres.length ? '(partage de ' + autres[0] + ')' : '', ...m].filter(Boolean).join(' '), k = date === 'date non lue' ? ids[0] : date, a = vus.get(k), net = i => /^(pfbid|a\.)/.test(i);
    if (!a || net(ids[0]) > net(a.ids[0]) || (net(ids[0]) === net(a.ids[0]) && texte.length > a.texte.length)) vus.set(k, { date, ids: ids.slice(0, 6), photos: nb ? +nb[1] : ph.length + (p ? +p[1] : 0), texte });
  } };
  window.scrollTo(0, 0);
  for (let i = 0; i < 13; i++) { fermer(); await pause(350); document.querySelectorAll(MSG).forEach(e => [...e.querySelectorAll('[role=button]')].filter(b => /En voir plus/.test(b.innerText)).forEach(b => b.click())); await pause(350); noter(); window.scrollBy(0, 600); await pause(650); }
  fermer(); await pause(300); noter(); window.scrollTo(0, 0);
  return [...vus.values()].sort((a, b) => b.date.localeCompare(a.date)).map(v => v.date + ' | ' + v.ids.join(' ') + ' | ' + v.photos + ' photo(s) | ' + v.texte);
})();
[__posts.length + ' publications', ...__posts.map(p => p.replace(/\n/g, ' ⏎ ').slice(0, 150))]
