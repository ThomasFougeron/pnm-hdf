// Construit le site (HTML pré-calculé + scripts) à partir de site/gabarits, site/donnees et site/images.
// usage : node site/outils/construire.mjs [dossier de sortie]   (par défaut : le dossier indiqué dans reglages.json)
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process'; import {parseDocument} from 'htmlparser2'; import * as esbuild from 'esbuild'; import {pathToFileURL,fileURLToPath} from 'node:url';
const SITE=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')+'/', SRC=SITE+'gabarits/', FAB=SITE+'.fabrique/';
const {site:REG}=JSON.parse(fs.readFileSync(SITE+'donnees/reglages.json','utf8')), RACINE=REG.racine, INDEXER=REG.indexer;
const OUT=(process.argv[2]?path.resolve(process.argv[2]):path.resolve(SITE,'..',REG.dossier))+'/';
if(OUT===path.resolve(SITE,'..')+'/'||SITE.startsWith(OUT)) throw Error('dossier de sortie refusé : '+OUT);
const lire=f=>fs.readFileSync(f,'utf8'), slug=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
fs.rmSync(OUT,{recursive:true,force:true}); for(const d of ['img','polices']) fs.mkdirSync(OUT+d,{recursive:true}); fs.mkdirSync(FAB,{recursive:true});
execFileSync('python3',[SITE+'outils/donnees.py',FAB+'donnees.js'],{stdio:'inherit'});

// 1. noms des pages
const D=(()=>{const c={window:{}};vm.runInNewContext(lire(FAB+'donnees.js'),c);return c.window.ESSM})();
const NOM={Main:'index',Calendrier:'calendrier',PreNationale:'course-a-la-montee',Equipes:'equipes',Actualites:'actualites',Resultats:'resultats',SportSante:'sport-sante'};
for(const e of D.equipes) NOM[e.page.replace('.dc.html','')]='equipe-'+slug(e.nom);
// toutes les actualités en ligne gardent leur page, même sorties des dix dernières (les liens partagés restent bons)
const ACTUS=JSON.parse(lire(SITE+'donnees/actus.json')).filter(a=>(a.statut||'en ligne')==='en ligne').sort((a,b)=>b.date.localeCompare(a.date)).slice(0,40);
for(const a of ACTUS) NOM['Actu-'+a.id]='actu-'+slug(a.id);
const COMP=['Entete','Pied','SuiteActus','FicheEquipe','Classement','Haut'];
const liens=t=>t.replace(/([A-Za-z0-9-]+)\.dc\.html/g,(m,n)=>{if(!NOM[n]&&n.startsWith('Actu-'))return NOM.Actualites+'.html';if(!NOM[n])throw Error('page inconnue '+n);return NOM[n]+'.html'});

// 2. images et polices : des noms lisibles à la place des identifiants
const vus={};
const images=t=>t.replace(/\b(img|polices)\/([A-Za-z0-9._-]+\.(?:webp|png|jpg|svg|woff2))/g,(m,d,f)=>{ if(!vus[m]){const o=SITE+(d==='img'?'images/':'polices/')+f;if(!fs.existsSync(o))throw Error('image absente : '+f);fs.copyFileSync(o,OUT+m);vus[m]=1} return m});
const T=t=>images(liens(t));

// 3. gabarits -> composants Preact
const VIDES=new Set(['img','br','hr','input','meta','link','path','source','wbr']);
const chemin=p=>{p=p.trim();return /^(true|false|null|-?\d+(\.\d+)?)$/.test(p)?p:`g(s,${JSON.stringify(p)})`};
const valeur=v=>{const u=/^\s*\{\{([^{}]+)\}\}\s*$/.exec(v);if(u)return chemin(u[1]);if(!v.includes('{{'))return JSON.stringify(v);
  return v.split(/(\{\{[^{}]+\}\})/).filter(Boolean).map(x=>x.startsWith('{{')?`t(${chemin(x.slice(2,-2))})`:JSON.stringify(x)).join('+')};
