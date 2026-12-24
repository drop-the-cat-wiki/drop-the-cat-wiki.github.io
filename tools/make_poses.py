#!/usr/bin/env python3
"""Cuts the bow and the tumble of a falling cat out of frames of a screen recording.

    make_poses.py FRAMES

FRAMES is a folder with NAME_01.png, NAME_02.png, ... at 30 frames a second, each cropped to one hole. A moment later the same
hole is empty, and whatever differs from that is the cat. The recordings are not kept, so BOW and TUMBLE only document where
the sprites come from. For a better picture of a cat, record it and replace its line.
"""
import pathlib, sys
import numpy as np
from PIL import Image
from scipy import ndimage
from common import CATS as OUT, CELL, EDGE, OUTLINES, SIZE
# colour: (NAME, frame with the cat, first and last frame with the empty hole, pixels of a cell)
BOW = {"n": ("n", 15, 23, 27, 126), "p": ("p", 12, 20, 25, 126), "b": ("b", 15, 22, 26, 126), "u": ("U", 9, 23, 27, 126), "r": ("R", 12, 22, 27, 126), "w": ("w", 6, 22, 25, 126), "g": ("g", 3, 21, 27, 126), "y": ("y", 15, 24, 28, 114)}
TUMBLE = {"n": ("n", 18, 23, 27, 126), "p": ("p", 13, 20, 25, 126), "b": ("B", 9, 19, 26, 126), "u": ("u", 5, 13, 24, 126), "r": ("r", 8, 17, 22, 126), "w": ("w", 11, 22, 25, 126), "g": ("g", 6, 18, 27, 126), "y": ("y", 16, 24, 28, 114)}
PAINT = {"o": "y", "k": "r"}  # not recorded yet: recoloured from this cat

def frame(name, i): return np.asarray(Image.open(pathlib.Path(sys.argv[1]) / f"{name}_{i:02}.png").convert("RGB"), float)
def standing(k): return np.asarray(Image.open(OUT / f"{k}.webp"), float)
def cut(name, i, first, last, pitch):
    a = frame(name, i); empty = np.median([frame(name, j) for j in range(first, last + 1)], 0)
    off = np.abs(a - empty).max(2) > 22; off[230 if name == "p" else 400:] = False  # in the recording of pink another hole passes below
    off = ndimage.binary_opening(ndimage.binary_closing(off, iterations=2), iterations=2)
    label, n = ndimage.label(off); size = np.bincount(label.flat)[1:]
    mid = lambda j: abs(ndimage.center_of_mass(label == j)[1] - a.shape[1] / 2)
    body = ndimage.binary_fill_holes(label == max((j + 1 for j in range(n) if size[j] > 1500), key=lambda j: size[j - 1] - 30 * mid(j)))
    body = ndimage.binary_dilation(body)  # the outermost pixels are nearly as dark as the hole
    alpha = np.where(ndimage.binary_erosion(body, iterations=2), 1, ndimage.gaussian_filter(body.astype(float), .9) * body)
    near = ndimage.distance_transform_edt(alpha < .98, return_distances=False, return_indices=True)
    a = np.where((alpha < .98)[..., None], a[tuple(near)], a)
    y, x = np.where(body); box = x.min(), y.min(), x.max() + 1, y.max() + 1; s = CELL / pitch
    im = Image.fromarray(np.dstack([a, alpha * 255]).round().clip(0, 255).astype("uint8"), "RGBA").crop(tuple(map(int, box)))
    return im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
def put(im, low):
    """Places the picture in the middle of a cell, or with its lower edge at row `low`."""
    out = Image.new("RGBA", (SIZE, SIZE)); out.paste(im, ((SIZE - im.width) // 2, (SIZE - im.height) // 2 if low is None else low - im.height)); return out
def painted(im, old, new):
    """Recolours a picture: maps the brightness of outline, shade, fur and chest of one cat to the colours of another."""
    def tones(k):
        s = standing(k); return np.array([OUTLINES[k]] + [np.median(s[round(EDGE + y * CELL) - 3:, round(EDGE + x * CELL) - 3:][:6, :6, :3], (0, 1)) for y, x in ((.86, .24), (.29, .3), (.5, .5))])
    a = np.asarray(im, float); o, n = tones(old), tones(new)
    rgb = np.dstack([np.interp(a[..., :3].sum(-1), o.sum(1), n[:, i]) for i in range(3)])
    return Image.fromarray(np.dstack([rgb, a[..., 3]]).round().clip(0, 255).astype("uint8"), "RGBA")

feet = lambda k: np.where((standing(k)[..., 3] > 128).any(1))[0].max() + 1
for pose, jobs in (("bow", BOW), ("tumble", TUMBLE)):
    done = {k: put(cut(*job), feet(k) if pose == "bow" else None) for k, job in jobs.items() if job[1]}
    done |= {k: painted(done[old], old, k) for k, old in PAINT.items()}
    for k, im in done.items(): im.save(OUT / f"{pose}-{k}.webp", quality=90, alpha_quality=100, method=6, exact=True)
    print(pose, *done)
