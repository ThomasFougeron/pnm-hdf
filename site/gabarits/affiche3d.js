/* L'affiche du prochain match en 3D. Chargée seulement quand le haut de page est sur « Prochain match » et que l'appareil sait faire de la 3D ;
   sinon les logos à plat restent en place. Une unité = un pixel de la page, et l'animation part de la position exacte des logos à plat. */
import {Scene,PerspectiveCamera,WebGLRenderer,Group,Mesh,Sprite,SpriteMaterial,Shape,ExtrudeGeometry,SphereGeometry,RingGeometry,PlaneGeometry,BoxGeometry,InstancedMesh,Object3D,Color,CanvasTexture,SRGBColorSpace,NoColorSpace,DoubleSide,BackSide,MeshStandardMaterial,MeshPhysicalMaterial,MeshBasicMaterial,DirectionalLight,HemisphereLight,PMREMGenerator,MathUtils} from 'three';
import {toCreasedNormals} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import F from './affiche3d-formes.json';

const VERT='#0E9A58', ORANGE='#E06B04', CLAIR='#F4F6F2', PI=Math.PI, {clamp}=MathUtils;
const T1=.62, TC=1.02;                                     // fin de l'élan, instant du choc (secondes)
/* la boucle : choc, puis à 6 s le logo de gauche fait un tour, à 9,5 s celui de droite, à 13 s nouvel élan et nouveau choc */
const TOUR=[6,9.5], CYCLE=13+TC, rotation=s=>.55*s+7*(1-Math.exp(-1.3*s))/1.3;
const doux=p=>p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2, part=(t,a,b)=>clamp((t-a)/(b-a),0,1);
const ressort=(s,v,w)=>Math.exp(-v*s)*Math.cos(w*s);
const toile=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const image=u=>new Promise((ok,non)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=non;i.src=u});
const alea=(g=>()=>(g=(g*16807)%2147483647)/2147483647)(1920);

