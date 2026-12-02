// Devvit server entry (the Vite plugin requires this exact path). Kept as plain JS-style code.
import express from 'express';
import { createServer, context, getServerPort, redis, reddit } from '@devvit/web/server';
import { PUBLIC_COUNTRIES, getState, submitGuess, getTodayPuzzle } from './game.js';
import { puzzleNumberForDay, utcDayIndex, formatPuzzleNumber } from '../shared/engine.js';

const app = express();
app.use(express.json({ limit: '10kb' }));

// Thin adapter so game.js can be tested with an in-memory store.
const store = {
  get: (k) => redis.get(k),
  set: async (k, v, o) => {
    const res = await redis.set(k, v, o);
    return o && o.nx ? res === 'OK' : true;
  },
  del: (k) => redis.del(k),
};

const router = express.Router();

router.get('/init', async (_req, res) => {
  try {
    const state = await getState(store, context.userId);
    // Link back to this very post, so a shared result opens the game. Only a well-formed post id is used.
    const pid = context.postId;
    const postUrl = pid && /^t3_[a-z0-9]+$/i.test(pid) ? `https://www.reddit.com/comments/${pid.slice(3)}` : '';
    res.json({ ok: true, loggedIn: !!context.userId, countries: PUBLIC_COUNTRIES, state, postUrl });
  } catch (e) {
    console.error('init failed', e);
    res.status(500).json({ ok: false, error: 'Could not load today’s puzzle.' });
  }
});

router.get('/state', async (_req, res) => {
  try {
    res.json({ ok: true, loggedIn: !!context.userId, state: await getState(store, context.userId) });
  } catch (e) {
    console.error('state failed', e);
    res.status(500).json({ ok: false, error: 'Could not refresh the game.' });
  }
});

router.post('/guess', async (req, res) => {
  try {
    const { guess, day } = req.body || {};
    const out = await submitGuess(store, context.userId, guess, typeof day === 'number' ? day : null);
    if (!out.ok) return res.status(out.status).json({ ok: false, code: out.code, error: out.error });
    res.json(out);
  } catch (e) {
    console.error('guess failed', e);
    res.status(500).json({ ok: false, error: 'Something went wrong. Your attempt was not used — try again.' });
  }
});

app.use('/api', router);

// ---- Post creation (menu item, install trigger, daily scheduler) ----
async function createPost() {
  const n = puzzleNumberForDay(utcDayIndex());
  return reddit.submitCustomPost({
    title: `CountryQuest — Guess the mystery country 🌍`,
    entry: 'default',
  });
}
app.post('/internal/menu/post-create', async (_req, res) => {
  try {
    const post = await createPost();
    res.json({ showToast: { text: 'CountryQuest post created!', appearance: 'success' }, navigateTo: post });
  } catch (e) {
    console.error('post-create failed', e);
    res.status(400).json({ showToast: 'Could not create the post.' });
  }
});
app.post('/internal/on-app-install', async (_req, res) => {
  try {
    await createPost();
    res.json({ status: 'ok' });
  } catch (e) {
    console.error('on-install failed', e);
    res.status(400).json({ status: 'error' });
  }
});
app.post('/internal/cron/daily-post', async (_req, res) => {
  try {
    await createPost();
    res.json({ status: 'ok' });
  } catch (e) {
    console.error('daily-post failed', e);
    res.status(400).json({ status: 'error' });
  }
});

const server = createServer(app);
server.on('error', (err) => console.error(`server error; ${err.stack}`));
server.listen(getServerPort());
