// What the Coach teaches in the tutorial (js/tutorial.js): the board it begins on, and every step. The tests play it through.
import * as E from './engine.js';
import { TROOPS } from './troops.js';

export const ME = 'red', IT = 'blue';
const name = (t) => TROOPS[t].name;

// The board as it stands when the lesson begins: the Coach has two toys out already.
export function opening() {
  const s = E.newGame({ mapId: 'fort2d', seed: 7, first: ME });
  const deal = (c, rack, next, onBoard = []) => { // next: the cards drawn, in their order
    const has = new Set([...rack, ...next, ...onBoard]), rest = [...s.players[c].rack, ...s.players[c].reserve].filter((id) => !has.has(id));
    s.players[c].rack = rack; s.players[c].reserve = [...rest.slice(0, 24 - 4 - has.size), ...[...next].reverse()];
  };
  deal(ME, ['r1a', 'r4a', 'r0a', 'r6a', 'r7a'], ['r5a', 'r2a', 'r3a']); deal(IT, ['b1a', 'b3a', 'b7a', 'b4a'], ['b0a', 'b2b', 'b5a'], ['b2a', 'b6a']);
  s.stacks = { L0: ['b2a'], M1: ['b6a'] };
  return s;
}

// One after the other. talk: only words, and a button. put: a card for you to place (use: its ability is used as well, more: the
// card and base for the extra Troop). draw: two cards for you. foe: what the Coach does.
export const LESSON = () => [
  { talk: ["Hi, I'm Coach!", "Let's learn by playing. It takes about 2 minutes.", "Let's go"] },
  { talk: ['Two ways to win', 'Land a Troop on my castle (the H.Q.), or be first to 7 coins.'], at: ['HB'] },
  { put: ['r7a', 'L4'], card: ['Place a card', `These are your Troops. Tap ${name(7)}.`], base: ['Now pick a base', 'It needs an unbroken path of your own Troops to your castle.'] },
  { foe: [{ type: 'place', id: 'b4a', node: 'M3' }] },
  { put: ['r6a', 'M3'], card: ['Bigger beats smaller', `My ${name(4)} is a 4. Cover him with ${name(6)}, your 6.`], base: ['Cover him!', 'Equal or smaller numbers can\'t do that.'],
    use: ['Abilities', `Most Troops do something when placed. ${name(6)} draws 1 card.`] },
  { foe: [{ type: 'place', id: 'b7a', node: 'C2' }] },
  { put: ['r0a', 'C2'], card: [`${name(0)} beats anyone`, `${name(7)} is a 7, the biggest. Only ${name(0)} can cover a 7.`], base: ['Quack!', `But watch out: any Troop can cover ${name(0)}, too.`] },
  { foe: [{ type: 'draw' }] },
  { draw: ['Or draw 2 cards', 'Each turn you place 1 card or draw 2. Tap your pile to draw.'] },
  { foe: [{ type: 'place', id: 'b1a', node: 'L2' }, { type: 'choose', use: true }] },
  { talk: ['Win coins', 'Hold every base around an area and its coins are yours for good.'], at: ['L4', 'M3', 'C2', 'N3', 'R4'], marks: ['N3', 'R4'] },
  { put: ['r2a', 'R4'], card: ['Two bases to go', `${name(2)} lets you place an extra Troop. Tap him.`], base: ['Start here', 'Then you get one more.'], more: ['r3a', 'N3'], moreCard: ['One more!', `Now tap ${name(3)}.`], moreBase: ['Close the area', 'This is the last base around those 3 coins.'] },
  { foe: [{ type: 'place', id: 'b3a', node: 'L1' }, { type: 'choose', node: 'L2' }] },
  { talk: ['Special bases', `Bases with a sign have a power. Mine just took ${name(1)} back to my hand. A Troop's own ability always goes first.`], at: ['L1'] },
  { put: ['r4a', 'R0'], card: ['Go for my castle', `${name(4)} is the only one who can land without a path.`], base: ['Jump!', 'Put him right beside my castle.'] },
  { foe: [{ type: 'draw' }] },
  { put: ['r5a', 'N1'], card: ['Connect the path', `Taking a castle always needs a path. Fill the gap with ${name(5)}.`], base: ['Fill the gap', 'This links all your Troops together.'],
    use: ['Blast!', `${name(5)} knocks a random card out of my hand.`] },
  { foe: [{ type: 'draw' }] },
  { put: ['r1a', 'HB'], card: ['Finish it!', 'The path is complete. Any Troop can take my castle now.'], base: ['Take my castle!', 'You win the moment you land on it.'] },
];
