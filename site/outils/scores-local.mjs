#!/usr/bin/env node
// Relevé des scores par le Mac mini lui-même, sans navigateur et sans Claude.
// usage : node site/outils/scores-local.mjs --sortie <dossier essm-sortie> [--complet [--discret]] [--essai]
// Lit les pages publiques de competitions.ffbb.com en se présentant au nom du club, avec plus d'une seconde entre deux pages
// (robots.txt : « Crawl-delay: 1 »). Si le site répond par un contrôle anti-robot ou une erreur, s'arrête sans insister.
// Passage rapide : seulement les compétitions qui ont un match commencé et pas encore de score. Passage complet : une fois par jour.
// --discret (relevé des calendriers, plusieurs fois par jour) : tout est relu, mais rien n'est publié si rien n'a changé, sauf quand le relevé en place a plus de 20 heures.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import {execFileSync} from 'node:child_process'; import {fileURLToPath} from 'node:url'; import {webcrypto} from 'node:crypto';
const ICI=path.dirname(fileURLToPath(import.meta.url)), RAC=path.resolve(ICI,'../..'), arg=n=>{const i=process.argv.indexOf(n);return i<0?null:process.argv[i+1]}, a=n=>process.argv.includes(n);
const SORTIE=arg('--sortie'), F_ETAT=path.join(SORTIE,'scores-etat.json'), F_COMPS=path.join(SORTIE,'competitions.json'), BASE=fs.readFileSync(path.join(ICI,'../donnees/ffbb.txt'),'utf8');
const lireJ=(f,d)=>{try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch{return d}}, etat=lireJ(F_ETAT,{}), comps=lireJ(F_COMPS,null);
const debut=new Date(), iso=d=>d.toISOString(), fin=(e,texte,plus={})=>{const n={...etat,...plus,dernier:iso(debut),etat:e,texte};if(!a('--essai'))fs.writeFileSync(F_ETAT,JSON.stringify(n));console.log(JSON.stringify({etat:e,texte}));process.exit(0)};

// ce qui est attendu : matchs commencés depuis moins de 4 jours et sans score, dans nos poules
const L=BASE.trimEnd().split('\n').slice(1).map(l=>l.split('|')), P=Object.fromEntries(L.filter(x=>x[0]==='P').map(x=>[x[1],{comp:x[2],nous:x[6].split(',')}]));
const paris=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',dateStyle:'short',timeStyle:'short'}), ici=d=>paris.format(d).replace(' ','T'), mtn=ici(debut), avant=ici(new Date(debut-4*864e5));
const attendus=[...new Set(L.filter(x=>x[0]==='M'&&x[6]===''&&x[2][0]!=='x'&&x[3][0]!=='x'&&x[5]<=mtn&&x[5]>=avant).map(x=>P[x[1]].comp))];
const complet=a('--complet')||!comps||!etat.complet||debut-new Date(etat.complet)>20*36e5;
const force=!a('--discret')||!(debut-new Date(BASE.split('\n')[0].slice(2))<20*36e5);
if(!complet&&!attendus.length) fin('rien','Aucun match en attente de score.');

let dernier=0,pages=0; const dors=n=>new Promise(z=>setTimeout(z,n));
class Bloque extends Error{}
const lire=async u=>{
  if(u.startsWith('https://www.essm-leportel.fr/')) return {ok:true,status:200,text:async()=>BASE};
  const o=new URL(u,'https://competitions.ffbb.com/'); if(o.host!=='competitions.ffbb.com') throw Error('adresse inattendue');
  const t=dernier+1300-Date.now(); if(t>0) await dors(t); dernier=Date.now(); pages++;
  const r=await fetch(o,{headers:{'user-agent':'SiteESSMLePortel/1.0 (site officiel du club, contact@essm-leportel.fr)','accept-language':'fr'},signal:AbortSignal.timeout(40000)}), h=await r.text();
  if(/bunny-shield|captcha/i.test(h.slice(0,4000))||[401,403,429].includes(r.status)) throw new Bloque('contrôle anti-robot de la FFBB (HTTP '+r.status+')');
  return {ok:r.ok,status:r.status,text:async()=>h};
};
const w={fetch:lire,setTimeout:(f,n)=>setTimeout(f,n>=200?0:n),crypto:webcrypto,TextEncoder,console}; w.window=w;
if(!complet) w.__rapide={comps:comps.filter(u=>attendus.includes(u.split('/').pop())),nous:[...new Set(Object.values(P).flatMap(p=>p.nous))]};
if(!complet&&!w.__rapide.comps.length) fin('rien','Aucune compétition à relire.');
try{ await vm.runInContext('(async()=>{'+fs.readFileSync(path.join(ICI,'ffbb-extraire.js'),'utf8').replace(/\[__resume,[^\n]*\]\s*$/,'')+'\n})()',vm.createContext(w)); }
catch(e){ const n=(etat.echecs||0)+1, b=e instanceof Bloque||/anti-robot/.test(e.message);
  // trois refus de suite : on laisse la FFBB tranquille 6 heures
  fin('erreur',(b?'La FFBB a refusé la lecture : ':'Lecture FFBB impossible : ')+e.message,{echecs:n,...(b&&n>=3?{pause:iso(new Date(+debut+6*36e5)),echecs:0}:{})}); }
// une page vide ou changée ne doit pas passer pour un relevé
const lues=w.__ffbb.poules, mini=complet?Object.keys(P).length*.6:w.__rapide.comps.length;
if(lues.length<mini||lues.some(p=>!p.ms.length)) fin('erreur',`Pages FFBB illisibles : ${lues.length} poules lues, au moins ${Math.ceil(mini)} attendues.`,{echecs:(etat.echecs||0)+1});
const plus={echecs:0,pause:null,...(complet?{complet:iso(debut)}:{})};
if(complet) fs.writeFileSync(F_COMPS,JSON.stringify(w.__comps));
const f=path.join(SORTIE,'.releve.txt'); fs.writeFileSync(f,w.__lignes.join('\n')+'\n');
const py=(...x)=>execFileSync('python3',[path.join(ICI,'depot.py'),...x],{encoding:'utf8',cwd:RAC});
let r; try{ r=JSON.parse(py('releve','--lignes',f,'--maj',w.__ffbb.maj,'--fin',w.__fin,...(complet&&force?['--complet']:[]))) }catch(e){ fin('erreur','Relevé refusé : '+String(e.stdout||e.message).trim().slice(0,300),{echecs:(etat.echecs||0)+1}) }
fs.unlinkSync(f);
if(!r.publier) fin('rien',`Rien de nouveau (${pages} pages lues).`,plus);
if(!a('--essai')) try{ console.log(py('archive','--message',r.message,'--sortie',path.join(SORTIE,'essm-scores.tmp')).trim()), fs.renameSync(path.join(SORTIE,'essm-scores.tmp'),path.join(SORTIE,'essm-scores.tgz')) }catch(e){ fin('erreur','Dépôt refusé : '+String(e.stdout||e.message).trim().slice(0,300),{echecs:(etat.echecs||0)+1}) }
else console.log(JSON.stringify(r,null,1));
fin('ok',r.texte+` (${pages} pages lues)`,plus);
