'use strict';
(() => {
const app = document.getElementById('app');
const $ = (s, r = document) => r.querySelector(s);
const params = new URLSearchParams(location.search);
const paper = PAPERS.find(p => p.id === params.get('p')) || PAPERS[0];
const partId = Object.hasOwn(PARTS, params.get('part')) ? params.get('part') : 'all';
const part = PARTS[partId];
const KEY = keyFor(paper.id, partId);
const LET = ['A', 'B', 'C', 'D', 'E'];
const TOPICS = {
  tamil: ['தமிழ்', 'Tamil'],
  science: ['பொது அறிவியல்', 'General Science'],
  geography: ['புவியியல்', 'Geography'],
  history: ['இந்திய வரலாறு, தேசிய இயக்கம்', 'Indian history and national movement'],
  polity: ['இந்திய ஆட்சியியல்', 'Indian Polity'],
  economy: ['பொருளாதாரம், வளர்ச்சி நிர்வாகம்', 'Economy and development'],
  tnculture: ['தமிழ்நாட்டு வரலாறு, பண்பாடு', 'Tamil Nadu history and culture'],
  aptitude: ['திறனறிவு', 'Aptitude'],
};
let qs = [], byN = new Map(), st = null, tick = 0, filter = 'wrong';
let qlang = store.get('qlang') || 'both';

/* ---------- text ---------- */
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
function inline(s) {
  let h = esc(s).replace(/&lt;(\/?)(u|b|sup|sub)&gt;/g, '<$1$2>'), before;
  do { // innermost first, so roots and fractions can be nested
    before = h;
    h = h.replace(/\\sqrt\{([^{}]*)\}/g, '√<span class="root">$1</span>')
      .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '<span class="frac"><span>$1</span><span>$2</span></span>');
  } while (h !== before);
  return h;
}
const cells = l => l.replace(/^\|/, '').split('|').map(c => inline(c.trim()));
function block(s) {
  const out = []; let rows = [];
  const flush = () => {
    if (rows.length) out.push(`<div class="tw"><table class="m">${rows.map(r => `<tr>${cells(r).map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`);
    rows = [];
  };
  for (const l of s.split('\n')) {
    if (l.startsWith('|')) { rows.push(l); continue; }
    flush();
    if (l.trim()) out.push(`<p>${inline(l)}</p>`);
  }
  flush();
  return out.join('');
}
const columns = (s, c) => `<span class="cols" style="--c:${c}">${s.split('|').map(x => `<span>${inline(x.trim())}</span>`).join('')}</span>`;
// Match tables: shrink the text a little when a long Tamil word would run past the card. Split words only as a last resort.
function fitTables() {
  document.querySelectorAll('.tw').forEach(w => {
    const m = w.firstElementChild, over = () => w.scrollWidth > w.clientWidth;
    m.style.fontSize = m.style.overflowWrap = '';
    if (!over()) return;
    let px = parseFloat(getComputedStyle(m).fontSize);
    while (over() && px > 13) m.style.fontSize = `${px = Math.max(13, px - .5)}px`;
    if (over()) m.style.overflowWrap = 'anywhere';
  });
}
addEventListener('resize', fitTables);
document.fonts?.addEventListener?.('loadingdone', fitTables);
const showEn = q => !q.qt || qlang !== 'ta';
const showTa = q => !!q.qt && qlang !== 'en';

function questionText(q) {
  return (showEn(q) ? `<div class="qtext" lang="${q.qt ? 'en' : 'ta'}">${block(q.q)}</div>` : '')
    + (showTa(q) ? `<div class="qtext" lang="ta">${block(q.qt)}</div>` : '')
    + (q.fig ? `<figure class="fig"><img src="assets/figs/${q.fig}" alt="${esc(q.figalt || '').replace(/"/g, '&quot;')}"></figure>` : '');
}
function optionText(q, i) {
  if (i === 4) return t('விடை தெரியவில்லை', 'Answer not known');
  if (q.h) return columns(q.o[i], q.h.split('|').length);
  if (!q.ot || q.ot[i] === q.o[i]) return `<span>${inline(q.o[i])}</span>`;
  return (showEn(q) ? `<span lang="en">${inline(q.o[i])}</span>` : '') + (showTa(q) ? `<span lang="ta">${inline(q.ot[i])}</span>` : '');
}
const optionHead = q => q.h ? `<div class="ohead">${columns(q.h, q.h.split('|').length)}</div>` : '';
const langSwitch = () => `<div class="seg" role="group" aria-label="வினா மொழி / Question language">
  ${[['both', 'இரண்டும்', 'Both'], ['ta', 'தமிழ்', 'தமிழ்'], ['en', 'English', 'English']].map(([v, a, b]) =>
    `<button type="button" data-ql="${v}" aria-pressed="${qlang === v}">${t(a, b)}</button>`).join('')}</div>`;

/* ---------- scoring ---------- */
const isRight = (q, a) => q.a === 'ALL' || (!!a && q.a.split('/').includes(a));
function outcome(q) {
  const a = st.a[q.n];
  if (isRight(q, a)) return 'right';
  return !a || a === 'E' ? 'skipped' : 'wrong';
}
const marksIn = list => list.filter(q => isRight(q, st.a[q.n])).length * MARK;

/* ---------- dialog ---------- */
function ask({ h, p, yes, no }) {
  const d = $('#ask');
  $('#ask-h').innerHTML = h; $('#ask-p').innerHTML = p; $('#ask-yes').innerHTML = yes; $('#ask-no').innerHTML = no;
  return new Promise(res => {
    const done = v => { d.close(); res(v); };
    $('#ask-yes').onclick = () => done(true);
    $('#ask-no').onclick = () => done(false);
    d.oncancel = () => res(false);
    d.showModal();
  });
}

/* ---------- start ---------- */
const total = () => qs.length * SECONDS_PER_QUESTION;
const save = () => store.set(KEY, st);
const mins = s => Math.round(s / 60);
const cleanName = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 40);
const title = () => t(`குரூப் 4, ${paper.id}: ${part.name[0]}`, `Group 4, ${paper.id}: ${part.name[1]}`);

function start() {
  $('#top').hidden = false;
  const old = store.get(KEY), open = old && !old.done;
  app.innerHTML = `<div class="wrap"><div class="panel">
    <h1>${title()}</h1>
    <p>${t(`தேர்வு நடந்த நாள்: ${paper.date[0]}`, `Exam held on ${paper.date[1]}`)}</p>
    ${open ? `<p class="resume">${t(`நீங்கள் பாதியில் நிறுத்திய தேர்வு உள்ளது: ${Object.keys(old.a).length} விடைகள், ${mins(old.left)} நிமிடங்கள் மீதம்.`, `You have an unfinished test: ${Object.keys(old.a).length} answered, ${mins(old.left)} minutes left.`)}</p>` : ''}
    <form class="who" id="who" novalidate>
      <label for="name">${t('உங்கள் பெயர்', 'Your name')}</label>
      <div class="go">
        <div class="field">
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="8" r="4.2"/><path d="M4 20.5c.6-4.2 3.8-6.3 8-6.3s7.4 2.1 8 6.3"/></svg>
          <input id="name" type="text" maxlength="40" autocomplete="name" autocapitalize="words" spellcheck="false" enterkeyhint="go" aria-describedby="name-err name-hint">
        </div>
        <button type="button" class="btn main" id="${open ? 'resume' : 'fresh'}">${open ? t('தொடர்க', 'Continue') : t('தேர்வைத் தொடங்கு', 'Start test')}</button>
      </div>
      <p class="err" id="name-err" role="alert"></p>
      <p class="hint" id="name-hint">${t('முடிவில் உங்கள் பெயரைக் காட்ட மட்டுமே. இந்தச் சாதனத்திலேயே இருக்கும், எங்களுக்கு அனுப்பப்படாது.', 'Only to show your name on the result. It stays on this device and is not sent to us.')}</p>
    </form>
    ${open ? `<button type="button" class="btn" id="fresh">${t('புதிதாகத் தொடங்கு', 'Start again')}</button>` : ''}
    ${old && old.done ? `<button type="button" class="btn" id="last">${t('கடைசி முடிவைப் பார்', 'See last result')}</button>` : ''}
    <h2>${t('தொடங்கும் முன்', 'Before you start')}</h2>
    <ul>
      <li>${t(`${qs.length} வினாக்கள், ${fmt(qs.length * MARK)} மதிப்பெண், ${mins(total())} நிமிடங்கள்.`, `${qs.length} questions, ${fmt(qs.length * MARK)} marks, ${mins(total())} minutes.`)}</li>
      <li>${t('சரியான விடைக்கு 1.5 மதிப்பெண். தவறான விடைக்கு மதிப்பெண் குறைக்கப்படாது.', '1.5 marks for a correct answer. Nothing is taken off for a wrong one.')}</li>
      <li>${t('விடை தெரியாவிட்டால் (E) தேர்வு செய்யுங்கள். உண்மையான தேர்வில் எந்த வினாவையும் காலியாக விடக்கூடாது.', 'If you do not know the answer, choose (E). In the real exam no question may be left blank.')}</li>
      <li>${t('நேரம் முடிந்ததும் தேர்வு தானாகவே முடிவடையும். பக்கத்தை மூடினால் நேரம் நிற்கும்; பிறகு தொடரலாம்.', 'The test ends by itself when time runs out. Closing the page pauses the clock, and you can continue later.')}</li>
    </ul></div></div>`;
  const box = $('#name');
  box.value = cleanName((open && old.name) || store.get('name'));
  box.oninput = () => { $('#name-err').innerHTML = ''; box.removeAttribute('aria-invalid'); };
  const takeName = () => {
    const name = cleanName(box.value);
    if (/\p{L}/u.test(name)) { store.set('name', name); return name; }
    $('#name-err').innerHTML = t('தொடங்க உங்கள் பெயரை எழுதுங்கள்.', 'Type your name to start.');
    box.setAttribute('aria-invalid', 'true'); box.focus(); return '';
  };
  $('#who').onsubmit = e => { e.preventDefault(); $(open ? '#resume' : '#fresh').click(); };
  if (open) $('#resume').onclick = () => { const name = takeName(); if (name) { st = old; st.name = name; save(); run(); } };
  if (old && old.done) $('#last').onclick = () => { st = old; result(); };
  $('#fresh').onclick = async () => {
    const name = takeName();
    if (!name) return;
    if (open && !await ask({
      h: t('புதிதாகத் தொடங்கவா?', 'Start again?'), p: t('முந்தைய விடைகள் அழிக்கப்படும்.', 'Your earlier answers will be erased.'),
      yes: t('புதிதாகத் தொடங்கு', 'Start again'), no: t('வேண்டாம்', 'Cancel') })) return;
    st = { name, a: {}, m: [], cur: qs[0].n, left: total(), done: false };
    save(); run();
  };
}

/* ---------- exam ---------- */
function run() {
  $('#top').hidden = true;
  if (!byN.has(st.cur)) st.cur = qs[0].n;
  app.innerHTML = `
    <div class="bar"><div class="in">
      <div class="name"><span class="ttl">${title()}</span><small class="num" id="done"></small></div>
      <div class="clock" id="clock" role="timer"></div>
      <button type="button" class="btn" id="open-sheet" aria-label="OMR விடைத்தாள் / answer sheet">OMR</button>
      <button type="button" class="btn" id="finish-top">${t('முடிக்க', 'Finish')}</button>
    </div></div>
    <div class="exam">
      <div class="qcard" id="q"></div>
      <aside class="omr" id="omr" aria-label="OMR விடைத்தாள் / answer sheet">
        <header><b>${t('OMR விடைத்தாள்', 'OMR answer sheet')}</b><button type="button" class="btn" id="close-sheet">${t('மூடு', 'Close')}</button></header>
        <div class="count num" id="count"></div>
        <div class="rows" id="rows"></div>
        <div class="end"><button type="button" class="btn main" id="finish">${t('தேர்வை முடி', 'Finish test')}</button></div>
      </aside>
    </div>`;
  const heads = { tamil: t('பகுதி அ: தமிழ்', 'Part A: Tamil'), rest: t('பொது அறிவு, திறனறிவு', 'General Studies and Aptitude') };
  let last = '';
  $('#rows').innerHTML = qs.map(q => {
    const g = q.t === 'tamil' ? 'tamil' : 'rest';
    const h = g !== last ? `<h3>${heads[g]}</h3>` : ''; last = g;
    return `${h}<button type="button" class="row" data-go="${q.n}"><span>${q.n}</span>${'<i></i>'.repeat(5)}</button>`;
  }).join('');
  qs.forEach(q => drawRow(q.n));
  $('#open-sheet').onclick = () => sheet(true);
  $('#close-sheet').onclick = () => sheet(false);
  $('#finish').onclick = $('#finish-top').onclick = finish;
  $('#rows').onclick = e => { const b = e.target.closest('[data-go]'); if (b) { sheet(false); go(+b.dataset.go); } };
  $('#q').onclick = onQuestionClick;
  draw(); startClock();
}
function sheet(open) {
  $('#omr').classList.toggle('open', open);
  if (open) { $('.row.now')?.scrollIntoView({ block: 'center' }); $('#close-sheet').focus(); }
}
function drawRow(n) {
  const r = $(`.row[data-go="${n}"]`), a = st.a[n], f = st.m.includes(n);
  r.classList.toggle('flag', f);
  r.querySelectorAll('i').forEach((x, i) => x.classList.toggle('x', LET[i] === a));
  r.setAttribute('aria-label', `${n}: ${a || '–'}${f ? ' ★' : ''}`);
}
function drawCount() {
  const n = Object.keys(st.a).length;
  $('#done').innerHTML = t(`<b>${n}/${qs.length}</b> விடைகள்`, `<b>${n}/${qs.length}</b> answered`);
  $('#count').innerHTML = t(`விடையளித்தவை ${n} · காலி ${qs.length - n} · குறித்தவை ${st.m.length}`, `Answered ${n} · Blank ${qs.length - n} · Marked ${st.m.length}`);
}
function draw() {
  const q = byN.get(st.cur), i = qs.indexOf(q), a = st.a[q.n], f = st.m.includes(q.n);
  $('#q').innerHTML = `
    <div class="qhead"><b class="num">${q.n}</b>${q.qt ? langSwitch() : ''}</div>
    ${questionText(q)}
    <div class="opts" role="radiogroup" aria-label="${q.n}">${optionHead(q)}
      ${LET.map((l, k) => `<button type="button" role="radio" aria-checked="${a === l}" class="opt${a === l ? ' fill' : ''}${k === 4 ? ' e' : ''}" data-a="${l}"><span class="bub">${l}</span><span class="t">${optionText(q, k)}</span></button>`).join('')}
    </div>
    <div class="nav">
      <button type="button" class="btn" data-act="prev" ${i === 0 ? 'disabled' : ''}>${t('முந்தைய', 'Previous')}</button>
      <button type="button" class="btn${f ? ' on' : ''}" data-act="mark" aria-pressed="${f}">${f ? t('குறித்தது', 'Marked') : t('பிறகு பார்க்க', 'Mark')}</button>
      <button type="button" class="btn" data-act="clear" ${a ? '' : 'disabled'}>${t('அழி', 'Clear')}</button>
      ${i === qs.length - 1
        ? `<button type="button" class="btn main grow" data-act="finish">${t('தேர்வை முடி', 'Finish')}</button>`
        : `<button type="button" class="btn main grow" data-act="next">${t('அடுத்தது', 'Next')}</button>`}
    </div>`;
  document.querySelectorAll('.row.now').forEach(r => r.classList.remove('now'));
  const r = $(`.row[data-go="${q.n}"]`), box = $('#rows');
  r.classList.add('now');
  if (box.clientHeight) {
    const top = r.offsetTop - box.offsetTop;
    if (top < box.scrollTop || top + r.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top - box.clientHeight / 2;
  }
  drawCount(); fitTables();
}
function go(n) { st.cur = n; save(); draw(); scrollTo(0, 0); }
function step(d) { const q = qs[qs.indexOf(byN.get(st.cur)) + d]; if (q) go(q.n); }
function choose(l) {
  st.a[st.cur] = l; save();
  document.querySelectorAll('#q .opt').forEach(o => {
    o.classList.toggle('fill', o.dataset.a === l); o.setAttribute('aria-checked', o.dataset.a === l);
  });
  $('[data-act=clear]').disabled = false;
  drawRow(st.cur); drawCount();
}
function mark() {
  st.m = st.m.includes(st.cur) ? st.m.filter(x => x !== st.cur) : [...st.m, st.cur];
  save(); drawRow(st.cur); draw();
}
function onQuestionClick(e) {
  const o = e.target.closest('[data-a]'), l = e.target.closest('[data-ql]'), b = e.target.closest('[data-act]');
  if (o) return choose(o.dataset.a);
  if (l) { qlang = l.dataset.ql; store.set('qlang', qlang); return draw(); }
  if (!b) return;
  ({ prev: () => step(-1), next: () => step(1), mark, finish,
    clear: () => { delete st.a[st.cur]; save(); drawRow(st.cur); draw(); } })[b.dataset.act]();
}
document.addEventListener('keydown', e => {
  if (!tick || $('#ask').open || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') return sheet(false);
  const k = e.key.toUpperCase();
  if (LET.includes(k)) choose(k);
  else if (k === 'ARROWRIGHT') step(1);
  else if (k === 'ARROWLEFT') step(-1);
  else if (k === 'M') mark();
});

function startClock() {
  let at = Date.now(), n = 0;
  const show = () => {
    const s = Math.max(0, Math.ceil(st.left)), p = x => String(x).padStart(2, '0');
    $('#clock').textContent = `${Math.floor(s / 3600)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
    $('#clock').classList.toggle('low', s <= 600);
  };
  show();
  clearInterval(tick);
  tick = setInterval(() => {
    const now = Date.now(); st.left -= (now - at) / 1000; at = now;
    if (st.left <= 0) return submit();
    show(); if (++n % 5 === 0) save();
  }, 1000);
}
addEventListener('pagehide', () => { if (tick) save(); });

async function finish() {
  const blank = qs.length - Object.keys(st.a).length;
  const ok = await ask({
    h: t('தேர்வை முடிக்கவா?', 'Finish the test?'),
    p: blank ? t(`${blank} வினாக்கள் காலியாக உள்ளன. உண்மையான தேர்வில் இவற்றுக்கு (E) நிரப்ப வேண்டும்.`, `${blank} questions are blank. In the real exam you must darken (E) for these.`)
      : t('எல்லா வினாக்களுக்கும் விடையளித்துள்ளீர்கள்.', 'You have answered every question.'),
    yes: t('முடித்து மதிப்பெண் பார்', 'Finish and see score'), no: t('தொடர்ந்து எழுது', 'Keep going') });
  if (ok && tick) submit();
}
function submit() {
  clearInterval(tick); tick = 0;
  if ($('#ask').open) $('#ask').close();
  st.left = Math.max(0, st.left); st.done = true; st.score = marksIn(qs); save();
  filter = 'wrong'; result();
}

/* ---------- result ---------- */
function result() {
  $('#top').hidden = false;
  const n = { right: 0, wrong: 0, skipped: 0 };
  qs.forEach(q => n[outcome(q)]++);
  const max = qs.length * MARK, score = marksIn(qs), used = mins(total() - st.left), free = qs.filter(q => q.a === 'ALL').length;
  let gate = '', passed = true;
  if (partId === 'all' || partId === 'tamil') {
    const tm = marksIn(qs.filter(q => q.t === 'tamil')), okA = tm >= 60, okT = partId === 'tamil' || score >= 90;
    passed = okA && okT;
    gate = `<div class="gate${passed ? '' : ' no'}">${
      !okA ? t(`பகுதி அ: ${fmt(tm)} / 150. குறைந்தபட்சம் 60 தேவை.`, `Part A: ${fmt(tm)} / 150. You need at least 60.`)
      : !okT ? t(`பகுதி அ: ${fmt(tm)} / 150, தகுதி உண்டு. ஆனால் மொத்தம் குறைந்தபட்சம் 90 தேவை.`, `Part A: ${fmt(tm)} / 150, qualified. But the total must be at least 90.`)
      : t(`பகுதி அ: ${fmt(tm)} / 150. குறைந்தபட்சத் தகுதி பெற்றுள்ளீர்கள்.`, `Part A: ${fmt(tm)} / 150. You meet the minimum qualifying mark.`)
    }<small>${t('இது குறைந்தபட்சத் தகுதி மட்டுமே. பணிக்கான கட்-ஆஃப் மதிப்பெண் வேறு.', 'This is only the minimum. The cut-off for selection is separate.')}</small></div>`;
  }
  const tier = !passed || score < max * .3 ? 'low' : score < max * .6 ? 'mid' : 'high';
  const who = cleanName(st.name), to = who ? `, <span class="to">${esc(who)}</span>!` : '!';
  const [head, say] = {
    high: [t(`வாழ்த்துகள்${to}`, `Congratulations${to}`), t('அருமையான மதிப்பெண். இதே வேகத்தில் தொடருங்கள்.', 'That is a great score. Keep it up.')],
    mid: [t(`நல்ல முயற்சி${to}`, `Good effort${to}`), t('நல்ல அடித்தளம் இருக்கிறது. தவறான விடைகளைப் பார்த்துவிட்டு மீண்டும் எழுதுங்கள்.', 'You have a good base. Go through the wrong answers, then take it again.')],
    low: [t(`தளராதீர்கள்${to}`, `Don’t give up${to}`), t('இது பயிற்சிதான். கீழே உள்ள சரியான விடைகளைப் படித்துவிட்டு மீண்டும் முயலுங்கள்.', 'This is only practice. Study the correct answers below and try again.')],
  }[tier];
  const subs = Object.keys(TOPICS).map(k => [k, qs.filter(q => q.t === k)]).filter(x => x[1].length);
  app.innerHTML = `<div class="wrap">
    <div class="panel">
      <div class="stage ${tier}"><canvas id="fx" aria-hidden="true"></canvas>
        <p class="which">${title()}</p>
        <h1${/\S{14}/.test(who) ? ' class="long"' : ''}>${head}</h1>
        <div class="score"><strong>${fmt(score)}</strong><span class="num">/ ${fmt(max)}</span></div>
        <p class="say">${say}</p>
        ${tier === 'low' ? `<svg class="lamp" viewBox="0 0 120 92" width="120" height="92" aria-hidden="true">
          <g class="flame"><path fill="#ffb347" d="M60 4C73 23 78 35 72 45C68 52 52 52 48 45C42 35 47 23 60 4Z"/><path fill="#fff1c2" d="M60 22C66 32 68 38 65 43C63 47 57 47 55 43C52 38 54 32 60 22Z"/></g>
          <path fill="#a8492a" d="M8 50H112C108 76 88 88 60 88S12 76 8 50Z"/><ellipse cx="60" cy="50" rx="52" ry="8" fill="#d9743c"/><ellipse cx="60" cy="50" rx="42" ry="5" fill="#5e2412"/></svg>` : ''}
      </div>
      <ul class="tally">
        <li class="c"><b>${n.right}</b>${t('சரி', 'Correct')}</li><li class="w"><b>${n.wrong}</b>${t('தவறு', 'Wrong')}</li>
        <li><b>${n.skipped}</b>${t('காலி அல்லது (E)', 'Blank or (E)')}</li><li><b>${used}</b>${t('நிமிடங்கள்', 'Minutes used')}</li>
      </ul>
      ${free ? `<p class="keynote">${t(`இதில் ${free} வினாக்களுக்கு (இறுதி விடைக்குறிப்பில் ALL) அனைவருக்கும் மதிப்பெண் சேர்க்கப்பட்டுள்ளது.`, `This includes ${free} questions marked ALL in the final key, for which everyone gets the mark.`)}</p>` : ''}
      ${gate}
      ${subs.length > 1 ? `<h2>${t('பாட வாரியாக', 'By subject')}</h2><table class="sub">${subs.map(([k, l]) => {
        const r = l.filter(q => isRight(q, st.a[q.n])).length;
        return `<tr><th scope="row">${t(...TOPICS[k])}<span class="meter" aria-hidden="true"><i style="width:${r / l.length * 100}%"></i></span></th><td>${r} / ${l.length}</td></tr>`;
      }).join('')}</table>` : ''}
      <div class="acts">
        <a class="btn main" id="share" target="_blank" rel="noopener">${t('WhatsApp-இல் பகிர்', 'Share on WhatsApp')}</a>
        <button type="button" class="btn" id="again">${t('மீண்டும் எழுது', 'Take it again')}</button>
        <a class="btn" href="./#papers">${t('வேறு வினாத்தாள்', 'Other papers')}</a>
      </div>
    </div>
    <div class="review">
      <div class="hm">
        <img src="assets/img/icon-180.png" alt="Happie Max" width="64" height="64">
        <div><h3>${t('இந்த இலவசத் தேர்வை வழங்குவது Happie Max', 'This free test is by Happie Max')}</h3>
        <p>${t('இணையதளங்கள், மொபைல் செயலிகள், AI தீர்வுகள் உருவாக்கும் மென்பொருள் நிறுவனம்.', 'A software company that builds websites, mobile apps and AI solutions.')}</p></div>
        <a class="btn" href="https://happiemax.com/?utm_source=tnpscmock&amp;utm_medium=result">happiemax.com</a>
      </div>
      <h2 style="margin-top:2rem">${t('விடைகளைச் சரிபார்க்க', 'Review answers')}</h2>
      <div class="filters" id="filters"></div>
      <div id="items"></div>
    </div></div>`;
  const text = `TNPSC குரூப் 4 (${paper.id}) மாதிரித் தேர்வு, ${part.name[0]}: ${fmt(score)}/${fmt(max)} மதிப்பெண் பெற்றேன். நீங்களும் இலவசமாக எழுதுங்கள்: https://tnpscmock.happiemax.com/`;
  $('#share').href = `https://wa.me/?text=${encodeURIComponent(text)}`;
  $('#again').onclick = () => start();
  $('#filters').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { filter = b.dataset.f; review(); } };
  $('#items').onclick = e => { const l = e.target.closest('[data-ql]'); if (l) { qlang = l.dataset.ql; store.set('qlang', qlang); review(); } };
  if (!n.wrong && filter === 'wrong') filter = 'all';
  review(); scrollTo(0, 0);
  try { celebrate($('#fx'), tier); } catch { $('#fx').remove(); } // the effect must never get in the way of the result
}
function review() {
  const sets = {
    wrong: [t('தவறு', 'Wrong'), q => outcome(q) === 'wrong'],
    skipped: [t('காலி அல்லது (E)', 'Blank or (E)'), q => outcome(q) === 'skipped'],
    marked: [t('குறித்தவை', 'Marked'), q => st.m.includes(q.n)],
    right: [t('சரி', 'Correct'), q => outcome(q) === 'right'],
    all: [t('அனைத்தும்', 'All'), () => true],
  };
  $('#filters').innerHTML = Object.entries(sets).map(([k, [name, f]]) =>
    `<button type="button" class="btn" data-f="${k}" aria-pressed="${k === filter}">${name} <span class="num">${qs.filter(f).length}</span></button>`).join('');
  const list = qs.filter(sets[filter][1]);
  $('#items').innerHTML = (list.some(q => q.qt) ? `<div style="margin-bottom:1rem">${langSwitch()}</div>` : '')
    + (list.map(card).join('') || `<p>${t('இந்தப் பட்டியலில் வினாக்கள் இல்லை.', 'No questions in this list.')}</p>`);
  fitTables();
}
function card(q) {
  const a = st.a[q.n], o = outcome(q), keys = q.a === 'ALL' ? [] : q.a.split('/');
  const tag = o === 'right' ? `<span class="tag ok">${t('சரி', 'Correct')}</span>`
    : o === 'wrong' ? `<span class="tag bad">${t('தவறு', 'Wrong')}</span>`
    : `<span class="tag flag">${a ? t('(E) தேர்ந்தெடுத்தீர்கள்', 'You chose (E)') : t('விடையளிக்கவில்லை', 'Not answered')}</span>`;
  const note = q.a === 'ALL' ? t('இறுதி விடைக்குறிப்பு: ALL. அனைவருக்கும் மதிப்பெண் வழங்கப்பட்டது.', 'Final key: ALL. Everyone gets this mark here.')
    : keys.length > 1 ? t(`இறுதி விடைக்குறிப்பு ${keys.join(', ')} ஆகியவற்றை ஏற்கிறது.`, `The final key accepts ${keys.join(', ')}.`) : '';
  return `<article class="qcard"><div class="qhead"><b class="num">${q.n}</b><span>${t(...TOPICS[q.t])}</span>${tag}</div>
    ${questionText(q)}
    <div class="opts">${optionHead(q)}${LET.slice(0, a === 'E' ? 5 : 4).map((l, k) => {
      const good = keys.includes(l), mine = a === l;
      const label = good && mine ? t('உங்கள் விடை, சரி', 'Your answer, correct') : good ? t('சரியான விடை', 'Correct answer') : mine ? t('உங்கள் விடை', 'Your answer') : '';
      return `<div class="opt${good ? ' right' : mine && q.a !== 'ALL' && l !== 'E' ? ' wrong' : ''}"><span class="bub${mine ? ' fill' : ''}">${l}</span><span class="t">${optionText(q, k)}${label ? `<span class="tag ${good ? 'ok' : q.a === 'ALL' || l === 'E' ? '' : 'bad'}">${label}</span>` : ''}</span></div>`;
    }).join('')}</div>
    ${note ? `<p class="keynote">${note}</p>` : ''}</article>`;
}

/* ---------- boot ---------- */
document.title = `Group 4 ${paper.id} ${part.name[1]} Mock Test | TNPSC Mock`;
fetch(`data/${paper.id}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => {
  qs = d.questions.filter(part.pick); byN = new Map(qs.map(q => [q.n, q])); start();
}).catch(() => {
  app.innerHTML = `<div class="wrap"><div class="panel"><h1>${t('வினாத்தாளை ஏற்ற முடியவில்லை', 'The paper could not be loaded')}</h1><p>${t('இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயலுங்கள்.', 'Check your connection and try again.')}</p><div class="acts"><button type="button" class="btn main" onclick="location.reload()">${t('மீண்டும் முயல்', 'Try again')}</button></div></div></div>`;
});
})();