function texture(c,sr=SRGBColorSpace){const t=new CanvasTexture(c);t.colorSpace=sr;t.anisotropy=8;return t}
function halo(){const c=toile(128,128),x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return texture(c)}
/* la couleur vive la plus présente dans le logo adverse : elle teinte la tranche de sa plaque */
function couleurDe(img){
  const c=toile(48,48),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,48,48);const d=x.getImageData(0,0,48,48).data,b=Array.from({length:18},()=>[0,0,0,0]),k=new Color(),h={};
  for(let i=0;i<d.length;i+=4){if(d[i+3]<128)continue;k.setRGB(d[i]/255,d[i+1]/255,d[i+2]/255).getHSL(h);const p=h.s*(1-Math.abs(2*h.l-1));if(p<.25)continue;const q=b[Math.floor(h.h*18)%18];q[0]+=p;q[1]+=d[i]*p;q[2]+=d[i+1]*p;q[3]+=d[i+2]*p}
  const m=b.sort((a,z)=>z[0]-a[0])[0];if(m[0]<6)return new Color('#C9D5CD');
  k.setRGB(m[1]/m[0]/255,m[2]/m[0]/255,m[3]/m[0]/255,SRGBColorSpace);k.getHSL(h);return k.setHSL(h.h,Math.min(1,h.s*1.1),clamp(h.l,.34,.6));
}
/* une plaque épaisse de hauteur 1 : la face porte l'image, la tranche est en métal */
function plaque(forme,rapport,ep,biseau,face,tranche){
  let g=new ExtrudeGeometry(forme,{depth:ep-2*biseau,bevelEnabled:true,bevelSize:biseau,bevelThickness:biseau,bevelOffset:-biseau,bevelSegments:4,curveSegments:14});g.translate(0,0,-(ep-2*biseau)/2);
  g=toCreasedNormals(g,.6);const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,G=g.groups[0];
  for(let i=G.start;i<G.start+G.count;i++){const x=p.getX(i)/rapport;u.setXY(i,n.getZ(i)<0?.5-x:.5+x,.5+p.getY(i))}
  return new Mesh(g,[new MeshPhysicalMaterial({map:face,roughness:.55,clearcoat:.55,clearcoatRoughness:.1,envMapIntensity:.4}),new MeshStandardMaterial({color:tranche,metalness:.9,roughness:.26,envMapIntensity:1.5})]);
}
function contour(P){const s=new Shape();P.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s}
function arrondi(r){const s=new Shape(),a=.5;s.moveTo(-a+r,-a);s.lineTo(a-r,-a);s.absarc(a-r,-a+r,r,-PI/2,0);s.lineTo(a,a-r);s.absarc(a-r,a-r,r,0,PI/2);s.lineTo(-a+r,a);s.absarc(-a+r,a-r,r,PI/2,PI);s.lineTo(-a,-a+r);s.absarc(-a+r,-a+r,r,PI,1.5*PI);return s}
function lettres(){
  const L=[];let s=null;for(const [o,q] of F.vs){if(o==='|'){L.push(s);s=null}else if(o==='M'){s=new Shape();s.moveTo(...q)}else if(o==='L')s.lineTo(...q);else if(o==='Q')s.quadraticCurveTo(...q);else if(o==='C')s.bezierCurveTo(...q)}
  const g=new ExtrudeGeometry(L,{depth:.2,bevelEnabled:true,bevelSize:.018,bevelThickness:.022,bevelSegments:3,curveSegments:10});g.computeBoundingBox();const b=g.boundingBox;g.translate(-(b.min.x+b.max.x)/2,-.5,-.1);
  return new Mesh(g,[new MeshStandardMaterial({color:CLAIR,roughness:.4,envMapIntensity:.6}),new MeshStandardMaterial({color:ORANGE,roughness:.35,metalness:.35,envMapIntensity:1.2})]);
}
function ballon(){
  const W=1024,H=512,c=toile(W,H),r=toile(W,H),x=c.getContext('2d'),y=r.getContext('2d'),a=x.createImageData(W,H),b=y.createImageData(W,H),A=a.data,B=b.data;
  for(let j=0,i=0;j<H;j++){const la=PI*(j+.5)/H,sl=Math.sin(la),Y=Math.cos(la);for(let k=0;k<W;k++,i+=4){
    const lo=2*PI*k/W,X=sl*Math.cos(lo),Z=sl*Math.sin(lo),th=Math.acos(Math.abs(X)),ph=Math.atan2(Y,Z);
    const d=Math.min(Math.abs(X),Math.abs(Y),Math.abs(th-.95-.2*Math.cos(2*ph))*.96),m=clamp((d-.018)/.007,0,1);
    const gr=Math.sin(X*95)*Math.sin(Y*95+1)*Math.sin(Z*95+2);
    A[i]=24+m*(204+gr*12);A[i+1]=16+m*(92+gr*9);A[i+2]=12+m*(18+gr*4);A[i+3]=B[i+3]=255;B[i]=B[i+1]=B[i+2]=clamp((d-.008)/.022,0,1)*(190+gr*60)}}
  x.putImageData(a,0,0);y.putImageData(b,0,0);
  return new Mesh(new SphereGeometry(1,56,40),new MeshStandardMaterial({map:texture(c),bumpMap:texture(r,NoColorSpace),bumpScale:2.2,roughness:.62,envMapIntensity:.7}));
}
/* un studio imaginaire, uniquement pour les reflets : plafond blanc, côté vert, côté orange */
function studio(rendu){
  const s=new Scene(),boite=new BoxGeometry(),mur=(c,i,p,e)=>{const m=new Mesh(boite,new MeshBasicMaterial({color:new Color(c).multiplyScalar(i)}));m.position.set(...p);m.scale.set(...e);s.add(m)};
  s.add(new Mesh(new SphereGeometry(30,24,16),new MeshBasicMaterial({color:'#27493A',side:BackSide})));
  mur('#FFFFFF',7,[0,12,4],[16,.5,8]);mur('#FFFFFF',4,[-13,3,7],[.5,12,3]);mur('#FF9A3D',5,[14,0,2],[.5,10,6]);mur('#3DDC8A',3,[-12,-7,-4],[6,.5,8]);mur('#FFFFFF',3,[6,4,14],[2.5,10,.5]);
  const p=new PMREMGenerator(rendu),t=p.fromScene(s,.03).texture;p.dispose();return t;
}

