/* Mise en forme commune : dates, matchs, liens Agenda et Itinéraire. Les données sont dans donnees.js. */
(function () {
  var E = window.ESSM;
  if (!E) return;
  var J = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  var JL = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  var M = ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var ML = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var LOGO = 'img/logo-essm.webp';
  function jour(s) { return new Date(s + 'T12:00:00Z'); }
  function iso(x) { return x.toISOString().slice(0, 10); }
  function dernierDimanche(a, mois) { var x = new Date(Date.UTC(a, mois + 1, 0, 12)); x.setUTCDate(x.getUTCDate() - x.getUTCDay()); return iso(x); }
  function fuseau(s) { var a = +s.slice(0, 4); return s >= dernierDimanche(a, 2) && s < dernierDimanche(a, 9) ? '+02:00' : '+01:00'; }
  function utc(t) { return new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, ''); }
  E.logo = LOGO;
  E.jour = jour;
  E.mois = ML;
  E.dateCourte = function (s) { var x = jour(s); return J[x.getUTCDay()] + ' ' + x.getUTCDate() + ' ' + M[x.getUTCMonth()]; };
  E.dateLongue = function (s) { var x = jour(s); return JL[x.getUTCDay()] + ' ' + x.getUTCDate() + ' ' + ML[x.getUTCMonth()]; };
  E.heure = function (h) { return h ? h.replace(/^0/, '').replace(':00', 'h').replace(':', 'h') : ''; };
  E.debut = function (m) { return Date.parse(m.d + 'T' + (m.h || '12:00') + ':00' + fuseau(m.d)); };
  E.samedi = function (s) { var x = jour(s); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 1) % 7)); return iso(x); };
  E.lendemain = function (s) { var x = jour(s); x.setUTCDate(x.getUTCDate() + 1); return iso(x); };
  E.equipe = function (id) { return E.equipes.filter(function (e) { return e.id === id; })[0]; };
  E.aVenir = function (id, t) { return E.matchs.filter(function (m) { return !m.ex && (!id || m.t === id) && E.debut(m) + 7200000 > t; }); };
  E.rebours = function (fin, t) {
    var s = Math.max(0, Math.floor((fin - t) / 1000)), p = function (n) { return String(n).padStart(2, '0'); };
    return p(Math.floor(s / 86400)) + ' j ' + p(Math.floor(s / 3600) % 24) + ' h ' + p(Math.floor(s / 60) % 60) + ' m ' + p(s % 60) + ' s';
  };
  E.carte = function (m) {
    var e = E.equipe(m.t), dom = !!m.dom, lieu = m.ex ? '' : m.salle + ', ' + m.ville;
    var titre = dom ? 'ESSM Le Portel – ' + m.adv : m.adv + ' – ESSM Le Portel';
    var t = m.ex ? 0 : E.debut(m);
    return {
      comp: e.nom, niveau: e.niveau, page: e.page, ini: m.ini, logo: m.logo || '', sigle: m.logo ? '' : m.ini, home: dom, away: !dom, ex: !!m.ex, joue: !m.ex,
      date: E.dateCourte(m.d), heure: E.heure(m.h), when: E.dateCourte(m.d) + ' ' + E.heure(m.h),
      first: dom ? 'ESSM Le Portel' : m.adv, second: dom ? m.adv : 'ESSM Le Portel', court1: dom ? 'ESSM' : m.adv, court2: dom ? m.adv : 'ESSM', salle: dom ? m.salle : lieu,
      c1: dom ? '#FF9A3D' : '#F4F6F2', c2: dom ? '#F4F6F2' : '#FF9A3D',
      tag: dom ? 'Domicile' : 'Extérieur', tagColor: dom ? '#FF9A3D' : '#F4F6F2',
      place: lieu, note: m.inv ? 'Match inversé à la demande des deux clubs' : '', inv: !!m.inv,
      cls: m.ex ? 'li ex' : dom ? 'li dom' : 'li', clsEq: m.ex ? 'li ex' : dom ? 'li eq dom' : 'li eq',
      map: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(lieu),
      cal: m.ex ? '' : 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(e.nom + ' : ' + titre) + '&location=' + encodeURIComponent(lieu) + '&dates=' + utc(t) + '/' + utc(t + 7200000),
      mapLabel: 'Itinéraire vers ' + lieu, calLabel: 'Ajouter ' + titre + ' à mon agenda'
    };
  };
  /* Le haut de l'accueil. Les règles sont ici, les images, les titres et les campagnes datées dans donnees.js (haut, bandeau). */
  function parisien(t) { return iso(new Date(t + (fuseau(iso(new Date(t))) === '+02:00' ? 7200000 : 3600000))); }
  function plusTard(s, n) { var x = jour(s); x.setUTCDate(x.getUTCDate() + n); return iso(x); }
  E.dernierGagne = function (id) { return E.resultats.filter(function (r) { return r.t === id && r.s > r.r; }).sort(function (a, b) { return b.d.localeCompare(a.d); })[0]; };
  E.choixDuHaut = function (t) {
    var H = E.haut, d = parisien(t), c = H.campagnes.filter(function (x) { return x.debut <= d && d <= x.fin; })[0];
    if (c) return c.visuel;                                                             /* 1. une campagne datée passe devant tout */
    if (H.mode && H.mode !== 'auto') return H.mode;                                     /* puis le choix fait à la main dans l'administration */
    var j = E.resultats.filter(function (r) { return r.t === H.equipe; }).sort(function (a, b) { return b.d.localeCompare(a.d); })[0];
    if (j && j.s > j.r && d <= plusTard(j.d, H.joursVictoire)) return 'victoire';       /* 2. dans les jours qui suivent une victoire */
    var m = E.aVenir(H.equipe, t)[0];
    if (m && d >= plusTard(m.d, -H.joursMatch)) return 'match';                         /* 3. la semaine d'un match */
    return H.defaut;                                                                    /* 4. le reste du temps */
  };
  E.hautDePage = function (t, force) {
    var H = E.haut, id = force && force !== 'auto' ? force : E.choixDuHaut(t), m = E.aVenir(H.equipe, t)[0], g = E.dernierGagne(H.equipe), nom = E.equipe(H.equipe).nom;
    if ((id === 'match' && !m) || (id === 'victoire' && !g) || !H.visuels[id]) id = H.defaut;
    var u = Object.assign({ id: id, sous: '', bouton: '', lien: '', img: '', img2: '', alt: '', h: 1, hm: 1 }, H.visuels[id]);
    if (id === 'match') {
      var s = m.salle || '';
      u.l1 = m.dom ? (/Chaudron/.test(s) ? 'Tous au' : 'Tous à') : 'Cap sur';
      u.l2 = m.dom ? (/Chaudron/.test(s) ? 'Chaudron' : s.replace(/^Salle /, '').replace(/^Georges-/, '')) : m.ville;
      var nous = { logo: LOGO, nous: true, eux: false, alt: 'ESSM Le Portel' }, eux = { logo: m.logo || '', sigle: m.logo ? '' : m.ini, nous: false, eux: true, alt: m.adv };
      u.duel = [m.dom ? nous : eux, m.dom ? eux : nous]; u.duel[1].vs = true;
      u.jour = E.dateLongue(m.d); u.heure = E.heure(m.h) || 'Horaire à venir'; u.sous = [nom, s.replace(/^S(?=alle )/, 's'), m.dom ? '' : m.ville].filter(Boolean).join(', ').replace(/(\S)-(?=\S)/g, '$1\u2060-\u2060');
    }
    if (id === 'victoire') { u.l1 = 'Victoire'; u.l2 = g.s + '\u2060-\u2060' + g.r; u.sous = nom + ', contre ' + g.adv + ', le ' + E.dateLongue(g.d).toLowerCase().split(' ').slice(1).join(' '); }
    if (id === 'tribune') { var p = E.aVenir(H.equipe, t).filter(function (x) { return x.dom; })[0]; if (p) u.sous = 'Prochain match à la maison\u00a0: ' + E.dateLongue(p.d).toLowerCase() + ' à ' + E.heure(p.h) + ', ' + p.salle.replace(/^S/, 's'); }
    var L = (u.l1 + ' ' + u.l2).replace(/\u2060/g, '').length, l = Math.max(u.l1.length, u.l2.replace(/\u2060/g, '').length);
    u.k = Math.min(1.2, 22 / L).toFixed(3); u.km = Math.min(1.1, 12 / l).toFixed(3);
    return u;
  };
  /* l'affiche en 3D : pas de 3D si la personne limite les animations, économise ses données ou n'a pas WebGL */
  E.affiche3d = function (el, suivi) {
    var c = navigator.connection, plat = el.nextElementSibling;
    if (!E.fichier3d || !plat || !window.WebGL2RenderingContext || matchMedia('(prefers-reduced-motion: reduce)').matches || (c && c.saveData)) return null;
    var a = null, fini = false, arret = false, va = function () { if (!fini && !a) { a = E.scene3d(el, plat, suivi); a.pause(arret); } };
    if (E.scene3d) va();
    else {
      var s = document.getElementById('affiche3d');
      if (!s) { s = document.createElement('script'); s.id = 'affiche3d'; s.src = E.fichier3d; document.head.appendChild(s); }
      s.addEventListener('load', va);
    }
    return { stop: function () { fini = true; if (a) a.stop(); }, pause: function (v) { arret = v; if (a) a.pause(v); } };
  };
  /* la phrase de l'accueil sur la poule haute */
  E.resteHaute = function () {
    var P = E.pnm, n = P.haute.cal.filter(function (m) { return !m[7] && (m[3] === P.essm || m[4] === P.essm); }).length, L = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze'];
    var pos = P.haute.cl.map(function (r) { return r[0]; }).indexOf(P.essm) + 1;
    if (!n) return 'Huit équipes, trois montées : l\'ESSM finit ' + pos + (pos === 1 ? 'ère' : 'e') + '.';
    return 'Huit équipes, ' + (L[n] || n) + (n > 1 ? ' matchs' : ' match') + ' encore à jouer. Les trois premiers montent.';
  };
  E.bandeauDuMoment = function (t, haut) { var d = parisien(t); return E.bandeau.filter(function (x) { return x.debut <= d && d <= x.fin && x.visuel !== haut; }).slice(0, 1); };
  /* Résultats et classements */
  E.poulesDe = function (t) {
    var f = function (p) { return p.ms.map(function (m) { return m[1]; }).sort().pop(); };
    return E.poules.map(function (p, i) { return Object.assign({ i: i }, p); }).filter(function (p) { return p.t === t; }).sort(function (a, b) { return f(b).localeCompare(f(a)); });
  };
  /* la phase à montrer d'abord : la plus récente où des matchs ont été joués */
  E.poule = function (t) { var l = E.poulesDe(t); return l.filter(function (p) { return p.cl.length && p.ms.some(function (m) { return m[5] !== null; }); })[0] || l[0]; };
  E.weekends = function () {
    var w = {}; E.resultats.forEach(function (r) { var s = E.samedi(r.d); (w[s] = w[s] || []).push(r); });
    var o = E.equipes.map(function (e) { return e.id; });
    return Object.keys(w).sort().reverse().map(function (d) { return { d: d, l: w[d].sort(function (a, b) { return o.indexOf(a.t) - o.indexOf(b.t) || b.d.localeCompare(a.d); }) }; });
  };
  E.carteRes = function (r) {
    var e = E.equipe(r.t), c = E.clubs[r.c], v = r.s > r.r, pen = !r.s && !r.r;
    var n = { n: 'ESSM Le Portel', l: LOGO, i: '', s: r.s, g: 700, o: 1 }, a = { n: r.adv, l: c.l, i: c.l ? '' : c.i, s: r.r, g: 500, o: 1 }, x = r.dom ? n : a, y = r.dom ? a : n;
    return { comp: e.nom, page: e.page, cls: v ? 're v' : 're', date: E.dateCourte(r.d) + (r.dom ? ', à domicile' : ", à l'extérieur"), res: pen ? 'Pénalité' : v ? 'Victoire' : 'Défaite', coul: v ? '#FF9A3D' : '#C9D5CD',
      n1: x.n, l1: x.l, i1: x.i, s1: x.s, g1: x.g, o1: x.o, n2: y.n, l2: y.l, i2: y.i, s2: y.s, g2: y.g, o2: y.o };
  };
  E.pret = true;
})();
