/* =====================================================================
   Study progress — one small localStorage record shared by the Lab and
   the in-level quizzes.

   window.CELLBIO_PROGRESS
     record(qid, correct)        one answered question
     markLab(id)                 a finished lab exercise (sequencer, bench…)
     summary(course)             per-category { total, answered, right, pct, mastered }
     bonus(course)               starting-ATP bonus for mastered topics
     reset()                     wipe everything
     subscribe(fn) → unsubscribe change notifications (the Lab re-renders)

   A topic counts as mastered when the *latest* answer is right for at
   least `course.masteryThreshold` of its questions — so mastery needs
   breadth, and it can be lost again by answering wrong.
   ===================================================================== */
(function () {
  const KEY = "cellbio.progress.v1";
  let mem = null;
  const listeners = new Set();

  function load() {
    if (mem) return mem;
    try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { mem = {}; }
    if (!mem.q || typeof mem.q !== "object") mem.q = {};
    if (!mem.labs || typeof mem.labs !== "object") mem.labs = {};
    return mem;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* private mode: keep in memory */ } }
  function emit() { listeners.forEach((fn) => { try { fn(); } catch (e) {} }); }

  function record(qid, correct) {
    if (!qid) return;
    const d = load();
    const r = d.q[qid] || { n: 0, ok: 0, last: false };
    r.n += 1; if (correct) r.ok += 1; r.last = !!correct;
    d.q[qid] = r; save(); emit();
  }
  function markLab(id) {
    const d = load();
    if (d.labs[id]) return;
    d.labs[id] = Date.now(); save(); emit();
  }
  function summary(course) {
    const d = load(), out = {};
    for (const c of course.categories) out[c.id] = { total: 0, answered: 0, right: 0, pct: 0, mastered: false };
    for (const q of course.questions) {
      const s = out[q.cat]; if (!s) continue;
      s.total++;
      const r = d.q[q.id];
      if (r) { s.answered++; if (r.last) s.right++; }
    }
    for (const id in out) {
      const s = out[id];
      s.pct = s.total ? s.right / s.total : 0;
      s.mastered = s.pct >= (course.masteryThreshold || 0.8);
    }
    return out;
  }
  function bonus(course) {
    if (!course) return 0;
    const s = summary(course);
    return Object.values(s).filter((x) => x.mastered).length * (course.bonusPerTopic || 2);
  }
  function lastResult(qid) { const r = load().q[qid]; return r ? r.last : null; }
  function labs() { return { ...load().labs }; }
  function reset() { mem = { q: {}, labs: {} }; save(); emit(); }
  function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

  window.CELLBIO_PROGRESS = { record, markLab, summary, bonus, lastResult, labs, reset, subscribe };
})();
