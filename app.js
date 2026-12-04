import { NAKSHATRAS, CARDS } from './cards-data.js';

const byId = id => document.getElementById(id);

const toMyNum = val => String(val).replace(/[0-9]/g, d => '၀၁၂၃၄၅၆၇၈၉'[Number(d)]);

const CALENDAR_MODES = Object.freeze({ daily: 1, weekly: 3, monthly: 4, yearly: 12 });
const DRAW_LIMITS = { one: 1, three: 3, twelve: 12, ...CALENDAR_MODES };
const THREE_POSITIONS = ['အတိတ်', 'လက်ရှိ', 'အနာဂတ်'];
const MYANMAR_PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Yangon', year: 'numeric', month: 'numeric', day: 'numeric',
});
const MONTH_NAMES = [
  'ဇန်နဝါရီ', 'ဖေဖော်ဝါရီ', 'မတ်', 'ဧပြီ', 'မေ', 'ဇွန်',
  'ဇူလိုင်', 'ဩဂုတ်', 'စက်တင်ဘာ', 'အောက်တိုဘာ', 'နိုဝင်ဘာ', 'ဒီဇင်ဘာ',
];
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

let shuffleTimer;
let mode = 'one';
let period = null;
let drawn = [];
let activeModeButton;
let galleryAllBack = false;

// DOM refs
const grid = byId('grid');
const statusEl = byId('status');
const shuffleBtn = byId('reset');
const deckOverviewBtn = byId('deck-overview');
const resultCardsEl = byId('result-cards');

function show(screenId) {
  for (const id of ['menu', 'selection', 'result', 'gallery']) {
    byId(id).hidden = id !== screenId;
  }
  window.scrollTo(0, 0);
}

function tarotFrontMarkup(card) {
  const nak = getNak(card.nakIndex);
  const isWhite = nak.tibetanColor === 'အဖြူရောင်';

  return `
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

    </div>
  </article>
  `;
}

function createFullTarotCard(cardIdx, { startFlipped = false } = {}) {
  const scene = document.createElement('div');
  scene.className = 'tarot-card-scene';
  scene.innerHTML = `
    <div class="tarot-card-inner">
      ${tarotFrontMarkup(CARDS[cardIdx])}

      <div class="tarot-face tarot-back gold-sanwin" aria-label="နက္ခတ်ကတ် နောက်ကျော (ရွှေရောင် ဆနွင်းအကွက်)">
        <div class="tarot-back-frame">
          <div class="tarot-back-badge">
            <strong aria-hidden="true">✦</strong>
            <span>နက္ခတ်ကတ် (၁၀၈)</span>
          </div>
        </div>
      </div>
    </div>
    <button type="button" class="tarot-flip" aria-label="နက္ခတ်ကတ် လှန်ရန်"></button>
  `;

  setCardFace(scene, startFlipped);
  scene.onclick = () => setCardFace(scene, !scene.classList.contains('is-flipped'));
  return scene;
}

function sizeCardsToTallestReading() {
  const wrapper = document.createElement('div');
  wrapper.className = 'card-measurement';
  wrapper.inert = true;

  const stack = document.createElement('div');
  stack.className = 'card-measurement-stack';
  stack.innerHTML = CARDS.map(tarotFrontMarkup).join('');
  wrapper.append(stack);
  const main = document.querySelector('main');
  main.append(wrapper);

  const updateHeight = () => {
    const height = Math.ceil(stack.getBoundingClientRect().height);
    main.style.setProperty('--card-height', `${height}px`);
  };
  updateHeight();
  new ResizeObserver(updateHeight).observe(stack);
}

function setCardFace(scene, showBack) {
  const front = scene.querySelector('.tarot-front');
  const flip = scene.querySelector('.tarot-flip');
  scene.classList.toggle('is-flipped', showBack);
  front.inert = showBack;
  scene.querySelector('.tarot-back').inert = !showBack;
  flip.setAttribute('aria-pressed', String(showBack));
}

function renderDeck() {
  const order = CARDS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  const packetSize = 12;
  const packets = [];
  const packetButtons = [];

  function showPackets(focusIndex) {
    grid.className = 'deck-spread';
    grid.replaceChildren(...packetButtons);
    deckOverviewBtn.hidden = true;
    updateDrawStatus('ကတ်အစုတစ်ခုကို နှိပ်ပါ။');
    if (focusIndex !== undefined) {
      const button = packetButtons[focusIndex];
      (button.disabled ? grid.querySelector('button:not(:disabled)') : button)?.focus();
    }
  }

  function showPacket(index) {
    const cards = packets[index];
    grid.className = 'deck-spread';
    grid.replaceChildren(...cards);
    deckOverviewBtn.hidden = false;
    deckOverviewBtn.onclick = () => showPackets(index);
    updateDrawStatus('ဒီအစုထဲက ကတ်ကို ရွေးပါ။');
    cards.find(button => !button.disabled)?.focus();
  }

  for (let offset = 0; offset < order.length; offset += packetSize) {
    const index = packets.length;
    const packet = document.createElement('button');
    packet.type = 'button';
    packet.className = 'deck-card deck-packet gold-sanwin';
    packet.textContent = toMyNum(index + 1);
    packet.setAttribute('aria-label', `ကတ်အစု ${toMyNum(index + 1)} ဖွင့်ရန်`);
    packet.onclick = () => showPacket(index);

    const cards = order.slice(offset, offset + packetSize).map((cardIdx, position) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'deck-card gold-sanwin';
      button.setAttribute('aria-label', `ကတ် ${toMyNum(offset + position + 1)} ဆွဲရန်`);
      button.onclick = () => {
        if (button.disabled || drawn.length >= DRAW_LIMITS[mode]) return;
        const hadFocus = document.activeElement === button;
        button.disabled = true;
        drawn.push(cardIdx);
        const next = cards.find(candidate => !candidate.disabled);
        packet.disabled = !next;
        if (drawn.length === DRAW_LIMITS[mode]) {
          openResult();
        } else if (!next) {
          showPackets(index);
        } else {
          updateDrawStatus('ဒီအစုထဲက ကတ်ကို ရွေးပါ။');
          if (hadFocus) next.focus();
        }
      };
      return button;
    });
    packets.push(cards);
    packetButtons.push(packet);
  }

  showPackets();
}

