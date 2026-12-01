/* Signal: offline-first prioritization workspace. Vanilla JS, no build step, no network calls. */
(() => {
"use strict";

// ---------- constants ----------
const KEY = "signal.v1", BROKEN = "signal.v1.broken";
const THEMES = ["Growth", "Retention", "Enterprise", "Expansion", "Innovation"];
const STAGES = ["now", "next", "later"];
const STAGE_LABEL = {now: "Now", next: "Next", later: "Later"};
const STAGE_NOTE = {now: "In progress", next: "Planned", later: "Discovery queue"};
const IMPACTS = [0.25, 0.5, 1, 2, 3];
const IMPACT_LABEL = {"0.25": "Minimal", "0.5": "Low", "1": "Medium", "2": "High", "3": "Massive"};
const SEGMENTS = ["Enterprise", "SMB", "Self-serve"];
const SOURCES = ["Sales call", "Support ticket", "Interview", "Survey"];
const QUAD_LABEL = {"quick-wins": "Quick wins", "big-bets": "Big bets", "fill-ins": "Fill-ins", "money-pits": "Money pits"};
const MAX_OPP = 50, MAX_EV = 300;

// ---------- small helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NS = "http://www.w3.org/2000/svg";

function h(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  let value;
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k === "data") for (const [dk, dv] of Object.entries(v)) n.dataset[dk] = dv;
    else if (k === "value") value = v;
    else if (k === "checked" || k === "disabled" || k === "selected") n[k] = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  add(n, kids);
  if (value !== undefined) n.value = value;
  return n;
}
function add(n, kids) {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) add(n, k);
    else n.append(k.nodeType ? k : document.createTextNode(String(k)));
  }
}
function s(tag, attrs, ...kids) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "text") n.textContent = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (k === "data") for (const [dk, dv] of Object.entries(v)) n.dataset[dk] = dv;
    else n.setAttribute(k, v);
  }
  for (const k of kids) if (k) n.append(k);
  return n;
}

const ICONS = {
  logo: '<circle cx="12" cy="13" r="2.2" fill="currentColor" stroke="none"/><path d="M7.5 13a4.5 4.5 0 0 1 9 0"/><path d="M4.5 13a7.5 7.5 0 0 1 15 0"/>',
  board: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16M15 4v10"/>',
  matrix: '<circle cx="8" cy="15.5" r="2.5"/><circle cx="16" cy="8" r="3"/><path d="M3.5 3.5v17h17"/>',
  evidence: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v10a1.5 1.5 0 0 1-1.5 1.5H9l-5 4z"/><path d="M8 9h8M8 12.5h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  more: '<circle cx="5.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/>',
  download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/>',
  upload: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 19.5h14"/>',
  refresh: '<path d="M19.5 11A7.5 7.5 0 1 0 17.3 16.3"/><path d="M19.5 4.5V11H13"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.9 12.5h9.2L17.5 7M10 11v5.5M14 11v5.5"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  warn: '<path d="M12 4.5l9 15.5H3z"/><path d="M12 10v4M12 17v.01"/>',
  bolt: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  chevron: '<path d="M6.5 9.5l5.5 5.5 5.5-5.5"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.01"/>'
};
function icon(name) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.75");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.innerHTML = ICONS[name] || "";
  return svg;
}
function hydrateIcons(root = document) {
  for (const n of $$("[data-icon]", root)) { if (!n.firstChild) n.append(icon(n.dataset.icon)); }
}

const pad = (n) => String(n).padStart(2, "0");
function today() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function fmtDate(iso) {
  const d = new Date(iso + "T00:00:00");
  if (isNaN(d)) return iso;
  const opts = {day: "numeric", month: "short"};
  if (d.getFullYear() !== new Date().getFullYear()) opts.year = "numeric";
  return d.toLocaleDateString("en-GB", opts);
}
const uid = (p) => p + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
const norm = (t) => String(t).trim().replace(/\s+/g, " ");
const nkey = (t) => norm(t).toLowerCase();
const fmtInt = (n) => Number(n).toLocaleString("en-US");
const fmt1 = (n) => Number(n).toLocaleString("en-US", {minimumFractionDigits: 1, maximumFractionDigits: 1});
function compact(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(n % 1e6 ? 1 : 0).replace(/\.0$/, "") + "M";
  if (n >= 1e4) return Math.round(n / 1e3) + "k";
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, "") + "k";
  return String(n);
}
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

// ---------- rules ----------
const value = (o) => o.reach * o.impact * o.confidence / 100;
const score = (o) => value(o) / o.effort;
const formula = (o) => `(${fmtInt(o.reach)} × ${o.impact} × ${o.confidence}%) ÷ ${o.effort}`;
function median(a) {
  const x = [...a].sort((p, q) => p - q), n = x.length;
  return n % 2 ? x[(n - 1) / 2] : (x[n / 2 - 1] + x[n / 2]) / 2;
}
function quadrantMap(list) {
  const out = {};
  if (!list.length) return {map: out, medE: 0, medV: 0};
  const medE = median(list.map((o) => o.effort)), medV = median(list.map(value));
  for (const o of list) {
    const high = value(o) > medV, left = o.effort <= medE;
    out[o.id] = high ? (left ? "quick-wins" : "big-bets") : (left ? "fill-ins" : "money-pits");
  }
  return {map: out, medE, medV};
}
const byScore = (a, b) => (score(b) - score(a)) || a.title.localeCompare(b.title, "en", {sensitivity: "base"});
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// ---------- validation ----------
function titleProblem(raw, ignoreId, list) {
  const t = norm(raw);
  if (!t) return "Enter a title (1–80 characters).";
  if (t.length > 80) return `That title is ${t.length} characters long; the limit is 80.`;
  if ((list || S.opportunities).some((o) => o.id !== ignoreId && nkey(o.title) === nkey(t))) return "An opportunity with this title already exists.";
  return "";
}
function quoteProblem(raw) {
  const t = String(raw).trim();
  if (!t) return "Write or paste what the customer said (1–500 characters).";
  if (t.length > 500) return `That quote is ${t.length} characters long; the limit is 500.`;
  return "";
}
const isStr = (v) => typeof v === "string";
function cleanOpp(o, i) {
  const at = `opportunity ${i + 1}`;
  if (!o || typeof o !== "object" || Array.isArray(o)) return {error: `${at} is not an object`};
  if (!isStr(o.id) || !o.id) return {error: `${at} has no id`};
  if (!isStr(o.title) || !norm(o.title) || norm(o.title).length > 80) return {error: `${at} has an invalid title`};
  if (!STAGES.includes(o.stage)) return {error: `${at} has an invalid stage`};
  if (!THEMES.includes(o.theme)) return {error: `${at} has an invalid theme`};
  if (!Number.isInteger(o.reach) || o.reach < 0 || o.reach > 1e6) return {error: `${at} has an invalid reach`};
  if (!IMPACTS.includes(o.impact)) return {error: `${at} has an invalid impact`};
  if (!Number.isInteger(o.confidence) || o.confidence < 10 || o.confidence > 100 || o.confidence % 10) return {error: `${at} has an invalid confidence`};
  if (typeof o.effort !== "number" || !isFinite(o.effort) || o.effort < 0.5 || o.effort > 52 || (o.effort * 2) % 1) return {error: `${at} has an invalid effort`};
  if (o.note != null && (!isStr(o.note) || o.note.length > 600)) return {error: `${at} has an invalid note`};
  return {ok: {id: o.id, title: norm(o.title), theme: o.theme, stage: o.stage, reach: o.reach, impact: o.impact,
    confidence: o.confidence, effort: o.effort, note: o.note || "", created: isStr(o.created) ? o.created : today()}};
}
function cleanEvidence(e, i, ids) {
  const at = `evidence item ${i + 1}`;
  if (!e || typeof e !== "object" || Array.isArray(e)) return {error: `${at} is not an object`};
  if (!isStr(e.id) || !e.id) return {error: `${at} has no id`};
  if (!isStr(e.quote) || quoteProblem(e.quote)) return {error: `${at} has an invalid quote`};
  if (!SEGMENTS.includes(e.segment)) return {error: `${at} has an invalid segment`};
  if (!SOURCES.includes(e.source)) return {error: `${at} has an invalid source`};
  if (e.who != null && !isStr(e.who)) return {error: `${at} has an invalid name`};
  if (e.company != null && !isStr(e.company)) return {error: `${at} has an invalid company`};
  if (e.opportunityId != null && (!isStr(e.opportunityId) || !ids.has(e.opportunityId))) return {error: `${at} links to an unknown opportunity`};
  return {ok: {id: e.id, quote: e.quote.trim(), who: e.who || "", company: e.company || "", segment: e.segment, source: e.source,
    date: isStr(e.date) ? e.date : today(), opportunityId: e.opportunityId || null}};
}
function validateState(d) {
  if (!d || typeof d !== "object" || Array.isArray(d)) return {error: "the file is not a Signal workspace"};
  if (d.version !== 1) return {error: `version ${JSON.stringify(d.version)} is not supported (only version 1)`};
  if (!Array.isArray(d.opportunities)) return {error: "opportunities are missing"};
  const evidence = d.evidence === undefined ? [] : d.evidence;
  if (!Array.isArray(evidence)) return {error: "evidence must be a list"};
  if (d.opportunities.length > MAX_OPP) return {error: `more than ${MAX_OPP} opportunities`};
  if (evidence.length > MAX_EV) return {error: `more than ${MAX_EV} evidence items`};
  const opps = [], ids = new Set(), titles = new Set();
  for (const [i, raw] of d.opportunities.entries()) {
    const r = cleanOpp(raw, i);
    if (r.error) return r;
    if (ids.has(r.ok.id)) return {error: `opportunity ${i + 1} repeats an id`};
    if (titles.has(nkey(r.ok.title))) return {error: `opportunity ${i + 1} repeats a title`};
    ids.add(r.ok.id); titles.add(nkey(r.ok.title)); opps.push(r.ok);
  }
  const evs = [], evIds = new Set();
  for (const [i, raw] of evidence.entries()) {
    const r = cleanEvidence(raw, i, ids);
    if (r.error) return r;
    if (evIds.has(r.ok.id)) return {error: `evidence item ${i + 1} repeats an id`};
    evIds.add(r.ok.id); evs.push(r.ok);
  }
  return {ok: {version: 1, opportunities: opps, evidence: evs, seeded: d.seeded === true}};
}

