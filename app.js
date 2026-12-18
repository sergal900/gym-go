'use strict';

/* ============ Datos ============ */
// La clave se mantiene aunque la app ahora se llame GYM Go: así no se pierden los datos guardados.
const KEY = 'appgym.v1';
const MUSCLES = ['Pecho', 'Espalda', 'Piernas', 'Glúteos', 'Hombros', 'Bíceps', 'Tríceps', 'Core', 'Otros'];
const DEFAULT_EX = [
  ['Press banca', 'Pecho'], ['Press inclinado con mancuernas', 'Pecho'], ['Press banca con mancuernas', 'Pecho'],
  ['Aperturas con mancuernas', 'Pecho'], ['Cruces en polea', 'Pecho'], ['Fondos en paralelas', 'Pecho'],
  ['Dominadas', 'Espalda'], ['Jalón al pecho', 'Espalda'], ['Remo con barra', 'Espalda'], ['Remo con mancuerna', 'Espalda'],
  ['Remo en polea baja', 'Espalda'], ['Peso muerto', 'Espalda'], ['Pullover en polea', 'Espalda'],
  ['Sentadilla', 'Piernas'], ['Prensa', 'Piernas'], ['Extensión de cuádriceps', 'Piernas'], ['Curl femoral', 'Piernas'],
  ['Zancadas', 'Piernas'], ['Sentadilla búlgara', 'Piernas'], ['Peso muerto rumano', 'Piernas'], ['Elevación de gemelos', 'Piernas'],
  ['Hip thrust', 'Glúteos'], ['Patada de glúteo en polea', 'Glúteos'], ['Abducción en máquina', 'Glúteos'],
  ['Press militar', 'Hombros'], ['Press de hombro con mancuernas', 'Hombros'], ['Elevaciones laterales', 'Hombros'],
  ['Pájaros', 'Hombros'], ['Face pull', 'Hombros'],
  ['Curl con barra', 'Bíceps'], ['Curl con mancuernas', 'Bíceps'], ['Curl martillo', 'Bíceps'], ['Curl en banco Scott', 'Bíceps'],
  ['Extensión de tríceps en polea', 'Tríceps'], ['Press francés', 'Tríceps'], ['Extensión por encima de la cabeza', 'Tríceps'],
  ['Fondos en banco', 'Tríceps'],
  ['Crunch', 'Core'], ['Crunch en polea', 'Core'], ['Elevación de piernas colgado', 'Core'], ['Rueda abdominal', 'Core'],
];

let _n = 0;
const uid = () => Date.now().toString(36) + (_n++).toString(36) + Math.random().toString(36).slice(2, 6);
const blankSet = () => ({ kg: '', reps: '', done: false });

function seed() {
  return {
    version: 1,
    exercises: DEFAULT_EX.map(([name, muscle]) => ({ id: uid(), name, muscle })),
    routines: [], workouts: [], active: null, settings: { rest: 90 },
  };
}
function normalize(d) {
  d.routines = d.routines || [];
  d.workouts = d.workouts || [];
  d.active = d.active || null;
  d.settings = Object.assign({ rest: 90 }, d.settings);
  return d;
}
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.exercises)) return normalize(d);
  } catch (e) { /* datos corruptos: empezamos de cero */ }
  return seed();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { toast('⚠️ No se pudo guardar'); }
}

let db = load();
const ui = { tab: 'entrenar', sub: null, search: '', chartMetric: 'e1rm', pick: null, pickQ: '',
  restEnd: 0, restTotal: 0, restMode: 'off', restDoneAt: 0, ac: null };

