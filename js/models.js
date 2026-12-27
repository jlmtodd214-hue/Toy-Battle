// What moves on the home screen's little models of the maps (made by tools/render/diorama/out.py):
// [how, left %, top %, width %, its picture's width, height]; the pictures are assets/home/<map>-1.webp, -2 …
export const MODELS = {
  fort2d: [['drift', 20.18, 10.04, 18.83, 241, 110], ['drift2', 66.39, 8.16, 18.83, 241, 110]],
  winter2d: [['glide', 30.7, 3.61, 35.7, 457, 307]],
  stadium2d: [['glide', 35.78, 11.76, 13.98, 179, 188], ['glide2', 52.03, 7.98, 13.44, 172, 183]],
  clouds2d: [['bob', 13.91, 14.37, 17.42, 223, 221], ['bob2', 70.16, 12.86, 16.17, 207, 205], ['bob3', 53.67, 10.25, 12.19, 156, 154]],
  rocket2d: [['bob', 38.98, 10.76, 22.03, 282, 274], ['lift', 17.66, 38.31, 13.91, 178, 255], ['lift2', 69.71, 38.52, 13.44, 172, 254]],
  lava2d: [['ember', 10.0, 27.56, 77.73, 995, 729]],
  attic2d: [['ember', 45.78, 45.97, 10.0, 128, 120], ['ember2', 20.94, 31.26, 59.3, 759, 445]],
  bay2d: [['rock', 13.87, 33.01, 23.59, 302, 337], ['rock2', 64.4, 32.22, 22.66, 290, 326]],
  trenches2d: [['glide', 21.2, 8.6, 24.45, 313, 210], ['glide2', 56.6, 7, 22.03, 282, 193]],
  hills2d: [['drift', 36.48, 16.22, 15.78, 202, 85], ['drift2', 55.16, 11.34, 12.42, 159, 72]],
  pool2d: [['rock', 20.52, 51.96, 16.25, 208, 179], ['rock2', 63.26, 51.96, 16.33, 209, 179], ['rock', 43.89, 53.73, 12.19, 156, 128]],
  random: [['bob', 42.5, 31.51, 15.0, 192, 298], ['rock', 14.77, 48.24, 19.69, 252, 278]],
};
// Maps whose model is the player's own picture, under a name of its own: phones keep the old pictures
export const ART = { fort2d: 'castle', lava2d: 'jungle', trenches2d: 'sands', pool2d: 'lido', bay2d: 'lagoon', attic2d: 'crypts', rocket2d: 'station' };
