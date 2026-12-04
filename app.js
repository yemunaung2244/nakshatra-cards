import { NAKSHATRAS, CARDS } from './cards-data.js';

const byId = id => document.getElementById(id);

const toMyNum = val => String(val).replace(/[0-9]/g, d => '၀၁၂၃၄၅၆၇၈၉'[Number(d)]);

function esc(str = '') {
  return String(str).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function getNak(nakIndex) {
  return NAKSHATRAS[nakIndex - 1];
}

let shuffleTimer;
let galleryAllBack = false;

// DOM refs
const grid = byId('grid');
const statusEl = byId('status');
const shuffleBtn = byId('reset');
const resultCardsEl = byId('result-cards');

function show(screenId) {
  for (const id of ['selection', 'result', 'gallery']) {
    byId(id).hidden = id !== screenId;
  }
  window.scrollTo(0, 0);
}

function createFullTarotCard(cardIdx, { startFlipped = false } = {}) {
  const card = CARDS[cardIdx];
  const nak = getNak(card.nakIndex);
  const isWhite = nak.tibetanColor === 'အဖြူရောင်';

  const scene = document.createElement('div');
  scene.className = 'tarot-card-scene';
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

        </div>
      </article>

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

  const flip = scene.querySelector('.tarot-flip');
  setCardFace(scene, startFlipped);
  flip.onclick = () => setCardFace(scene, !scene.classList.contains('is-flipped'));
  return scene;
}

function setCardFace(scene, showBack) {
  scene.classList.toggle('is-flipped', showBack);
  scene.querySelector('.tarot-front').inert = showBack;
  scene.querySelector('.tarot-back').inert = !showBack;
  scene.querySelector('.tarot-flip').setAttribute('aria-pressed', String(showBack));
}

function renderDeck() {
  const order = CARDS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  const outerCount = 64;
  const deck = document.createDocumentFragment();
  const rings = [
    { name: 'outer', cards: order.slice(0, outerCount), offset: 0 },
    { name: 'inner', cards: order.slice(outerCount), offset: outerCount },
  ];
  for (const { name, cards, offset } of rings) {
    const ring = document.createElement('div');
    ring.className = `deck-ring ${name}`;
    for (const [index, cardIdx] of cards.entries()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'deck-card gold-sanwin';
      button.style.setProperty('--angle', `${index * 360 / cards.length}deg`);
      button.setAttribute('aria-label', `ကတ် ${toMyNum(offset + index + 1)} ဆွဲရန်`);
      button.onclick = () => openResult(cardIdx);
      ring.append(button);
    }
    deck.append(ring);
  }

  const center = document.createElement('span');
  center.className = 'deck-center';
  center.setAttribute('aria-hidden', 'true');
  center.textContent = toMyNum(CARDS.length);
  deck.append(center);
  grid.classList.add('deck-wheel');
  grid.replaceChildren(deck);
  statusEl.textContent = 'မှောက်ထားတဲ့ ကတ်တွေထဲက စိတ်ကြိုက် တစ်ကတ် ဆွဲပါ။';
}

function shuffle() {
  clearTimeout(shuffleTimer);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    renderDeck();
    shuffleBtn.disabled = false;
    return;
  }
  grid.classList.remove('deck-wheel');
  grid.replaceChildren();
  shuffleBtn.disabled = true;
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
    c.style.setProperty('--delay', `${i * 20}ms`);
    stage.append(c);
  }
  grid.append(stage);

  shuffleTimer = setTimeout(() => {
    renderDeck();
    shuffleBtn.disabled = false;
  }, 1050);
}

function openResult(cardIdx) {
  const card = createFullTarotCard(cardIdx, { startFlipped: true });
  resultCardsEl.replaceChildren(card);
  show('result');
  card.querySelector('.tarot-flip').focus();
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
byId('gallery-home').onclick = () => show('selection');
byId('selection-back').onclick = () => {
  show('selection');
  shuffle();
};
shuffleBtn.onclick = shuffle;

byId('gallery-search').addEventListener('input', renderGallery);
byId('gallery-nak').addEventListener('change', renderGallery);
byId('gallery-flip-all').onclick = () => {
  galleryAllBack = !galleryAllBack;
  byId('gallery-flip-all').textContent = galleryAllBack ? 'ရှေ့မျက်နှာ (အဟောများ)' : 'နောက်ကျော (ရွှေဆနွင်းကွက်)';
  byId('gallery-cards').querySelectorAll('.tarot-card-scene').forEach(el => setCardFace(el, galleryAllBack));
};

initGalleryFilters();
shuffle();
