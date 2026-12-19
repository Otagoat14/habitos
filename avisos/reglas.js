// Reglas de cuándo y qué avisar. Separado de worker.js para poder probarlo.
export const KINDS = ['daily', 'streak', 'weekly'];
const WINDOW = 60; // minutos: si el servidor se atrasa más, ese aviso se salta

/* ---------- fechas en la hora del celular ---------- */
const WDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function localNow(tz, now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short',
  }).formatToParts(now).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute, dow: WDAYS.indexOf(p.weekday) };
}
const shift = (day, n) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const mins = hm => +hm.slice(0, 2) * 60 + +hm.slice(3);

/* ---------- qué aviso toca ---------- */
const s = (n, one, many) => n === 1 ? one : many;
export function due(u, sent, now) {
  const out = [];
  const st = u.st || {};
  let pending, total, streak;
  if (st.date === now.date) ({ pending, total, streak } = st);
  else {
    // la app no se ha abierto hoy: no ha marcado nada todavía
    total = (st.totals || [])[now.dow] || 0;
    pending = total;
    streak = st.date === shift(now.date, -1) && st.pending === 0 ? st.streak || 0 : 0;
  }
  for (const k of KINDS) {
    const p = u.prefs[k];
    if (!p.on || sent[k] === now.date) continue;
    const m = mins(p.at);
    if (now.min < m || now.min >= m + WINDOW) continue;
    let msg = null;
    if (k === 'daily' && total && pending) {
      msg = { title: 'Hábitos', body: pending === total
        ? s(total, 'Aún no marcas tu hábito de hoy', `Aún no marcas tus ${total} hábitos de hoy`)
        : `Te ${s(pending, 'falta', 'faltan')} ${pending} de ${total} hábitos hoy` };
    }
    if (k === 'streak' && total && pending && streak >= 3) {
      msg = { title: `Tu racha de ${streak} días está en peligro`,
        body: `Te ${s(pending, 'falta 1 hábito', `faltan ${pending} hábitos`)}. Se pierde a medianoche.` };
    }
    if (k === 'weekly' && now.dow === 0 && st.week != null && st.wk === shift(now.date, -6)) {
      msg = { title: 'Tu semana', body: `Esta semana cumpliste el ${st.week} %` + (st.week >= 80 ? '. ¡Muy bien!' : '') };
    }
    out.push({ kind: k, msg: msg && { ...msg, tag: k } });
  }
  return out;
}
