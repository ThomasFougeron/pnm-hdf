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
  /* bas de la page d'une équipe : le coach, les entraînements et la photo ne s'affichent que s'ils sont renseignés dans equipes.json */
  E.blocEquipe = function (id) {
    var e = E.equipe(id);
    return { coach: e.coach || '', entrainements: e.entrainements || '', photo: e.photo || '', alt: "L'équipe " + e.nom + " de l'ESSM", cadre: e.photo ? 'fi' : '',
      blocs: e.photo ? 'display: flex; flex-direction: column; justify-content: space-between; gap: 28px' : 'display: grid; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); gap: 32px 48px; background: #14231B; padding: 32px' };
  };
  E.aVenir = function (id, t) { return E.matchs.filter(function (m) { return !m.ex && (!id || m.t === id) && E.debut(m) + 7200000 > t; }); };
  E.rebours = function (fin, t) {
    var s = Math.max(0, Math.floor((fin - t) / 1000)), p = function (n) { return String(n).padStart(2, '0'); };
    return p(Math.floor(s / 86400)) + ' j ' + p(Math.floor(s / 3600) % 24) + ' h ' + p(Math.floor(s / 60) % 60) + ' m ' + p(s % 60) + ' s';
  };
  /* itinéraire en voiture : à l'extérieur, au départ de la salle Carpentier ; à domicile, depuis l'endroit où l'on est.
     lieux.json donne l'identifiant Google Maps des salles connues, pour ne pas tomber sur une autre « Salle des sports » */
  var MAISON = 'Salle Georges-Carpentier, Le Portel';
  E.itineraire = function (lieu, depuis) {
    var L = E.lieux || {}, q = encodeURIComponent, u = 'https://www.google.com/maps/dir/?api=1&travelmode=driving';
    if (depuis && depuis !== lieu) u += '&origin=' + q(depuis) + (L[depuis] ? '&origin_place_id=' + L[depuis] : '');
    return u + '&destination=' + q(lieu) + (L[lieu] ? '&destination_place_id=' + L[lieu] : '');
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
      map: E.itineraire(lieu, dom ? '' : MAISON),
      cal: m.ex ? '' : 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(e.nom + ' : ' + titre) + '&location=' + encodeURIComponent(lieu) + '&dates=' + utc(t) + '/' + utc(t + 7200000),
      mapLabel: (dom ? 'Itinéraire vers ' : 'Itinéraire de la salle Carpentier vers ') + lieu, calLabel: 'Ajouter ' + titre + ' à mon agenda'
    };
  };
  /* Le haut de l'accueil. Les règles sont ici, les images, les titres et les campagnes datées dans donnees.js (haut, bandeau). */
  function parisien(t) { return iso(new Date(t + (fuseau(iso(new Date(t))) === '+02:00' ? 7200000 : 3600000))); }
  function plusTard(s, n) { var x = jour(s); x.setUTCDate(x.getUTCDate() + n); return iso(x); }
  E.dernierGagne = function (id) { return E.resultats.filter(function (r) { return r.t === id && r.s > r.r; }).sort(function (a, b) { return b.d.localeCompare(a.d); })[0]; };
  /* les matchs à l'affiche d'une équipe : le prochain ; pour « toutes » : tous ceux du prochain week-end */
  function aLaffiche(id, t) {
    var l = E.aVenir(id === 'toutes' ? '' : id, t).sort(function (a, b) { return E.debut(a) - E.debut(b); });
    return id === 'toutes' && l[0] ? l.filter(function (m) { return E.samedi(m.d) === E.samedi(l[0].d); }).slice(0, 12) : l.slice(0, 1);
  }
  /* un match choisi dans l'administration : par son numéro FFBB, sinon par l'adversaire */
  function choisi(id, x, t) {
    var l = E.aVenir(id, t);
    return l.filter(function (m) { return m.n === x.n; }).concat(l.filter(function (m) { return m.adv === x.adv && Math.abs(jour(m.d) - jour(x.d)) < 10 * 864e5; })).slice(0, 1);
  }
  function scenes(visuel, equipe, match, t) {
    if (visuel === 'match') return (match ? choisi(equipe, match, t) : aLaffiche(equipe, t)).map(function (m) { return { id: 'match', m: m }; });
    if (visuel === 'victoire') { var g = E.dernierGagne(equipe === 'toutes' ? 'pnm' : equipe); return g ? [{ id: 'victoire', g: g }] : []; }
    return E.haut.visuels[visuel] ? [{ id: visuel }] : [];
  }
  /* ce qui s'affiche en haut de l'accueil : une scène, ou plusieurs matchs qui passent à tour de rôle */
  E.scenesDuHaut = function (t, force) {
    var H = E.haut, d = parisien(t), l = [], defaut = [{ id: H.defaut }];
    if (force && force !== 'auto') { l = scenes(force, H.equipe, null, t); return l.length ? l : defaut; }
    /* 1. ce qui est programmé à ces dates passe devant ; si plusieurs choses se chevauchent, elles passent toutes à tour de rôle, les matchs d'abord */
    H.campagnes.forEach(function (x) {
      if (x.debut <= d && d <= x.fin) scenes(x.visuel, x.equipe || H.equipe, x.match, t).forEach(function (y) { if (!l.some(function (z) { return z.id === y.id && z.m === y.m && z.g === y.g; })) l.push(y); });
    });
    if (l.length) return l.sort(function (a, b) { return (a.m ? E.debut(a.m) : 9e15) - (b.m ? E.debut(b.m) : 9e15); });
    if (H.mode && H.mode !== 'auto') { l = scenes(H.mode, H.equipe, null, t); return l.length ? l : defaut; }   /* 2. le choix fait à la main dans l'administration */
    var eq = H.equipe === 'toutes' ? 'pnm' : H.equipe, j = E.resultats.filter(function (r) { return r.t === eq; }).sort(function (a, b) { return b.d.localeCompare(a.d); })[0];
    if (j && j.s > j.r && d <= plusTard(j.d, H.joursVictoire)) return [{ id: 'victoire', g: j }];   /* 3. dans les jours qui suivent une victoire */
    l = scenes('match', H.equipe, null, t);
    return l.length && d >= plusTard(l[0].m.d, -H.joursMatch) ? l : defaut;                  /* 4. la semaine d'un match, sinon la photo de l'équipe */
  };
  function titre(m) {
    var s = m.salle || '';
    if (!m.dom) return ['Cap sur', m.ville];
    return /Chaudron/.test(s) ? ['Tous au', 'Chaudron'] : ['Tous à', s.replace(/^Salle /, '').replace(/^Georges-/, '') || 'Carpentier'];
  }
  /* l'annonce liée à un match (un car, une soirée…), réglée dans l'administration : elle suit le match, même déplacé */
  function annonce(m, t) {
    var d = parisien(t);
    return (E.haut.annonces || []).filter(function (x) { return x.debut <= d && d <= x.fin && x.equipe === m.t && (x.match.n === m.n || (x.match.adv === m.adv && Math.abs(jour(m.d) - jour(x.match.d)) < 10 * 864e5)); })[0];
  }
  function vue(sc, t) {
    var H = E.haut, id = sc.id, m = sc.m, g = sc.g, u = Object.assign({ id: id, sous: '', bouton: '', lien: '', img: '', img2: '', alt: '', h: 1, hm: 1 }, H.visuels[id]);
    if (id === 'match') {
      var ti = titre(m); u.l1 = ti[0]; u.l2 = ti[1];
      var nous = { logo: LOGO, nous: true, eux: false, alt: 'ESSM Le Portel' }, eux = { logo: m.logo || '', sigle: m.logo ? '' : m.ini, nous: false, eux: true, alt: m.adv };
      u.duel = [m.dom ? nous : eux, m.dom ? eux : nous]; u.duel[1].vs = true;
      u.jour = E.dateLongue(m.d); u.heure = E.heure(m.h) || 'Horaire à venir'; u.cat = E.equipe(m.t).nom;
      var n = annonce(m, t); if (n) { u.sous = n.texte.replace(/([^\s-])-(?=[^\s-])/g, '$1\u2060-\u2060'); u.bouton = n.bouton; u.lien = n.lien; }
    }
    if (id === 'victoire') { u.l1 = 'Victoire'; u.l2 = g.s + '\u2060-\u2060' + g.r; if (g.t !== 'pnm') { u.bouton = "La page de l'équipe"; u.lien = E.equipe(g.t).page; } u.sous = E.equipe(g.t).nom + ', contre ' + g.adv + ', le ' + E.dateLongue(g.d).toLowerCase().split(' ').slice(1).join(' '); }
    if (id === 'tribune') { var p = E.aVenir('pnm', t).filter(function (x) { return x.dom; })[0]; if (p) u.sous = 'Prochain match à la maison\u00a0: ' + E.dateLongue(p.d).toLowerCase() + ' à ' + E.heure(p.h) + ', ' + p.salle.replace(/^S/, 's'); }
    return u;
  }
  /* tour : le numéro de la scène à montrer quand plusieurs se succèdent */
  E.hautDePage = function (t, force, tour) {
    var L = E.scenesDuHaut(t, force).map(function (x) { return vue(x, t); }), n = (tour || 0) % L.length, u = Object.assign({}, L[n]);
    var mots = L.map(function (x) { return [x.l1, x.l2.replace(/\u2060/g, '')]; }), min = function (f) { return Math.min.apply(null, mots.map(f)).toFixed(3); };
    /* même taille de titre et même place pour le texte d'une scène à l'autre, sinon la page bougerait à chaque changement */
    u.k = min(function (x) { return Math.min(1.2, 22 / (x[0] + ' ' + x[1]).length); });
    u.km = min(function (x) { return Math.min(1.1, 12 / Math.max(x[0].length, x[1].length)); });
    u.pieds = L.map(function (x, i) { return { sous: x.sous, bouton: x.bouton, lien: x.lien, cls: i === n ? 'pie' : 'pie nv' }; }).filter(function (x) { return x.sous; });
    u.total = L.length;
    u.affiche = L.slice(n).concat(L).filter(function (x) { return x.duel; })[0] || null;
    u.images = [].concat.apply([], L.map(function (x) { return x.duel ? x.duel.map(function (y) { return y.logo; }) : [x.img, x.img2]; })).filter(Boolean);
    return u;
  };
  /* l'affiche en 3D : pas de 3D si la personne limite les animations, économise ses données ou n'a pas WebGL */
  E.affiche3d = function (el, suivi, choc) {
    var c = navigator.connection, plat = el.nextElementSibling;
    if (!E.fichier3d || !plat || !window.WebGL2RenderingContext || matchMedia('(prefers-reduced-motion: reduce)').matches || (c && c.saveData)) return null;
    var a = null, fini = false, arret = false, va = function () { if (!fini && !a) { a = E.scene3d(el, plat, suivi, choc); a.pause(arret); } };
    if (E.scene3d) va();
    else {
      var s = document.getElementById('affiche3d');
      if (!s) { s = document.createElement('script'); s.id = 'affiche3d'; s.src = E.fichier3d; document.head.appendChild(s); }
      s.addEventListener('load', va);
    }
    return { stop: function () { fini = true; if (a) a.stop(); }, changer: function () { if (a) a.changer(); }, debut: function () { if (a) a.debut(); }, pause: function (v) { arret = v; if (a) a.pause(v); } };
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
