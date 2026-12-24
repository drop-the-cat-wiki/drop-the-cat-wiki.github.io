#!/usr/bin/env python3
"""Takes the two poses of a falling cat, the bow and the tumble, out of frames of a screen recording.
The empty hole a moment later is what lies behind the cat, so what differs from it is cat.
make_poses.py FRAMES   where FRAMES holds NAME_01.png, NAME_02.png, ... at 30 a second, cropped to one hole, as named below.
The frames are not kept for ever; the sprites are."""
import pathlib, sys
import numpy as np
from PIL import Image
from scipy import ndimage
HERE = pathlib.Path(__file__).resolve().parent.parent; OUT = HERE / "images/cats"
CELL, EDGE = 160, 16; SIZE = CELL + 2 * EDGE
# colour: frames of the bow and of the tumble as (name, frame), the frames that show the hole empty, pixels of a cell
BOW = {"n": ("n", 15, 23, 27, 126), "p": ("p", 12, 20, 25, 126), "b": ("b", 15, 22, 26, 126), "u": ("U", 9, 23, 27, 126), "r": ("R", 12, 22, 27, 126), "w": ("w", 6, 22, 25, 126), "g": ("g", 3, 21, 27, 126), "y": ("y", 15, 24, 28, 114)}
TUMBLE = {"n": ("n", 18, 23, 27, 126), "p": ("p", 13, 20, 25, 126), "b": ("B", 9, 19, 26, 126), "u": ("u", 5, 13, 24, 126), "r": ("r", 8, 17, 22, 126), "w": ("w", 11, 22, 25, 126), "g": ("g", 6, 18, 27, 126), "y": ("y", 16, 24, 28, 114)}
PAINT = {"o": "y", "k": "r"}  # never seen falling: painted from this cat

def frame(name, i): return np.asarray(Image.open(pathlib.Path(sys.argv[1]) / f"{name}_{i:02}.png").convert("RGB"), float)
def standing(k): return np.asarray(Image.open(OUT / f"{k}.webp"), float)
def cut(name, i, first, last, pitch):
    a = frame(name, i); empty = np.median([frame(name, j) for j in range(first, last + 1)], 0)
    off = np.abs(a - empty).max(2) > 22; off[230 if name == "p" else 400:] = False  # another hole passes below pink
    off = ndimage.binary_opening(ndimage.binary_closing(off, iterations=2), iterations=2)
    label, n = ndimage.label(off); size = np.bincount(label.flat)[1:]
    mid = lambda j: abs(ndimage.center_of_mass(label == j)[1] - a.shape[1] / 2)
    body = ndimage.binary_fill_holes(label == max((j + 1 for j in range(n) if size[j] > 1500), key=lambda j: size[j - 1] - 30 * mid(j)))
    body = ndimage.binary_dilation(body)  # the outline is nearly as dark as the hole
    alpha = np.where(ndimage.binary_erosion(body, iterations=2), 1, ndimage.gaussian_filter(body.astype(float), .9) * body)
    near = ndimage.distance_transform_edt(alpha < .98, return_distances=False, return_indices=True)
    a = np.where((alpha < .98)[..., None], a[tuple(near)], a)
    y, x = np.where(body); box = x.min(), y.min(), x.max() + 1, y.max() + 1; s = CELL / pitch
    im = Image.fromarray(np.dstack([a, alpha * 255]).round().clip(0, 255).astype("uint8"), "RGBA").crop(tuple(map(int, box)))
    return im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
def put(im, low):
    """In the middle of a cell, or with its feet on the row `low`."""
    out = Image.new("RGBA", (SIZE, SIZE)); out.paste(im, ((SIZE - im.width) // 2, (SIZE - im.height) // 2 if low is None else low - im.height)); return out
LINE = {"o": (106, 50, 16), "k": (36, 47, 40), "r": (128, 19, 28), "y": (139, 86, 8)}
def painted(im, old, new):
    """The same picture in the colours of another cat: outline, shade, fur and chest, and what lies between by its light."""
    def tones(k):
        s = standing(k); return np.array([LINE[k]] + [np.median(s[round(EDGE + y * CELL) - 3:, round(EDGE + x * CELL) - 3:][:6, :6, :3], (0, 1)) for y, x in ((.86, .24), (.29, .3), (.5, .5))])
    a = np.asarray(im, float); o, n = tones(old), tones(new)
    rgb = np.dstack([np.interp(a[..., :3].sum(-1), o.sum(1), n[:, i]) for i in range(3)])
    return Image.fromarray(np.dstack([rgb, a[..., 3]]).round().clip(0, 255).astype("uint8"), "RGBA")

feet = lambda k: np.where((standing(k)[..., 3] > 128).any(1))[0].max() + 1
for pose, jobs in (("bow", BOW), ("tumble", TUMBLE)):
    done = {k: put(cut(*job), feet(k) if pose == "bow" else None) for k, job in jobs.items() if job[1]}
    done |= {k: painted(done[old], old, k) for k, old in PAINT.items()}
    for k, im in done.items(): im.save(OUT / f"{pose}-{k}.webp", quality=90, alpha_quality=100, method=6, exact=True)
    print(pose, *done)
