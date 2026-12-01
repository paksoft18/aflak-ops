/* Aflak Operations – offline PWA. All data lives in this phone's browser storage (localStorage). */
(function () {
  'use strict';
  const DATA = window.AFLAK_DATA;
  const DEMO = sessionStorage.getItem('aflak-demo') === '1';
  const KEY = DEMO ? 'aflak-ops-demo' : 'aflak-ops-v1';
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const num = (v) => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };
  const has = (v) => v !== '' && v != null && !isNaN(parseFloat(v));
  const aed = (n) => 'AED ' + Math.round(n).toLocaleString('en-US');
  const kfmt = (n) => Math.abs(n) >= 10000 ? (n / 1000).toFixed(0) + 'k' : Math.abs(n) >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(Math.round(n));
  const pctTxt = (p) => p == null || !isFinite(p) ? '–' : Math.round(p * 100) + '%';
  const sum = (a) => a.reduce((x, y) => x + y, 0);

  // ---------- dates (local time) ----------
  const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const todayStr = () => ymd(new Date());
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
  const nice = (s) => parse(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const short = (s) => parse(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
  const monthKey = (s) => s.slice(0, 7);
  const monthName = (s) => parse(s).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const weekStart = (s) => { const d = parse(s); const wd = (d.getDay() + 6) % 7; return addDays(s, -wd); }; // Monday
  const range = (a, b) => { const out = []; for (let x = a; x <= b; x = addDays(x, 1)) out.push(x); return out; };
  const nowHM = () => { const n = new Date(); return String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); };

  const allTasks = (cl) => cl.sections.flatMap(s => s.tasks);

  // ---------- state ----------
  function fresh() {
    return {
      settings: { manager: 'Arsalan', ownerPhone: '', salesTarget: '', reviewTarget: '', postGoal: '4', foodCostTarget: '35' },
      checks: {}, recurring: {}, licences: defaultLicences(),
      temps: [], waste: [], complaints: [],
      stock: DATA.stockItems.map(([name, cat, unit]) => ({ id: uid(), name, cat, unit, par: '', reorder: '', count: '', counted: '' })),
      sales: {}, staff: [], attendance: {}, scores: {},
      expenses: [], deals: DATA.defaultDeals.map(([name, price]) => ({ id: uid(), name, price })), dealSales: {},
      bookings: [], social: {}, socialTargets: {}, posts: [], todos: [], reportSent: {}
    };
  }
  function defaultLicences() {
    return ['Trade licence', 'Food establishment permit', 'Civil Defence / fire certificate', 'Pest control contract',
      'Gas safety certificate', 'Signboard permit', 'Tenancy contract', 'Delivery app agreement', 'Insurance']
      .map(n => ({ id: uid(), name: n, expiry: '' }));
  }
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { S = null; }
  if (!S) S = DEMO ? demoData() : fresh();
  const F = fresh();
  const fill = () => { for (const k in F) if (S[k] == null) S[k] = F[k]; for (const k in F.settings) if (S.settings[k] == null) S.settings[k] = F.settings[k]; };
  fill();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Could not save – storage full?'); } };

  let D = todayStr();
  let tab = 'home';
  const sub = { home: 'today', checks: 'opening', logs: 'temps', team: 'attendance', money: 'sales', growth: 'numbers' };
  let period = '30';
  let stockEdit = false;
  let draftTopic = '';

  // ---------- computations ----------
  function checkPct(date, cl) {
    const st = (S.checks[date] || {})[cl.id] || {};
    const tasks = allTasks(cl); const marked = tasks.filter(t => st[t[0]]).length;
    if (!marked) return null;
    const na = tasks.filter(t => st[t[0]] === 'na').length;
    const done = tasks.filter(t => st[t[0]] === 'done').length;
    return done / Math.max(1, tasks.length - na);
  }
  const tempType = (id) => DATA.tempTypes.find(t => t.id === id);
  const tempOk = (t) => { const ty = tempType(t.type); return ty && num(t.reading) >= ty.min && num(t.reading) <= ty.max; };
  const CH = [['dinein', 'Dine-in'], ['takeaway', 'Takeaway'], ['whatsapp', 'WhatsApp / phone'], ['talabat', 'Talabat'], ['keeta', 'Keeta'], ['otherapps', 'Other apps']];
  const salesTotal = (s) => s ? sum(CH.map(([k]) => num(s[k]))) : 0;
  function stockStatus(it) {
    if (!has(it.count)) return null;
    if (has(it.reorder) && num(it.count) <= num(it.reorder)) return 'order';
    if (has(it.par) && num(it.count) < num(it.par)) return 'low';
    return 'ok';
  }
  const orderQty = (it) => has(it.par) && has(it.count) ? Math.max(0, num(it.par) - num(it.count)) : null;
  function expiryState(dateStr) {
    if (!dateStr) return null;
    const left = daysBetween(todayStr(), dateStr);
    return { left, st: left < 0 ? 'bad' : left <= 30 ? 'warn' : 'ok', txt: left < 0 ? 'EXPIRED' : left <= 30 ? left + ' days left' : 'OK' };
  }
  function recurringState(r) {
    const last = S.recurring[r[0]];
    if (!last) return { st: 'grey', txt: 'Not started' };
    const due = addDays(last, r[3]); const left = daysBetween(todayStr(), due);
    return left < 0 ? { st: 'bad', txt: 'OVERDUE', due } : left <= 3 ? { st: 'warn', txt: 'Due ' + short(due), due } : { st: 'ok', txt: 'Next ' + short(due), due };
  }
  const expCat = (id) => DATA.expenseCats.find(c => c.id === id) || { name: 'Other', food: false };
  const expensesIn = (days) => { const set = new Set(days); return S.expenses.filter(e => set.has(e.date)); };

  // social series: merges growth snapshots + Google review counts typed in Sales
  function series(metric) {
    const pts = {};
    Object.entries(S.social).forEach(([d, v]) => { if (has(v[metric])) pts[d] = num(v[metric]); });
    if (metric === 'gReviews') Object.entries(S.sales).forEach(([d, v]) => { if (has(v.reviews)) pts[d] = num(v.reviews); });
    return Object.keys(pts).sort().map(d => [d, pts[d]]);
  }
  const valueAt = (ser, date) => { let v = null; for (const [d, x] of ser) { if (d <= date) v = x; else break; } return v; };
  function prevReviewCount(date) {
    const ser = series('gReviews').filter(([d]) => d < date);
    return ser.length ? ser[ser.length - 1][1] : null;
  }

  // period stats for analytics
  function stats(days) {
    const o = { sales: 0, bills: 0, guests: 0, ch: {}, daysRec: 0, wa: 0, apps: 0, cashDiff: 0 };
    CH.forEach(([k]) => o.ch[k] = 0);
    days.forEach(d => {
      const s = S.sales[d]; if (!s) return; const t = salesTotal(s);
      if (t > 0) o.daysRec++;
      o.sales += t; o.bills += num(s.bills); o.guests += num(s.guests);
      CH.forEach(([k]) => o.ch[k] += num(s[k]));
      if (has(s.cashExpected) && has(s.cashCounted)) o.cashDiff += num(s.cashCounted) - num(s.cashExpected);
    });
    o.wa = o.ch.whatsapp; o.apps = o.ch.talabat + o.ch.keeta + o.ch.otherapps;
    o.avgBill = o.bills ? o.sales / o.bills : null;
    o.perDay = o.daysRec ? o.sales / o.daysRec : null;
    const ex = expensesIn(days);
    o.exp = sum(ex.map(e => num(e.amount)));
    o.food = sum(ex.filter(e => expCat(e.cat).food).map(e => num(e.amount)));
    o.foodPct = o.sales ? o.food / o.sales : null;
    o.profit = o.sales - o.exp;
    const set = new Set(days);
    o.waste = sum(S.waste.filter(w => set.has(w.date)).map(w => num(w.cost)));
    o.compl = S.complaints.filter(c => set.has(c.date)).length;
    const cps = days.map(d => { const v = DATA.checklists.map(cl => checkPct(d, cl)).filter(x => x != null); return v.length ? sum(v) / v.length : null; }).filter(x => x != null);
    o.checks = cps.length ? sum(cps) / cps.length : null;
    let att = 0, attP = 0; days.forEach(d => Object.values(S.attendance[d] || {}).forEach(v => { if (v === 'P' || v === 'L' || v === 'A') { att++; if (v === 'P') attP++; } }));
    o.onTime = att ? attP / att : null;
    const rv = series('gReviews'); const a = valueAt(rv, addDays(days[0], -1)), b = valueAt(rv, days[days.length - 1]);
    o.newReviews = a != null && b != null ? b - a : null;
    o.posts = S.posts.filter(p => set.has(p.date)).length;
    o.deals = {}; days.forEach(d => Object.entries(S.dealSales[d] || {}).forEach(([id, n]) => o.deals[id] = (o.deals[id] || 0) + num(n)));
    return o;
  }
  function periodDays() {
    if (period === 'month') return range(monthKey(D) + '-01', D);
    const n = +period; return range(addDays(D, -(n - 1)), D);
  }
  function prevDays(days) { const n = days.length; return range(addDays(days[0], -n), addDays(days[0], -1)); }

  // ---------- daily routine ----------
  function routine(date) {
    const cl = (id) => checkPct(date, DATA.checklists.find(c => c.id === id));
    const temps = S.temps.filter(t => t.date === date && (t.type === 'fridge' || t.type === 'freezer'));
    const am = temps.some(t => t.time < '15:00'), pm = temps.some(t => t.time >= '15:00');
    const at = S.attendance[date] || {};
    const attDone = S.staff.length ? S.staff.every(p => at[p.id]) : null;
    const stockDone = S.stock.some(i => i.counted === date);
    const sale = salesTotal(S.sales[date]) > 0;
    const p = (v) => v == null ? 0 : v;
    return [
      { t: 'Opening checklist', st: p(cl('opening')) >= .9 ? 'done' : cl('opening') != null ? 'part' : 'todo', info: pctTxt(cl('opening')), go: 'checks:opening', when: 'Morning' },
      { t: 'Morning fridge & freezer temps', st: am ? 'done' : 'todo', go: 'logs:temps', when: 'Morning' },
      { t: 'Staff attendance', st: attDone == null ? 'todo' : attDone ? 'done' : Object.keys(at).length ? 'part' : 'todo', go: 'team:attendance', when: 'Morning' },
      { t: 'Kitchen checklist', st: p(cl('kitchen')) >= .9 ? 'done' : cl('kitchen') != null ? 'part' : 'todo', info: pctTxt(cl('kitchen')), go: 'checks:kitchen', when: 'All day' },
      { t: 'Stock count & order', st: stockDone ? 'done' : 'todo', go: 'stock', when: 'Afternoon' },
      { t: 'Service standards', st: p(cl('service')) >= .9 ? 'done' : cl('service') != null ? 'part' : 'todo', info: pctTxt(cl('service')), go: 'checks:service', when: 'Lunch & dinner' },
      { t: 'Evening fridge & freezer temps', st: pm ? 'done' : 'todo', go: 'logs:temps', when: 'Closing' },
      { t: "Enter today's sales", st: sale ? 'done' : 'todo', go: 'money:sales', when: 'Closing' },
      { t: 'Closing checklist', st: p(cl('closing')) >= .9 ? 'done' : cl('closing') != null ? 'part' : 'todo', info: pctTxt(cl('closing')), go: 'checks:closing', when: 'Closing' },
      { t: 'Send report on WhatsApp', st: S.reportSent[date] ? 'done' : 'todo', act: 'report', when: 'Closing' }
    ];
  }

  function alerts() {
    const a = [];
    S.temps.filter(x => x.date === D && !tempOk(x)).forEach(x => a.push(['bad', '🌡️', `${x.unit} at ${x.reading}°C – ${(tempType(x.type) || {}).rule}${x.action ? ' · Action: ' + x.action : ' · No action written'}`, 'logs:temps']));
    const ord = S.stock.filter(i => stockStatus(i) === 'order');
    if (ord.length) a.push(['bad', '📦', `${ord.length} stock item${ord.length > 1 ? 's' : ''} to order: ${ord.slice(0, 4).map(i => i.name).join(', ')}${ord.length > 4 ? '…' : ''}`, 'stock']);
    const open = S.complaints.filter(c => !c.resolved);
    if (open.length) a.push(['bad', '😟', `${open.length} complaint${open.length > 1 ? 's' : ''} not resolved yet`, 'logs:complaints']);
    const bk = S.bookings.filter(b => b.date === D && b.status !== 'Cancelled' && b.status !== 'Done');
    if (bk.length) a.push(['warn', '📅', `${bk.length} booking${bk.length > 1 ? 's' : ''} / order${bk.length > 1 ? 's' : ''} today: ${bk.map(b => (b.time ? b.time + ' ' : '') + b.name).join(', ')}`, 'money:bookings']);
    S.staff.forEach(p => {
      [['Health card', p.health], ['Visa / EID', p.visa]].forEach(([n, d]) => { const e = expiryState(d); if (e && e.st !== 'ok') a.push([e.st, '🪪', `${p.name}: ${n} ${e.txt}`, 'team:staff']); });
    });
    S.licences.forEach(l => { const e = expiryState(l.expiry); if (e && e.st !== 'ok') a.push([e.st, '📄', `${l.name}: ${e.txt}`, 'checks:weekly']); });
    const over = DATA.recurring.filter(r => recurringState(r).st === 'bad');
    if (over.length) a.push(['warn', '🧽', `${over.length} weekly/monthly job${over.length > 1 ? 's' : ''} overdue`, 'checks:weekly']);
    const s = S.sales[D];
    if (s && has(s.cashExpected) && has(s.cashCounted) && Math.abs(num(s.cashCounted) - num(s.cashExpected)) > 20)
      a.push(['bad', '💵', `Cash difference ${aed(num(s.cashCounted) - num(s.cashExpected))}`, 'money:sales']);
    const ws = weekStart(D); const postsWk = S.posts.filter(p => p.date >= ws && p.date <= addDays(ws, 6)).length; const goal = num(S.settings.postGoal);
    if (goal && daysBetween(ws, D) >= 3 && postsWk < goal) a.push(['warn', '📣', `${postsWk} of ${goal} social posts this week – post one today (see Growth → Ideas)`, 'growth:ideas']);
    const lastSnap = Object.keys(S.social).sort().pop();
    if (!lastSnap || daysBetween(lastSnap, D) > 7) a.push(['warn', '📈', 'Update social numbers (followers, ratings) – weekly', 'growth:numbers']);
    return a;
  }

  // ---------- charts (inline SVG / HTML) ----------
  function bars(points, opt = {}) {
    // points: [{l, v, hi}]
    const W = 340, H = opt.h || 150, padB = 20, padT = 14, n = points.length || 1;
    const max = Math.max(1, ...points.map(p => p.v));
    const bw = W / n; const gap = Math.min(4, bw * .25);
    const avg = points.length ? sum(points.map(p => p.v)) / points.filter(p => p.v > 0).length : 0;
    const y = (v) => padT + (H - padB - padT) * (1 - v / max);
    const every = Math.ceil(n / (opt.labels || 10));
    let g = '';
    points.forEach((p, i) => {
      const x = i * bw + gap / 2, h = (H - padB - padT) * (p.v / max);
      g += `<rect x="${x.toFixed(1)}" y="${y(p.v).toFixed(1)}" width="${Math.max(1, bw - gap).toFixed(1)}" height="${Math.max(0, h).toFixed(1)}" rx="2" fill="${p.hi ? '#C8102E' : (opt.color || '#1F1A1A')}" opacity="${p.v ? 1 : .15}"><title>${esc(p.l)}: ${esc(opt.money ? aed(p.v) : p.v)}</title></rect>`;
      if (i % every === 0 || n <= 10) g += `<text x="${(x + (bw - gap) / 2).toFixed(1)}" y="${H - 6}" font-size="9" text-anchor="middle" fill="#6b6464">${esc(p.l)}</text>`;
      if (opt.values && p.v) g += `<text x="${(x + (bw - gap) / 2).toFixed(1)}" y="${(y(p.v) - 3).toFixed(1)}" font-size="9" text-anchor="middle" fill="#1F1A1A" font-weight="700">${esc(opt.money ? kfmt(p.v) : p.v)}</text>`;
    });
    if (opt.avg && isFinite(avg) && avg > 0) g += `<line x1="0" x2="${W}" y1="${y(avg).toFixed(1)}" y2="${y(avg).toFixed(1)}" stroke="#F4C430" stroke-width="2" stroke-dasharray="5 4"/><text x="${W - 2}" y="${(y(avg) - 4).toFixed(1)}" font-size="9" text-anchor="end" fill="#8a6100" font-weight="700">avg ${esc(opt.money ? kfmt(avg) : Math.round(avg))}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img">${g}</svg>`;
  }
  function hbars(list, opt = {}) {
    // list: [[label, value]]
    const max = Math.max(1, ...list.map(x => x[1])); const tot = sum(list.map(x => x[1]));
    if (!list.length || !tot) return '<p class="muted">No data yet.</p>';
    return list.map(([l, v], i) => `<div class="hb"><div class="hbl"><span>${esc(l)}</span><b>${opt.money ? aed(v) : esc(v)}${opt.share ? ` <span class="muted">${pctTxt(v / tot)}</span>` : ''}</b></div>
      <div class="hbt"><i style="width:${(v / max * 100).toFixed(1)}%;background:${i === 0 && opt.hiFirst !== false ? '#C8102E' : '#1F1A1A'}"></i></div></div>`).join('');
  }
  function spark(ser) {
    if (ser.length < 2) return '';
    const W = 110, H = 30; const vs = ser.map(x => x[1]); const mn = Math.min(...vs), mx = Math.max(...vs);
    const pts = vs.map((v, i) => `${(i / (vs.length - 1) * W).toFixed(1)},${(H - 3 - (mx === mn ? .5 : (v - mn) / (mx - mn)) * (H - 6)).toFixed(1)}`).join(' ');
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><polyline points="${pts}" fill="none" stroke="#2E8B3A" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  }
  function delta(cur, prev, opt = {}) {
    if (cur == null || prev == null || !isFinite(cur) || !isFinite(prev)) return '';
    if (opt.abs) { const d = cur - prev; if (!d || (opt.pts && Math.round(Math.abs(d) * 100) === 0) || (!opt.pts && +Math.abs(d).toFixed(opt.dec || 0) === 0)) return '<span class="chip grey">=</span>'; const good = opt.lowerBetter ? d < 0 : d > 0; return `<span class="chip ${good ? 'ok' : 'bad'}">${d > 0 ? '▲' : '▼'} ${opt.pts ? Math.abs(Math.round(d * 100)) + ' pts' : Math.abs(+d.toFixed(opt.dec || 0))}</span>`; }
    if (!prev) return '';
    const p = (cur - prev) / Math.abs(prev); if (Math.abs(p) < .005) return '<span class="chip grey">=</span>';
    const good = opt.lowerBetter ? p < 0 : p > 0;
    return `<span class="chip ${good ? 'ok' : 'bad'}">${p > 0 ? '▲' : '▼'} ${Math.abs(Math.round(p * 100))}%</span>`;
  }

  // ---------- rendering ----------
  function render() {
    const dl = $('#dateLabel'); dl.textContent = D === todayStr() ? 'Today · ' + short(D) : nice(D);
    dl.classList.toggle('past', D !== todayStr());
    document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    $('#demoBar').classList.toggle('hidden', !DEMO);
    const v = $('#view');
    v.innerHTML = ({ home: viewHome, checks: viewChecks, logs: viewLogs, stock: viewStock, money: viewMoney, growth: viewGrowth, team: viewTeam })[tab]();
  }
  const seg = (group, items) => `<div class="seg">${items.map(([k, n]) => `<button class="${sub[group] === k ? 'on' : ''}" data-sub="${group}:${k}">${n}</button>`).join('')}</div>`;

  // ----- HOME -----
  function viewHome() {
    const top = seg('home', [['today', '☀️ Today'], ['insights', '📊 Insights']]);
    return top + (sub.home === 'insights' ? viewInsights() : viewToday());
  }
  function viewToday() {
    const st = S.settings; const r = routine(D); const done = r.filter(x => x.st === 'done').length;
    const next = r.find(x => x.st !== 'done');
    const al = alerts();
    const sToday = S.sales[D];
    const ms = stats(range(monthKey(D) + '-01', D)); const target = num(st.salesTarget);
    const up = S.bookings.filter(b => b.date >= D && b.date <= addDays(D, 7) && b.status !== 'Cancelled' && b.status !== 'Done').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const todos = S.todos.filter(t => !t.done || t.doneOn === D);
    return `
      <h2>Assalam-o-Alaikum${st.manager ? ', ' + esc(st.manager) : ''} 👋</h2>
      <div class="card">
        <div class="spread"><b>Today's routine</b><span class="chip ${done === r.length ? 'ok' : 'warn'}">${done}/${r.length} done</span></div>
        <div class="bar"><i style="width:${Math.round(done / r.length * 100)}%"></i></div>
        ${next ? `<button class="btn red block" style="margin-top:12px" ${next.act ? `data-act="${next.act}"` : `data-go="${next.go}"`}>Next: ${esc(next.t)} →</button>` : '<div class="alert ok" style="margin-top:10px"><span>🎉</span><span>Everything done for today. Shabash!</span></div>'}
        <div style="margin-top:8px">${r.map(x => `<div class="rt ${x.st}" ${x.act ? `data-act="${x.act}"` : `data-go="${x.go}"`}>
          <span class="rtb">${x.st === 'done' ? '✓' : x.st === 'part' ? '◐' : ''}</span><span class="rtt">${esc(x.t)}${x.info && x.st !== 'done' && x.info !== '–' ? ` <span class="muted small">${x.info}</span>` : ''}</span><span class="muted small">${x.when}</span></div>`).join('')}</div>
      </div>
      <h3>Needs attention</h3>
      ${al.length ? al.map(([s, ic, t, go]) => `<div class="alert ${s}" data-go="${go}"><span>${ic}</span><span>${esc(t)}</span></div>`).join('')
        : '<div class="alert ok"><span>✅</span><span>All clear. Nothing needs attention right now.</span></div>'}
      <h3>${D === todayStr() ? 'Today' : nice(D)}</h3>
      <div class="grid2">
        <div class="stat" data-go="money:sales"><div class="v money">${sToday && salesTotal(sToday) ? aed(salesTotal(sToday)) : '–'}</div><div class="l">Sales</div></div>
        <div class="stat" data-go="money:sales"><div class="v money">${sToday && num(sToday.bills) ? aed(salesTotal(sToday) / num(sToday.bills)) : '–'}</div><div class="l">Average bill</div></div>
      </div>
      <div class="card" style="margin-top:12px">
        <div class="spread"><div><div class="muted">${esc(monthName(D))} sales</div><div class="total money">${aed(ms.sales)}</div></div>
        <div class="muted" style="text-align:right">${target ? 'Target ' + aed(target) + '<br><b>' + pctTxt(ms.sales / target) + '</b>' : '<a href="#" data-act="settings">Set a target</a>'}</div></div>
        ${target ? `<div class="bar"><i style="width:${Math.min(100, Math.round(ms.sales / target * 100))}%"></i></div>` : ''}
        <div class="grid3" style="margin-top:10px">
          <div><div class="muted small">Avg / day</div><b class="money">${ms.perDay ? aed(ms.perDay) : '–'}</b></div>
          <div><div class="muted small">Food cost</div><b>${pctTxt(ms.foodPct)}</b></div>
          <div><div class="muted small">New reviews</div><b>${ms.newReviews != null ? ms.newReviews : '–'}</b></div>
        </div>
        <button class="btn ghost block" data-sub="home:insights" style="margin-top:10px">📊 See full insights</button>
      </div>
      <h3>Bookings & orders (next 7 days)</h3>
      <div class="card">${up.length ? up.map(bookingItem).join('') : '<p class="muted">No upcoming bookings.</p>'}
        <button class="btn sm ghost" data-act="addbooking" style="margin-top:6px">+ Add booking / catering order</button></div>
      <h3>To-do</h3>
      <div class="card">
        <div class="row"><input class="i" id="todoTxt" placeholder="e.g. Call gas supplier, fix fridge 2 door" style="flex:1;min-width:0"><button class="btn red" data-act="addtodo">Add</button></div>
        ${todos.length ? todos.map(t => `<div class="item"><label class="row" style="flex:1;cursor:pointer"><input type="checkbox" data-todo="${esc(t.id)}" ${t.done ? 'checked' : ''}> <span style="${t.done ? 'text-decoration:line-through;color:var(--muted)' : ''}">${esc(t.text)}</span></label><button class="del" data-del="todos:${esc(t.id)}">✕</button></div>`).join('') : '<p class="muted" style="margin-bottom:0">Nothing on the list.</p>'}
      </div>
      <button class="btn wa block" data-act="report">📲 Send ${D === todayStr() ? "today's" : "this day's"} report on WhatsApp</button>
      <div class="row" style="margin-top:10px">
        <button class="btn ghost" data-act="settings">⚙️ Settings & backup</button>
        <button class="btn ghost" data-act="help">❓ How to use</button>
      </div>
      <p class="muted small" style="margin-top:14px">${DEMO ? 'Demo mode – sample data only.' : 'Data is saved on this phone only. Make a backup every week (Settings → Download backup).'}</p>`;
  }

  // ----- INSIGHTS -----
  function viewInsights() {
    const days = periodDays(); const prev = prevDays(days);
    const a = stats(days), b = stats(prev);
    const pseg = `<div class="seg">${[['7', 'Last 7 days'], ['30', 'Last 30 days'], ['month', 'This month']].map(([k, n]) => `<button class="${period === k ? 'on' : ''}" data-period="${k}">${n}</button>`).join('')}</div>`;
    const kpi = (label, val, d) => `<div class="stat"><div class="l">${label}</div><div class="v money" style="font-size:19px">${val}</div><div style="margin-top:4px">${d || ''}</div></div>`;
    const fcT = num(S.settings.foodCostTarget) / 100 || .35;
    // daily chart
    const dpts = days.map(d => ({ l: String(parse(d).getDate()), v: salesTotal(S.sales[d]), hi: d === D }));
    // weekday averages over last 8 weeks
    const wkDays = range(addDays(D, -55), D); const wd = [0, 0, 0, 0, 0, 0, 0], wc = [0, 0, 0, 0, 0, 0, 0];
    wkDays.forEach(d => { const t = salesTotal(S.sales[d]); if (t > 0) { const i = (parse(d).getDay() + 6) % 7; wd[i] += t; wc[i]++; } });
    const wavg = wd.map((t, i) => wc[i] ? t / wc[i] : 0); const best = wavg.indexOf(Math.max(...wavg)); const worst = wavg.indexOf(Math.min(...wavg.filter(x => x > 0)));
    const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const ch = CH.map(([k, n]) => [n, a.ch[k]]).filter(x => x[1] > 0).sort((x, y) => y[1] - x[1]);
    const excat = {}; expensesIn(days).forEach(e => { const n = expCat(e.cat).name; excat[n] = (excat[n] || 0) + num(e.amount); });
    const exl = Object.entries(excat).sort((x, y) => y[1] - x[1]);
    const dl = Object.entries(a.deals).map(([id, n]) => { const dd = S.deals.find(x => x.id === id); return dd ? [dd.name, n, n * num(dd.price)] : null; }).filter(Boolean).sort((x, y) => y[2] - x[2]);
    const cty = {}; S.complaints.filter(c => days.includes(c.date)).forEach(c => cty[c.type] = (cty[c.type] || 0) + 1);
    const wr = {}; S.waste.filter(w => days.includes(w.date)).forEach(w => wr[w.reason] = (wr[w.reason] || 0) + num(w.cost));
    const clc = DATA.checklists.map(cl => { const v = days.map(d => checkPct(d, cl)).filter(x => x != null); return [cl.title, v.length ? Math.round(sum(v) / v.length * 100) : 0]; });
    // insights text
    const tips = [];
    if (a.sales && b.sales) tips.push([a.sales >= b.sales ? 'ok' : 'bad', `Sales are ${a.sales >= b.sales ? 'up' : 'down'} ${Math.abs(Math.round((a.sales - b.sales) / b.sales * 100))}% compared with the previous ${days.length} days.`]);
    if (wc[best]) tips.push(['ok', `Best day is ${WD[best]} (avg ${aed(wavg[best])}).${wavg[worst] && worst !== best ? ` Slowest is ${WD[worst]} (avg ${aed(wavg[worst])}) – try a ${WD[worst]} special or lunch deal.` : ''}`]);
    if (a.foodPct != null && a.sales) tips.push([a.foodPct <= fcT ? 'ok' : 'bad', `Food cost is ${pctTxt(a.foodPct)} of sales (target ${pctTxt(fcT)}).${a.foodPct > fcT ? ' Check portions, waste and supplier prices.' : ''}`]);
    if (a.sales && a.apps / a.sales > .4) tips.push(['warn', `Delivery apps are ${pctTxt(a.apps / a.sales)} of sales. Apps take a big commission – push WhatsApp orders with a QR / flyer in every app bag.`]);
    if (a.avgBill && b.avgBill) { const ch2 = (a.avgBill - b.avgBill) / b.avgBill; tips.push([ch2 >= -0.02 ? 'ok' : 'warn', `Average bill ${aed(a.avgBill)}${Math.abs(ch2) < 0.02 ? ' (steady)' : ` (${ch2 > 0 ? 'up' : 'down'} ${Math.abs(Math.round(ch2 * 100))}%)`}. Offer naan, a drink and dessert at every table to lift it.`]); }
    if (dl.length) tips.push(['ok', `Biggest earner: ${dl[0][0]} – ${dl[0][1]} sold, ${aed(dl[0][2])}.${dl.length > 2 ? ` Weakest: ${dl[dl.length - 1][0]} (${aed(dl[dl.length - 1][2])}) – promote it or drop it.` : ''}`]);
    if (Object.keys(wr).length) { const w = Object.entries(wr).sort((x, y) => y[1] - x[1])[0]; tips.push(['warn', `Most waste comes from "${w[0]}" (${aed(w[1])}).`]); }
    if (Object.keys(cty).length) { const c = Object.entries(cty).sort((x, y) => y[1] - x[1])[0]; tips.push(['warn', `Most common complaint: ${c[0]} (${c[1]}x). Fix this first.`]); }
    if (a.checks != null) tips.push([a.checks >= .9 ? 'ok' : 'bad', `Checklists are ${pctTxt(a.checks)} complete on average${a.checks < .9 ? ' – aim for 90%+' : ''}.`]);
    if (a.newReviews != null) tips.push([a.newReviews >= 10 ? 'ok' : 'warn', `${a.newReviews} new Google reviews in this period.${a.newReviews < 10 ? ' Ask every happy table to scan the QR card.' : ''}`]);
    return pseg + `
      <p class="hint">${short(days[0])} – ${short(days[days.length - 1])} compared with the ${days.length} days before.</p>
      <div class="grid2">
        ${kpi('Sales', aed(a.sales), delta(a.sales, b.sales))}
        ${kpi('Average per day', a.perDay ? aed(a.perDay) : '–', delta(a.perDay, b.perDay))}
        ${kpi('Bills / orders', a.bills || '–', delta(a.bills, b.bills))}
        ${kpi('Average bill', a.avgBill ? aed(a.avgBill) : '–', delta(a.avgBill, b.avgBill))}
        ${kpi('Expenses', aed(a.exp), delta(a.exp, b.exp, { lowerBetter: true }))}
        ${kpi('Estimated profit', a.exp ? aed(a.profit) : '–', a.exp && b.exp ? delta(a.profit, b.profit) : '')}
        ${kpi('Food cost %', pctTxt(a.foodPct), delta(a.foodPct, b.foodPct, { abs: true, pts: true, lowerBetter: true }))}
        ${kpi('Waste', aed(a.waste), delta(a.waste, b.waste, { lowerBetter: true }))}
        ${kpi('Complaints', a.compl, delta(a.compl, b.compl, { abs: true, lowerBetter: true }))}
        ${kpi('Checklists done', pctTxt(a.checks), delta(a.checks, b.checks, { abs: true, pts: true }))}
        ${kpi('Staff on time', pctTxt(a.onTime), delta(a.onTime, b.onTime, { abs: true, pts: true }))}
        ${kpi('New Google reviews', a.newReviews != null ? a.newReviews : '–', delta(a.newReviews, b.newReviews, { abs: true }))}
      </div>
      <h3>What the numbers say</h3>
      ${tips.length ? tips.map(([s, t]) => `<div class="alert ${s}"><span>${s === 'ok' ? '👍' : s === 'bad' ? '⚠️' : '💡'}</span><span>${esc(t)}</span></div>`).join('') : '<p class="muted">Enter a few days of sales to see insights.</p>'}
      <div class="card"><b>Daily sales</b><div class="muted small">Red = selected day · dashed line = average</div>${bars(dpts, { money: true, avg: true, labels: 10 })}</div>
      <div class="card"><b>Average sales by day of week</b><div class="muted small">Last 8 weeks</div>${bars(WD.map((l, i) => ({ l, v: Math.round(wavg[i]), hi: i === best && wc[i] })), { money: true, values: true, h: 140 })}</div>
      <div class="card"><b>Where sales come from</b>${hbars(ch, { money: true, share: true })}</div>
      <div class="card"><b>Deals by revenue</b><div class="muted small">From the deal counters (Money → Deals)</div>${hbars(dl.map(x => [x[0] + ' (' + x[1] + ')', x[2]]), { money: true, share: true })}</div>
      <div class="card"><div class="spread"><b>Expenses by type</b><b class="money">${aed(a.exp)}</b></div>${hbars(exl, { money: true, share: true })}</div>
      <div class="card"><b>Checklist completion (average)</b>${hbars(clc.map(([l, v]) => [l + ' %', v]), { hiFirst: false })}</div>
      <div class="card"><b>Complaints by type</b>${hbars(Object.entries(cty).sort((x, y) => y[1] - x[1]))}</div>
      <div class="card"><b>Waste by reason</b>${hbars(Object.entries(wr).sort((x, y) => y[1] - x[1]), { money: true })}</div>
      <div class="card"><b>Staff punctuality</b>${staffPunctuality(days)}</div>`;
  }
  function staffPunctuality(days) {
    if (!S.staff.length) return '<p class="muted">Add staff in Team.</p>';
    return `<table class="t"><tr><th>Name</th><th class="r">On time</th><th class="r">Late</th><th class="r">Absent</th></tr>${S.staff.map(p => {
      let P = 0, L = 0, A = 0; days.forEach(d => { const v = (S.attendance[d] || {})[p.id]; if (v === 'P') P++; if (v === 'L') L++; if (v === 'A') A++; });
      return `<tr><td>${esc(p.name)}</td><td class="r">${P + L + A ? pctTxt(P / (P + L + A)) : '–'}</td><td class="r">${L}</td><td class="r" style="color:${A ? 'var(--red)' : 'inherit'}">${A}</td></tr>`; }).join('')}</table>`;
  }

  // ----- CHECKS -----
  function viewChecks() {
    const cur = sub.checks;
    const segs = `<div class="seg">${DATA.checklists.map(cl => { const p = checkPct(D, cl); return `<button class="${cur === cl.id ? 'on' : ''}" data-sub="checks:${cl.id}">${cl.title}${p != null ? `<span class="pct">${pctTxt(p)}</span>` : ''}</button>`; }).join('')}<button class="${cur === 'weekly' ? 'on' : ''}" data-sub="checks:weekly">Weekly & licences</button></div>`;
    if (cur === 'weekly') return segs + viewWeekly();
    const cl = DATA.checklists.find(c => c.id === cur);
    const st = (S.checks[D] || {})[cl.id] || {};
    const p = checkPct(D, cl);
    return `${segs}
      <div class="card"><div class="spread"><div><b>${esc(cl.fullTitle)}</b><div class="muted">${esc(cl.intro)}</div></div><div class="total">${pctTxt(p)}</div></div>
      <div class="bar ${p != null && p < .9 ? 'red' : ''}"><i style="width:${Math.round((p || 0) * 100)}%"></i></div></div>
      <p class="hint">Tap a task: <b>✓ done</b> → <b>✗ not done</b> → <b>N/A</b> → clear. "All ✓" ticks a whole section.</p>
      ${cl.sections.map((sec, si) => `<div class="secname spread"><span>${esc(sec.name)}</span><button class="allbtn" data-allsec="${cl.id}:${si}">All ✓</button></div>` + sec.tasks.map(([id, text, who]) => {
        const s = st[id] || '';
        return `<div class="task ${s}" data-task="${cl.id}:${id}"><div class="t">${esc(text)}<br><span class="who">${esc(who)}</span></div>
          <div class="state">${s === 'done' ? '✓' : s === 'no' ? '✗' : s === 'na' ? 'N/A' : ''}</div></div>`;
      }).join('')).join('')}`;
  }
  function viewWeekly() {
    return `<div class="card"><b>Weekly, monthly & quarterly jobs</b><div class="muted">Tap "Done" when a job is finished – the app works out when it is due again.</div>
      ${DATA.recurring.map(r => { const s = recurringState(r); return `<div class="item"><div class="main"><div class="name">${esc(r[1])}</div>
        <div class="muted small">${r[2]}${S.recurring[r[0]] ? ' · last done ' + nice(S.recurring[r[0]]) : ''}</div></div>
        <span class="chip ${s.st}">${s.txt}</span><button class="btn sm" data-act="recdone" data-id="${r[0]}">Done</button></div>`; }).join('')}</div>
      <div class="card"><b>Licences, permits & contracts</b><div class="muted">Enter expiry dates – you'll get a warning 30 days before.</div>
      ${S.licences.map(l => { const e = expiryState(l.expiry); return `<div class="item"><div class="main"><div class="name">${esc(l.name)}</div>
        <input class="i" type="date" value="${esc(l.expiry)}" data-lic="${esc(l.id)}" style="margin-top:6px;max-width:200px"></div>
        ${e ? `<span class="chip ${e.st}">${e.txt}</span>` : '<span class="chip grey">Add date</span>'}</div>`; }).join('')}
      <button class="btn sm ghost" data-act="addlic" style="margin-top:8px">+ Add document</button></div>`;
  }

  // ----- LOGS -----
  function viewLogs() {
    const cur = sub.logs;
    const segs = seg('logs', [['temps', 'Temperature'], ['waste', 'Waste'], ['complaints', 'Complaints']]);
    let body = '';
    if (cur === 'temps') {
      const list = S.temps.filter(t => t.date === D).sort((a, b) => a.time.localeCompare(b.time));
      const units = [...new Set(S.temps.map(t => t.unit))].slice(-20);
      const lastUnits = [...new Set(S.temps.filter(t => t.type === 'fridge' || t.type === 'freezer').map(t => t.type + '|' + t.unit))].slice(-6);
      body = `${lastUnits.length ? `<div class="card"><b>Quick log</b><div class="muted small">Tap a unit, type the reading.</div><div class="row" style="margin-top:8px">${lastUnits.map(u => { const [ty, un] = u.split('|'); return `<button class="btn sm ghost" data-quick="${esc(ty)}|${esc(un)}">${esc(un)}</button>`; }).join('')}</div></div>` : ''}
        <div class="card"><b>Add a reading</b>
        <label class="f">What are you checking?</label>
        <select class="i" id="tType">${DATA.tempTypes.map(t => `<option value="${t.id}">${t.name} (${t.rule})</option>`).join('')}</select>
        <label class="f">Unit or food</label><input class="i" id="tUnit" list="unitList" placeholder="e.g. Fridge 1, Freezer, Chicken karahi">
        <datalist id="unitList">${units.map(u => `<option value="${esc(u)}">`).join('')}</datalist>
        <div class="grid2"><div><label class="f">Reading °C</label><input class="i" id="tRead" type="number" inputmode="decimal" step="0.1"></div>
        <div><label class="f">Initials</label><input class="i" id="tBy" maxlength="5"></div></div>
        <label class="f">Action taken (only if not OK)</label><input class="i" id="tAct" placeholder="e.g. Moved food to Fridge 2, re-checked">
        <button class="btn red block" data-act="addtemp" style="margin-top:12px">Save reading</button></div>
        <div class="card"><b>Readings for ${nice(D)}</b>
        ${list.length ? list.map(t => { const ok = tempOk(t); return `<div class="item"><div class="main"><div class="name">${esc(t.unit)} · ${esc(t.reading)}°C</div>
          <div class="muted small">${esc(t.time)} · ${esc((tempType(t.type) || {}).name)}${t.by ? ' · ' + esc(t.by) : ''}${t.action ? '<br>Action: ' + esc(t.action) : ''}</div></div>
          <span class="chip ${ok ? 'ok' : 'bad'}">${ok ? 'OK' : 'ACTION'}</span><button class="del" data-del="temps:${esc(t.id)}">✕</button></div>`; }).join('')
          : '<p class="muted">No readings yet. Log every fridge and freezer at opening and closing.</p>'}</div>
        <div class="card"><b>If a reading is not OK</b><ul class="muted small" style="padding-left:18px;margin:6px 0 0">${DATA.tempActions.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
    } else if (cur === 'waste') {
      const list = S.waste.filter(w => w.date === D);
      const mt = sum(S.waste.filter(w => monthKey(w.date) === monthKey(D)).map(w => num(w.cost)));
      body = `<div class="card"><b>Log something thrown away</b>
        <label class="f">Item</label><input class="i" id="wItem" placeholder="e.g. Daal, naan dough, chicken">
        <div class="grid2"><div><label class="f">Quantity</label><input class="i" id="wQty" placeholder="e.g. 2 kg"></div>
        <div><label class="f">Cost (AED, estimate)</label><input class="i" id="wCost" type="number" inputmode="decimal"></div></div>
        <label class="f">Reason</label><select class="i" id="wReason">${DATA.wasteReasons.map(r => `<option>${r}</option>`).join('')}</select>
        <label class="f">How to avoid next time</label><input class="i" id="wFix" placeholder="e.g. Make half batch on weekdays">
        <button class="btn red block" data-act="addwaste" style="margin-top:12px">Save</button></div>
        <div class="card"><div class="spread"><b>${nice(D)}</b><span class="muted">Month: <b class="money">${aed(mt)}</b></span></div>
        ${list.length ? list.map(w => `<div class="item"><div class="main"><div class="name">${esc(w.item)} · ${esc(w.qty)}</div>
          <div class="muted small">${esc(w.reason)}${w.fix ? ' · ' + esc(w.fix) : ''}</div></div><b class="money">${aed(num(w.cost))}</b><button class="del" data-del="waste:${esc(w.id)}">✕</button></div>`).join('')
          : '<p class="muted">Nothing logged for this day.</p>'}</div>`;
    } else {
      const open = S.complaints.filter(c => !c.resolved);
      const recent = S.complaints.filter(c => c.resolved).slice(-15).reverse();
      body = `<div class="card"><b>Log a complaint or feedback</b>
        <div class="grid2"><div><label class="f">Channel</label><select class="i" id="cCh">${DATA.channels.map(r => `<option>${r}</option>`).join('')}</select></div>
        <div><label class="f">Type</label><select class="i" id="cType">${DATA.complaintTypes.map(r => `<option>${r}</option>`).join('')}</select></div></div>
        <label class="f">Guest / table / order no.</label><input class="i" id="cWho">
        <label class="f">What went wrong</label><textarea class="i" id="cWhat" rows="2"></textarea>
        <label class="f">What we did</label><textarea class="i" id="cDid" rows="2" placeholder="e.g. Replaced dish, said sorry, removed from bill"></textarea>
        <label class="row" style="margin-top:10px"><input type="checkbox" id="cRes"> Resolved</label>
        <button class="btn red block" data-act="addcompl" style="margin-top:12px">Save</button></div>
        <div class="card"><b>Not resolved (${open.length})</b>
        ${open.length ? open.map(complItem).join('') : '<p class="muted">None 🎉</p>'}</div>
        <div class="card"><b>Recently resolved</b>${recent.length ? recent.map(complItem).join('') : '<p class="muted">None yet.</p>'}</div>`;
    }
    return segs + body;
  }
  function complItem(c) {
    return `<div class="item"><div class="main"><div class="name">${esc(c.type)} · ${esc(c.channel)}</div>
      <div class="muted small">${nice(c.date)}${c.who ? ' · ' + esc(c.who) : ''}<br>${esc(c.what)}${c.did ? '<br><b>Done:</b> ' + esc(c.did) : ''}</div></div>
      ${c.resolved ? '<span class="chip ok">Resolved</span>' : `<button class="btn sm" data-act="resolve" data-id="${esc(c.id)}">Mark resolved</button>`}
      <button class="del" data-del="complaints:${esc(c.id)}">✕</button></div>`;
  }

  // ----- STOCK -----
  function viewStock() {
    const cats = [...new Set(S.stock.map(i => i.cat))];
    const ord = S.stock.filter(i => stockStatus(i) === 'order' || stockStatus(i) === 'low');
    return `<div class="card"><b>Stock count</b><div class="muted">Type what you have now. Set a <b>par</b> (how much you need until the next delivery) and a <b>reorder</b> level once.</div>
        <div class="row" style="margin-top:10px">
          <button class="btn wa sm" data-act="sharestock">📲 Share order list (${ord.length})</button>
          <button class="btn sm ${stockEdit ? 'red' : 'ghost'}" data-act="stockedit">${stockEdit ? '✓ Finish editing' : '✏️ Edit par levels'}</button>
          <button class="btn sm ghost" data-act="additem">+ Item</button>
        </div></div>
      ${cats.map(cat => `<div class="secname">${esc(cat)}</div><div class="card" style="padding:4px 12px">
        ${S.stock.filter(i => i.cat === cat).map(it => {
          const s = stockStatus(it); const q = orderQty(it);
          const chip = s === 'order' ? '<span class="chip bad">ORDER</span>' : s === 'low' ? '<span class="chip warn">Low</span>' : s === 'ok' ? '<span class="chip ok">OK</span>' : '<span class="chip grey">–</span>';
          return stockEdit ? `<div class="stockrow" style="grid-template-columns:1fr 64px 64px 30px">
              <div><div class="name">${esc(it.name)}</div><div class="par">${esc(it.unit)}</div></div>
              <input type="number" inputmode="decimal" placeholder="par" value="${esc(it.par)}" data-stock="${esc(it.id)}:par">
              <input type="number" inputmode="decimal" placeholder="reorder" value="${esc(it.reorder)}" data-stock="${esc(it.id)}:reorder">
              <button class="del" data-del="stock:${esc(it.id)}">✕</button></div>`
            : `<div class="stockrow"><div><div class="name">${esc(it.name)}</div>
              <div class="par">${has(it.par) ? 'par ' + esc(it.par) + ' ' + esc(it.unit) : esc(it.unit) + ' · no par set'}${q ? ' · <b>buy ' + q + '</b>' : ''}${it.counted ? ' · ' + short(it.counted) : ''}</div></div>
              <input type="number" inputmode="decimal" placeholder="count" value="${esc(it.count)}" data-stock="${esc(it.id)}:count">${chip}</div>`;
        }).join('')}</div>`).join('')}
      ${stockEdit ? '<p class="hint">Par = full level. Reorder = when it falls to this, ORDER shows.</p>' : ''}`;
  }

  // ----- MONEY -----
  function viewMoney() {
    const segs = seg('money', [['sales', '💰 Sales'], ['expenses', '🧾 Expenses'], ['deals', '🍛 Deals sold'], ['bookings', '📅 Bookings']]);
    return segs + ({ sales: viewSales, expenses: viewExpenses, deals: viewDeals, bookings: viewBookings })[sub.money]();
  }
  function viewSales() {
    const s = S.sales[D] || {};
    const total = salesTotal(s); const avg = num(s.bills) ? total / num(s.bills) : null;
    const diff = has(s.cashExpected) && has(s.cashCounted) ? num(s.cashCounted) - num(s.cashExpected) : null;
    const prev = prevReviewCount(D); const newRev = has(s.reviews) && prev != null ? num(s.reviews) - prev : null;
    const fld = (k, label, ph = '') => `<div><label class="f">${label}</label><input class="i money" type="number" inputmode="decimal" data-sale="${k}" value="${esc(s[k])}" placeholder="${ph}"></div>`;
    const mk = monthKey(D); const days = Object.keys(S.sales).filter(k => monthKey(k) === mk).sort();
    const ms = stats(range(mk + '-01', D));
    const dealRev = sum(Object.entries(S.dealSales[D] || {}).map(([id, n]) => { const d = S.deals.find(x => x.id === id); return d ? num(d.price) * num(n) : 0; }));
    return `<div class="card"><div class="spread"><b>Sales for ${nice(D)}</b><div class="total money">${aed(total)}</div></div>
        <div class="grid2">${CH.map(([k, n]) => fld(k, n + ' (AED)')).join('')}</div>
        <h3>Bills & guests</h3>
        <div class="grid2">${fld('bills', 'Total bills / orders')}${fld('guests', 'Dine-in guests')}</div>
        <p class="muted">Average bill: <b class="money">${avg != null ? aed(avg) : '–'}</b>${dealRev ? ` · Deals counted: <b class="money">${aed(dealRev)}</b>` : ''}</p>
        <h3>Cash check</h3>
        <div class="grid2">${fld('cashExpected', 'Cash expected (POS)')}${fld('cashCounted', 'Cash counted')}</div>
        <p class="muted">Difference: <b class="money" style="color:${diff != null && Math.abs(diff) > 20 ? 'var(--red)' : 'inherit'}">${diff != null ? aed(diff) : '–'}</b></p>
        <h3>Growth</h3>
        <div class="grid2">${fld('reviews', 'Google reviews (total on profile)')}${fld('waContacts', 'WhatsApp contacts added')}</div>
        <p class="muted">New reviews today: <b>${newRev != null ? newRev : '–'}</b></p>
        <label class="f">Notes (weather, events, problems)</label><textarea class="i" rows="2" data-sale="notes">${esc(s.notes || '')}</textarea>
      </div>
      <div class="card"><div class="spread"><b>${esc(monthName(D))}</b><b class="money">${aed(ms.sales)}</b></div>
        <table class="t"><tr><th>Day</th><th class="r">Sales</th><th class="r">Bills</th><th class="r">Avg</th></tr>
        ${days.filter(k => salesTotal(S.sales[k]) > 0).map(k => { const x = S.sales[k]; const t = salesTotal(x);
          return `<tr data-goto="${esc(k)}" style="cursor:pointer"><td>${nice(k)}</td><td class="r money">${aed(t)}</td><td class="r">${num(x.bills) || '–'}</td><td class="r money">${num(x.bills) ? aed(t / num(x.bills)) : '–'}</td></tr>`; }).join('') || '<tr><td colspan="4" class="muted">No sales entered this month yet.</td></tr>'}
        </table></div>`;
  }
  function viewExpenses() {
    const list = S.expenses.filter(e => e.date === D);
    const mdays = range(monthKey(D) + '-01', D); const ms = stats(mdays);
    const bycat = {}; expensesIn(mdays).forEach(e => { const n = expCat(e.cat).name; bycat[n] = (bycat[n] || 0) + num(e.amount); });
    const sup = [...new Set(S.expenses.map(e => e.what).filter(Boolean))].slice(-25);
    return `<div class="card"><b>Add a purchase or expense</b>
        <label class="f">Type</label><select class="i" id="eCat">${DATA.expenseCats.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}</select>
        <label class="f">Supplier / what for</label><input class="i" id="eWhat" list="supList" placeholder="e.g. Butcher – mutton 15 kg"><datalist id="supList">${sup.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
        <div class="grid2"><div><label class="f">Amount (AED)</label><input class="i" id="eAmt" type="number" inputmode="decimal"></div>
        <div><label class="f">Paid by</label><select class="i" id="ePay"><option>Cash</option><option>Card / bank</option><option>Credit (pay later)</option></select></div></div>
        <button class="btn red block" data-act="addexp" style="margin-top:12px">Save</button></div>
      <div class="card"><div class="spread"><b>${nice(D)}</b><b class="money">${aed(sum(list.map(e => num(e.amount))))}</b></div>
        ${list.length ? list.map(e => `<div class="item"><div class="main"><div class="name">${esc(expCat(e.cat).name)}</div><div class="muted small">${esc(e.what)}${e.pay ? ' · ' + esc(e.pay) : ''}</div></div>
          <b class="money">${aed(num(e.amount))}</b><button class="del" data-del="expenses:${esc(e.id)}">✕</button></div>`).join('') : '<p class="muted">No expenses for this day.</p>'}</div>
      <div class="card"><b>${esc(monthName(D))} so far</b>
        <div class="grid3" style="margin:8px 0 10px">
          <div><div class="muted small">Sales</div><b class="money">${aed(ms.sales)}</b></div>
          <div><div class="muted small">Expenses</div><b class="money">${aed(ms.exp)}</b></div>
          <div><div class="muted small">Est. profit</div><b class="money" style="color:${ms.profit < 0 ? 'var(--red)' : 'var(--green)'}">${aed(ms.profit)}</b></div>
        </div>
        <p class="muted small">Food cost: <b>${pctTxt(ms.foodPct)}</b> of sales (target ${esc(S.settings.foodCostTarget || 35)}%). Add rent and salaries here too for a true profit.</p>
        ${hbars(Object.entries(bycat).sort((a, b) => b[1] - a[1]), { money: true, share: true })}</div>`;
  }
  function viewDeals() {
    const ds = S.dealSales[D] || {};
    const tot = sum(S.deals.map(d => num(ds[d.id]) * num(d.price)));
    return `<div class="card"><div class="spread"><div><b>Deals sold · ${nice(D)}</b><div class="muted small">Tap + every time one is sold. Shows which offers work best.</div></div><div class="total money">${aed(tot)}</div></div></div>
      <div class="card" style="padding:4px 12px">${S.deals.map(d => `<div class="item"><div class="main"><div class="name">${esc(d.name)}</div><div class="muted small">${aed(num(d.price))}</div></div>
        <div class="counter"><button data-deal="${esc(d.id)}:-1">−</button><b>${num(ds[d.id])}</b><button data-deal="${esc(d.id)}:1" class="plus">+</button></div></div>`).join('')}</div>
      <div class="row"><button class="btn sm ghost" data-act="adddeal">+ Add deal / item</button><button class="btn sm ghost" data-act="editdeals">✏️ Edit prices</button></div>`;
  }
  function bookingItem(b) {
    const st = b.status || 'Confirmed';
    return `<div class="item"><div class="main"><div class="name">${esc(b.name)} · ${esc(b.type)}</div>
      <div class="muted small">${nice(b.date)}${b.time ? ' · ' + esc(b.time) : ''}${b.guests ? ' · ' + esc(b.guests) + ' people' : ''}${b.total ? ' · ' + aed(num(b.total)) : ''}${num(b.advance) ? ' (advance ' + aed(num(b.advance)) + ')' : ''}${b.details ? '<br>' + esc(b.details) : ''}</div>
      <div class="row" style="margin-top:6px">${b.phone ? `<button class="btn sm wa" data-act="bkwa" data-id="${esc(b.id)}">WhatsApp</button>` : ''}
      ${st === 'Confirmed' ? `<button class="btn sm ghost" data-act="bkdone" data-id="${esc(b.id)}">Mark done</button><button class="btn sm ghost" data-act="bkcancel" data-id="${esc(b.id)}">Cancel</button>` : ''}</div></div>
      <span class="chip ${st === 'Done' ? 'ok' : st === 'Cancelled' ? 'grey' : 'warn'}">${esc(st)}</span><button class="del" data-del="bookings:${esc(b.id)}">✕</button></div>`;
  }
  function viewBookings() {
    const up = S.bookings.filter(b => b.date >= D && (b.status || 'Confirmed') === 'Confirmed').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const past = S.bookings.filter(b => !(b.date >= D && (b.status || 'Confirmed') === 'Confirmed')).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15);
    const mk = monthKey(D); const cat = S.bookings.filter(b => monthKey(b.date) === mk && b.status !== 'Cancelled');
    return `<button class="btn red block" data-act="addbooking">+ New booking / catering order</button>
      <div class="card" style="margin-top:12px"><div class="spread"><b>Upcoming (${up.length})</b><span class="muted small">${esc(monthName(D))}: ${cat.length} bookings · ${aed(sum(cat.map(b => num(b.total))))}</span></div>
      ${up.length ? up.map(bookingItem).join('') : '<p class="muted">No upcoming bookings.</p>'}</div>
      <div class="card"><b>Past & cancelled</b>${past.length ? past.map(bookingItem).join('') : '<p class="muted">None yet.</p>'}</div>`;
  }

  // ----- GROWTH -----
  function viewGrowth() {
    const segs = seg('growth', [['numbers', '📈 Numbers'], ['content', '🎬 Posts'], ['ideas', '💡 Ideas']]);
    return segs + ({ numbers: viewSocialNumbers, content: viewContent, ideas: viewIdeas })[sub.growth]();
  }
  function viewSocialNumbers() {
    const snap = S.social[D] || {};
    const cards = DATA.socialMetrics.map(m => {
      const ser = series(m.id); const cur = ser.length ? ser[ser.length - 1][1] : null;
      const v7 = valueAt(ser, addDays(D, -7)), v30 = valueAt(ser, addDays(D, -30));
      const tgt = S.socialTargets[m.id];
      const fmt = (x) => x == null ? '–' : (m.dec ? (+x).toFixed(m.dec) : Math.round(x).toLocaleString('en-US'));
      const prog = has(tgt) && cur != null ? Math.min(1, cur / num(tgt)) : null;
      return `<div class="card soc"><div class="spread"><div><div class="muted small">${m.icon} ${esc(m.name)}</div><div class="v">${fmt(cur)}</div></div>${spark(ser.slice(-12))}</div>
        <div class="row small" style="margin-top:4px">${cur != null && v7 != null ? `<span>7 days: ${delta(cur, v7, { abs: true, dec: m.dec })}</span>` : ''}${cur != null && v30 != null ? `<span>30 days: ${delta(cur, v30, { abs: true, dec: m.dec })}</span>` : ''}</div>
        ${prog != null ? `<div class="muted small" style="margin-top:6px">Target ${fmt(tgt)} · ${pctTxt(prog)}</div><div class="bar"><i style="width:${Math.round(prog * 100)}%"></i></div>` : ''}</div>`;
    }).join('');
    return `<div class="card"><b>Update numbers for ${nice(D)}</b><div class="muted small">Once a week (e.g. every Monday). Copy the numbers from each app. Leave blank what you don't use.</div>
        <div class="grid2">${DATA.socialMetrics.map(m => { const ser = series(m.id); const last = ser.length ? ser[ser.length - 1][1] : '';
          return `<div><label class="f">${m.icon} ${esc(m.name)}</label><input class="i" type="number" inputmode="decimal" step="${m.dec ? '0.1' : '1'}" data-social="${m.id}" value="${esc(snap[m.id])}" placeholder="${esc(last === '' ? '' : 'last: ' + last)}"></div>`; }).join('')}</div>
        <button class="btn sm ghost" data-act="soctargets" style="margin-top:10px">🎯 Set growth targets</button></div>
      <div class="grid2c">${cards}</div>`;
  }
  function viewContent() {
    const ws = weekStart(D); const we = addDays(ws, 6);
    const wk = S.posts.filter(p => p.date >= ws && p.date <= we); const goal = num(S.settings.postGoal) || 4;
    let streak = 0; for (let i = 1; i <= 52; i++) { const s0 = addDays(ws, -7 * i); const c = S.posts.filter(p => p.date >= s0 && p.date <= addDays(s0, 6)).length; if (c >= goal) streak++; else break; }
    if (wk.length >= goal) streak++;
    const recent = S.posts.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20);
    const top = S.posts.filter(p => has(p.views)).sort((a, b) => num(b.views) - num(a.views)).slice(0, 5);
    const byPlat = {}; S.posts.filter(p => daysBetween(p.date, D) <= 30 && p.date <= D).forEach(p => { byPlat[p.platform] = (byPlat[p.platform] || 0) + num(p.views); });
    const weeks = []; for (let i = 7; i >= 0; i--) { const s0 = addDays(ws, -7 * i); weeks.push({ l: short(s0), v: S.posts.filter(p => p.date >= s0 && p.date <= addDays(s0, 6)).length, hi: i === 0 }); }
    return `<div class="card"><div class="spread"><div><b>This week's posts</b><div class="muted small">${short(ws)} – ${short(we)} · goal ${goal}</div></div><div class="total">${wk.length}/${goal}</div></div>
        <div class="bar ${wk.length < goal ? 'red' : ''}"><i style="width:${Math.min(100, Math.round(wk.length / goal * 100))}%"></i></div>
        <p class="muted small" style="margin-bottom:0">🔥 Streak: <b>${streak}</b> week${streak === 1 ? '' : 's'} in a row hitting the goal</p></div>
      <div class="card"><b>Log a post</b>
        <div class="grid2"><div><label class="f">Platform</label><select class="i" id="pPlat">${DATA.platforms.map(p => `<option>${p}</option>`).join('')}</select></div>
        <div><label class="f">Type</label><select class="i" id="pType">${DATA.postTypes.map(p => `<option>${p}</option>`).join('')}</select></div></div>
        <label class="f">What was it about?</label><input class="i" id="pTopic" value="${esc(draftTopic)}" placeholder="e.g. Karahi sizzle reel">
        <div class="grid2"><div><label class="f">Views (update later)</label><input class="i" id="pViews" type="number" inputmode="numeric"></div>
        <div><label class="f">Likes + comments</label><input class="i" id="pLikes" type="number" inputmode="numeric"></div></div>
        <button class="btn red block" data-act="addpost" style="margin-top:12px">Save post</button></div>
      <div class="card"><b>Posts per week</b>${bars(weeks, { values: true, h: 120 })}</div>
      ${top.length ? `<div class="card"><b>🏆 Top posts by views</b><div class="muted small">Make more posts like these.</div>${top.map(p => `<div class="item"><div class="main"><div class="name">${esc(p.topic || p.type)}</div><div class="muted small">${esc(p.platform)} · ${esc(p.type)} · ${short(p.date)}</div></div><b>${num(p.views).toLocaleString('en-US')} views</b></div>`).join('')}</div>` : ''}
      ${Object.keys(byPlat).length ? `<div class="card"><b>Views by platform (30 days)</b>${hbars(Object.entries(byPlat).sort((a, b) => b[1] - a[1]), { share: true })}</div>` : ''}
      <div class="card"><b>Recent posts</b><div class="muted small">Tap "Update" a few days later to add views & likes.</div>
        ${recent.length ? recent.map(p => `<div class="item"><div class="main"><div class="name">${esc(p.topic || p.type)}</div><div class="muted small">${esc(p.platform)} · ${esc(p.type)} · ${short(p.date)}${has(p.views) ? ' · ' + num(p.views).toLocaleString('en-US') + ' views' : ''}${has(p.likes) ? ' · ' + num(p.likes) + ' likes' : ''}</div></div>
          <button class="btn sm ghost" data-act="postupd" data-id="${esc(p.id)}">Update</button><button class="del" data-del="posts:${esc(p.id)}">✕</button></div>`).join('') : '<p class="muted">No posts logged yet.</p>'}</div>`;
  }
  function viewIdeas() {
    const used = new Set(S.posts.map(p => (p.topic || '').toLowerCase()));
    return `<div class="card"><b>Content idea bank</b><div class="muted small">Short vertical videos of food being made get the most reach. Film on a phone, natural sound, 10–20 seconds.</div>
        <button class="btn red block" data-act="randidea" style="margin-top:10px">🎲 Give me an idea for today</button></div>
      <div class="card" style="padding:4px 12px">${DATA.contentIdeas.map((t, i) => { const title = t.split(':')[0]; return `<div class="item"><div class="main"><div class="name">${esc(title)}</div><div class="muted small">${esc(t.slice(title.length + 1).trim())}</div></div>
        ${used.has(title.toLowerCase()) ? '<span class="chip ok">Done</span>' : ''}<button class="btn sm ghost" data-idea="${i}">Use</button></div>`; }).join('')}</div>
      <div class="card"><b>Growth tips</b><ul class="muted small" style="padding-left:18px;margin:6px 0 0">
        <li>Reply to every Google review within a day – it helps ranking and trust.</li>
        <li>Ask happy tables to scan the review QR card. Never offer a discount or freebie for a review (Google bans it).</li>
        <li>Post Google Business updates weekly (specials, photos) – people searching "karahi near me" see them.</li>
        <li>Paid or free-food collaborations with influencers need the creator to hold a UAE advertiser permit.</li>
        <li>Only add people to WhatsApp broadcast lists who agree – they must save your number to receive broadcasts.</li></ul></div>`;
  }

  // ----- TEAM -----
  function viewTeam() {
    const cur = sub.team;
    const segs = seg('team', [['attendance', 'Attendance'], ['staff', 'Staff & documents'], ['scores', 'Monthly scores']]);
    if (!S.staff.length && cur !== 'staff') return segs + `<div class="card"><p>No staff added yet.</p><button class="btn red" data-act="addstaff">+ Add staff member</button></div>`;
    let body = '';
    if (cur === 'attendance') {
      const at = S.attendance[D] || {};
      const c = (k) => Object.values(at).filter(v => v === k).length;
      body = `<div class="card"><div class="spread"><b>Attendance · ${nice(D)}</b><span class="muted">P ${c('P')} · L ${c('L')} · A ${c('A')}</span></div>
        <p class="hint">P present · L late · A absent · OFF day off · SICK</p>
        <button class="btn sm ghost" data-act="allpresent" style="margin-bottom:6px">Everyone not marked → P</button>
        ${S.staff.map(p => `<div class="item"><div class="main"><div class="name">${esc(p.name)}</div><div class="muted small">${esc(p.role)}</div></div>
          <div class="att">${['P', 'L', 'A', 'OFF', 'SICK'].map(k => `<button class="${k} ${at[p.id] === k ? 'on' : ''}" data-att="${esc(p.id)}:${k}">${k}</button>`).join('')}</div></div>`).join('')}</div>
        <div class="card"><b>This month so far</b>${staffPunctuality(range(monthKey(D) + '-01', D))}</div>`;
    } else if (cur === 'staff') {
      body = `<div class="card"><div class="spread"><b>Team</b><button class="btn sm red" data-act="addstaff">+ Add</button></div>
        ${S.staff.length ? S.staff.map(p => { const h = expiryState(p.health), v = expiryState(p.visa); const worst = [h, v].filter(Boolean).sort((a, b) => a.left - b.left)[0];
          return `<div class="item" data-act="editstaff" data-id="${esc(p.id)}" style="cursor:pointer"><div class="main"><div class="name">${esc(p.name)}</div>
            <div class="muted small">${esc(p.role)}${p.phone ? ' · ' + esc(p.phone) : ''}<br>Health card: ${p.health ? nice(p.health) : '–'} · Visa/EID: ${p.visa ? nice(p.visa) : '–'}</div></div>
            ${worst ? `<span class="chip ${worst.st}">${worst.txt}</span>` : '<span class="chip grey">Add dates</span>'}</div>`; }).join('') : '<p class="muted">Add your team so you can track attendance and document expiry.</p>'}</div>`;
    } else {
      const mk = monthKey(D); const sc = S.scores[mk] || {};
      const cats = ['Punctuality', 'Hygiene', 'Speed', 'Quality', 'Customer care', 'Upselling', 'Teamwork'];
      body = `<div class="card"><b>Scores for ${esc(monthName(D))}</b><p class="hint">Score 1–5 at month end. Reward the top scorer; coach anyone under 3.</p>
        ${S.staff.map(p => { const v = sc[p.id] || {}; const vals = cats.map(c => num(v[c])).filter(x => x > 0); const avg = vals.length ? sum(vals) / vals.length : null;
          const lab = avg == null ? '' : avg >= 4.5 ? ['ok', 'Star'] : avg >= 3.5 ? ['ok', 'Good'] : avg >= 3 ? ['warn', 'OK'] : ['bad', 'Needs coaching'];
          return `<div style="padding:10px 0;border-bottom:1px solid var(--line)"><div class="spread"><b>${esc(p.name)}</b>${avg != null ? `<span class="chip ${lab[0]}">${avg.toFixed(1)} · ${lab[1]}</span>` : ''}</div>
            <div class="grid4" style="margin-top:6px">${cats.map(c => `<label class="small muted">${c}<select class="i" data-score="${esc(mk)}:${esc(p.id)}:${c}" style="padding:6px">
              <option value=""></option>${[1, 2, 3, 4, 5].map(n => `<option ${num(v[c]) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`).join('')}</div></div>`; }).join('')}</div>`;
    }
    return segs + body;
  }

  // ---------- sheets (modals) ----------
  let pending = null;
  function ask(title, fields, cb) {
    pending = cb; ask.n = fields.length;
    openSheet(`<h2>${esc(title)}</h2>${fields.map((f, i) => `<label class="f">${esc(f.label)}</label>${f.options
      ? `<select class="i" id="ask${i}">${f.options.map(o => `<option ${o === f.value ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`
      : `<input class="i" id="ask${i}" type="${f.type === 'number' ? 'number' : 'text'}" ${f.type === 'number' ? 'inputmode="decimal" step="any"' : ''} value="${esc(f.value == null ? '' : f.value)}" placeholder="${esc(f.ph || '')}">`}`).join('')}
      <div class="row" style="margin-top:14px"><button class="btn red" data-act="asksave">Save</button><button class="btn ghost" data-act="close">Cancel</button></div>`);
    setTimeout(() => { const e = $('#ask0'); if (e) e.focus(); }, 60);
  }
  function openSheet(html) { const s = $('#sheet'); s.innerHTML = `<div class="panel">${html}</div>`; s.classList.remove('hidden'); }
  function closeSheet() { $('#sheet').classList.add('hidden'); $('#sheet').innerHTML = ''; }
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.remove('hidden'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.add('hidden'), 2400); }

  function staffSheet(p) {
    p = p || { id: '', name: '', role: DATA.roles[0], phone: '', health: '', visa: '' };
    openSheet(`<h2>${p.id ? 'Edit' : 'Add'} staff member</h2>
      <label class="f">Name</label><input class="i" id="sName" value="${esc(p.name)}">
      <label class="f">Role</label><select class="i" id="sRole">${DATA.roles.map(r => `<option ${r === p.role ? 'selected' : ''}>${r}</option>`).join('')}</select>
      <label class="f">Phone</label><input class="i" id="sPhone" type="tel" value="${esc(p.phone)}">
      <div class="grid2"><div><label class="f">Health card expiry</label><input class="i" id="sHealth" type="date" value="${esc(p.health)}"></div>
      <div><label class="f">Visa / EID expiry</label><input class="i" id="sVisa" type="date" value="${esc(p.visa)}"></div></div>
      <div class="row" style="margin-top:14px"><button class="btn red" data-act="savestaff" data-id="${esc(p.id)}">Save</button>
      <button class="btn ghost" data-act="close">Cancel</button>${p.id ? `<button class="btn ghost" style="color:#b33" data-act="delstaff" data-id="${esc(p.id)}">Remove</button>` : ''}</div>`);
  }
  function bookingSheet() {
    openSheet(`<h2>New booking / order</h2>
      <label class="f">Type</label><select class="i" id="bType">${DATA.bookingTypes.map(t => `<option>${t}</option>`).join('')}</select>
      <div class="grid2"><div><label class="f">Date</label><input class="i" id="bDate" type="date" value="${esc(D)}"></div>
      <div><label class="f">Time</label><input class="i" id="bTime" type="time"></div></div>
      <label class="f">Customer name</label><input class="i" id="bName">
      <label class="f">Phone (with country code, e.g. 9715…)</label><input class="i" id="bPhone" type="tel">
      <div class="grid2"><div><label class="f">People</label><input class="i" id="bGuests" type="number" inputmode="numeric"></div>
      <div><label class="f">Total (AED)</label><input class="i" id="bTotal" type="number" inputmode="decimal"></div></div>
      <label class="f">Advance paid (AED)</label><input class="i" id="bAdv" type="number" inputmode="decimal">
      <label class="f">Details (dishes, quantity, delivery address…)</label><textarea class="i" id="bDetails" rows="3"></textarea>
      <div class="row" style="margin-top:14px"><button class="btn red" data-act="savebooking">Save</button><button class="btn ghost" data-act="close">Cancel</button></div>`);
  }
  function dealsSheet() {
    openSheet(`<h2>Edit deals & prices</h2>
      ${S.deals.map(d => `<div class="row" style="margin-bottom:8px"><input class="i" data-dealname="${esc(d.id)}" value="${esc(d.name)}" style="flex:1;min-width:0"><input class="i" data-dealprice="${esc(d.id)}" type="number" inputmode="decimal" value="${esc(d.price)}" style="width:90px"><button class="del" data-del="deals:${esc(d.id)}">✕</button></div>`).join('')}
      <p class="muted small">Price in AED. Changes save automatically.</p>
      <button class="btn ghost block" data-act="close">Done</button>`);
  }
  function targetsSheet() {
    openSheet(`<h2>Growth targets</h2><p class="muted small">Where you want each number to be (e.g. by the end of the month).</p>
      <div class="grid2">${DATA.socialMetrics.map(m => `<div><label class="f">${m.icon} ${esc(m.name)}</label><input class="i" type="number" inputmode="decimal" step="${m.dec ? '0.1' : '1'}" data-soctarget="${m.id}" value="${esc(S.socialTargets[m.id])}"></div>`).join('')}</div>
      <button class="btn ghost block" data-act="close" style="margin-top:14px">Done</button>`);
  }
  function settingsSheet() {
    const s = S.settings;
    openSheet(`<h2>Settings & backup</h2>
      <label class="f">Manager name</label><input class="i" id="setMgr" value="${esc(s.manager)}">
      <label class="f">Owner's WhatsApp number (reports go here)</label><input class="i" id="setPhone" type="tel" placeholder="e.g. 971501234567 – country code, no + or spaces" value="${esc(s.ownerPhone)}">
      <div class="grid2"><div><label class="f">Monthly sales target (AED)</label><input class="i" id="setTarget" type="number" inputmode="numeric" value="${esc(s.salesTarget)}"></div>
      <div><label class="f">Monthly new reviews target</label><input class="i" id="setRev" type="number" inputmode="numeric" value="${esc(s.reviewTarget)}"></div>
      <div><label class="f">Social posts per week (goal)</label><input class="i" id="setPosts" type="number" inputmode="numeric" value="${esc(s.postGoal)}"></div>
      <div><label class="f">Food cost target (%)</label><input class="i" id="setFood" type="number" inputmode="numeric" value="${esc(s.foodCostTarget)}"></div></div>
      <button class="btn red block" data-act="savesettings" style="margin-top:14px">Save settings</button>
      <h3>Backup</h3>
      <p class="muted">Everything is stored on this phone only. Download a backup every week and keep it on Google Drive or send it to yourself on WhatsApp.</p>
      <div class="row"><button class="btn" data-act="export">⬇️ Download backup</button>
      <label class="btn ghost">⬆️ Restore backup<input type="file" accept="application/json,.json" id="importFile" hidden></label></div>
      <h3>Demo</h3>
      <p class="muted small">See how the app and insights look with 2 months of sample data. Your real data is not touched.</p>
      <button class="btn ghost" data-act="demo">${DEMO ? '↩️ Exit demo' : '🧪 Open demo with sample data'}</button>
      <h3>Danger zone</h3>
      <button class="btn ghost" style="color:#b33" data-act="reset">Erase all data on this phone</button>
      <div style="margin-top:16px"><button class="btn ghost block" data-act="close">Close</button></div>`);
  }
  function helpSheet() {
    openSheet(`<h2>How to use Aflak Ops</h2>
      <p>Follow <b>Today's routine</b> on Home – it ticks itself as you go. Tap <b>Next</b> to jump to the next job.</p>
      <ol style="padding-left:18px;line-height:1.55">
        <li><b>Morning:</b> Opening checklist, fridge temps (Logs), attendance (Team).</li>
        <li><b>All day:</b> Kitchen checklist. Log complaints straight away. Tap + in Money → Deals each time a deal sells.</li>
        <li><b>Afternoon:</b> Stock count → <b>Share order list</b>. Add every purchase in Money → Expenses.</li>
        <li><b>Closing:</b> evening temps, sales, closing checklist, then <b>Send report</b>.</li>
        <li><b>Monday:</b> Growth → update follower numbers. Look at Home → Insights with the team.</li>
        <li><b>Post 4 times a week:</b> Growth → Ideas → "Give me an idea", then log it in Posts.</li>
      </ol>
      <p class="muted">Use ‹ › at the top to fill in another day. The date turns gold when you are not on today.</p>
      <button class="btn ghost block" data-act="close">Close</button>`);
  }

  // ---------- report ----------
  function buildReport(date) {
    const s = S.sales[date] || {}; const t = salesTotal(s);
    const L = [];
    L.push(`*AFLAK – Daily report*`);
    L.push(`${parse(date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}${S.settings.manager ? ' · ' + S.settings.manager : ''}`);
    L.push('');
    L.push(`💰 *Sales: ${aed(t)}*`);
    const parts = CH.filter(([k]) => num(s[k])).map(([k, n]) => `${n} ${Math.round(num(s[k]))}`);
    if (parts.length) L.push(parts.join(' · '));
    if (num(s.bills)) L.push(`Bills: ${num(s.bills)} · Avg bill: ${aed(t / num(s.bills))}${num(s.guests) ? ' · Guests: ' + num(s.guests) : ''}`);
    if (has(s.cashExpected) && has(s.cashCounted)) L.push(`Cash difference: ${aed(num(s.cashCounted) - num(s.cashExpected))}`);
    const ex = S.expenses.filter(e => e.date === date); if (ex.length) L.push(`🧾 Expenses today: ${aed(sum(ex.map(e => num(e.amount))))}`);
    const ms = stats(range(monthKey(date) + '-01', date)); const tg = num(S.settings.salesTarget);
    L.push(`Month so far: ${aed(ms.sales)}${tg ? ' of ' + aed(tg) + ' (' + pctTxt(ms.sales / tg) + ')' : ''}${ms.foodPct != null ? ' · Food cost ' + pctTxt(ms.foodPct) : ''}`);
    const ds = S.dealSales[date] || {}; const dl = S.deals.filter(d => num(ds[d.id])).map(d => `${d.name} ${num(ds[d.id])}`);
    if (dl.length) L.push(`🍛 Deals: ${dl.join(' · ')}`);
    L.push('');
    const r = routine(date); L.push(`✅ *Routine ${r.filter(x => x.st === 'done').length + (S.reportSent[date] ? 0 : 1)}/${r.length}*`);
    L.push(DATA.checklists.map(cl => `${cl.title} ${pctTxt(checkPct(date, cl))}`).join(' · '));
    const missed = [];
    DATA.checklists.forEach(cl => { const st = (S.checks[date] || {})[cl.id] || {}; allTasks(cl).forEach(([id, text]) => { if (st[id] === 'no') missed.push(`✗ ${text}`); }); });
    if (missed.length) L.push(...missed.slice(0, 8), ...(missed.length > 8 ? [`…and ${missed.length - 8} more`] : []));
    L.push('');
    const temps = S.temps.filter(x => x.date === date); const bad = temps.filter(x => !tempOk(x));
    L.push(`🌡️ Temperatures: ${temps.length} logged, ${bad.length ? bad.length + ' NOT OK' : 'all OK'}`);
    bad.forEach(x => L.push(`• ${x.unit} ${x.reading}°C${x.action ? ' – ' + x.action : ' – no action written'}`));
    const w = S.waste.filter(x => x.date === date);
    if (w.length) L.push(`🗑️ Waste: ${aed(sum(w.map(x => num(x.cost))))} (${w.map(x => x.item).join(', ')})`);
    const cToday = S.complaints.filter(x => x.date === date); const open = S.complaints.filter(x => !x.resolved).length;
    L.push(`😟 Complaints today: ${cToday.length}${cToday.length ? ' (' + cToday.map(x => x.type).join(', ') + ')' : ''} · Open: ${open}`);
    const ord = S.stock.filter(i => stockStatus(i) === 'order');
    if (ord.length) L.push(`📦 Order now: ${ord.map(i => i.name + (orderQty(i) ? ' ' + orderQty(i) + i.unit : '')).join(', ')}`);
    const at = S.attendance[date] || {};
    const late = S.staff.filter(p => at[p.id] === 'L').map(p => p.name), abs = S.staff.filter(p => at[p.id] === 'A').map(p => p.name);
    if (S.staff.length) L.push(`👥 Staff: ${Object.values(at).filter(v => v === 'P' || v === 'L').length} present${late.length ? ' · Late: ' + late.join(', ') : ''}${abs.length ? ' · Absent: ' + abs.join(', ') : ''}`);
    const tm = S.bookings.filter(b => b.date === addDays(date, 1) && (b.status || 'Confirmed') === 'Confirmed');
    if (tm.length) L.push(`📅 Tomorrow: ${tm.map(b => (b.time ? b.time + ' ' : '') + b.name + ' (' + b.type + ')').join(', ')}`);
    const prev = prevReviewCount(date);
    if (has(s.reviews)) L.push(`⭐ Google reviews: ${num(s.reviews)}${prev != null ? ' (+' + Math.max(0, num(s.reviews) - prev) + ' today)' : ''}`);
    const pd = S.posts.filter(p => p.date === date); if (pd.length) L.push(`📣 Posted: ${pd.map(p => p.platform + ' – ' + (p.topic || p.type)).join(', ')}`);
    if (num(s.waContacts)) L.push(`📲 New WhatsApp contacts: ${num(s.waContacts)}`);
    if (s.notes) { L.push(''); L.push(`📝 ${s.notes}`); }
    return L.join('\n');
  }
  function openWhatsApp(text, phone) {
    const p = (phone || '').replace(/[^0-9]/g, '');
    window.open((p ? `https://wa.me/${p}` : 'https://wa.me/') + '?text=' + encodeURIComponent(text), '_blank');
  }

  // ---------- demo data ----------
  function demoData() {
    const d = fresh(); const T = todayStr(); let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280; const ri = (a, b) => Math.round(a + rnd() * (b - a));
    d.settings = Object.assign(d.settings, { manager: 'Arsalan', salesTarget: '120000', reviewTarget: '60', postGoal: '4', foodCostTarget: '35' });
    const names = [['Bilal', 'Head Chef'], ['Imran', 'Tandoor / BBQ'], ['Shahid', 'Chef / Cook'], ['Asif', 'Waiter'], ['Naveed', 'Cashier'], ['Rafiq', 'Cleaner']];
    d.staff = names.map(([n, r], i) => ({ id: uid() + i, name: n, role: r, phone: '', health: addDays(T, i === 2 ? 18 : 200 + i * 20), visa: addDays(T, 300) }));
    let reviews = 41, ig = 29, tt = 0, fb = 60, wa = 40;
    for (let i = 60; i >= 0; i--) {
      const day = addDays(T, -i); const wd = (parse(day).getDay() + 6) % 7; const boost = [0.85, 0.8, 0.85, 0.95, 1.35, 1.3, 1.05][wd] * (1 + (60 - i) * 0.004);
      const dine = Math.round(ri(1300, 1900) * boost), ta = Math.round(ri(250, 500) * boost), wap = Math.round(ri(80, 300) * boost * (1 + (60 - i) / 60)), tal = Math.round(ri(400, 800) * boost), kee = i < 30 ? Math.round(ri(100, 300) * boost) : 0;
      const tot = dine + ta + wap + tal + kee; const bills = Math.round(tot / ri(38, 48));
      reviews += ri(0, i < 30 ? 3 : 1);
      d.sales[day] = { dinein: dine, takeaway: ta, whatsapp: wap, talabat: tal, keeta: kee, bills, guests: Math.round(dine / 30), cashExpected: Math.round(dine * 0.6), cashCounted: Math.round(dine * 0.6) + (rnd() < 0.1 ? -ri(20, 60) : 0), reviews, waContacts: ri(0, 8) };
      d.checks[day] = {}; DATA.checklists.forEach(cl => { const st = {}; allTasks(cl).forEach(([id]) => { const r = rnd(); st[id] = r < 0.88 ? 'done' : r < 0.95 ? 'no' : 'na'; }); d.checks[day][cl.id] = st; });
      d.temps.push({ id: uid() + 'a' + i, date: day, time: '09:10', type: 'fridge', unit: 'Fridge 1 (meat)', reading: ri(2, 4), by: 'BL', action: '' });
      d.temps.push({ id: uid() + 'b' + i, date: day, time: '09:12', type: 'freezer', unit: 'Freezer', reading: -ri(18, 22), by: 'BL', action: '' });
      d.temps.push({ id: uid() + 'c' + i, date: day, time: '23:05', type: 'fridge', unit: 'Fridge 1 (meat)', reading: i === 3 ? 8 : ri(2, 5), by: 'SH', action: i === 3 ? 'Door seal loose – moved meat to Fridge 2' : '' });
      if (rnd() < 0.5) d.waste.push({ id: uid() + 'w' + i, date: day, item: ['Daal', 'Rice', 'Naan dough', 'Chicken curry', 'Salad'][ri(0, 4)], qty: ri(1, 3) + ' kg', cost: ri(8, 45), reason: DATA.wasteReasons[[2, 2, 2, 0, 1, 3][ri(0, 5)]], fix: '' });
      if (rnd() < 0.18) d.complaints.push({ id: uid() + 'c' + i, date: day, channel: ['Dine-in', 'Talabat', 'WhatsApp'][ri(0, 2)], type: DATA.complaintTypes[[1, 3, 0, 7, 2][ri(0, 4)]], who: '', what: 'Sample complaint', did: 'Apologised and fixed', resolved: i > 2 });
      d.expenses.push({ id: uid() + 'm' + i, date: day, cat: 'meat', what: 'Butcher', amount: Math.round(tot * ri(17, 21) / 100), pay: 'Cash' });
      d.expenses.push({ id: uid() + 'v' + i, date: day, cat: 'veg', what: 'Veg market', amount: Math.round(tot * ri(4, 6) / 100), pay: 'Cash' });
      if (wd === 0) { d.expenses.push({ id: uid() + 'd' + i, date: day, cat: 'dry', what: 'Wholesale – rice, oil, spices', amount: ri(900, 1300), pay: 'Card / bank' }); d.expenses.push({ id: uid() + 'g' + i, date: day, cat: 'fuel', what: 'Gas & charcoal', amount: ri(250, 400), pay: 'Cash' }); d.expenses.push({ id: uid() + 'p' + i, date: day, cat: 'pack', what: 'Packaging', amount: ri(150, 300), pay: 'Cash' }); }
      d.expenses.push({ id: uid() + 'y' + i, date: day, cat: 'dairy', what: 'Dairy', amount: Math.round(tot * ri(2, 4) / 100), pay: 'Cash' });
      if (parse(day).getDate() === 1) { d.expenses.push({ id: uid() + 'r' + i, date: day, cat: 'rent', what: 'Monthly rent', amount: 9000, pay: 'Card / bank' }); d.expenses.push({ id: uid() + 's' + i, date: day, cat: 'salary', what: 'Salaries', amount: 16500, pay: 'Card / bank' }); }
      const ds = {}; d.deals.forEach((dl, k) => { ds[dl.id] = Math.max(0, Math.round([14, wd >= 4 ? 18 : 4, 5, 6, 4, 60, 30, 8][k] * boost * (0.7 + rnd() * 0.6))); }); d.dealSales[day] = ds;
      const at = {}; d.staff.forEach(p => { const r = rnd(); at[p.id] = r < 0.82 ? 'P' : r < 0.93 ? 'L' : r < 0.96 ? 'A' : 'OFF'; }); d.attendance[day] = at;
      if (i % 7 === 0) { ig += ri(15, 45); tt += ri(20, 120); fb += ri(3, 10); wa += ri(25, 50); d.social[day] = { gRating: (4.2 + (60 - i) * 0.003).toFixed(1), ig, tiktok: tt, fb, wa, talabat: '4.3', keeta: i < 30 ? '4.5' : '' }; }
      if (rnd() < 0.55) { const idea = DATA.contentIdeas[ri(0, DATA.contentIdeas.length - 1)].split(':')[0]; d.posts.push({ id: uid() + 'p' + i, date: day, platform: ['Instagram', 'TikTok', 'Instagram', 'Facebook', 'WhatsApp status'][ri(0, 4)], type: rnd() < 0.7 ? 'Reel / video' : 'Photo post', topic: idea, views: i > 2 ? ri(150, 4000) : '', likes: i > 2 ? ri(10, 220) : '' }); }
      d.reportSent[day] = i > 0;
    }
    d.stock.forEach((it, k) => { it.par = String([15, 25, 12, 8, 5][k % 5]); it.reorder = String([5, 8, 4, 3, 2][k % 5]); it.count = String(k % 7 === 0 ? 2 : [12, 20, 10, 7, 4][k % 5]); it.counted = T; });
    d.bookings.push({ id: uid() + 'bk1', type: 'Catering / party tray', date: addDays(T, 1), time: '19:00', name: 'Mr. Kashif', phone: '', guests: '25', total: '850', advance: '300', details: '2 chicken karahi trays, 1 mutton biryani tray, 60 naan', status: 'Confirmed' });
    d.bookings.push({ id: uid() + 'bk2', type: 'Table booking', date: T, time: '21:30', name: 'Family of 8', phone: '', guests: '8', total: '', advance: '', details: 'Corner table', status: 'Confirmed' });
    d.bookings.push({ id: uid() + 'bk3', type: 'Office lunch', date: addDays(T, 3), time: '13:00', name: 'Rashidiya Tower office', phone: '', guests: '15', total: '270', advance: '', details: '15 bachelor meals', status: 'Confirmed' });
    d.todos = [{ id: uid() + 't1', text: 'Call technician for Fridge 1 door seal', done: false }, { id: uid() + 't2', text: 'Print 20 more review QR cards', done: false }];
    d.recurring = { w1: addDays(T, -9), w2: addDays(T, -3), m1: addDays(T, -20), q1: addDays(T, -70) };
    d.licences[0].expiry = addDays(T, 25); d.licences[1].expiry = addDays(T, 140);
    return d;
  }

  // ---------- backup validation ----------
  const ID = /^[a-z0-9]{1,40}$/, DAY = /^\d{4}-\d{2}-\d{2}$/, MON = /^\d{4}-\d{2}$/;
  function validBackup(d) {
    const arr = (a) => Array.isArray(a) ? a : [];
    const idsOk = ['temps', 'waste', 'complaints', 'stock', 'staff', 'licences', 'expenses', 'deals', 'bookings', 'posts', 'todos'].every(k => arr(d[k]).every(x => x && ID.test(String(x.id))));
    const daysOk = ['checks', 'sales', 'attendance', 'dealSales', 'social', 'reportSent'].every(k => Object.keys(d[k] || {}).every(x => DAY.test(x)));
    const recOk = Object.values(d.recurring || {}).every(x => DAY.test(String(x)));
    const tempsOk = arr(d.temps).every(t => DATA.tempTypes.some(y => y.id === t.type) && DAY.test(String(t.date)));
    const datesOk = ['waste', 'complaints', 'expenses', 'bookings', 'posts'].every(k => arr(d[k]).every(x => DAY.test(String(x.date))));
    const scoresOk = Object.keys(d.scores || {}).every(x => MON.test(x));
    const dealIds = Object.values(d.dealSales || {}).every(o => Object.keys(o || {}).every(k => ID.test(k)));
    return idsOk && daysOk && recOk && tempsOk && datesOk && scoresOk && dealIds;
  }

  // ---------- events ----------
  function go(spec) { const [t, s] = spec.split(':'); tab = t; if (s) sub[t] = s; render(); window.scrollTo(0, 0); }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-tab],[data-act],[data-sub],[data-task],[data-go],[data-del],[data-att],[data-goto],[data-period],[data-deal],[data-allsec],[data-idea],[data-quick]');
    if (!el) return;
    if (el.dataset.tab) { tab = el.dataset.tab; render(); window.scrollTo(0, 0); return; }
    if (el.dataset.sub) { const [t, s] = el.dataset.sub.split(':'); sub[t] = s; tab = t; render(); return; }
    if (el.dataset.go) { go(el.dataset.go); return; }
    if (el.dataset.goto) { D = el.dataset.goto; render(); window.scrollTo(0, 0); return; }
    if (el.dataset.period) { period = el.dataset.period; render(); return; }
    if (el.dataset.task) {
      const [cl, id] = el.dataset.task.split(':');
      const day = S.checks[D] = S.checks[D] || {}; const st = day[cl] = day[cl] || {};
      const next = { '': 'done', done: 'no', no: 'na', na: '' }[st[id] || ''];
      if (next) st[id] = next; else delete st[id];
      save(); render(); return;
    }
    if (el.dataset.allsec) {
      const [cl, si] = el.dataset.allsec.split(':'); const sec = DATA.checklists.find(c => c.id === cl).sections[+si];
      const day = S.checks[D] = S.checks[D] || {}; const st = day[cl] = day[cl] || {};
      sec.tasks.forEach(([id]) => { if (!st[id]) st[id] = 'done'; }); save(); render(); toast('Section ticked – change any that were not done'); return;
    }
    if (el.dataset.deal) {
      const [id, d] = el.dataset.deal.split(':'); const ds = S.dealSales[D] = S.dealSales[D] || {};
      ds[id] = Math.max(0, num(ds[id]) + (+d)); save(); render(); return;
    }
    if (el.dataset.idea) { closeSheet(); draftTopic = DATA.contentIdeas[+el.dataset.idea].split(':')[0]; sub.growth = 'content'; render(); window.scrollTo(0, 0); toast('Idea added – film it, post it, then Save post'); return; }
    if (el.dataset.quick) {
      const [ty, un] = el.dataset.quick.split('|'); const ty0 = tempType(ty) || {};
      ask(`${un} – ${ty0.rule || ''}`, [{ label: 'Reading °C', type: 'number' }, { label: 'Action taken (only if NOT OK)', ph: 'leave empty if OK' }], ([v, a]) => {
        if (!has(v)) { toast('Enter the reading'); return; }
        const t = { id: uid(), date: D, time: nowHM(), type: ty, unit: un, reading: num(v), by: '', action: a.trim() };
        S.temps.push(t); save(); render(); toast(tempOk(t) ? 'Saved ✓ OK' : (t.action ? '⚠️ Saved – NOT OK' : '⚠️ NOT OK – write the action taken'));
      }); return;
    }
    if (el.dataset.del) {
      const [coll, id] = el.dataset.del.split(':');
      if (!confirm('Delete this entry?')) return;
      S[coll] = S[coll].filter(x => x.id !== id); save();
      if (coll === 'deals' && !$('#sheet').classList.contains('hidden')) dealsSheet();
      render(); return;
    }
    if (el.dataset.att) {
      const [pid, k] = el.dataset.att.split(':'); const at = S.attendance[D] = S.attendance[D] || {};
      if (at[pid] === k) delete at[pid]; else at[pid] = k; save(); render(); return;
    }
    const act = el.dataset.act;
    if (act && el.tagName === 'A') e.preventDefault();
    const byId = (coll) => S[coll].find(x => x.id === el.dataset.id);
    switch (act) {
      case 'day': D = addDays(D, +el.dataset.d); render(); break;
      case 'today': D = todayStr(); render(); break;
      case 'close': pending = null; closeSheet(); render(); break;
      case 'asksave': { const vals = []; for (let i = 0; i < ask.n; i++) vals.push($('#ask' + i).value); const cb = pending; pending = null; closeSheet(); if (cb) cb(vals); break; }
      case 'settings': settingsSheet(); break;
      case 'help': helpSheet(); break;
      case 'report': {
        if (!S.settings.ownerPhone) toast("Tip: add the owner's WhatsApp number in Settings");
        S.reportSent[D] = true; save(); openWhatsApp(buildReport(D), S.settings.ownerPhone); render(); break;
      }
      case 'demo': {
        if (DEMO) { sessionStorage.removeItem('aflak-demo'); } else { sessionStorage.setItem('aflak-demo', '1'); localStorage.removeItem('aflak-ops-demo'); }
        location.reload(); break;
      }
      case 'savesettings': {
        Object.assign(S.settings, { manager: $('#setMgr').value.trim(), ownerPhone: $('#setPhone').value.replace(/[^0-9]/g, ''), salesTarget: $('#setTarget').value, reviewTarget: $('#setRev').value, postGoal: $('#setPosts').value, foodCostTarget: $('#setFood').value });
        save(); closeSheet(); render(); toast('Settings saved'); break;
      }
      case 'export': {
        const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `aflak-backup-${todayStr()}.json`;
        document.body.appendChild(a); a.click(); a.remove(); toast('Backup downloaded'); break;
      }
      case 'reset': {
        if (confirm('Erase ALL data on this phone? Download a backup first. This cannot be undone.') && confirm('Are you sure?')) { S = fresh(); save(); closeSheet(); render(); toast('All data erased'); }
        break;
      }
      case 'addtemp': {
        const unit = $('#tUnit').value.trim(), reading = $('#tRead').value;
        if (!unit || !has(reading)) { toast('Enter the unit and the reading'); break; }
        const t = { id: uid(), date: D, time: nowHM(), type: $('#tType').value, unit, reading: num(reading), by: $('#tBy').value.trim(), action: $('#tAct').value.trim() };
        S.temps.push(t); save(); render(); toast(tempOk(t) ? 'Saved ✓ OK' : '⚠️ NOT OK – write the action taken'); break;
      }
      case 'addwaste': {
        const item = $('#wItem').value.trim(); if (!item) { toast('Enter the item'); break; }
        S.waste.push({ id: uid(), date: D, item, qty: $('#wQty').value.trim(), cost: num($('#wCost').value), reason: $('#wReason').value, fix: $('#wFix').value.trim() });
        save(); render(); toast('Waste logged'); break;
      }
      case 'addcompl': {
        const what = $('#cWhat').value.trim(); if (!what) { toast('Describe what went wrong'); break; }
        S.complaints.push({ id: uid(), date: D, channel: $('#cCh').value, type: $('#cType').value, who: $('#cWho').value.trim(), what, did: $('#cDid').value.trim(), resolved: $('#cRes').checked });
        save(); render(); toast('Complaint logged'); break;
      }
      case 'resolve': { const c = byId('complaints'); ask('Mark complaint resolved', [{ label: 'What did we do to fix it?', value: c.did || '' }], ([did]) => { c.did = did.trim(); c.resolved = true; save(); render(); }); break; }
      case 'recdone': S.recurring[el.dataset.id] = D; save(); render(); toast('Marked done'); break;
      case 'addlic': ask('Add document', [{ label: 'Document name', ph: 'e.g. Halal certificate' }], ([n]) => { if (n.trim()) { S.licences.push({ id: uid(), name: n.trim(), expiry: '' }); save(); render(); } }); break;
      case 'stockedit': stockEdit = !stockEdit; render(); break;
      case 'additem': {
        const cats = [...new Set(S.stock.map(i => i.cat).concat(['Meat', 'Dairy', 'Veg', 'Dry', 'Spices', 'Drinks', 'Fuel', 'Packaging', 'Cleaning', 'Other']))];
        ask('Add stock item', [{ label: 'Item name', ph: 'e.g. Pickle / achar' }, { label: 'Category', options: cats, value: 'Dry' }, { label: 'Unit', value: 'kg', ph: 'kg, L, pcs, box…' }], ([name, cat, unit]) => {
          if (!name.trim()) { toast('Enter the item name'); return; }
          S.stock.push({ id: uid(), name: name.trim(), cat, unit: unit.trim(), par: '', reorder: '', count: '', counted: '' }); save(); render();
        }); break;
      }
      case 'sharestock': {
        const list = S.stock.filter(i => stockStatus(i) === 'order' || stockStatus(i) === 'low');
        if (!list.length) { toast('Nothing to order – enter counts and par levels first'); break; }
        openWhatsApp(`*Aflak Restaurant – order list* (${nice(D)})\n\n` + list.map(i => `• ${i.name}: ${orderQty(i) != null ? orderQty(i) + ' ' + i.unit : 'please send'}`).join('\n') + `\n\nThank you`, ''); break;
      }
      case 'addexp': {
        const amt = $('#eAmt').value; if (!has(amt)) { toast('Enter the amount'); break; }
        S.expenses.push({ id: uid(), date: D, cat: $('#eCat').value, what: $('#eWhat').value.trim(), amount: num(amt), pay: $('#ePay').value });
        save(); render(); toast('Expense saved'); break;
      }
      case 'adddeal': ask('Add deal / item', [{ label: 'Name', ph: 'e.g. Chicken tikka plate' }, { label: 'Price (AED)', type: 'number' }], ([n, p]) => { if (!n.trim()) return; S.deals.push({ id: uid(), name: n.trim(), price: num(p) }); save(); render(); }); break;
      case 'editdeals': dealsSheet(); break;
      case 'addbooking': bookingSheet(); break;
      case 'savebooking': {
        const name = $('#bName').value.trim(), date = $('#bDate').value; if (!name || !DAY.test(date)) { toast('Enter the name and date'); break; }
        S.bookings.push({ id: uid(), type: $('#bType').value, date, time: $('#bTime').value, name, phone: $('#bPhone').value.replace(/[^0-9]/g, ''), guests: $('#bGuests').value, total: $('#bTotal').value, advance: $('#bAdv').value, details: $('#bDetails').value.trim(), status: 'Confirmed' });
        save(); closeSheet(); render(); toast('Booking saved'); break;
      }
      case 'bkdone': byId('bookings').status = 'Done'; save(); render(); break;
      case 'bkcancel': if (confirm('Cancel this booking?')) { byId('bookings').status = 'Cancelled'; save(); render(); } break;
      case 'bkwa': {
        const b = byId('bookings');
        openWhatsApp(`Assalam-o-Alaikum ${b.name}, this is Aflak Restaurant confirming your ${b.type.toLowerCase()} on ${nice(b.date)}${b.time ? ' at ' + b.time : ''}${b.guests ? ' for ' + b.guests + ' people' : ''}.${b.total ? ' Total AED ' + b.total + (num(b.advance) ? ', advance received AED ' + b.advance : '') + '.' : ''} Thank you!`, b.phone); break;
      }
      case 'addtodo': { const t = $('#todoTxt').value.trim(); if (!t) break; S.todos.push({ id: uid(), text: t, done: false }); save(); render(); break; }
      case 'allpresent': { const at = S.attendance[D] = S.attendance[D] || {}; S.staff.forEach(p => { if (!at[p.id]) at[p.id] = 'P'; }); save(); render(); break; }
      case 'soctargets': targetsSheet(); break;
      case 'randidea': {
        const used = new Set(S.posts.slice(-30).map(p => (p.topic || '').toLowerCase()));
        const pool = DATA.contentIdeas.filter(t => !used.has(t.split(':')[0].toLowerCase())); const pick = (pool.length ? pool : DATA.contentIdeas)[Math.floor(Math.random() * (pool.length || DATA.contentIdeas.length))];
        openSheet(`<h2>💡 Today's idea</h2><p style="font-size:17px">${esc(pick)}</p><div class="row"><button class="btn red" data-idea="${DATA.contentIdeas.indexOf(pick)}">Use this idea</button><button class="btn ghost" data-act="randidea">Another one</button><button class="btn ghost" data-act="close">Close</button></div>`);
        break;
      }
      case 'addpost': {
        const topic = $('#pTopic').value.trim();
        S.posts.push({ id: uid(), date: D, platform: $('#pPlat').value, type: $('#pType').value, topic, views: $('#pViews').value, likes: $('#pLikes').value });
        draftTopic = ''; save(); render(); toast('Post logged 🎉'); break;
      }
      case 'postupd': {
        const p = byId('posts'); ask('Update post numbers', [{ label: 'Views', type: 'number', value: p.views || '' }, { label: 'Likes + comments', type: 'number', value: p.likes || '' }], ([v, l]) => { p.views = v; p.likes = l; save(); render(); }); break;
      }
      case 'addstaff': staffSheet(); break;
      case 'editstaff': staffSheet(byId('staff')); break;
      case 'savestaff': {
        const name = $('#sName').value.trim(); if (!name) { toast('Enter a name'); break; }
        const rec = { name, role: $('#sRole').value, phone: $('#sPhone').value.trim(), health: $('#sHealth').value, visa: $('#sVisa').value };
        const id = el.dataset.id;
        if (id) Object.assign(S.staff.find(p => p.id === id), rec); else S.staff.push(Object.assign({ id: uid() }, rec));
        save(); closeSheet(); render(); toast('Saved'); break;
      }
      case 'delstaff': if (confirm('Remove this staff member?')) { S.staff = S.staff.filter(p => p.id !== el.dataset.id); save(); closeSheet(); render(); } break;
    }
  });

  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.id === 'importFile' && el.files[0]) {
      const r = new FileReader();
      r.onload = () => {
        try {
          const d = JSON.parse(r.result); if (!d.checks || !d.sales || !validBackup(d)) throw 0;
          if (confirm('Replace the data on this phone with this backup?')) { S = d; fill(); save(); closeSheet(); render(); toast('Backup restored'); }
        } catch (x) { toast('That file is not an Aflak backup'); }
      };
      r.readAsText(el.files[0]); return;
    }
    if (el.dataset.todo) { const t = S.todos.find(x => x.id === el.dataset.todo); t.done = el.checked; t.doneOn = el.checked ? D : ''; save(); render(); return; }
    if (el.dataset.lic) { S.licences.find(l => l.id === el.dataset.lic).expiry = el.value; save(); render(); return; }
    if (el.dataset.score) {
      const [mk, pid, c] = el.dataset.score.split(':');
      const m = S.scores[mk] = S.scores[mk] || {}; const p = m[pid] = m[pid] || {}; p[c] = el.value; save(); render(); return;
    }
    if (el.dataset.stock) {
      const [id, k] = el.dataset.stock.split(':'); const it = S.stock.find(x => x.id === id);
      it[k] = el.value; if (k === 'count') it.counted = D; save(); render(); return;
    }
    if (el.dataset.sale) { const s = S.sales[D] = S.sales[D] || {}; s[el.dataset.sale] = el.value; save(); render(); return; }
    if (el.dataset.social) { const s = S.social[D] = S.social[D] || {}; s[el.dataset.social] = el.value; save(); render(); return; }
    if (el.dataset.soctarget) { S.socialTargets[el.dataset.soctarget] = el.value; save(); return; }
    if (el.dataset.dealname) { S.deals.find(d => d.id === el.dataset.dealname).name = el.value.trim(); save(); return; }
    if (el.dataset.dealprice) { S.deals.find(d => d.id === el.dataset.dealprice).price = num(el.value); save(); return; }
  });
  $('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') { closeSheet(); render(); } });

  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