// ---------- sample data ----------
function seed() {
  const o = (id, title, theme, stage, reach, impact, confidence, effort, note) =>
    ({id: "o_" + id, title, theme, stage, reach, impact, confidence, effort, note, created: "2026-12-01"});
  const e = (n, who, company, segment, source, date, quote, link) =>
    ({id: "e_s" + String(n).padStart(2, "0"), quote, who, company, segment, source, date, opportunityId: link ? "o_" + link : null});
  return {
    version: 1, seeded: true,
    opportunities: [
      o("bulk", "Bulk edit for records", "Retention", "now", 2400, 1, 90, 4, "Select many records and change a field once instead of row by row."),
      o("usage", "Usage alerts before quota is hit", "Retention", "now", 850, 3, 70, 3.5, "Warn account owners as they approach a plan limit, with a link to adjust."),
      o("sso", "SSO for enterprise teams", "Enterprise", "next", 1200, 2, 80, 3, "SAML single sign-on for teams whose security review requires it."),
      o("onboard", "Smarter onboarding checklist", "Growth", "next", 3100, 2, 70, 3.5, "A checklist that adapts to team size and what has already been set up."),
      o("churn", "Automated churn risk alerts", "Retention", "next", 920, 2, 80, 5, "Flag accounts whose activity drops before the renewal conversation."),
      o("webhook", "Custom webhook triggers", "Enterprise", "next", 1400, 1, 70, 7, "Let teams send events to their own tools when records change."),
      o("invite", "Self-serve team invites", "Growth", "later", 1800, 1, 50, 2, "Invite links that teammates can use without waiting for an admin."),
      o("roles", "Granular role permissions", "Enterprise", "later", 650, 2, 60, 5, "Roles beyond admin and member, scoped to projects."),
      o("summary", "AI summaries of feedback", "Innovation", "later", 500, 3, 30, 8, "Cluster and summarize incoming feedback into draft themes."),
      o("mobile", "Mobile approvals", "Expansion", "later", 2200, 0.5, 60, 4, "Approve requests from a phone without opening the full app."),
      o("market", "Partner marketplace", "Expansion", "later", 300, 3, 40, 12, "A directory where partners list integrations for customers to find.")
    ],
    evidence: [
      e(1, "Maya Okafor", "Northwind Logistics", "Enterprise", "Sales call", "2026-11-27", "Our security team won't sign off without single sign-on. We have 450 seats ready to roll out the day that's in place.", "sso"),
      e(2, "Tomas Lindgren", "Halden Freight", "Enterprise", "Interview", "2026-11-24", "Every new hire needs another password and another ticket to IT. SAML would end that conversation.", "sso"),
      e(3, "Priya Raman", "Fernhill Studios", "SMB", "Support ticket", "2026-11-26", "I set everything up myself and still had no idea what to do first. A short list of next steps would have saved me a week.", "onboard"),
      e(4, "Jonas Weber", "Marlow & Finch", "Self-serve", "Survey", "2026-11-22", "The first ten minutes were confusing. I almost left before I found the import button.", "onboard"),
      e(5, "Lea Moreau", "Brightwater Foods", "SMB", "Interview", "2026-11-19", "New teammates ask me the same setup questions. A checklist that knows what we already did would help.", "onboard"),
      e(6, "Daniel Ortiz", "Quillon Health", "Enterprise", "Sales call", "2026-11-25", "We found out about the limit when everything stopped on a Monday. Tell us before it happens, please.", "usage"),
      e(7, "Hana Kobayashi", "Tessel Robotics", "SMB", "Support ticket", "2026-11-18", "I only noticed we were over the plan limit because a colleague got an error message.", "usage"),
      e(8, "Sofia Petrov", "Orchard Row", "Enterprise", "Interview", "2026-11-21", "We lost an account manager's time on a renewal that was clearly slipping for weeks. Nothing told us.", "churn"),
      e(9, "Ibrahim Yusuf", "Kestrel Outfitters", "SMB", "Sales call", "2026-11-14", "If usage drops off a cliff, I want a nudge before the customer says something.", "churn"),
      e(10, "Clara Beaumont", "Pinecrest Schools", "Self-serve", "Support ticket", "2026-11-20", "Renaming two hundred records one at a time took my whole afternoon.", "bulk"),
      e(11, "Jonas Fischer", "Lumen Bakery", "SMB", "Interview", "2026-11-12", "We'd connect it to our ordering tool if it could notify us the moment something changes.", "webhook"),
      e(12, "Amara Nwosu", "Northwind Logistics", "Enterprise", "Survey", "2026-11-10", "Inviting my whole team meant waiting on our admin for days. A link we could share would be perfect.", "invite"),
      e(13, "Elias Brandt", "Fernhill Studios", "SMB", "Support ticket", "2026-11-28", "Is there any way to see which of our requests came in through email versus the form?", null),
      e(14, "Mira Santos", "Halden Freight", "Enterprise", "Interview", "2026-11-23", "Our drivers approve things from their phones all day. Opening a laptop for that is a non-starter.", null),
      e(15, "Oskar Lund", "Tessel Robotics", "Self-serve", "Survey", "2026-11-17", "I would pay attention to a weekly summary of what customers keep asking for, instead of reading it all.", null),
      e(16, "Ruth Adeyemi", "Brightwater Foods", "SMB", "Sales call", "2026-11-16", "Partners keep asking where they can list what they've built for us.", null)
    ]
  };
}
const emptyState = () => ({version: 1, opportunities: [], evidence: [], seeded: false});

