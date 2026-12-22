/* Affiche seule, en grand et sur fond magenta uni, la photo de la page https://www.facebook.com/photo/?fbid=... (sans compte).
   Capturer ensuite toute la fenêtre avec computer/zoom : la capture arrive en fichier, image.py retire le fond. */
await (async () => {
  const pause = n => new Promise(z => setTimeout(z, n)); document.querySelectorAll('[role=dialog] [aria-label="Fermer"]').forEach(x => x.click()); await pause(600);
  let im; for (let i = 0; i < 12 && !im; i++) { im = document.querySelector('img[data-visualcompletion=media-vc-image]') || [...document.images].filter(x => x.naturalWidth > 500).sort((a, b) => b.naturalWidth * b.naturalHeight - a.naturalWidth * a.naturalHeight)[0]; if (!im) await pause(500); }
  if (!im) return 'photo introuvable'; const o = document.createElement('div'); o.id = 'essm-photo';
  o.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;background:#ff00ff;display:grid;place-items:center;width:' + innerWidth + 'px;height:' + innerHeight + 'px';
  const c = new Image(); c.src = im.currentSrc || im.src; await c.decode(); const k = Math.min((innerWidth - 8) / c.naturalWidth, (innerHeight - 8) / c.naturalHeight, 1.2); c.style.cssText = 'display:block;width:' + Math.round(c.naturalWidth * k) + 'px;height:' + Math.round(c.naturalHeight * k) + 'px'; o.append(c); document.documentElement.append(o); await pause(400);
  return 'photo ' + c.naturalWidth + ' x ' + c.naturalHeight + ', fenêtre à capturer : [0, 0, ' + innerWidth + ', ' + innerHeight + ']';
})()