/* ============ Utilidades ============ */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const exById = id => db.exercises.find(e => e.id === id);
const exName = id => (exById(id) || {}).name || 'Ejercicio borrado';
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };
const firstNum = s => { const m = String(s || '').match(/\d+/); return m ? +m[0] : null; };
const fmtKg = n => (Math.round(n * 10) / 10).toLocaleString('es-ES');
const e1rm = (kg, reps) => reps <= 1 ? kg : kg * (1 + reps / 30); // fórmula de Epley
const fmtDate = ts => new Date(ts).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
const fmtShort = ts => new Date(ts).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const fmtFull = ts => new Date(ts).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  + ', ' + new Date(ts).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const fmtDur = ms => { const m = Math.max(1, Math.round(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
const pad2 = n => String(n).padStart(2, '0');
const fmtClock = ms => { const s = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(s / 3600);
  return (h ? h + ':' + pad2(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + pad2(s % 60); };
const finished = () => db.workouts.slice().sort((a, b) => b.start - a.start);
const setCount = w => w.entries.reduce((n, e) => n + e.sets.length, 0);
const vol = w => w.entries.reduce((n, e) => n + e.sets.reduce((m, s) => m + s.kg * s.reps, 0), 0);
const setsTxt = sets => sets.map(s => `${fmtKg(s.kg)}×${s.reps}`).join(' · ');
function startOfWeek() { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); }

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 2200);
}

/** Series de la última vez que se hizo este ejercicio (entrenamientos terminados). */
function lastSetsFor(exId) {
  for (const w of finished()) {
    const sets = w.entries.filter(e => e.exId === exId).flatMap(e => e.sets);
    if (sets.length) return sets;
  }
  return null;
}

/** Sesiones y récords de un ejercicio, de más antigua a más reciente. */
function exStats(exId, workouts) {
  const ws = (workouts || db.workouts).slice().sort((a, b) => a.start - b.start);
  const sessions = [];
  for (const w of ws) {
    const sets = w.entries.filter(e => e.exId === exId).flatMap(e => e.sets);
    if (!sets.length) continue;
    sessions.push({
      date: w.start, wid: w.id, sets,
      maxKg: Math.max(...sets.map(s => s.kg)),
      e1rm: Math.max(...sets.map(s => e1rm(s.kg, s.reps))),
      volume: sets.reduce((a, s) => a + s.kg * s.reps, 0),
    });
  }
  const best = k => sessions.length ? Math.max(...sessions.map(s => s[k])) : 0;
  return { sessions, maxKg: best('maxKg'), e1rm: best('e1rm'), volume: best('volume') };
}

/* ============ Navegación ============ */
function openSub(sub) { ui.sub = sub; history.pushState({ s: 1 }, ''); render(); window.scrollTo(0, 0); }
function goBack() { if (history.state && history.state.s) history.back(); else { ui.sub = null; render(); } }
window.addEventListener('popstate', () => { ui.sub = null; closeModal(); render(); });

function render() {
  let html;
  if (ui.sub) html = renderSub();
  if (!html) { ui.sub = null; html = VIEWS[ui.tab](); }
  $('#main').innerHTML = html;
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
  if (ui.sub && ui.sub.type === 'exercise') drawChart();
  tick();
  if (db.active) keepAwake(); else releaseAwake();
}
function renderSub() {
  const s = ui.sub;
  if (s.type === 'workout') return vWorkoutDetail(s.id);
  if (s.type === 'routine') return vRoutineEdit(s.id);
  if (s.type === 'exercise') return vExerciseDetail(s.id);
}
const backBtn = () => `<button class="back" data-a="back">‹ Volver</button>`;

/* ============ Vista: Entrenar ============ */
function vEntrenar() {
  const w = db.active;
  if (!w) {
    const last = finished()[0];
    return `<div class="brand"><img src="icon-192.png" alt=""><span>GYM <b>Go</b></span></div>
      <p class="muted">¿Qué entrenamos hoy?</p>
      <button class="btn big primary" data-a="startFree">Empezar entrenamiento libre</button>
      <h2>Empezar desde una rutina</h2>
      ${db.routines.length ? db.routines.map(r => {
        const lw = finished().find(x => x.routineId === r.id);
        return `<div class="card row"><div class="grow"><b>${esc(r.name)}</b>
          <div class="muted small">${r.items.length} ejercicios${lw ? ' · última vez ' + fmtShort(lw.start) : ''}</div></div>
          <button class="btn primary" data-a="startRoutine" data-id="${r.id}">Empezar</button></div>`;
      }).join('') : `<p class="muted">Aún no tienes rutinas. Créalas en la pestaña <b>Rutinas</b>.</p>`}
      ${last ? `<h2>Último entrenamiento</h2><div class="card tap" data-a="openWk" data-id="${last.id}">
        <b>${esc(last.name)}</b><div class="muted small">${fmtDate(last.start)} · ${setCount(last)} series · ${fmtKg(vol(last))} kg</div></div>` : ''}`;
  }
  const done = w.entries.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0);
  return `<div class="wk-head"><div class="grow">
      <input class="title-in" data-f="wname" value="${esc(w.name)}" aria-label="Nombre del entrenamiento">
      <div class="muted small">⏱ <span id="elapsed"></span> · ${done} series hechas</div></div>
      <button class="btn primary" data-a="finish">Terminar</button></div>
    ${w.entries.length ? w.entries.map(entryCard).join('') : '<p class="muted">Añade tu primer ejercicio.</p>'}
    <button class="btn big" data-a="addEntry">+ Añadir ejercicio</button>
    <button class="btn big ghost danger" data-a="cancelWk">Cancelar entrenamiento</button>`;
}

function entryCard(en, i) {
  const prev = lastSetsFor(en.exId);
  const tReps = firstNum(en.target);
  return `<div class="card">
    <div class="row"><b class="grow ex-name" data-a="openEx" data-id="${en.exId}">${esc(exName(en.exId))}</b>
      ${i > 0 ? `<button class="icon" data-a="moveEntry" data-i="${i}" title="Subir">↑</button>` : ''}
      <button class="icon" data-a="removeEntry" data-i="${i}" title="Quitar">✕</button></div>
    ${en.target ? `<div class="muted small">Objetivo: ${en.sets.length} × ${esc(en.target)} reps</div>` : ''}
    <div class="muted small">Última vez: ${prev ? setsTxt(prev) : '—'}</div>
    <div class="sets"><div class="sh"><span>Serie</span><span>Kg</span><span>Reps</span><span></span></div>
    ${en.sets.map((s, j) => {
      const p = prev ? (prev[j] || prev[prev.length - 1]) : null;
      return `<div class="set ${s.done ? 'done' : ''}"><span class="n">${j + 1}</span>
        <input inputmode="decimal" data-f="kg" data-i="${i}" data-j="${j}" value="${esc(s.kg)}" placeholder="${p ? fmtKg(p.kg) : 'kg'}">
        <input inputmode="numeric" data-f="reps" data-i="${i}" data-j="${j}" value="${esc(s.reps)}" placeholder="${p ? p.reps : (tReps || 'reps')}">
        <button class="chk" data-a="toggleSet" data-i="${i}" data-j="${j}" aria-label="Serie hecha">✓</button></div>`;
    }).join('')}</div>
    <div class="row"><button class="btn small" data-a="addSet" data-i="${i}">+ Serie</button>
      ${en.sets.length > 1 ? `<button class="btn small ghost" data-a="delSet" data-i="${i}">− Serie</button>` : ''}</div>
  </div>`;
}

function newEntry(exId, nSets, target) {
  return { exId, target: target || '', sets: Array.from({ length: Math.max(1, nSets) }, blankSet) };
}

function finishWorkout() {
  const w = db.active;
  const kept = w.entries.map(en => ({
    exId: en.exId,
    sets: en.sets.filter(s => s.done).map(s => ({ kg: num(s.kg) || 0, reps: num(s.reps) || 0 })).filter(s => s.reps > 0),
  })).filter(en => en.sets.length);
  if (!kept.length) {
    if (confirm('No has marcado ninguna serie como hecha. ¿Descartar el entrenamiento?')) {
      db.active = null; stopRest(); save(); render();
    }
    return;
  }
  const pending = w.entries.reduce((n, en) => n + en.sets.filter(s => !s.done).length, 0);
  if (pending && !confirm(`Hay ${pending} series sin marcar (✓) que no se guardarán. ¿Terminar igualmente?`)) return;

  // Récords: comparar con todo lo anterior
  const prs = [];
  const seen = new Set();
  for (const en of kept) {
    if (seen.has(en.exId)) continue; seen.add(en.exId);
    const before = exStats(en.exId);
    if (!before.sessions.length) continue;
    const sets = kept.filter(e => e.exId === en.exId).flatMap(e => e.sets);
    const maxKg = Math.max(...sets.map(s => s.kg));
    const best1 = Math.max(...sets.map(s => e1rm(s.kg, s.reps)));
    const name = exName(en.exId);
    if (maxKg > before.maxKg) prs.push(`${name}: nuevo peso máximo <b>${fmtKg(maxKg)} kg</b> (antes ${fmtKg(before.maxKg)})`);
    else if (best1 > before.e1rm + 0.05) prs.push(`${name}: nuevo 1RM estimado <b>${fmtKg(best1)} kg</b> (antes ${fmtKg(before.e1rm)})`);
  }
  const doneW = { id: w.id, name: w.name.trim() || 'Entrenamiento', routineId: w.routineId || null, start: w.start, end: Date.now(), entries: kept };
  db.workouts.push(doneW);
  db.active = null; stopRest(); save(); render();
  showModal(`<h3>💪 ¡Entrenamiento guardado!</h3>
    <div class="tiles"><div class="tile"><div class="v">${fmtDur(doneW.end - doneW.start)}</div><div class="l">Duración</div></div>
    <div class="tile"><div class="v">${setCount(doneW)}</div><div class="l">Series</div></div>
    <div class="tile"><div class="v">${kept.length}</div><div class="l">Ejercicios</div></div>
    <div class="tile"><div class="v">${fmtKg(vol(doneW))}</div><div class="l">Kg movidos</div></div></div>
    ${prs.length ? `<h2>🏆 Récords</h2>${prs.map(p => `<div class="pr">${p}</div>`).join('')}` : ''}
    <button class="btn big primary" data-a="closeModal">Cerrar</button>`);
}

/* ============ Vista: Historial ============ */
function vHistorial() {
  const ws = finished();
  const week = ws.filter(w => w.start >= startOfWeek()).length;
  return `<h1>Historial</h1>
    <div class="tiles"><div class="tile"><div class="v">${week}</div><div class="l">Entrenos esta semana</div></div>
    <div class="tile"><div class="v">${ws.length}</div><div class="l">Entrenos en total</div></div></div>
    ${ws.length ? ws.map(w => `<div class="card tap" data-a="openWk" data-id="${w.id}">
      <div class="row"><b class="grow">${esc(w.name)}</b><span class="muted small">${fmtDate(w.start)}</span></div>
      <div class="muted small">${fmtDur(w.end - w.start)} · ${setCount(w)} series · ${fmtKg(vol(w))} kg</div>
      <div class="small">${w.entries.map(e => esc(exName(e.exId))).join(', ')}</div></div>`).join('')
      : '<p class="muted">Todavía no hay entrenamientos terminados.</p>'}`;
}

function vWorkoutDetail(id) {
  const w = db.workouts.find(x => x.id === id);
  if (!w) return null;
  return `${backBtn()}<h1>${esc(w.name)}</h1>
    <p class="muted">${fmtFull(w.start)}</p>
    <div class="tiles"><div class="tile"><div class="v">${fmtDur(w.end - w.start)}</div><div class="l">Duración</div></div>
    <div class="tile"><div class="v">${fmtKg(vol(w))}</div><div class="l">Kg movidos</div></div></div>
    ${w.entries.map(e => `<div class="card"><b class="ex-name" data-a="openEx" data-id="${e.exId}">${esc(exName(e.exId))}</b>
      ${e.sets.map((s, j) => `<div class="row small"><span class="muted" style="width:24px">${j + 1}</span>
        <span class="grow">${fmtKg(s.kg)} kg × ${s.reps}</span><span class="muted">1RM ≈ ${fmtKg(e1rm(s.kg, s.reps))}</span></div>`).join('')}
    </div>`).join('')}
    <button class="btn big ghost" data-a="wkToRoutine" data-id="${w.id}">Guardar como rutina</button>
    <button class="btn big ghost danger" data-a="delWk" data-id="${w.id}">Borrar este entrenamiento</button>`;
}

/* ============ Vista: Rutinas ============ */
function vRutinas() {
  return `<h1>Rutinas</h1>
    <button class="btn big primary" data-a="newRoutine">+ Nueva rutina</button>
    ${db.routines.length ? db.routines.map(r => `<div class="card tap" data-a="openRoutine" data-id="${r.id}">
      <b>${esc(r.name)}</b>
      <div class="muted small">${r.items.length ? r.items.map(it => `${esc(exName(it.exId))} ${it.sets}×${esc(it.reps)}`).join(' · ') : 'Sin ejercicios'}</div>
    </div>`).join('') : '<p class="muted">Crea tus rutinas (por ejemplo «Empuje», «Tirón», «Pierna») para empezar a entrenar con un toque.</p>'}`;
}
const curRoutine = () => db.routines.find(r => r.id === ui.sub.id);

function vRoutineEdit(id) {
  const r = db.routines.find(x => x.id === id);
  if (!r) return null;
  return `${backBtn()}
    <label>Nombre de la rutina</label><input data-f="rname" value="${esc(r.name)}">
    <h2>Ejercicios</h2>
    ${r.items.length ? `<div class="rhead"><span></span><span style="text-align:center">Series</span><span style="text-align:center">Reps</span><span></span></div>` : ''}
    ${r.items.map((it, i) => `<div class="card ritem">
      <b class="small">${esc(exName(it.exId))}</b>
      <input inputmode="numeric" data-f="rsets" data-i="${i}" value="${it.sets}">
      <input data-f="rreps" data-i="${i}" value="${esc(it.reps)}" placeholder="8-12">
      <span>${i > 0 ? `<button class="icon" data-a="moveItem" data-i="${i}">↑</button>` : ''}<button class="icon" data-a="removeItem" data-i="${i}">✕</button></span>
    </div>`).join('')}
    <button class="btn big" data-a="addItem">+ Añadir ejercicio</button>
    <button class="btn big primary" data-a="startRoutine" data-id="${r.id}">Empezar esta rutina</button>
    <button class="btn big ghost danger" data-a="delRoutine">Borrar rutina</button>`;
}

/* ============ Vista: Ejercicios ============ */
function vEjercicios() {
  return `<h1>Ejercicios</h1>
    <div class="row"><input data-f="exq" placeholder="Buscar ejercicio…" value="${esc(ui.search)}">
    <button class="btn primary" data-a="newEx">+ Nuevo</button></div>
    <div id="exlist">${exListHtml()}</div>`;
}
function exListHtml() {
  const q = ui.search.trim().toLowerCase();
  const counts = {};
  for (const w of db.workouts) for (const e of w.entries) counts[e.exId] = (counts[e.exId] || 0) + 1;
  let out = '';
  for (const m of MUSCLES) {
    const list = db.exercises.filter(e => e.muscle === m && (!q || e.name.toLowerCase().includes(q)))
      .sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0) || a.name.localeCompare(b.name, 'es'));
    if (!list.length) continue;
    out += `<h2>${m}</h2><div class="card" style="padding:0 10px">${list.map(e => `<div class="exrow" data-a="openEx" data-id="${e.id}">
      <span class="grow">${esc(e.name)}</span><span class="muted small">${counts[e.id] ? counts[e.id] + ' ses.' : ''}</span><span class="muted">›</span></div>`).join('')}</div>`;
  }
  return out || '<p class="muted">No hay ningún ejercicio con ese nombre.</p>';
}