async function creer(hote,plat,force){
  let im,ca,mot;const lire=()=>{im=plat.querySelector('img.lo');ca=plat.querySelector('.ca');mot=plat.querySelector('span.d:not(.ca)');return im&&ca&&mot};if(!lire())return null;
  const rendu=new WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance',failIfMajorPerformanceCaveat:!force});
  try{
    const embleme=async()=>{const i=ca.querySelector('img');return i?image(i.src):null};let [nous,eux]=await Promise.all([image(im.src),embleme(),document.fonts?document.fonts.ready:null]);
    const scene=new Scene(),monde=new Group(),camera=new PerspectiveCamera(30,1,10,8000);scene.add(monde);scene.environment=studio(rendu);
    const cle=new DirectionalLight('#FFFFFF',1.5);cle.position.set(-.5,.9,1.4);const bord=new DirectionalLight('#FF9A3D',1.6);bord.position.set(1,-.2,-.6);scene.add(cle,bord,new HemisphereLight('#FFFFFF','#5F8272',.95));
    // face de l'ESSM : le logo sur fond blanc pour que ses bords découpés restent nets
    const c1=toile(nous.width*2,nous.height*2),x1=c1.getContext('2d');x1.fillStyle='#FFFFFF';x1.fillRect(0,0,c1.width,c1.height);x1.imageSmoothingQuality='high';x1.drawImage(nous,0,0,c1.width,c1.height);
    const c2=toile(512,512),x2=c2.getContext('2d'),t2=texture(c2);x2.imageSmoothingQuality='high';
    // la face adverse se redessine quand on change de match
    const habiller=()=>{const m=512*parseFloat(getComputedStyle(ca).paddingLeft)/ca.offsetWidth;let teinte=new Color('#C9D5CD');x2.fillStyle='#FFFFFF';x2.fillRect(0,0,512,512);t2.needsUpdate=true;
    if(eux){const l=512-2*m,z=Math.min(l/eux.width,l/eux.height);x2.drawImage(eux,256-eux.width*z/2,256-eux.height*z/2,eux.width*z,eux.height*z);teinte=couleurDe(eux)}
    else{const s=ca.textContent.trim();x2.fillStyle='#0A120E';x2.textAlign='center';x2.textBaseline='middle';x2.font='italic 900 '+Math.min(190,760/s.length)+'px "Big Shoulders Display",Impact,sans-serif';x2.fillText(s,256,266)}
    return teinte};const teinte=habiller();
    const A=[{e:im,o:plaque(contour(F.logo),F.rapport,.13,.014,texture(c1),new Color('#DCE6E0')),c:new Color(VERT),h:1},{e:ca,o:plaque(arrondi(.12),1,.13,.02,t2,teinte),c:teinte,h:1}];
    const gl=halo(),lumiere=(c,o)=>{const s=new Sprite(new SpriteMaterial({map:gl,color:c,opacity:o,transparent:true,depthWrite:false}));return s};
    for(const a of A){a.g=lumiere(a.c.clone().lerp(new Color('#FFFFFF'),.15),0);monde.add(a.g,a.o)}
    const vs=lettres(),bal=ballon(),flash=lumiere('#FFFFFF',0),onde=new Mesh(new RingGeometry(.955,1,96),new MeshBasicMaterial({color:CLAIR,transparent:true,opacity:0,side:DoubleSide,depthWrite:false}));onde.rotation.x=-1.15;monde.add(bal,vs,onde,flash);
    const N=110,conf=new InstancedMesh(new PlaneGeometry(1,1),new MeshBasicMaterial({side:DoubleSide}),N),o=new Object3D(),PC=['#FFFFFF','#3DDC8A','#FF9A3D',VERT,ORANGE].map(c=>new Color(c)),K=[];conf.frustumCulled=false;
    for(let i=0;i<N;i++){const an=alea()*2*PI,v=.35+alea()*1.05;K.push({x:Math.cos(an)*v*1.5,y:Math.sin(an)*v*.8+.45,z:(alea()-.35)*1.1,t:.9+alea()*1.3,s:.6+alea(),a:alea()*6,b:4+alea()*9,c:3+alea()*8});conf.setColorAt(i,PC[i%5])}
    monde.add(conf);hote.appendChild(rendu.domElement);

    let W=0,H=0,E=1,V=1,R=1,cx=0,cy=0;
    const mesurer=()=>{
      const z=hote.getBoundingClientRect();if(!z.width||!z.height)return;W=z.width;H=z.height;const pl=n=>{const r=n.getBoundingClientRect();return{x:r.left+r.width/2-z.left-W/2,y:H/2-(r.top+r.height/2-z.top),w:r.width,h:r.height}};
      A[0].e=im;A[1].e=ca;for(const a of A){a.r=pl(a.e);a.d=a.r.x<0?-1:1}
      const v=pl(mot),D=Math.max(H*2,900);V=parseFloat(getComputedStyle(mot).fontSize)*.8;cy=v.y;const [g1,g2]=A[0].d<0?A:[A[1],A[0]];cx=(g1.r.x+g1.r.w/2+g2.r.x-g2.r.w/2)/2;R=Math.min(V*1.22,(Math.abs(A[0].r.x-A[1].r.x)-(A[0].r.w+A[1].r.w)/2)*.62);E=(A[0].r.h+A[1].r.h)/2;
      camera.fov=2*Math.atan(H/2/D)*180/PI;camera.aspect=W/H;camera.near=D/8;camera.far=D*4;camera.position.set(0,0,D);camera.updateProjectionMatrix();camera.userData.D=D;
      rendu.setPixelRatio(Math.min(devicePixelRatio||1,W>1500?1.75:2));rendu.setSize(W,H,false);
    };
    const souris={x:0,y:0,a:0,b:0};
    const place=(o,y,z)=>{const p=1-z/camera.userData.D;o.position.set(cx*p,y*p,z)};   // même point à l'écran quelle que soit la profondeur
    const poser=t=>{
      souris.a+=(souris.x-souris.a)*.06;souris.b+=(souris.y-souris.b)*.06;const sx=souris.b*.09,sy=souris.a*.2;
      // n : numéro du dernier choc (-1 avant le premier) ; s : temps depuis ce choc ; u : temps dans l'élan en cours ; g : ce qui reste du flottement
      const n=Math.floor((t-TC)/CYCLE),s=n<0?-1:t-TC-n*CYCLE,ap=n>=0,u=ap?s-(CYCLE-TC):t,elan=u>=0,g=ap?1-doux(part(u,0,.45)):0;
      for(const a of A){
        const {r,d}=a,q=d<0?0:1.7,contact=cx+d*r.w*.44,recul=r.x+d*r.w*.42,td=TOUR[d<0?0:1],k=doux(part(s,td,td+1.7));let x,y=r.y,ry,rz=0,rx=0,z=0;
        const repos=-d*(.2+.25*Math.sin(.85*Math.max(0,s)+q));
        if(elan){const e=doux(part(u,0,T1)),f=Math.pow(part(u,T1,TC),2.3);x=r.x+(recul-r.x)*e;x+=(contact-x)*f;y+=g*Math.sin(1.15*s+q)*E*.02;y+=(cy-y)*f;ry=g*repos-d*(2*PI+.5)*doux(part(u,0,TC));rx=g*.09*Math.sin(.7*s+q);z=60*Math.sin(PI*part(u,0,TC));rz=-d*.16*Math.sin(PI*part(u,.1,TC))}
        else{const j=ressort(s,3.6,7.5);x=r.x+(contact-r.x)*j;y=r.y+(cy-r.y)*j+Math.sin(1.15*s+q)*E*.02*Math.min(1,s);ry=repos+(-d*.5+d*.2+d*.25*Math.sin(q))*ressort(s,2.6,6.5)-d*2*PI*k;rz=d*.2*Math.exp(-3*s)*Math.sin(9*s);rx=.09*Math.sin(.7*s+q)*Math.min(1,s/2);z=E*.12*Math.sin(PI*k)}
        a.o.position.set(x,y,z);a.o.rotation.set(rx+sx,ry+sy,rz);a.o.scale.setScalar(a.r.h);
        a.g.position.set(x,y,-E*.6);a.g.scale.setScalar(a.r.h*2.5);a.g.material.opacity=.5*part(t,.2,2);
      }
      const w=elan?(ap?1.14:1)*(1-doux(part(u,.5,.9))):1.14*(1-ressort(s,6.5,12));vs.visible=w>.01;vs.scale.setScalar(Math.max(.01,w)*V);const fl=ap?Math.sin(1.3*s)*E*.012:0;place(vs,cy+fl,ap?R*.45:0);vs.rotation.set((ap?-.04:0)+sx,(ap?.2*Math.sin(.8*s+.6)*Math.min(1,s):0)+sy,0);
      bal.visible=ap;if(ap){let h=0;for(const [a,b,i] of [[0,.92,.3],[.92,.56,.11],[1.48,.32,.035]]){const p=(s-a)/b;if(p>=0&&p<1)h=4*i*H*p*(1-p)}
        const tr=n*rotation(CYCLE)+rotation(s);place(bal,cy+h+fl,-R*.95);bal.scale.setScalar(R*(n?1:Math.min(1,.2+s*7)));bal.rotation.set(.35+tr*.35,tr,.42)}
      flash.position.set(cx,cy,E*.3);flash.scale.setScalar(E*(.5+3.2*part(s,0,.35)));flash.material.opacity=ap?.95*(1-part(s,0,.42)):0;flash.visible=ap&&s<.45;
      onde.position.set(cx,cy,0);onde.scale.setScalar(E*(.2+1.5*(1-Math.pow(1-part(s,0,.7),3))));onde.material.opacity=ap?.8*(1-part(s,0,.7)):0;onde.visible=ap&&s<.72;
      conf.visible=ap&&s<2.3;if(conf.visible){for(let i=0;i<N;i++){const c=K[i],f=(1-Math.exp(-2.4*s))/2.4*E*3.1,v=s<c.t?1:Math.max(0,1-(s-c.t)*4);o.position.set(cx+c.x*f,cy+c.y*f-E*.62*s*s,c.z*f);o.rotation.set(c.a+c.b*s,c.c*s,c.a);o.scale.set(E*.05*c.s*v,E*.026*c.s*v,1);o.updateMatrix();conf.setMatrixAt(i,o.matrix)}conf.instanceMatrix.needsUpdate=true}
      const tr=ap?E*.05*Math.exp(-7*s):0;camera.position.set(tr*Math.sin(70*s),tr*Math.cos(53*s),camera.userData.D);
      rendu.render(scene,camera);
      return{calme:ap&&!elan&&s>4,n};                                 // moment calme : une image sur deux suffit sur téléphone
    };
    mesurer();if(rendu.compileAsync)await rendu.compileAsync(scene,camera);
    const nom=()=>{const i=ca.querySelector('img');return i?i.src:ca.textContent};let porte=nom();
    const changer=async()=>{if(!lire())return;const k=nom();if(k!==porte){porte=k;const i=await embleme();if(k!==porte)return;eux=i;const c=habiller();A[1].o.material[1].color.copy(c);A[1].g.material.color.copy(c).lerp(new Color('#FFFFFF'),.15)}mesurer()};
    const finir=()=>{scene.traverse(n=>{if(n.geometry)n.geometry.dispose();for(const y of [].concat(n.material||[])){for(const k of ['map','bumpMap'])if(y[k])y[k].dispose();y.dispose()}});scene.environment.dispose();rendu.dispose();rendu.domElement.remove()};
    return{rendu,poser,mesurer,changer,souris,finir,objets:[A[0].o,A[1].o,vs,bal]};
  }catch(e){rendu.dispose();rendu.domElement.remove();throw e}
}

