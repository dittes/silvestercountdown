/* Werkzeuge der Unterseiten. Läuft nach app.js. */
(() => {
'use strict';
const { HOME, $, $$, now, state, phrase, daysToEve, copy, share, toast, store, GLYPH, layout, drawDigits, cvFont, pad, w } = window.SC;
const main = $('main');

/* Sprüche kopieren und teilen */
main.addEventListener('click', e => { const b = e.target.closest('[data-sp]'); if (!b) return; const t = b.closest('li').querySelector('p').textContent; b.dataset.sp === 'c' ? copy(t) : navigator.share ? navigator.share({ text: t }).catch(() => {}) : open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener'); });

/* Checklisten */
$$('.check').forEach((ul, i) => { const key = 'check' + location.pathname + i, on = new Set(JSON.parse(store.get(key) || '[]')); $$('input', ul).forEach((c, j) => { c.checked = on.has(j); c.onchange = () => { c.checked ? on.add(j) : on.delete(j); store.set(key, JSON.stringify([...on])); }; }); });

/* Sektrechner */
const sekt = $('#sekt');
if (sekt) { const f = () => { const g = Math.max(1, +$('#gaeste').value || 1), n = +$('#glaeser').value; const fl = Math.ceil(g * n / 7); $('#sekt-out').textContent = `${w(fl, 'Flasche', 'Flaschen')} Sekt`; }; sekt.oninput = f; f(); }

/* Vorsatz-Generator */
const vs = $('#vorsatz');
if (vs) { const L = $$('#vorsatz-liste li').map(l => l.textContent); let last; $('#vorsatz-neu').onclick = () => { let i; do i = Math.random() * L.length | 0; while (i === last); last = i; vs.textContent = L[i]; }; $('#vorsatz-share').onclick = () => share(`Mein Vorsatz für ${state().next}: ${vs.textContent}`); }

/* Tage-Rechner */
const dr = $('#datum');
if (dr) {
  const n = new Date(now()); dr.value = `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
  const f = () => { const [y, m, d] = dr.value.split('-').map(Number); if (!y) return; const k = Math.round((Date.UTC(y, 11, 31) - Date.UTC(y, m - 1, d)) / 864e5); $('#datum-out').textContent = k ? `${w(k, 'Tag', 'Tage')} bis Silvester ${y}` : 'Das ist Silvester!'; };
  dr.oninput = f; f();
  const upd = () => {
    const st = state(), t = new Date(now()), days = daysToEve(); let work = 0, we = 0;
    for (let i = 0; i < days; i++) { const k = new Date(t.getFullYear(), t.getMonth(), t.getDate() + i).getDay(); if (k === 6) we++; if (k > 0 && k < 6) work++; }
    const h = st.party ? 0 : Math.floor(st.ms / 36e5); $('#s-woche').textContent = (days / 7).toLocaleString('de-DE', { maximumFractionDigits: 1 }); $('#s-werk').textContent = work; $('#s-we').textContent = we; $('#s-std').textContent = h.toLocaleString('de-DE'); $('#s-min').textContent = Math.floor(st.ms / 6e4).toLocaleString('de-DE'); $('#s-sek').textContent = st.total.toLocaleString('de-DE');
  }; upd(); setInterval(upd, 1000);
}

/* 31-Tage-Kalender */
const cal = $('.cal');
if (cal) {
  const D = $$('#tuerchen li').map(l => l.innerHTML), open = new Set(JSON.parse(store.get('kalender' + new Date(now()).getFullYear()) || '[]')), dlg = $('#tuer');
  const draw = () => { const t = new Date(now()), dec = t.getMonth() === 11, day = t.getDate(); cal.innerHTML = D.map((_, i) => { const n = i + 1, ok = dec && n <= day; return `<button type="button" data-n="${n}" class="${!ok ? 'zu' : n === day ? 'heute' : open.has(n) ? 'auf' : ''}" aria-label="${n}. Dezember${ok ? '' : ', noch verschlossen'}"><svg viewBox="${n < 10 ? '-30 0 120 100' : '-4 0 128 100'}">${[...String(n)].map((c, j) => `<path transform="translate(${j * 64})" d="${GLYPH[c]}"/>`).join('')}</svg></button>`; }).join(''); };
  cal.onclick = e => { const b = e.target.closest('button'); if (!b) return; const n = +b.dataset.n; if (b.classList.contains('zu')) return toast(`Türchen ${n} öffnet am ${n}. Dezember.`); open.add(n); store.set('kalender' + new Date(now()).getFullYear(), JSON.stringify([...open])); $('h2', dlg).textContent = `${n}. Dezember`; const r = 31 - n; $('#tuer-t').innerHTML = D[n - 1]; $('#tuer-r').textContent = r ? `Noch ${w(r, 'Tag', 'Tage')} bis Silvester.` : 'Heute ist es so weit!'; dlg.showModal(); draw(); };
  draw();
}

/* Neujahr weltweit */
const wl = $('.world');
if (wl) {
  const rows = $$('li', wl), off = (tz, t) => { const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(t).forEach(x => { p[x.type] = +x.value; }); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000; };
  const u = new Date(now()), Y = u.getUTCMonth() === 0 && u.getUTCDate() === 1 ? u.getUTCFullYear() : u.getUTCFullYear() + 1, guess = Date.UTC(Y, 0, 1);
  const T = rows.map(r => guess - off(r.dataset.tz, guess));
  const upd = () => {
    const t = now(); let next = null, done = 0;
    rows.forEach((r, i) => { const ms = T[i] - t, c = $('.cnt', r), da = ms <= 0; r.classList.toggle('da', da); r.classList.remove('next'); if (da) { done++; c.textContent = `${Y}!`; } else { if (next === null || T[i] < T[next]) next = i; const s = Math.ceil(ms / 1000), d = Math.floor(s / 86400); c.textContent = (d ? d + ' T ' : '') + [Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].map(x => pad(x)).join(':'); } });
    if (next !== null) rows[next].classList.add('next');
    $('#welt').textContent = next === null ? `Überall auf der Welt ist ${Y}.` : done ? `${Y} hat schon begonnen in: ${$('b', rows[done - 1]).textContent}. Als Nächstes: ${$('b', rows[next]).textContent}.` : `Als Erstes feiert ${$('b', rows[0]).textContent}.`;
  }; upd(); setInterval(upd, 1000);
}

/* WhatsApp-Statusbild */
const cv = $('#karte');
if (cv) {
  const c = cv.getContext('2d'), txt = $('#gruss'), sel = $('#farbe'), TH = { nacht: ['#07131f', '#1a4766', '#ffbe3d', '#fff4da'], glut: ['#1a0508', '#8a1c1c', '#ff8a4d', '#fff0e6'], sekt: ['#f6cf6d', '#d58f22', '#5a2b04', '#2c1401'], poster: ['#ff6b4a', '#ff6b4a', '#17130a', '#17130a'] };
  const draw = () => {
    const W = 1080, H = 1920, st = state(), [a, b, acc, fg] = TH[sel.value], g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, W, H);
    let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647; c.lineCap = 'round';
    [[210, 260, 200], [880, 230, 175], [550, 380, 115], [900, 1720, 135], [180, 1720, 135]].forEach(([x, y, R]) => { for (let i = 0; i < 44; i++) { const t = i / 44 * 6.283, q = R * (.65 + rnd() * .4); c.strokeStyle = i % 3 ? acc : fg; c.globalAlpha = .6; c.lineWidth = 4; c.beginPath(); c.moveTo(x + Math.cos(t) * q * .35, y + Math.sin(t) * q * .35); c.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q); c.stroke(); } }); c.globalAlpha = 1;
    const h = st.party ? 0 : Math.floor(st.ms / 36e5), G = st.party ? [{ v: String(st.next), label: 'Frohes neues Jahr!' }] : st.d >= 1 ? [{ v: String(st.d), label: (st.d === 1 ? 'Tag bis ' : 'Tage bis ') + st.next }] : h >= 1 ? [{ v: String(h), label: (h === 1 ? 'Stunde bis ' : 'Stunden bis ') + st.next }] : [{ v: String(st.m), label: 'Minuten bis ' + st.next }];
    c.fillStyle = fg; c.textAlign = 'center'; c.font = cvFont(78); if (!st.party) c.fillText('Nur noch', W / 2, 590);
    c.save(); c.translate(90, 660); drawDigits(c, layout(G, 900, 730), G, fg, 16); c.restore();
    c.font = cvFont(66); c.fillStyle = acc; const words = txt.value.split(' '); let line = '', y = 1500; for (const x of words) { if (c.measureText(line + x).width > 900) { c.fillText(line, W / 2, y); line = ''; y += 78; } line += x + ' '; } c.fillText(line, W / 2, y);
    c.font = cvFont(44); c.fillStyle = fg; c.fillText(new URL(HOME).hostname.replace('www.', ''), W / 2, 1820);
  };
  txt.oninput = sel.onchange = draw; draw(); setInterval(draw, 60000);
  const blob = () => new Promise(r => cv.toBlob(r, 'image/png'));
  $('#karte-share').onclick = async () => { const f = new File([await blob()], 'silvester-countdown.png', { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f] }).catch(() => {}); else $('#karte-save').click(); };
  $('#karte-save').onclick = async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(await blob()); a.download = 'silvester-countdown.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  $('#wa-text').onclick = () => { const st = state(); open('https://wa.me/?text=' + encodeURIComponent((st.party ? `Frohes neues Jahr ${st.next}! 🎆 ` : `Noch ${phrase(st)} bis ${st.next}! 🎆 `) + new URL('/', HOME)), '_blank', 'noopener'); };
}
})();