function updateDrawStatus(instruction) {
  const total = DRAW_LIMITS[mode];
  statusEl.textContent = `ကတ် ${toMyNum(drawn.length)} / ${toMyNum(total)} ရွေးပြီး · ${instruction}`;
}

function shuffle() {
  clearTimeout(shuffleTimer);
  drawn = [];
  deckOverviewBtn.hidden = true;
  deckOverviewBtn.onclick = null;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    renderDeck();
    shuffleBtn.disabled = false;
    return;
  }
  grid.className = '';
  grid.replaceChildren();
  shuffleBtn.disabled = true;
  statusEl.textContent = 'ကတ် (၁၀၈) ချပ် မွှေနေပါသည်…';

  const stage = document.createElement('div');
  stage.className = 'shuffle-stage';
  stage.setAttribute('aria-hidden', 'true');
  const pile = document.createElement('div');
  pile.className = 'shuffle-pile';
  for (let i = 0; i < 12; i++) {
    const c = document.createElement('span');
    c.className = 'shuffle-card gold-sanwin';
    c.textContent = '✦';
    c.style.setProperty('--depth', String(i));
    pile.append(c);
  }
  stage.append(pile);
  grid.append(stage);

  shuffleTimer = setTimeout(() => {
    renderDeck();
    shuffleBtn.disabled = false;
  }, 1050);
}

function positionLabel(index) {
  if (period) {
    const segment = period.segments[index];
    return mode === 'daily' || mode === 'yearly'
      ? segment.title
      : `${segment.title} · ${dateRangeLabel(segment)}`;
  }
  if (mode === 'three') return THREE_POSITIONS[index];
  if (mode === 'twelve') return `လ ${toMyNum(index + 1)}`;
  return '';
}

function startReading() {
  period = getCalendarPeriod(mode);
  const title = activeModeButton.textContent;
  byId('draw-title').textContent = title;
  byId('result-title').textContent = title;
  for (const id of ['draw-period', 'result-period']) {
    const label = byId(id);
    label.textContent = period ? dateRangeLabel(period) : '';
    label.hidden = !period;
  }
  show('selection');
  byId('draw-title').focus();
  shuffle();
}

function openResult() {
  const cards = document.createDocumentFragment();
  for (const [index, cardIdx] of drawn.entries()) {
    const slot = document.createElement('section');
    const label = positionLabel(index);
    if (label) {
      const heading = document.createElement('h2');
      heading.className = 'spread-position';
      heading.textContent = label;
      slot.append(heading);
    }
    const card = createFullTarotCard(cardIdx, { startFlipped: true });
    if (label) card.querySelector('.tarot-flip').setAttribute('aria-label', `${label} ကတ် လှန်ရန်`);
    slot.append(card);
    cards.append(slot);
  }
  resultCardsEl.replaceChildren(cards);
  show('result');
  byId('result-title').focus({ preventScroll: true });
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

byId('open-all-cards').onclick = () => {
  show('gallery');
  if (!byId('gallery-cards').childElementCount) renderGallery();
};
for (const button of document.querySelectorAll('[data-mode]')) {
  button.onclick = () => {
    activeModeButton = button;
    mode = button.dataset.mode;
    startReading();
  };
}

byId('gallery-home').onclick = () => {
  show('menu');
  byId('open-all-cards').focus();
};
byId('result-home').onclick = byId('draw-home').onclick = () => {
  clearTimeout(shuffleTimer);
  show('menu');
  activeModeButton.focus();
};
byId('selection-back').onclick = startReading;
shuffleBtn.onclick = shuffle;

byId('gallery-search').addEventListener('input', renderGallery);
byId('gallery-nak').addEventListener('change', renderGallery);
byId('gallery-flip-all').onclick = () => {
  galleryAllBack = !galleryAllBack;
  byId('gallery-flip-all').textContent = galleryAllBack ? 'ရှေ့မျက်နှာ (အဟောများ)' : 'နောက်ကျော (ရွှေဆနွင်းကွက်)';
  byId('gallery-cards').querySelectorAll('.tarot-card-scene').forEach(el => setCardFace(el, galleryAllBack));
};

sizeCardsToTallestReading();
initGalleryFilters();
