#!/usr/bin/env python3
"""Découpe une capture d'écran de photo Facebook et l'enregistre en webp.
usage : python3 site/outils/image.py <capture> <sortie.webp> [--boite x0,y0,x1,y1] [--forme 4:5] [--largeur 1400]
Sans --boite, retire le fond noir uni posé autour de la photo par facebook-lire.js. Demande Pillow (pip install pillow)."""
import argparse
from PIL import Image, ImageChops
p = argparse.ArgumentParser(); p.add_argument('capture'); p.add_argument('sortie'); p.add_argument('--boite'); p.add_argument('--forme'); p.add_argument('--largeur', type=int, default=1400); a = p.parse_args()
im = Image.open(a.capture).convert('RGB')
if a.boite: im = im.crop(tuple(int(v) for v in a.boite.split(',')))
else:
    d = ImageChops.difference(im, Image.new('RGB', im.size, (255, 0, 255))).convert('L').point(lambda v: 255 if v > 40 else 0); b = d.getbbox()
    if not b: raise SystemExit('capture vide')
    im = im.crop((b[0] + 1, b[1] + 1, b[2] - 1, b[3] - 1))
if a.forme:
    f = [int(v) for v in a.forme.split(':')]; r = f[0] / f[1]; w, h = im.size
    if w / h > r: n = round(h * r); im = im.crop(((w - n) // 2, 0, (w - n) // 2 + n, h))
    else: n = round(w / r); im = im.crop((0, (h - n) // 2, w, (h - n) // 2 + n))
if im.width > a.largeur: im = im.resize((a.largeur, round(im.height * a.largeur / im.width)), Image.LANCZOS)
for q in (84, 78, 70, 62):
    im.save(a.sortie, 'WEBP', quality=q, method=6)
    import os
    if os.path.getsize(a.sortie) < 480000: break
print(f'{a.sortie} : {im.width} x {im.height}, {os.path.getsize(a.sortie) // 1024} Ko')
