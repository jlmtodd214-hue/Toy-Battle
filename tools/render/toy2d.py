"""Board toys animated from drawings: python3 tools/render/toy2d.py [toy ...]
A toy is two drawings, front and back ('art': where they are; {} is the colour, else one is drawn in 'drawn' and recoloured). Each is bent a little, part by part (points below are in
a drawing scaled to 1000 high), into a loop of N frames with a cast shadow, laid side by side like the rendered toys ('n' frames where a toy has its own story):
assets/troops/<toy>-{red,blue}{,-back}-anim.webp and the still <toy>-{red,blue}.webp."""
import sys, cv2, numpy as np
from PIL import Image
NOFX = '--plain' in sys.argv                              # without flash and smoke, to find where the badges may stand
N, CELL, TALL = 32, 256, 196  # frames, cell and the toy's height in it
SHADE = (50, 1, 11)           # as the rendered toys' shadows
# Moves told as a story over the loop (moment, how far), eased from one to the next: Cap'n looks left and right, aims and fires at FIRE
FIRE = .6
LOOK = [(0, 0), (.09, -1), (.2, -1), (.31, 1), (.43, 1), (.5, 0), (1, 0)]
AIM = [(0, 0), (.46, 0), (.51, -.35), (.58, 1), (.6, 1), (.625, 1.5), (.69, .85), (.74, .95), (.86, 0), (.9, -.12), (.95, 0), (1, 0)]
KICK = [(0, 0), (.1, .25), (.31, -.25), (.5, -.3), (.59, -.2), (.64, 1), (.72, -.3), (.8, .15), (.88, 0), (1, 0)]
RECOIL = [(0, 0), (.5, 0), (.55, -.35), (.6, -.1), (.63, 1), (.7, -.25), (.77, .12), (.84, 0), (1, 0)]
BOUNCE = [(0, 0), (.6, 0), (.625, -.6), (.665, 1), (.715, -.55), (.765, .35), (.815, -.15), (.86, 0), (1, 0)]
def told(keys, u):
    u %= 1; k = next(k for k in range(1, len(keys)) if keys[k][0] >= u); (a, x), (b, y) = keys[k - 1], keys[k]; q = (u - a) / (b - a)
    return x + (y - x) * q * q * (3 - 2 * q)
