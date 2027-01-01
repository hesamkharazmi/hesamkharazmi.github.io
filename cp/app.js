(() => {
  'use strict';

  const DAY = 86400000;
  const STEP = 14;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const PREFIX = { github: 'gh', codeforces: 'cf', atcoder: 'ac' };
  const PLATFORMS = {
    github: { name: 'GitHub', metric: 'contributions', accent: '#3ddc84' },
    codeforces: { name: 'Codeforces', metric: 'submissions', accent: '#5b9dff' },
    atcoder: { name: 'AtCoder', metric: 'submissions', accent: '#ffb545' }
  };
  const LOGOS = {
    github: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>',
    codeforces: '<svg viewBox="0 0 148 117.6" aria-hidden="true"><path fill="#F6C43D" d="M30.3,32.7H9c-5,0-9,4.1-9,9v64.7c0,5,4.1,9,9,9h21.3c5,0,9-4.1,9-9V41.7C39.4,36.7,35.3,32.7,30.3,32.7z"/><path fill="#1480C4" d="M84.6,0H63.3c-5,0-9,4.1-9,9v97.4c0,5,4.1,9,9,9h21.3c5,0,9-4.1,9-9V9C93.6,4.1,89.6,0,84.6,0z"/><path fill="#B11E26" d="M138.7,45.1h-21.3c-5,0-9,4.1-9,9v52.3c0,5,4.1,9,9,9h21.3c5,0,9-4.1,9-9V54.1C147.7,49.1,143.7,45.1,138.7,45.1z"/></svg>',
    atcoder: '<img src="atcoder-logo.png" alt="" width="128" height="128">'
  };
  const RANK_COLORS = {
    'newbie': ['#9ca3af', '156,163,175'],
    'pupil': ['#22c55e', '34,197,94'],
    'specialist': ['#2dd4bf', '45,212,191'],
    'expert': ['#60a5fa', '96,165,250'],
    'candidate master': ['#c084fc', '192,132,252'],
    'master': ['#fbbf24', '251,191,36'],
    'international master': ['#fb923c', '251,146,60'],
    'grandmaster': ['#f87171', '248,113,113'],
    'international grandmaster': ['#ef4444', '239,68,68'],
    'legendary grandmaster': ['#dc2626', '220,38,38']
  };
  const VERDICT_META = {
    OK: ['OK', '#34d399'],
    WRONG_ANSWER: ['WA', '#fb7185'],
    TIME_LIMIT_EXCEEDED: ['TLE', '#fbbf24'],
    MEMORY_LIMIT_EXCEEDED: ['MLE', '#a78bfa'],
    RUNTIME_ERROR: ['RE', '#f472b6'],
    COMPILATION_ERROR: ['CE', '#94a3b8'],
    AC: ['AC', '#34d399'],
    WA: ['WA', '#fb7185'],
    TLE: ['TLE', '#fbbf24'],
    MLE: ['MLE', '#a78bfa'],
    RE: ['RE', '#f472b6'],
    CE: ['CE', '#94a3b8']
  };
  const VERDICT_ORDER = ['OK', 'AC', 'WRONG_ANSWER', 'WA', 'TIME_LIMIT_EXCEEDED', 'TLE', 'MEMORY_LIMIT_EXCEEDED', 'MLE', 'RUNTIME_ERROR', 'RE', 'COMPILATION_ERROR', 'CE'];
  const DONUT_COLORS = ['#5b9dff', '#3ddc84', '#ffb545', '#a78bfa', '#f472b6', '#2dd4bf', '#fb923c', '#facc15', '#38bdf8', '#fb7185', '#84cc16', '#c084fc', '#f97316', '#14b8a6'];
  const QUOTES = [
    'Small daily reps compound into quiet, undeniable progress.',
    'Don’t break the chain — future you is watching this one.',
    'Motivation starts the streak. Routine is what keeps it.',
    'One honest day of work is worth ten imagined tomorrows.',
    'Consistency is just a decision you make again tomorrow.',
    'The work you do today becomes the baseline you are proud of later.',
    'Momentum is built in small, unglamorous increments.',
    'Show up today; let tomorrow take care of itself.'
  ];
  const MILESTONES = [7, 14, 30, 60, 100, 180, 365, 500, 730, 1000];
  const state = {
    github: { data: null, range: null, req: 0, status: 'idle' },
    codeforces: { data: null, range: null, req: 0, status: 'idle' },
    atcoder: { data: null, range: null, req: 0, status: 'idle' }
  };

  const $ = id => document.getElementById(id);
  const pad2 = n => String(n).padStart(2, '0');
  const keyOf = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };
  const today = () => startOfDay(new Date());
  const daysBetween = (a, b) => Math.round((b - a) / DAY);
  const fmtNum = n => Number(n).toLocaleString('en-US');
  const fmtShort = d => `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  const fmtMonthYear = d => `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const monthKeyLabel = ym => { const [y, m] = ym.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };

  /* ---------- data loading ---------- */
  async function fetchJSON(url, timeout = 16000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function loadGithub() {
    const json = await fetchJSON('https://github-contributions-api.jogruber.de/v4/hesamkharazmi?y=all', 20000);
    if (!json || !Array.isArray(json.contributions)) throw new Error('Unexpected response from GitHub contributions API');
    const days = new Map();
    for (const c of json.contributions) {
      if (!c || !/^\d{4}-\d{2}-\d{2}$/.test(c.date || '')) continue;
      days.set(c.date, { count: Number(c.count) || 0, level: typeof c.level === 'number' ? Math.max(0, Math.min(4, c.level)) : null });
    }
    if (!days.size) throw new Error('No contribution data returned');
    return { days };
  }

  function cfRatingColor(rating) {
    if (rating < 1200) return '#9aa4b2';
    if (rating < 1400) return '#3ddc84';
    if (rating < 1600) return '#2dd4bf';
    if (rating < 1900) return '#a78bfa';
    if (rating < 2100) return '#818cf8';
    if (rating < 2400) return '#fb923c';
    return '#f87171';
  }

  async function loadCodeforces() {
    const [infoR, ratingR, statusR] = await Promise.all([
      fetchJSON('https://codeforces.com/api/user.info?handles=Bstboy'),
      fetchJSON('https://codeforces.com/api/user.rating?handle=Bstboy'),
      fetchJSON('https://codeforces.com/api/user.status?handle=Bstboy&from=1&count=10000')
    ]);
    for (const r of [infoR, ratingR, statusR]) {
      if (!r || r.status !== 'OK') throw new Error((r && r.comment) || 'Codeforces API error');
    }
    const info = (infoR.result || [])[0] || {};
    const rating = ratingR.result || [];
    const subs = statusR.result || [];
    const days = new Map();
    const verdicts = {};
    const probMap = new Map();
    for (const s of subs) {
      if (!s || !s.creationTimeSeconds) continue;
      const k = keyOf(new Date(s.creationTimeSeconds * 1000));
      const e = days.get(k) || { count: 0, accepted: 0 };
      e.count++;
      const v = s.verdict || 'OTHER';
      verdicts[v] = (verdicts[v] || 0) + 1;
      if (v === 'OK') e.accepted++;
      days.set(k, e);
      const p = s.problem || {};
      const pid = `${p.contestId ?? p.problemsetName ?? 'x'}-${p.index ?? '?'}`;
      let entry = probMap.get(pid);
      if (!entry) { entry = { problem: p, subs: [] }; probMap.set(pid, entry); }
      entry.subs.push({ verdict: v, time: s.creationTimeSeconds });
    }
    const solved = [];
    const tags = {};
    for (const entry of probMap.values()) {
      entry.subs.sort((a, b) => a.time - b.time);
      const firstAc = entry.subs.findIndex(x => x.verdict === 'OK');
      if (firstAc === -1) continue;
      const p = entry.problem;
      solved.push({
        attempts: firstAc + 1,
        firstTry: firstAc === 0,
        rating: typeof p.rating === 'number' ? p.rating : null
      });
      for (const t of (p.tags || [])) tags[t] = (tags[t] || 0) + 1;
    }
    const rated = solved.filter(x => x.rating != null);
    const bucketMap = new Map();
    for (const x of rated) {
      const b = Math.floor(x.rating / 200) * 200;
      bucketMap.set(b, (bucketMap.get(b) || 0) + 1);
    }
    const diffBuckets = [];
    if (bucketMap.size) {
      const minB = Math.min(...bucketMap.keys());
      const maxB = Math.max(...bucketMap.keys());
      for (let b = minB; b <= maxB; b += 200) {
        const start = b;
        diffBuckets.push({
          start,
          label: start >= 3000 ? '3000+' : `${start}`,
          range: start >= 3000 ? '3000+' : `${start}–${start + 199}`,
          count: bucketMap.get(start) || 0,
          color: cfRatingColor(start)
        });
      }
    }
    const diffStats = rated.length ? {
      avg: rated.reduce((a, x) => a + x.rating, 0) / rated.length,
      max: Math.max(...rated.map(x => x.rating)),
      count: rated.length
    } : null;
    const firstTryCount = solved.filter(x => x.firstTry).length;
    const avgAttempts = solved.length ? solved.reduce((a, x) => a + x.attempts, 0) / solved.length : 0;
    const allTags = Object.entries(tags).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const topTags = allTags.slice(0, 6);
    const contests = [...rating]
      .sort((a, b) => a.ratingUpdateTimeSeconds - b.ratingUpdateTimeSeconds)
      .map(r => ({
        name: r.contestName || 'Contest',
        rank: Number(r.rank) || 0,
        delta: (Number(r.newRating) || 0) - (Number(r.oldRating) || 0),
        newRating: Number(r.newRating) || 0,
        ts: r.ratingUpdateTimeSeconds
      }));
    return {
      info, rating, contests, subs, days, verdicts, solvedCount: solved.length,
      diffBuckets, diffStats, firstTryCount, avgAttempts, allTags, topTags
    };
  }

  function acDifficultyColor(bin) {
    if (bin < 0) return '#94a3b8';
    if (bin < 400) return '#b08968';
    if (bin < 800) return '#3ddc84';
    if (bin < 1200) return '#2dd4bf';
    if (bin < 1600) return '#5b9dff';
    if (bin < 2000) return '#facc15';
    if (bin < 2400) return '#fb923c';
    return '#f87171';
  }

  async function loadAtcoder() {
    const subsPromise = fetchJSON('https://kenkoooo.com/atcoder/atcoder-api/v3/user/submissions?user=Bstboy&from_second=0', 22000);
    // Kenkoooo's static JSON sits behind CloudFront, which can serve a cached copy
    // without Access-Control-Allow-Origin when the request is made from a browser.
    // Percent-encoding a character in the filename reaches the same object with a
    // clean CORS response. Fall back to the canonical URLs if that ever fails.
    const auxFetch = async (encoded, plain, timeout) => {
      try { return await fetchJSON(encoded, timeout); }
      catch (e) { return fetchJSON(plain, timeout); }
    };
    const auxPromise = Promise.allSettled([
      auxFetch('https://kenkoooo.com/atcoder/resources/problem%2Dmodels.json', 'https://kenkoooo.com/atcoder/resources/problem-models.json', 14000),
      auxFetch('https://kenkoooo.com/atcoder/resources/%70roblems.json', 'https://kenkoooo.com/atcoder/resources/problems.json', 14000)
    ]);
    const subs = await subsPromise;
    if (!Array.isArray(subs)) throw new Error('Unexpected response from AtCoder Problems API');
    const [modelsR, problemsR] = await auxPromise;
    const models = modelsR.status === 'fulfilled' && modelsR.value && typeof modelsR.value === 'object' && !Array.isArray(modelsR.value) ? modelsR.value : null;
    let probMeta = null;
    if (problemsR.status === 'fulfilled' && Array.isArray(problemsR.value)) {
      probMeta = new Map();
      for (const p of problemsR.value) if (p && p.id) probMeta.set(p.id, p);
    }

    const days = new Map();
    const verdicts = {};
    const languages = {};
    const contests = new Set();
    const byProb = new Map();
    for (const s of subs) {
      if (!s || !s.epoch_second) continue;
      const k = keyOf(new Date(s.epoch_second * 1000));
      const e = days.get(k) || { count: 0, accepted: 0 };
      e.count++;
      const v = s.result || 'OTHER';
      verdicts[v] = (verdicts[v] || 0) + 1;
      if (v === 'AC') e.accepted++;
      days.set(k, e);
      if (s.contest_id) contests.add(s.contest_id);
      if (s.language) languages[s.language] = (languages[s.language] || 0) + 1;
      if (s.problem_id) {
        let entry = byProb.get(s.problem_id);
        if (!entry) { entry = { id: s.problem_id, subs: [] }; byProb.set(s.problem_id, entry); }
        entry.subs.push({ result: v, time: s.epoch_second });
      }
    }

    const solved = [];
    const levelCounts = new Map();
    for (const entry of byProb.values()) {
      entry.subs.sort((a, b) => a.time - b.time);
      const firstAc = entry.subs.findIndex(x => x.result === 'AC');
      if (firstAc === -1) continue;
      const meta = probMeta ? probMeta.get(entry.id) : null;
      const rawDiff = models && models[entry.id] ? models[entry.id].difficulty : null;
      const difficulty = typeof rawDiff === 'number' && isFinite(rawDiff) ? Math.round(rawDiff) : null;
      const idx = meta && meta.problem_index ? String(meta.problem_index).toUpperCase() : (entry.id.match(/_([a-z0-9]+)$/i) || [null, '?'])[1].toUpperCase();
      solved.push({ id: entry.id, attempts: firstAc + 1, firstTry: firstAc === 0, difficulty, idx, title: meta ? meta.name : null });
      levelCounts.set(idx, (levelCounts.get(idx) || 0) + 1);
    }
    solved.sort((a, b) => b.attempts - a.attempts || a.id.localeCompare(b.id));
    const maxAttempts = solved.length ? Math.max(...solved.map(x => x.attempts)) : 1;
    const firstTryCount = solved.filter(x => x.firstTry).length;

    const withDiff = solved.filter(x => x.difficulty != null);
    const bucketMap = new Map();
    for (const x of withDiff) {
      const b = Math.floor(x.difficulty / 200) * 200;
      bucketMap.set(b, (bucketMap.get(b) || 0) + 1);
    }
    const diffBuckets = [];
    if (bucketMap.size) {
      const minB = Math.min(...bucketMap.keys());
      const maxB = Math.max(...bucketMap.keys());
      for (let b = minB; b <= maxB; b += 200) {
        diffBuckets.push({
          start: b,
          label: `${b}`,
          range: `${b} to ${b + 199}`,
          count: bucketMap.get(b) || 0,
          color: acDifficultyColor(b)
        });
      }
    }
    const diffStats = withDiff.length ? {
      avg: withDiff.reduce((a, x) => a + x.difficulty, 0) / withDiff.length,
      max: Math.max(...withDiff.map(x => x.difficulty)),
      count: withDiff.length
    } : null;

    const levels = [...levelCounts.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([label, count], i) => ({ label: `Task ${label}`, short: label, count, color: DONUT_COLORS[i % DONUT_COLORS.length] }));

    const langs = Object.entries(languages).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const recent = [...subs].sort((a, b) => b.epoch_second - a.epoch_second).slice(0, 4);
    return {
      subs, days, verdicts, solvedCount: solved.length, solved, maxAttempts, firstTryCount,
      contestCount: contests.size, langs, recent, acCount: verdicts.AC || 0,
      diffBuckets, diffStats, levels, hasModels: !!models, hasProblems: !!probMeta
    };
  }

  /* ---------- date & range helpers ---------- */
  function sumCounts(days) {
    let t = 0;
    for (const e of days.values()) t += e.count;
    return t;
  }

  function rangeStats(days, start, end) {
    const sk = keyOf(start), ek = keyOf(end);
    let total = 0, active = 0, max = 0;
    for (const [k, e] of days) {
      if (k < sk || k > ek || !e.count) continue;
      total += e.count;
      active++;
      if (e.count > max) max = e.count;
    }
    return { total, active, max };
  }

  function defaultRange(days) {
    const t = today();
    const tk = keyOf(t);
    const from = keyOf(addDays(t, -90));
    for (const [k, e] of days) {
      if (e.count > 0 && k >= from && k <= tk) return '12m';
    }
    return 'all';
  }

  function yearsFor(days) {
    const cur = today().getFullYear();
    let min = cur;
    for (const [k, e] of days) {
      if (e.count > 0) min = Math.min(min, Number(k.slice(0, 4)));
    }
    const out = [];
    for (let y = cur; y >= min; y--) out.push(String(y));
    return out;
  }

  function getBounds(days, range) {
    const t = today();
    if (range === '12m') return { start: addDays(t, -364), end: t };
    if (range === 'all') {
      const active = [...days.entries()].filter(([, e]) => e.count > 0).map(([k]) => k).sort();
      if (!active.length) return { start: addDays(t, -364), end: t };
      const start = parseKey(active[0]);
      let end = parseKey(active[active.length - 1]);
      if (end > t) end = t;
      return { start, end };
    }
    const y = Number(range);
    return { start: new Date(y, 0, 1), end: y === t.getFullYear() ? t : new Date(y, 11, 31) };
  }

  function rangePhrase(range) {
    if (range === '12m') return 'last 12 months';
    if (range === 'all') return 'all time';
    return `in ${range}`;
  }

  function levelFor(count, max) {
    if (!count) return 0;
    if (max <= 1) return 4;
    const r = count / max;
    if (r <= 0.25) return 1;
    if (r <= 0.5) return 2;
    if (r <= 0.75) return 3;
    return 4;
  }

  function computeStreaks(days) {
    const keys = [...days.keys()].filter(k => days.get(k).count > 0).sort();
    let longest = 0, run = 0, prev = null;
    for (const k of keys) {
      const d = parseKey(k);
      run = prev && daysBetween(prev, d) === 1 ? run + 1 : 1;
      if (run > longest) longest = run;
      prev = d;
    }
    let current = 0;
    let cursor = today();
    if (!(days.get(keyOf(cursor))?.count > 0)) cursor = addDays(cursor, -1);
    while ((days.get(keyOf(cursor))?.count || 0) > 0) {
      current++;
      cursor = addDays(cursor, -1);
    }
    return { longest, current };
  }

  function bestDay(days) {
    let best = null;
    for (const [k, e] of days) {
      if (e.count > 0 && (!best || e.count > best.count)) best = { key: k, count: e.count };
    }
    return best;
  }

  function yearTotals(days) {
    const m = new Map();
    for (const [k, e] of days) {
      if (!e.count) continue;
      const y = k.slice(0, 4);
      m.set(y, (m.get(y) || 0) + e.count);
    }
    return m;
  }

  /* ---------- shared markup ---------- */
  function tileHtml(t) {
    return `<div class="tile${t.hot ? ' hot' : ''}"><div class="tile-label">${t.label}</div><div class="tile-value">${t.value}${t.unit ? `<small>${t.unit}</small>` : ''}</div><div class="tile-sub">${t.sub || ''}</div></div>`;
  }

  function verdictClass(key) {
    const label = (VERDICT_META[key] || [key])[0].toLowerCase();
    return ['ac', 'wa', 'tle', 'mle', 're', 'ce'].includes(label) ? label : 'oth';
  }

  function verdictHtml(verdicts) {
    const entries = Object.entries(verdicts).filter(([, n]) => n > 0);
    const total = entries.reduce((a, [, n]) => a + n, 0) || 1;
    entries.sort((a, b) => {
      const ia = VERDICT_ORDER.indexOf(a[0]), ib = VERDICT_ORDER.indexOf(b[0]);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    if (!entries.length) return '<div class="empty-note">No submissions yet</div>';
    const segs = entries.map(([k, n]) => {
      const [label, color] = VERDICT_META[k] || [k, '#94a3b8'];
      return `<i style="width:${((n / total) * 100).toFixed(2)}%;background:${color}" title="${esc(label)}: ${fmtNum(n)}"></i>`;
    }).join('');
    const legend = entries.map(([k, n]) => {
      const [label, color] = VERDICT_META[k] || [k, '#94a3b8'];
      return `<span><i style="background:${color}"></i>${esc(label)} <b>${fmtNum(n)}</b></span>`;
    }).join('');
    return `<div class="stackbar">${segs}</div><div class="vlegend">${legend}</div>`;
  }

  function prettyProblemId(id) {
    return String(id || '').replace(/^([a-z]+)(\d+)_([a-z0-9]+)$/i, (m, c, n, l) => `${c.toUpperCase()}${n} ${l.toUpperCase()}`);
  }

  function niceStep(max, target = 5) {
    if (max <= 0) return 1;
    const raw = max / target;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / mag;
    const mult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
    return Math.max(1, mult * mag);
  }

  function histHtml(buckets, opts) {
    if (!buckets || !buckets.length) return `<div class="empty-note">${esc(opts.empty || 'No data yet')}</div>`;
    const maxCount = Math.max(1, ...buckets.map(b => b.count));
    const step = niceStep(maxCount);
    const niceMax = Math.ceil(maxCount / step) * step;
    const PLOT = 112;
    const ticks = [];
    for (let t = 0; t <= niceMax + 1e-9; t += step) ticks.push(t);
    const yLabels = ticks.map(t => `<span style="bottom:${(t / niceMax) * 100}%">${fmtNum(t)}</span>`).join('');
    const grid = ticks.map(t => `<i style="bottom:${(t / niceMax) * 100}%"></i>`).join('');
    const cols = buckets.map(b => {
      const px = b.count ? Math.max(3, Math.round((b.count / niceMax) * PLOT)) : 0;
      const val = b.count ? `<span class="hist-val" style="bottom:${px + 4}px">${fmtNum(b.count)}</span>` : '';
      const bar = b.count ? `<i class="hist-bar" style="height:${px}px;background:${b.color}"></i>` : '';
      return `<div class="hist-col" title="${esc(b.range)}: ${fmtNum(b.count)} solved"><div class="hist-bar-area">${val}${bar}</div><span class="hist-x">${esc(b.label)}</span></div>`;
    }).join('');
    return `<div class="hist-chart" role="img" aria-label="${esc(opts.aria || '')}"><div class="hist-y" aria-hidden="true">${yLabels}</div><div class="hist-plot"><div class="hist-grid" aria-hidden="true">${grid}</div><div class="hist-cols">${cols}</div></div></div>${opts.foot || ''}`;
  }

  function donutHtml(items, centerValue, centerLabel, ariaLabel) {
    const total = items.reduce((a, x) => a + x.count, 0);
    if (!total) return '<div class="empty-note">No data yet</div>';
    const R = 42, C = 2 * Math.PI * R;
    let acc = 0;
    const segs = items.map(it => {
      const frac = it.count / total;
      const gap = items.length > 1 ? 1.8 : 0;
      const len = Math.max(0.4, frac * C - gap);
      const dash = `${len.toFixed(2)} ${(C - len).toFixed(2)}`;
      const off = (-acc * C).toFixed(2);
      acc += frac;
      return `<circle cx="60" cy="60" r="${R}" fill="none" stroke="${it.color}" stroke-width="14" stroke-dasharray="${dash}" stroke-dashoffset="${off}" transform="rotate(-90 60 60)"><title>${esc(it.label)}: ${fmtNum(it.count)}</title></circle>`;
    }).join('');
    const legend = items.map(it => `<span class="dl-item"><i style="background:${it.color}"></i><span class="dl-name" title="${esc(it.label)}">${esc(it.label)}</span><b>${fmtNum(it.count)}</b></span>`).join('');
    return `<div class="donut-wrap"><div class="donut-box"><svg viewBox="0 0 120 120" role="img" aria-label="${esc(ariaLabel || 'Distribution')}"><circle cx="60" cy="60" r="${R}" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="14"/>${segs}</svg><div class="donut-center"><strong>${centerValue}</strong><span>${esc(centerLabel)}</span></div></div><div class="donut-legend">${legend}</div></div>`;
  }

  function setStatus(platform, kind, text, title) {
    const chip = document.querySelector(`.status-chip[data-source="${platform}"]`);
    if (!chip) return;
    chip.classList.remove('loading', 'ok', 'error');
    chip.classList.add(kind);
    chip.querySelector('.s-val').textContent = text;
    chip.title = title || '';
    updateRefreshState();
  }

  function updateRefreshState() {
    const loading = document.querySelectorAll('.status-chip.loading').length > 0;
    const btn = $('refresh');
    btn.classList.toggle('spinning', loading);
    btn.disabled = loading;
    $('online-count').textContent = document.querySelectorAll('.status-chip.ok').length;
  }

  function updateSyncTime() {
    $('sync-time').textContent = new Date().toLocaleTimeString('en-GB', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  /* ---------- loading / error views ---------- */
  function renderLoading(platform) {
    const pre = PREFIX[platform];
    const panel = $(`panel-${platform}`);
    panel.classList.add('is-loading');
    panel.classList.remove('has-error');
    $(`${pre}-body`).hidden = false;
    $(`${pre}-error`).hidden = true;
    const grid = $(`${pre}-grid`);
    let cells = '';
    for (let wi = 0; wi < 53; wi++) {
      for (let j = 0; j < 7; j++) cells += `<span class="cell skel-cell" style="--c:${Math.min(wi, 54)}"></span>`;
    }
    grid.innerHTML = cells;
    grid.setAttribute('aria-label', `Loading ${PLATFORMS[platform].name} heatmap`);
    $(`${pre}-months`).innerHTML = '';
    $(`${pre}-tabs`).innerHTML = '<span class="tab-skel"></span><span class="tab-skel"></span><span class="tab-skel"></span>';
    $(`${pre}-range-label`).textContent = 'Loading activity…';
    $(`${pre}-range-total`).textContent = '';
    $(`${pre}-headline-value`).textContent = '—';
    $(`${pre}-headline-unit`).textContent = '';
    $(`${pre}-headline-sub`).textContent = 'Syncing live data…';
    $(`${pre}-tiles`).innerHTML = Array.from({ length: 4 }, () => '<div class="tile tile-skel"><span class="skel skel-sm"></span><span class="skel skel-lg"></span><span class="skel skel-xs"></span></div>').join('');
    $(`${pre}-extra`).innerHTML = '<div class="extra-card extra-skel"><span class="skel skel-sm"></span><span class="skel skel-md"></span></div><div class="extra-card extra-skel"><span class="skel skel-sm"></span><span class="skel skel-md"></span></div>';
    const insights = $(`${pre}-insights`);
    if (insights) { insights.hidden = true; insights.innerHTML = ''; }
    const leftExtra = $(`${pre}-left-extra`);
    if (leftExtra) {
      leftExtra.hidden = false;
      leftExtra.innerHTML = '<div class="extra-card extra-skel"><span class="skel skel-sm"></span><span class="skel skel-md"></span></div>';
    }
    const row = $(`${pre}-row`);
    if (row) {
      const n = platform === 'github' ? 2 : 3;
      row.innerHTML = Array.from({ length: n }, () => '<div class="card extra-skel"><span class="skel skel-sm"></span><span class="skel skel-md"></span></div>').join('');
    }
    hideTip();
  }

  function renderError(platform, err) {
    const pre = PREFIX[platform];
    const panel = $(`panel-${platform}`);
    const msg = err && err.name === 'AbortError' ? 'The request timed out.' : (err && err.message ? err.message : 'Network error.');
    panel.classList.remove('is-loading');
    panel.classList.add('has-error');
    $(`${pre}-body`).hidden = true;
    const box = $(`${pre}-error`);
    box.hidden = false;
    $(`${pre}-error-msg`).textContent = msg;
    $(`${pre}-headline-value`).textContent = '—';
    $(`${pre}-headline-unit`).textContent = '';
    $(`${pre}-headline-sub`).textContent = 'Data unavailable';
    setStatus(platform, 'error', 'unreachable', msg);
    hideTip();
  }

  /* ---------- heatmap ---------- */
  function renderTabs(platform) {
    const st = state[platform];
    const tabs = $(`${PREFIX[platform]}-tabs`);
    const years = yearsFor(st.data.days);
    const opts = [{ v: '12m', label: '12M' }, ...years.map(y => ({ v: y, label: y })), { v: 'all', label: 'All' }];
    tabs.innerHTML = opts.map(o => `<button class="range-tab${st.range === o.v ? ' active' : ''}" type="button" role="tab" aria-selected="${st.range === o.v}" data-range="${o.v}">${o.label}</button>`).join('');
    tabs.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        if (st.range === btn.dataset.range) return;
        st.range = btn.dataset.range;
        renderPlatform(platform);
      });
    });
  }

  function renderHeatmap(platform) {
    const pre = PREFIX[platform];
    const st = state[platform];
    const p = PLATFORMS[platform];
    const days = st.data.days;
    const { start, end } = getBounds(days, st.range);
    const stats = rangeStats(days, start, end);
    const tk = keyOf(today());

    const gridStart = addDays(start, -start.getDay());
    const gridEnd = addDays(end, 6 - end.getDay());
    const weeks = [];
    for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) {
      if (d.getDay() === 0) weeks.push([]);
      weeks[weeks.length - 1].push(d);
    }

    let cells = '';
    weeks.forEach((week, wi) => {
      const delay = Math.min(wi, 54);
      week.forEach(d => {
        const k = keyOf(d);
        if (k > tk) {
          cells += `<span class="cell future" style="--c:${delay}"></span>`;
          return;
        }
        const e = days.get(k);
        const count = e ? e.count : 0;
        let lvl = 0;
        if (count > 0) lvl = e.level != null ? Math.max(1, Math.min(4, e.level)) : levelFor(count, stats.max);
        cells += `<span class="cell lv${lvl}" style="--c:${delay}" data-k="${k}"></span>`;
      });
    });

    const months = [];
    weeks.forEach((week, wi) => {
      const first = week.find(d => d.getDate() === 1 && d >= start && d <= end);
      if (first) {
        const text = MONTHS[first.getMonth()];
        if (!months.length || months[months.length - 1].text !== text) months.push({ wi, text });
      }
    });
    if (!months.length || months[0].wi > 2) {
      const seed = weeks[0].find(d => d >= start) || weeks[0][0];
      const text = MONTHS[seed.getMonth()];
      if (months.length && months[0].text === text) months[0].wi = 0;
      else months.unshift({ wi: 0, text });
    }

    const grid = $(`${pre}-grid`);
    grid.innerHTML = cells;
    grid.setAttribute('aria-label', `${p.name} ${p.metric} heatmap, ${fmtShort(start)} to ${fmtShort(end)}, ${fmtNum(stats.total)} total`);
    $(`${pre}-months`).innerHTML = months.map(m => `<span class="hm-month" style="left:${m.wi * STEP}px">${m.text}</span>`).join('');
    $(`${pre}-range-label`).textContent = `${fmtShort(start)} – ${fmtShort(end)}`;
    $(`${pre}-range-total`).innerHTML = `Range total <b>${fmtNum(stats.total)}</b>`;
    const scroll = $(`${pre}-scroll`);
    scroll.scrollLeft = scroll.scrollWidth;
    return { start, end, stats };
  }

  function renderPlatform(platform) {
    const pre = PREFIX[platform];
    const st = state[platform];
    const panel = $(`panel-${platform}`);
    panel.classList.remove('is-loading', 'has-error');
    $(`${pre}-error`).hidden = true;
    $(`${pre}-body`).hidden = false;
    renderTabs(platform);
    if (platform === 'github') {
      const { start, end, stats } = renderHeatmap(platform);
      renderGithubStats(stats, start, end);
      setStatus(platform, 'ok', `${fmtNum(sumCounts(st.data.days))} contributions`);
    } else if (platform === 'codeforces') {
      renderHeatmap(platform);
      renderCodeforcesStats();
      setStatus(platform, 'ok', `${fmtNum(st.data.info.rating || 0)} rating · ${fmtNum(st.data.solvedCount)} solved`);
    } else {
      renderHeatmap(platform);
      renderAtcoderStats();
      setStatus(platform, 'ok', `${fmtNum(st.data.solvedCount)} solved · ${pct(st.data.acCount, st.data.subs.length)}% acceptance`);
    }
  }

  /* ---------- GitHub stats ---------- */
  function renderGithubStats(stats, start, end) {
    const st = state.github;
    const days = st.data.days;
    const allTotal = sumCounts(days);
    const streaks = computeStreaks(days);
    const spanDays = daysBetween(start, end) + 1;
    const activePct = pct(stats.active, spanDays);

    $('gh-headline-value').textContent = fmtNum(stats.total);
    $('gh-headline-unit').textContent = 'contributions';
    $('gh-headline-sub').textContent = st.range === 'all'
      ? `all time · ${fmtNum(stats.active)} active days`
      : `${rangePhrase(st.range)} · ${fmtNum(allTotal)} all time`;

    $('gh-tiles').innerHTML = [
      { label: 'Contributions', value: fmtNum(stats.total), sub: 'selected range', hot: true },
      { label: 'Active days', value: fmtNum(stats.active), sub: `${activePct}% of range` },
      { label: 'Current streak', value: fmtNum(streaks.current), unit: 'days', sub: 'as of today' },
      { label: 'Longest streak', value: fmtNum(streaks.longest), unit: 'days', sub: 'all time' }
    ].map(tileHtml).join('');

    const best = bestDay(days);
    const totals = yearTotals(days);
    const years = [...totals.keys()].sort().reverse();
    const maxYear = Math.max(1, ...totals.values());
    const cards = years.map(y => {
      const total = totals.get(y);
      const w = Math.max(6, Math.round((total / maxYear) * 100));
      return `<button type="button" class="year-card${st.range === y ? ' active' : ''}" data-range="${y}" title="Show ${y}"><span class="year-card-top"><span>${y}</span><strong>${fmtNum(total)}</strong></span><i><b style="width:${w}%"></b></i></button>`;
    }).join('');
    const bestHtml = best
      ? `<div class="best-day"><strong>${fmtNum(best.count)}</strong><span>contributions</span><em>${fmtShort(parseKey(best.key))}</em></div>`
      : '<div class="empty-note">No contributions yet</div>';
    $('gh-extra').innerHTML = `
      <div class="extra-card">
        <div class="extra-head"><span>Best day</span><span class="extra-hint">all time</span></div>
        ${bestHtml}
      </div>`;
    const leftExtra = $('gh-left-extra');
    if (years.length) {
      leftExtra.hidden = false;
      leftExtra.innerHTML = `
        <div class="extra-card">
          <div class="extra-head"><span>By year</span><span class="extra-hint">click to focus</span></div>
          <div class="year-strip">${cards}</div>
        </div>`;
      leftExtra.querySelectorAll('.year-card').forEach(btn => {
        btn.addEventListener('click', () => {
          if (st.range === btn.dataset.range) return;
          st.range = btn.dataset.range;
          renderPlatform('github');
        });
      });
    } else {
      leftExtra.hidden = true;
      leftExtra.innerHTML = '';
    }

    const sk = keyOf(start), ek = keyOf(end);
    const wd = [0, 0, 0, 0, 0, 0, 0];
    const monthTotals = new Map();
    for (const [k, e] of days) {
      if (!e.count || k < sk || k > ek) continue;
      wd[parseKey(k).getDay()] += e.count;
      const mk = k.slice(0, 7);
      monthTotals.set(mk, (monthTotals.get(mk) || 0) + e.count);
    }
    const order = [1, 2, 3, 4, 5, 6, 0];
    const shortDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    let peakIdx = -1, maxWd = 0;
    order.forEach((i, idx) => {
      if (wd[i] > maxWd) { maxWd = wd[i]; peakIdx = idx; }
    });
    const rhythmHtml = order.map((i, idx) => {
      const v = wd[i];
      const h = maxWd ? Math.max(3, Math.round((v / maxWd) * 100)) : 0;
      const peak = idx === peakIdx && maxWd > 0;
      return `<div class="rcol${peak ? ' peak' : ''}" title="${shortDays[idx]}: ${fmtNum(v)} contribution${v === 1 ? '' : 's'}"><span class="rval">${fmtNum(v)}</span><span class="rtrack"><i style="height:${h}%"></i></span><span class="rday">${shortDays[idx].slice(0, 2)}</span></div>`;
    }).join('');
    const rhythmHint = peakIdx >= 0 ? `peak ${shortDays[peakIdx]} · by weekday` : 'quiet range · by weekday';
    let topMonth = null;
    for (const [mk, n] of monthTotals) {
      if (!topMonth || n > topMonth.n || (n === topMonth.n && mk > topMonth.k)) topMonth = { k: mk, n };
    }
    const avg = stats.active ? stats.total / stats.active : 0;
    const highlights = [
      { label: 'Busiest month', value: topMonth ? monthKeyLabel(topMonth.k) : '—', sub: topMonth ? `${fmtNum(topMonth.n)} contributions` : 'no activity in range' },
      { label: 'Average day', value: stats.active ? avg.toFixed(1) : '0', sub: 'per active day' },
      { label: 'Active-day rate', value: `${activePct}%`, sub: `${fmtNum(stats.active)} of ${fmtNum(spanDays)} days` }
    ];
    $('gh-row').innerHTML = `
      <div class="card">
        <div class="card-head"><span class="card-title">Rhythm</span><span class="card-hint">${rhythmHint}</span></div>
        <div class="rhythm">${rhythmHtml}</div>
      </div>
      <div class="card">
        <div class="card-head"><span class="card-title">Highlights</span><span class="card-hint">${esc(rangePhrase(st.range))}</span></div>
        <div class="hl-list">${highlights.map(r => `<div class="hl-row"><span class="hl-label">${r.label}</span><span class="hl-val"><strong>${esc(r.value)}</strong><small>${esc(r.sub)}</small></span></div>`).join('')}</div>
      </div>`;
  }

  /* ---------- Codeforces stats ---------- */
  function sparkHtml(contests) {
    if (!contests.length) return '<div class="empty-note">No rated contests yet</div>';
    const W = 240, H = 62, P = 7;
    const vals = contests.map(c => c.newRating);
    const min = Math.min(...vals), max = Math.max(...vals);
    const span = max - min || 1;
    const n = vals.length;
    const xOf = i => (n === 1 ? W / 2 : P + (i * (W - 2 * P)) / (n - 1));
    const yOf = v => (max === min ? H / 2 : H - P - ((v - min) / span) * (H - 2 * P));
    const pts = vals.map((v, i) => [xOf(i), yOf(v)]);
    const base = H - 1;
    const line = pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    const area = `M ${pts[0][0].toFixed(1)} ${base} L ` + pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ') + ` L ${pts[n - 1][0].toFixed(1)} ${base} Z`;
    const dots = pts.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === n - 1 ? 3 : 2.1}" fill="${i === n - 1 ? '#fff' : 'var(--accent)'}" stroke="var(--accent)" stroke-width="1.4"><title>${esc(contests[i].name)} — ${fmtNum(vals[i])}</title></circle>`).join('');
    const first = new Date(contests[0].ts * 1000);
    const last = new Date(contests[n - 1].ts * 1000);
    return `<svg class="spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="Rating history from ${fmtNum(vals[0])} to ${fmtNum(vals[n - 1])}">
      <defs><linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".3"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
      <path d="${area}" fill="url(#sparkFill)"/>
      <polyline points="${line}" fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      ${dots}
    </svg>
    <div class="spark-foot"><span>${fmtMonthYear(first)}</span><span>${fmtMonthYear(last)} · ${fmtNum(contests.length)} contest${contests.length === 1 ? '' : 's'}</span></div>`;
  }

  function renderCodeforcesStats() {
    const st = state.codeforces;
    const d = st.data;
    const panel = $('panel-codeforces');
    const info = d.info || {};
    const rating = Number(info.rating) || 0;
    const maxRating = Number(info.maxRating) || rating;
    const rank = String(info.rank || 'unrated');
    const rc = RANK_COLORS[rank.toLowerCase()] || ['#9ca3af', '156,163,175'];
    panel.style.setProperty('--rank', rc[0]);
    panel.style.setProperty('--rank-rgb', rc[1]);
    const totalSubs = d.subs.length;
    const acCount = d.verdicts.OK || 0;
    const acc = pct(acCount, totalSubs);

    $('cf-headline-value').textContent = rating ? fmtNum(rating) : '—';
    $('cf-headline-unit').innerHTML = rating ? `<span class="rank-pill">${esc(rank)}</span>` : '';
    $('cf-headline-sub').textContent = d.contests.length
      ? `peak ${fmtNum(maxRating)} · ${d.contests.length} rated contest${d.contests.length === 1 ? '' : 's'}`
      : 'no rated contests yet';

    $('cf-tiles').innerHTML = [
      { label: 'Rating', value: rating ? fmtNum(rating) : '—', sub: `peak ${fmtNum(maxRating)}`, hot: true },
      { label: 'Solved', value: fmtNum(d.solvedCount), sub: 'unique problems' },
      { label: 'Contests', value: fmtNum(d.contests.length), sub: 'rated rounds' },
      { label: 'Acceptance', value: `${acc}%`, sub: `${fmtNum(acCount)} AC / ${fmtNum(totalSubs)}` }
    ].map(tileHtml).join('');

    const ins = $('cf-insights');
    if (d.topTags.length) {
      ins.hidden = false;
      ins.innerHTML = '<span class="insights-label">Top tags</span>' + d.topTags.map(([t, n]) => `<span class="chip">${esc(t)} <b>${fmtNum(n)}</b></span>`).join('');
    } else {
      ins.hidden = true;
      ins.innerHTML = '';
    }

    $('cf-left-extra').hidden = false;
    $('cf-left-extra').innerHTML = `
      <div class="extra-card">
        <div class="extra-head"><span>Verdicts</span><span class="extra-hint">${fmtNum(totalSubs)} submissions</span></div>
        ${verdictHtml(d.verdicts)}
      </div>`;
    $('cf-extra').innerHTML = `
      <div class="extra-card">
        <div class="extra-head"><span>Rating trajectory</span><span class="extra-hint">peak ${fmtNum(maxRating)}</span></div>
        ${sparkHtml(d.contests)}
      </div>`;

    const diffHint = d.diffStats
      ? `avg ${fmtNum(Math.round(d.diffStats.avg))} · max ${fmtNum(d.diffStats.max)}`
      : 'by problem rating';
    const histFoot = d.solvedCount
      ? `<div class="spark-foot"><span>${fmtNum(d.firstTryCount)} first-try solve${d.firstTryCount === 1 ? '' : 's'}</span><span>${d.avgAttempts.toFixed(1)} tries per solve</span></div>`
      : '';
    const hist = histHtml(d.diffBuckets, {
      empty: 'No rated problems solved yet',
      aria: `Codeforces solved problems by difficulty, ${d.diffBuckets.map(b => `${b.range}: ${b.count}`).join(', ')}`,
      foot: histFoot
    });

    const tagItems = d.allTags.map(([tag, count], i) => ({ label: tag, count, color: DONUT_COLORS[i % DONUT_COLORS.length] }));
    const tagDonut = donutHtml(tagItems, fmtNum(d.solvedCount), 'solved', `Codeforces tags solved: ${d.allTags.slice(0, 8).map(([t, n]) => `${t} ${n}`).join(', ')}`);

    const logRows = [...d.contests].reverse();
    const log = logRows.length
      ? `<div class="contest-list">${logRows.map(c => {
          const dt = new Date(c.ts * 1000);
          const cls = c.delta > 0 ? 'up' : c.delta < 0 ? 'down' : 'flat';
          return `<div class="contest-row">
            <div class="contest-main"><span class="contest-name" title="${esc(c.name)}">${esc(c.name)}</span><span class="contest-date">${fmtMonthYear(dt)} · rank ${fmtNum(c.rank)}</span></div>
            <span class="delta ${cls}" title="Rating ${fmtNum(c.newRating - c.delta)} → ${fmtNum(c.newRating)}">${c.delta > 0 ? '+' : ''}${fmtNum(c.delta)}</span>
          </div>`;
        }).join('')}</div>`
      : '<div class="empty-note">No rated contests yet</div>';

    $('cf-row').innerHTML = `
      <div class="card">
        <div class="card-head"><span class="card-title">Solved by difficulty</span><span class="card-hint">${diffHint}</span></div>
        ${hist}
      </div>
      <div class="card">
        <div class="card-head"><span class="card-title">Tags Solved</span><span class="card-hint">${fmtNum(d.allTags.length)} tags</span></div>
        ${tagDonut}
      </div>
      <div class="card">
        <div class="card-head"><span class="card-title">Contest log</span><span class="card-hint">${fmtNum(d.contests.length)} rated</span></div>
        ${log}
      </div>`;
  }

  /* ---------- AtCoder stats ---------- */
  function renderAtcoderStats() {
    const st = state.atcoder;
    const d = st.data;
    const totalSubs = d.subs.length;
    const acc = pct(d.acCount, totalSubs);
    const avgTries = d.solvedCount ? d.solved.reduce((a, x) => a + x.attempts, 0) / d.solvedCount : 0;

    $('ac-headline-value').textContent = fmtNum(d.solvedCount);
    $('ac-headline-unit').textContent = 'problems solved';
    $('ac-headline-sub').textContent = `${fmtNum(d.acCount)} AC · ${fmtNum(totalSubs)} submissions`;

    $('ac-tiles').innerHTML = [
      { label: 'Accepted', value: fmtNum(d.solvedCount), sub: 'unique problems', hot: true },
      { label: 'Acceptance', value: `${acc}%`, sub: `${fmtNum(d.acCount)} AC / ${fmtNum(totalSubs)}` },
      { label: 'Contests', value: fmtNum(d.contestCount), sub: 'rounds entered' },
      { label: 'One-shot AC', value: fmtNum(d.firstTryCount), sub: `of ${fmtNum(d.solvedCount)} solved` }
    ].map(tileHtml).join('');

    const langMax = d.langs.length ? Math.max(...d.langs.map(([, n]) => n)) : 1;
    const langHtml = d.langs.length
      ? `<div class="lang-list">${d.langs.map(([name, n]) => `<div class="lang-row" title="${esc(name)}"><span>${esc(name)}</span><i><b style="width:${Math.max(6, Math.round((n / langMax) * 100))}%"></b></i><strong>${fmtNum(n)}</strong></div>`).join('')}</div>`
      : '<div class="empty-note">No submissions yet</div>';

    $('ac-extra').innerHTML = `
      <div class="extra-card">
        <div class="extra-head"><span>Verdicts</span><span class="extra-hint">${fmtNum(totalSubs)} submissions</span></div>
        ${verdictHtml(d.verdicts)}
      </div>
      <div class="extra-card">
        <div class="extra-head"><span>Languages</span><span class="extra-hint">by submission</span></div>
        ${langHtml}
      </div>`;

    const recentHtml = d.recent.length
      ? `<div class="recent-list">${d.recent.map(s => {
          const [label] = VERDICT_META[s.result] || [s.result || '—', '#94a3b8'];
          const cls = verdictClass(s.result || 'OTHER');
          const dt = new Date(s.epoch_second * 1000);
          return `<div class="recent-row">
            <span class="v v-${cls}">${esc(label)}</span>
            <span class="recent-prob" title="${esc(s.problem_id || '')}">${esc(prettyProblemId(s.problem_id))}</span>
            <span class="recent-lang" title="${esc(s.language || '')}">${esc(s.language || '—')}</span>
            <span class="recent-date">${fmtShort(dt)}</span>
          </div>`;
        }).join('')}</div>`
      : '<div class="empty-note">No submissions yet</div>';
    $('ac-left-extra').hidden = false;
    $('ac-left-extra').innerHTML = `
      <div class="extra-card">
        <div class="extra-head"><span>Recent submissions</span><span class="extra-hint">latest ${d.recent.length} of ${fmtNum(totalSubs)}</span></div>
        ${recentHtml}
      </div>`;

    let histFoot = '';
    if (d.diffStats) {
      histFoot = `<div class="spark-foot"><span>${fmtNum(d.diffStats.count)} with difficulty</span><span>avg ${fmtNum(Math.round(d.diffStats.avg))} · max ${fmtNum(d.diffStats.max)}</span></div>`;
    }
    const histEmpty = !d.hasModels
      ? 'Difficulty data unavailable right now'
      : d.diffBuckets.length ? 'No rated problems solved yet' : 'No difficulty data yet';
    const hist = histHtml(d.diffBuckets, {
      empty: histEmpty,
      aria: `AtCoder solved problems by difficulty, ${d.diffBuckets.map(b => `${b.range}: ${b.count}`).join(', ')}`,
      foot: histFoot
    });

    const levelDonut = donutHtml(d.levels, fmtNum(d.solvedCount), 'solved', `AtCoder solved by task level: ${d.levels.map(x => `${x.short} ${x.count}`).join(', ')}`);

    const solvedHtml = d.solved.length
      ? `<div class="solved-list">${d.solved.map(x => {
          const w = Math.max(7, Math.round((x.attempts / d.maxAttempts) * 100));
          const diffTxt = x.difficulty != null ? ` · diff ${fmtNum(x.difficulty)}` : '';
          const titleTxt = x.title ? ` · ${x.title}` : '';
          return `<div class="solved-row" title="${esc(prettyProblemId(x.id) + titleTxt + diffTxt)} · ${x.attempts} attempt${x.attempts === 1 ? '' : 's'} before first AC">
            <span class="solved-prob">${esc(prettyProblemId(x.id))}</span>
            <span class="try-track"><i style="width:${w}%"></i></span>
            <span class="solved-tries${x.firstTry ? ' first' : ''}">${x.attempts} ${x.attempts === 1 ? 'try' : 'tries'}</span>
          </div>`;
        }).join('')}</div>
        ${avgTries ? `<div class="spark-foot"><span>${fmtNum(d.firstTryCount)} one-shot solve${d.firstTryCount === 1 ? '' : 's'}</span><span>${avgTries.toFixed(1)} tries per problem</span></div>` : ''}`
      : '<div class="empty-note">No accepted problems yet</div>';

    const diffHint = d.diffStats
      ? `avg ${fmtNum(Math.round(d.diffStats.avg))} · max ${fmtNum(d.diffStats.max)}`
      : (d.hasModels ? 'by problem difficulty' : 'models unavailable');

    $('ac-row').innerHTML = `
      <div class="card">
        <div class="card-head"><span class="card-title">Solved by difficulty</span><span class="card-hint">${diffHint}</span></div>
        ${hist}
      </div>
      <div class="card">
        <div class="card-head"><span class="card-title">Task level</span><span class="card-hint">${fmtNum(d.levels.length)} level${d.levels.length === 1 ? '' : 's'}</span></div>
        ${levelDonut}
      </div>
      <div class="card">
        <div class="card-head"><span class="card-title">Solved problems</span><span class="card-hint">tries before first AC</span></div>
        ${solvedHtml}
      </div>`;
  }

  /* ---------- daily chain challenge ---------- */
  function missionIcon(platform) {
    const cls = platform === 'github' ? 'logo-github' : platform === 'codeforces' ? 'logo-codeforces' : 'logo-atcoder';
    return `<span class="mini-logo ${cls}" aria-hidden="true">${LOGOS[platform]}</span>`;
  }

  function updateChain() {
    const t = today();
    const tk = keyOf(t);
    const gh = state.github, cf = state.codeforces, ac = state.atcoder;
    $('mission-date').textContent = t.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

    const missions = [
      (() => {
        const base = { platform: 'github', name: 'GitHub' };
        if (gh.status === 'error') return { ...base, state: 'offline', note: 'Source offline', stateText: 'offline' };
        if (gh.status !== 'ok' || !gh.data) return { ...base, state: 'pending', note: 'Waiting for data', stateText: 'syncing…' };
        const n = gh.data.days.get(tk)?.count || 0;
        return {
          ...base,
          state: n > 0 ? 'done' : 'pending',
          note: n > 0 ? `${fmtNum(n)} contribution${n === 1 ? '' : 's'} today` : 'No contributions yet',
          stateText: n > 0 ? 'linked' : 'pending'
        };
      })(),
      (() => {
        const base = { platform: 'codeforces', name: 'Codeforces' };
        if (cf.status === 'error') return { ...base, state: 'offline', note: 'Source offline', stateText: 'offline' };
        if (cf.status !== 'ok' || !cf.data) return { ...base, state: 'pending', note: 'Waiting for data', stateText: 'syncing…' };
        const e = cf.data.days.get(tk);
        const accepted = e ? e.accepted : 0, sub = e ? e.count : 0;
        if (accepted > 0) return { ...base, state: 'done', note: `${fmtNum(accepted)} accepted today`, stateText: 'linked' };
        return { ...base, state: 'pending', note: sub > 0 ? `${fmtNum(sub)} submitted · no AC yet` : 'No submissions yet', stateText: 'pending' };
      })(),
      (() => {
        const base = { platform: 'atcoder', name: 'AtCoder' };
        if (ac.status === 'error') return { ...base, state: 'offline', note: 'Source offline', stateText: 'offline' };
        if (ac.status !== 'ok' || !ac.data) return { ...base, state: 'pending', note: 'Waiting for data', stateText: 'syncing…' };
        const e = ac.data.days.get(tk);
        const sub = e ? e.count : 0, accepted = e ? e.accepted : 0;
        if (sub > 0) return { ...base, state: 'done', note: `${fmtNum(sub)} submission${sub === 1 ? '' : 's'} today${accepted ? ` · ${fmtNum(accepted)} AC` : ''}`, stateText: 'linked' };
        return { ...base, state: 'pending', note: 'No submissions yet', stateText: 'pending' };
      })()
    ];

    $('mission-list').innerHTML = missions.map(m => `
      <div class="mission-row${m.state === 'done' ? ' done' : ''}${m.state === 'offline' ? ' offline' : ''}">
        ${missionIcon(m.platform)}
        <div class="mission-copy"><b>${m.name}</b><span>${esc(m.note)}</span></div>
        <span class="mission-state"><i class="state-ic"></i>${esc(m.stateText)}</span>
      </div>`).join('');

    const statuses = ['github', 'codeforces', 'atcoder'].map(p => state[p].status);
    const liveCount = statuses.filter(s => s === 'ok').length;
    const offlineCount = statuses.filter(s => s === 'error').length;
    const anyLoading = statuses.some(s => s !== 'ok' && s !== 'error');
    const doneCount = missions.filter(m => m.state === 'done').length;
    let status;
    if (!liveCount) {
      status = anyLoading ? 'Checking today’s links…' : 'All sources are offline right now. Hit retry — the chain restarts the moment one link lands.';
    } else if (doneCount === 3) {
      status = '<b>Full sweep.</b> All three links are locked in for today — now protect the streak.';
    } else if (doneCount > 0) {
      const left = liveCount - doneCount;
      if (anyLoading && left === 0) status = `<b>${doneCount} of ${liveCount}</b> live link${liveCount === 1 ? '' : 's'} secured — syncing the rest…`;
      else if (offlineCount && !anyLoading) status = `<b>${doneCount} of ${liveCount}</b> live link${liveCount === 1 ? '' : 's'} secured today. ${offlineCount} source${offlineCount === 1 ? '' : 's'} offline — retry to restore.`;
      else status = `<b>${doneCount} of ${liveCount}</b> live link${liveCount === 1 ? '' : 's'} secured today. ${left} to go before midnight.`;
    } else {
      status = 'Nothing on the board yet today. One commit or one accepted solution starts the chain.';
      if (anyLoading) status += ' Syncing the rest…';
    }
    $('chain-status').innerHTML = status;

    if (gh.status === 'ok' && gh.data) {
      const { current, longest } = computeStreaks(gh.data.days);
      $('chain-current').textContent = fmtNum(current);
      const atRecord = current > 0 && current === longest;
      $('chain-best').textContent = `personal best ${fmtNum(longest)} ${longest === 1 ? 'day' : 'days'}${atRecord ? ' · at your record' : ''}`;
      const next = MILESTONES.find(m => m > current) || null;
      let progress = 100;
      if (next) {
        const prev = [...MILESTONES].reverse().find(m => m <= current) || 0;
        progress = Math.max(0, Math.min(100, ((current - prev) / (next - prev)) * 100));
        const toGo = next - current;
        $('chain-next').innerHTML = `Next milestone <b>${fmtNum(next)} days</b><br>${toGo} day${toGo === 1 ? '' : 's'} to go`;
      } else {
        $('chain-next').innerHTML = 'Every milestone cleared.<br>You’re in rare air.';
      }
      $('chain-fill').style.width = `${progress.toFixed(1)}%`;
      const prog = $('chain-progress');
      prog.setAttribute('aria-valuenow', String(Math.round(progress)));
      prog.setAttribute('aria-valuetext', `${fmtNum(current)} day streak${next ? `, ${fmtNum(next - current)} days to the ${next}-day milestone` : ''}`);
      $('chain-marks').innerHTML = MILESTONES.map(m => {
        const done = current >= m;
        const isNext = next === m;
        const label = done ? `${fmtNum(m)} ✓` : isNext ? `${fmtNum(m)} · in ${fmtNum(m - current)}d` : `${fmtNum(m)}`;
        return `<span class="mark${done ? ' done' : ''}${isNext ? ' next' : ''}"><i></i>${label}</span>`;
      }).join('');
    } else {
      $('chain-current').textContent = '—';
      $('chain-best').textContent = gh.status === 'error' ? 'GitHub offline' : 'waiting for GitHub…';
      $('chain-next').textContent = 'Streak loads with GitHub data';
      $('chain-fill').style.width = '0%';
      $('chain-progress').setAttribute('aria-valuenow', '0');
      $('chain-progress').removeAttribute('aria-valuetext');
      $('chain-marks').innerHTML = '';
    }

    const dayNum = Math.floor(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / DAY);
    $('chain-quote').textContent = QUOTES[((dayNum % QUOTES.length) + QUOTES.length) % QUOTES.length];
  }

  /* ---------- tooltip ---------- */
  function hideTip() {
    const tip = $('tooltip');
    if (!tip) return;
    tip.classList.remove('show');
    tip.setAttribute('aria-hidden', 'true');
  }

  function showTip(platform, cell) {
    const st = state[platform];
    if (!st || !st.data || !cell || !cell.dataset.k) { hideTip(); return; }
    const k = cell.dataset.k;
    const entry = st.data.days.get(k);
    const count = entry ? entry.count : 0;
    const p = PLATFORMS[platform];
    const dateText = parseKey(k).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    let detail = `${fmtNum(count)} ${p.metric}`;
    if (platform !== 'github' && entry && entry.accepted) detail += ` · ${fmtNum(entry.accepted)} accepted`;
    const tip = $('tooltip');
    tip.style.setProperty('--tip-accent', p.accent);
    tip.innerHTML = `<span class="tip-date">${esc(dateText)}</span><span class="tip-val">${esc(detail)}</span>`;
    tip.setAttribute('aria-hidden', 'false');
    tip.classList.add('show');
    const rect = cell.getBoundingClientRect();
    const tw = tip.offsetWidth || 170;
    const th = tip.offsetHeight || 42;
    let left = rect.left + rect.width / 2;
    left = Math.max(tw / 2 + 8, Math.min(window.innerWidth - tw / 2 - 8, left));
    let top = rect.top;
    let below = false;
    if (top - th - 12 < 4) { below = true; top = rect.bottom; }
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
    tip.style.transform = below ? 'translate(-50%, 14px)' : '';
  }

  /* ---------- wiring & boot ---------- */
  function loadPlatform(platform) {
    const st = state[platform];
    st.req++;
    const req = st.req;
    st.status = 'loading';
    renderLoading(platform);
    setStatus(platform, 'loading', 'syncing…');
    updateChain();
    const loader = platform === 'github' ? loadGithub : platform === 'codeforces' ? loadCodeforces : loadAtcoder;
    loader().then(data => {
      if (req !== st.req) return;
      st.data = data;
      st.status = 'ok';
      const valid = ['12m', 'all', ...yearsFor(data.days)];
      if (!st.range || !valid.includes(st.range)) st.range = defaultRange(data.days);
      renderPlatform(platform);
      updateChain();
    }).catch(err => {
      if (req !== st.req) return;
      st.status = 'error';
      console.error(`[activity:${platform}]`, err);
      renderError(platform, err);
      updateChain();
    }).finally(() => {
      if (req !== st.req) return;
      updateSyncTime();
      updateRefreshState();
    });
  }

  function init() {
    $('refresh').addEventListener('click', () => {
      ['github', 'codeforces', 'atcoder'].forEach(loadPlatform);
    });
    document.querySelectorAll('[data-retry]').forEach(btn => {
      btn.addEventListener('click', () => loadPlatform(btn.dataset.retry));
    });
    ['github', 'codeforces', 'atcoder'].forEach(platform => {
      const grid = $(`${PREFIX[platform]}-grid`);
      const onMove = e => {
        const cell = e.target && e.target.closest ? e.target.closest('.cell[data-k]') : null;
        if (cell) showTip(platform, cell); else hideTip();
      };
      grid.addEventListener('pointermove', onMove);
      grid.addEventListener('pointerdown', onMove);
      grid.addEventListener('pointerleave', hideTip);
    });
    window.addEventListener('scroll', hideTip, true);
    window.addEventListener('resize', hideTip);
    updateChain();
    ['github', 'codeforces', 'atcoder'].forEach(loadPlatform);
  }

  function boot() {
    if (document.documentElement.dataset.unlocked === '1') init();
    else window.addEventListener('observatory:unlock', init, { once: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