function vExerciseDetail(id) {
  const ex = exById(id);
  if (!ex) return null;
  const st = exStats(id);
  const used = st.sessions.length || db.routines.some(r => r.items.some(it => it.exId === id))
    || (db.active && db.active.entries.some(e => e.exId === id));
  const M = { e1rm: '1RM estimado', maxKg: 'Peso máximo', volume: 'Volumen' };
  return `${backBtn()}<h1>${esc(ex.name)}</h1>
    <p class="muted">${esc(ex.muscle)}</p>
    <div class="tiles">
      <div class="tile"><div class="v">${st.sessions.length ? fmtKg(st.maxKg) + ' kg' : '—'}</div><div class="l">Peso máximo</div></div>
      <div class="tile"><div class="v">${st.sessions.length ? fmtKg(st.e1rm) + ' kg' : '—'}</div><div class="l">1RM estimado</div></div>
      <div class="tile"><div class="v">${st.sessions.length ? fmtKg(st.volume) + ' kg' : '—'}</div><div class="l">Mejor volumen (sesión)</div></div>
      <div class="tile"><div class="v">${st.sessions.length}</div><div class="l">Sesiones</div></div>
    </div>
    <h2>Progreso</h2>
    <div class="seg">${Object.entries(M).map(([k, l]) => `<button class="${ui.chartMetric === k ? 'on' : ''}" data-a="metric" data-k="${k}">${l}</button>`).join('')}</div>
    <div id="chart"></div>
    <h2>Sesiones</h2>
    ${st.sessions.length ? st.sessions.slice().reverse().map(s => `<div class="card tap" data-a="openWk" data-id="${s.wid}">
      <div class="row"><b class="grow">${fmtDate(s.date)}</b><span class="muted small">1RM ≈ ${fmtKg(s.e1rm)} kg</span></div>
      <div class="small">${setsTxt(s.sets)}</div></div>`).join('') : '<p class="muted">Aún no has hecho este ejercicio.</p>'}
    <h2>Opciones</h2>
    <button class="btn big ghost" data-a="renameEx">Cambiar nombre o grupo muscular</button>
    ${used ? '' : '<button class="btn big ghost danger" data-a="delEx">Borrar ejercicio</button>'}`;
}