// ---------- state and storage ----------
let S;
const ui = {view: "board", selected: null, search: "", stageTab: "now", evFilter: "all", matrixSel: null,
  seg: "Enterprise", storageOk: true, broken: false, moved: null, flash: null};

function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (err) { ui.storageOk = false; return seed(); }
  if (raw === null) { const st = seed(); try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (err) { ui.storageOk = false; } return st; }
  try {
    const r = validateState(JSON.parse(raw));
    if (r.ok) return r.ok;
  } catch (err) { /* falls through to the broken-data path */ }
  try {
    const old = localStorage.getItem(BROKEN);
    if (old === null) localStorage.setItem(BROKEN, raw);
    else if (old !== raw) localStorage.setItem(BROKEN + "." + Date.now(), raw);
  } catch (err) { ui.storageOk = false; }
  ui.broken = true;
  return emptyState();
}
function save() {
  if (ui.broken) return;
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (err) { if (ui.storageOk) { ui.storageOk = false; renderNotices(); } }
}

const oppById = (id) => S.opportunities.find((o) => o.id === id);
function signalMap() {
  const m = {};
  for (const e of S.evidence) if (e.opportunityId) m[e.opportunityId] = (m[e.opportunityId] || 0) + 1;
  return m;
}
const unlinkedCount = () => S.evidence.filter((e) => !e.opportunityId).length;

let toastTimer;
function toast(msg, kind = "info") {
  const t = $("#toast");
  t.textContent = msg; t.dataset.kind = kind; t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 8000);
}

// ---------- dialogs ----------
function confirmDialog({title, text, ok, danger}) {
  return new Promise((resolve) => {
    const d = $("#confirm-dialog");
    $("#confirm-title").textContent = title;
    $("#confirm-text").textContent = text;
    const okBtn = $("#confirm-ok");
    okBtn.textContent = ok;
    okBtn.classList.toggle("danger-solid", !!danger);
    let result = false;
    const done = () => { d.removeEventListener("close", done); resolve(result); };
    d.addEventListener("close", done);
    okBtn.onclick = () => { result = true; d.close(); };
    $("#confirm-cancel").onclick = () => d.close();
    d.showModal();
  });
}
function wireDialog(d) {
  d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
}

// ---------- routing and chrome ----------
const isDesktop = () => matchMedia("(min-width:1024px)").matches;
const VIEWS = ["board", "matrix", "evidence"];
function viewFromHash() { const v = location.hash.replace("#", ""); return VIEWS.includes(v) ? v : "board"; }

function go(view) {
  if (location.hash !== "#" + view) history.pushState(null, "", "#" + view);
  applyView(view, true);
}
function applyView(view, focus) {
  if (view !== ui.view && ui.selected) cleanupAfterClose();
  ui.view = view;
  for (const v of VIEWS) $("#view-" + v).hidden = v !== view;
  render();
  if (focus) { window.scrollTo(0, 0); $("#main").focus({preventScroll: true}); }
}

function renderChrome() {
  const n = S.opportunities.length, un = unlinkedCount();
  $("#count-board").textContent = n;
  $("#count-matrix").textContent = n;
  $("#count-evidence").textContent = S.evidence.length;
  const badge = $("#tab-badge");
  badge.textContent = un; badge.hidden = un === 0;
  badge.setAttribute("aria-label", `${un} unlinked`);
  for (const a of $$("[data-view]")) {
    if (a.tagName === "A") { if (a.dataset.view === ui.view) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); }
    else a.setAttribute("aria-pressed", String(a.dataset.view === ui.view));
  }
  const titles = {board: "Roadmap", matrix: "Prioritization", evidence: "Evidence"};
  $("#page-title").textContent = titles[ui.view];
  $("#page-sub").textContent = ui.view === "evidence" ? `${un} unlinked · ${S.evidence.length} total` : plural(n, "opportunity").replace("opportunitys", "opportunities");
  document.title = `${titles[ui.view]} · Signal`;
  $("#view-switch").hidden = ui.view === "evidence";
  $("#search-wrap").hidden = ui.view !== "board";
  $("#add-btn").hidden = ui.view === "evidence";
  renderNotices();
}

function notice(id, kind, title, text, actions) {
  return h("section", {class: "notice " + kind, id: "notice-" + id},
    icon(kind === "warn" ? "warn" : "info"),
    h("div", {class: "notice-text"}, h("strong", {text: title}), text ? h("span", {text}) : null),
    h("div", {class: "notice-actions"}, actions));
}
function renderNotices() {
  const box = $("#notices");
  box.textContent = "";
  if (ui.broken) {
    box.append(notice("broken", "warn", "Saved data could not be read",
      "Your original data is kept untouched in this browser. Starting fresh will not delete it.",
      h("button", {class: "btn small", type: "button", id: "start-fresh", text: "Start fresh", onclick: () => {
        S = emptyState(); ui.broken = false; save(); ui.selected = null; render(); toast("Started with an empty workspace");
      }})));
  }
  if (!ui.storageOk) box.append(notice("storage", "warn", "Changes won't be saved in this browser", "You can keep working, but your changes will be gone when you close this page."));
  if (S.seeded && !ui.broken) {
    box.append(notice("sample", "info", "This is sample data – clear it to start your own", "",
      h("button", {class: "icon-btn", type: "button", id: "dismiss-sample", "aria-label": "Dismiss", onclick: () => { S.seeded = false; save(); renderNotices(); }}, icon("x"))));
  }
}

// ---------- rendering: board ----------
function visibleOpps() {
  const q = ui.search.trim().toLowerCase();
  if (!q) return S.opportunities;
  return S.opportunities.filter((o) => [o.title, o.theme, o.note].some((x) => x.toLowerCase().includes(q)));
}
function themeClass(t) { return "tag t-" + t.toLowerCase(); }

function meter(letter, label, text, ratio, cls) {
  return h("div", {class: "meter " + cls},
    h("span", {class: "m-l", "aria-hidden": "true", text: letter}),
    h("span", {class: "sr-only", text: label}),
    h("span", {class: "m-v", text: text}),
    h("span", {class: "m-bar", "aria-hidden": "true"}, h("i", {style: `--w:${Math.round(clamp(ratio, 0.04, 1) * 100)}%`})));
}
function selectWrap(sel, cls) { return h("span", {class: "select " + (cls || "")}, sel, icon("chevron")); }
function signalsChip(n) {
  return h("span", {class: "chip signals", data: {signals: n}}, h("span", {class: "dot"}), plural(n, "signal"));
}

