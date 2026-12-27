/* FabFlow: shop floor job scheduler for a one-person sheet-metal shop.
   Plain JS, no dependencies. Data persists in localStorage; seeded demo data
   is used on first run. Due dates in the seed data are relative to today so
   the board always shows a late job and an at-risk job on first load. */
'use strict';

var STORAGE_KEY = 'fabflow-data-v1';
var STATUSES = ['queued', 'cutting', 'bending', 'finishing', 'ready', 'delivered'];
var STATUS_LABELS = {
  queued: 'Queued',
  cutting: 'Cutting',
  bending: 'Bending',
  finishing: 'Finishing',
  ready: 'Ready to deliver',
  delivered: 'Delivered'
};
/* Stage index per status: ops at or after this index are still to do. */
var STAGE_OP_INDEX = { queued: 0, cutting: 0, bending: 1, finishing: 2, ready: 3, delivered: 4 };
var OP_DEFS = [
  { key: 'cut', label: 'Laser cut' },
  { key: 'bend', label: 'Bend' },
  { key: 'finish', label: 'Finish / deburr' },
  { key: 'deliver', label: 'Pack and deliver' }
];
var MATERIALS = ['Aluminum 5052-H32', 'Aluminum 6061-T6', 'Mild Steel A36', 'Stainless 304', 'Copper C110', 'Brass C260'];
var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
var TIMELINE_DAYS = 10;

/* ------------------------------------------------------------------ */
/* Dates                                                               */
/* ------------------------------------------------------------------ */

function pad(n) { return (n < 10 ? '0' : '') + n; }
function isoOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function todayStr() { return isoOf(new Date()); }
function isoOffset(days) {
  var d = new Date();
  d.setDate(d.getDate() + days);
  return isoOf(d);
}
function parseDate(s) {
  var p = String(s).split('-');
  return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
}
function fmtDate(iso) {
  var d = parseDate(iso);
  return MONTHS[d.getMonth()] + ' ' + d.getDate();
}
function fmtDateLong(iso) {
  var d = parseDate(iso);
  return MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
}
function daysUntilDue(job, today) {
  return Math.round((parseDate(job.dueDate) - parseDate(today)) / 86400000);
}
function dueText(job, today) {
  var n = daysUntilDue(job, today);
  if (n < 0) return Math.abs(n) === 1 ? '1 day overdue' : Math.abs(n) + ' days overdue';
  if (n === 0) return 'due today';
  if (n === 1) return 'due tomorrow';
  return 'due in ' + n + ' days';
}

/* ------------------------------------------------------------------ */
/* Seed data                                                           */
/* ------------------------------------------------------------------ */

function op(key, hours) { return { key: key, hours: hours }; }

