'use strict';
// Exam date from TNPSC Notification 11/2026. The banner disappears once the exam has started.
const EXAM = new Date('2027-01-10T09:30:00+05:30');
(() => {
  const now = new Date();
  if (now < EXAM) {
    const day = d => Math.floor((d.getTime() + 5.5 * 3600e3) / 864e5); // calendar day in India
    const left = day(EXAM) - day(now);
    document.getElementById('days').innerHTML = left > 0
      ? t(`இன்னும் ${left} ${left === 1 ? 'நாள்' : 'நாட்கள்'}`, `${left} ${left === 1 ? 'day' : 'days'} left`)
      : t('இன்று தேர்வு', 'Today');
    document.getElementById('when').hidden = false;
  }

  const status = p => {
    const s = store.get(keyFor(p.id, 'all'));
    if (!s) return '';
    if (s.done) return `<p class="last">${t(`கடைசி மதிப்பெண்: ${fmt(s.score)} / 300`, `Last score: ${fmt(s.score)} / 300`)}</p>`;
    return `<p class="last">${t('பாதியில் உள்ளது', 'In progress')}</p>`;
  };
  document.getElementById('list').innerHTML = PAPERS.map(p => `
    <article class="paper">
      <div class="yr num">${p.id}</div>
      <div class="info">
        <h3>${t(`குரூப் 4, ${p.date[0]}`, `Group 4, ${p.date[1]}`)}</h3>
        <p>${t('200 வினாக்கள் · 300 மதிப்பெண் · 3 மணி நேரம்', '200 questions · 300 marks · 3 hours')}</p>
        ${status(p)}
        <div class="parts">${['tamil', 'gs', 'apt'].map(k =>
          `<a href="exam.html?p=${p.id}&amp;part=${k}">${t(`${PARTS[k].name[0]} மட்டும்`, `${PARTS[k].name[1]} only`)}</a>`).join('')}</div>
      </div>
      <a class="btn main" href="exam.html?p=${p.id}">${t('முழுத் தேர்வு', 'Full test')}</a>
    </article>`).join('');
})();