function oppCard(o, sig, isTop, maxReach) {
  const sc = score(o);
  const sel = h("select", {class: "move", "aria-label": `Move ${o.title} to…`},
    h("option", {value: "", text: "Move to…"}),
    STAGES.filter((x) => x !== o.stage).map((x) => h("option", {value: x, text: STAGE_LABEL[x]})));
  sel.addEventListener("change", () => { if (sel.value) moveOpp(o.id, sel.value); });
  const art = h("article", {class: "card opp" + (isTop ? " top" : "") + (ui.selected === o.id ? " selected" : "") + (ui.moved === o.id ? " pop" : ""),
    draggable: "true", data: {id: o.id, title: o.title, stage: o.stage, score: sc.toFixed(1)}},
    h("div", {class: "opp-head"},
      h("span", {class: themeClass(o.theme), text: o.theme}),
      h("span", {class: "score-pill", "aria-label": `RICE score ${fmt1(sc)}`}, isTop ? icon("bolt") : null, fmt1(sc))),
    h("h3", {class: "opp-title"}, h("button", {class: "card-open", type: "button", text: o.title, "aria-label": `Open ${o.title}`, onclick: () => openDetail(o.id)})),
    h("div", {class: "meters", role: "group", "aria-label": "Reach, impact, confidence, effort"},
      meter("R", "Reach ", compact(o.reach), o.reach / maxReach, "m-r"),
      meter("I", "Impact ", String(o.impact), o.impact / 3, "m-i"),
      meter("C", "Confidence ", o.confidence + "%", o.confidence / 100, "m-c"),
      meter("E", "Effort ", o.effort + "w", o.effort / 12, "m-e")),
    h("div", {class: "opp-foot"}, signalsChip(sig[o.id] || 0), selectWrap(sel, "move-wrap")));
  art.addEventListener("dragstart", (e) => { e.dataTransfer.setData("text/plain", o.id); e.dataTransfer.effectAllowed = "move"; art.classList.add("dragging"); });
  art.addEventListener("dragend", () => art.classList.remove("dragging"));
  return art;
}

function renderBoard() {
  const all = S.opportunities, empty = all.length === 0;
  $("#empty-board").hidden = !empty;
  $("#board-columns").hidden = empty;
  $("#stage-switch").hidden = empty;
  $("#search-wrap").hidden = empty || ui.view !== "board";
  const sig = signalMap(), maxReach = Math.max(1, ...all.map((o) => o.reach));
  const topId = all.length ? [...all].sort(byScore)[0].id : null;
  const list = visibleOpps();
  const sw = $("#stage-switch");
  sw.textContent = "";
  const cols = $("#board-columns");
  cols.textContent = "";
  for (const st of STAGES) {
    const items = list.filter((o) => o.stage === st).sort(byScore);
    sw.append(h("button", {type: "button", "aria-pressed": String(ui.stageTab === st), data: {stage: st}, onclick: () => { ui.stageTab = st; renderBoard(); }},
      STAGE_LABEL[st], h("span", {class: "mini-count", text: items.length})));
    const listEl = h("div", {class: "col-list"}, items.length ? items.map((o) => oppCard(o, sig, o.id === topId, maxReach))
      : h("p", {class: "col-empty", text: ui.search.trim() ? "No matches in this column." : "Nothing here yet."}));
    const col = h("section", {class: "column" + (ui.stageTab === st ? " is-active" : ""), data: {stage: st}, "aria-label": `${STAGE_LABEL[st]} column`},
      h("header", {class: "col-head"}, h("span", {class: "stage-dot s-" + st}), h("h2", {text: STAGE_LABEL[st]}),
        h("span", {class: "count", "aria-label": plural(items.length, "item"), text: items.length}), h("span", {class: "col-note", text: STAGE_NOTE[st]})),
      listEl);
    col.addEventListener("dragover", (e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; listEl.classList.add("drop"); });
    col.addEventListener("dragleave", (e) => { if (!col.contains(e.relatedTarget)) listEl.classList.remove("drop"); });
    col.addEventListener("drop", (e) => { e.preventDefault(); listEl.classList.remove("drop"); const id = e.dataTransfer.getData("text/plain"); if (oppById(id)) moveOpp(id, st); });
    cols.append(col);
  }
  ui.moved = null;
}

function moveOpp(id, stage) {
  const o = oppById(id);
  if (!o || o.stage === stage) return;
  o.stage = stage; ui.moved = id; ui.stageTab = stage;
  save(); render(); syncDetail(); toast(`Moved “${o.title}” to ${STAGE_LABEL[stage]}`);
}

// ---------- detail panel / sheet ----------
let lastOpener = null;
function openDetail(id) {
  const o = oppById(id);
  if (!o) return;
  lastOpener = id;
  ui.selected = id;
  const body = h("div", {class: "detail", data: {id}});
  fillDetail(body, o);
  if (isDesktop()) {
    $("#panel-body").textContent = ""; $("#panel-body").append(body);
    $("#panel").hidden = false; $("#board-wrap").classList.add("has-panel");
    renderBoard();
    $(".detail-head", body).focus({preventScroll: true});
  } else {
    $("#sheet-body").textContent = ""; $("#sheet-body").append(body);
    renderBoard();
    const sheet = $("#sheet");
    if (!sheet.open) sheet.showModal();
  }
}
function closeDetail() {
  const sheet = $("#sheet");
  if (sheet.open) { sheet.close(); return; }
  const id = lastOpener;
  cleanupAfterClose();
  renderBoard();
  const btn = id && $(`.card[data-id="${id}"] .card-open`);
  if (btn) btn.focus({preventScroll: true});
}
function cleanupAfterClose() {
  ui.selected = null;
  $("#panel").hidden = true; $("#panel-body").textContent = "";
  $("#sheet-body").textContent = "";
  $("#board-wrap").classList.remove("has-panel");
}

function setRangeFill(input) {
  const min = +input.min, max = +input.max;
  input.style.setProperty("--p", ((+input.value - min) / (max - min) * 100) + "%");
}