function noeuds(l,o){return '['+l.map(n=>noeud(n,o)).filter(Boolean).join(',')+']'}
function noeud(n,o){
  if(n.type==='text'){const x=n.data.replace(/[ \t\r\n]+/g,' ');if(!x)return '';return x.split(/(\{\{[^{}]+\}\})/).filter(Boolean).map(y=>y.startsWith('{{')?chemin(y.slice(2,-2)):JSON.stringify(y)).join(',')}
  if(n.type==='comment')return ''; if(n.type!=='tag'&&n.type!=='style')throw Error('noeud '+n.type);
  const a=n.attribs, cl=a.class||''; let q=o; if(/\bhi\b|\bune\b/.test(cl))q={...o,paresse:false}; if(/\bgal\b/.test(cl))q={...o,paresse:true};
  if(n.name==='sc-if')return `(${valeur(a.value)}?${noeuds(n.children,q)}:null)`;
  if(n.name==='sc-for')return `(${valeur(a.list)}||[]).map((x,i)=>{const p=s;{const s=Object.create(p);s[${JSON.stringify(a.as)}]=x;s.$index=i;return h(Fragment,{key:i},${noeuds(n.children,q)})}})`;
  if(n.name==='dc-import'){const pr=Object.entries(a).filter(([k])=>k!=='name'&&!k.startsWith('hint')).map(([k,v])=>JSON.stringify(k.replace(/-(.)/g,(_,c)=>c.toUpperCase()))+':'+valeur(v));return `h(C[${JSON.stringify(a.name)}],{${pr}})`}
  const pr=[]; if(n.name==='img'){if(q.paresse)pr.push('loading:"lazy"');pr.push('decoding:"async"')}
  for(const [k,v] of Object.entries(a)){ if(k.startsWith('hint-')||k.startsWith('data-picture'))continue; pr.push(JSON.stringify(k)+':'+(k==='ref'||/^on[A-Z]/.test(k)?valeur(v):valeur(v)))}
  return `h(${JSON.stringify(n.name)},{${pr}}${VIDES.has(n.name)?'':','+noeuds(n.children,q)})`;
}
const HTML=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/\{\{/g,'{ {');
const LIEN=u=>/^(https:\/\/|mailto:)[^\s"<>]+$/.test(u)||/^[a-z0-9-]+\.html(#[a-z-]+)?$/.test(u);
const INSECABLE=t=>t.replace(/ ([:!?;])(?= |$)/g,'\u00a0$1').replace(/(\d\d)-(\d\d)/g,'$1\u2060-\u2060$2');
const texte=p=>HTML(INSECABLE(p)).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,(m,l,u)=>{u=u.replace(/&amp;/g,'&').replace(/\u2060/g,'');if(!LIEN(u))throw Error('lien refusé : '+u);if(/^actu-/.test(u)&&!Object.values(NOM).includes(u.replace('.html','')))u='actualites.html';return `<a href="${HTML(u)}"${/^https/.test(u)?' target="_blank" rel="noopener"':''} style="text-decoration: underline">${l}</a>`});
const gabaritActu=a=>{const g=lire(SRC+'Actu.html'), haut=a.image.forme==='4 / 5', gal=(a.galerie||[]).length;
  const v={ID:a.id,TITRE_PAGE:'ESSM Le Portel – '+HTML(INSECABLE(a.titre)),TITRE:HTML(INSECABLE(a.titre)),CHAPO:texte(a.chapo),LONG:dateLongue(a.date),TAGS:a.tags.map(t=>`<span class="d tag">${HTML(t)}</span>`).join(' '),
    TEXTE:a.paragraphes.map(p=>`<p>${texte(p)}</p>`).join('\n'),COUVERTURE:`<img src="img/${a.image.fichier}" alt="${HTML(a.image.alt)}" style="display: block; width: 100%; ${haut?'max-width: 520px; justify-self: end; ':''}aspect-ratio: ${a.image.forme}; object-fit: cover">`,
    GALERIE:gal?'<div class="gal">\n'+a.galerie.map(x=>`<img src="img/${x.fichier}" alt="${HTML(x.alt)}" style="aspect-ratio: ${a.formeGalerie||'3 / 2'}">`).join('\n')+'\n</div>':'',LARGEUR:gal?960:680,FACEBOOK:HTML(a.facebook),LIEN:HTML(a.lien||'Voir la publication')};
  return g.replace(/@@([A-Z_]+)@@/g,(m,k)=>{if(!(k in v))throw Error('champ '+k);return v[k]})};
const MOIS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'], dateLongue=s=>(+s.slice(8)===1?'1er':+s.slice(8))+' '+MOIS[+s.slice(5,7)-1]+' '+s.slice(0,4);
const gabarit=n=>{const a=ACTUS.find(x=>'Actu-'+x.id===n);return T(a?gabaritActu(a):lire(SRC+n+'.html'))};
const TITRE={}; let code=`import {h,Fragment,Component as Base} from 'preact';
const g=(s,p)=>{let v=s;for(const k of p.split('.'))v=v==null?undefined:v[k];return v}, t=v=>v==null||v===false?'':v;
class DCLogic extends Base{ render(){return this.constructor.gabarit(Object.assign({},this.props,this.renderVals()))} }
export const C={};\n`;
for(const n of [...COMP,...Object.keys(NOM)]){
  const f=gabarit(n); TITRE[n]=/<title>([^<]*)<\/title>/.exec(f)[1];
  const corps=f.slice(f.indexOf('<x-dc>')+6,f.indexOf('</x-dc>')).replace(/<helmet>[\s\S]*?<\/helmet>/,'');
  const js=/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/.exec(f)[1];
  const dom=parseDocument(corps.trim(),{lowerCaseTags:false,lowerCaseAttributeNames:false,decodeEntities:true,recognizeSelfClosing:true});
  code+=`C[${JSON.stringify(n)}]=(()=>{${js}\nComponent.gabarit=s=>${noeuds(dom.children,{paresse:!['Entete','Haut'].includes(n)&&!n.startsWith('Actu-')})};return Component})();\n`;
}
fs.writeFileSync(FAB+'composants.js',code);
// l'affiche 3D (three.js) est un fichier à part, chargé seulement quand le haut de page montre le prochain match
await esbuild.build({entryPoints:[SRC+'affiche3d.js'],bundle:true,minify:true,format:'iife',target:['es2020'],charset:'utf8',outfile:OUT+'affiche3d.js',legalComments:'inline',logLevel:'warning'});
const F3D='affiche3d.js?v='+crypto.createHash('sha256').update(fs.readFileSync(OUT+'affiche3d.js')).digest('hex').slice(0,8);
fs.writeFileSync(FAB+'client.js',`import {h,render} from 'preact';import {C} from './composants.js';
if(window.ESSM)window.ESSM.fichier3d='${F3D}';
const el=document.getElementById('site');if(el&&window.ESSM&&window.ESSM.pret)render(h(C[el.dataset.page]),el);
/* le navigateur garde une page jusqu'à 10 minutes : si une version plus récente est en ligne, on recharge, une seule fois par version */
(function(){let t=0;const voir=()=>{if(document.hidden||Date.now()-t<15000)return;t=Date.now();fetch('fraicheur.json?'+t,{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{if(!j||!j.v||j.v===document.documentElement.dataset.v)return;try{if(sessionStorage.getItem('essm-v')===j.v)return;sessionStorage.setItem('essm-v',j.v)}catch(e){return}return fetch(location.href.split('#')[0],{cache:'reload'}).then(()=>location.reload())}).catch(()=>{})};
voir();document.addEventListener('visibilitychange',voir);addEventListener('pageshow',e=>{if(e.persisted)voir()})})();\n`);
fs.writeFileSync(FAB+'serveur.js',`export {C} from './composants.js';export {h} from 'preact';export {renderToString} from 'preact-render-to-string';\n`);
await esbuild.build({entryPoints:[FAB+'client.js'],bundle:true,minify:true,format:'iife',target:['es2019'],charset:'utf8',outfile:OUT+'site.js',legalComments:'inline',logLevel:'warning'});
await esbuild.build({entryPoints:[FAB+'serveur.js'],bundle:true,format:'esm',platform:'node',outfile:FAB+'serveur.mjs',logLevel:'warning'});

// 4. données, outils, styles
fs.writeFileSync(OUT+'donnees.js',T(lire(FAB+'donnees.js'))); fs.writeFileSync(OUT+'outils.js',T(lire(SRC+'outils.js')));
// la page des matchs (essm.html, à la racine du dépôt) lit sa liste ici ; un échec ne bloque pas le site, la page garde alors sa liste de secours
try{ execFileSync('python3',[SITE+'outils/page-matchs.py',path.resolve(SITE,'..','essm.html'),OUT+'essm-matchs.js'],{stdio:'inherit'}) }catch(e){ console.error('page des matchs non mise à jour : '+e.message) }
let css='/* Polices hébergées sur le site : Big Shoulders Display et Barlow (licence SIL Open Font). */\n';
const pol=[...T(lire(SRC+'Main.html')).matchAll(/@font-face\{[^}]*\}/g)].map(m=>m[0]).join('\n'); css+=pol+'\n';
for(const w of [400,500,600,700]) for(const [z,u] of [['latin-ext','U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'],['latin','U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD']]){
  const f=`barlow-${z}-${w}-normal.woff2`; fs.copyFileSync(SITE+'node_modules/@fontsource/barlow/files/'+f,OUT+'polices/'+f);
  css+=`@font-face{font-family:Barlow;font-weight:${w};font-style:normal;font-display:swap;src:url(polices/${f}) format("woff2");unicode-range:${u}}\n`}
