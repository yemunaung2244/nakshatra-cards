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
const cardDialog = byId('card-dialog');
const dialogTitle = byId('dialog-title');
const dialogBody = byId('dialog-body');

function show(screenId) {
  for (const id of ['selection', 'result', 'gallery']) {
    byId(id).hidden = id !== screenId;
  }
  window.scrollTo(0, 0);
}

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
            <strong aria-hidden="true">✦</strong>
            <span>နက္ခတ်ကတ် (၁၀၈)</span>
          </div>
          <button type="button" class="tarot-back-flip" data-card-action="flip">ရှေ့မျက်နှာ လှန်ကြည့်</button>
        </div>
      </div>
    </div>
  `;

  setCardFace(scene, startFlipped);
  scene.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-card-action]');
    if (!btn) return;
    if (btn.dataset.cardAction === 'flip') {
      const showBack = !scene.classList.contains('is-flipped');
      setCardFace(scene, showBack);
      scene.querySelector(showBack ? '.tarot-back-flip' : '.tarot-front [data-card-action="flip"]').focus();
    } else if (btn.dataset.cardAction === 'expand') {
      openCardDialog(cardIdx);
    }
  });
  return scene;
}

function setCardFace(scene, showBack) {
  scene.classList.toggle('is-flipped', showBack);
  scene.querySelector('.tarot-front').inert = showBack;
  scene.querySelector('.tarot-back').inert = !showBack;
}

function openCardDialog(cardIdx) {
  const card = CARDS[cardIdx];
  dialogTitle.textContent = `${card.code} · ${card.nakName} ${card.padaName}`;
  dialogBody.replaceChildren(createFullTarotCard(cardIdx, { startFlipped: false, allowExpand: false }));
  if (!cardDialog.open) cardDialog.showModal();
}

function renderDeck() {
  const order = CARDS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  const cardsPerFan = 12;
  const deck = document.createDocumentFragment();
  for (let start = 0; start < order.length; start += cardsPerFan) {
    const fan = document.createElement('div');
    fan.className = 'deck-fan';
    for (const [offset, cardIdx] of order.slice(start, start + cardsPerFan).entries()) {
      const distance = offset - (cardsPerFan - 1) / 2;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'deck-card gold-sanwin';
      button.style.setProperty('--tilt', `${distance * 2.1}deg`);
      button.style.setProperty('--drop', `${distance ** 2 * .36}px`);
      button.setAttribute('aria-label', `ကတ် ${toMyNum(start + offset + 1)} ဆွဲရန်`);
      button.onclick = () => openResult(cardIdx);
      fan.append(button);
    }
    deck.append(fan);
  }
  grid.classList.add('deck-spread');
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
  grid.classList.remove('deck-spread');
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
  card.querySelector('.tarot-back-flip').focus();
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

byId('dialog-close').onclick = () => cardDialog.close();
cardDialog.addEventListener('click', (e) => {
  if (e.target === cardDialog) cardDialog.close();
});
byId('dialog-flip').onclick = () => {
  const sc = dialogBody.querySelector('.tarot-card-scene');
  if (sc) setCardFace(sc, !sc.classList.contains('is-flipped'));
};

initGalleryFilters();
shuffle();