function fillDetail(root, o) {
  const titleErr = h("p", {class: "field-error", id: "d-title-error", role: "alert"});
  const titleInput = h("input", {id: "d-title", class: "d-title-input", type: "text", value: o.title, autocomplete: "off", "aria-describedby": "d-title-error"});
  const themeSel = h("select", {id: "d-theme", "aria-label": "Theme"}, THEMES.map((t) => h("option", {value: t, text: t, selected: t === o.theme})));
  const noteInput = h("textarea", {id: "d-note", rows: 3, placeholder: "What is this opportunity about?", "aria-label": "Note"});
  noteInput.value = o.note;
  const scoreEl = h("output", {id: "d-score", class: "big-score"});
  const formulaEl = h("code", {id: "d-formula", class: "formula"});
  const stageChip = h("span", {class: "chip indigo", id: "d-stage-chip"});

  const reach = h("input", {id: "d-reach", type: "number", inputmode: "numeric", min: 0, max: 1000000, step: 1, value: o.reach});
  const effort = h("input", {id: "d-effort", type: "number", inputmode: "decimal", min: 0.5, max: 52, step: 0.5, value: o.effort});
  const impact = h("input", {id: "d-impact", type: "range", min: 0, max: 4, step: 1, value: IMPACTS.indexOf(o.impact)});
  const conf = h("input", {id: "d-confidence", type: "range", min: 10, max: 100, step: 10, value: o.confidence});
  const impactOut = h("output", {id: "d-impact-out"}), confOut = h("output", {id: "d-confidence-out"});

  const refresh = () => {
    scoreEl.textContent = fmt1(score(o));
    formulaEl.textContent = formula(o);
    impactOut.textContent = `${IMPACT_LABEL[o.impact]} · ${o.impact}`;
    impact.setAttribute("aria-valuetext", `${IMPACT_LABEL[o.impact]}, ${o.impact}`);
    confOut.textContent = o.confidence + "%";
    stageChip.textContent = `In ${STAGE_LABEL[o.stage]}`;
    setRangeFill(impact); setRangeFill(conf);
    for (const b of $$(".stage-btns button", root)) b.setAttribute("aria-pressed", String(b.dataset.stage === o.stage));
  };
  root.refresh = refresh;
  const changed = () => { save(); refresh(); render(true); };

  titleInput.addEventListener("input", () => {
    const p = titleProblem(titleInput.value, o.id);
    titleErr.textContent = p; titleInput.setAttribute("aria-invalid", p ? "true" : "false");
    if (!p) { o.title = norm(titleInput.value); changed(); }
  });
  titleInput.addEventListener("blur", () => { if (titleProblem(titleInput.value, o.id)) { titleInput.value = o.title; titleErr.textContent = ""; titleInput.removeAttribute("aria-invalid"); } });
  themeSel.addEventListener("change", () => { o.theme = themeSel.value; changed(); });
  noteInput.addEventListener("input", () => { o.note = noteInput.value.slice(0, 600); save(); render(true); });
  reach.addEventListener("input", () => { const v = parseFloat(reach.value); if (isFinite(v)) { o.reach = clamp(Math.round(v), 0, 1e6); changed(); } });
  reach.addEventListener("change", () => { reach.value = o.reach; });
  effort.addEventListener("input", () => { const v = parseFloat(effort.value); if (isFinite(v)) { o.effort = clamp(Math.round(v * 2) / 2, 0.5, 52); changed(); } });
  effort.addEventListener("change", () => { effort.value = o.effort; });
  impact.addEventListener("input", () => { o.impact = IMPACTS[clamp(+impact.value || 0, 0, 4)]; changed(); });
  conf.addEventListener("input", () => { o.confidence = clamp(Math.round((+conf.value || 10) / 10) * 10, 10, 100); changed(); });

  const linked = S.evidence.filter((e) => e.opportunityId === o.id);
  const quotes = linked.length
    ? linked.map((e) => h("blockquote", {class: "quote-card"},
        h("p", {class: "quote-text", text: e.quote}),
        h("footer", {}, h("strong", {text: e.who || "Unnamed source"}), e.company ? ` · ${e.company}` : "", ` · ${fmtDate(e.date)}`)))
    : h("p", {class: "muted", text: "No evidence linked yet. Link signals from the Evidence view."});

  const stageBtns = h("div", {class: "stage-btns", role: "group", "aria-label": "Stage"},
    STAGES.map((st) => h("button", {type: "button", class: "btn", "aria-pressed": String(o.stage === st), data: {stage: st}, text: STAGE_LABEL[st],
      onclick: () => { if (o.stage !== st) moveOpp(o.id, st); }})));

  root.append(
    h("div", {class: "detail-head", tabindex: "-1"},
      h("div", {class: "detail-tags"}, stageChip, selectWrap(themeSel, "theme-select")),
      h("button", {class: "icon-btn", type: "button", id: "d-close", "aria-label": "Close details", onclick: closeDetail}, icon("x"))),
    h("div", {class: "field"}, h("label", {for: "d-title", class: "sr-only", text: "Title"}), titleInput, titleErr),
    noteInput,
    h("div", {class: "score-box"},
      h("div", {}, h("span", {class: "kicker", text: "RICE score"}), scoreEl),
      h("div", {class: "formula-wrap"}, h("span", {class: "kicker", text: "Formula"}), formulaEl)),
    h("div", {class: "controls"},
      h("div", {class: "ctl"}, h("div", {class: "ctl-head"}, h("label", {for: "d-reach", text: "Reach"}), h("span", {class: "unit", text: "users per quarter"})), reach),
      h("div", {class: "ctl"}, h("div", {class: "ctl-head"}, h("label", {for: "d-impact", text: "Impact"}), impactOut), impact),
      h("div", {class: "ctl"}, h("div", {class: "ctl-head"}, h("label", {for: "d-confidence", text: "Confidence"}), confOut), conf),
      h("div", {class: "ctl"}, h("div", {class: "ctl-head"}, h("label", {for: "d-effort", text: "Effort"}), h("span", {class: "unit", text: "person-weeks"})), effort)),
    h("div", {class: "detail-section"},
      h("div", {class: "section-head"}, h("h3", {text: "Customer evidence"}), signalsChip(linked.length)),
      h("div", {class: "quotes", id: "d-quotes"}, quotes)),
    h("div", {class: "detail-section"}, h("h3", {text: "Stage"}), stageBtns),
    h("button", {class: "btn danger wide", type: "button", id: "d-delete", onclick: () => deleteOpp(o)}, icon("trash"), "Delete opportunity"));
  refresh();
}
function syncDetail() {
  if (!ui.selected) return;
  const root = $(`.detail[data-id="${ui.selected}"]`);
  if (root && root.refresh) root.refresh();
}
async function deleteOpp(o) {
  const n = S.evidence.filter((e) => e.opportunityId === o.id).length;
  const ok = await confirmDialog({title: `Delete “${o.title}”?`, ok: "Delete", danger: true,
    text: n ? `${plural(n, "evidence item")} linked to it will stay in your inbox and become unlinked.` : "This opportunity has no linked evidence."});
  if (!ok) return;
  S.opportunities = S.opportunities.filter((x) => x.id !== o.id);
  for (const e of S.evidence) if (e.opportunityId === o.id) e.opportunityId = null;
  if (ui.matrixSel === o.id) ui.matrixSel = null;
  save();
  if ($("#sheet").open) $("#sheet").close();
  cleanupAfterClose();
  render();
  toast(`Deleted “${o.title}”`);
}