function niceStep(r) {
  const p = Math.pow(10, Math.floor(Math.log10(r)));
  const f = r / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}

function drawChart() {
  const el = $('#chart');
  if (!el) return;
  const ss = exStats(ui.sub.id).sessions, k = ui.chartMetric;
  if (ss.length < 2) { el.innerHTML = '<p class="muted small">Cuando tengas 2 sesiones o más verás aquí tu progreso.</p>'; return; }
  const W = Math.max(280, el.clientWidth), H = 210, L = 46, R = 14, T = 14, B = 26;
  const vals = ss.map(s => s[k]);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const step = niceStep(((hi - lo) || Math.max(1, hi * 0.1)) / 4);
  lo = Math.max(0, Math.floor(lo / step) * step); hi = Math.ceil(hi / step) * step;
  if (hi === lo) hi = lo + step;
  const t0 = ss[0].date, t1 = ss[ss.length - 1].date;
  const X = t => L + (t1 === t0 ? 0.5 : (t - t0) / (t1 - t0)) * (W - L - R);
  const Y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  let grid = '';
  for (let v = lo; v <= hi + 1e-9; v += step) {
    grid += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/>
      <text x="${L - 6}" y="${Y(v) + 4}" class="ax" text-anchor="end">${fmtKg(v)}</text>`;
  }
  const pts = ss.map(s => [X(s.date), Y(s[k])]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Gráfica de progreso">
    ${grid}
    <text x="${L}" y="${H - 6}" class="ax">${fmtShort(t0)}</text>
    <text x="${W - R}" y="${H - 6}" class="ax" text-anchor="end">${fmtShort(t1)}</text>
    <path d="${d}" class="ln"/>
    ${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4" class="pt"/>`).join('')}
    <line id="cx" class="cross" y1="${T}" y2="${H - B}" visibility="hidden"/>
    <circle id="cdot" r="6" class="hot" visibility="hidden"/>
    <rect x="0" y="0" width="${W}" height="${H}" fill="transparent"/>
  </svg><div class="tip hidden" id="tip"></div>`;
  const svg = el.querySelector('svg'), tip = el.querySelector('#tip');
  const cx = el.querySelector('#cx'), cd = el.querySelector('#cdot');
  const show = ev => {
    const r = svg.getBoundingClientRect();
    const px = (ev.clientX - r.left) * (W / r.width);
    let bi = 0;
    pts.forEach((p, i) => { if (Math.abs(p[0] - px) < Math.abs(pts[bi][0] - px)) bi = i; });
    const [x, y] = pts[bi], s = ss[bi];
    cx.setAttribute('x1', x); cx.setAttribute('x2', x); cx.setAttribute('visibility', 'visible');
    cd.setAttribute('cx', x); cd.setAttribute('cy', y); cd.setAttribute('visibility', 'visible');
    tip.innerHTML = `<b>${fmtKg(s[k])} kg</b><span>${fmtDate(s.date)}</span><span class="muted">${setsTxt(s.sets)}</span>`;
    tip.classList.remove('hidden');
    tip.style.left = Math.min(Math.max(x * (r.width / W), 90), r.width - 90) + 'px';
  };
  const hide = () => { tip.classList.add('hidden'); cx.setAttribute('visibility', 'hidden'); cd.setAttribute('visibility', 'hidden'); };
  svg.addEventListener('pointermove', show);
  svg.addEventListener('pointerdown', show);
  svg.addEventListener('pointerleave', hide);
}

/* ============ Vista: Ajustes ============ */
function vAjustes() {
  const n = db.workouts.length;
  return `<h1>Ajustes</h1>
    <div class="card">
      <label style="margin-top:0">Descanso entre series (segundos)</label>
      <input inputmode="numeric" data-f="rest" value="${db.settings.rest}">
      <p class="muted small">Al marcar una serie con ✓ empieza la cuenta atrás. Al terminar, el móvil vibra y suena un aviso.</p>
    </div>
    <h2>Copia de seguridad</h2>
    <div class="card">
      <p class="small">Tus datos se guardan solo en este móvil (${n} entrenamientos, ${db.routines.length} rutinas).
      Descarga una copia de vez en cuando y guárdala en Drive por si cambias de móvil o se borran los datos del navegador.</p>
      <button class="btn big primary" data-a="export">Descargar copia</button>
      <button class="btn big" data-a="import">Restaurar una copia</button>
      <input type="file" id="importFile" accept="application/json,.json" class="hidden">
    </div>
    <h2>Zona peligrosa</h2>
    <button class="btn big ghost danger" data-a="wipe">Borrar todos los datos</button>
    <p class="muted small" style="text-align:center">GYM Go · v2</p>`;
}

const VIEWS = { entrenar: vEntrenar, historial: vHistorial, rutinas: vRutinas, ejercicios: vEjercicios, ajustes: vAjustes };

/* ============ Modales ============ */
function showModal(html) { $('#sheet').innerHTML = html; $('#modal').classList.remove('hidden'); }
function closeModal() { $('#modal').classList.add('hidden'); ui.pick = null; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

function picker(cb) {
  ui.pick = cb; ui.pickQ = '';
  showModal(`<h3>Elegir ejercicio</h3>
    <input data-f="pickq" placeholder="Buscar o escribir uno nuevo…" autocomplete="off">
    <div id="picklist">${pickListHtml()}</div>`);
}
function pickListHtml() {
  const q = ui.pickQ.trim().toLowerCase();
  const list = db.exercises.filter(e => !q || e.name.toLowerCase().includes(q))
    .sort((a, b) => MUSCLES.indexOf(a.muscle) - MUSCLES.indexOf(b.muscle) || a.name.localeCompare(b.name, 'es'));
  const exact = db.exercises.some(e => e.name.toLowerCase() === q);
  let out = '';
  if (q && !exact) {
    out += `<div class="card"><div class="small muted">Crear ejercicio nuevo «${esc(ui.pickQ.trim())}»</div>
      <div class="row" style="margin-top:6px"><select id="pkMuscle">${MUSCLES.map(m => `<option>${m}</option>`).join('')}</select>
      <button class="btn primary" data-a="pickCreate">Crear</button></div></div>`;
  }
  let lastM = '';
  for (const e of list) {
    if (e.muscle !== lastM) { out += `<h2>${esc(e.muscle)}</h2>`; lastM = e.muscle; }
    out += `<div class="exrow" data-a="pickEx" data-id="${e.id}"><span class="grow">${esc(e.name)}</span><span class="muted">+</span></div>`;
  }
  return out;
}

function exerciseForm(ex) {
  showModal(`<h3>${ex ? 'Editar ejercicio' : 'Nuevo ejercicio'}</h3>
    <label>Nombre</label><input id="nxName" value="${ex ? esc(ex.name) : ''}" autocomplete="off">
    <label>Grupo muscular</label><select id="nxMuscle">${MUSCLES.map(m => `<option ${ex && ex.muscle === m ? 'selected' : ''}>${m}</option>`).join('')}</select>
    <button class="btn big primary" data-a="saveEx" data-id="${ex ? ex.id : ''}">Guardar</button>
    <button class="btn big ghost" data-a="closeModal">Cancelar</button>`);
  setTimeout(() => { const i = $('#nxName'); if (i && !ex) i.focus(); }, 50);
}

/* ============ Temporizador de descanso ============ */
function startRest() {
  ui.restTotal = db.settings.rest; ui.restEnd = Date.now() + db.settings.rest * 1000; ui.restMode = 'off';
  renderRest();
}
function stopRest() { ui.restEnd = 0; renderRest(); }
function renderRest() {
  const el = $('#rest');
  if (!ui.restEnd) { el.className = 'hidden'; ui.restMode = 'off'; return; }
  const left = Math.ceil((ui.restEnd - Date.now()) / 1000);
  if (left <= 0) {
    if (ui.restMode !== 'over') {
      ui.restMode = 'over'; ui.restDoneAt = Date.now(); alarm();
      el.className = 'over';
      el.innerHTML = `<b class="grow">🔥 ¡Descanso terminado! A por la siguiente serie</b><button class="btn small" data-a="restSkip">OK</button>`;
    } else if (Date.now() - ui.restDoneAt > 5000) stopRest();
    return;
  }
  if (ui.restMode !== 'run') {
    ui.restMode = 'run'; el.className = '';
    el.innerHTML = `<div class="bar"></div><div class="grow"><div class="small muted">Descanso</div><div class="clock"></div></div>
      <button class="btn small" data-a="restAdd" data-s="-15">−15</button>
      <button class="btn small" data-a="restAdd" data-s="15">+15</button>
      <button class="btn small primary" data-a="restSkip">Saltar</button>`;
  }
  el.querySelector('.clock').textContent = fmtClock(left * 1000);
  el.querySelector('.bar').style.width = Math.max(0, Math.min(100, (left / ui.restTotal) * 100)) + '%';
}
function alarm() {
  if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]);
  const ac = ui.ac;
  if (!ac) return;
  try {
    [0, 0.35, 0.7].forEach(t => {
      const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + t;
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.5, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
      o.connect(g).connect(ac.destination);
      o.start(at); o.stop(at + 0.3);
    });
  } catch (e) { /* sin sonido */ }
}
function tick() {
  const el = $('#elapsed');
  if (el && db.active) el.textContent = fmtClock(Date.now() - db.active.start);
  renderRest();
}
setInterval(tick, 500);

/* Mantener la pantalla encendida durante el entrenamiento */
let wakeLock = null;
async function keepAwake() {
  if (wakeLock || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
  catch (e) { /* no disponible */ }
}
function releaseAwake() { if (wakeLock) { wakeLock.release(); wakeLock = null; } }
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { if (db.active) keepAwake(); tick(); }
});

/* ============ Acciones (clics) ============ */
const A = {
  tab(t) { ui.tab = t.dataset.tab; if (ui.sub && history.state && history.state.s) { ui.sub = null; history.back(); } else { ui.sub = null; render(); } window.scrollTo(0, 0); },
  back: goBack,
  closeModal,

  startFree() {
    db.active = { id: uid(), name: 'Entrenamiento ' + fmtShort(Date.now()), routineId: null, start: Date.now(), entries: [] };
    save(); ui.tab = 'entrenar'; render(); picker(addEntryCb);
  },
  startRoutine(t) {
    if (db.active) { toast('Ya tienes un entrenamiento en marcha'); ui.sub = null; ui.tab = 'entrenar'; render(); return; }
    const r = db.routines.find(x => x.id === t.dataset.id);
    db.active = { id: uid(), name: r.name, routineId: r.id, start: Date.now(), entries: r.items.map(it => newEntry(it.exId, it.sets, it.reps)) };
    save(); ui.tab = 'entrenar';
    if (ui.sub) goBack(); else render();
    window.scrollTo(0, 0);
  },
  addEntry() { picker(addEntryCb); },
  removeEntry(t) {
    const en = db.active.entries[t.dataset.i];
    if (en.sets.some(s => s.done) && !confirm(`¿Quitar ${exName(en.exId)} con sus series?`)) return;
    db.active.entries.splice(t.dataset.i, 1); save(); render();
  },
  moveEntry(t) { const i = +t.dataset.i, a = db.active.entries; [a[i - 1], a[i]] = [a[i], a[i - 1]]; save(); render(); },
  addSet(t) {
    const en = db.active.entries[t.dataset.i], last = en.sets[en.sets.length - 1];
    en.sets.push({ kg: last ? last.kg : '', reps: '', done: false }); save(); render();
  },
  delSet(t) {
    const en = db.active.entries[t.dataset.i];
    if (en.sets.length > 1) en.sets.pop(); save(); render();
  },
  toggleSet(t) {
    if (!ui.ac && window.AudioContext) { try { ui.ac = new AudioContext(); } catch (e) { /* */ } }
    if (ui.ac && ui.ac.state === 'suspended') ui.ac.resume();
    const i = +t.dataset.i, j = +t.dataset.j, en = db.active.entries[i], s = en.sets[j];
    if (s.done) { s.done = false; save(); render(); return; }
    const prev = lastSetsFor(en.exId), p = prev ? (prev[j] || prev[prev.length - 1]) : null;
    if (s.kg === '') s.kg = p ? String(p.kg) : '';
    if (s.reps === '') { const r = p ? p.reps : firstNum(en.target); s.reps = r ? String(r) : ''; }
    if (s.kg === '' || num(s.kg) == null) { toast('Escribe los kg (0 si es con tu peso)'); focusSet(i, j, 'kg'); return; }
    if (!(num(s.reps) > 0)) { toast('Escribe las repeticiones'); focusSet(i, j, 'reps'); return; }
    s.done = true;
    // Si la siguiente serie está vacía, le copiamos el peso para ir más rápido
    const nx = en.sets[j + 1];
    if (nx && nx.kg === '' && !(prev && prev[j + 1])) nx.kg = s.kg;
    save(); startRest(); render();
  },
  finish: finishWorkout,
  cancelWk() {
    if (!confirm('¿Cancelar el entrenamiento? Se perderá lo que has apuntado hoy.')) return;
    db.active = null; stopRest(); save(); render();
  },

  openWk(t) { openSub({ type: 'workout', id: t.dataset.id }); },
  delWk(t) {
    if (!confirm('¿Borrar este entrenamiento del historial?')) return;
    db.workouts = db.workouts.filter(w => w.id !== t.dataset.id); save(); goBack();
  },
  wkToRoutine(t) {
    const w = db.workouts.find(x => x.id === t.dataset.id);
    const r = { id: uid(), name: w.name, items: w.entries.map(e => ({ exId: e.exId, sets: e.sets.length, reps: String(e.sets[0].reps) })) };
    db.routines.push(r); save(); toast('Rutina creada'); ui.tab = 'rutinas'; ui.sub = { type: 'routine', id: r.id }; render();
  },

  newRoutine() {
    const r = { id: uid(), name: 'Nueva rutina', items: [] };
    db.routines.push(r); save(); openSub({ type: 'routine', id: r.id });
    setTimeout(() => { const i = document.querySelector('[data-f="rname"]'); if (i) { i.focus(); i.select(); } }, 50);
  },
  openRoutine(t) { openSub({ type: 'routine', id: t.dataset.id }); },
  addItem() { picker(exId => { curRoutine().items.push({ exId, sets: 3, reps: '10' }); save(); render(); }); },
  removeItem(t) { curRoutine().items.splice(t.dataset.i, 1); save(); render(); },
  moveItem(t) { const i = +t.dataset.i, a = curRoutine().items; [a[i - 1], a[i]] = [a[i], a[i - 1]]; save(); render(); },
  delRoutine() {
    const r = curRoutine();
    if (!confirm(`¿Borrar la rutina «${r.name}»? Tu historial no se borra.`)) return;
    db.routines = db.routines.filter(x => x.id !== r.id); save(); goBack();
  },

  openEx(t) { openSub({ type: 'exercise', id: t.dataset.id }); },
  newEx() { exerciseForm(null); },
  renameEx() { exerciseForm(exById(ui.sub.id)); },
  saveEx(t) {
    const name = $('#nxName').value.trim(), muscle = $('#nxMuscle').value;
    if (!name) { toast('Escribe un nombre'); return; }
    if (db.exercises.some(e => e.name.toLowerCase() === name.toLowerCase() && e.id !== t.dataset.id)) { toast('Ya existe un ejercicio con ese nombre'); return; }
    if (t.dataset.id) Object.assign(exById(t.dataset.id), { name, muscle });
    else db.exercises.push({ id: uid(), name, muscle });
    save(); closeModal(); render(); toast('Guardado');
  },
  delEx() {
    const ex = exById(ui.sub.id);
    if (!confirm(`¿Borrar el ejercicio «${ex.name}»?`)) return;
    db.exercises = db.exercises.filter(e => e.id !== ex.id); save(); goBack();
  },
  metric(t) { ui.chartMetric = t.dataset.k; render(); },

  pickEx(t) { const cb = ui.pick; closeModal(); if (cb) cb(t.dataset.id); },
  pickCreate() {
    const name = ui.pickQ.trim(); if (!name) return;
    const ex = { id: uid(), name, muscle: $('#pkMuscle').value };
    db.exercises.push(ex); save();
    const cb = ui.pick; closeModal(); if (cb) cb(ex.id);
  },

  restSkip: stopRest,
  restAdd(t) { ui.restEnd += (+t.dataset.s) * 1000; ui.restTotal = Math.max(ui.restTotal, Math.ceil((ui.restEnd - Date.now()) / 1000)); renderRest(); },

  export() {
    const blob = new Blob([JSON.stringify(db, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `gymgo-copia-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  import() { $('#importFile').click(); },
  wipe() {
    if (!confirm('¿Borrar TODOS los datos (historial, rutinas y ejercicios)?')) return;
    if (!confirm('¿Seguro? Esto no se puede deshacer. Descarga antes una copia si la quieres.')) return;
    db = seed(); stopRest(); save(); render(); toast('Datos borrados');
  },
};