TOYS = {'hook': {'drawn': 'red', 'art': {'front': 'assets/cards/monkey-{}.webp', 'back': 'tools/render/toys2d/hook-back.webp'},
  'front': {'feet': (420, 978), 'neck': (400, 460), 'hip': 760,
    'holes': [(550, 545, 615, 665)],
    'head': [(215, 0), (864, 0), (864, 250), (690, 400), (600, 462), (330, 462), (270, 420), (205, 250)],
    'parts': [  # outline, the point it turns on, degrees, how late, whether it bends along its length,
      # and for jaws how many times it shuts in a loop and how soft its edge is
      ([(570, -60), (1000, -60), (1000, 240), (800, 215), (735, 165), (640, 140), (585, 128)], (598, 132), 14, 1.7, 260),
      ([(-20, 100), (110, 100), (262, 440), (345, 515), (345, 620), (290, 700), (70, 700), (70, 480), (-20, 330)], (350, 540), 3.4, -.6, 0),
      ([(650, 510), (760, 440), (1000, 440), (1000, 920), (780, 850), (640, 815)], (630, 760), 24, .6, 330)],
    'apart': [
      ([(560, 118), (598, 134), (650, 142), (700, 150), (746, 190), (748, 262), (600, 300), (560, 200)], (0,), 0, 0),
      ([(566, 440), (665, 440), (702, 500), (719, 545), (720, 640), (720, 708), (684, 752), (600, 748), (566, 690), (566, 610), (590, 560)], (2,), 0, 0)]},
  'back': {'feet': (480, 968), 'neck': (430, 445), 'hip': 760, 'holes': [],
    'head': [(60, -20), (705, -20), (705, 300), (640, 420), (560, 445), (350, 445), (240, 392), (165, 250), (60, 210)],
    'parts': [
      ([(-110, -60), (335, -60), (368, 90), (358, 185), (290, 165), (190, 176), (60, 270), (-110, 270)], (355, 172), -13, 1.7, 290),
      ([(760, 100), (880, 100), (880, 380), (810, 690), (620, 680), (555, 615), (520, 560), (590, 500), (640, 425), (700, 425)], (540, 540), -3.4, -.6, 0),
      ([(-110, 430), (195, 430), (300, 600), (385, 690), (392, 765), (260, 795), (190, 870), (-110, 900)], (400, 720), -21, .6, 400),
      ([(185, 565), (375, 590), (385, 668), (185, 668)], (400, 540), -5, 2.2, 210)],
    'apart': [([(198, 640), (199, 566), (216, 545), (290, 470), (400, 560), (396, 664), (314, 696), (298, 704), (214, 705), (207, 680)], (2,), 1, 0)]}},
 'capn2': {'drawn': 'blue', 'art': {'front': 'tools/render/toys2d/capn-front.webp', 'back': 'tools/render/toys2d/capn-back.webp'},  # looks about, then fires a flare
  'front': {'feet': (410, 962), 'neck': (370, 316), 'hip': 640, 'nod': 1.6, 'n': 56, 'breaths': 2, 'sway': .5,
    'holes': [(605, 300, 645, 345)], 'lean': (-34, 24),
    'head': [(160, -60), (535, -60), (535, 215), (472, 290), (412, 314), (322, 314), (240, 272), (150, 262)],
    'parts': [
      ([(440, 60), (800, 60), (800, 600), (540, 600), (420, 470), (420, 300)], (470, 345), -17, AIM, 0),
      ([(320, 290), (320, 530), (230, 570), (200, 720), (-60, 720), (-60, 420), (100, 290)], (250, 365), 13, KICK, 0),
      ([(150, -60), (535, -60), (535, 215), (472, 290), (412, 314), (322, 314), (240, 272), (150, 262)], (370, 330), 6, LOOK, 0)],
    'slides': [
      ([(262, 170), (330, 150), (440, 135), (455, 200), (430, 285), (330, 290), (265, 240)], (27, 4), LOOK, 16),
      ([(150, -60), (535, -60), (535, 170), (470, 150), (380, 150), (240, 200), (240, 262), (150, 262)], (0, -11), BOUNCE, 9),
      ([(250, 420), (450, 370), (492, 540), (275, 590)], (0, 9), BOUNCE, 12)],
    'still': (0, 1), 'apart': [([(436, 312), (500, 300), (546, 345), (548, 262), (590, 160), (700, 160), (700, 330), (680, 480), (625, 538), (550, 534), (498, 492), (498, 445), (458, 380), (430, 335)], (), 2,
      [(436, 312), (530, 305), (548, 560), (498, 492), (498, 445), (436, 385), (428, 335)]),
      ([(283, 332), (270, 370), (262, 405), (246, 415), (252, 470), (252, 503), (236, 516), (202, 576), (196, 605), (182, 648), (55, 648), (55, 540), (72, 495), (145, 440), (185, 355), (240, 326)], (), 1, [(240, 345), (320, 345), (310, 520), (245, 503)])],
    'fires': ((650, 190), (212, 20), (.45, -.89))},
  'back': {'feet': (385, 958), 'neck': (400, 303), 'hip': 640, 'nod': 1.6, 'n': 56, 'breaths': 2, 'sway': .5, 'holes': [], 'lean': (34, 24),
    'head': [(230, -60), (600, -60), (585, 275), (500, 292), (445, 302), (340, 302), (272, 280), (230, 190)],
    'parts': [
      ([(-40, 60), (300, 60), (385, 320), (385, 600), (200, 600), (-40, 560)], (335, 385), 17, AIM, 0),
      ([(470, 290), (680, 290), (820, 450), (820, 720), (530, 720), (470, 530)], (568, 370), -13, KICK, 0),
      ([(230, -60), (600, -60), (585, 275), (500, 292), (445, 302), (340, 302), (272, 280), (230, 190)], (400, 320), 7, LOOK, 0)],
    'slides': [
      ([(255, -60), (560, -60), (560, 215), (440, 180), (290, 110), (255, 100)], (24, 3), LOOK, 16),
      ([(230, -60), (600, -60), (600, 290), (500, 275), (380, 235), (270, 195), (230, 190)], (0, -11), BOUNCE, 9),
      ([(368, 340), (570, 345), (570, 560), (545, 585), (335, 580)], (3, 14), BOUNCE, 10)],
    'still': (0, 1), 'apart': [([(60, 195), (180, 195), (206, 325), (238, 362), (288, 338), (322, 330), (366, 366), (352, 478), (300, 505), (292, 532), (245, 545), (150, 505), (100, 445), (75, 340)], (), 2,
      [(296, 336), (322, 330), (366, 366), (352, 478), (300, 505), (292, 532)]),
      ([(545, 342), (605, 395), (645, 460), (674, 525), (682, 575), (666, 612), (622, 634), (580, 624), (564, 585), (555, 512), (557, 400), (541, 366)], (), 1, [(480, 365), (560, 368), (580, 420), (576, 510), (490, 500)])],
    'fires': ((112, 228), (66, 20), (-.45, -.89))}},
 'robot': {'drawn': 'blue', 'paint': (.88, .98), 'art': {'front': 'assets/cards/robot-{}.webp', 'back': 'tools/render/toys2d/robot-back.webp'},
  'front': {'feet': (365, 984), 'neck': (370, 322), 'hip': 700, 'nod': 2.2, 'holes': [], 'glow': .5,
    'head': [(190, -20), (565, -20), (565, 260), (505, 332), (420, 325), (310, 310), (250, 285), (190, 250)],
    'parts': [
      ([(185, -25), (280, -25), (300, 100), (285, 135), (248, 130)], (275, 125), 7, 1.7, 130),
      ([(480, 310), (600, 310), (640, 380), (880, 375), (880, 595), (560, 595), (530, 500), (495, 440)], (530, 370), 3.4, -.6, 0),
      ([(85, 280), (240, 285), (262, 440), (205, 560), (205, 725), (-25, 735), (-25, 450), (75, 420)], (170, 350), 3, .7, 0)]},
  'back': {'feet': (390, 960), 'neck': (425, 305), 'hip': 640, 'nod': 2.2, 'holes': [],
    'head': [(270, -20), (585, -20), (585, 60), (558, 250), (525, 288), (470, 302), (375, 302), (300, 285), (270, 230)],
    'parts': [
      ([(470, -25), (590, -25), (590, 60), (520, 140), (476, 132)], (492, 125), -7, 1.7, 130),
      ([(0, 310), (190, 325), (215, 288), (340, 293), (352, 430), (300, 450), (240, 510), (150, 515), (0, 430)], (290, 360), -3.4, -.6, 0),
      ([(510, 270), (650, 275), (755, 450), (755, 650), (580, 660), (580, 500), (600, 440), (550, 412)], (570, 330), -3, .7, 0)]}},
 'roxy': {'art': {'front': 'assets/cards/trex.webp', 'back': 'tools/render/toys2d/roxy-back.webp'},  # the same for both sides
  'front': {'feet': (475, 950), 'neck': (430, 410), 'hip': 760, 'nod': 2, 'holes': [],
    'apart': [  # pieces drawn on their own: outline, the parts (by number, -1 the head) that don't pull them, whether they lie behind, a row (and its two ends) to continue upwards
      # or the outline of what goes on unseen behind the next piece
      ([(70, 485), (150, 480), (215, 488), (262, 455), (275, 610), (130, 650), (70, 610)], (0,), 0, 0),
      ([(620, 520), (690, 540), (709, 600), (712, 690), (750, 722), (805, 795), (870, 830), (870, 1000), (570, 1000), (560, 800), (600, 640)], (1,), 0, 0),
      ([(256, 446), (300, 430), (345, 396), (385, 352), (420, 330), (440, 400), (430, 530), (264, 530)], (0,), 1, [(258, 460), (246, 385), (330, 320), (425, 300), (436, 400), (420, 470)])],
    'head': [(30, 30), (340, 10), (480, 60), (530, 240), (530, 350), (440, 400), (330, 445), (140, 465), (30, 330)],
    'parts': [
      ([(120, 335), (205, 330), (300, 285), (420, 250), (415, 330), (310, 440), (200, 480), (110, 460)], (405, 215), 19, 0, 0, 2, 17),
      ([(712, 470), (790, 330), (1020, 280), (1020, 780), (850, 790), (718, 735)], (690, 610), 19, .6, 230),
      ([(380, 475), (520, 450), (565, 520), (520, 605), (440, 645), (380, 605)], (510, 440), 5, -.6, 0),
      ([(80, 490), (262, 465), (275, 605), (130, 645), (80, 605)], (265, 520), 5, 2.4, 0)]},
  'back': {'feet': (485, 945), 'neck': (560, 400), 'hip': 760, 'nod': 2, 'holes': [],
    'apart': [
      ([(588, 420), (588, 325), (627, 325), (640, 364), (654, 381), (690, 425), (712, 402), (790, 400), (870, 450), (870, 590), (640, 590), (590, 480)], (0,), 0, 0),
      ([(130, 800), (203, 780), (250, 793), (300, 798), (345, 796), (365, 830), (365, 930), (130, 930)], (1,), 1, (803, 222, 326))],
    'head': [(420, -20), (700, -20), (820, 70), (820, 385), (645, 385), (590, 360), (420, 360), (380, 160)],
    'parts': [
      ([(615, 225), (715, 245), (800, 262), (800, 400), (645, 395)], (650, 225), -20, 0, 0, 2, 15),
      ([(-110, 300), (180, 320), (290, 470), (390, 505), (440, 540), (478, 690), (478, 770), (330, 800), (150, 800), (100, 900), (-110, 900)], (470, 650), -19, .6, 430),
      ([(690, 440), (740, 400), (830, 420), (865, 500), (845, 580), (690, 580)], (660, 480), -5, -.6, 0),
      ([(315, 300), (440, 300), (412, 380), (372, 455), (335, 500), (315, 420)], (380, 465), 4, 2.4, 0)]}},
 'skully': {'drawn': 'red', 'art': {'front': 'assets/cards/skull-{}.webp', 'back': 'tools/render/toys2d/skully-back.webp'},
  'front': {'feet': (495, 980), 'neck': (490, 392), 'hip': 700, 'nod': 2.8, 'holes': [(560, 430, 640, 620)],
    'head': [(230, -60), (1000, -60), (1000, 320), (700, 320), (640, 305), (582, 392), (440, 402), (300, 370), (230, 270)],
    'parts': [
      ([(628, 40), (1000, 40), (1000, 340), (700, 330), (622, 215)], (628, 165), 17, 1.7, 170),
      ([(-110, 40), (110, 40), (200, 350), (280, 385), (345, 385), (412, 380), (418, 450), (385, 560), (300, 730), (140, 730), (-110, 560)], (392, 420), 6.5, -.6, 0),
      ([(592, 380), (640, 330), (740, 318), (1000, 318), (1000, 800), (660, 800), (592, 620)], (610, 380), 4.5, .9, 0),
      ([(425, 366), (470, 350), (545, 338), (592, 320), (592, 396), (440, 402)], (590, 330), 9, 0, 0, 4, 6)],
    'apart': [([(586, 540), (592, 440), (640, 368), (720, 330), (800, 330), (930, 440), (930, 620), (860, 770), (740, 770), (640, 700)], (-1, 0), 0, 0)]},
  'back': {'feet': (470, 950), 'neck': (435, 330), 'hip': 700, 'nod': 2.8, 'holes': [],
    'head': [(-110, -60), (640, -60), (640, 230), (560, 315), (500, 345), (440, 330), (400, 290), (320, 250), (290, 290), (-110, 290)],
    'parts': [
      ([(322, 60), (300, 40), (-110, 40), (-110, 340), (250, 330), (326, 210)], (335, 152), -17, 1.7, 170),
      ([(500, 340), (560, 335), (640, 380), (680, 40), (1000, 40), (1000, 420), (800, 670), (640, 645), (560, 550), (552, 480), (500, 420)], (530, 385), -6.5, -.6, 0),
      ([(-110, 270), (290, 285), (370, 310), (382, 370), (322, 430), (318, 640), (200, 690), (-110, 690)], (350, 350), -4.5, .9, 0)],
    'apart': [([(80, 460), (110, 340), (160, 290), (240, 282), (300, 330), (330, 312), (375, 330), (375, 370), (318, 430), (318, 560), (270, 670), (150, 670)], (-1, 0), 0, 0)]}},
 'star': {'drawn': 'red', 'swap': True, 'art': {'front': 'assets/cards/unicorn-{}.webp', 'back': 'tools/render/toys2d/star-back.webp'},  # blue: red and blue change places
  'front': {'feet': (560, 965), 'neck': (510, 470), 'hip': 760, 'nod': 2.2, 'holes': [],
    'head': [(200, -60), (760, -60), (760, 440), (590, 440), (560, 450), (400, 440), (240, 440), (200, 300)],
    'parts': [
      ([(700, 500), (1050, 500), (1050, 1060), (660, 1060), (660, 800), (712, 660)], (715, 615), 17, .6, 280),
      ([(590, 100), (740, 100), (740, 240), (600, 240)], (590, 190), 13, .8, 100),
      ([(585, 262), (750, 262), (750, 366), (600, 366)], (580, 300), 13, 1.4, 110),
      ([(590, 372), (750, 372), (750, 452), (600, 452)], (585, 400), 13, 2, 110),
      ([(600, 458), (740, 458), (735, 500), (665, 540), (610, 546)], (595, 490), 13, 2.6, 100),
      ([(90, 480), (290, 490), (350, 530), (355, 600), (300, 650), (290, 760), (90, 760)], (345, 575), 7, 0, 0),
      ([(235, 610), (390, 575), (470, 600), (470, 680), (432, 700), (425, 770), (405, 845), (235, 845)], (470, 640), -6, .3, 0)],
    'apart': [([(560, 640), (620, 575), (690, 590), (712, 614), (737, 650), (740, 740), (727, 770), (734, 800), (744, 870), (757, 915), (757, 1000), (600, 1000), (560, 800)], (0,), 0, 0),
      ([(110, 490), (290, 505), (350, 540), (355, 600), (330, 632), (296, 680), (281, 705), (262, 745), (110, 745)], (6,), 0, 0),
      ([(333, 636), (400, 570), (470, 590), (520, 650), (470, 690), (432, 700), (425, 770), (408, 838), (250, 838), (256, 760), (286, 702)], (5,), 0, 0)]},
  'back': {'feet': (430, 925), 'neck': (474, 450), 'hip': 740, 'nod': 2.2, 'holes': [],
    'head': [(180, -60), (700, -60), (700, 400), (510, 400), (420, 420), (180, 420)],
    'parts': [
      ([(-110, 520), (290, 555), (350, 595), (362, 650), (345, 690), (322, 715), (345, 800), (364, 870), (366, 1060), (-110, 1060)], (345, 650), -17, .6, 290),
      ([(180, 125), (318, 125), (318, 262), (180, 262)], (325, 215), -12, .8, 100),
      ([(190, 266), (330, 266), (330, 380), (190, 380)], (335, 330), -12, 1.4, 100),
      ([(190, 388), (330, 388), (330, 476), (190, 476)], (335, 440), -12, 2, 100),
      ([(200, 476), (390, 484), (390, 542), (250, 542)], (390, 500), -9, 2.6, 130),
      ([(560, 460), (760, 460), (760, 660), (650, 645), (610, 555), (565, 520)], (565, 540), -7, 0, 0),
      ([(550, 530), (610, 540), (680, 640), (700, 760), (560, 760), (560, 690), (530, 640)], (530, 600), 6, .3, 0)],
    'apart': [([(374, 728), (347, 790), (338, 800), (338, 866), (302, 866), (296, 800), (287, 750), (290, 712), (330, 722)], (0,), 1, [(372, 730), (338, 800), (339, 860), (268, 860), (264, 800), (262, 720), (310, 690)]),
      ([(357, 750), (354, 800), (372, 850), (388, 890), (384, 960), (530, 960), (530, 880), (505, 850), (480, 780), (505, 740), (440, 690), (380, 700)], (0,), 0, 0)]}},
 'jumbo': {'drawn': 'blue', 'fit': True, 'art': {'front': 'assets/cards/knight-{}.webp', 'back': 'tools/render/toys2d/jumbo-back.webp'},
  'front': {'feet': (430, 965), 'neck': (455, 325), 'hip': 760, 'nod': 2.8, 'holes': [],
    'head': [(280, -60), (640, -60), (610, 330), (560, 362), (500, 362), (400, 322), (300, 255)],
    'parts': [
      ([(-110, 200), (110, 270), (250, 290), (330, 285), (420, 290), (520, 370), (520, 620), (420, 690), (100, 720), (-110, 720)], (250, 265), 5, 0, 0),
      ([(600, 400), (622, 335), (650, 180), (1050, 180), (1050, 720), (690, 645), (620, 590), (585, 540)], (600, 430), 7, .5, 0)],
    'apart': [([(385, 308), (403, 317), (457, 343), (510, 357), (563, 354), (574, 380), (573, 460), (550, 527), (536, 565), (556, 572), (556, 617), (650, 665), (640, 680), (561, 738), (509, 740), (509, 780), (352, 792), (345, 764), (205, 714), (205, 682), (268, 645),
        (273, 633), (317, 644), (350, 642), (370, 607), (381, 580), (396, 564), (437, 549), (449, 500), (443, 478), (457, 470), (467, 427), (461, 383), (430, 360)], (0, 1), 1, [(390, 315), (400, 290), (420, 285), (590, 305), (590, 385), (480, 400), (480, 640), (340, 700), (270, 690), (270, 600), (330, 570), (360, 500), (360, 330)])]},
  'back': {'feet': (455, 935), 'neck': (429, 288), 'hip': 740, 'nod': 2.8, 'holes': [],
    'head': [(240, -60), (620, -60), (580, 250), (500, 285), (400, 312), (300, 312), (280, 250)],
    'parts': [
      ([(413, 480), (300, 425), (262, 400), (275, 330), (240, 180), (-110, 180), (-110, 680), (240, 660), (350, 600), (385, 530)], (330, 440), -7, .5, 0),
      ([(600, 310), (690, 170), (1000, 170), (1000, 600), (640, 600), (590, 490)], (620, 310), -5, 0, 0)],
    'apart': [
      ([(252, 375), (268, 340), (299, 303), (345, 287), (390, 298), (432, 323), (450, 365), (447, 405), (427, 445), (425, 475), (408, 497), (390, 487), (370, 462), (320, 432), (285, 417), (250, 425), (235, 405), (243, 381)], (0,), 0, 0),
      ([(560, 262), (582, 264), (616, 290), (646, 335), (653, 380), (641, 435), (611, 486), (578, 508), (540, 500), (540, 300)], (1,), 0, 0),
      ([(560, 262), (582, 264), (616, 290), (646, 335), (653, 380), (641, 435), (611, 486), (611, 540), (840, 540), (840, 180), (560, 180)], (), 1, [(600, 300), (700, 300), (700, 440), (600, 470)]),
      ([(250, 425), (285, 417), (320, 432), (370, 462), (390, 487), (378, 512), (342, 556), (325, 610), (10, 620), (10, 240), (240, 240), (266, 342), (252, 375), (243, 381), (235, 405)], (), 1, [(262, 380), (330, 380), (410, 440), (410, 490), (375, 520), (300, 480)])],
    'cloth': [  # only here does the paint change colour; the blue shine on the metal just pales
      [(375, 300), (545, 240), (590, 258), (650, 340), (650, 440), (590, 505), (585, 595), (650, 618), (540, 720), (430, 750), (270, 640), (365, 580), (362, 540), (400, 505), (430, 440), (440, 340)],
      [(262, 420), (320, 432), (392, 492), (365, 535), (340, 555), (318, 600), (215, 598), (228, 580), (270, 545), (300, 518), (292, 475)],
      [(648, 385), (690, 318), (745, 345), (768, 420), (740, 474), (680, 482), (632, 452)]]}},
 'kwak': {'drawn': 'blue', 'fit': True, 'art': {'front': 'assets/cards/duck-{}.webp', 'back': 'tools/render/toys2d/kwak-back.webp'},
  'front': {'feet': (455, 985), 'neck': (590, 640), 'hip': 860, 'nod': 2.8, 'pool': 55, 'tall': 174, 'holes': [],
    'head': [(280, -60), (1060, -60), (1060, 610), (740, 610), (720, 640), (470, 640), (455, 590), (420, 560), (280, 540)],
    'parts': [  # the wing (only the piece below follows it), the tail, the far wing, the bill, the crown
      ([(-41, 545), (612, 545), (612, 1024), (-41, 1024)], (481, 763), 6.5, 0, 0),
      ([(-107, 545), (68, 588), (100, 654), (95, 708), (111, 784), (160, 861), (100, 948), (-107, 1002)], (200, 830), 7, .9, 190),
      ([(144, 512), (383, 512), (429, 599), (422, 664), (318, 643), (176, 654)], (427, 643), 5, .3, 0),
      ([(541, 479), (612, 425), (699, 376), (754, 381), (819, 403), (1048, 370), (1048, 632), (667, 566)], (580, 468), -5, .4, 0, 2),
      ([(318, -65), (797, -65), (797, 234), (612, 209), (492, 229), (383, 300), (318, 261)], (558, 218), 2.6, 1.7, 0)],
    'still': (0,), 'apart': [([(438, 662), (503, 708), (540, 795), (516, 885), (449, 944), (351, 961), (264, 944), (209, 915), (160, 854), (111, 789), (89, 724), (94, 688), (117, 662), (176, 610), (264, 600), (373, 624)], (1, 2), 2,
        [(438, 662), (503, 708), (540, 795), (516, 885), (449, 944), (351, 961), (264, 944), (209, 915), (160, 854), (111, 789), (89, 724), (94, 688), (117, 662), (176, 610), (264, 600), (373, 624)])]},
  'back': {'feet': (520, 950), 'neck': (452, 545), 'hip': 830, 'nod': 2.8, 'pool': 53, 'tall': 174, 'holes': [],
    'head': [(-109, -65), (784, -65), (784, 479), (588, 534), (338, 534), (-109, 479)],
    'parts': [
      ([(218, 523), (871, 523), (871, 959), (218, 959)], (370, 741), -6.5, 0, 0),
      ([(812, 588), (1013, 566), (1013, 1002), (828, 915), (779, 828), (779, 697)], (708, 795), -7, .9, 190),
      ([(643, 479), (850, 479), (822, 610), (752, 632), (654, 610)], (610, 545), -5, .3, 0),
      ([(65, 261), (256, 327), (285, 376), (285, 447), (65, 512)], (289, 381), 8, .4, 0, 2),
      ([(251, -65), (697, -65), (675, 240), (599, 275), (512, 281), (392, 261), (296, 225)], (457, 256), -2.6, 1.7, 0)],
    'still': (0,), 'apart': [([(436, 610), (512, 589), (588, 583), (675, 599), (741, 641), (759, 667), (778, 708), (765, 776), (716, 837), (656, 871), (612, 880), (588, 895), (512, 902), (425, 885), (346, 830), (309, 752), (312, 675), (349, 630)], (1, 2), 2,
        [(436, 610), (512, 589), (588, 583), (675, 599), (741, 641), (759, 667), (778, 708), (765, 776), (716, 837), (656, 871), (612, 880), (588, 895), (512, 902), (425, 885), (346, 830), (309, 752), (312, 675), (349, 630)])]}}}

