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

// The kinds of game on the home screen, in full colour.
const G = (id, a, b) => `<linearGradient id="hm${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const MODE = {
  msg: `<defs>${G('m1', '#8dfb7c', '#12b53c')}${G('m2', '#ffffff', '#cfe6ff')}</defs>
    <path d="M33 17c6.500.6 11 4.700 11 10 0 3-1.500 5.600-3.900 7.400l1.300 5.800-6-3.200c-7.500 1.300-14.400-3-14.400-9.500z" fill="url(#hmm2)" stroke="#17406e" stroke-width="2.200"/>
    <path d="M20 5C10.600 5 3.500 10.900 3.500 18.200c0 4.300 2.400 8 6.200 10.400L8 36l8-4.700c1.300.2 2.600.3 4 .3 9.400 0 16.500-6 16.500-13.400S29.400 5 20 5z" fill="url(#hmm1)" stroke="#0a5220" stroke-width="2.200"/>
    <path d="M7.500 15.500C9 10.800 14 7.800 20 7.800s11 3 12.500 7.700C29 12.800 25 11.900 20 11.900s-9 .9-12.500 3.600z" fill="#fff" opacity=".6"/>
    <g fill="#fff" stroke="#0a5220" stroke-width="1"><circle cx="12.500" cy="19.500" r="2.500"/><circle cx="20" cy="19.500" r="2.500"/><circle cx="27.500" cy="19.500" r="2.500"/></g>`,
  bot: `<defs>${G('b1', '#ffd45c', '#f58a12')}${G('b2', '#ff7a6b', '#cf1f2c')}${G('b3', '#24476e', '#0b1b33')}</defs>
    <path d="M24 5v8" stroke="#5b2a06" stroke-width="5"/><path d="M24 5v8" stroke="#dfe7ef" stroke-width="2"/><circle cx="24" cy="5.500" r="3.700" fill="url(#hmb2)" stroke="#5b0d10" stroke-width="1.800"/>
    <rect x="2.500" y="20" width="9" height="13" rx="3.500" fill="url(#hmb2)" stroke="#5b0d10" stroke-width="2"/><rect x="36.500" y="20" width="9" height="13" rx="3.500" fill="url(#hmb2)" stroke="#5b0d10" stroke-width="2"/>
    <rect x="7.500" y="11.500" width="33" height="31" rx="9" fill="url(#hmb1)" stroke="#5b2a06" stroke-width="2.200"/><path d="M12 17c1-2.300 2.700-3 5-3h14c2.300 0 4 .7 5 3-3-1-7-1.200-12-1.200S15 16 12 17z" fill="#fff" opacity=".75"/>
    <rect x="12" y="19" width="24" height="12.500" rx="5.500" fill="url(#hmb3)" stroke="#5b2a06" stroke-width="1.600"/><circle cx="18.500" cy="25.200" r="3.500" fill="#3fe6ff"/><circle cx="29.500" cy="25.200" r="3.500" fill="#3fe6ff"/><circle cx="17.500" cy="24" r="1.200" fill="#fff"/><circle cx="28.500" cy="24" r="1.200" fill="#fff"/>
    <rect x="16.500" y="34.500" width="15" height="4" rx="2" fill="#fff" stroke="#5b2a06" stroke-width="1.400"/><path d="M21.500 34.500v4M26.500 34.500v4" stroke="#5b2a06" stroke-width="1.300"/>`,
  local: `<defs>${G('p1', '#6cc0ff', '#1765e0')}${G('p2', '#ff8a7a', '#d81f33')}${G('p3', '#e9fbff', '#9fdcff')}${G('p4', '#fff3e6', '#ffc79a')}</defs>
    <g transform="rotate(-9 14 24)"><rect x="4.500" y="7" width="18" height="32" rx="4.500" fill="url(#hmp1)" stroke="#0b2c6b" stroke-width="2.200"/><rect x="7.500" y="11.500" width="12" height="20.500" rx="1.500" fill="url(#hmp3)"/><path d="M7.500 25l12-10v-2a1.500 1.500 0 0 0-1.500-1.500H9a1.500 1.500 0 0 0-1.500 1.500z" fill="#fff" opacity=".7"/><circle cx="13.500" cy="35.300" r="1.600" fill="#fff"/></g>
    <g transform="rotate(9 34 24)"><rect x="25.500" y="9" width="18" height="32" rx="4.500" fill="url(#hmp2)" stroke="#6b0b1c" stroke-width="2.200"/><rect x="28.500" y="13.500" width="12" height="20.500" rx="1.500" fill="url(#hmp4)"/><path d="M28.500 27l12-10v-2a1.500 1.500 0 0 0-1.500-1.500h-9a1.500 1.500 0 0 0-1.500 1.500z" fill="#fff" opacity=".7"/><circle cx="34.500" cy="37.300" r="1.600" fill="#fff"/></g>`,
  online: `<defs>${G('o1', '#7be3ff', '#1a78e6')}${G('o2', '#a4f27a', '#22a83c')}</defs>
    <circle cx="24" cy="24" r="19" fill="url(#hmo1)" stroke="#0b2c6b" stroke-width="2.200"/><path d="M12 13c4-3.500 9-4 12-3 1 3-3 4-3 7s-5 3-6 6-6 1-8-1c.5-3.500 2.500-7 5-9zM28 21c4-2 9-1 12 2 0 7-4 12-8 14-3-2-2-6-4-8s-3-6 0-8zM16 31c3 0 5 3 4 8-3-1-6-3-7-5 0-2 1-3 3-3z" fill="url(#hmo2)" stroke="#0f5a24" stroke-width="1.200"/><path d="M10 17C13 10 19 7.500 25 8" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round" opacity=".7"/>`,
};
export const modeIcon = (mode) => `<svg class="ico" viewBox="0 0 48 46" aria-hidden="true">${MODE[mode]}</svg>`;
