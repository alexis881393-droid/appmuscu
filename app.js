'use strict';

/* ---------- Programme ---------- */
const EX = {
  presse:     { name: 'Presse à cuisses',         muscle: 'Quadriceps', step: 5 },
  'tirage-h': { name: 'Tirage dos horizontal',    muscle: 'Dos',        step: 2.5 },
  chest:      { name: 'Chest press',              muscle: 'Pectoraux',  step: 2.5 },
  'leg-curl': { name: 'Leg curl',                 muscle: 'Ischios',    step: 2.5 },
  biceps:     { name: 'Biceps poulie basse',      muscle: 'Biceps',     step: 2.5 },
  'leg-ext':  { name: 'Leg extension',            muscle: 'Quadriceps', step: 2.5 },
  'tirage-v': { name: 'Tirage vertical poitrine', muscle: 'Dos',        step: 2.5 },
  triceps:    { name: 'Triceps poulie haute',     muscle: 'Triceps',    step: 2.5 },
  crunch:     { name: 'Crunch machine',           muscle: 'Abdos',      step: 2.5 },
};
// [exercice, séries, reps]
const SESSIONS = {
  A: { name: 'Séance A', sub: 'Full Body', items: [['presse', 3, 15], ['tirage-h', 3, 12], ['chest', 3, 12], ['leg-curl', 3, 15], ['biceps', 3, 15]] },
  B: { name: 'Séance B', sub: 'Full Body', items: [['leg-ext', 3, 15], ['tirage-h', 3, 12], ['tirage-v', 3, 12], ['triceps', 3, 15], ['crunch', 3, 12]] },
};
const PLAN = ['A', 'B', null, 'A', 'B', null, null]; // lundi → dimanche
// Semaine exceptionnelle (date locale AAAA-MM-JJ). Le planning normal reprend le lundi 4 janvier 2027.
const OVERRIDES = { "2026-12-28": "B", "2026-12-29": null, "2026-12-30": "A", "2026-12-31": "B", "2027-01-01": null, "2027-01-02": null, "2027-01-03": null };
const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const planFor = d => { const k = isoDay(d); return k in OVERRIDES ? OVERRIDES[k] : PLAN[(d.getDay() + 6) % 7]; };
const DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/* ---------- Stockage ---------- */
const KEY = 'muscu.v1';
const DEFAULTS = () => ({ history: [], settings: { rest: 90, sound: true, beeps: true }, active: null });
let db = load();
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    return d ? { ...DEFAULTS(), ...d, settings: { ...DEFAULTS().settings, ...d.settings } } : DEFAULTS();
  } catch { return DEFAULTS(); }
}
function save() { localStorage.setItem(KEY, JSON.stringify(db)); }
navigator.storage?.persist?.();

