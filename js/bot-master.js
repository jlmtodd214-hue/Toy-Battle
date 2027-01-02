// The strongest bot: Expert's search with an eye for positions learned from its own games (js/bot-eye.js), and more time.
import { search } from './bot-mind.js';
import { toSim } from './bot-sim.js';
import { load, judge2 } from './bot-eye.js';
import { NET } from './bot-net.js';
import { NET as PRINCESS } from './bot-net-princess.js';

load({ h: NET.h, a: Float32Array.from(NET.a), b: Float32Array.from(NET.b) });
load(Object.fromEntries(Object.entries(PRINCESS).map(([k, v]) => [k, k === 'h' ? v : Float32Array.from(v)])), 'princess2d');
export const look = (s, ms = s.pending ? 1400 : 2200) => search(s, { budgetMs: toSim(s).moves().length < 2 ? 60 : ms, maxSims: 120000, plies: 1, eye: judge2 }).map(({ a, n, q }) => ({ a, n, q }));
