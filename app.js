/* Aflak Operations – offline PWA. All data lives in this phone's browser storage (localStorage). */
(function () {
  'use strict';
  const DATA = window.AFLAK_DATA;
  const KEY = 'aflak-ops-v1';
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const num = (v) => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };
  const has = (v) => v !== '' && v != null && !isNaN(parseFloat(v));
  const aed = (n) => 'AED ' + Math.round(n).toLocaleString('en-US');
  const pctTxt = (p) => p == null ? '–' : Math.round(p * 100) + '%';

  // ---------- dates (local time) ----------
  const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const todayStr = () => ymd(new Date());
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
  const nice = (s) => parse(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
  const monthKey = (s) => s.slice(0, 7);
  const monthName = (s) => parse(s).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  // ---------- state ----------
  function fresh() {
    return {
      settings: { manager: 'Arsalan', ownerPhone: '', salesTarget: '', reviewTarget: '' },
      checks: {}, recurring: {}, licences: defaultLicences(),
      temps: [], waste: [], complaints: [],
      stock: DATA.stockItems.map(([name, cat, unit]) => ({ id: uid(), name, cat, unit, par: '', reorder: '', count: '', counted: '' })),
      sales: {}, staff: [], attendance: {}
    };
  }
  function defaultLicences() {
    return ['Trade licence', 'Food establishment permit', 'Civil Defence / fire certificate', 'Pest control contract',
      'Gas safety certificate', 'Signboard permit', 'Tenancy contract', 'Delivery app agreement', 'Insurance']
      .map(n => ({ id: uid(), name: n, expiry: '' }));
  }
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch (e) { S = fresh(); }
  const F = fresh(); for (const k in F) if (S[k] == null) S[k] = F[k];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Could not save – storage full?'); } };

  let D = todayStr();         // date being viewed
  let tab = 'home';
  const sub = { checks: 'opening', logs: 'temps', team: 'attendance' };
  let stockEdit = false;

  // ---------- computations ----------
  const allTasks = (cl) => cl.sections.flatMap(s => s.tasks);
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
  function salesTotal(s) { if (!s) return 0; return ['dinein', 'takeaway', 'whatsapp', 'talabat', 'keeta', 'otherapps'].reduce((a, k) => a + num(s[k]), 0); }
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
    return left < 0 ? { st: 'bad', txt: 'OVERDUE', due } : left <= 3 ? { st: 'warn', txt: 'Due ' + nice(due), due } : { st: 'ok', txt: 'Next ' + nice(due), due };
  }
  function prevReviewCount(date) {
    for (let i = 1; i <= 60; i++) { const s = S.sales[addDays(date, -i)]; if (s && has(s.reviews)) return num(s.reviews); }
    return null;
  }
  function monthStats(date) {
    const mk = monthKey(date); const days = Object.keys(S.sales).filter(k => monthKey(k) === mk).sort();
    let total = 0, bills = 0, apps = 0, wa = 0, cashDiff = 0, newRev = 0, waAdds = 0, daysRec = 0;
    days.forEach(k => {
      const s = S.sales[k]; const t = salesTotal(s); if (t > 0) daysRec++;
      total += t; bills += num(s.bills); apps += num(s.talabat) + num(s.keeta) + num(s.otherapps); wa += num(s.whatsapp);
      if (has(s.cashExpected) && has(s.cashCounted)) cashDiff += num(s.cashCounted) - num(s.cashExpected);
      if (has(s.reviews)) { const p = prevReviewCount(k); if (p != null) newRev += Math.max(0, num(s.reviews) - p); }
      waAdds += num(s.waContacts);
    });
    const waste = S.waste.filter(w => monthKey(w.date) === mk).reduce((a, w) => a + num(w.cost), 0);
    const compl = S.complaints.filter(c => monthKey(c.date) === mk).length;
    return { total, bills, avg: bills ? total / bills : 0, apps, wa, cashDiff, newRev, waAdds, daysRec, waste, compl };
  }
  function alerts() {
    const a = [];
    const t = todayStr();
    S.temps.filter(x => x.date === D && !tempOk(x)).forEach(x => a.push(['bad', '🌡️', `${x.unit} at ${x.reading}°C – ${esc((tempType(x.type) || {}).rule)}${x.action ? ' · Action: ' + x.action : ' · No action written'}`, 'logs:temps']));
    const ord = S.stock.filter(i => stockStatus(i) === 'order');
    if (ord.length) a.push(['bad', '📦', `${ord.length} stock item${ord.length > 1 ? 's' : ''} to order now: ${ord.slice(0, 4).map(i => i.name).join(', ')}${ord.length > 4 ? '…' : ''}`, 'stock']);
    const open = S.complaints.filter(c => !c.resolved);
    if (open.length) a.push(['bad', '😟', `${open.length} complaint${open.length > 1 ? 's' : ''} not resolved yet`, 'logs:complaints']);
    S.staff.forEach(p => {
      [['Health card', p.health], ['Visa / EID', p.visa]].forEach(([n, d]) => { const e = expiryState(d); if (e && e.st !== 'ok') a.push([e.st, '🪪', `${p.name}: ${n} ${e.txt}`, 'team:staff']); });
    });
    S.licences.forEach(l => { const e = expiryState(l.expiry); if (e && e.st !== 'ok') a.push([e.st, '📄', `${l.name}: ${e.txt}`, 'checks:weekly']); });
    const over = DATA.recurring.filter(r => recurringState(r).st === 'bad');
    if (over.length) a.push(['warn', '🧽', `${over.length} weekly/monthly task${over.length > 1 ? 's' : ''} overdue`, 'checks:weekly']);
    const s = S.sales[D];
    if (s && has(s.cashExpected) && has(s.cashCounted) && Math.abs(num(s.cashCounted) - num(s.cashExpected)) > 20)
      a.push(['bad', '💵', `Cash difference ${aed(num(s.cashCounted) - num(s.cashExpected))} today`, 'sales']);
    if (D === t && new Date().getHours() >= 20 && !(s && salesTotal(s) > 0)) a.push(['warn', '💰', 'Today\'s sales not entered yet', 'sales']);
    if (!S.temps.some(x => x.date === D && (x.type === 'fridge' || x.type === 'freezer'))) a.push(['warn', '❄️', 'No fridge / freezer temperatures logged for this day', 'logs:temps']);
    return a;
  }

  // ---------- rendering ----------
  function render() {
    const dl = $('#dateLabel'); dl.textContent = D === todayStr() ? 'Today · ' + nice(D).split(' ').slice(1).join(' ') : nice(D);
    dl.classList.toggle('past', D !== todayStr());
    document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    const v = $('#view');
    v.innerHTML = ({ home: viewHome, checks: viewChecks, logs: viewLogs, stock: viewStock, sales: viewSales, team: viewTeam })[tab]();
  }

  function viewHome() {
    const ms = monthStats(D); const st = S.settings;
    const target = num(st.salesTarget); const prog = target ? Math.min(1, ms.total / target) : null;
    const al = alerts();
    const sToday = S.sales[D];
    return `
      <h2>Assalam-o-Alaikum${st.manager ? ', ' + esc(st.manager) : ''} 👋</h2>
      <div class="grid4">
        ${DATA.checklists.map(cl => { const p = checkPct(D, cl); return `
          <div class="stat ${p == null ? '' : p >= 0.9 ? 'ok' : 'bad'}" data-go="checks:${cl.id}">
            <div class="v">${pctTxt(p)}</div><div class="l">${cl.title}</div>
            <div class="bar ${p != null && p < .9 ? 'red' : ''}"><i style="width:${Math.round((p || 0) * 100)}%"></i></div>
          </div>`; }).join('')}
      </div>
      <h3>Needs attention</h3>
      ${al.length ? al.map(([s, ic, t, go]) => `<div class="alert ${s}" data-go="${go}"><span>${ic}</span><span>${esc(t)}</span></div>`).join('')
        : '<div class="alert ok"><span>✅</span><span>All clear. Nothing needs attention right now.</span></div>'}
      <h3>${D === todayStr() ? 'Today' : nice(D)}</h3>
      <div class="grid2">
        <div class="stat" data-go="sales"><div class="v money">${sToday && salesTotal(sToday) ? aed(salesTotal(sToday)) : '–'}</div><div class="l">Sales</div></div>
        <div class="stat" data-go="sales"><div class="v money">${sToday && num(sToday.bills) ? aed(salesTotal(sToday) / num(sToday.bills)) : '–'}</div><div class="l">Average bill</div></div>
      </div>
      <h3>${esc(monthName(D))}</h3>
      <div class="card">
        <div class="spread"><div><div class="muted">Sales this month</div><div class="total money">${aed(ms.total)}</div></div>
        <div class="muted" style="text-align:right">${target ? 'Target ' + aed(target) + '<br>' + pctTxt(prog) : '<a href="#" data-act="settings">Set a target</a>'}</div></div>
        ${target ? `<div class="bar"><i style="width:${Math.round(prog * 100)}%"></i></div>` : ''}
        <table class="t" style="margin-top:10px">
          <tr><td>Days recorded</td><td class="r">${ms.daysRec}</td></tr>
          <tr><td>Average per day</td><td class="r money">${ms.daysRec ? aed(ms.total / ms.daysRec) : '–'}</td></tr>
          <tr><td>Average bill</td><td class="r money">${ms.bills ? aed(ms.avg) : '–'}</td></tr>
          <tr><td>WhatsApp / phone orders (no commission)</td><td class="r money">${aed(ms.wa)}</td></tr>
          <tr><td>Delivery-app share</td><td class="r">${ms.total ? pctTxt(ms.apps / ms.total) : '–'}</td></tr>
          <tr><td>New Google reviews</td><td class="r">${ms.newRev}${num(st.reviewTarget) ? ' / ' + num(st.reviewTarget) : ''}</td></tr>
          <tr><td>New WhatsApp contacts</td><td class="r">${ms.waAdds}</td></tr>
          <tr><td>Waste</td><td class="r money">${aed(ms.waste)}</td></tr>
          <tr><td>Complaints</td><td class="r">${ms.compl}</td></tr>
          <tr><td>Cash difference (month)</td><td class="r money">${aed(ms.cashDiff)}</td></tr>
        </table>
      </div>
      <button class="btn wa block" data-act="report">📲 Send ${D === todayStr() ? "today's" : 'this day\'s'} report on WhatsApp</button>
      <div class="row" style="margin-top:10px">
        <button class="btn ghost" data-act="settings">⚙️ Settings & backup</button>
        <button class="btn ghost" data-act="help">❓ How to use</button>
      </div>
      <p class="muted small" style="margin-top:14px">Data is saved on this phone only. Make a backup every week (Settings → Download backup).</p>`;
  }

  function viewChecks() {
    const cur = sub.checks;
    const segs = DATA.checklists.map(cl => { const p = checkPct(D, cl); return `<button class="${cur === cl.id ? 'on' : ''}" data-sub="checks:${cl.id}">${cl.title}${p != null ? `<span class="pct">${pctTxt(p)}</span>` : ''}</button>`; }).join('')
      + `<button class="${cur === 'weekly' ? 'on' : ''}" data-sub="checks:weekly">Weekly & licences</button>`;
    if (cur === 'weekly') return `<div class="seg">${segs}</div>` + viewWeekly();
    const cl = DATA.checklists.find(c => c.id === cur);
    const st = (S.checks[D] || {})[cl.id] || {};
    const p = checkPct(D, cl);
    return `<div class="seg">${segs}</div>
      <div class="card"><div class="spread"><div><b>${esc(cl.fullTitle)}</b><div class="muted">${esc(cl.intro)}</div></div><div class="total">${pctTxt(p)}</div></div>
      <div class="bar ${p != null && p < .9 ? 'red' : ''}"><i style="width:${Math.round((p || 0) * 100)}%"></i></div></div>
      <p class="hint">Tap a task: <b>✓ done</b> → <b>✗ not done</b> → <b>N/A</b> → clear.</p>
      ${cl.sections.map(sec => `<div class="secname">${esc(sec.name)}</div>` + sec.tasks.map(([id, text, who]) => {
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

  function viewLogs() {
    const cur = sub.logs;
    const segs = [['temps', 'Temperature'], ['waste', 'Waste'], ['complaints', 'Complaints']]
      .map(([k, n]) => `<button class="${cur === k ? 'on' : ''}" data-sub="logs:${k}">${n}</button>`).join('');
    let body = '';
    if (cur === 'temps') {
      const list = S.temps.filter(t => t.date === D).sort((a, b) => a.time.localeCompare(b.time));
      const units = [...new Set(S.temps.map(t => t.unit))].slice(-20);
      body = `<div class="card"><b>Add a reading</b>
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
      const mt = S.waste.filter(w => monthKey(w.date) === monthKey(D)).reduce((a, w) => a + num(w.cost), 0);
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
      const counts = {}; S.complaints.filter(c => monthKey(c.date) === monthKey(D)).forEach(c => counts[c.type] = (counts[c.type] || 0) + 1);
      body = `<div class="card"><b>Log a complaint or feedback</b>
        <div class="grid2"><div><label class="f">Channel</label><select class="i" id="cCh">${DATA.channels.map(r => `<option>${r}</option>`).join('')}</select></div>
        <div><label class="f">Type</label><select class="i" id="cType">${DATA.complaintTypes.map(r => `<option>${r}</option>`).join('')}</select></div></div>
        <label class="f">Guest / table / order no.</label><input class="i" id="cWho">
        <label class="f">What went wrong</label><textarea class="i" id="cWhat" rows="2"></textarea>
        <label class="f">What we did</label><textarea class="i" id="cDid" rows="2" placeholder="e.g. Replaced dish, said sorry, removed from bill"></textarea>
        <label class="row" style="margin-top:10px"><input type="checkbox" id="cRes"> Resolved</label>
        <button class="btn red block" data-act="addcompl" style="margin-top:12px">Save</button></div>
        <div class="card"><b>Not resolved (${open.length})</b>
        ${open.length ? open.map(c => complItem(c)).join('') : '<p class="muted">None 🎉</p>'}</div>
        ${Object.keys(counts).length ? `<div class="card"><b>Most common this month</b>${Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="item"><span>${esc(k)}</span><b>${v}</b></div>`).join('')}</div>` : ''}
        <div class="card"><b>Recently resolved</b>${recent.length ? recent.map(c => complItem(c)).join('') : '<p class="muted">None yet.</p>'}</div>`;
    }
    return `<div class="seg">${segs}</div>${body}`;
  }
  function complItem(c) {
    return `<div class="item"><div class="main"><div class="name">${esc(c.type)} · ${esc(c.channel)}</div>
      <div class="muted small">${nice(c.date)}${c.who ? ' · ' + esc(c.who) : ''}<br>${esc(c.what)}${c.did ? '<br><b>Done:</b> ' + esc(c.did) : ''}</div></div>
      ${c.resolved ? '<span class="chip ok">Resolved</span>' : `<button class="btn sm" data-act="resolve" data-id="${esc(c.id)}">Mark resolved</button>`}
      <button class="del" data-del="complaints:${esc(c.id)}">✕</button></div>`;
  }

  function viewStock() {
    const cats = [...new Set(S.stock.map(i => i.cat))];
    const ord = S.stock.filter(i => stockStatus(i) === 'order' || stockStatus(i) === 'low');
    return `<div class="card"><div class="spread"><div><b>Stock count</b><div class="muted">Type what you have now. Set a <b>par</b> (how much you need until the next delivery) and a <b>reorder</b> level once.</div></div></div>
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
              <div class="par">${has(it.par) ? 'par ' + esc(it.par) + ' ' + esc(it.unit) : esc(it.unit) + ' · no par set'}${q ? ' · <b>buy ' + q + '</b>' : ''}${it.counted ? ' · ' + nice(it.counted) : ''}</div></div>
              <input type="number" inputmode="decimal" placeholder="count" value="${esc(it.count)}" data-stock="${esc(it.id)}:count">${chip}</div>`;
        }).join('')}</div>`).join('')}
      ${stockEdit ? '<p class="hint">Par = full level. Reorder = when it falls to this, ORDER NOW shows.</p>' : ''}`;
  }

  function viewSales() {
    const s = S.sales[D] || {};
    const total = salesTotal(s); const avg = num(s.bills) ? total / num(s.bills) : null;
    const diff = has(s.cashExpected) && has(s.cashCounted) ? num(s.cashCounted) - num(s.cashExpected) : null;
    const prev = prevReviewCount(D); const newRev = has(s.reviews) && prev != null ? num(s.reviews) - prev : null;
    const fld = (k, label, ph = '') => `<div><label class="f">${label}</label><input class="i money" type="number" inputmode="decimal" data-sale="${k}" value="${esc(s[k])}" placeholder="${ph}"></div>`;
    const mk = monthKey(D); const days = Object.keys(S.sales).filter(k => monthKey(k) === mk).sort();
    const ms = monthStats(D);
    return `<div class="card"><div class="spread"><b>Sales for ${nice(D)}</b><div class="total money">${aed(total)}</div></div>
        <div class="grid2">${fld('dinein', 'Dine-in (AED)')}${fld('takeaway', 'Takeaway (AED)')}${fld('whatsapp', 'WhatsApp / phone (AED)')}${fld('talabat', 'Talabat (AED)')}${fld('keeta', 'Keeta (AED)')}${fld('otherapps', 'Other apps (AED)')}</div>
        <h3>Bills & guests</h3>
        <div class="grid2">${fld('bills', 'Total bills / orders')}${fld('guests', 'Dine-in guests')}</div>
        <p class="muted">Average bill: <b class="money">${avg != null ? aed(avg) : '–'}</b></p>
        <h3>Cash check</h3>
        <div class="grid2">${fld('cashExpected', 'Cash expected (POS)')}${fld('cashCounted', 'Cash counted')}</div>
        <p class="muted">Difference: <b class="money" style="color:${diff != null && Math.abs(diff) > 20 ? 'var(--red)' : 'inherit'}">${diff != null ? aed(diff) : '–'}</b></p>
        <h3>Growth</h3>
        <div class="grid2">${fld('reviews', 'Google reviews (total on profile)')}${fld('waContacts', 'WhatsApp contacts added')}</div>
        <p class="muted">New reviews today: <b>${newRev != null ? newRev : '–'}</b></p>
        <label class="f">Notes (weather, events, problems)</label><textarea class="i" rows="2" data-sale="notes">${esc(s.notes || '')}</textarea>
      </div>
      <div class="card"><div class="spread"><b>${esc(monthName(D))}</b><b class="money">${aed(ms.total)}</b></div>
        <table class="t"><tr><th>Day</th><th class="r">Sales</th><th class="r">Bills</th><th class="r">Avg</th></tr>
        ${days.filter(k => salesTotal(S.sales[k]) > 0).map(k => { const x = S.sales[k]; const t = salesTotal(x);
          return `<tr data-goto="${esc(k)}" style="cursor:pointer"><td>${nice(k)}</td><td class="r money">${aed(t)}</td><td class="r">${num(x.bills) || '–'}</td><td class="r money">${num(x.bills) ? aed(t / num(x.bills)) : '–'}</td></tr>`; }).join('') || '<tr><td colspan="4" class="muted">No sales entered this month yet.</td></tr>'}
        </table></div>`;
  }

  function viewTeam() {
    const cur = sub.team;
    const segs = [['attendance', 'Attendance'], ['staff', 'Staff & documents'], ['scores', 'Monthly scores']]
      .map(([k, n]) => `<button class="${cur === k ? 'on' : ''}" data-sub="team:${k}">${n}</button>`).join('');
    if (!S.staff.length && cur !== 'staff') return `<div class="seg">${segs}</div><div class="card"><p>No staff added yet.</p><button class="btn red" data-act="addstaff">+ Add staff member</button></div>`;
    let body = '';
    if (cur === 'attendance') {
      const at = S.attendance[D] || {};
      const c = (k) => Object.values(at).filter(v => v === k).length;
      body = `<div class="card"><div class="spread"><b>Attendance · ${nice(D)}</b><span class="muted">P ${c('P')} · L ${c('L')} · A ${c('A')}</span></div>
        <p class="hint">P present · L late · A absent · OFF day off · SICK</p>
        ${S.staff.map(p => `<div class="item"><div class="main"><div class="name">${esc(p.name)}</div><div class="muted small">${esc(p.role)}</div></div>
          <div class="att">${['P', 'L', 'A', 'OFF', 'SICK'].map(k => `<button class="${k} ${at[p.id] === k ? 'on' : ''}" data-att="${esc(p.id)}:${k}">${k}</button>`).join('')}</div></div>`).join('')}</div>
        <div class="card"><b>This month so far</b><table class="t"><tr><th>Name</th><th class="r">Late</th><th class="r">Absent</th></tr>
        ${S.staff.map(p => { let l = 0, a = 0; Object.entries(S.attendance).forEach(([d, v]) => { if (monthKey(d) === monthKey(D)) { if (v[p.id] === 'L') l++; if (v[p.id] === 'A') a++; } });
          return `<tr><td>${esc(p.name)}</td><td class="r">${l}</td><td class="r" style="color:${a ? 'var(--red)' : 'inherit'}">${a}</td></tr>`; }).join('')}</table></div>`;
    } else if (cur === 'staff') {
      body = `<div class="card"><div class="spread"><b>Team</b><button class="btn sm red" data-act="addstaff">+ Add</button></div>
        ${S.staff.length ? S.staff.map(p => { const h = expiryState(p.health), v = expiryState(p.visa); const worst = [h, v].filter(Boolean).sort((a, b) => a.left - b.left)[0];
          return `<div class="item" data-act="editstaff" data-id="${esc(p.id)}" style="cursor:pointer"><div class="main"><div class="name">${esc(p.name)}</div>
            <div class="muted small">${esc(p.role)}${p.phone ? ' · ' + esc(p.phone) : ''}<br>Health card: ${p.health ? nice(p.health) : '–'} · Visa/EID: ${p.visa ? nice(p.visa) : '–'}</div></div>
            ${worst ? `<span class="chip ${worst.st}">${worst.txt}</span>` : '<span class="chip grey">Add dates</span>'}</div>`; }).join('') : '<p class="muted">Add your team so you can track attendance and document expiry.</p>'}</div>`;
    } else {
      const mk = monthKey(D); const sc = (S.scores || {})[mk] || {};
      const cats = ['Punctuality', 'Hygiene', 'Speed', 'Quality', 'Customer care', 'Upselling', 'Teamwork'];
      body = `<div class="card"><b>Scores for ${esc(monthName(D))}</b><p class="hint">Score 1–5 at month end. Reward the top scorer; coach anyone under 3.</p>
        ${S.staff.map(p => { const v = sc[p.id] || {}; const vals = cats.map(c => num(v[c])).filter(x => x > 0); const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
          const lab = avg == null ? '' : avg >= 4.5 ? ['ok', 'Star'] : avg >= 3.5 ? ['ok', 'Good'] : avg >= 3 ? ['warn', 'OK'] : ['bad', 'Needs coaching'];
          return `<div style="padding:10px 0;border-bottom:1px solid var(--line)"><div class="spread"><b>${esc(p.name)}</b>${avg != null ? `<span class="chip ${lab[0]}">${avg.toFixed(1)} · ${lab[1]}</span>` : ''}</div>
            <div class="grid4" style="margin-top:6px">${cats.map(c => `<label class="small muted">${c}<select class="i" data-score="${esc(mk)}:${esc(p.id)}:${c}" style="padding:6px">
              <option value=""></option>${[1, 2, 3, 4, 5].map(n => `<option ${num(v[c]) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`).join('')}</div></div>`; }).join('')}</div>`;
    }
    return `<div class="seg">${segs}</div>${body}`;
  }

  // ---------- sheets (modals) ----------
  function openSheet(html) { const s = $('#sheet'); s.innerHTML = `<div class="panel">${html}</div>`; s.classList.remove('hidden'); }
  function closeSheet() { $('#sheet').classList.add('hidden'); $('#sheet').innerHTML = ''; }
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.remove('hidden'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.add('hidden'), 2200); }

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
  function settingsSheet() {
    const s = S.settings;
    openSheet(`<h2>Settings & backup</h2>
      <label class="f">Manager name</label><input class="i" id="setMgr" value="${esc(s.manager)}">
      <label class="f">Owner's WhatsApp number (reports go here)</label><input class="i" id="setPhone" type="tel" placeholder="e.g. 971501234567 – country code, no + or spaces" value="${esc(s.ownerPhone)}">
      <div class="grid2"><div><label class="f">Monthly sales target (AED)</label><input class="i" id="setTarget" type="number" inputmode="numeric" value="${esc(s.salesTarget)}"></div>
      <div><label class="f">Monthly new reviews target</label><input class="i" id="setRev" type="number" inputmode="numeric" value="${esc(s.reviewTarget)}"></div></div>
      <button class="btn red block" data-act="savesettings" style="margin-top:14px">Save settings</button>
      <h3>Backup</h3>
      <p class="muted">Everything is stored on this phone only. Download a backup every week and keep it on Google Drive or send it to yourself on WhatsApp. If the phone is lost or the browser data is cleared, a backup is the only way to get the data back.</p>
      <div class="row"><button class="btn" data-act="export">⬇️ Download backup</button>
      <label class="btn ghost">⬆️ Restore backup<input type="file" accept="application/json,.json" id="importFile" hidden></label></div>
      <h3>Danger zone</h3>
      <button class="btn ghost" style="color:#b33" data-act="reset">Erase all data on this phone</button>
      <div style="margin-top:16px"><button class="btn ghost block" data-act="close">Close</button></div>`);
  }
  function helpSheet() {
    openSheet(`<h2>How to use Aflak Ops</h2>
      <ol style="padding-left:18px;line-height:1.55">
        <li><b>Opening:</b> Checks → Opening and Kitchen. Log fridge and freezer temperatures (Logs → Temperature). Mark attendance (Team).</li>
        <li><b>During service:</b> watch the Service standards. Log any complaint as soon as it happens (Logs → Complaints).</li>
        <li><b>Afternoon:</b> count meat, chicken, dairy and veg (Stock), then tap <b>Share order list</b> to send it to the supplier.</li>
        <li><b>Closing:</b> Kitchen closing, Closing checklist, evening temperatures, waste. Enter today's numbers (Sales), then <b>Send report</b> from Home.</li>
        <li><b>Monday:</b> check the Home page month numbers with the team. Praise one person, fix one problem.</li>
        <li><b>Month end:</b> Team → Monthly scores. Look at Weekly & licences.</li>
      </ol>
      <p class="muted">Use ‹ › at the top to look at or fill in another day. The date turns gold when you are not on today.</p>
      <p class="muted">Install: in Chrome tap ⋮ → <b>Add to Home screen</b> (iPhone Safari: Share → <b>Add to Home Screen</b>). It then works offline like an app.</p>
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
    const parts = [['Dine-in', 'dinein'], ['Takeaway', 'takeaway'], ['WhatsApp', 'whatsapp'], ['Talabat', 'talabat'], ['Keeta', 'keeta'], ['Other apps', 'otherapps']].filter(([, k]) => num(s[k])).map(([n, k]) => `${n} ${Math.round(num(s[k]))}`);
    if (parts.length) L.push(parts.join(' · '));
    if (num(s.bills)) L.push(`Bills: ${num(s.bills)} · Avg bill: ${aed(t / num(s.bills))}${num(s.guests) ? ' · Guests: ' + num(s.guests) : ''}`);
    if (has(s.cashExpected) && has(s.cashCounted)) L.push(`Cash difference: ${aed(num(s.cashCounted) - num(s.cashExpected))}`);
    const ms = monthStats(date); const tg = num(S.settings.salesTarget);
    L.push(`Month so far: ${aed(ms.total)}${tg ? ' of ' + aed(tg) + ' (' + pctTxt(ms.total / tg) + ')' : ''}`);
    L.push('');
    L.push('✅ *Checklists*');
    L.push(DATA.checklists.map(cl => `${cl.title} ${pctTxt(checkPct(date, cl))}`).join(' · '));
    const missed = [];
    DATA.checklists.forEach(cl => { const st = (S.checks[date] || {})[cl.id] || {}; allTasks(cl).forEach(([id, text]) => { if (st[id] === 'no') missed.push(`✗ ${text}`); }); });
    if (missed.length) L.push(...missed.slice(0, 8), ...(missed.length > 8 ? [`…and ${missed.length - 8} more`] : []));
    L.push('');
    const temps = S.temps.filter(x => x.date === date); const bad = temps.filter(x => !tempOk(x));
    L.push(`🌡️ Temperatures: ${temps.length} logged, ${bad.length ? bad.length + ' NOT OK' : 'all OK'}`);
    bad.forEach(x => L.push(`• ${x.unit} ${x.reading}°C${x.action ? ' – ' + x.action : ' – no action written'}`));
    const w = S.waste.filter(x => x.date === date);
    if (w.length) L.push(`🗑️ Waste: ${aed(w.reduce((a, x) => a + num(x.cost), 0))} (${w.map(x => x.item).join(', ')})`);
    const cToday = S.complaints.filter(x => x.date === date); const open = S.complaints.filter(x => !x.resolved).length;
    L.push(`😟 Complaints today: ${cToday.length}${cToday.length ? ' (' + cToday.map(x => x.type).join(', ') + ')' : ''} · Open: ${open}`);
    const ord = S.stock.filter(i => stockStatus(i) === 'order');
    if (ord.length) L.push(`📦 Order now: ${ord.map(i => i.name + (orderQty(i) ? ' ' + orderQty(i) + i.unit : '')).join(', ')}`);
    const at = S.attendance[date] || {};
    const late = S.staff.filter(p => at[p.id] === 'L').map(p => p.name), abs = S.staff.filter(p => at[p.id] === 'A').map(p => p.name);
    if (S.staff.length) L.push(`👥 Staff: ${Object.values(at).filter(v => v === 'P' || v === 'L').length} present${late.length ? ' · Late: ' + late.join(', ') : ''}${abs.length ? ' · Absent: ' + abs.join(', ') : ''}`);
    const prev = prevReviewCount(date);
    if (has(s.reviews)) L.push(`⭐ Google reviews: ${num(s.reviews)}${prev != null ? ' (+' + Math.max(0, num(s.reviews) - prev) + ' today)' : ''}`);
    if (num(s.waContacts)) L.push(`📲 New WhatsApp contacts: ${num(s.waContacts)}`);
    if (s.notes) { L.push(''); L.push(`📝 ${s.notes}`); }
    return L.join('\n');
  }
  function openWhatsApp(text, phone) {
    const p = (phone || '').replace(/[^0-9]/g, '');
    const url = (p ? `https://wa.me/${p}` : 'https://wa.me/') + '?text=' + encodeURIComponent(text);
    window.open(url, '_blank');
  }

  // ---------- backup validation ----------
  const ID = /^[a-z0-9]{1,40}$/, DAY = /^\d{4}-\d{2}-\d{2}$/, MON = /^\d{4}-\d{2}$/;
  function validBackup(d) {
    const arr = (a) => Array.isArray(a) ? a : [];
    const idsOk = ['temps', 'waste', 'complaints', 'stock', 'staff', 'licences'].every(k => arr(d[k]).every(x => x && ID.test(String(x.id))));
    const daysOk = ['checks', 'sales', 'attendance'].every(k => Object.keys(d[k] || {}).every(x => DAY.test(x)));
    const recOk = Object.values(d.recurring || {}).every(x => DAY.test(String(x)));
    const tempsOk = arr(d.temps).every(t => DATA.tempTypes.some(y => y.id === t.type) && DAY.test(String(t.date)));
    const datesOk = ['waste', 'complaints'].every(k => arr(d[k]).every(x => DAY.test(String(x.date))));
    const scoresOk = Object.keys(d.scores || {}).every(x => MON.test(x));
    return idsOk && daysOk && recOk && tempsOk && datesOk && scoresOk;
  }

  // ---------- events ----------
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-tab],[data-act],[data-sub],[data-task],[data-go],[data-del],[data-att],[data-goto]');
    if (!el) return;
    if (el.dataset.tab) { tab = el.dataset.tab; render(); window.scrollTo(0, 0); return; }
    if (el.dataset.sub) { const [t, s] = el.dataset.sub.split(':'); sub[t] = s; render(); return; }
    if (el.dataset.go) { const [t, s] = el.dataset.go.split(':'); tab = t; if (s) sub[t] = s; render(); window.scrollTo(0, 0); return; }
    if (el.dataset.goto) { D = el.dataset.goto; render(); window.scrollTo(0, 0); return; }
    if (el.dataset.task) {
      const [cl, id] = el.dataset.task.split(':');
      const day = S.checks[D] = S.checks[D] || {}; const st = day[cl] = day[cl] || {};
      const next = { '': 'done', done: 'no', no: 'na', na: '' }[st[id] || ''];
      if (next) st[id] = next; else delete st[id];
      save(); render(); return;
    }
    if (el.dataset.del) {
      const [coll, id] = el.dataset.del.split(':');
      if (!confirm('Delete this entry?')) return;
      S[coll] = S[coll].filter(x => x.id !== id); save(); render(); return;
    }
    if (el.dataset.att) {
      const [pid, k] = el.dataset.att.split(':'); const at = S.attendance[D] = S.attendance[D] || {};
      if (at[pid] === k) delete at[pid]; else at[pid] = k; save(); render(); return;
    }
    const act = el.dataset.act;
    if (act && el.tagName === 'A') e.preventDefault();
    switch (act) {
      case 'day': D = addDays(D, +el.dataset.d); render(); break;
      case 'today': D = todayStr(); render(); break;
      case 'close': closeSheet(); break;
      case 'settings': settingsSheet(); break;
      case 'help': helpSheet(); break;
      case 'report': {
        if (!S.settings.ownerPhone) toast('Tip: add the owner\'s WhatsApp number in Settings');
        openWhatsApp(buildReport(D), S.settings.ownerPhone); break;
      }
      case 'savesettings': {
        S.settings.manager = $('#setMgr').value.trim(); S.settings.ownerPhone = $('#setPhone').value.replace(/[^0-9]/g, '');
        S.settings.salesTarget = $('#setTarget').value; S.settings.reviewTarget = $('#setRev').value;
        save(); closeSheet(); render(); toast('Settings saved'); break;
      }
      case 'export': {
        const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `aflak-backup-${todayStr()}.json`;
        document.body.appendChild(a); a.click(); a.remove(); toast('Backup downloaded'); break;
      }
      case 'reset': {
        if (confirm('Erase ALL data on this phone? Download a backup first. This cannot be undone.') && confirm('Are you sure?')) {
          S = fresh(); save(); closeSheet(); render(); toast('All data erased');
        } break;
      }
      case 'addtemp': {
        const unit = $('#tUnit').value.trim(), reading = $('#tRead').value;
        if (!unit || !has(reading)) { toast('Enter the unit and the reading'); break; }
        const now = new Date(); const time = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
        const t = { id: uid(), date: D, time, type: $('#tType').value, unit, reading: num(reading), by: $('#tBy').value.trim(), action: $('#tAct').value.trim() };
        S.temps.push(t); save(); render();
        toast(tempOk(t) ? 'Saved ✓ OK' : '⚠️ NOT OK – write the action taken'); break;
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
      case 'resolve': {
        const c = S.complaints.find(x => x.id === el.dataset.id); const did = prompt('What did we do to fix it?', c.did || '');
        if (did === null) break; c.did = did; c.resolved = true; save(); render(); break;
      }
      case 'recdone': S.recurring[el.dataset.id] = D; save(); render(); toast('Marked done'); break;
      case 'addlic': { const n = prompt('Document name'); if (n) { S.licences.push({ id: uid(), name: n.trim(), expiry: '' }); save(); render(); } break; }
      case 'stockedit': stockEdit = !stockEdit; render(); break;
      case 'additem': {
        const name = prompt('Item name (e.g. Pickle / achar)'); if (!name) break;
        const cat = prompt('Category (Meat, Dairy, Veg, Dry, Spices, Drinks, Fuel, Packaging, Cleaning)', 'Dry') || 'Other';
        const unit = prompt('Unit (kg, L, pcs, box…)', 'kg') || '';
        S.stock.push({ id: uid(), name: name.trim(), cat: cat.trim(), unit: unit.trim(), par: '', reorder: '', count: '', counted: '' }); save(); render(); break;
      }
      case 'sharestock': {
        const list = S.stock.filter(i => stockStatus(i) === 'order' || stockStatus(i) === 'low');
        if (!list.length) { toast('Nothing to order – enter counts and par levels first'); break; }
        const txt = `*Aflak Restaurant – order list* (${nice(D)})\n\n` + list.map(i => `• ${i.name}: ${orderQty(i) != null ? orderQty(i) + ' ' + i.unit : 'please send'}`).join('\n') + `\n\nThank you`;
        openWhatsApp(txt, ''); break;
      }
      case 'addstaff': staffSheet(); break;
      case 'editstaff': staffSheet(S.staff.find(p => p.id === el.dataset.id)); break;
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
        try { const d = JSON.parse(r.result); if (!d.checks || !d.sales || !validBackup(d)) throw 0;
          if (confirm('Replace the data on this phone with this backup?')) { S = d; for (const k in F) if (S[k] == null) S[k] = fresh()[k]; save(); closeSheet(); render(); toast('Backup restored'); }
        } catch (x) { toast('That file is not an Aflak backup'); }
      };
      r.readAsText(el.files[0]); return;
    }
    if (el.dataset.lic) { S.licences.find(l => l.id === el.dataset.lic).expiry = el.value; save(); render(); return; }
    if (el.dataset.score) {
      const [mk, pid, c] = el.dataset.score.split(':'); S.scores = S.scores || {};
      const m = S.scores[mk] = S.scores[mk] || {}; const p = m[pid] = m[pid] || {}; p[c] = el.value; save(); render(); return;
    }
    if (el.dataset.stock) {
      const [id, k] = el.dataset.stock.split(':'); const it = S.stock.find(x => x.id === id);
      it[k] = el.value; if (k === 'count') it.counted = D; save(); render(); return;
    }
    if (el.dataset.sale) { const s = S.sales[D] = S.sales[D] || {}; s[el.dataset.sale] = el.value; save(); render(); return; }
  });
  $('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') closeSheet(); });

  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
