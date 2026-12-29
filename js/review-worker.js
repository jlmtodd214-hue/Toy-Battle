// Weighs the choices of a finished game here, off the main thread (js/review.js keeps a few of these busy).
import { weigh } from './review-mind.js';
self.onmessage = ({ data: { id, s, action } }) => { let out = null; try { out = weigh(s, action); } catch { /* the page goes on without it */ } self.postMessage({ id, out }); };
