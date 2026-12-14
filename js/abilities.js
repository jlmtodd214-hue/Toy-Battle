// The three random abilities of the Quidditch-style stadium towers ('mystery' bases).
// Names are shared for everyone via assets/abilities.json (edited in Settings).
import { publishFile } from './names.js';

export const FILE = 'assets/abilities.json';
export const MAX = 24;
export const KEYS = ['revive', 'pick', 'jam'];
export const DEFAULTS = { revive: 'Second Wind', pick: 'Bullseye', jam: 'Jinx' };
export const TEXT = {
  revive: 'Bring 1 of your Troops back from the discard pile to your rack.',
  pick: "See your opponent's hand and choose 1 Troop to discard.",
  jam: "The next character ability your opponent plays does nothing (a 4 must stay connected).",
};
const names = { ...DEFAULTS };
const clean = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, MAX) : '');

export const abilityName = (k) => names[k] || DEFAULTS[k];
export const current = () => ({ ...names });
export function applyAbilities(o = {}) { for (const k of KEYS) names[k] = clean(o[k]) || DEFAULTS[k]; }
export async function loadAbilities() {
  try { const r = await fetch(FILE, { cache: 'no-cache' }); if (r.ok) applyAbilities(await r.json()); } catch { /* offline */ }
}
export async function publishAbilities(o) {
  const out = {};
  for (const k of KEYS) { const v = clean(o[k]); if (v && v !== DEFAULTS[k]) out[k] = v; }
  await publishFile(FILE, out, 'Rename tower abilities');
  applyAbilities(out);
}
// Full description of a mystery tower, with the current names.
export const mysteryText = () => 'Land here to get 1 of 3 random abilities: ' + KEYS.map((k) => `<b>${abilityName(k)}</b>: ${TEXT[k]}`).join(' ');
