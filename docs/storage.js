// Storage adapter.
// With config.js filled in: each submission is inserted into the Supabase `feedback` table over its REST API.
// The public key can only insert (see supabase/schema.sql), so this page never reads anyone's feedback.
// Without config: preview mode, feedback is kept in this browser's localStorage.
window.FeedbackStore = (function () {
  const cfg = window.FEEDBACK_CONFIG || {};
  const remote = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
  const LOCAL_KEY = "rsg-feedback";       // preview-mode entries
  const RATED_KEY = "rsg-rated-sessions"; // sessions this device already rated
  const DEVICE_KEY = "rsg-device-id";

  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode: ignore */ }
  }

  function deviceId() {
    let id = read(DEVICE_KEY, null);
    if (!id) {
      id = (crypto.randomUUID && crypto.randomUUID()) ||
        Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
      write(DEVICE_KEY, id);
    }
    return id;
  }

  function rememberRated(sessionId) {
    const ids = read(RATED_KEY, []);
    if (!ids.includes(sessionId)) { ids.push(sessionId); write(RATED_KEY, ids); }
  }

  async function mode() { return remote ? "remote" : "local"; }

  async function myRatedIds() { return read(RATED_KEY, []); }

  async function saveFeedback(entry) {
    if (!remote) {
      const all = read(LOCAL_KEY, []);
      all.push(entry);
      write(LOCAL_KEY, all);
      rememberRated(entry.sessionId);
      return entry;
    }
    const headers = {
      "Content-Type": "application/json",
      apikey: cfg.supabaseAnonKey,
      Prefer: "return=minimal",
    };
    // Legacy anon keys are JWTs and also go in Authorization; new sb_publishable_ keys must not.
    if (!cfg.supabaseAnonKey.startsWith("sb_")) headers.Authorization = "Bearer " + cfg.supabaseAnonKey;
    const res = await fetch(cfg.supabaseUrl.replace(/\/$/, "") + "/rest/v1/feedback", {
      method: "POST",
      headers,
      body: JSON.stringify({
        session_id: entry.sessionId,
        rating: entry.rating,
        comment: entry.comment,
        device_id: deviceId(),
      }),
    });
    if (res.status === 409) { rememberRated(entry.sessionId); throw new Error("already-rated"); }
    if (!res.ok) throw new Error("save-failed " + res.status);
    rememberRated(entry.sessionId);
    return entry;
  }

  // Results are only shown in preview mode; organizers read live results in the Supabase dashboard.
  async function listFeedback() { return remote ? null : read(LOCAL_KEY, []); }

  return { mode, myRatedIds, saveFeedback, listFeedback };
})();