function seedData() {
  return {
    settings: { capacityHoursPerDay: 8 },
    jobs: [
      { id: 'j01', jobNo: 'FF-101', customer: 'NorthPeak Outdoors', po: 'NPO-2214', part: 'Aluminum Mounting Bracket 3x3x0.125"', material: 'Aluminum 5052-H32', qty: 50, dueDate: isoOffset(-2), status: 'cutting', order: 1, notes: 'Repeat order. Customer asked for a call before delivery.', ops: [op('cut', 3), op('bend', 2), op('finish', 1), op('deliver', 0.5)] },
      { id: 'j02', jobNo: 'FF-102', customer: 'Cascade Marine Works', po: 'CMW-8841', part: 'C110 Copper Bus Bar 1x0.25x12"', material: 'Copper C110', qty: 10, dueDate: isoOffset(1), status: 'queued', order: 1, notes: 'Copper is on hand. Quote good for 7 days from order date.', ops: [op('cut', 4), op('bend', 2.5), op('finish', 1.5), op('deliver', 0.5)] },
      { id: 'j03', jobNo: 'FF-103', customer: 'Puget Sound RV', po: 'PSRV-5520', part: 'Steel Gusset Bracket 4x4x0.125"', material: 'Mild Steel A36', qty: 24, dueDate: isoOffset(3), status: 'bending', order: 1, notes: '', ops: [op('cut', 2.5), op('bend', 2), op('finish', 0.5), op('deliver', 0.5)] },
      { id: 'j04', jobNo: 'FF-104', customer: 'Evergreen Enclosures', po: 'EE-1093', part: 'Aluminum Console Panel 12x18x0.063"', material: 'Aluminum 5052-H32', qty: 8, dueDate: isoOffset(4), status: 'cutting', order: 2, notes: 'Panels need a clean deburr, no sharp edges.', ops: [op('cut', 2), op('bend', 1), op('finish', 1), op('deliver', 0.5)] },
      { id: 'j05', jobNo: 'FF-105', customer: 'Salish Boatworks', po: 'SB-3377', part: '304 Stainless Enclosure Panel', material: 'Stainless 304', qty: 6, dueDate: isoOffset(5), status: 'finishing', order: 1, notes: 'Marine job. Keep certs with the delivery.', ops: [op('cut', 3), op('bend', 2), op('finish', 1.5), op('deliver', 0.5)] },
      { id: 'j06', jobNo: 'FF-106', customer: 'NorthPeak Outdoors', po: 'NPO-2219', part: 'C110 Copper Grounding Strap 0.5x0.032x18"', material: 'Copper C110', qty: 30, dueDate: isoOffset(6), status: 'queued', order: 2, notes: '', ops: [op('cut', 2), op('finish', 1), op('deliver', 0.5)] },
      { id: 'j07', jobNo: 'FF-107', customer: 'Rainier Fabrication', po: 'RF-7712', part: 'Aluminum Mounting Plate 6x8x0.125"', material: 'Aluminum 6061-T6', qty: 12, dueDate: isoOffset(7), status: 'ready', order: 1, notes: 'Customer picks up Friday.', ops: [op('cut', 2), op('bend', 1), op('finish', 1), op('deliver', 0.5)] },
      { id: 'j08', jobNo: 'FF-108', customer: 'Cascade Marine Works', po: 'CMW-8850', part: 'C110 Copper Heat Sink Plate 4x6x0.125"', material: 'Copper C110', qty: 4, dueDate: isoOffset(9), status: 'queued', order: 3, notes: '', ops: [op('cut', 2), op('bend', 1), op('finish', 1), op('deliver', 0.5)] },
      { id: 'j09', jobNo: 'FF-109', customer: 'Puget Sound RV', po: 'PSRV-5526', part: 'Brass C260 Nameplate', material: 'Brass C260', qty: 20, dueDate: isoOffset(12), status: 'queued', order: 4, notes: 'Engraving is done by the finishing partner.', ops: [op('cut', 1.5), op('finish', 1), op('deliver', 0.5)] },
      { id: 'j10', jobNo: 'FF-110', customer: 'Evergreen Enclosures', po: 'EE-1088', part: 'Aluminum Mounting Bracket 3x3x0.125"', material: 'Aluminum 5052-H32', qty: 40, dueDate: isoOffset(-4), status: 'delivered', order: 1, notes: 'Delivered on time.', ops: [op('cut', 3), op('bend', 2), op('finish', 1), op('deliver', 0.5)] }
    ]
  };
}

/* ------------------------------------------------------------------ */
/* Storage                                                             */
/* ------------------------------------------------------------------ */

var memoryFallback = null;

function normalizeDb(parsed) {
  if (!parsed || !Array.isArray(parsed.jobs)) return null;
  var jobs = [];
  var seenIds = {};
  parsed.jobs.forEach(function (j) {
    if (!j || typeof j.id !== 'string' || typeof j.jobNo !== 'string') return;
    if (seenIds[j.id]) return; /* duplicate id: keep the first, later ones are unreachable */
    if (STATUSES.indexOf(j.status) < 0) return;
    if (typeof j.dueDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(j.dueDate)) return;
    var ops = [];
    if (Array.isArray(j.ops)) {
      j.ops.forEach(function (o) {
        if (o && typeof o.key === 'string' && OP_DEFS.some(function (d) { return d.key === o.key; })) {
          var h = Number(o.hours);
          if (isFinite(h) && h > 0) ops.push({ key: o.key, hours: h });
        }
      });
    }
    if (!ops.length) return;
    seenIds[j.id] = true;
    jobs.push({
      id: j.id,
      jobNo: j.jobNo,
      customer: String(j.customer || ''),
      po: String(j.po || ''),
      part: String(j.part || ''),
      material: MATERIALS.indexOf(j.material) >= 0 ? j.material : MATERIALS[0],
      qty: Math.max(1, Math.round(Number(j.qty) || 1)),
      dueDate: j.dueDate,
      status: j.status,
      order: Number(j.order) || 1,
      notes: String(j.notes || ''),
      ops: ops
    });
  });
  if (!jobs.length) return null;
  var cap = 8;
  if (parsed.settings && isFinite(Number(parsed.settings.capacityHoursPerDay)) && Number(parsed.settings.capacityHoursPerDay) >= 1) {
    cap = Math.min(24, Number(parsed.settings.capacityHoursPerDay)); /* same 1-24 range the capacity input enforces */
  }
  return { settings: { capacityHoursPerDay: cap }, jobs: jobs };
}

function loadDb() {
  try {
    var raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      var parsed = normalizeDb(JSON.parse(raw));
      if (parsed) return parsed;
    }
  } catch (e) { /* localStorage unavailable, fall through */ }
  var seeded = seedData();
  saveDb(seeded);
  return seeded;
}

function saveDb(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    memoryFallback = data; /* keep working in-memory if storage is blocked */
  }
}

