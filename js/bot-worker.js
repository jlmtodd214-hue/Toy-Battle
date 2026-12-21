// The bot thinks here, off the main thread, so the game never freezes while it does.
import { botAction } from './bot.js';
self.onmessage = ({ data: { id, state, level } }) => {
  let action = null;
  try { action = botAction(state, level); } catch { /* the page works it out itself */ }
  self.postMessage({ id, action });
};