def clean(i, holes):
    if i.shape[2] == 3:                                   # on white paper: the paper is what is pale and joined to the edge
        w = (i.min(2) > 228).astype(np.uint8); n, l = cv2.connectedComponents(w, connectivity=4); f = 1000 / i.shape[0]
        out = np.isin(l, np.unique(np.r_[l[0], l[-1], l[:, 0], l[:, -1]])) & (w > 0)
        for x, y, x2, y2 in holes: b = np.s_[int(y / f):int(y2 / f), int(x / f):int(x2 / f)]; out[b] |= w[b] > 0
        i = np.dstack([i, np.where(out, 0, 255).astype(np.uint8)]); holes = []
    i = cv2.copyMakeBorder(cv2.resize(i, (round(i.shape[1] * 1000 / i.shape[0]), 1000), interpolation=cv2.INTER_AREA if i.shape[0] > 1000 else cv2.INTER_CUBIC), 60, 60, 120, 120, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))
    a = i[..., 3].copy()
    for x, y, x2, y2 in holes: b = np.zeros(a.shape, bool); b[y + 60:y2 + 60, x + 120:x2 + 120] = True; a[cv2.dilate((b & (i[..., :3].max(2) < 34)).astype(np.uint8), np.ones((3, 3))) > 0] = 0
    n, l, s, _ = cv2.connectedComponentsWithStats((a > 150).astype(np.uint8)); m = (l == 1 + s[1:, 4].argmax()).astype(np.uint8)
    core = cv2.erode(m, np.ones((5, 5), np.uint8)); _, lab = cv2.distanceTransformWithLabels(1 - core, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.where(core > 0); at = np.zeros((lab.max() + 1, 2), int); at[lab[ys, xs]] = np.stack([ys, xs], 1); k = at[lab]
    c = i[k[..., 0], k[..., 1], :3]                       # the edge takes the colour just inside it: no specks, no halo
    return c.astype(np.float32), cv2.GaussianBlur(cv2.erode(m, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.2)

def blue(c, rim=False):
    q = cv2.cvtColor(c.astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32); h, s, v = q[..., 0], q[..., 1], q[..., 2]
    red = np.where(h > 90, 180 - h, h); w = np.clip((6.5 - red) / 2.5, 0, 1) * np.clip((s - 70) / 60, 0, 1) * ((h < 8) | (h > 160)) * np.clip((s - 150) / 30 + (h > 90), 0, 1)
    if rim: w = np.maximum(w, np.clip((s - 85) / 40, 0, 1) * ((h > 136) | (h < 9)))  # its pink edges too
    w = cv2.GaussianBlur(w.astype(np.float32), (0, 0), 1)[..., None]
    n = q.copy(); n[..., 0] = 108; n[..., 1] = np.clip(s * 1.02, 0, 255); n[..., 2] = np.clip(v * 1.02, 0, 255)
    if rim:                                               # and its shine and shade, which in red are mostly in the colour
        g = np.clip((cv2.cvtColor(c.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32) - 48) / 85, 0, 1)
        n[..., 0] = 111 - 7 * g; n[..., 1] = 250 - 70 * g ** 2; n[..., 2] = np.clip(255 * (.58 + .46 * g), 0, 255)
    return c * (1 - w) + cv2.cvtColor(n.astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32) * w

def red(c, paint=(.98, 1.06)):
    q = cv2.cvtColor(c.astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32); h, s, v = q[..., 0], q[..., 1], q[..., 2]
    w = np.clip((s - 110) / 50, 0, 1) * np.clip((h - 98) / 5, 0, 1) * np.clip((124 - h) / 5, 0, 1)
    near = cv2.GaussianBlur(cv2.dilate((w > .5).astype(np.float32), np.ones((9, 9))), (0, 0), 2)  # the paint's own pale shine and rim
    w = np.maximum(w, near * np.clip((s - 14) / 14, 0, 1) * np.clip((h - 88) / 6, 0, 1) * np.clip((150 - h) / 10, 0, 1))
    w = cv2.GaussianBlur(w.astype(np.float32), (0, 0), 1)[..., None]
    n = q.copy(); n[..., 0] = 0; n[..., 1] = np.clip(s * paint[0], 0, 255); n[..., 2] = np.clip(v * paint[1], 0, 255)
    return c * (1 - w) + cv2.cvtColor(n.astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32) * w

def fire(col, al, m, end, aim, v, team):                  # the flash at the barrel m, the flare that flies up to 'end' and burns there, the smoke; v: time since the shot
    if v < 0: return col, al
    y, x = np.mgrid[0:CELL, 0:CELL].astype(np.float32); hue = np.float32((70, 60, 255) if team == 'red' else (255, 140, 40)); pre = col * al[..., None]
    edge = np.clip(np.minimum(np.minimum(x, CELL - 1 - x), y) / 10, 0, 1)
    def lay(w, c):
        nonlocal pre, al
        w = np.clip(w * edge, 0, 1); pre = pre * (1 - w[..., None]) + np.float32(c) * w[..., None]; al = al + w * (1 - al)
    glow = lambda px, py, r: np.exp(-((x - px) ** 2 + (y - py) ** 2) / (r * r))
    for n in range(4):                                    # smoke
        q = (v - .012 * n) / .3
        if 0 < q < 1: lay(glow(m[0] + aim[0] * (6 + 22 * q + 5 * n) + 3 * np.sin(5 * q + n * 2), m[1] + aim[1] * (6 + 26 * q + 5 * n), 4 + 9 * q) * .42 * (1 - q) ** 1.3, (225, 222, 220))
    q = v / .24
    if q < 1:                                             # flare and its trail
        at = lambda q: (lambda e: (m[0] + (end[0] - m[0]) * e, m[1] + (end[1] - m[1]) * e + 7 * max(0, q - .4)))(1 - (1 - min(1, q * 2.2)) ** 2.4)
        fade = min(1, (1 - q) * 3); beat = 1 + .16 * np.sin(v * 190)
        for n in range(1, 6): px, py = at(max(0, q - .035 * n)); lay(glow(px, py, 4.6 - .5 * n) * .5 * fade * (1 - n / 7), hue)
        px, py = at(q); lay(glow(px, py, 12 * beat) * .6 * fade, hue); lay(glow(px, py, 6 * beat) * fade, hue * .5 + 127); lay(np.clip(glow(px, py, 4) * 1.7, 0, 1) * fade, (255, 255, 255))
    if v < .045:                                          # flash
        q = 1 - v / .045; px, py = m[0] + aim[0] * 5, m[1] + aim[1] * 5; w = np.arctan2(y - py, x - px); d = np.hypot(x - px, y - py)
        lay(glow(px, py, 21) * .55 * q, (90, 190, 255)); lay(np.clip(1.5 - d / (9 + 9 * np.abs(np.cos(w * 3 + .5)) ** 3), 0, 1) * q, (150, 235, 255)); lay(glow(px, py, 7) * q, (255, 255, 255))
    return pre / np.maximum(al, 1e-3)[..., None], al

def frames(c, a, T):
    H, W = a.shape; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); X, Y = xx - 120, yy - 60; F = T['feet']; out = []
    field = lambda poly, s: cv2.GaussianBlur(cv2.fillPoly(np.zeros((H, W), np.float32), [np.array(poly, np.int32) + [120, 60]], 1), (0, 0), s)
    head = field(T['head'], 16); parts = [(field(p, r[5] if len(r) > 5 else 11), *r[:4], r[4] if len(r) > 4 else 0) for p, *r in T['parts']]
    slides = [(field(p, soft), by, keys) for p, by, keys, soft in T.get('slides', [])]
    turn = lambda p, deg: (-(Y - p[1]) * np.radians(deg), (X - p[0]) * np.radians(deg))
    def swing(p, deg):                                    # a true turn, for the bigger moves
        k, q = np.cos(np.radians(deg)), np.sin(np.radians(deg)); x, y = X - p[0], Y - p[1]; return x - (k * x + q * y), y - (k * y - q * x)
    lit = np.zeros((H, W, 1), np.float32)
    if T.get('glow'):                                     # its lamps swell and fade
        q = cv2.cvtColor(c.astype(np.uint8), cv2.COLOR_BGR2HSV); q = ((q[..., 0] > 82) & (q[..., 0] < 98) & (q[..., 1] > 70) & (q[..., 2] > 190)).astype(np.float32)
        lit = np.maximum(cv2.GaussianBlur(q, (0, 0), 2), cv2.GaussianBlur(q, (0, 0), 16) * .7)[..., None] * T['glow']
    base = c
    under = None; whole, pieces, seam = np.ones((H, W), np.float32), [], np.zeros((H, W), np.uint8)
    disc = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
    def trim(q, near):                                    # drop the slivers a cut leaves beside it
        b = (q > .3).astype(np.uint8); good = cv2.dilate(cv2.morphologyEx(b, cv2.MORPH_OPEN, disc(13)), disc(7))
        return np.where((near > 0) & (good == 0), 0, q).astype(np.float32)
    hair = np.zeros((H, W), np.uint8)                     # what has the tail's colour never belongs to a piece beside it
    if T.get('hair'):
        q = cv2.cvtColor(c.astype(np.uint8), cv2.COLOR_BGR2HSV); h = q[..., 0]; h = (h < 10) | (h > 150) if T['hair'] == 'red' else (h > 95) & (h < 128)
        hair = cv2.dilate((h & (q[..., 1] > 120) & (q[..., 2] > (60 if T['hair'] == 'red' else 135))).astype(np.uint8), np.ones((3, 3), np.uint8))
    for poly, free, behind, row in T.get('apart', []):
        m = cv2.fillPoly(np.zeros((H, W), np.uint8), [np.array(poly, np.int32) + [120, 60]], 1)
        m = m * (1 - hair); ring = cv2.dilate(m, disc(31)) - cv2.erode(m, disc(31)); seam |= ring
        if behind == 2:                                   # a wing over the body, which goes on beneath it (within the last outline) in the colours around it
            e = cv2.fillPoly(np.zeros((H, W), np.uint8), [np.array(row, np.int32) + [120, 60]], 1); whole[(m > 0) & (e == 0)] = 0
            k = (1 - cv2.dilate(m, disc(13))) * (a > .9).astype(np.uint8); _, lab = cv2.distanceTransformWithLabels(1 - k, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
            ys, xs = np.where(k > 0); at = np.zeros((lab.max() + 1, 2), int); at[lab[ys, xs]] = np.stack([ys, xs], 1); q = at[lab]
            g = cv2.GaussianBlur(cv2.dilate(m, disc(9)).astype(np.float32), (0, 0), 2)[..., None]; under = c * (1 - g) + cv2.GaussianBlur(c[q[..., 0], q[..., 1]], (0, 0), 4) * g
            pieces.append((trim(a * cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.2), ring), None, free, 0)); continue
        whole[m > 0] = 0; pa = trim(a * cv2.dilate(m, np.ones((9, 9), np.uint8)) * (1 - hair), ring); src = None
        if isinstance(row, list):
            e = cv2.fillPoly(np.zeros((H, W), np.uint8), [np.array(row, np.int32) + [120, 60]], 1); e = cv2.GaussianBlur(e.astype(np.float32), (0, 0), 1.2)
            k = cv2.erode(m * (a > .9).astype(np.uint8), np.ones((9, 9), np.uint8)); _, lab = cv2.distanceTransformWithLabels(1 - k, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
            ys, xs = np.where(k > 0); at = np.zeros((lab.max() + 1, 2), int); at[lab[ys, xs]] = np.stack([ys, xs], 1); q = at[lab]
            far = cv2.GaussianBlur(c[q[..., 0], q[..., 1]], (0, 0), 7); g = cv2.GaussianBlur(k.astype(np.float32), (0, 0), 2.5)[..., None]
            src = far * (1 - g) + c * g; pa = np.maximum(pa, e)
        elif row:                                         # a leg goes on up behind the tail
            y, x1, x2 = row[0] + 60, row[1] + 120, row[2] + 120; pa[y - 90:y] = pa[y] * np.clip(np.minimum(np.arange(W) - x1, x2 - np.arange(W)) / 6, 0, 1); src = c.copy(); src[y - 90:y] = c[y]
        pieces.append((pa, src, free, behind))
    whole = cv2.erode(whole, np.ones((3, 3))) if pieces else whole
    body = trim(a * whole, seam) if pieces and under is None else a * whole
    bend_by = lambda q, dx, dy: cv2.remap(q, (xx - dx).astype(np.float32), (yy - dy).astype(np.float32), cv2.INTER_LINEAR)
    over = lambda q, p: q + p * (1 - q[..., 3:])
    for i in range(T.get('n', N)):
        u = i / T.get('n', N); t = 2 * np.pi * u * T.get('breaths', 1); c = base + (np.array([255, 250, 190], np.float32) - base) * lit * (.5 + .5 * np.sin(t - 1)); up = np.clip((F[1] - Y) / F[1], 0, 1)
        rise = np.clip((T['hip'] - Y) / 300, 0, 1); dx = 9 * T.get('sway', 1) * np.sin(t) * up ** 1.4; dy = -11 * T.get('sway', 1) * np.sin(t - .3) * rise
        if 'lean' in T: k = told(RECOIL, u); dx = dx + T['lean'][0] * k * up ** 1.2; dy = dy + T['lean'][1] * k * rise
        for w, (sx, sy), keys in slides: k = told(keys, u); dx = dx + w * sx * k; dy = dy + w * sy * k
        x, y = turn(T['neck'], T.get('nod', 1.9) * np.sin(t - .8)); nod = (head * x, head * y); pull = []
        for w, p, deg, late, bend, snap in parts:
            d = np.hypot(X - p[0], Y - p[1]); s = np.clip(d / bend, 0, 1.3) if bend else 1
            x, y = swing(p, deg * told(late, u)) if isinstance(late, list) else turn(p, deg * ((.5 - .5 * np.cos(snap * t - late)) ** 1.5 if snap else np.sin(t - late - (1.3 * s if bend else 0)) * (s if bend else 1))); pull.append((w * x, w * y))
        total = lambda free=(): [d + (0 if -1 in free else nod[k]) + sum(q[k] for n, q in enumerate(pull) if n not in free) for k, d in enumerate((dx, dy))]
        p = bend_by(np.dstack([c if under is None else under, np.ones_like(a)]) * body[..., None], *total(T.get('still', ())))
        for pa, src, free, behind in pieces:
            q = bend_by(np.dstack([c if src is None else src, np.ones_like(a)]) * pa[..., None], *total(free)); p = over(p, q) if behind else over(q, p)
        k = T.get('tall', TALL) / 1000; gx, gy = CELL / 2, 218          # where the feet stand in the cell
        toy = cv2.warpAffine(cv2.GaussianBlur(p, (0, 0), 1.6), np.float32([[k, 0, gx - (F[0] + 120) * k], [0, k, gy - (F[1] + 60) * k]]), (CELL, CELL), flags=cv2.INTER_LINEAR)
        # its shadow lies on the ground, away to the left like the others'
        sx, sy = -.17, -.24; fy = F[1] + 60
        M = np.float32([[k * .95, -sx * k, gx - (F[0] + 120) * k * .95 + sx * k * fy], [0, -sy * k, gy - 5 + sy * k * fy]])
        sh = cv2.GaussianBlur(cv2.warpAffine(cv2.GaussianBlur(p[..., 3], (0, 0), 4), M, (CELL, CELL)), (0, 0), 1.3)
        gyy, gxx = np.mgrid[0:CELL, 0:CELL].astype(np.float32); pool = np.exp(-(((gxx - gx + 4) / T.get('pool', 46)) ** 2 + ((gyy - gy + 3) / 11) ** 2) ** 1.5)
        sh = np.maximum(sh * .42 * np.clip(gxx / 22, 0, 1), pool * .4); ta = toy[..., 3]; al = ta + sh * (1 - ta)
        col = (toy[..., :3] + np.array(SHADE, np.float32) * (sh * (1 - ta))[..., None]) / np.maximum(al, 1e-3)[..., None]
        if 'fires' in T and not NOFX:
            (mx, my), end, aim = T['fires']; q = total(pieces[0][2]); mx, my = mx + q[0][my + 60, mx + 120], my + q[1][my + 60, mx + 120]
            col, al = fire(col, al, (gx + (mx - F[0]) * k, gy + (my - F[1]) * k), end, aim, u - FIRE, T['team'])
        out.append(np.dstack([col, al * 255]).clip(0, 255).astype(np.uint8))
    return out

if __name__ == '__main__':
    for name in [q for q in sys.argv[1:] if q[0] != '-'] or TOYS:
        T = TOYS[name]
        for color in [q for q in ('red', 'blue') if f'--{q}' in sys.argv] or ('red', 'blue'):
            for side in ('front', 'back'):
                art = T['art'][side]; i = cv2.imread(art.format(color).replace('unicorn-red', 'unicorn'), -1)
                if T.get('swap') and side == 'front' and color == 'blue':  # laid exactly over the red one, which the outlines were drawn on
                    j = cv2.imread(art.format('red').replace('unicorn-red', 'unicorn'), -1); box = lambda q: cv2.boundingRect((q[..., 3] > 128).astype(np.uint8))
                    x, y, w, h = box(j); u, v, g, k = box(i); i = cv2.warpAffine(i, np.float32([[w / g, 0, x - u * w / g], [0, h / k, y - v * h / k]]), (j.shape[1], j.shape[0]))
                elif T.get('fit') and side == 'front' and color == 'blue':  # drawn a little differently: laid over the red one as closely as it goes
                    j = cv2.imread(art.format('red'), -1); i = cv2.resize(i, (j.shape[1], j.shape[0])); on = lambda q: cv2.GaussianBlur(q[..., 1].astype(np.float32) * (q[..., 3] / 255.), (0, 0), 1.5).astype(np.float32)
                    M = cv2.findTransformECC(on(j), on(i), np.eye(2, 3, dtype=np.float32), cv2.MOTION_AFFINE, (3, 200, 1e-6), None, 5)[1]; print('laid over', M.round(3).tolist())
                    i = cv2.warpAffine(i, M, (j.shape[1], j.shape[0]), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
                elif '{}' in art and color == 'blue': i = cv2.resize(i, (cv2.imread(art.format('red'), -1).shape[1] * i.shape[0] // 420, i.shape[0]))
                c, a = clean(i, T[side]['holes']); was = c
                if '{}' not in art and color != T.get('drawn', color): c = blue(c, T.get('swap')) + (red(c) - c if T.get('swap') else 0) if color == 'blue' else red(c, *([T['paint']] if 'paint' in T else []))
                if 'cloth' in T[side] and color != T['drawn']:
                    k = np.zeros(a.shape, np.float32); [cv2.fillPoly(k, [np.array(q, np.int32) + [120, 60]], 1) for q in T[side]['cloth']]; k = cv2.GaussianBlur(k, (0, 0), 1.5)[..., None]
                    q = cv2.cvtColor(was.astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32); m = (q[..., 0] > 88) & (q[..., 0] < 150); q[..., 1] = np.where(m, np.minimum(q[..., 1] * .5, 70), q[..., 1])
                    c = c * k + cv2.cvtColor(q.astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32) * (1 - k)
                f = frames(c, a, dict(T[side], hair=color if T.get('swap') else None, team=color)); b = '-back' if side == 'back' else ''
                Image.fromarray(cv2.cvtColor(np.hstack(f), cv2.COLOR_BGRA2RGBA)).save(f'assets/troops/{name}-{color}{b}-anim.webp', quality=74, alpha_quality=75, method=6)
                if side == 'front': cv2.imwrite(f'assets/troops/{name}-{color}.webp', f[0], [cv2.IMWRITE_WEBP_QUALITY, 88])