function addEntryCb(exId) {
  const prev = lastSetsFor(exId);
  db.active.entries.push(newEntry(exId, prev ? prev.length : 3));
  save(); render();
  setTimeout(() => { const cards = document.querySelectorAll('.card'); const c = cards[cards.length - 1]; if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 30);
}
function focusSet(i, j, f) {
  render();
  const el = document.querySelector(`[data-f="${f}"][data-i="${i}"][data-j="${j}"]`);
  if (el) el.focus();
}

document.addEventListener('click', e => {
  const t = e.target.closest('[data-a]');
  if (!t || !A[t.dataset.a]) return;
  A[t.dataset.a](t, e);
});

document.addEventListener('input', e => {
  const t = e.target, f = t.dataset.f;
  if (!f) return;
  const v = t.value;
  switch (f) {
    case 'kg': case 'reps': db.active.entries[t.dataset.i].sets[t.dataset.j][f] = v.replace(',', '.'); break;
    case 'wname': db.active.name = v; break;
    case 'rname': curRoutine().name = v; break;
    case 'rsets': curRoutine().items[t.dataset.i].sets = Math.min(20, Math.max(1, parseInt(v, 10) || 1)); break;
    case 'rreps': curRoutine().items[t.dataset.i].reps = v; break;
    case 'rest': db.settings.rest = Math.max(5, parseInt(v, 10) || 90); break;
    case 'exq': ui.search = v; $('#exlist').innerHTML = exListHtml(); return;
    case 'pickq': ui.pickQ = v; $('#picklist').innerHTML = pickListHtml(); return;
    default: return;
  }
  save();
});

document.addEventListener('change', e => {
  if (e.target.id !== 'importFile') return;
  const file = e.target.files[0];
  if (!file) return;
  file.text().then(txt => {
    const d = JSON.parse(txt);
    if (!d || !Array.isArray(d.exercises) || !Array.isArray(d.workouts)) throw new Error('formato');
    if (!confirm(`La copia tiene ${d.workouts.length} entrenamientos y ${(d.routines || []).length} rutinas. ¿Sustituir los datos actuales por la copia?`)) return;
    db = normalize(d); save(); render(); toast('Copia restaurada');
  }).catch(() => toast('Ese archivo no es una copia válida'));
  e.target.value = '';
});

/* ============ Arranque ============ */
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
save();
render();