// ---------- rendering: matrix ----------
function niceTicks(max, n) {
  const raw = max / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag;
  const top = Math.ceil(max / step) * step, ticks = [];
  for (let v = 0; v <= top + step / 1e6; v += step) ticks.push(+v.toFixed(6));
  return {top, ticks};
}
let lastChartWidth = 0;
function renderMatrix() {
  const list = S.opportunities, few = list.length < 2;
  $("#chart").hidden = few; $("#chart-empty").hidden = !few;
  if (few) $("#chart").textContent = "";
  const q = quadrantMap(list), sig = signalMap();
  $("#chart-sub").textContent = few ? "" : `Split at median effort ${q.medE}w and median value ${fmtInt(Math.round(q.medV))}. Bubble size shows signals.`;
  if (ui.matrixSel && !oppById(ui.matrixSel)) ui.matrixSel = null;
  if (!few) drawChart(list, q, sig);
  renderLegend(list, q);
  renderSelection(q, sig);
  renderTable(sig);
}
function drawChart(list, q, sig) {
  const box = $("#chart");
  const W = Math.floor(box.clientWidth);
  if (W < 50) return;
  lastChartWidth = W;
  const H = W < 520 ? 400 : 460, m = {l: 56, r: 14, t: 14, b: 50};
  const maxE = Math.max(...list.map((o) => o.effort)) * 1.12, maxV = Math.max(...list.map(value)) * 1.12 || 1;
  const xt = niceTicks(maxE, 4), yt = niceTicks(maxV, 4);
  const x = (v) => m.l + (v / xt.top) * (W - m.l - m.r), y = (v) => H - m.b - (v / yt.top) * (H - m.t - m.b);
  const mx = x(q.medE), my = y(q.medV), L = m.l, R = W - m.r, T = m.t, B = H - m.b;
  const counts = {};
  for (const o of list) counts[q.map[o.id]] = (counts[q.map[o.id]] || 0) + 1;
  const svg = s("svg", {width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", id: "chart-svg",
    "aria-label": `Value versus effort chart of ${plural(list.length, "opportunity").replace("opportunitys", "opportunities")}: ` +
      Object.keys(QUAD_LABEL).map((k) => `${counts[k] || 0} ${QUAD_LABEL[k].toLowerCase()}`).join(", ") + ". The ranked table below lists the same data."});
  const rect = (x0, y0, x1, y1, cls) => s("rect", {x: x0, y: y0, width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0), class: "q-tint " + cls});
  svg.append(rect(L, T, mx, my, "quick-wins"), rect(mx, T, R, my, "big-bets"), rect(L, my, mx, B, "fill-ins"), rect(mx, my, R, B, "money-pits"));
  for (const t of yt.ticks) {
    const yy = y(t);
    svg.append(s("line", {x1: L, x2: R, y1: yy, y2: yy, class: "grid"}), s("text", {x: L - 8, y: yy + 4, "text-anchor": "end", class: "tick", text: compact(Math.round(t))}));
  }
  for (const t of xt.ticks) {
    const xx = x(t);
    svg.append(s("line", {x1: xx, x2: xx, y1: T, y2: B, class: "grid"}), s("text", {x: xx, y: B + 20, "text-anchor": "middle", class: "tick", text: t + "w"}));
  }
  svg.append(s("line", {x1: mx, x2: mx, y1: T, y2: B, class: "median"}), s("line", {x1: L, x2: R, y1: my, y2: my, class: "median"}));
  svg.append(
    s("text", {x: (L + R) / 2, y: H - 8, "text-anchor": "middle", class: "axis-title", text: "Effort (person-weeks)"}),
    s("text", {x: 14, y: (T + B) / 2, "text-anchor": "middle", class: "axis-title", transform: `rotate(-90 14 ${(T + B) / 2})`, text: "Value (reach × impact × confidence)"}));
  svg.append(
    s("text", {x: L + 10, y: T + 20, class: "q-label ql-quick-wins", text: "QUICK WINS"}),
    s("text", {x: R - 10, y: T + 20, "text-anchor": "end", class: "q-label ql-big-bets", text: "BIG BETS"}),
    s("text", {x: L + 10, y: B - 10, class: "q-label ql-fill-ins", text: "FILL-INS"}),
    s("text", {x: R - 10, y: B - 10, "text-anchor": "end", class: "q-label ql-money-pits", text: "MONEY PITS"}));
  const rad = (o) => 7 + 3 * Math.sqrt(sig[o.id] || 0);
  const placed = [];
  const sorted = [...list].sort((a, b) => rad(b) - rad(a));
  const labels = [];
  for (const o of [...list].sort(byScore)) {
    const r = rad(o), cx = x(o.effort), cy = y(value(o));
    const text = o.title.length > 22 ? o.title.slice(0, 21) + "…" : o.title, wd = text.length * 6.9;
    const right = cx + r + 6 + wd <= W - 6, tx = right ? cx + r + 6 : cx - r - 6;
    const box1 = {x0: right ? tx : tx - wd, x1: right ? tx + wd : tx, y0: cy - 9, y1: cy + 9};
    const clash = placed.some((p) => box1.x0 < p.x1 && box1.x1 > p.x0 && box1.y0 < p.y1 && box1.y1 > p.y0) || box1.x0 < L - 4;
    if (o.id === ui.matrixSel || (!clash && labels.length < 5)) { placed.push(box1); labels.push({o, text, tx, right, cy}); }
  }
  for (const o of sorted) {
    const r = rad(o), cx = x(o.effort), cy = y(value(o));
    svg.append(s("g", {class: `bubble b-${o.stage}` + (ui.matrixSel === o.id ? " selected" : ""), transform: `translate(${cx.toFixed(1)} ${cy.toFixed(1)})`,
      data: {id: o.id, title: o.title, quadrant: q.map[o.id], stage: o.stage, signals: sig[o.id] || 0}, onclick: () => selectInMatrix(o.id)},
      s("title", {text: `${o.title}: RICE ${fmt1(score(o))}, ${plural(sig[o.id] || 0, "signal")}`}),
      s("circle", {r: Math.max(r, 22), class: "hit"}), s("circle", {r, class: "dot"}), s("circle", {r: r + 5, class: "ring"})));
  }
  for (const l of labels) svg.append(s("text", {x: l.tx.toFixed(1), y: (l.cy + 4).toFixed(1), "text-anchor": l.right ? "start" : "end", class: "b-label", "data-for": l.o.id, text: l.text}));
  box.textContent = ""; box.append(svg);
}
function selectInMatrix(id) {
  ui.matrixSel = ui.matrixSel === id ? null : id;
  const q = quadrantMap(S.opportunities);
  drawChartIfVisible(q);
  renderSelection(q, signalMap());
  for (const r of $$("#rank-body tr")) r.classList.toggle("selected", r.dataset.id === ui.matrixSel);
}
function drawChartIfVisible(q) { if (S.opportunities.length > 1) drawChart(S.opportunities, q, signalMap()); }

