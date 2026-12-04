import { NAKSHATRAS, CARDS } from './cards-data.js';

const byId = id => document.getElementById(id);

// Calendar modes (exact KPAstrology calendar_reading.js logic)
const CALENDAR_MODES = Object.freeze({ daily: 1, weekly: 3, monthly: 4, yearly: 12 });
const MYANMAR_PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Yangon', year: 'numeric', month: 'numeric', day: 'numeric',
});
const MONTH_NAMES = [
  'ဇန်နဝါရီ', 'ဖေဖော်ဝါရီ', 'မတ်', 'ဧပြီ', 'မေ', 'ဇွန်',
  'ဇူလိုင်', 'ဩဂုတ်', 'စက်တင်ဘာ', 'အောက်တိုဘာ', 'နိုဝင်ဘာ', 'ဒီဇင်ဘာ',
];
const toMyNum = val => String(val).replace(/[0-9]/g, d => '၀၁၂၃၄၅၆၇၈၉'[Number(d)]);
const dateKey = d => d.toISOString().slice(0, 10);

function getCalendarPeriod(mode, now = new Date()) {
  if (!Object.hasOwn(CALENDAR_MODES, mode)) return null;
  const parts = Object.fromEntries(MYANMAR_PARTS.formatToParts(now).map(({ type, value }) => [type, Number(value)]));
  const { year, month, day } = parts;
  const mIdx = month - 1;
  const makeDate = (mOff, d) => new Date(Date.UTC(year, mIdx + mOff, d));
  const today = makeDate(0, day);

  let segments;
  if (mode === 'daily') {
    segments = [{ title: 'ဒီနေ့', start: today, end: today }];
  } else if (mode === 'weekly') {
    const monday = day - (today.getUTCDay() + 6) % 7;
    segments = [
      { title: 'အပတ်အစ', start: makeDate(0, monday), end: makeDate(0, monday + 1) },
      { title: 'အပတ်လယ်', start: makeDate(0, monday + 2), end: makeDate(0, monday + 4) },
      { title: 'အပတ်ကုန်', start: makeDate(0, monday + 5), end: makeDate(0, monday + 6) },
    ];
  } else if (mode === 'monthly') {
    const labels = ['လအစ', 'လလယ် ပထမပိုင်း', 'လလယ် ဒုတိယပိုင်း', 'လကုန်ပိုင်း'];
    segments = labels.map((title, idx) => ({
      title,
      start: makeDate(0, 1 + idx * 7),
      end: idx === labels.length - 1 ? makeDate(1, 0) : makeDate(0, (idx + 1) * 7),
    }));
  } else {
    segments = Array.from({ length: 12 }, (_, idx) => ({
      title: MONTH_NAMES[idx],
      start: new Date(Date.UTC(year, idx, 1)),
      end: new Date(Date.UTC(year, idx + 1, 0)),
    }));
  }
  return { segments, start: segments[0].start, end: segments[segments.length - 1].end };
}

function dateLabel(d) {
  return `${toMyNum(d.getUTCFullYear())} ${MONTH_NAMES[d.getUTCMonth()]} ${toMyNum(d.getUTCDate())}`;
}
function dateRangeLabel({ start, end }) {
  return dateKey(start) === dateKey(end) ? dateLabel(start) : `${dateLabel(start)} မှ ${dateLabel(end)} အထိ`;
}

