(function () {
  const MAX = 280;
  const WARN_AT = 260;
  const Store = window.FeedbackStore;

  const list = document.getElementById("session-list");
  const form = document.getElementById("feedback-form");
  const titleEl = document.getElementById("selected-title");
  const starsEl = document.getElementById("stars");
  const ratingLabel = document.getElementById("rating-label");
  const ratingError = document.getElementById("rating-error");
  const comment = document.getElementById("comment");
  const counter = document.getElementById("counter");
  const thanks = document.getElementById("thanks");
  const submitBtn = form.querySelector(".submit");
  const notice = document.getElementById("notice");
  const results = document.getElementById("results");
  const resultsBody = document.getElementById("results-body");

  const byId = {};
  window.SESSIONS.forEach((s) => (byId[s.id] = s));
  const rated = new Set();
  let selectedSession = null;
  let saving = false;

  // --- Session list ---
  let lastDay = null;
  window.SESSIONS.forEach((s) => {
    if (s.day && s.day !== lastDay) {
      lastDay = s.day;
      const h = document.createElement("li");
      h.className = "day-heading";
      h.textContent = s.day;
      list.appendChild(h);
    }
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "session-btn";
    btn.dataset.id = s.id;
    btn.setAttribute("aria-pressed", "false");
    btn.innerHTML = '<span class="meta"></span><span class="title"></span><span class="done" hidden>Rated ✓</span>';
    btn.querySelector(".meta").textContent = [s.time, s.type, s.room, s.speaker].filter(Boolean).join(" · ");
    btn.querySelector(".title").textContent = s.title;
    btn.addEventListener("click", () => selectSession(s));
    li.appendChild(btn);
    list.appendChild(li);
  });

  function markRated(id) {
    rated.add(id);
    const btn = list.querySelector(`[data-id="${id}"]`);
    if (btn) {
      btn.disabled = true;
      btn.querySelector(".done").hidden = false;
    }
  }

  // --- Stars (5 radios, keyboard + screen-reader friendly) ---
  for (let i = 1; i <= 5; i++) {
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "rating";
    input.id = `star-${i}`;
    input.value = String(i);
    const label = document.createElement("label");
    label.htmlFor = input.id;
    label.textContent = "★";
    label.setAttribute("aria-label", `${i} of 5 stars`);
    label.addEventListener("mouseenter", () => paintStars(i));
    starsEl.append(input, label);
  }
  starsEl.addEventListener("mouseleave", () => paintStars(currentRating()));
  starsEl.addEventListener("change", () => {
    const r = currentRating();
    paintStars(r);
    ratingLabel.textContent = `${r} of 5 stars`;
    ratingError.textContent = ""; // AC2: clear error once a star is picked
  });

  function currentRating() {
    const checked = starsEl.querySelector("input:checked");
    return checked ? Number(checked.value) : 0;
  }

  function paintStars(n) {
    starsEl.querySelectorAll("label").forEach((lbl, idx) => lbl.classList.toggle("on", idx < n));
  }

  // --- Comment counter (AC3) ---
  function updateCounter() {
    if (comment.value.length > MAX) comment.value = comment.value.slice(0, MAX); // backstop to maxlength
    const n = comment.value.length;
    counter.textContent = `${n} / ${MAX}`;
    counter.classList.toggle("warn", n >= WARN_AT && n < MAX);
    counter.classList.toggle("max", n >= MAX);
  }
  comment.addEventListener("input", updateCounter);

  // --- Selecting a session (AC1) ---
  function selectSession(s) {
    if (rated.has(s.id)) return;
    selectedSession = s;
    list.querySelectorAll(".session-btn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.id === s.id)));
    resetForm();
    titleEl.textContent = `“${s.title}”`;
    thanks.hidden = true;
    form.hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function resetForm() {
    form.reset();
    paintStars(0);
    ratingLabel.textContent = "No rating yet";
    ratingError.textContent = "";
    updateCounter();
  }

  // --- Submit (AC2 + success) ---
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (saving) return;
    const rating = currentRating();
    if (!rating) {
      ratingError.textContent = "Please choose a rating";
      starsEl.querySelector("input").focus();
      return; // nothing is saved
    }
    saving = true;
    submitBtn.disabled = true;
    submitBtn.textContent = "Saving…";
    try {
      await Store.saveFeedback({
        sessionId: selectedSession.id,
        rating,
        comment: comment.value.trim().slice(0, MAX),
        submittedAt: new Date().toISOString(),
      });
      markRated(selectedSession.id);
      resetForm();
      form.hidden = true;
      list.querySelectorAll(".session-btn").forEach((b) => b.setAttribute("aria-pressed", "false"));
      selectedSession = null;
      thanks.hidden = false;
      loadResults();
    } catch (err) {
      if (err && err.message === "already-rated") {
        markRated(selectedSession.id);
        ratingError.textContent = "You've already rated this session.";
      } else {
        ratingError.textContent = "Couldn't save your feedback. Please try again.";
      }
    } finally {
      saving = false;
      submitBtn.disabled = false;
      submitBtn.textContent = "Submit feedback";
    }
  });

  // --- Organizer results (only shown to people who can read everyone's feedback) ---
  async function loadResults() {
    const all = await Store.listFeedback();
    if (!all) { results.hidden = true; return; }
    results.hidden = false;
    const agg = {};
    all.forEach((e) => {
      const a = (agg[e.sessionId] = agg[e.sessionId] || { n: 0, sum: 0, comments: [] });
      a.n++;
      a.sum += Number(e.rating) || 0;
      if (e.comment) a.comments.push(String(e.comment));
    });
    resultsBody.textContent = "";
    const rows = window.SESSIONS.filter((s) => agg[s.id])
      .map((s) => ({ s, a: agg[s.id], avg: agg[s.id].sum / agg[s.id].n }))
      .sort((x, y) => y.avg - x.avg || y.a.n - x.a.n);
    if (!rows.length) {
      const p = document.createElement("p");
      p.className = "muted";
      p.textContent = "No feedback yet.";
      resultsBody.appendChild(p);
      return;
    }
    rows.forEach(({ s, a, avg }) => {
      const d = document.createElement("details");
      d.className = "result";
      const sum = document.createElement("summary");
      const t = document.createElement("span");
      t.className = "r-title";
      t.textContent = s.title;
      const bar = document.createElement("span");
      bar.className = "r-bar";
      const fill = document.createElement("span");
      fill.style.width = (avg / 5) * 100 + "%";
      bar.appendChild(fill);
      const v = document.createElement("span");
      v.className = "r-val";
      v.textContent = `${avg.toFixed(1)} ★ · ${a.n} rating${a.n === 1 ? "" : "s"}`;
      sum.append(t, bar, v);
      d.appendChild(sum);
      const ul = document.createElement("ul");
      if (!a.comments.length) {
        const li = document.createElement("li");
        li.className = "muted";
        li.textContent = "No comments.";
        ul.appendChild(li);
      }
      a.comments.forEach((c) => {
        const li = document.createElement("li");
        li.textContent = c;
        ul.appendChild(li);
      });
      d.appendChild(ul);
      resultsBody.appendChild(d);
    });
  }

  // --- Startup: storage mode, already-rated sessions, organizer view ---
  (async () => {
    const m = await Store.mode();
    if (m === "local") {
      notice.hidden = false;
      notice.textContent = "Preview mode: feedback is saved in this browser only.";
    }
    try {
      (await Store.myRatedIds()).forEach(markRated);
    } catch (e) { /* show the list as is */ }
    loadResults();
  })();
})();