function renderLegend(list, q) {
  const box = $("#legend");
  box.textContent = "";
  const counts = {};
  for (const o of list) counts[q.map[o.id]] = (counts[q.map[o.id]] || 0) + 1;
  const dotSvg = (cls) => s("svg", {viewBox: "0 0 20 20", width: 20, height: 20, "aria-hidden": "true"}, s("circle", {cx: 10, cy: 10, r: 6.5, class: "lg-" + cls}));
  box.append(
    h("h2", {text: "Legend"}),
    h("ul", {class: "lg-list"},
      h("li", {}, dotSvg("now"), h("span", {text: "Now"})),
      h("li", {}, dotSvg("next"), h("span", {text: "Next"})),
      h("li", {}, dotSvg("later"), h("span", {text: "Later"}))),
    h("p", {class: "muted small-note", text: "Bubble area grows with the number of linked signals."}),
    h("h3", {class: "kicker", text: "Portfolio split"}),
    h("ul", {class: "lg-quads", id: "quad-counts"}, Object.keys(QUAD_LABEL).map((k) =>
      h("li", {data: {quadrant: k, count: counts[k] || 0}}, h("span", {class: "qd qd-" + k}), h("span", {text: QUAD_LABEL[k]}), h("strong", {text: counts[k] || 0})))));
}
function renderSelection(q, sig) {
  const box = $("#matrix-selection");
  box.textContent = "";
  const o = ui.matrixSel && oppById(ui.matrixSel);
  if (!o || S.opportunities.length < 2) {
    box.append(h("h2", {text: "Selection"}), h("p", {class: "muted", text: "Select a bubble or a table row to see its score, signals and next step."}));
    return;
  }
  box.append(
    h("div", {class: "sel-tags"}, h("span", {class: "chip indigo", text: `Stage: ${STAGE_LABEL[o.stage]}`}), h("span", {class: "chip", id: "sel-quadrant", text: QUAD_LABEL[q.map[o.id]]})),
    h("h2", {class: "sel-title", id: "sel-title", text: o.title}),
    h("div", {class: "sel-score"}, h("span", {class: "kicker", text: "RICE"}), h("strong", {text: fmt1(score(o))})),
    h("code", {class: "formula", text: formula(o)}),
    h("div", {}, signalsChip(sig[o.id] || 0)),
    h("div", {class: "sel-actions"},
      o.stage !== "now" ? h("button", {class: "btn primary", type: "button", id: "sel-move-now", onclick: () => moveOpp(o.id, "now")}, "Move to Now") : null,
      h("button", {class: "btn", type: "button", id: "sel-open", onclick: () => { const id = o.id; go("board"); openDetail(id); }}, "Open details")));
}
function renderTable(sig) {
  const body = $("#rank-body");
  body.textContent = "";
  const ranked = [...S.opportunities].sort(byScore), top = ranked.slice(0, 10), best = ranked.length ? score(ranked[0]) : 1;
  $("#table-sub").textContent = ranked.length > 10 ? `Showing the top 10 of ${ranked.length}. Reach × impact × confidence ÷ effort.` : "Reach × impact × confidence ÷ effort, highest first.";
  if (!top.length) { body.append(h("tr", {}, h("td", {colspan: 9, class: "table-empty", text: "No opportunities yet."}))); return; }
  top.forEach((o, i) => {
    const tr = h("tr", {data: {id: o.id}, class: ui.matrixSel === o.id ? "selected" : ""},
      h("td", {class: "c-rank", "data-label": "Rank", text: "#" + (i + 1)}),
      h("td", {class: "c-title", "data-label": "Opportunity"},
        h("button", {class: "link-btn", type: "button", text: o.title, onclick: () => selectInMatrix(o.id)}),
        h("span", {class: "chip stage-pill st-" + o.stage, text: STAGE_LABEL[o.stage]})),
      h("td", {class: "c-theme", "data-label": "Theme"}, h("span", {class: themeClass(o.theme), text: o.theme})),
      h("td", {class: "num", "data-label": "Reach", text: fmtInt(o.reach)}),
      h("td", {class: "num", "data-label": "Impact", text: String(o.impact)}),
      h("td", {class: "num", "data-label": "Confidence", text: o.confidence + "%"}),
      h("td", {class: "num", "data-label": "Effort", text: o.effort + "w"}),
      h("td", {class: "num c-score", "data-label": "RICE", text: fmt1(score(o))}),
      h("td", {class: "c-bar", "aria-hidden": "true"}, h("span", {class: "bar"}, h("i", {style: `--w:${Math.max(3, Math.round(score(o) / best * 100))}%`}))));
    body.append(tr);
  });
}

// ---------- rendering: evidence ----------
function initials(e) {
  const t = (e.who || e.company || "?").trim().split(/\s+/);
  return ((t[0] || "?")[0] + (t.length > 1 ? t[t.length - 1][0] : "")).toUpperCase();
}
function avatarClass(e) { let n = 0; for (const c of e.who + e.company) n += c.charCodeAt(0); return "av av-" + (n % 4); }
function renderEvidence() {
  const ev = S.evidence, un = unlinkedCount();
  $("#ev-summary").textContent = ev.length ? `${plural(un, "unlinked signal")} · ${ev.length} total` : "";
  const filters = [["all", `All (${ev.length})`, ev.length], ["unlinked", `Unlinked (${un})`, un]]
    .concat(SEGMENTS.map((sg) => { const n = ev.filter((e) => e.segment === sg).length; return [sg, `${sg} (${n})`, n]; }));
  const fbox = $("#ev-filters");
  fbox.textContent = "";
  for (const [key, label, n] of filters) {
    fbox.append(h("button", {type: "button", class: "filter-chip" + (key === "unlinked" ? " amber" : ""), id: "filter-" + key.toLowerCase(), "aria-pressed": String(ui.evFilter === key),
      data: {filter: key, count: n}, onclick: () => { ui.evFilter = key; renderEvidence(); }}, key === "unlinked" ? h("span", {class: "dot"}) : null, label));
  }
  const shown = ev.filter((e) => ui.evFilter === "all" || (ui.evFilter === "unlinked" ? !e.opportunityId : e.segment === ui.evFilter))
    .map((e, i) => [e, i]).sort((a, b) => (a[0].date < b[0].date ? 1 : a[0].date > b[0].date ? -1 : a[1] - b[1])).map((p) => p[0]);
  const box = $("#ev-stream");
  box.textContent = "";
  if (!shown.length) {
    box.append(h("div", {class: "empty", id: "empty-evidence"}, h("span", {class: "empty-icon"}, icon(ev.length ? "check" : "evidence")),
      h("h2", {text: ev.length ? "Nothing in this filter" : "No signals yet"}),
      h("p", {text: ev.length ? "Try another filter, or capture a new signal." : "Capture what customers say, then link it to the opportunity it supports."})));
    return;
  }
  for (const e of shown) box.append(evCard(e));
}
function evCard(e) {
  const linked = !!e.opportunityId && oppById(e.opportunityId);
  const sel = h("select", {class: "ev-link", "aria-label": "Link to opportunity"},
    h("option", {value: "", text: linked ? "Unlink" : "Link to…"}),
    S.opportunities.map((o) => h("option", {value: o.id, text: o.title, selected: o.id === e.opportunityId})));
  sel.addEventListener("change", () => {
    const o = oppById(sel.value);
    e.opportunityId = o ? o.id : null;
    ui.flash = e.id; save(); render();
    toast(o ? `Linked to “${o.title}”` : "Signal unlinked");
  });
  return h("article", {class: "card ev-card" + (linked ? " is-linked" : " is-unlinked") + (ui.flash === e.id ? " flash" : ""), data: {id: e.id, linked: String(!!linked)}},
    h("header", {class: "ev-head"}, h("span", {class: avatarClass(e), "aria-hidden": "true", text: initials(e)}),
      h("div", {class: "ev-who"}, h("strong", {text: e.who || "Unnamed source"}), h("span", {class: "muted", text: e.company})),
      h("time", {class: "ev-date", datetime: e.date, text: fmtDate(e.date)})),
    h("blockquote", {class: "quote"}, h("p", {class: "quote-text", text: e.quote})),
    h("div", {class: "ev-chips"}, h("span", {class: "chip", text: e.segment}), h("span", {class: "chip", text: e.source}),
      linked ? null : h("span", {class: "chip amber unlinked-chip"}, icon("warn"), "Unlinked")),
    h("div", {class: "ev-linkrow"}, icon("link"), selectWrap(sel, "link-select")));
}

// ---------- master render ----------
function render(keepDetail) {
  renderChrome();
  if (ui.view === "board") renderBoard();
  else if (ui.view === "matrix") renderMatrix();
  else renderEvidence();
  ui.flash = null;
}

// ---------- actions ----------
function download() {
  const data = JSON.stringify({version: 1, opportunities: S.opportunities, evidence: S.evidence, seeded: S.seeded}, null, 2);
  const url = URL.createObjectURL(new Blob([data], {type: "application/json"}));
  const a = h("a", {href: url, download: `signal-export-${today()}.json`});
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast("Exported your workspace");
}
async function importFile(file) {
  if (!file) return;
  if (file.size > 3e6) { toast("Import failed: the file is too large. Nothing was changed.", "error"); return; }
  let d;
  try { d = JSON.parse(await file.text()); } catch (err) { toast("Import failed: that file is not valid JSON. Nothing was changed.", "error"); return; }
  const r = validateState(d);
  if (r.error) { toast(`Import failed: ${r.error}. Nothing was changed.`, "error"); return; }
  S = r.ok; S.seeded = false; ui.broken = false; ui.selected = null; ui.matrixSel = null;
  if ($("#sheet").open) $("#sheet").close();
  cleanupAfterClose(); save(); render();
  toast(`Imported ${plural(S.opportunities.length, "opportunity").replace("opportunitys", "opportunities")} and ${plural(S.evidence.length, "evidence item")}`);
}
async function resetSample() {
  if (!await confirmDialog({title: "Reset sample data?", text: "This replaces everything in this workspace with the sample data.", ok: "Reset"})) return;
  S = seed(); ui.broken = false; ui.selected = null; ui.matrixSel = null; ui.search = ""; $("#search").value = "";
  cleanupAfterClose(); save(); render(); toast("Sample data restored");
}
async function clearAll() {
  if (!await confirmDialog({title: "Clear everything?", text: "This removes all opportunities and evidence from this browser. Export first if you want a copy.", ok: "Clear all", danger: true})) return;
  S = emptyState(); ui.broken = false; ui.selected = null; ui.matrixSel = null;
  cleanupAfterClose(); save(); render(); toast("Workspace cleared");
}

