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
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = {
    github: { data: null, range: null, req: 0 },
    codeforces: { data: null, range: null, req: 0 },
    atcoder: { data: null, range: null, req: 0 }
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
    const solvedMap = new Map();
    for (const s of subs) {
      if (!s || !s.creationTimeSeconds) continue;
      const k = keyOf(new Date(s.creationTimeSeconds * 1000));
      const e = days.get(k) || { count: 0, accepted: 0 };
      e.count++;
      const v = s.verdict || 'OTHER';
      verdicts[v] = (verdicts[v] || 0) + 1;
      if (v === 'OK') {
        e.accepted++;
        const p = s.problem || {};
        const pid = `${p.contestId ?? p.problemsetName ?? 'x'}-${p.index ?? '?'}`;
        if (!solvedMap.has(pid)) solvedMap.set(pid, p);
      }
      days.set(k, e);
    }
    const tags = {};
    for (const p of solvedMap.values()) {
      for (const t of (p.tags || [])) tags[t] = (tags[t] || 0) + 1;
    }
    const topTags = Object.entries(tags).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6);
    return { info, rating, subs, days, verdicts, solvedCount: solvedMap.size, topTags };
  }

  async function loadAtcoder() {
    const subs = await fetchJSON('https://kenkoooo.com/atcoder/atcoder-api/v3/user/submissions?user=Bstboy&from_second=0', 22000);
    if (!Array.isArray(subs)) throw new Error('Unexpected response from AtCoder Problems API');
    const days = new Map();
    const verdicts = {};
    const languages = {};
    const solved = new Set();
    const contests = new Set();
    for (const s of subs) {
      if (!s || !s.epoch_second) continue;
      const k = keyOf(new Date(s.epoch_second * 1000));
      const e = days.get(k) || { count: 0, accepted: 0 };
      e.count++;
      const v = s.result || 'OTHER';
      verdicts[v] = (verdicts[v] || 0) + 1;
      if (v === 'AC') {
        e.accepted++;
        if (s.problem_id) solved.add(s.problem_id);
      }
      if (s.contest_id) contests.add(s.contest_id);
      if (s.language) languages[s.language] = (languages[s.language] || 0) + 1;
      days.set(k, e);
    }
    const langs = Object.entries(languages).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const recent = [...subs].sort((a, b) => b.epoch_second - a.epoch_second).slice(0, 4);
    return { subs, days, verdicts, solvedCount: solved.size, contestCount: contests.size, langs, recent, acCount: verdicts.AC || 0 };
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
      setStatus(platform, 'ok', `${fmtNum(st.data.solvedCount)} accepted`);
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
      : '<div class="best-day"><span>No contributions yet</span></div>';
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
          st.range = btn.dataset.range;
          renderPlatform('github');
        });
      });
    } else {
      leftExtra.hidden = true;
      leftExtra.innerHTML = '';
    }
  }

  /* ---------- Codeforces stats ---------- */
  function renderCodeforcesStats() {
    const st = state.codeforces;
    const data = st.data;
    const days = data.days;
    const streaks = computeStreaks(days);
    const rating = Number(data.info.rating) || 0;
    const maxRating = Number(data.info.maxRating) || rating;
    const rankKey = String(data.info.rank || 'unrated').toLowerCase();
    const [rankColor, rankRgb] = RANK_COLORS[rankKey] || ['#9ca3af', '156,163,175'];
    const panel = $('panel-codeforces');
    panel.style.setProperty('--rank', rankColor);
    panel.style.setProperty('--rank-rgb', rankRgb);

    $('cf-headline-value').textContent = rating ? fmtNum(rating) : '—';
    $('cf-headline-unit').innerHTML = `<span class="rank-pill">${esc(rankKey)}</span>`;
    $('cf-headline-sub').textContent = rating
      ? `peak ${fmtNum(maxRating)} · ${data.rating.length} rated contest${data.rating.length === 1 ? '' : 's'}`
      : `${data.rating.length} rated contest${data.rating.length === 1 ? '' : 's'}`;

    $('cf-tiles').innerHTML = [
      { label: 'Solved', value: fmtNum(data.solvedCount), unit: 'problems', sub: 'unique accepted', hot: true },
      { label: 'Contests', value: fmtNum(data.rating.length), unit: 'rated', sub: 'all time' },
      { label: 'Current streak', value: fmtNum(streaks.current), unit: 'days', sub: 'as of today' },
      { label: 'Longest streak', value: fmtNum(streaks.longest), unit: 'days', sub: 'all time' }
    ].map(tileHtml).join('');

    const ok = data.verdicts.OK || 0;
    const totalSubs = data.subs.length;
    const rs = [...data.rating].sort((a, b) => a.ratingUpdateTimeSeconds - b.ratingUpdateTimeSeconds);
    let spark;
    if (rs.length) {
      const xs = rs.map(r => r.ratingUpdateTimeSeconds);
      const ys = rs.map(r => r.newRating);
      const minX = Math.min(...xs), maxX = Math.max(...xs);
      const minY = Math.min(...ys), maxY = Math.max(...ys);
      const px = t => (maxX === minX ? 122 : 10 + ((t - minX) / (maxX - minX)) * 224);
      const py = v => (maxY === minY ? 32 : 55 - ((v - minY) / (maxY - minY)) * 46);
      const pts = rs.map(r => [px(r.ratingUpdateTimeSeconds), py(r.newRating)]);
      const ptStr = pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ');
      const area = `M ${pts[0][0].toFixed(1)} 58 L ${ptStr} L ${pts[pts.length - 1][0].toFixed(1)} 58 Z`;
      const dots = rs.map((r, i) => `<circle cx="${pts[i][0].toFixed(1)}" cy="${pts[i][1].toFixed(1)}" r="3.1" fill="#0b1019" stroke="#5b9dff" stroke-width="2"><title>${esc(r.contestName || 'Contest')} — ${fmtNum(r.newRating)}</title></circle>`).join('');
      spark = `
        <svg class="spark" viewBox="0 0 244 64" role="img" aria-label="Codeforces rating history, peak ${fmtNum(maxRating)}">
          <defs><linearGradient id="cfGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#5b9dff" stop-opacity=".36"/><stop offset="100%" stop-color="#5b9dff" stop-opacity="0"/></linearGradient></defs>
          <line x1="4" y1="58" x2="240" y2="58" stroke="rgba(255,255,255,.08)" stroke-width="1"/>
          <line x1="4" y1="32" x2="240" y2="32" stroke="rgba(255,255,255,.045)" stroke-width="1" stroke-dasharray="3 4"/>
          <path d="${area}" fill="url(#cfGrad)"/>
          <polyline points="${pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}" fill="none" stroke="#5b9dff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          ${dots}
        </svg>
        <div class="spark-foot"><span>${fmtMonthYear(new Date(rs[0].ratingUpdateTimeSeconds * 1000))}</span><span>${rs.length} contest${rs.length === 1 ? '' : 's'}</span></div>`;
    } else {
      spark = '<div class="rating-empty">No rated contests yet</div>';
    }

    $('cf-extra').innerHTML = `
      <div class="extra-card">
        <div class="extra-head"><span>Rating history</span><span class="extra-hint">peak ${fmtNum(maxRating)}</span></div>
        ${spark}
      </div>`;
    $('cf-left-extra').hidden = false;
    $('cf-left-extra').innerHTML = `
      <div class="extra-card">
        <div class="extra-head"><span>Verdicts</span><span class="extra-hint">${fmtNum(ok)} AC / ${fmtNum(totalSubs)} · ${pct(ok, totalSubs)}%</span></div>
        ${verdictHtml(data.verdicts)}
      </div>`;

    const insights = $('cf-insights');
    if (data.topTags.length) {
      insights.hidden = false;
      insights.innerHTML = '<span class="insights-label">Top tags</span>' + data.topTags.map(([tag, n]) => `<span class="chip">${esc(tag)} <b>${fmtNum(n)}</b></span>`).join('');
    } else {
      insights.hidden = true;
      insights.innerHTML = '';
    }
  }

  /* ---------- AtCoder stats ---------- */
  function prettyProblemId(id) {
    return String(id || '').replace(/^([a-z]+)(\d+)_([a-z0-9]+)$/i, (m, c, n, l) => `${c.toUpperCase()}${n} ${l.toUpperCase()}`);
  }

  function renderAtcoderStats() {
    const st = state.atcoder;
    const data = st.data;
    const streaks = computeStreaks(data.days);
    const totalSubs = data.subs.length;
    const acCount = data.acCount;

    $('ac-headline-value').textContent = fmtNum(data.solvedCount);
    $('ac-headline-unit').textContent = 'problems accepted';
    $('ac-headline-sub').textContent = `${fmtNum(acCount)} AC · ${fmtNum(totalSubs)} submissions · ${pct(acCount, totalSubs)}% acceptance`;

    $('ac-tiles').innerHTML = [
      { label: 'Accepted', value: fmtNum(data.solvedCount), unit: 'problems', sub: 'unique AC', hot: true },
      { label: 'Contests', value: fmtNum(data.contestCount), unit: 'entered', sub: 'all time' },
      { label: 'Current streak', value: fmtNum(streaks.current), unit: 'days', sub: 'as of today' },
      { label: 'Longest streak', value: fmtNum(streaks.longest), unit: 'days', sub: 'all time' }
    ].map(tileHtml).join('');

    const maxLang = Math.max(1, ...data.langs.map(([, n]) => n));
    const langHtml = data.langs.length
      ? data.langs.map(([name, n]) => `<div class="lang-row" title="${esc(name)}"><span>${esc(name)}</span><i><b style="width:${Math.max(6, Math.round((n / maxLang) * 100))}%"></b></i><strong>${fmtNum(n)}</strong></div>`).join('')
      : '<div class="rating-empty">No submissions yet</div>';
    $('ac-extra').innerHTML = `
      <div class="extra-card">
        <div class="extra-head"><span>Verdicts</span><span class="extra-hint">${fmtNum(acCount)} AC / ${fmtNum(totalSubs)} · ${pct(acCount, totalSubs)}%</span></div>
        ${verdictHtml(data.verdicts)}
      </div>
      <div class="extra-card">
        <div class="extra-head"><span>Languages</span><span class="extra-hint">${data.langs.length} used</span></div>
        <div class="lang-list">${langHtml}</div>
      </div>`;

    const leftExtra = $('ac-left-extra');
    if (data.recent.length) {
      leftExtra.hidden = false;
      const rows = data.recent.map(s => {
        const v = s.result || 'OTHER';
        const label = (VERDICT_META[v] || [v])[0];
        const d = new Date(s.epoch_second * 1000);
        const date = `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
        return `<div class="recent-row"><i class="v v-${verdictClass(v)}">${esc(label)}</i><span class="recent-prob">${esc(prettyProblemId(s.problem_id))}</span><span class="recent-lang" title="${esc(s.language || '')}">${esc(s.language || '—')}</span><span class="recent-date">${date}</span></div>`;
      }).join('');
      leftExtra.innerHTML = `
        <div class="extra-card">
          <div class="extra-head"><span>Recent submissions</span><span class="extra-hint">latest ${data.recent.length}</span></div>
          <div class="recent-list">${rows}</div>
        </div>`;
    } else {
      leftExtra.hidden = true;
      leftExtra.innerHTML = '';
    }
  }

  /* ---------- tooltip ---------- */
  function showTip(cell, platform) {
    const k = cell.dataset.k;
    const st = state[platform];
    if (!k || !st || !st.data) { hideTip(); return; }
    const e = st.data.days.get(k);
    const d = parseKey(k);
    const date = `${WEEKDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
    let line;
    if (platform === 'github') line = e && e.count ? `${fmtNum(e.count)} contribution${e.count === 1 ? '' : 's'}` : 'No contributions';
    else if (platform === 'codeforces') line = e && e.count ? `${fmtNum(e.count)} submission${e.count === 1 ? '' : 's'} · ${fmtNum(e.accepted || 0)} accepted` : 'No submissions';
    else line = e && e.count ? `${fmtNum(e.count)} submission${e.count === 1 ? '' : 's'} · ${fmtNum(e.accepted || 0)} AC` : 'No submissions';
    const tip = $('tooltip');
    tip.style.setProperty('--tip-accent', PLATFORMS[platform].accent);
    tip.innerHTML = `<span class="tip-date">${date}</span><span class="tip-val">${line}</span>`;
    tip.classList.add('show');
    tip.setAttribute('aria-hidden', 'false');
    const r = cell.getBoundingClientRect();
    const tr = tip.getBoundingClientRect();
    const left = Math.max(tr.width / 2 + 8, Math.min(window.innerWidth - tr.width / 2 - 8, r.left + r.width / 2));
    const top = Math.max(tr.height + 12, r.top - 8);
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  }

  function hideTip() {
    const tip = $('tooltip');
    if (!tip) return;
    tip.classList.remove('show');
    tip.setAttribute('aria-hidden', 'true');
  }

  /* ---------- orchestration ---------- */
  async function loadPlatform(platform) {
    const st = state[platform];
    const req = ++st.req;
    renderLoading(platform);
    setStatus(platform, 'loading', 'syncing…');
    try {
      const data = platform === 'github' ? await loadGithub() : platform === 'codeforces' ? await loadCodeforces() : await loadAtcoder();
      if (req !== st.req) return;
      const hadRange = st.range && st.data;
      st.data = data;
      if (!hadRange || !yearsFor(data.days).includes(st.range) && !['12m', 'all'].includes(st.range)) {
        st.range = defaultRange(data.days);
      }
      renderPlatform(platform);
    } catch (err) {
      if (req !== st.req) return;
      console.error(`[activity:${platform}]`, err);
      renderError(platform, err);
    } finally {
      if (req === st.req) {
        updateSyncTime();
        updateRefreshState();
      }
    }
  }

  function refreshAll() {
    ['github', 'codeforces', 'atcoder'].forEach(loadPlatform);
  }

  function init() {
    $('refresh').addEventListener('click', refreshAll);
    document.querySelectorAll('.retry-btn').forEach(btn => {
      btn.addEventListener('click', () => loadPlatform(btn.dataset.retry));
    });
    document.querySelectorAll('.hm-scroll').forEach(scroll => {
      scroll.addEventListener('scroll', hideTip, { passive: true });
    });
    document.addEventListener('mouseover', e => {
      const cell = e.target.closest ? e.target.closest('.hm-grid .cell') : null;
      if (!cell) return;
      const grid = cell.closest('.hm-grid');
      if (grid) showTip(cell, grid.dataset.platform);
    });
    document.addEventListener('mouseout', e => {
      const cell = e.target.closest ? e.target.closest('.hm-grid .cell') : null;
      if (!cell) return;
      const to = e.relatedTarget;
      if (!to || !cell.contains(to)) hideTip();
    });
    document.addEventListener('pointerdown', e => {
      const cell = e.target.closest ? e.target.closest('.hm-grid .cell') : null;
      if (cell) {
        const grid = cell.closest('.hm-grid');
        if (grid) showTip(cell, grid.dataset.platform);
      } else {
        hideTip();
      }
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') hideTip(); });
    window.addEventListener('resize', hideTip);
    refreshAll();
  }

  init();
})();