/* ---------- Helpers ---------- */
const $ = s => document.querySelector(s);
const app = $('#app');
const fmt = n => (Math.round(n * 100) / 100).toLocaleString('fr-FR');
const kg = n => n >= 1000 ? `${fmt(Math.round(n / 100) / 10)}<small>t</small>` : `${fmt(n)}<small>kg</small>`;
const mmss = sec => {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = String(sec % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
};
const dayKey = d => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`; };
const dateFr = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(d).toLocaleDateString('fr-FR', o);
const todayIdx = () => (new Date().getDay() + 6) % 7;
const rest = () => db.settings.rest;
const totalSets = sid => SESSIONS[sid].items.reduce((a, [, s]) => a + s, 0);
const estMin = sid => { const n = totalSets(sid); return Math.round((n * 40 + (n - 1) * rest() + SESSIONS[sid].items.length * 60) / 60); };
const volume = sets => sets.reduce((a, s) => a + s.w * s.reps, 0);
const setsOf = (h, ex) => h.sets.filter(s => s.ex === ex);
const e1rm = s => s.w * (1 + s.reps / 30); // Epley
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function lastWith(ex, beforeId = Infinity) {
  for (let i = db.history.length - 1; i >= 0; i--) {
    const h = db.history[i];
    if (h.id < beforeId && h.sets.some(s => s.ex === ex)) return h;
  }
  return null;
}
// Surcharge progressive : toutes les séries réussies à la même charge → +1 palier.
function plan(ex, sets, reps) {
  const h = lastWith(ex);
  if (!h) return { w: 0, up: false, last: null };
  const ss = setsOf(h, ex), top = Math.max(...ss.map(s => s.w));
  const up = top > 0 && ss.length >= sets && ss.every(s => s.w === top && s.reps >= reps);
  return { w: up ? top + EX[ex].step : top, up, last: ss };
}
function exHistory(ex) {
  return db.history.filter(h => h.sets.some(s => s.ex === ex)).map(h => {
    const ss = setsOf(h, ex);
    return { id: h.id, date: h.date, ss, top: Math.max(...ss.map(s => s.w)), e1: Math.max(...ss.map(e1rm)), vol: volume(ss) };
  });
}
function weekStart(d = new Date()) { const m = new Date(d); m.setHours(0, 0, 0, 0); m.setDate(m.getDate() - (m.getDay() + 6) % 7); return m; }

/* ---------- Icônes ---------- */
// Icônes Phosphor (bold, MIT) : https://phosphoricons.com
const ICON = {
  "home": "<path d=\"M222.14,105.85l-80-80a20,20,0,0,0-28.28,0l-80,80A19.86,19.86,0,0,0,28,120v96a12,12,0,0,0,12,12h64a12,12,0,0,0,12-12V164h24v52a12,12,0,0,0,12,12h64a12,12,0,0,0,12-12V120A19.86,19.86,0,0,0,222.14,105.85ZM204,204H164V152a12,12,0,0,0-12-12H104a12,12,0,0,0-12,12v52H52V121.65l76-76,76,76Z\"/>",
  "chart": "<path d=\"M236,208a12,12,0,0,1-12,12H32a12,12,0,0,1-12-12V48a12,12,0,0,1,24,0v99l43.51-43.52a12,12,0,0,1,17,0L128,127l43-43H160a12,12,0,0,1,0-24h40a12,12,0,0,1,12,12v40a12,12,0,0,1-24,0V101l-51.51,51.52a12,12,0,0,1-17,0L96,129,44,181v15H224A12,12,0,0,1,236,208Z\"/>",
  "sliders": "<path d=\"M40,92H70.06a36,36,0,0,0,67.88,0H216a12,12,0,0,0,0-24H137.94a36,36,0,0,0-67.88,0H40a12,12,0,0,0,0,24Zm64-24A12,12,0,1,1,92,80,12,12,0,0,1,104,68Zm112,96H201.94a36,36,0,0,0-67.88,0H40a12,12,0,0,0,0,24h94.06a36,36,0,0,0,67.88,0H216a12,12,0,0,0,0-24Zm-48,24a12,12,0,1,1,12-12A12,12,0,0,1,168,188Z\"/>",
  "play": "<path d=\"M234.49,111.07,90.41,22.94A20,20,0,0,0,60,39.87V216.13a20,20,0,0,0,30.41,16.93l144.08-88.13a19.82,19.82,0,0,0,0-33.86ZM84,208.85V47.15L216.16,128Z\"/>",
  "back": "<path d=\"M168.49,199.51a12,12,0,0,1-17,17l-80-80a12,12,0,0,1,0-17l80-80a12,12,0,0,1,17,17L97,128Z\"/>",
  "next": "<path d=\"M184.49,136.49l-80,80a12,12,0,0,1-17-17L159,128,87.51,56.49a12,12,0,1,1,17-17l80,80A12,12,0,0,1,184.49,136.49Z\"/>",
  "close": "<path d=\"M208.49,191.51a12,12,0,0,1-17,17L128,145,64.49,208.49a12,12,0,0,1-17-17L111,128,47.51,64.49a12,12,0,0,1,17-17L128,111l63.51-63.52a12,12,0,0,1,17,17L145,128Z\"/>",
  "check": "<path d=\"M232.49,80.49l-128,128a12,12,0,0,1-17,0l-56-56a12,12,0,1,1,17-17L96,183,215.51,63.51a12,12,0,0,1,17,17Z\"/>",
  "clock": "<path d=\"M128,44a96,96,0,1,0,96,96A96.11,96.11,0,0,0,128,44Zm0,168a72,72,0,1,1,72-72A72.08,72.08,0,0,1,128,212ZM164.49,99.51a12,12,0,0,1,0,17l-28,28a12,12,0,0,1-17-17l28-28A12,12,0,0,1,164.49,99.51ZM92,16A12,12,0,0,1,104,4h48a12,12,0,0,1,0,24H104A12,12,0,0,1,92,16Z\"/>",
  "flame": "<path d=\"M177.62,159.6a52,52,0,0,1-34,34,12.2,12.2,0,0,1-3.6.55,12,12,0,0,1-3.6-23.45,28,28,0,0,0,18.32-18.32,12,12,0,0,1,22.9,7.2ZM220,144a92,92,0,0,1-184,0c0-28.81,11.27-58.18,33.48-87.28a12,12,0,0,1,17.9-1.33L107.07,74.5,127,19.89a12,12,0,0,1,18.94-5.12C168.2,33.25,220,82.85,220,144Zm-24,0c0-41.71-30.61-78.39-52.52-99.29l-20.21,55.4a12,12,0,0,1-19.63,4.5L80.71,82.36C67,103.38,60,124.06,60,144a68,68,0,0,0,136,0Z\"/>",
  "trophy": "<path d=\"M232,60H212V48a12,12,0,0,0-12-12H56A12,12,0,0,0,44,48V60H24A20,20,0,0,0,4,80V96a44.05,44.05,0,0,0,44,44h.77A84.18,84.18,0,0,0,116,195.15V212H96a12,12,0,0,0,0,24h64a12,12,0,0,0,0-24H140V195.11c30.94-4.51,56.53-26.2,67-55.11h1a44.05,44.05,0,0,0,44-44V80A20,20,0,0,0,232,60ZM28,96V84H44v28c0,1.21,0,2.41.09,3.61A20,20,0,0,1,28,96Zm160,15.1c0,33.33-26.71,60.65-59.54,60.9A60,60,0,0,1,68,112V60H188ZM228,96a20,20,0,0,1-16.12,19.62c.08-1.5.12-3,.12-4.52V84h16Z\"/>",
  "up": "<path d=\"M208.49,120.49a12,12,0,0,1-17,0L140,69V216a12,12,0,0,1-24,0V69L64.49,120.49a12,12,0,0,1-17-17l72-72a12,12,0,0,1,17,0l72,72A12,12,0,0,1,208.49,120.49Z\"/>",
  "trash": "<path d=\"M216,48H180V36A28,28,0,0,0,152,8H104A28,28,0,0,0,76,36V48H40a12,12,0,0,0,0,24h4V208a20,20,0,0,0,20,20H192a20,20,0,0,0,20-20V72h4a12,12,0,0,0,0-24ZM100,36a4,4,0,0,1,4-4h48a4,4,0,0,1,4,4V48H100Zm88,168H68V72H188ZM116,104v64a12,12,0,0,1-24,0V104a12,12,0,0,1,24,0Zm48,0v64a12,12,0,0,1-24,0V104a12,12,0,0,1,24,0Z\"/>",
  "dumbbell": "<path d=\"M244,116V88a20,20,0,0,0-20-20H208V64a20,20,0,0,0-20-20H164a20,20,0,0,0-20,20v52H112V64A20,20,0,0,0,92,44H68A20,20,0,0,0,48,64v4H32A20,20,0,0,0,12,88v28a12,12,0,0,0,0,24v28a20,20,0,0,0,20,20H48v4a20,20,0,0,0,20,20H92a20,20,0,0,0,20-20V140h32v52a20,20,0,0,0,20,20h24a20,20,0,0,0,20-20v-4h16a20,20,0,0,0,20-20V140a12,12,0,0,0,0-24ZM36,164V92H48v72Zm52,24H72V68H88Zm96,0H168V68h16Zm36-24H208V92h12Z\"/>",
  "skip": "<path d=\"M200,28a12,12,0,0,0-12,12v62l-113.45-71A20,20,0,0,0,44,47.88V208.12A20,20,0,0,0,74.55,225L188,154v62a12,12,0,0,0,24,0V40A12,12,0,0,0,200,28ZM68,200.73V55.27L184.3,128Z\"/>",
  "bell": "<path d=\"M225.81,74.65A11.86,11.86,0,0,1,220.3,76a12,12,0,0,1-10.67-6.47,90.1,90.1,0,0,0-32-35.38,12,12,0,1,1,12.8-20.29,115.25,115.25,0,0,1,40.54,44.62A12,12,0,0,1,225.81,74.65ZM46.37,69.53a90.1,90.1,0,0,1,32-35.38A12,12,0,1,0,65.6,13.86,115.25,115.25,0,0,0,25.06,58.48a12,12,0,0,0,5.13,16.17A11.86,11.86,0,0,0,35.7,76,12,12,0,0,0,46.37,69.53Zm173.51,98.35A20,20,0,0,1,204,200H171.81a44,44,0,0,1-87.62,0H52a20,20,0,0,1-15.91-32.12c7.17-9.33,15.73-26.62,15.88-55.94A76,76,0,0,1,204,112C204.15,141.26,212.71,158.55,219.88,167.88ZM147.6,200H108.4a20,20,0,0,0,39.2,0Zm48.74-24c-8.16-13-16.19-33.57-16.34-63.94A52,52,0,1,0,76,112c-.15,30.42-8.18,51-16.34,64Z\"/>",
  "layers": "<path d=\"M234.36,170A12,12,0,0,1,230,186.37l-96,56a12,12,0,0,1-12.1,0l-96-56a12,12,0,0,1,12.09-20.74l90,52.48L218,165.63A12,12,0,0,1,234.36,170ZM218,117.63,128,170.11,38.05,117.63A12,12,0,0,0,26,138.37l96,56a12,12,0,0,0,12.1,0l96-56A12,12,0,0,0,218,117.63ZM20,80a12,12,0,0,1,6-10.37l96-56a12.06,12.06,0,0,1,12.1,0l96,56a12,12,0,0,1,0,20.74l-96,56a12,12,0,0,1-12.1,0l-96-56A12,12,0,0,1,20,80Zm35.82,0L128,122.11,200.18,80,128,37.89Z\"/>",
  "homeF": "<path d=\"M224,120v96a8,8,0,0,1-8,8H160a8,8,0,0,1-8-8V164a4,4,0,0,0-4-4H108a4,4,0,0,0-4,4v52a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V120a16,16,0,0,1,4.69-11.31l80-80a16,16,0,0,1,22.62,0l80,80A16,16,0,0,1,224,120Z\"/>",
  "chartF": "<path d=\"M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40ZM200,192H56a8,8,0,0,1-8-8V72a8,8,0,0,1,16,0v76.69l34.34-34.35a8,8,0,0,1,11.32,0L128,132.69,172.69,88H144a8,8,0,0,1,0-16h48a8,8,0,0,1,8,8v48a8,8,0,0,1-16,0V99.31l-50.34,50.35a8,8,0,0,1-11.32,0L104,131.31l-40,40V176H200a8,8,0,0,1,0,16Z\"/>",
  "slidersF": "<path d=\"M32,80a8,8,0,0,1,8-8H77.17a28,28,0,0,1,53.66,0H216a8,8,0,0,1,0,16H130.83a28,28,0,0,1-53.66,0H40A8,8,0,0,1,32,80Zm184,88H194.83a28,28,0,0,0-53.66,0H40a8,8,0,0,0,0,16H141.17a28,28,0,0,0,53.66,0H216a8,8,0,0,0,0-16Z\"/>",
  "plus": "<path d=\"M228,128a12,12,0,0,1-12,12H140v76a12,12,0,0,1-24,0V140H40a12,12,0,0,1,0-24h76V40a12,12,0,0,1,24,0v76h76A12,12,0,0,1,228,128Z\"/>",
  "minus": "<path d=\"M228,128a12,12,0,0,1-12,12H40a12,12,0,0,1,0-24H216A12,12,0,0,1,228,128Z\"/>",
  "arrow": "<path d=\"M224.49,136.49l-72,72a12,12,0,0,1-17-17L187,140H40a12,12,0,0,1,0-24H187L135.51,64.48a12,12,0,0,1,17-17l72,72A12,12,0,0,1,224.49,136.49Z\"/>",
};
const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${ICON[n]}</svg>`;

/* ---------- Son (gong de boxe synthétisé) ---------- */
let ac;
function audio() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    // iOS 17+ : son court qui baisse la musique au lieu de la couper.
    try { if (navigator.audioSession) navigator.audioSession.type = 'transient'; } catch {}
  }
  if (ac.state !== 'running') ac.resume();
  return ac;
}
let master;
function bus() {
  // Compresseur : son fort et punchy même sur le petit haut-parleur de l'iPhone.
  if (!master) {
    const a = audio(), c = a.createDynamicsCompressor();
    c.threshold.value = -18; c.ratio.value = 6; c.attack.value = .002; c.release.value = .25;
    master = a.createGain(); master.gain.value = 1.4;
    master.connect(c).connect(a.destination);
  }
  return master;
}
function noise(a, dur) {
  const b = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(); s.buffer = b; return s;
}
// Cloche de ring : grosse cloche en laiton frappée par un marteau.
// [rapport de fréquence, volume, durée de résonance en s] ; les paires proches créent le « battement » métallique.
const BELL = [[1, .9, 3.2], [1.006, .6, 3.0], [2.32, .55, 2.2], [2.336, .3, 2.0], [2.92, .45, 1.6], [4.16, .3, 1.1], [5.43, .22, .8], [6.8, .14, .5], [8.21, .1, .35]];
function strike(t, f = 560) {
  const a = audio(), out = bus();
  BELL.forEach(([r, g, dur]) => {
    const o = a.createOscillator(), v = a.createGain();
    o.frequency.value = f * r;
    v.gain.setValueAtTime(0, t);
    v.gain.linearRampToValueAtTime(g * .3, t + .003);
    v.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(v).connect(out); o.start(t); o.stop(t + dur + .05);
  });
  // Impact du marteau sur le métal.
  const n = noise(a, .05), hp = a.createBiquadFilter(), ng = a.createGain();
  hp.type = 'highpass'; hp.frequency.value = 2500;
  ng.gain.setValueAtTime(.5, t); ng.gain.exponentialRampToValueAtTime(.001, t + .04);
  n.connect(hp).connect(ng).connect(out); n.start(t);
}
function bell() {
  if (!db.settings.sound) return;
  const t = audio().currentTime + .03;
  [0, .28, .56].forEach(d => strike(t + d)); // ding-ding-ding
}
// Claquoir en bois des timers de boxe (avertissement 3-2-1).
function clack() {
  if (!db.settings.sound || !db.settings.beeps) return;
  const a = audio(), out = bus(), t = a.currentTime + .01;
  [0, .07].forEach(d => {
    const n = noise(a, .06), bp = a.createBiquadFilter(), g = a.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 4;
    g.gain.setValueAtTime(d ? .5 : .9, t + d); g.gain.exponentialRampToValueAtTime(.001, t + d + .05);
    n.connect(bp).connect(g).connect(out); n.start(t + d);
  });
}

