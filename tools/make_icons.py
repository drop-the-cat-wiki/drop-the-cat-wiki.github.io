#!/usr/bin/env python3
"""Cuts the icons of boosters, events and tabs out of screenshots.

For a new icon add a line: its name, the screenshot in evidence/ of the solver project, and (left, top, right, bottom) in it.
"""
from PIL import Image, ImageDraw
from common import ROOT, SOLVER
EV, OUT = SOLVER / "evidence", ROOT / "images/icons"
OUT.mkdir(parents=True, exist_ok=True)
# Things with a white rim on a dark card. Everything outside the rim becomes transparent.
STICKERS = {
    "time-freeze": ("L008_unlock_time_freeze", (350, 840, 730, 1235)), "balloon": ("L012_unlock_balloon", (350, 840, 730, 1235)),
    "churu": ("L016_unlock_churu", (330, 840, 750, 1235)), "rocket": ("L020_unlock_rocket", (350, 840, 730, 1235)),
}
# Square buttons, taken as they are.
TILES = {
    "heavenchase": ("tour_home2", (38, 332, 178, 472)), "sky-catstle": ("tour_home2", (42, 560, 184, 702)), "reward-wheel": ("tour_home2", (38, 792, 178, 932)),
    "meow-chef": ("tour_home2", (33, 1008, 183, 1158)), "free-coin": ("tour_home2", (28, 1240, 178, 1390)), "christmas-pass": ("tour_home2", (915, 340, 1045, 470)),
    "no-ads": ("tour_home2", (900, 570, 1045, 715)), "infinite-time-ticket": ("tour_home2", (893, 1012, 1043, 1162)), "daily-bonus": ("tour_home2", (893, 1678, 1043, 1828)),
    "bubble": ("tour_home_after_pass", (890, 1000, 1045, 1155)),
    "shop": ("tour_home2", (12, 2190, 158, 2336)), "leaderboard": ("tour_home2", (208, 2192, 358, 2342)), "home": ("tour_home2", (452, 2130, 632, 2310)),
    "hidden-hole": ("L400_card", (405, 855, 675, 1125)),
    "dynamite": ("L600_card", (395, 850, 685, 1140)),
    "sandcastle": ("L700_card", (405, 855, 675, 1125)),
    "rocat": ("L750_start", (765, 1275, 925, 1435)),
    "count-axis-lock": ("L1100_card", (390, 820, 690, 1120)),
    "hidden-cat": ("L800_card", (405, 850, 675, 1120)),
    "carrier-hole": ("L850_card", (380, 820, 700, 1140)),
    "lockdown-hole": ("L900_card", (405, 855, 685, 1135)),
    "lavachase": ("events_1228/lavachase_offer", (186, 786, 891, 1491)),
    "meowseum-dig": ("events_1228/relics_offer", (285, 750, 795, 1260)),
    "heavenhold": ("collect/28_110251", (335, 665, 505, 835)),
    "cheese-and-mouse": ("L1000_card", (390, 850, 690, 1150)),
    "barricade": ("L550_card", (395, 850, 685, 1140)),
    "card-collection": ("tour_home2", (912, 2192, 1066, 2346)), "settings": ("tour_home2", (958, 138, 1046, 226)),
    "smelt": ("tour_home2", (230, 318, 318, 406)),
    "best-barista-showdown": ("L495_barista_event", (240, 650, 820, 1230)),
}
for name, (src, area) in STICKERS.items():
    im = Image.open(EV / f"{src}.png").convert("RGB").crop(area)
    solid = im.convert("L").point(lambda v: 255 if v > 205 else 0)
    big = Image.new("L", (im.width + 2, im.height + 2), 0); big.paste(solid, (1, 1))
    ImageDraw.floodfill(big, (0, 0), 128)
    mask = big.crop((1, 1, im.width + 1, im.height + 1)).point(lambda v: 0 if v == 128 else 255)
    im.putalpha(mask); im = im.crop(mask.getbbox()); im.thumbnail((240, 240)); im.save(OUT / f"{name}.webp", quality=88)
for name, (src, area) in TILES.items():
    Image.open(EV / f"{src}.png").convert("RGB").crop(area).resize((160, 160), Image.LANCZOS).save(OUT / f"{name}.webp", quality=88)