function esc(str = '') {
  return String(str).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function getNak(nakIndex) {
  return NAKSHATRAS[nakIndex - 1];
}

// App State
const limits = { one: 1, three: 3, twelve: 12, question: 1, yatra: 1, ...CALENDAR_MODES };
const threePositions = ['အတိတ်', 'လက်ရှိ', 'ရှေ့ဆက်စဉ်းစားရန်'];
let mode = 'one';
let calendarPeriod = null;
let drawn = [];
let shuffleTimer = null;
let shuffling = false;
let resultAllBack = false;
let galleryAllBack = false;

// DOM refs
const grid = byId('grid');
const statusEl = byId('status');
const questionInput = byId('question');
const readSelectedBtn = byId('read-selected');
const shuffleBtn = byId('reset');
const pickedEl = byId('picked');
const resultCardsEl = byId('result-cards');
const cardDialog = byId('card-dialog');
const dialogTitle = byId('dialog-title');
const dialogBody = byId('dialog-body');

function show(screenId) {
  for (const id of ['menu', 'selection', 'result', 'gallery']) {
    byId(id).hidden = id !== screenId;
  }
  window.scrollTo(0, 0);
}

function positionLabel(index) {
  if (calendarPeriod) return calendarPeriod.segments[index].title;
  if (mode === 'three') return threePositions[index];
  if (mode === 'twelve') return `လ ${toMyNum(index + 1)}`;
  if (mode === 'question') return 'သိလိုရာမေးကတ်';
  if (mode === 'yatra') return 'တားရော့ယတြာကတ်';
  return 'ရွေးထားသောကတ်';
}

// Mini card preview shown above the wheel as user picks
function createPickedMini(cardIdx, pickOrder) {
  const card = CARDS[cardIdx];
  const nak = getNak(card.nakIndex);
  const isWhite = nak.tibetanColor === 'အဖြူရောင်';

  const fig = document.createElement('figure');
  fig.className = 'picked-mini';
  fig.innerHTML = `
    <div class="picked-mini-card${isWhite ? ' is-white-border' : ''}"
      style="--tibetan-border:${nak.tibetanStyle.hex}; --tibetan-accent:${nak.tibetanStyle.accent};">
      <div class="picked-mini-inner" style="--benefic-bg:${nak.bgStyle.bg};">
        <span class="picked-mini-code">${esc(card.code)}</span>
        <span class="picked-mini-nak">${esc(card.nakName)}</span>
        <span class="picked-mini-pada">${esc(card.padaName)}</span>
      </div>
    </div>
    <figcaption>${esc(positionLabel(pickOrder))}</figcaption>
  `;
  fig.addEventListener('click', () => openCardDialog(cardIdx));
  return fig;
}

// Full Tarot Card (all text directly inside the card + Golden Sanwin back)
function createFullTarotCard(cardIdx, { startFlipped = false, allowExpand = true } = {}) {
  const card = CARDS[cardIdx];
  const nak = getNak(card.nakIndex);
  const isWhite = nak.tibetanColor === 'အဖြူရောင်';

  const scene = document.createElement('div');
  scene.className = 'tarot-card-scene' + (startFlipped ? ' is-flipped' : '');
  scene.innerHTML = `
    <div class="tarot-card-inner">
      <article class="tarot-face tarot-front${isWhite ? ' is-white-border' : ''}"
        style="--tibetan-border:${nak.tibetanStyle.hex}; --tibetan-accent:${nak.tibetanStyle.accent}; --benefic-bg:${nak.bgStyle.bg};">
        <div class="tarot-canvas">
          <div class="tarot-head">
            <span class="tarot-code">${esc(card.code)}</span>
            <span class="tarot-serial">ကတ် #${esc(card.serialMy)}</span>
          </div>

          <div class="tarot-title-wrap">
            <h3 class="tarot-nak">${esc(card.nakName)}</h3>
            <span class="tarot-pada">${esc(card.padaName)}</span>
          </div>

          <div class="tarot-section is-pada">
            <span class="tarot-section-label">✦ ${esc(card.padaName)} အဟော</span>
            <p>${esc(card.padaText)}</p>
          </div>

          <div class="tarot-section">
            <span class="tarot-section-label">နက္ခတ်အထွေထွေ အဟော</span>
            <p>${esc(nak.general)}</p>
          </div>

          <div class="tarot-section is-yatra">
            <span class="tarot-section-label">တန်တြယတြာ</span>
            <p>${esc(nak.tantraYatra)}</p>
          </div>

          <div class="tarot-meta-chips">
            <span class="meta-chip">
              <span class="meta-dot" style="background:${nak.bgStyle.swatch};"></span>
              အောက်ခံ − ${esc(nak.beneficColor)}
            </span>
            <span class="meta-chip">
              <span class="meta-dot" style="background:${nak.tibetanStyle.ring};"></span>
              တိဗက်မူ − ${esc(nak.tibetanColor)}
            </span>
          </div>

          <div class="tarot-card-foot">
            <button type="button" data-card-action="flip">နောက်ကျောကြည့်</button>
            ${allowExpand ? '<button type="button" data-card-action="expand">အကြီးချဲ့ကြည့်</button>' : ''}
          </div>
        </div>
      </article>

      <div class="tarot-face tarot-back gold-sanwin" aria-label="နက္ခတ်ကတ် နောက်ကျော (ရွှေရောင် ဆနွင်းအကွက်)">
        <div class="tarot-back-frame">
          <div class="tarot-back-badge">
            <strong>${esc(card.code)}</strong>
            <span>နက္ခတ်ကတ် (၁၀၈)</span>
          </div>
          <button type="button" class="tarot-back-flip" data-card-action="flip">ရှေ့မျက်နှာ လှန်ကြည့်</button>
        </div>
      </div>
    </div>
  `;

  scene.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-card-action]');
    if (!btn) return;
    if (btn.dataset.cardAction === 'flip') {
      scene.classList.toggle('is-flipped');
    } else if (btn.dataset.cardAction === 'expand') {
      openCardDialog(cardIdx);
    }
  });
  return scene;
}

