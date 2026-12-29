// Menu icons: solid shapes drawn in the text colour, so they match the gold and green buttons.
const P = {
  back: '<path d="M15 5L8 12L15 19" class="l"/>',
  chat: '<path d="M12 3C6.5 3 2 6.6 2 11c0 2.500 1.400 4.700 3.700 6.200L4.800 21l4.700-2.300c.8.200 1.600.3 2.500.3 5.500 0 10-3.600 10-8S17.500 3 12 3z"/><g class="k"><circle cx="7.500" cy="11" r="1.400"/><circle cx="12" cy="11" r="1.400"/><circle cx="16.500" cy="11" r="1.400"/></g>',
  bot: '<path d="M11 2h2v3h4a3 3 0 0 1 3 3v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8a3 3 0 0 1 3-3h4z"/><path d="M1 10h2v5H1zM21 10h2v5h-2z"/><g class="k"><circle cx="9" cy="11" r="1.800"/><circle cx="15" cy="11" r="1.800"/><rect x="8.500" y="15" width="7" height="1.800" rx=".9"/></g>',
  pass: '<rect x="1.500" y="3" width="9" height="16" rx="2"/><rect x="13.500" y="5" width="9" height="16" rx="2"/><g class="k"><rect x="3.300" y="5.500" width="5.400" height="9.500"/><rect x="15.300" y="7.500" width="5.400" height="9.500"/></g>',
  globe: '<path d="M4 3l7.500 7.500-2 2L2 5V3zM20 3l-7.500 7.500 0 0-6 6 2 2L22 5V3zM5 14.500L9.500 19l-1.500 1.500-2-2L3.500 21 3 20.500 5.500 18l-2-2zM19 14.500L14.500 19l1.500 1.500 2-2 2.500 2.500.5-.5-2.500-2.500 2-2zM13 13.500l2-2 3 3-2 2z"/>',
  play: '<path d="M7 4.500v15a1 1 0 0 0 1.500.9l12-7.500a1 1 0 0 0 0-1.800l-12-7.500A1 1 0 0 0 7 4.500z"/>',
  book: '<path d="M11 5.500C9 4 6 3.500 2 3.500v15c4 0 7 .5 9 2zM13 5.500c2-1.500 5-2 9-2v15c-4 0-7 .5-9 2z"/>',
  gear: '<path fill-rule="evenodd" d="M10 2h4l.6 2.700 1.700.7 2.300-1.500 2.800 2.800-1.500 2.300.7 1.700L23 11.300v1.400l-2.400.6-.7 1.700 1.500 2.300-2.800 2.800-2.300-1.500-1.700.7L14 22h-4l-.6-2.700-1.700-.7-2.300 1.500-2.800-2.800L4.100 15l-.7-1.700L1 12.700v-1.400l2.400-.6L4.100 9 2.600 6.700l2.800-2.800 2.300 1.500 1.700-.7zM12 8.200a3.800 3.800 0 1 0 0 7.600 3.800 3.800 0 0 0 0-7.600z"/>',
  sound: '<path d="M3 9h4l6-5v16l-6-5H3z"/><path d="M16 8.500c1.500 2 1.500 5 0 7M19 5.500c3 3.700 3 9.300 0 13" class="l"/>',
  mute: '<path d="M3 9h4l6-5v16l-6-5H3z"/><path d="M16.500 9.500l5 5M21.500 9.500l-5 5" class="l"/>',
  flag: '<path d="M4 2h2.500v1.500c4-2 7 2 13.500 0v10c-6.500 2-9.500-2-13.500 0V22H4z"/>',
  home: '<path d="M12 2.500L1.500 11.500 3 13l1.500-1.200V21H10v-6h4v6h5.500v-9.200L21 13l1.500-1.500z"/>',
  bolt: '<path d="M14 1.500L4 13.500h6.500L9 22.500 20 10h-7z"/>',
  mail: '<path d="M2 5.500h20l-10 7.500z"/><path d="M2 8v11h20V8l-10 7.500z"/>',
  key: '<path fill-rule="evenodd" d="M8 6a6 6 0 1 0 5.700 8H16v3h3v-3h3v-4h-8.300A6 6 0 0 0 8 6zm0 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"/>',
  person: '<circle cx="12" cy="7.500" r="5"/><path d="M2.500 21.500c0-5 4-7.500 9.500-7.500s9.500 2.500 9.500 7.500z"/>',
  bear: '<circle cx="5.500" cy="6" r="3.700"/><circle cx="18.500" cy="6" r="3.700"/><circle cx="12" cy="12.500" r="9"/><g class="k"><circle cx="8.500" cy="11" r="1.400"/><circle cx="15.500" cy="11" r="1.400"/><ellipse cx="12" cy="15" rx="2" ry="1.500"/></g>',
  spark: '<path d="M10 3l2.200 6.300L18.500 11.500l-6.300 2.200L10 20l-2.200-6.300L1.500 11.500l6.300-2.200zM19 2l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM19 15l.8 2.200L22 18l-2.200.8L19 21l-.8-2.200L16 18l2.200-.8z"/>',
  link: '<path d="M10 14a4.500 4.500 0 0 0 6.500 0l3.500-3.500a4.600 4.600 0 0 0-6.500-6.500L12 5.500M14 10a4.500 4.500 0 0 0-6.500 0L4 13.500a4.600 4.600 0 0 0 6.500 6.500L12 18.500" class="l"/>',
  pencil: '<path d="M3 17v4h4L18 10l-4-4zM15.500 4.500l4 4 1.500-1.500a1.500 1.500 0 0 0 0-2L19 3a1.500 1.500 0 0 0-2 0z"/>',
};
export const icon = (name) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${P[name]}</svg>`;

// The kinds of game on the home screen: the player's own pictures (tools/render/modes.py), and a drawing for playing online.
const G = (id, a, b) => `<linearGradient id="hm${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const MODE = {
  online: `<defs>${G('o1', '#7be3ff', '#1a78e6')}${G('o2', '#a4f27a', '#22a83c')}</defs>
    <circle cx="24" cy="24" r="19" fill="url(#hmo1)" stroke="#0b2c6b" stroke-width="2.200"/><path d="M12 13c4-3.500 9-4 12-3 1 3-3 4-3 7s-5 3-6 6-6 1-8-1c.5-3.500 2.500-7 5-9zM28 21c4-2 9-1 12 2 0 7-4 12-8 14-3-2-2-6-4-8s-3-6 0-8zM16 31c3 0 5 3 4 8-3-1-6-3-7-5 0-2 1-3 3-3z" fill="url(#hmo2)" stroke="#0f5a24" stroke-width="1.200"/><path d="M10 17C13 10 19 7.500 25 8" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round" opacity=".7"/>`,
};
export const modeIcon = (mode) => (MODE[mode] ? `<svg class="ico" viewBox="0 0 48 46" aria-hidden="true">${MODE[mode]}</svg>` : `<img class="ico" src="assets/ui/mode-${mode}.webp" alt="" draggable="false">`);

