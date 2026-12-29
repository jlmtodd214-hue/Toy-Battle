// The bot thinks here, off the main thread, so the game never freezes while it does.
import { botAction } from './bot.js';
self.onmessage = async ({ data: { id, state, level } }) => {
  if (level === 'master') { let look = null; try { look = (await import('./bot-master.js')).look(state); } catch { /* the others know enough */ } self.postMessage({ id, look }); return; }
  let action = null;
  try { action = botAction(state, level); } catch { /* the page works it out itself */ }
  self.postMessage({ id, action });
};