fs.writeFileSync(OUT+'site.css',css+'html{-webkit-text-size-adjust:100%}body{margin:0;background:#0A120E}\n'+T(lire(SRC+'site.css')));

// 5. pages, avec leur contenu déjà écrit dans le HTML
globalThis.window=globalThis; globalThis.matchMedia=()=>({matches:false}); for(const f of ['donnees.js','outils.js']) vm.runInThisContext(lire(OUT+f));
const {C,h,renderToString}=await import(pathToFileURL(FAB+'serveur.mjs').href+'?'+Date.now());
const em=f=>f+'?v='+crypto.createHash('sha256').update(fs.readFileSync(OUT+f)).digest('hex').slice(0,8), esc=t=>t.replace(/&(?!\w+;|#)/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
const actu=n=>ACTUS.find(a=>'Actu-'+a.id===n), eq=n=>D.equipes.find(e=>e.page===n+'.dc.html');
const DESC={Main:"Le site de l'ESSM Le Portel, club de basket depuis 1920 : matchs, résultats, classements et actualités des douze équipes.",Calendrier:'Tous les matchs à venir des équipes de l’ESSM Le Portel, à domicile et à l’extérieur.',PreNationale:'Le classement de la poule haute de Pré-Nationale et la course à la montée en Nationale 3.',Equipes:'Les douze équipes de l’ESSM Le Portel, du U9 à la Pré-Nationale, le Baby et le Sport Santé.',Actualites:'Les dernières actualités de l’ESSM Le Portel.',Resultats:'Les résultats et les classements de toutes les équipes de l’ESSM Le Portel.',SportSante:'Séances Sport Santé le vendredi de 14h30 à 15h30, salle Georges-Carpentier au Portel.'};
const VERSION=['site.css','donnees.js','outils.js','site.js'].map(f=>em(f).split('=')[1]).join('-'); fs.writeFileSync(OUT+'fraicheur.json',JSON.stringify({v:VERSION}));
for(const f of ['partage.jpg','icone.png','icone-180.png']) fs.copyFileSync(SITE+'images/'+f,OUT+'img/'+f);
// pour les moteurs de recherche : adresse officielle de chaque page, fiche du club sur l'accueil, robots.txt et sitemap.xml
const URL_PAGE=f=>RACINE+(f==='index'?'':f+'.html');
const FICHE=JSON.stringify({'@context':'https://schema.org','@graph':[
  {'@type':'WebSite','@id':RACINE+'#site',url:RACINE,name:'ESSM Le Portel',alternateName:['ESSM','ESSM Le Portel Basket'],inLanguage:'fr-FR',publisher:{'@id':RACINE+'#club'}},
  {'@type':'SportsTeam','@id':RACINE+'#club',name:'ESSM Le Portel',alternateName:['ESSM','Étoile Sportive Saint-Michel Le Portel'],sport:'Basketball',url:RACINE,logo:RACINE+'img/icone-180.png',image:RACINE+'img/partage.jpg',description:DESC.Main,foundingDate:'1920',email:'contact@essm-leportel.fr',sameAs:['https://www.facebook.com/ESSMAssociationOfficiel'],
   location:{'@type':'Place',name:'Salle Georges-Carpentier',address:{'@type':'PostalAddress',streetAddress:'56 bd du Maréchal-Lyautey',postalCode:'62480',addressLocality:'Le Portel',addressCountry:'FR'}}}]}).replace(/</g,'\\u003c');
fs.writeFileSync(OUT+'robots.txt',INDEXER?`User-agent: *\nAllow: /\n\nSitemap: ${RACINE}sitemap.xml\n`:'User-agent: *\nAllow: /\n');
if(INDEXER) fs.writeFileSync(OUT+'sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+Object.entries(NOM).map(([n,f])=>`<url><loc>${URL_PAGE(f)}</loc>${actu(n)?`<lastmod>${actu(n).date.slice(0,10)}</lastmod>`:''}</url>`).join('\n')+'\n</urlset>\n');
for(const [n,f] of Object.entries(NOM)){
  const a=actu(n), e=eq(n), d=DESC[n]||(a?a.chapo.replace(/\*\*|\[|\]\([^)]*\)/g,''):e?`Calendrier, résultats et classement de l’équipe ${e.nom} de l’ESSM Le Portel.`:''), im=a?'img/'+a.image.fichier:'img/partage.jpg';
  const html=`<!doctype html>
<html lang="fr" data-v="${VERSION}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${TITRE[n]}</title>
<meta name="description" content="${esc(d)}">
${INDEXER?`<link rel="canonical" href="${URL_PAGE(f)}">\n<meta property="og:url" content="${URL_PAGE(f)}">${n==='Main'?`\n<script type="application/ld+json">${FICHE}</script>`:''}`:'<meta name="robots" content="noindex, nofollow">'}
<meta name="theme-color" content="#0A120E">
<meta property="og:site_name" content="ESSM Le Portel">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${TITRE[n]}">
<meta property="og:description" content="${esc(d)}">
<meta property="og:image" content="${RACINE}${im}">
<link rel="icon" type="image/png" href="img/icone.png">
<link rel="apple-touch-icon" href="img/icone-180.png">
<link rel="preload" href="${[...pol.matchAll(/url\((polices\/[^)]+)\)/g)].pop()[1]}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${em('site.css')}">
<script defer src="${em('donnees.js')}"></script>
<script defer src="${em('outils.js')}"></script>
<script defer src="${em('site.js')}"></script>
</head>
<body>
<div id="site" data-page="${n}">${renderToString(h(C[n]))}</div>
</body>
</html>
`;
  fs.writeFileSync(OUT+f+'.html',html);
}
const reste=fs.readdirSync(OUT).filter(f=>/\.(html|js|css)$/.test(f)).filter(f=>/_blob\/|\.dc\.html|\{\{|x-dc|gmail\.com/.test(lire(OUT+f)));
const taille=d=>fs.readdirSync(d,{withFileTypes:true}).reduce((s,x)=>s+(x.isDirectory()?taille(d+x.name+'/'):fs.statSync(d+x.name).size),0);
if(reste.length){console.error('RESTES DE MAQUETTE',reste);process.exit(1)}
console.log(Object.keys(NOM).length+' pages,',Object.keys(vus).length+' images et polices,',Math.round(taille(OUT)/1024)+' Ko, restes de la maquette :',reste.length?reste:'aucun');
process.exit(0);
