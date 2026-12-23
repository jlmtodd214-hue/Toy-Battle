// Board names that anyone can see and the site owner can change.
// The names live in assets/names.json in the GitHub repo; saving commits a new
// version of that file, and the site redeploys for everyone about a minute later.
import { MAP_LIST } from './maps.js';

const REPO = 'jlmtodd214-hue/Toy-Battle';
const BRANCH = 'claude/serene-davinci-ihydq7';
const FILE = 'assets/names.json';
const KEY = 'tt.ghkey';
const MAX = 28;

export const DEFAULT_NAMES = Object.fromEntries(MAP_LIST.map((m) => [m.key, m.name]));

const clean = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, MAX) : '');

// Apply { mapId: name } on top of the built-in names (blank or missing = built-in name).
export function applyNames(names = {}) {
  for (const m of MAP_LIST) m.name = clean(names[m.key]) || DEFAULT_NAMES[m.key];
}

// Load the shared names published with the site.
export async function loadNames() {
  try {
    const res = await fetch(FILE, { cache: 'no-cache' });
    if (res.ok) applyNames(await res.json());
  } catch { /* offline: keep what we have */ }
}

export const getKey = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
export const setKey = (k) => { try { k ? localStorage.setItem(KEY, k.trim()) : localStorage.removeItem(KEY); } catch { /* ignore */ } };

const b64 = (str) => { const bytes = new TextEncoder().encode(str); let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); };

// Commit a JSON file to the repo so every player gets it on their next load.
export async function publishFile(file, data, message) {
  const key = getKey();
  if (!key) throw new Error('Add your GitHub access key first.');
  const url = `https://api.github.com/repos/${REPO}/contents/${file}`;
  const headers = { Authorization: `Bearer ${key}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  const cur = await fetch(`${url}?ref=${encodeURIComponent(BRANCH)}`, { headers, cache: 'no-store' });
  if (cur.status === 401) throw new Error('GitHub did not accept that access key. Check it, or make a new one.');
  if (cur.status === 403) throw new Error('That access key cannot change this repo. Give it Contents: Read and write on Toy-Battle.');
  // (404 here just means the file doesn't exist yet; a key without access to the repo fails on the save below)
  const sha = cur.ok ? (await cur.json()).sha : undefined;
  const res = await fetch(url, {
    method: 'PUT', headers,
    body: JSON.stringify({ message, content: b64(JSON.stringify(data, null, 2) + '\n'), branch: BRANCH, ...(sha ? { sha } : {}) }),
  });
  if (res.status === 401) throw new Error('GitHub did not accept that access key. Check it, or make a new one.');
  if (res.status === 403 || res.status === 404) throw new Error('That access key cannot change this repo. Give it Contents: Read and write on Toy-Battle.');
  if (res.status === 409) throw new Error('Someone saved at the same moment. Try again.');
  if (!res.ok) throw new Error(`GitHub said no (${res.status}). Try again in a minute.`);
}

// Save { mapId: name } for everyone by committing assets/names.json to the repo.
export async function publishNames(names) {
  const out = {};
  for (const m of MAP_LIST) { const v = clean(names[m.key]); if (v && v !== DEFAULT_NAMES[m.key]) out[m.key] = v; }
  await publishFile(FILE, out, 'Rename boards');
  applyNames(out);
}