function openAdd() {
  const f = $("#add-form");
  f.reset();
  $("#add-title-error").textContent = "";
  $("#add-stage").value = ui.view === "board" ? ui.stageTab : "next";
  $("#add-dialog").showModal();
  $("#add-title").focus();
}
function submitAdd(ev) {
  ev.preventDefault();
  const err = S.opportunities.length >= MAX_OPP ? `You can have at most ${MAX_OPP} opportunities.` : titleProblem($("#add-title").value);
  $("#add-title-error").textContent = err;
  $("#add-title").setAttribute("aria-invalid", err ? "true" : "false");
  if (err) { $("#add-title").focus(); return; }
  const reach = parseFloat($("#add-reach").value), effort = parseFloat($("#add-effort").value);
  const o = {id: uid("o_"), title: norm($("#add-title").value), theme: $("#add-theme").value, stage: $("#add-stage").value,
    reach: clamp(isFinite(reach) ? Math.round(reach) : 0, 0, 1e6), impact: +$("#add-impact").value, confidence: +$("#add-confidence").value,
    effort: clamp(isFinite(effort) ? Math.round(effort * 2) / 2 : 0.5, 0.5, 52), note: $("#add-note").value.trim().slice(0, 600), created: today()};
  S.opportunities.push(o);
  ui.moved = o.id; ui.stageTab = o.stage;
  save();
  $("#add-dialog").close();
  render();
  toast(`Added “${o.title}”`);
}

function submitCapture(ev) {
  ev.preventDefault();
  const quote = $("#ev-quote").value, err = S.evidence.length >= MAX_EV ? `You can keep at most ${MAX_EV} evidence items.` : quoteProblem(quote);
  $("#ev-quote-error").textContent = err;
  $("#ev-quote").setAttribute("aria-invalid", err ? "true" : "false");
  if (err) { $("#ev-quote").focus(); return; }
  const e = {id: uid("e_"), quote: quote.trim(), who: $("#ev-who").value.trim().slice(0, 80), company: $("#ev-company").value.trim().slice(0, 80),
    segment: ui.seg, source: $("#ev-source").value, date: today(), opportunityId: null};
  S.evidence.unshift(e);
  ui.flash = e.id; ui.evFilter = "all";
  $("#ev-quote").value = "";
  setCapture(false);
  save(); render(); toast("Signal captured. Link it to an opportunity below.");
}

function setCapture(open) {
  const f = $("#capture");
  f.classList.toggle("collapsed", !open);
  $("#capture-toggle").setAttribute("aria-expanded", String(open));
}
// ---------- init ----------
function buildStatic() {
  hydrateIcons();
  setCapture(false);
  $("#capture-toggle").addEventListener("click", () => { const open = $("#capture").classList.contains("collapsed"); setCapture(open); if (open) $("#ev-quote").focus(); });
  for (const t of THEMES) $("#add-theme").append(h("option", {value: t, text: t}));
  for (const st of STAGES) $("#add-stage").append(h("option", {value: st, text: STAGE_LABEL[st]}));
  for (const i of IMPACTS) $("#add-impact").append(h("option", {value: i, text: `${IMPACT_LABEL[i]} (${i})`, selected: i === 1}));
  for (let c = 10; c <= 100; c += 10) $("#add-confidence").append(h("option", {value: c, text: c + "%", selected: c === 50}));
  for (const src of SOURCES) $("#ev-source").append(h("option", {value: src, text: src}));
  const seg = $("#ev-segment");
  for (const sg of SEGMENTS) seg.append(h("button", {type: "button", "aria-pressed": String(sg === ui.seg), data: {segment: sg}, text: sg,
    onclick: () => { ui.seg = sg; for (const b of $$("button", seg)) b.setAttribute("aria-pressed", String(b.dataset.segment === sg)); }}));
}

function init() {
  S = load();
  buildStatic();
  for (const d of $$("dialog")) wireDialog(d);
  $("#sheet").addEventListener("close", () => { if (ui.selected) { const id = lastOpener; cleanupAfterClose(); renderBoard(); const b = id && $(`.card[data-id="${id}"] .card-open`); if (b) b.focus({preventScroll: true}); } });
  for (const b of $$("#view-switch button")) b.addEventListener("click", () => go(b.dataset.view));
  window.addEventListener("hashchange", () => applyView(viewFromHash(), true));
  $("#search").addEventListener("input", (e) => { ui.search = e.target.value; renderBoard(); });
  $("#add-btn").addEventListener("click", openAdd);
  $("#empty-add").addEventListener("click", openAdd);
  $("#empty-reset").addEventListener("click", resetSample);
  $("#add-form").addEventListener("submit", submitAdd);
  $("#add-close").addEventListener("click", () => $("#add-dialog").close());
  $("#add-cancel").addEventListener("click", () => $("#add-dialog").close());
  $("#capture").addEventListener("submit", submitCapture);
  const imp = () => { $("#more-dialog").close(); $("#import-input").click(); };
  $("#btn-export").addEventListener("click", download);
  $("#btn-import").addEventListener("click", imp);
  $("#btn-reset").addEventListener("click", resetSample);
  $("#btn-clear").addEventListener("click", clearAll);
  $("#tab-more").addEventListener("click", () => $("#more-dialog").showModal());
  $("#more-close").addEventListener("click", () => $("#more-dialog").close());
  const viaMore = (fn) => () => { $("#more-dialog").close(); fn(); };
  $("#more-export").addEventListener("click", viaMore(download));
  $("#more-import").addEventListener("click", imp);
  $("#more-reset").addEventListener("click", viaMore(resetSample));
  $("#more-clear").addEventListener("click", viaMore(clearAll));
  $("#import-input").addEventListener("change", (e) => { const f = e.target.files[0]; e.target.value = ""; importFile(f); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && ui.selected && !document.querySelector("dialog[open]")) closeDetail();
  });
  matchMedia("(min-width:1024px)").addEventListener("change", () => {
    const id = ui.selected;
    if (id) { if ($("#sheet").open) { ui.selected = null; $("#sheet").close(); } cleanupAfterClose(); ui.selected = null; openDetail(id); }
    if (ui.view === "matrix") renderMatrix();
  });
  if ("ResizeObserver" in window) {
    new ResizeObserver(() => {
      if (ui.view === "matrix" && S.opportunities.length > 1 && Math.floor($("#chart").clientWidth) !== lastChartWidth) drawChartIfVisible(quadrantMap(S.opportunities));
    }).observe($("#chart"));
  }
  ui.view = viewFromHash();
  for (const v of VIEWS) $("#view-" + v).hidden = v !== ui.view;
  render();
  if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
init();
})();
