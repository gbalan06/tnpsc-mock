'use strict';
const PAPERS = [
  { id: '2025', date: ['12 ஜூலை 2025', '12 July 2025'] },
  { id: '2024', date: ['9 ஜூன் 2024', '9 June 2024'] },
  { id: '2022', date: ['24 ஜூலை 2022', '24 July 2022'] },
];
const PARTS = {
  all: { name: ['முழுத் தேர்வு', 'Full test'], pick: () => true },
  tamil: { name: ['தமிழ்', 'Tamil'], pick: q => q.t === 'tamil' },
  gs: { name: ['பொது அறிவு', 'General Studies'], pick: q => q.t !== 'tamil' && q.t !== 'aptitude' },
  apt: { name: ['திறனறிவு', 'Aptitude'], pick: q => q.t === 'aptitude' },
};
const MARK = 1.5;
const SECONDS_PER_QUESTION = 54; // 3 hours for 200 questions

// Both languages are written to the page; CSS shows the one the reader picked.
const t = (ta, en) => `<span data-l="ta" lang="ta">${ta}</span><span data-l="en" lang="en">${en}</span>`;
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode or full */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* same */ } },
};
const keyFor = (paper, part) => `tm:${paper}:${part}`;
const fmt = n => (Number.isInteger(n) ? String(n) : n.toFixed(1));

function setUi(lang) {
  document.documentElement.dataset.ui = lang;
  document.documentElement.lang = lang;
  try { localStorage.setItem('ui', lang); } catch { /* ignore */ }
  document.querySelectorAll('[data-setui]').forEach(b => b.setAttribute('aria-pressed', b.dataset.setui === lang));
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-setui]');
  if (b) setUi(b.dataset.setui);
});
setUi(document.documentElement.dataset.ui === 'en' ? 'en' : 'ta');