/* ---------- Écran allumé pendant la séance ---------- */
let wake = null;
async function keepAwake() {
  try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch {}
}
function releaseWake() { wake?.release(); wake = null; }

/* ---------- Routing ---------- */
const route = () => { const [name, arg] = location.hash.replace(/^#\/?/, '').split('/'); return { name: name || 'home', arg }; };
const go = p => { location.hash = '#/' + p; };
let lastPath = '';

function render() {
  const r = route();
  const views = { home, seance, live, fin, progres, exo, reglages };
  const view = views[r.name] || home;
  const tab = ['home', 'progres', 'reglages', 'exo'].includes(r.name);
  app.innerHTML = view(r.arg);
  updateNav(tab, r.name === 'exo' ? 'progres' : r.name);
  document.body.dataset.view = r.name;
  const path = location.hash;
  if (path !== lastPath) { window.scrollTo(0, 0); lastPath = path; }
  if (r.name === 'live' && db.active) startTick(); else stopTick();
}

// Menu flottant persistant : il reste dans le DOM pour que la pastille glisse d'un onglet à l'autre.
const TABS = [['home', 'Accueil', 'home'], ['progres', 'Progrès', 'chart'], ['reglages', 'Réglages', 'sliders']];
const nav = document.createElement('nav');
nav.className = 'tabbar';
nav.setAttribute('aria-label', 'Navigation');
nav.innerHTML = '<span class="tab-ind" aria-hidden="true"></span>' + TABS.map(([id, label, ic]) =>
  `<a class="tab" data-tab="${id}" href="#/${id === 'home' ? '' : id}"><span class="tab-ic">${icon(ic, 'off')}${icon(ic + 'F', 'on')}</span>${label}</a>`).join('');
document.body.appendChild(nav);
function updateNav(show, cur) {
  nav.classList.toggle('hide', !show);
  nav.inert = !show;
  nav.style.setProperty('--i', Math.max(0, TABS.findIndex(t => t[0] === cur)));
  nav.querySelectorAll('.tab').forEach(t => t.dataset.tab === cur ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current'));
}

/* ---------- Vues ---------- */
const IMG = { A: 'img/seance-a.webp', B: 'img/seance-b.webp', rest: 'img/recup.webp' };

function home() {
  const now = new Date(), ti = todayIdx(), sid = planFor(now);
  const days = [...Array(7)].map((_, i) => { const d = weekStart(); d.setDate(d.getDate() + i); return d; });
  const week = days.map((d, i) => {
    const done = db.history.find(h => dayKey(h.date) === dayKey(d));
    const p = planFor(d);
    const cls = ['day', p && 'plan', done && 'done', i === ti && 'today'].filter(Boolean).join(' ');
    const label = `${dateFr(d, { weekday: 'long' })} : ${done ? SESSIONS[done.sid].name + ' faite' : p ? SESSIONS[p].name : 'repos'}`;
    return `<div class="${cls}" aria-label="${label}"><span class="d">${DAYS[i]}</span><span class="n">${d.getDate()}</span><span class="t">${done ? icon('check', 'xs') : (p || '')}</span></div>`;
  }).join('');

  const ws = weekStart().getTime();
  const thisWeek = db.history.filter(h => new Date(h.date) >= ws);
  const vol7 = db.history.filter(h => Date.now() - new Date(h.date) < 7 * 864e5).reduce((a, h) => a + volume(h.sets), 0);
  const doneToday = db.history.find(h => dayKey(h.date) === dayKey(now));
  const last = db.history.at(-1);
  const other = sid && !doneToday ? (sid === 'A' ? 'B' : 'A') : null;

  const active = db.active ? `
    <button class="resume" data-act="resume">
      <span class="pulse" aria-hidden="true"></span>
      <span class="body"><b>${SESSIONS[db.active.sid].name} en cours</b><span>${db.active.log.length} séries sur ${totalSets(db.active.sid)}</span></span>
      <span class="go">Reprendre ${icon('next', 'sm')}</span>
    </button>` : '';

  const pick = `<div class="row-btns"><button class="btn glass" data-act="open" data-v="A">Séance A</button><button class="btn glass" data-act="open" data-v="B">Séance B</button></div>`;
  let hero;
  if (sid && !doneToday) hero = `
    <section class="photo-hero" style="--img:url(${IMG[sid]})">
      <div class="ph-body">
        <p class="ph-kicker">Au programme aujourd'hui</p>
        <h1 class="display hero-title">Séance ${sid}</h1>
        <p class="ph-meta">${SESSIONS[sid].items.length} exercices, ${totalSets(sid)} séries, environ ${estMin(sid)} min</p>
        <button class="btn primary block xl cta" data-act="open" data-v="${sid}"><span>C'est parti</span><span class="cta-ic">${icon('arrow')}</span></button>
      </div>
    </section>`;
  else if (doneToday) hero = `
    <section class="photo-hero" style="--img:url(${IMG.rest})">
      <div class="ph-body">
        <h1 class="display hero-title">Bien joué</h1>
        <p class="ph-meta">${SESSIONS[doneToday.sid].name} bouclée en ${mmss(doneToday.dur)}, ${fmt(volume(doneToday.sets))} kg soulevés.</p>
        ${pick}
      </div>
    </section>`;
  else hero = `
    <section class="photo-hero" style="--img:url(${IMG.rest})">
      <div class="ph-body">
        <h1 class="display hero-title">Repos</h1>
        <p class="ph-meta">Le muscle se construit pendant la récup. Envie de t'entraîner quand même ?</p>
        ${pick}
      </div>
    </section>`;

  return `<div class="screen">
    <header class="home-head">
      <p class="date">${dateFr(now)}</p>
      <section class="week" aria-label="Cette semaine">${week}</section>
    </header>
    ${active}
    ${hero}
    <section class="kpis">
      <div><b class="num">${thisWeek.length}<small>/${days.filter(planFor).length}</small></b><span>cette semaine</span></div>
      <div><b class="num">${db.history.length}</b><span>séances au total</span></div>
      <div><b class="num">${kg(vol7)}</b><span>sur 7 jours</span></div>
    </section>
    ${last ? `<section>
      <div class="section-title"><h2>Dernière séance</h2><a class="pill-btn" href="#/progres">Historique ${icon('next', 'xs')}</a></div>
      ${historyItem(last)}
    </section>` : ''}
    ${other ? `<button class="swap" data-act="open" data-v="${other}">
      <img src="${IMG[other]}" alt="" width="56" height="56" loading="lazy">
      <span class="body"><b>Plutôt la ${SESSIONS[other].name} ?</b><span>${SESSIONS[other].items.length} exercices, environ ${estMin(other)} min</span></span>${icon('next', 'sm')}</button>` : ''}
  </div>`;
}

function seance(sid) {
  const S = SESSIONS[sid];
  if (!S) return home();
  const list = S.items.map(([ex, sets, reps], i) => {
    const p = plan(ex, sets, reps);
    return `<li class="ex-row">
      <span class="ex-n display">${String(i + 1).padStart(2, '0')}</span>
      <span class="body"><b>${EX[ex].name}</b><span>${sets} × ${reps} reps, ${EX[ex].muscle.toLowerCase()}</span></span>
      <span class="end">${p.last ? `<b class="num">${fmt(p.w)}<small> kg</small></b>${p.up ? `<span class="up">${icon('up', 'xs')} ${fmt(EX[ex].step)} kg</span>` : ''}` : '<span class="muted small">nouveau</span>'}</span>
    </li>`;
  }).join('');
  const busy = db.active && db.active.sid !== sid;
  return `<div class="screen no-tab flush">
    <section class="photo-head" style="--img:url(${IMG[sid]})">
      <a class="icon-btn glass" href="#/" aria-label="Retour">${icon('back')}</a>
      <div>
        <h1 class="display hero-title">Séance ${sid}</h1>
        <div class="meta"><span>${icon('clock', 'sm')} ${estMin(sid)} min</span><span>${icon('dumbbell', 'sm')} ${S.items.length} exos</span><span>${icon('layers', 'sm')} ${totalSets(sid)} séries</span></div>
      </div>
    </section>
    <div class="pad">
      <ol class="ex-list">${list}</ol>
      <p class="hint">${icon('up', 'sm')} <span>La flèche indique une charge en plus : tu as réussi toutes tes séries la dernière fois.</span></p>
    </div>
    <div class="live-cta">
      ${busy ? `<p class="small muted" style="text-align:center;margin-bottom:8px">La séance en cours sera abandonnée.</p>` : ''}
      <button class="btn primary block xl cta" data-act="start" data-v="${sid}"><span>${db.active?.sid === sid ? 'Reprendre la séance' : 'Démarrer la séance'}</span><span class="cta-ic">${icon('play')}</span></button>
    </div>
  </div>`;
}

function stepper(key, val, unit, label) {
  return `<div class="stepper">
    <button data-act="step" data-v="${key}:-1" aria-label="${label} moins">${icon('minus')}</button>
    <label><span class="lbl">${label}</span><span class="val"><input data-input="${key}" inputmode="decimal" enterkeyhint="done" value="${fmt(val)}" aria-label="${label} en ${unit}"><span class="unit">${unit}</span></span></label>
    <button data-act="step" data-v="${key}:1" aria-label="${label} plus">${icon('plus')}</button>
  </div>`;
}

function live() {
  const a = db.active;
  if (!a) { setTimeout(() => go(''), 0); return ''; }
  const S = SESSIONS[a.sid], [ex, sets, reps] = S.items[a.ex], E = EX[ex];
  const total = totalSets(a.sid), done = a.log.length;
  const segs = [...Array(total)].map((_, i) => `<i class="${i < done ? 'done' : i === done ? 'cur' : ''}"></i>`).join('');
  const top = `
    <header class="live-top">
      <button class="icon-btn" data-act="abandon" aria-label="Abandonner la séance">${icon('close')}</button>
      <div class="live-clock"><b id="elapsed" class="num" aria-label="Durée de la séance">0:00</b><span>${S.name}</span></div>
      <button class="pill-btn" data-act="finishNow">Terminer</button>
    </header>
    <div class="progress" role="progressbar" aria-label="Séries faites" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}">${segs}</div>`;

  if (a.phase === 'rest') {
    const L = a.log.at(-1), C = 2 * Math.PI * 136;
    return `<div class="screen no-tab live">${top}
      <section class="rest">
        <div class="ring-wrap">
          <svg viewBox="0 0 300 300" aria-hidden="true"><circle class="ring-bg" cx="150" cy="150" r="136" fill="none" stroke-width="6"/>
          <circle id="ring" class="ring-fg" cx="150" cy="150" r="136" fill="none" stroke-width="6" stroke-dasharray="${C}" stroke-dashoffset="0"/></svg>
          <div class="ring-center" id="ring-center"><span class="ring-lbl">Repos</span><b id="rest-time" class="display" role="timer">${mmss(rest())}</b></div>
        </div>
        <div class="rest-ctl">
          <button class="btn" data-act="restAdd" data-v="-15">−15 s</button>
          <button class="btn" data-act="restAdd" data-v="15">+15 s</button>
          <button class="btn" data-act="skipRest">Passer ${icon('skip', 'sm')}</button>
        </div>
        <div class="log-box">
          <p class="log-title">${icon('check', 'sm')} <span>Série ${L.set} de ${EX[L.ex].name.toLowerCase()} : note ce que tu as fait</span></p>
          <div class="steppers">${stepper('lw', L.w, 'kg', 'Charge')}${stepper('lr', L.reps, 'reps', 'Répétitions')}</div>
        </div>
        <div class="up-next"><span class="muted small">Ensuite</span><b>${E.name}</b><span class="muted small">série ${a.set + 1}/${sets}, ${reps} reps à ${fmt(a.w)} kg</span></div>
      </section>
    </div>`;
  }

  const p = plan(ex, sets, reps);
  const lastTxt = p.last ? `La dernière fois : ${p.last.map(s => `${fmt(s.w)} kg × ${s.reps}`).join(', ')}.` : 'Première fois : choisis une charge confortable.';
  return `<div class="screen no-tab live">${top}
    <section class="work">
      <p class="work-meta">Exercice ${a.ex + 1} sur ${S.items.length}, ${E.muscle.toLowerCase()}</p>
      <h1 class="display work-title">${E.name}</h1>
      <div class="set-line"><span class="display">Série ${a.set + 1}</span><span class="of">/ ${sets}</span><span class="target">${reps} reps</span></div>
      <div class="steppers">${stepper('w', a.w, 'kg', 'Charge')}${stepper('r', a.r, 'reps', 'Répétitions')}</div>
      <p class="hint">${icon(p.up && a.set === 0 ? 'up' : 'clock', 'sm')} <span>${p.up && a.set === 0 ? `${fmt(E.step)} kg de plus : tu as tout réussi la dernière fois. ` : ''}${lastTxt}</span></p>
    </section>
    <div class="live-cta">
      <button class="btn primary block xl" data-act="setDone">${icon('check')} Série terminée</button>
      <button class="txt-btn" data-act="skipEx">Passer cet exercice</button>
    </div>
  </div>`;
}

function fin(id) {
  const e = db.history.find(h => String(h.id) === id);
  if (!e) return home();
  const exs = [...new Set(e.sets.map(s => s.ex))];
  const prs = exs.filter(ex => {
    const prev = db.history.filter(h => h.id < e.id).flatMap(h => setsOf(h, ex));
    return prev.length && Math.max(...setsOf(e, ex).map(s => s.w)) > Math.max(...prev.map(s => s.w));
  });
  const before = [...db.history].reverse().find(h => h.id < e.id && h.sid === e.sid);
  const dv = before ? volume(e.sets) - volume(before.sets) : null;
  return `<div class="screen no-tab flush">
    <section class="photo-head tall" style="--img:url(${IMG.rest})">
      <span></span>
      <div><p class="ph-kicker">${SESSIONS[e.sid].name} terminée</p><h1 class="display hero-title">Séance validée</h1></div>
    </section>
    <div class="pad">
      <section class="kpis four">
        <div><b class="num">${mmss(e.dur)}</b><span>durée</span></div>
        <div><b class="num">${kg(volume(e.sets))}</b><span>${dv !== null ? `<span class="${dv >= 0 ? 'acc' : ''}">${dv >= 0 ? '+' : ''}${fmt(dv)} kg</span> vs avant` : 'volume'}</span></div>
        <div><b class="num">${e.sets.length}</b><span>séries</span></div>
        <div><b class="num ${prs.length ? 'pr' : ''}">${prs.length}</b><span>records</span></div>
      </section>
      ${prs.length ? `<section class="pr-box">
        <p class="pr">${icon('trophy', 'sm')} <b>Nouveaux records</b></p>
        ${prs.map(ex => `<p><span>${EX[ex].name}</span><b class="num">${fmt(Math.max(...setsOf(e, ex).map(s => s.w)))} kg</b></p>`).join('')}
      </section>` : ''}
      <ol class="ex-list">${exs.map(ex => `<li class="ex-row"><span class="body"><b>${EX[ex].name}</b><span class="num">${setsOf(e, ex).map(s => `${fmt(s.w)} × ${s.reps}`).join('   ')}</span></span></li>`).join('')}</ol>
    </div>
    <div class="live-cta"><a class="btn primary block xl cta" href="#/"><span>Retour à l'accueil</span><span class="cta-ic">${icon('arrow')}</span></a></div>
  </div>`;
}

function historyItem(h) {
  return `<div class="item">
    <span class="idx acc">${h.sid}</span>
    <span class="body"><span class="name">${SESSIONS[h.sid].name}</span><span class="sub" style="display:block">${dateFr(h.date, { weekday: 'short', day: 'numeric', month: 'short' })}, ${mmss(h.dur)}</span></span>
    <span class="end"><b class="num">${fmt(volume(h.sets))} kg</b><span class="sub">volume</span></span>
  </div>`;
}

function lineChart(vals, label) {
  if (vals.length < 2) return `<p class="small muted">Fais au moins 2 séances pour voir la courbe.</p>`;
  const w = 320, h = 150, px = 10, py = 14;
  const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
  const pts = vals.map((v, i) => [px + i * (w - 2 * px) / (vals.length - 1), h - py - (v - min) / span * (h - 2 * py)]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">
    <defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--acc);stop-opacity:.35"/><stop offset="1" style="stop-color:var(--acc);stop-opacity:0"/></linearGradient></defs>
    <path d="${d}L${pts.at(-1)[0]} ${h}L${pts[0][0]} ${h}Z" fill="url(#fill)"/>
    <path d="${d}" fill="none" style="stroke:var(--acc)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === pts.length - 1 ? 5 : 3}" style="fill:${i === pts.length - 1 ? 'var(--acc)' : 'var(--bg)'};stroke:var(--acc)" stroke-width="2"/>`).join('')}
  </svg>`;
}
function spark(vals) {
  if (vals.length < 2) return '';
  const w = 72, h = 28, min = Math.min(...vals), span = Math.max(...vals) - min || 1;
  const pts = vals.map((v, i) => `${(i * w / (vals.length - 1)).toFixed(1)},${(h - 3 - (v - min) / span * (h - 6)).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts}" fill="none" style="stroke:var(--acc)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

function progres() {
  if (!db.history.length) return `<div class="screen">
    <header class="page-head"><h1 class="display page-title">Progrès</h1></header>
    <div class="card empty">${icon('chart')}<p><b style="color:var(--text)">Pas encore de données</b></p><p class="small">Termine ta première séance : tes courbes de charge apparaîtront ici.</p></div>
  </div>`;
  const totVol = db.history.reduce((a, h) => a + volume(h.sets), 0);
  const totDur = db.history.reduce((a, h) => a + h.dur, 0);
  // Volume des 8 dernières semaines.
  const ws = weekStart();
  const weeks = [...Array(8)].map((_, i) => {
    const s = new Date(ws); s.setDate(s.getDate() - 7 * (7 - i));
    const e = new Date(s); e.setDate(e.getDate() + 7);
    return { s, v: db.history.filter(h => { const d = new Date(h.date); return d >= s && d < e; }).reduce((a, h) => a + volume(h.sets), 0) };
  });
  const maxW = Math.max(...weeks.map(w => w.v), 1);
  const exIds = [...new Set(Object.values(SESSIONS).flatMap(S => S.items.map(([e]) => e)))];
  const exList = exIds.map(ex => {
    const hs = exHistory(ex);
    if (!hs.length) return `<div class="item"><span class="body"><span class="name">${EX[ex].name}</span><span class="sub">${EX[ex].muscle}, pas encore fait</span></span></div>`;
    const best = Math.max(...hs.map(x => x.top)), delta = hs.at(-1).top - hs[0].top;
    return `<a class="item" href="#/exo/${ex}" style="text-decoration:none;color:inherit">
      <span class="body"><span class="name">${EX[ex].name}</span><span class="sub" style="display:block">${EX[ex].muscle}, record ${fmt(best)} kg</span></span>
      ${spark(hs.map(x => x.top))}
      <span class="end"><b class="num">${fmt(hs.at(-1).top)} kg</b>${delta > 0 ? `<span class="up">${icon('up', 'sm')} +${fmt(delta)}</span>` : '<span class="sub">actuel</span>'}</span>
    </a>`;
  }).join('');
  const hist = [...db.history].reverse().slice(0, 30).map(h => `<div style="display:flex;gap:8px;align-items:center">${historyItem(h)}<button class="icon-btn" data-act="delHist" data-v="${h.id}" aria-label="Supprimer la séance du ${dateFr(h.date)}">${icon('trash', 'sm')}</button></div>`).join('');

  return `<div class="screen">
    <header class="page-head"><h1 class="display page-title">Progrès</h1></header>
    <section class="stats">
      <div class="stat"><b class="num">${db.history.length}</b><span>Séances</span></div>
      <div class="stat"><b class="num">${kg(totVol)}</b><span>Soulevés</span></div>
      <div class="stat"><b class="num">${fmt(Math.round(totDur / 3600 * 10) / 10)}<small>h</small></b><span>À la salle</span></div>
    </section>
    <section class="card">
      <div class="section-title"><h2>Volume par semaine</h2><span class="small muted">${fmt(weeks.at(-1).v)} kg</span></div>
      <div class="bars" role="img" aria-label="Volume des 8 dernières semaines">${weeks.map((w, i) => `<div><i class="${i === 7 ? 'cur' : ''}" style="height:${Math.max(3, w.v / maxW * 100)}%"></i><span>${w.s.getDate()}/${w.s.getMonth() + 1}</span></div>`).join('')}</div>
    </section>
    <section><div class="section-title"><h2>Exercices</h2></div><div class="list">${exList}</div></section>
    <section><div class="section-title"><h2>Historique</h2></div><div class="list">${hist}</div></section>
  </div>`;
}

function exo(ex) {
  if (!EX[ex]) return progres();
  const hs = exHistory(ex);
  const best = hs.length ? Math.max(...hs.map(x => x.top)) : 0;
  const e1 = hs.length ? Math.max(...hs.map(x => x.e1)) : 0;
  return `<div class="screen">
    <div class="bar"><a class="icon-btn" href="#/progres" aria-label="Retour aux progrès">${icon('back')}</a></div>
    <header class="page-head"><p class="muted">${EX[ex].muscle}</p><h1 class="display page-title">${EX[ex].name}</h1></header>
    <section class="stats">
      <div class="stat"><b class="num">${fmt(best)}<small>kg</small></b><span>Record</span></div>
      <div class="stat"><b class="num">${fmt(Math.round(e1))}<small>kg</small></b><span>1RM estimé</span></div>
      <div class="stat"><b class="num">${hs.length}</b><span>Séances</span></div>
    </section>
    <section class="card"><div class="section-title"><h2>Charge max par séance</h2></div>${lineChart(hs.map(x => x.top), `Charge de ${EX[ex].name}`)}</section>
    <section class="list">${[...hs].reverse().map(x => `<div class="item"><span class="body"><span class="name">${dateFr(x.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span><span class="sub num" style="display:block">${x.ss.map(s => `${fmt(s.w)} × ${s.reps}`).join('   ')}</span></span><span class="end"><b class="num ${x.top === best ? 'pr' : ''}">${fmt(x.top)} kg</b>${x.top === best ? '<span class="badge">Record</span>' : ''}</span></div>`).join('')}</section>
  </div>`;
}

function reglages() {
  const s = db.settings;
  const sw = (key, label, sub) => `<div class="set-row"><div><p style="font-weight:600">${label}</p>${sub ? `<p class="small muted">${sub}</p>` : ''}</div><button class="switch" role="switch" aria-checked="${s[key]}" aria-label="${label}" data-act="toggle" data-v="${key}"></button></div>`;
  return `<div class="screen">
    <header class="page-head"><h1 class="display page-title">Réglages</h1></header>
    <section class="card" style="display:flex;flex-direction:column;gap:12px">
      <div><p style="font-weight:600">Temps de repos</p><p class="small muted">Entre chaque série</p></div>
      <div class="seg" role="group" aria-label="Temps de repos">${[60, 90, 120, 180].map(v => `<button aria-pressed="${s.rest === v}" data-act="rest" data-v="${v}">${mmss(v)}</button>`).join('')}</div>
    </section>
    <section class="card">
      ${sw('sound', 'Gong de fin de repos', 'Cloche de ring : ding-ding-ding')}
      ${sw('beeps', 'Claquoir 3-2-1', 'Clac sec avant la fin du repos')}
      <button class="btn block" data-act="testBell" style="margin-top:8px">${icon('bell', 'sm')} Tester le son</button>
      <p class="small muted" style="margin-top:10px">Sur iPhone, coupe le mode silencieux pour entendre le gong. L'écran reste allumé pendant la séance.</p>
    </section>
    <section class="card" style="display:flex;flex-direction:column;gap:10px">
      <div><p style="font-weight:600">Sauvegarde</p><p class="small muted">Tes données restent sur ce téléphone. Exporte-les de temps en temps.</p></div>
      <div class="row-btns"><button class="btn" data-act="export">Exporter</button><button class="btn" data-act="import">Importer</button></div>
      <input type="file" id="importFile" accept="application/json,.json" hidden>
      <button class="btn danger block" data-act="reset">Tout effacer</button>
    </section>
    <section class="card small muted">
      <p style="font-weight:600;color:var(--text);margin-bottom:4px">Installer sur l'iPhone</p>
      Dans Safari : bouton Partager, puis « Sur l'écran d'accueil ». L'app s'ouvre alors en plein écran, comme une vraie app.
    </section>
  </div>`;
}

/* ---------- Séance en cours ---------- */
function loadPlan(a) {
  const [ex, sets, reps] = SESSIONS[a.sid].items[a.ex];
  a.w = plan(ex, sets, reps).w; a.r = reps;
}
function advance(a) {
  const items = SESSIONS[a.sid].items;
  if (a.set + 1 < items[a.ex][1]) { a.set++; return true; }
  a.ex++; a.set = 0;
  if (a.ex >= items.length) return false;
  loadPlan(a); return true;
}
function finish() {
  const a = db.active;
  db.active = null;
  if (!a.log.length) { save(); return go(''); }
  const e = { id: Date.now(), sid: a.sid, date: new Date(a.startedAt).toISOString(), dur: Math.round((Date.now() - a.startedAt) / 1000), sets: a.log };
  db.history.push(e); save();
  go('fin/' + e.id);
}
function setVal(key, v) {
  const a = db.active; if (!a || !Number.isFinite(v)) return;
  const L = a.log.at(-1);
  if (key === 'w') a.w = clampW(v);
  if (key === 'r') a.r = clampR(v);
  if (key === 'lw' && L) { L.w = clampW(v); if (a.phase === 'rest' && SESSIONS[a.sid].items[a.ex][0] === L.ex) a.w = L.w; }
  if (key === 'lr' && L) L.reps = clampR(v);
  save(); render();
}
const clampW = v => Math.min(999, Math.max(0, Math.round(v * 100) / 100));
const clampR = v => Math.min(99, Math.max(0, Math.round(v)));

let timer = null;
const C_RING = 2 * Math.PI * 136;
function startTick() { if (!timer) timer = setInterval(tick, 250); tick(); keepAwake(); }
function stopTick() { clearInterval(timer); timer = null; releaseWake(); }
function tick() {
  const a = db.active; if (!a) return;
  const el = $('#elapsed'); if (el) el.textContent = mmss((Date.now() - a.startedAt) / 1000);
  if (a.phase !== 'rest') return;
  const left = (a.restEnd - Date.now()) / 1000, s = Math.ceil(left);
  if (left <= 0) { a.phase = 'work'; save(); bell(); render(); return; }
  $('#rest-time').textContent = mmss(s);
  $('#ring').style.strokeDashoffset = C_RING * (1 - left / a.restTotal);
  $('#ring-center').classList.toggle('end', s <= 3);
  if (s <= 3 && a.beeped !== s) { a.beeped = s; clack(); }
}

/* ---------- Actions ---------- */
const ACT = {
  open: v => go('seance/' + v),
  resume: () => go('live'),
  start(v) {
    audio();
    if (db.active?.sid !== v) {
      if (db.active?.log.length && !confirm('Abandonner la séance en cours ?')) return;
      db.active = { sid: v, startedAt: Date.now(), ex: 0, set: 0, phase: 'work', log: [] };
      loadPlan(db.active); save();
    }
    go('live');
  },
  setDone() {
    audio(); // débloque le son sur iOS (doit venir d'un tap)
    const a = db.active, [ex] = SESSIONS[a.sid].items[a.ex];
    a.log.push({ ex, set: a.set + 1, reps: a.r, w: a.w });
    if (!advance(a)) return finish();
    a.phase = 'rest'; a.restTotal = rest(); a.restEnd = Date.now() + rest() * 1000; a.beeped = null;
    save(); render();
  },
  skipEx() {
    const a = db.active;
    a.set = SESSIONS[a.sid].items[a.ex][1] - 1;
    if (!advance(a)) return finish();
    save(); render();
  },
  skipRest() { db.active.phase = 'work'; save(); render(); },
  restAdd(v) {
    const a = db.active, d = Number(v);
    a.restEnd += d * 1000;
    if (d > 0) a.restTotal += d;
    if (a.restEnd <= Date.now() + 1000) return ACT.skipRest();
    a.beeped = null; save(); tick();
  },
  step(v) {
    const [key, dir] = v.split(':'), a = db.active, L = a.log.at(-1);
    const ex = key[0] === 'l' ? L.ex : SESSIONS[a.sid].items[a.ex][0];
    const cur = { w: a.w, r: a.r, lw: L?.w, lr: L?.reps }[key];
    const inc = key.endsWith('w') ? EX[ex].step : 1;
    setVal(key, cur + inc * Number(dir));
  },
  abandon() {
    if (db.active.log.length && !confirm('Abandonner la séance ? Les séries faites ne seront pas enregistrées.')) return;
    db.active = null; save(); go('');
  },
  finishNow() {
    if (db.active.log.length && !confirm('Terminer maintenant et enregistrer les séries faites ?')) return;
    finish();
  },
  delHist(v) {
    if (!confirm('Supprimer cette séance de l\'historique ?')) return;
    db.history = db.history.filter(h => String(h.id) !== v); save(); render();
  },
  rest(v) { db.settings.rest = Number(v); save(); render(); },
  toggle(v) { db.settings[v] = !db.settings[v]; save(); render(); },
  testBell() { audio(); [0, 1000, 2000].forEach(d => setTimeout(clack, d)); setTimeout(bell, 3000); },
  export() {
    const blob = new Blob([JSON.stringify({ app: 'muscu', v: 1, history: db.history, settings: db.settings }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `muscu-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  import() { $('#importFile').click(); },
  reset() {
    if (!confirm('Effacer TOUTES tes séances et réglages ? Impossible à annuler.')) return;
    db = DEFAULTS(); save(); toast('Données effacées'); render();
  },
};

app.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b.dataset.v, b);
});
app.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.input) setVal(t.dataset.input, parseFloat(t.value.replace(',', '.')));
  if (t.id === 'importFile' && t.files[0]) {
    t.files[0].text().then(txt => {
      const d = JSON.parse(txt);
      const ok = Array.isArray(d.history) && d.history.every(h => h && Number.isFinite(h.id) && SESSIONS[h.sid] && Array.isArray(h.sets)
        && h.sets.every(s => EX[s.ex] && Number.isFinite(s.w) && Number.isFinite(s.reps)));
      if (!ok) throw new Error('format');
      if (!confirm(`Remplacer tes données par cette sauvegarde (${d.history.length} séances) ?`)) return;
      db.history = d.history; db.settings = { ...DEFAULTS().settings, ...d.settings }; save(); toast('Sauvegarde importée'); render();
    }).catch(() => toast('Fichier de sauvegarde invalide'));
  }
});
// Sélectionne la valeur au focus pour taper directement la nouvelle charge.
app.addEventListener('focusin', e => { if (e.target.dataset?.input) setTimeout(() => e.target.select(), 0); });

let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200); }

document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && route().name === 'live') { keepAwake(); tick(); } });
window.addEventListener('hashchange', render);
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