function openCardDialog(cardIdx) {
  const card = CARDS[cardIdx];
  dialogTitle.textContent = `${card.code} · ${card.nakName} ${card.padaName}`;
  dialogBody.replaceChildren(createFullTarotCard(cardIdx, { startFlipped: false, allowExpand: false }));
  if (!cardDialog.open) cardDialog.showModal();
}

function updateSelection() {
  const needText = mode === 'question' && !questionInput.value.trim();
  const remaining = limits[mode] - drawn.length;
  readSelectedBtn.hidden = shuffling || drawn.length !== limits[mode] || needText;
  grid.hidden = needText && !shuffling;
  if (shuffling) return;
  statusEl.textContent = needText
    ? 'ကတ်မရွေးခင် မေးခွန်းရေးပါ။'
    : remaining
      ? `နောက်ထပ် ${toMyNum(remaining)} ကတ် ရွေးပါ။`
      : 'ကတ်ရွေးပြီးပါပြီ။';
}

// Render 108-card dual rotating wheel (exact KPAstrology wheel)
function renderDeckWheel() {
  const order = CARDS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  grid.classList.add('wheel');
  grid.replaceChildren();

  const outerRing = document.createElement('div');
  outerRing.className = 'wheel-ring outer';
  const innerRing = document.createElement('div');
  innerRing.className = 'wheel-ring inner';

  const center = document.createElement('div');
  center.className = 'wheel-center gold-sanwin';
  center.setAttribute('aria-hidden', 'true');
  center.textContent = '၁၀၈';

  const outerCount = 64;
  const innerCount = order.length - outerCount; // 44
  const wheelSize = Math.min(window.innerWidth * 0.94, 390);
  const outerRadius = Math.round(wheelSize * 0.425);
  const innerRadius = Math.round(wheelSize * 0.255);
  const buttons = [];

  order.forEach((cardIdx, pos) => {
    const isOuter = pos < outerCount;
    const ringIdx = isOuter ? pos : pos - outerCount;
    const ringTotal = isOuter ? outerCount : innerCount;
    const angle = (ringIdx / ringTotal) * 360;
    const radius = isOuter ? outerRadius : innerRadius;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'back gold-sanwin';
    btn.textContent = '✦';
    btn.style.transform = `translate(-50%, -50%) rotate(${angle}deg) translateY(-${radius}px)`;
    btn.setAttribute('aria-label', `ကတ် ${toMyNum(pos + 1)} ရွေးရန်`);
    btn.onclick = () => {
      if (btn.disabled || drawn.length >= limits[mode] || (mode === 'question' && !questionInput.value.trim())) return;
      btn.disabled = true;
      drawn.push(cardIdx);
      pickedEl.append(createPickedMini(cardIdx, drawn.length - 1));
      if (drawn.length === limits[mode]) {
        for (const b of buttons) b.disabled = true;
      }
      updateSelection();
    };
    buttons.push(btn);
    (isOuter ? outerRing : innerRing).append(btn);
  });

  grid.append(outerRing, innerRing, center);
  updateSelection();
}

// KPAstrology 3D Riffle Shuffle Animation
function shuffle() {
  if (shuffling) return;
  clearTimeout(shuffleTimer);
  shuffling = true;
  readSelectedBtn.hidden = true;
  drawn = [];
  pickedEl.replaceChildren();
  grid.classList.remove('wheel');
  grid.replaceChildren();
  shuffleBtn.disabled = true;
  grid.hidden = false;
  statusEl.textContent = 'ကတ် (၁၀၈) ချပ် မွှေနေပါသည်…';

  const stage = document.createElement('div');
  stage.className = 'shuffle-stage';
  stage.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 16; i++) {
    const c = document.createElement('span');
    c.className = 'shuffle-card gold-sanwin';
    c.textContent = '✦';
    c.style.setProperty('--side', i % 2 === 0 ? '-1' : '1');
    c.style.setProperty('--depth', String(i));
    c.style.setProperty('--delay', `${i * 46}ms`);
    stage.append(c);
  }
  grid.append(stage);

  shuffleTimer = setTimeout(() => {
    shuffling = false;
    shuffleBtn.disabled = false;
    renderDeckWheel();
  }, 2600);
}

function refreshCalendarPeriod() {
  calendarPeriod = getCalendarPeriod(mode);
  const label = calendarPeriod ? dateRangeLabel(calendarPeriod) : '';
  for (const id of ['selection-period', 'result-period']) {
    const el = byId(id);
    el.textContent = label;
    el.hidden = !calendarPeriod;
  }
}

