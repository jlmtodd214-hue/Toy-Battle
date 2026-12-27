// What moves on the home screen's little models of the maps (made by tools/render/diorama/out.py):
// [how, left %, top %, width %, its picture's width, height]; the pictures are assets/home/<map>-1.webp, -2 …
export const MODELS = {
  fort2d: [['drift', 20.18, 10.04, 18.83, 241, 110], ['drift2', 66.39, 8.16, 18.83, 241, 110]],
  winter2d: [['glide', 32.66, 1.01, 37.66, 482, 264], ['ember2', 6.25, 23.45, 87.34, 1118, 556]],
  stadium2d: [['glide', 31.25, 25.21, 13.98, 179, 188], ['glide2', 54.69, 20.0, 13.44, 172, 183]],
  clouds2d: [['ember', 45.39, 19.75, 9.38, 120, 284], ['ember2', 16.48, 55.21, 67.34, 862, 97], ['bob', 5.47, 16.81, 16.8, 215, 183], ['bob2', 74.61, 12.61, 18.36, 235, 225], ['bob3', 23.44, 5.88, 14.84, 190, 150]],
  rocket2d: [['bob', 38.98, 10.76, 22.03, 282, 274], ['lift', 17.66, 38.31, 13.91, 178, 255], ['lift2', 69.71, 38.52, 13.44, 172, 254]],
  lava2d: [['ember', 10.0, 27.56, 77.73, 995, 729]],
  attic2d: [['ember', 45.78, 45.97, 10.0, 128, 120], ['ember2', 20.94, 31.26, 59.3, 759, 445]],
  bay2d: [['rock', 13.87, 33.01, 23.59, 302, 337], ['rock2', 64.4, 32.22, 22.66, 290, 326]],
  trenches2d: [['glide', 21.2, 8.6, 24.45, 313, 210], ['glide2', 56.6, 7, 22.03, 282, 193]],
  hills2d: [['ember2', 15.94, 45.29, 67.89, 869, 121]],
  pool2d: [['rock', 20.52, 51.96, 16.25, 208, 179], ['rock2', 63.26, 51.96, 16.33, 209, 179], ['rock', 43.89, 53.73, 12.19, 156, 128]],
  random: [['still', 38.12, 57.23, 24.06, 308, 188], ['bob', 41.09, 37.06, 18.59, 238, 326]],
};
// Maps whose model is the player's own picture, under a name of its own: phones keep the old pictures
export const ART = { winter2d: 'noel', fort2d: 'castle', lava2d: 'jungle', trenches2d: 'sands', pool2d: 'lido', bay2d: 'lagoon', attic2d: 'crypts', rocket2d: 'station', clouds2d: 'sky', stadium2d: 'pitch', hills2d: 'shire', random: 'lucky' };
