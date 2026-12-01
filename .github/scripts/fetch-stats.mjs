// Fetches public growth numbers for Aflak Restaurant and stores them in stats.json,
// which the app reads. Runs on GitHub Actions; keys come from repository secrets and
// are never written to the file or the logs.
import fs from 'node:fs';

const FILE = 'stats.json';
const env = process.env;
const PLACE_ID = env.GOOGLE_PLACE_ID || 'ChIJZVc3VjJZXz4RYcJpMoLiHWw';
const GRAPH = 'https://graph.facebook.com/v21.0';

let out = { updated: null, status: {}, latest: {}, history: {} };
try { out = Object.assign(out, JSON.parse(fs.readFileSync(FILE, 'utf8'))); } catch { /* first run */ }

// Date in UAE time (UTC+4)
const today = new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
const snap = {};
const status = {};
const short = (e) => String(e && e.message || e).replace(/access_token=[^&\s]+/g, 'access_token=***').slice(0, 160);

async function getJSON(url, opts) {
  const r = await fetch(url, opts);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && (j.error.message || j.error.status)) || `HTTP ${r.status}`);
  return j;
}

// Google rating + number of reviews (Places API New)
if (env.GOOGLE_PLACES_KEY) {
  try {
    const j = await getJSON(`https://places.googleapis.com/v1/places/${encodeURIComponent(PLACE_ID)}`, {
      headers: { 'X-Goog-Api-Key': env.GOOGLE_PLACES_KEY, 'X-Goog-FieldMask': 'rating,userRatingCount' }
    });
    if (typeof j.rating === 'number') snap.gRating = j.rating;
    if (typeof j.userRatingCount === 'number') snap.gReviews = j.userRatingCount;
    status.google = 'ok';
  } catch (e) { status.google = 'error: ' + short(e); }
} else status.google = 'not set up';

// Instagram followers (Instagram Graph API via the linked Facebook Page token)
if (env.META_PAGE_TOKEN && env.IG_USER_ID) {
  try {
    const j = await getJSON(`${GRAPH}/${encodeURIComponent(env.IG_USER_ID)}?fields=followers_count,media_count&access_token=${encodeURIComponent(env.META_PAGE_TOKEN)}`);
    if (typeof j.followers_count === 'number') snap.ig = j.followers_count;
    if (typeof j.media_count === 'number') snap.igPosts = j.media_count;
    status.instagram = 'ok';
  } catch (e) { status.instagram = 'error: ' + short(e); }
} else status.instagram = 'not set up';

// Facebook Page followers
if (env.META_PAGE_TOKEN && env.FB_PAGE_ID) {
  try {
    const j = await getJSON(`${GRAPH}/${encodeURIComponent(env.FB_PAGE_ID)}?fields=followers_count,fan_count&access_token=${encodeURIComponent(env.META_PAGE_TOKEN)}`);
    const n = typeof j.followers_count === 'number' ? j.followers_count : j.fan_count;
    if (typeof n === 'number') snap.fb = n;
    status.facebook = 'ok';
  } catch (e) { status.facebook = 'error: ' + short(e); }
} else status.facebook = 'not set up';

out.status = status;
out.checked = new Date().toISOString();
if (Object.keys(snap).length) {
  out.history[today] = Object.assign(out.history[today] || {}, snap);
  out.latest = Object.assign(out.latest || {}, snap);
  out.updated = new Date().toISOString();
}
// keep at most ~2 years of daily history
const days = Object.keys(out.history).sort();
for (const d of days.slice(0, Math.max(0, days.length - 730))) delete out.history[d];

fs.writeFileSync(FILE, JSON.stringify(out, null, 1) + '\n');
console.log('Status:', JSON.stringify(status), '| values:', JSON.stringify(snap));