function openResult() {
  if (shuffling || drawn.length !== limits[mode] || (mode === 'question' && !questionInput.value.trim())) return;
  refreshCalendarPeriod();
  resultAllBack = false;
  byId('result-title').textContent = byId('mode-title').textContent;
  const rq = byId('result-question');
  rq.textContent = (mode === 'question' || mode === 'yatra') ? questionInput.value.trim() : '';
  rq.hidden = !rq.textContent;

  resultCardsEl.classList.toggle('is-single', drawn.length === 1);
  resultCardsEl.replaceChildren();
  drawn.forEach((cardIdx, idx) => {
    const slot = document.createElement('div');
    slot.className = 'card-slot';
    if (drawn.length > 1 || calendarPeriod) {
      const cap = document.createElement('div');
      cap.className = 'card-slot-caption';
      cap.textContent = positionLabel(idx);
      slot.append(cap);
    }
    slot.append(createFullTarotCard(cardIdx, { startFlipped: false }));
    resultCardsEl.append(slot);
  });
  show('result');
}

// Gallery of all 108 cards
function initGalleryFilters() {
  const sel = byId('gallery-nak');
  for (const nak of NAKSHATRAS) {
    const opt = document.createElement('option');
    opt.value = String(nak.index);
    opt.textContent = `${nak.indexMy}။ ${nak.fullName} (${nak.tibetanColor})`;
    sel.append(opt);
  }
}

function renderGallery() {
  const q = byId('gallery-search').value.trim().toLowerCase();
  const nakVal = byId('gallery-nak').value;
  const list = CARDS.filter(c => {
    const nak = getNak(c.nakIndex);
    if (nakVal !== 'all' && String(c.nakIndex) !== nakVal) return false;
    if (q) {
      const hay = [c.code, c.codeEn, c.serialMy, c.nakName, c.padaName, c.padaText, nak.general, nak.tantraYatra].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  byId('gallery-count').textContent = `ပြသထားသော ကတ် − ${toMyNum(list.length)} / ၁၀၈ ကတ်`;
  const container = byId('gallery-cards');
  container.replaceChildren();
  const frag = document.createDocumentFragment();
  for (const c of list) {
    frag.append(createFullTarotCard(c.serial - 1, { startFlipped: galleryAllBack }));
  }
  container.append(frag);
}

// Bindings
for (const btn of document.querySelectorAll('[data-mode]')) {
  btn.onclick = () => {
    mode = btn.dataset.mode;
    byId('mode-title').textContent = btn.textContent;
    refreshCalendarPeriod();
    byId('question-box').hidden = mode !== 'question' && mode !== 'yatra';
    const qLabel = document.querySelector('label[for="question"]');
    if (qLabel) {
      qLabel.textContent = mode === 'yatra'
        ? 'ပြဿနာ / အခက်အခဲ (ရွေးချယ်ရေးနိုင်သည်)'
        : 'သိချင်တဲ့အကြောင်း';
    }
    questionInput.value = '';
    show('selection');
    shuffle();
  };
}

byId('open-all-cards').onclick = () => {
  show('gallery');
  if (!byId('gallery-cards').childElementCount) renderGallery();
};
byId('menu-back').onclick = () => {
  clearTimeout(shuffleTimer);
  shuffling = false;
  show('menu');
};
byId('result-home').onclick = () => show('menu');
byId('gallery-home').onclick = () => show('menu');
byId('selection-back').onclick = () => {
  show('selection');
  shuffle();
};
shuffleBtn.onclick = shuffle;
questionInput.oninput = updateSelection;
readSelectedBtn.onclick = openResult;

byId('result-flip-all').onclick = () => {
  resultAllBack = !resultAllBack;
  resultCardsEl.querySelectorAll('.tarot-card-scene').forEach(el => el.classList.toggle('is-flipped', resultAllBack));
};

byId('gallery-search').addEventListener('input', renderGallery);
byId('gallery-nak').addEventListener('change', renderGallery);
byId('gallery-flip-all').onclick = () => {
  galleryAllBack = !galleryAllBack;
  byId('gallery-flip-all').textContent = galleryAllBack ? 'ရှေ့မျက်နှာ (အဟောများ)' : 'နောက်ကျော (ရွှေဆနွင်းကွက်)';
  byId('gallery-cards').querySelectorAll('.tarot-card-scene').forEach(el => el.classList.toggle('is-flipped', galleryAllBack));
};

byId('dialog-close').onclick = () => cardDialog.close();
cardDialog.addEventListener('click', (e) => {
  if (e.target === cardDialog) cardDialog.close();
});
byId('dialog-flip').onclick = () => {
  const sc = dialogBody.querySelector('.tarot-card-scene');
  if (sc) sc.classList.toggle('is-flipped');
};

initGalleryFilters();
show('menu');
