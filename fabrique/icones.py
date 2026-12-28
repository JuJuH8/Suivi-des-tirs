"""Dessine l'icône de l'app : une cible couleur sable sur les taches sombres du style sans logo. Produit icone.png, icon.icns (Mac) et icon.ico (Windows)."""
import io, pathlib, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
ICI = pathlib.Path(__file__).parent; APP = ICI.parent / 'app'; S = 1024; K = 4
SABLE, NUIT, TERRE = (211, 182, 131), (25, 26, 28), (140, 79, 54)


def forme(c, w):  # carré arrondi des icônes de macOS : superellipse de degré 5
    y, x = np.mgrid[0:S * K, 0:S * K]; a = np.abs((x + .5) / K - c) / (w / 2); b = np.abs((y + .5) / K - c) / (w / 2)
    return Image.fromarray(((a ** 5 + b ** 5) <= 1).astype(np.uint8) * 255).resize((S, S), Image.LANCZOS)


def cible(r, gros=False):  # gros : traits épaissis pour les petites tailles
    o = Image.new('RGBA', (S * K, S * K), (0, 0, 0, 0)); d = ImageDraw.Draw(o); c = S * K / 2
    for k, coul in (((1, SABLE), (.8, NUIT), (.52, SABLE), (.25, NUIT)) if gros else ((1, SABLE), (.885, NUIT), (.66, SABLE), (.56, NUIT), (.3, SABLE))):
        q = r * K * k; d.ellipse((c - q, c - q, c + q, c + q), fill=coul + (255,))
    return o.resize((S, S), Image.LANCZOS)


taches = Image.open(APP / 'commun/camo-fort.png').convert('RGB').crop((250, 0, 950, 700)).resize((S, S), Image.LANCZOS); taches = Image.blend(taches, Image.new('RGB', (S, S), NUIT), .28).convert('RGBA')
uni = Image.new('RGBA', (S, S), NUIT + (255,))


def mac():
    m = forme(512, 824); o = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ombre = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ombre.paste((0, 0, 0, 90), (0, 12), m); o.alpha_composite(ombre.filter(ImageFilter.GaussianBlur(14)))
    o.paste(taches, (0, 0), m); o.alpha_composite(cible(292)); return o


def windows(n):  # sous Windows, l'icône occupe toute la place ; en petit, la cible seule sur fond uni
    petit = n <= 48; m = Image.new('L', (S * 2, S * 2), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, S * 2 - 1, S * 2 - 1), 300, fill=255); m = m.resize((S, S), Image.LANCZOS)
    o = Image.new('RGBA', (S, S), (0, 0, 0, 0)); o.paste(uni if petit else taches, (0, 0), m); o.alpha_composite(cible(430 if petit else 372, petit)); return o.resize((n, n), Image.LANCZOS)


M = mac(); M.save(ICI / 'icone-1024.png'); M.resize((512, 512), Image.LANCZOS).save(APP / 'commun/icone.png', optimize=True)
def png(i, n): b = io.BytesIO(); i.resize((n, n), Image.LANCZOS).save(b, 'PNG'); return b.getvalue()
T = [(b'icp4', 16), (b'icp5', 32), (b'ic07', 128), (b'ic08', 256), (b'ic09', 512), (b'ic10', 1024), (b'ic11', 32), (b'ic12', 64), (b'ic13', 256), (b'ic14', 512)]
c = b''.join(k + struct.pack('>I', len(d) + 8) + d for k, d in ((k, png(M, n)) for k, n in T)); (ICI / 'icon.icns').write_bytes(b'icns' + struct.pack('>I', len(c) + 8) + c)
L = [16, 20, 24, 32, 40, 48, 64, 128, 256]; I = {n: windows(n) for n in L}; I[256].save(ICI / 'icon.ico', sizes=[(n, n) for n in L], append_images=[I[n] for n in L[:-1]])
print('icônes dessinées')