/* hote : le calque vide ; plat : les logos à plat. suivi(true) : ça tourne ; suivi(false) : on revient aux logos à plat ; choc() : appelé à chaque nouveau choc, pour passer au match suivant */
window.ESSM.scene3d=function(hote,plat,suivi,choc){
  const force=!!window.ESSM.force3d;let S=null,fin=false,vu=false,pause=force&&window.ESSM.force3d!=='joue',t=0,avant=0,id=0,n=0,lent=0,saut=false,repos=false,chocs=0;const calme=matchMedia('(pointer: coarse)').matches,fil=[];
  const stop=()=>{if(fin)return;fin=true;cancelAnimationFrame(id);fil.forEach(f=>f());hote.classList.remove('on');if(S)S.finir();suivi(false)};
  const image=h=>{id=0;if(fin||!vu||pause)return;const d=avant?Math.min(.05,(h-avant)/1000):0;
    // appareil trop lent pendant l'entrée : on rend les logos à plat ; ensuite, une image sur deux sur téléphone pour la batterie
    if(!force&&avant&&t<3){n++;if(h-avant>70)lent++;if(n>20&&lent>n*.6)return stop()}
    saut=calme&&repos&&!saut;if(!saut||!avant||h-avant>30){avant=h;t+=d;const r=S.poser(t);repos=r.calme;saut=false;if(r.n>chocs){chocs=r.n;if(choc)choc()}}
    id=requestAnimationFrame(image)};
  const relancer=()=>{if(S&&!fin&&vu&&!pause&&!id){avant=0;id=requestAnimationFrame(image)}};
  creer(hote,plat,force).then(r=>{
    if(!r||fin){if(r)r.finir();else stop();return}S=r;S.changer();S.poser(0);hote.classList.add('on');suivi(true);
    const io=new IntersectionObserver(l=>{vu=l[l.length-1].isIntersecting;relancer()},{threshold:.15});io.observe(hote);fil.push(()=>io.disconnect());
    const ro=new ResizeObserver(()=>{S.mesurer();if(!id)S.poser(t)});ro.observe(hote);fil.push(()=>ro.disconnect());
    const mv=e=>{if(e.pointerType!=='mouse')return;S.souris.x=e.clientX/innerWidth*2-1;S.souris.y=e.clientY/innerHeight*2-1};addEventListener('pointermove',mv,{passive:true});fil.push(()=>removeEventListener('pointermove',mv));
    S.rendu.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();stop()});
    if(force)window.ESSM.pose3d=x=>{t=x;const r=S.poser(x);if(r.n>chocs){chocs=r.n;if(choc)choc()}return S.objets.map(o=>[o.position.x,o.position.y,o.position.z,o.rotation.x,o.rotation.y,o.rotation.z,o.scale.x])};
  }).catch(e=>{console.warn('affiche 3D :',e&&e.message);stop()});
  return{stop,changer(){if(S&&!fin)S.changer().then(()=>{if(!fin&&!id)S.poser(t)}).catch(()=>{})},debut(){t=0;chocs=0;repos=false;this.changer()},pause(v){pause=v||(force&&window.ESSM.force3d!=='joue');relancer()}};
};
