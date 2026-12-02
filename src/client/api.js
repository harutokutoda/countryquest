// Thin fetch wrapper for the Devvit server (/api/*).
async function call(path, options) {
  let res;
  try {
    res = await fetch(`/api${path}`, { headers: { 'Content-Type': 'application/json' }, ...options });
  } catch {
    return { ok: false, code: 'network', error: 'Network problem. Check your connection and try again.' };
  }
  let body = null;
  try { body = await res.json(); } catch { /* non-JSON */ }
  if (!res.ok || !body) return { ok: false, code: body?.code || 'server', error: body?.error || 'Something went wrong.' };
  return body;
}
export const fetchInit = () => call('/init');
export const fetchState = () => call('/state');
export const sendGuess = (guess, day) => call('/guess', { method: 'POST', body: JSON.stringify({ guess, day }) });