// Two toy swords that strike each other, for the battle button: each turns about the place where they cross (.clash in style.css).
const SWORD = '<path d="M32 1.500L37.600 9V41H26.400V9z" fill="#f7fbff" stroke="#22304a" stroke-width="2.600" stroke-linejoin="round"/><path d="M32 3.500L36.300 9.500V40H32z" fill="#a9bcd6"/><path d="M32 9V38" stroke="#7d93b5" stroke-width="1.300" stroke-linecap="round"/><rect x="29" y="44" width="6" height="12" rx="2" fill="#a3262c" stroke="#3a0d08" stroke-width="2.200"/><path d="M29.800 48.500h4.400M29.800 52h4.400" stroke="#ffb0a0" stroke-width="1.200"/><rect x="19.500" y="39.500" width="25" height="6.200" rx="3.100" fill="#ffc83d" stroke="#5a2d05" stroke-width="2.200"/><path d="M22.500 41.300h19" stroke="#fff3bd" stroke-width="1.500" stroke-linecap="round"/><circle cx="32" cy="58.500" r="3.700" fill="#ffc83d" stroke="#5a2d05" stroke-width="2.200"/>';
export const SWORDS = `<svg class="clash" viewBox="0 0 64 64" aria-hidden="true"><g class="l">${SWORD}</g><g class="r">${SWORD}</g><path class="hit" d="M32 6L34.400 16.200 42.200 9.600 38 19 48 19.600 39.200 24.400 45.500 32 36 28.600 32 38 28 28.600 18.500 32 24.800 24.400 16 19.600 26 19 21.800 9.600 29.600 16.200z" fill="#fff6b8" stroke="#ff9d1c" stroke-width="1.600" stroke-linejoin="round"/></svg>`;
export const TARGET = '<svg class="target" viewBox="0 0 48 48" aria-hidden="true"><path d="M15 38l-4 7M33 38l4 7" stroke="#3a1702" stroke-width="6.500" stroke-linecap="round"/><path d="M15 38l-4 7M33 38l4 7" stroke="#c9823c" stroke-width="3.200" stroke-linecap="round"/><circle cx="24" cy="23" r="19.500" fill="#e8363d" stroke="#3a1702" stroke-width="2.400"/><circle cx="24" cy="23" r="14" fill="#fff8ec"/><circle cx="24" cy="23" r="9" fill="#e8363d"/><circle cx="24" cy="23" r="4" fill="#fff8ec"/><path d="M8.500 17a17 17 0 0 1 12-10.600" fill="none" stroke="#ffffffb0" stroke-width="2.600" stroke-linecap="round"/><path d="M24 23L40 7" stroke="#3a1702" stroke-width="5" stroke-linecap="round"/><path d="M24 23L40 7" stroke="#ffc83d" stroke-width="2.400" stroke-linecap="round"/><path d="M37.500 9.500L38 3.500 43 1.500 42.800 5.200 46.500 5 44.500 10z" fill="#4aa3ff" stroke="#3a1702" stroke-width="1.800" stroke-linejoin="round"/></svg>';