var db = loadDb();

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function $(id) { return document.getElementById(id); }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function uid(prefix) { return prefix + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
function fmtHours(h) { return String(Number(Number(h).toFixed(1))); }
function opLabel(key) {
  var d = OP_DEFS.filter(function (x) { return x.key === key; })[0];
  return d ? d.label : key;
}
function opIndex(key) {
  for (var i = 0; i < OP_DEFS.length; i++) if (OP_DEFS[i].key === key) return i;
  return -1;
}
function download(filename, text, mime) {
  var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(url); }, 500);
}
function csvCell(v) {
  var s = String(v == null ? '' : v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/* ------------------------------------------------------------------ */
/* Scheduling math                                                     */
/* ------------------------------------------------------------------ */

/* Hours still to work on a job: ops at or after the current stage. */
function remainingHours(job) {
  var from = STAGE_OP_INDEX[job.status];
  var total = 0;
  job.ops.forEach(function (o) {
    if (opIndex(o.key) >= from) total += Number(o.hours) || 0;
  });
  return total;
}

function doneOps(job) {
  var from = STAGE_OP_INDEX[job.status];
  var n = 0;
  job.ops.forEach(function (o) { if (opIndex(o.key) < from) n++; });
  return n;
}

function currentOp(job) {
  if (job.status === 'delivered') return null;
  var from = STAGE_OP_INDEX[job.status];
  var next = null;
  var best = Infinity;
  job.ops.forEach(function (o) {
    var idx = opIndex(o.key);
    if (idx >= from && idx < best) { best = idx; next = o; }
  });
  return next;
}

function totalHours(job) {
  return job.ops.reduce(function (a, o) { return a + (Number(o.hours) || 0); }, 0);
}

/* Schedule active jobs in due date order, earliest first, filling each
   day up to capacity. Returns per-day bookings for the first dayCount
   days plus a projected finish date per job. */
function scheduleJobs(jobs, capacityPerDay, startDateStr, dayCount) {
  var cap = Math.max(1, Number(capacityPerDay) || 8);
  var start = parseDate(startDateStr);
  var days = [];
  for (var i = 0; i < dayCount; i++) {
    var d = new Date(start.getTime());
    d.setDate(d.getDate() + i);
    days.push({ date: isoOf(d), booked: 0, entries: [] });
  }
  var projectedFinish = {};
  var active = jobs.filter(function (j) { return j.status !== 'delivered'; });
  active.forEach(function (j) {
    if (remainingHours(j) <= 0) projectedFinish[j.id] = startDateStr;
  });
  active = active.filter(function (j) { return remainingHours(j) > 0; });
  active.sort(function (a, b) {
    if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
    return a.jobNo < b.jobNo ? -1 : 1;
  });
  var dayIdx = 0;
  var dayLeft = cap;
  function dayDate(idx) {
    var d = new Date(start.getTime());
    d.setDate(d.getDate() + idx);
    return isoOf(d);
  }
  active.forEach(function (job) {
    var left = remainingHours(job);
    while (left > 0) {
      if (dayLeft <= 0) { dayIdx++; dayLeft = cap; }
      var take = Math.min(left, dayLeft);
      if (dayIdx < days.length) {
        days[dayIdx].booked += take;
        days[dayIdx].entries.push({ jobId: job.id, hours: take });
      }
      left -= take;
      dayLeft -= take;
    }
    projectedFinish[job.id] = dayDate(dayIdx);
  });
  return { days: days, projectedFinish: projectedFinish };
}

function jobFlag(job, projectedFinish, today) {
  if (job.status === 'delivered') return 'done';
  if (daysUntilDue(job, today) < 0) return 'late';
  var proj = projectedFinish[job.id];
  if (proj && proj > job.dueDate) return 'at-risk';
  if (daysUntilDue(job, today) <= 2 && remainingHours(job) > 0 &&
      (job.status === 'queued' || job.status === 'cutting')) return 'at-risk';
  return 'on-track';
}

function whyText(job, flag, projectedFinish, today) {
  var proj = projectedFinish[job.id];
  var cur = currentOp(job);
  var curText = cur ? opLabel(cur.key) + ' (' + fmtHours(cur.hours) + ' hrs)' : 'no work left';
  if (flag === 'late') {
    var overdue = Math.abs(daysUntilDue(job, today));
    var past = proj ? Math.round((parseDate(proj) - parseDate(job.dueDate)) / 86400000) : 0;
    return 'Due ' + fmtDateLong(job.dueDate) + ', ' + overdue + (overdue === 1 ? ' day' : ' days') + ' overdue. ' +
      fmtHours(remainingHours(job)) + ' hrs of work remain, next step is ' + curText + '. ' +
      (proj ? 'Projected finish ' + fmtDateLong(proj) + (past > 0 ? ', ' + past + (past === 1 ? ' day' : ' days') + ' past due.' : ', on the due date.') : '');
  }
  if (flag === 'at-risk') {
    if (proj && proj > job.dueDate) {
      return 'Projected finish ' + fmtDateLong(proj) + ' is past the due date ' + fmtDateLong(job.dueDate) + '. ' +
        fmtHours(remainingHours(job)) + ' hrs remain, currently ' + STATUS_LABELS[job.status].toLowerCase() + '.';
    }
    var dt = dueText(job, today);
    dt = dt.charAt(0).toUpperCase() + dt.slice(1);
    return dt + ' and still ' + STATUS_LABELS[job.status].toLowerCase() +
      ' with ' + fmtHours(remainingHours(job)) + ' hrs of work left. Projected finish ' +
      (proj ? fmtDateLong(proj) : 'unknown') + ' leaves no slack.';
  }
  return '';
}

/* ------------------------------------------------------------------ */
/* State changes                                                       */
/* ------------------------------------------------------------------ */

function findJob(id) {
  var found = null;
  db.jobs.forEach(function (j) { if (j.id === id) found = j; });
  return found;
}

function nextJobNo() {
  var max = 100;
  db.jobs.forEach(function (j) {
    var n = parseInt(String(j.jobNo).replace(/\D/g, ''), 10);
    if (isFinite(n) && n > max) max = n;
  });
  return 'FF-' + (max + 1);
}

function renumberColumn(status) {
  var col = db.jobs.filter(function (j) { return j.status === status; })
    .sort(function (a, b) { return (a.order - b.order) || (a.jobNo < b.jobNo ? -1 : 1); });
  col.forEach(function (j, i) { j.order = i + 1; });
}

function setStatus(job, newStatus) {
  var old = job.status;
  job.status = newStatus;
  var col = db.jobs.filter(function (j) { return j.status === newStatus; });
  var maxOrder = 0;
  col.forEach(function (j) { if (j.order > maxOrder) maxOrder = j.order; });
  job.order = maxOrder + 1;
  if (old !== newStatus) renumberColumn(old);
  saveDb(db);
}

function advanceJob(id) {
  var job = findJob(id);
  if (!job) return;
  var i = STATUSES.indexOf(job.status);
  if (i >= 0 && i < STATUSES.length - 1) setStatus(job, STATUSES[i + 1]);
}

function retreatJob(id) {
  var job = findJob(id);
  if (!job) return;
  var i = STATUSES.indexOf(job.status);
  if (i > 0) setStatus(job, STATUSES[i - 1]);
}

function moveJobWithin(id, dir) {
  var job = findJob(id);
  if (!job) return;
  renumberColumn(job.status); /* normalize orders first, imported data may tie */
  var col = db.jobs.filter(function (j) { return j.status === job.status; })
    .sort(function (a, b) { return (a.order - b.order) || (a.jobNo < b.jobNo ? -1 : 1); });
  var idx = -1;
  col.forEach(function (j, i) { if (j.id === id) idx = i; });
  var swap = idx + dir;
  if (idx < 0 || swap < 0 || swap >= col.length) return;
  var tmp = col[idx].order;
  col[idx].order = col[swap].order;
  col[swap].order = tmp;
  saveDb(db);
}

function deleteJob(id) {
  db.jobs = db.jobs.filter(function (j) { return j.id !== id; });
  saveDb(db);
}

function upsertJob(data) {
  if (data.id) {
    var job = findJob(data.id);
    if (!job) return null;
    job.customer = data.customer;
    job.po = data.po;
    job.part = data.part;
    job.material = data.material;
    job.qty = data.qty;
    job.dueDate = data.dueDate;
    job.notes = data.notes;
    job.ops = data.ops;
    saveDb(db);
    return job;
  }
  var col = db.jobs.filter(function (j) { return j.status === 'queued'; });
  var maxOrder = 0;
  col.forEach(function (j) { if (j.order > maxOrder) maxOrder = j.order; });
  var created = {
    id: uid('j'),
    jobNo: nextJobNo(),
    customer: data.customer,
    po: data.po,
    part: data.part,
    material: data.material,
    qty: data.qty,
    dueDate: data.dueDate,
    status: 'queued',
    order: maxOrder + 1,
    notes: data.notes,
    ops: data.ops
  };
  db.jobs.push(created);
  saveDb(db);
  return created;
}

/* ------------------------------------------------------------------ */
/* Rendering                                                           */
/* ------------------------------------------------------------------ */

var currentView = 'board';
var schedule = null;

function flagPill(flag) {
  if (flag === 'late') return '<span class="pill out">Late</span>';
  if (flag === 'at-risk') return '<span class="pill low">At risk</span>';
  if (flag === 'done') return '<span class="pill ok">Delivered</span>';
  return '<span class="pill info">On track</span>';
}

function flagLabel(flag) {
  return { late: 'Late', 'at-risk': 'At risk', done: 'Delivered', 'on-track': 'On track' }[flag] || flag;
}

function statusPill(status) {
  var cls = status === 'delivered' ? 'ok' : (status === 'queued' ? 'neutral' : 'info');
  return '<span class="pill ' + cls + '">' + esc(STATUS_LABELS[status]) + '</span>';
}

function renderStats() {
  var today = todayStr();
  var active = db.jobs.filter(function (j) { return j.status !== 'delivered'; });
  var hours = 0;
  var late = 0;
  var risk = 0;
  active.forEach(function (j) {
    hours += remainingHours(j);
    var f = jobFlag(j, schedule.projectedFinish, today);
    if (f === 'late') late++;
    if (f === 'at-risk') risk++;
  });
  $('statActive').textContent = String(active.length);
  $('statHours').textContent = fmtHours(hours);
  $('statRisk').textContent = String(risk);
  $('statLate').textContent = String(late);
  $('attentionBadge').textContent = (late + risk) > 0 ? String(late + risk) : '';
}

function renderBoard() {
  var today = todayStr();
  var html = '';
  STATUSES.forEach(function (status) {
    var col = db.jobs.filter(function (j) { return j.status === status; })
      .sort(function (a, b) { return (a.order - b.order) || (a.jobNo < b.jobNo ? -1 : 1); });
    html += '<div class="board-col"><h3>' + esc(STATUS_LABELS[status]) + '</h3><div class="col-count">' + col.length + (col.length === 1 ? ' job' : ' jobs') + '</div>';
    if (!col.length) {
      html += '<div class="col-empty">No jobs here.</div>';
    }
    col.forEach(function (job, idx) {
      var flag = jobFlag(job, schedule.projectedFinish, today);
      var done = doneOps(job);
      var total = job.ops.length;
      var pct = total ? Math.round((done / total) * 100) : 0;
      var cur = currentOp(job);
      var dueCls = flag === 'late' ? 'late' : (flag === 'at-risk' ? 'risk' : '');
      var progCls = flag === 'late' ? 'late' : (flag === 'at-risk' ? 'risk' : '');
      var sIdx = STATUSES.indexOf(status);
      html += '<div class="job-card flag-' + flag + '" data-open="' + esc(job.id) + '">' +
        '<div class="job-no">' + esc(job.jobNo) + ' ' + flagPill(flag) + '</div>' +
        '<div class="job-part">' + esc(job.part) + '</div>' +
        '<div class="job-meta">' + esc(job.customer) + ' · PO ' + esc(job.po) + '</div>' +
        '<div class="job-meta">' + esc(job.material) + ' · Qty ' + job.qty + '</div>' +
        '<div class="job-due ' + dueCls + '">Due ' + esc(fmtDate(job.dueDate)) + ' · ' + esc(dueText(job, today)) + '</div>' +
        '<div class="job-ops">' + (cur ? 'Now: ' + esc(opLabel(cur.key)) : 'All ops complete') + ' · ' + fmtHours(remainingHours(job)) + ' hrs left</div>' +
        '<div class="progress ' + progCls + '"><span style="width:' + pct + '%"></span></div>' +
        '<div class="card-actions">' +
          '<button type="button" data-action="retreat" data-id="' + esc(job.id) + '" ' + (sIdx === 0 ? 'disabled' : '') + '>‹ Prev</button>' +
          '<button type="button" data-action="advance" data-id="' + esc(job.id) + '" ' + (sIdx === STATUSES.length - 1 ? 'disabled' : '') + '>Next ›</button>' +
          '<button type="button" data-action="up" data-id="' + esc(job.id) + '" ' + (idx === 0 ? 'disabled' : '') + '>↑</button>' +
          '<button type="button" data-action="down" data-id="' + esc(job.id) + '" ' + (idx === col.length - 1 ? 'disabled' : '') + '>↓</button>' +
        '</div></div>';
    });
    html += '</div>';
  });
  $('board').innerHTML = html;
}

function renderTimeline() {
  var today = todayStr();
  var cap = db.settings.capacityHoursPerDay;
  var active = db.jobs.filter(function (j) { return j.status !== 'delivered'; });
  var totalLeft = 0;
  active.forEach(function (j) { totalLeft += remainingHours(j); });
  var lastDay = schedule.days[schedule.days.length - 1];
  var bookedThrough = today;
  for (var i = schedule.days.length - 1; i >= 0; i--) {
    if (schedule.days[i].booked > 0) { bookedThrough = schedule.days[i].date; break; }
  }
  $('capacitySummary').textContent = active.length + ' active jobs, ' + fmtHours(totalLeft) +
    ' hrs of work remaining. At ' + fmtHours(cap) + ' hrs per day the shop is booked through ' +
    fmtDateLong(bookedThrough) + '. Last day shown is ' + fmtDateLong(lastDay.date) + '.';
  var html = '';
  schedule.days.forEach(function (day) {
    var pct = Math.min(100, Math.round((day.booked / cap) * 100));
    var full = day.booked >= cap;
    var isToday = day.date === today;
    var d = parseDate(day.date);
    var weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
    html += '<div class="day-card' + (full ? ' full' : '') + (isToday ? ' today' : '') + '">' +
      '<h3>' + weekday + ', ' + esc(fmtDate(day.date)) + (isToday ? ' (today)' : '') + '</h3>' +
      '<div class="day-sub">' + fmtHours(day.booked) + ' of ' + fmtHours(cap) + ' hrs booked</div>' +
      '<div class="cap-bar' + (full ? ' full' : '') + '"><span style="width:' + pct + '%"></span></div>';
    if (day.entries.length) {
      html += '<ul>';
      day.entries.forEach(function (e) {
        var job = findJob(e.jobId);
        html += '<li>' + esc(job ? job.jobNo : e.jobId) + ' · ' + fmtHours(e.hours) + ' hrs' + (job ? ' · ' + esc(job.part) : '') + '</li>';
      });
      html += '</ul>';
    } else {
      html += '<ul><li>Open capacity.</li></ul>';
    }
    html += '</div>';
  });
  $('timeline').innerHTML = html;
}

function renderAttention() {
  var today = todayStr();
  var late = [];
  var risk = [];
  db.jobs.forEach(function (j) {
    var f = jobFlag(j, schedule.projectedFinish, today);
    if (f === 'late') late.push(j);
    if (f === 'at-risk') risk.push(j);
  });
  late.sort(function (a, b) { return a.dueDate < b.dueDate ? -1 : 1; });
  risk.sort(function (a, b) { return a.dueDate < b.dueDate ? -1 : 1; });
  function itemHtml(job, flag) {
    return '<li><span class="sev ' + (flag === 'late' ? 'out' : 'low') + '">' + esc(job.jobNo) + ' · ' + esc(job.part) + '</span> ' +
      esc(job.customer) + ' · PO ' + esc(job.po) + ' · Qty ' + job.qty +
      '<span class="why">' + esc(whyText(job, flag, schedule.projectedFinish, today)) + '</span></li>';
  }
  $('lateList').innerHTML = late.length ? late.map(function (j) { return itemHtml(j, 'late'); }).join('') :
    '<li>Nothing late. Every active job is due today or later.</li>';
  $('riskList').innerHTML = risk.length ? risk.map(function (j) { return itemHtml(j, 'at-risk'); }).join('') :
    '<li>Nothing at risk. No job is projected to finish past its due date.</li>';
}

function renderJobsTable() {
  var today = todayStr();
  var q = ($('searchInput').value || '').toLowerCase();
  var statusF = $('statusFilter').value;
  var flagF = $('flagFilter').value;
  var rows = db.jobs.filter(function (j) {
    if (statusF !== 'all' && j.status !== statusF) return false;
    var f = jobFlag(j, schedule.projectedFinish, today);
    if (flagF !== 'all' && f !== flagF) return false;
    if (q) {
      var hay = (j.jobNo + ' ' + j.customer + ' ' + j.po + ' ' + j.part).toLowerCase();
      if (hay.indexOf(q) < 0) return false;
    }
    return true;
  });
  rows.sort(function (a, b) { return a.dueDate < b.dueDate ? -1 : (a.dueDate > b.dueDate ? 1 : (a.jobNo < b.jobNo ? -1 : 1)); });
  var html = '';
  rows.forEach(function (j) {
    var f = jobFlag(j, schedule.projectedFinish, today);
    html += '<tr class="clickable" data-open="' + esc(j.id) + '">' +
      '<td><strong>' + esc(j.jobNo) + '</strong></td>' +
      '<td>' + esc(j.customer) + '</td>' +
      '<td>' + esc(j.po) + '</td>' +
      '<td>' + esc(j.part) + '<br><span style="color:var(--muted);font-size:12.5px">' + esc(j.material) + '</span></td>' +
      '<td class="num">' + j.qty + '</td>' +
      '<td>' + esc(fmtDate(j.dueDate)) + '<br><span style="color:var(--muted);font-size:12.5px">' + esc(dueText(j, today)) + '</span></td>' +
      '<td>' + statusPill(j.status) + '</td>' +
      '<td>' + flagPill(f) + '</td>' +
      '<td class="num">' + fmtHours(remainingHours(j)) + '</td>' +
      '<td><button type="button" class="small" data-action="edit" data-id="' + esc(j.id) + '">Edit</button> ' +
      '<button type="button" class="small danger" data-action="delete" data-id="' + esc(j.id) + '">Delete</button></td></tr>';
  });
  $('jobsBody').innerHTML = html;
  $('jobsEmpty').hidden = rows.length > 0;
}

function recomputeSchedule() {
  schedule = scheduleJobs(db.jobs, db.settings.capacityHoursPerDay, todayStr(), TIMELINE_DAYS);
}

function renderAll() {
  recomputeSchedule();
  renderStats();
  renderBoard();
  renderTimeline();
  renderAttention();
  renderJobsTable();
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

function openJobModal(job) {
  var isEdit = !!job;
  var data = job || {
    id: null, customer: '', po: '', part: '', material: MATERIALS[0], qty: 10,
    dueDate: isoOffset(7), notes: '',
    ops: [op('cut', 2), op('bend', 1), op('finish', 1), op('deliver', 0.5)]
  };
  var opRows = OP_DEFS.map(function (def) {
    var existing = null;
    data.ops.forEach(function (o) { if (o.key === def.key) existing = o; });
    var checked = existing ? ' checked' : '';
    var hours = existing ? existing.hours : (def.key === 'cut' ? 2 : (def.key === 'bend' ? 1 : (def.key === 'finish' ? 1 : 0.5)));
    return '<div class="op-row"><label><input type="checkbox" class="op-include" data-op="' + def.key + '"' + checked + '> ' + esc(def.label) + '</label>' +
      '<input type="number" class="op-hours" data-op="' + def.key + '" min="0.5" max="40" step="0.5" value="' + hours + '" aria-label="' + esc(def.label) + ' hours">' +
      '<span style="font-size:13px;color:var(--muted)">hours</span></div>';
  }).join('');
  var matOptions = MATERIALS.map(function (m) {
    return '<option value="' + esc(m) + '"' + (m === data.material ? ' selected' : '') + '>' + esc(m) + '</option>';
  }).join('');
  $('modalBox').innerHTML =
    '<h2>' + (isEdit ? 'Edit job ' + esc(data.jobNo) : 'Add a job') + '</h2>' +
    '<div class="form-grid">' +
      '<div class="field"><label for="fCustomer">Customer</label><input id="fCustomer" type="text" value="' + esc(data.customer) + '"></div>' +
      '<div class="field"><label for="fPo">PO number</label><input id="fPo" type="text" value="' + esc(data.po) + '"></div>' +
      '<div class="field full"><label for="fPart">Part</label><input id="fPart" type="text" value="' + esc(data.part) + '"></div>' +
      '<div class="field"><label for="fMaterial">Material</label><select id="fMaterial">' + matOptions + '</select></div>' +
      '<div class="field"><label for="fQty">Quantity</label><input id="fQty" type="number" min="1" step="1" value="' + data.qty + '"></div>' +
      '<div class="field"><label for="fDue">Due date</label><input id="fDue" type="date" value="' + esc(data.dueDate) + '"></div>' +
      '<div class="field full"><label>Operations (hours each)</label>' + opRows + '</div>' +
      '<div class="field full"><label for="fNotes">Notes</label><textarea id="fNotes">' + esc(data.notes) + '</textarea></div>' +
    '</div>' +
    '<p class="form-error" id="formError"></p>' +
    '<div class="modal-actions">' +
      '<button type="button" id="modalCancel">Cancel</button>' +
      '<button type="button" class="primary" id="modalSave">' + (isEdit ? 'Save changes' : 'Add job') + '</button>' +
    '</div>';
  $('modalBackdrop').classList.remove('hidden');
  $('modalCancel').addEventListener('click', closeModal);
  $('modalSave').addEventListener('click', function () { saveJobModal(data.id); });
}

function closeModal() {
  $('modalBackdrop').classList.add('hidden');
  $('modalBox').innerHTML = '';
}

function saveJobModal(id) {
  var ops = [];
  var ok = true;
  document.querySelectorAll('.op-include').forEach(function (cb) {
    if (!cb.checked) return;
    var key = cb.getAttribute('data-op');
    var input = document.querySelector('.op-hours[data-op="' + key + '"]');
    var h = Number(input ? input.value : 0);
    if (!isFinite(h) || h <= 0) ok = false;
    else ops.push({ key: key, hours: h });
  });
  var err = $('formError');
  var customer = $('fCustomer').value.trim();
  var part = $('fPart').value.trim();
  var qty = Math.round(Number($('fQty').value));
  var due = $('fDue').value;
  if (!customer) { err.textContent = 'Customer is required.'; return; }
  if (!part) { err.textContent = 'Part is required.'; return; }
  if (!isFinite(qty) || qty < 1) { err.textContent = 'Quantity must be at least 1.'; return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) { err.textContent = 'Pick a due date.'; return; }
  if (!ok || !ops.length) { err.textContent = 'Include at least one operation with hours above 0.'; return; }
  upsertJob({
    id: id,
    customer: customer,
    po: $('fPo').value.trim(),
    part: part,
    material: $('fMaterial').value,
    qty: qty,
    dueDate: due,
    notes: $('fNotes').value.trim(),
    ops: ops
  });
  closeModal();
  renderAll();
}

/* ------------------------------------------------------------------ */
/* Export / import                                                     */
/* ------------------------------------------------------------------ */

function exportCsv() {
  var today = todayStr();
  var lines = ['Job,Customer,PO,Part,Material,Qty,Due date,Status,Flag,Hours remaining,Current operation,Notes'];
  var rows = db.jobs.slice().sort(function (a, b) { return a.dueDate < b.dueDate ? -1 : 1; });
  rows.forEach(function (j) {
    var f = jobFlag(j, schedule.projectedFinish, today);
    var cur = currentOp(j);
    lines.push([
      j.jobNo, j.customer, j.po, j.part, j.material, j.qty, j.dueDate,
      STATUS_LABELS[j.status], flagLabel(f), fmtHours(remainingHours(j)), cur ? opLabel(cur.key) : '', j.notes
    ].map(csvCell).join(','));
  });
  download('fabflow-jobs.csv', lines.join('\n'), 'text/csv;charset=utf-8');
}

function exportJson() {
  download('fabflow-data.json', JSON.stringify(db, null, 2), 'application/json');
}

function importJsonFile(file) {
  var reader = new FileReader();
  reader.onload = function () {
    try {
      var parsed = normalizeDb(JSON.parse(String(reader.result)));
      if (!parsed) throw new Error('bad file');
      db = parsed;
      saveDb(db);
      $('capacityInput').value = String(db.settings.capacityHoursPerDay);
      renderAll();
    } catch (e) {
      window.alert('That file could not be imported. It does not look like FabFlow data.');
    }
  };
  reader.readAsText(file);
}

/* ------------------------------------------------------------------ */
/* Wiring                                                              */
/* ------------------------------------------------------------------ */

function switchView(view) {
  currentView = view;
  var titles = { board: 'Job Board', timeline: 'Timeline & Capacity', attention: 'Needs Attention', jobs: 'All Jobs' };
  document.querySelectorAll('.nav-btn').forEach(function (b) {
    b.classList.toggle('active', b.getAttribute('data-view') === view);
  });
  document.querySelectorAll('.view').forEach(function (v) {
    v.classList.toggle('active', v.id === 'view-' + view);
  });
  $('viewTitle').textContent = titles[view];
}

document.querySelectorAll('.nav-btn').forEach(function (b) {
  b.addEventListener('click', function () { switchView(b.getAttribute('data-view')); });
});

$('addJobBtn').addEventListener('click', function () { openJobModal(null); });
$('exportCsvBtn').addEventListener('click', exportCsv);
$('exportJsonBtn').addEventListener('click', exportJson);
$('importJsonBtn').addEventListener('click', function () { $('importFile').click(); });
$('importFile').addEventListener('change', function (e) {
  if (e.target.files && e.target.files[0]) importJsonFile(e.target.files[0]);
  e.target.value = '';
});
$('resetBtn').addEventListener('click', function () {
  if (window.confirm('Reset FabFlow to the original sample jobs? Your changes will be lost.')) {
    db = seedData();
    saveDb(db);
    $('capacityInput').value = String(db.settings.capacityHoursPerDay);
    renderAll();
  }
});
$('capacityInput').addEventListener('change', function () {
  var v = Number($('capacityInput').value);
  if (isFinite(v) && v >= 1 && v <= 24) {
    db.settings.capacityHoursPerDay = v;
    saveDb(db);
    renderAll();
  } else {
    $('capacityInput').value = String(db.settings.capacityHoursPerDay);
  }
});
$('searchInput').addEventListener('input', renderJobsTable);
$('statusFilter').addEventListener('change', renderJobsTable);
$('flagFilter').addEventListener('change', renderJobsTable);

$('board').addEventListener('click', function (e) {
  var btn = e.target.closest ? e.target.closest('[data-action]') : null;
  if (btn) {
    e.stopPropagation();
    var id = btn.getAttribute('data-id');
    var action = btn.getAttribute('data-action');
    if (action === 'advance') advanceJob(id);
    if (action === 'retreat') retreatJob(id);
    if (action === 'up') moveJobWithin(id, -1);
    if (action === 'down') moveJobWithin(id, 1);
    renderAll();
    return;
  }
  var card = e.target.closest ? e.target.closest('[data-open]') : null;
  if (card) openJobModal(findJob(card.getAttribute('data-open')));
});

$('jobsBody').addEventListener('click', function (e) {
  var btn = e.target.closest ? e.target.closest('[data-action]') : null;
  if (btn) {
    e.stopPropagation();
    var id = btn.getAttribute('data-id');
    if (btn.getAttribute('data-action') === 'edit') { openJobModal(findJob(id)); return; }
    if (btn.getAttribute('data-action') === 'delete') {
      var job = findJob(id);
      if (job && window.confirm('Delete job ' + job.jobNo + ' (' + job.part + ')?')) {
        deleteJob(id);
        renderAll();
      }
      return;
    }
  }
  var row = e.target.closest ? e.target.closest('[data-open]') : null;
  if (row) openJobModal(findJob(row.getAttribute('data-open')));
});

$('modalBackdrop').addEventListener('click', function (e) {
  if (e.target === $('modalBackdrop')) closeModal();
});

$('capacityInput').value = String(db.settings.capacityHoursPerDay);
renderAll();
