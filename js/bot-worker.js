// The bot thinks here, off the main thread, so the game never freezes while it does. Master and the coach load what they need when they need it.
import { botAction } from './bot.js';
self.onmessage = async ({ data: { id, state, level, action, ms } }) => {
  const out = { id };
  try {
    if (level === 'master') out.look = (await import('./bot-master.js')).look(state, ms);
    else if (level === 'weigh') out.look = (await import('./weigh.js')).weigh(state, action, { first: 260, then: 300 });
    else out.action = botAction(state, level);
  } catch { /* the page works it out itself */ }
  self.postMessage(out);
};
