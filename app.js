import { BOOK_INTRO, BOOK_OUTRO, NAKSHATRAS, CARDS } from './cards-data.js';

const STORAGE_KEY = 'minastro_nakshatra_cards_saved_v1';
const MY_DIGITS = ['၀', '၁', '၂', '၃', '၄', '၅', '၆', '၇', '၈', '၉'];
const SPREAD_LABELS_3 = ['ပထမကတ် · အတိတ် / အခြေခံ', 'ဒုတိယကတ် · ပစ္စုပ္ပန် / လက်ရှိ', 'တတိယကတ် · အနာဂတ် / ရလဒ်'];

function toMyNum(n) {
  return String(n).replace(/\d/g, d => MY_DIGITS[Number(d)]);
}

function getNak(nakIndex) {
  return NAKSHATRAS[nakIndex - 1];
}

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

// State
let activeTab = 'draw';
let spreadMode = '1'; // '1' | '3' | 'number'
let shuffledDeck = [];
let pickedIndices = [];
let drawnCards = [];
let drawnFlipped = false;
let galleryAllBack = false;
let modalCardSerial = 1;

// DOM refs
const tabs = [...document.querySelectorAll('.mode-tabs a')];
const panels = {
  draw: document.getElementById('panel-draw'),
  deck: document.getElementById('panel-deck'),
  saved: document.getElementById('panel-saved'),
  guide: document.getElementById('panel-guide'),
};

const spreadBtns = [...document.querySelectorAll('.spread-btn')];
const questionInput = document.getElementById('question-input');
const numberPickWrap = document.getElementById('number-pick-wrap');
const numberPickInput = document.getElementById('number-pick-input');
const numberPickBtn = document.getElementById('number-pick-btn');
const shuffleBtn = document.getElementById('shuffle-btn');
const autoDrawBtn = document.getElementById('auto-draw-btn');
const resetDrawBtn = document.getElementById('reset-draw-btn');
const quickRandomBtn = document.getElementById('quick-random-btn');
const printCardsBtn = document.getElementById('print-cards-btn');

const fanSection = document.getElementById('fan-section');
const tarotFan = document.getElementById('tarot-fan');
const drawInstruction = document.getElementById('draw-instruction');
const drawProgress = document.getElementById('draw-progress');

const drawnResultWrap = document.getElementById('drawn-result-wrap');
const drawnResultTitle = document.getElementById('drawn-result-title');
const drawnCardsGrid = document.getElementById('drawn-cards-grid');
const drawFeedback = document.getElementById('draw-feedback');
const flipDrawnBtn = document.getElementById('flip-drawn-btn');
const copyReadingBtn = document.getElementById('copy-reading-btn');
const saveReadingBtn = document.getElementById('save-reading-btn');

const deckSearch = document.getElementById('deck-search');
const filterNak = document.getElementById('filter-nak');
const filterPada = document.getElementById('filter-pada');
const filterTibetan = document.getElementById('filter-tibetan');
const deckCount = document.getElementById('deck-count');
const deckGrid = document.getElementById('deck-grid');
const toggleAllSidesBtn = document.getElementById('toggle-all-sides-btn');
const clearFiltersBtn = document.getElementById('clear-filters-btn');

const savedCountBadge = document.getElementById('saved-count-badge');
const savedEmpty = document.getElementById('saved-empty');
const savedList = document.getElementById('saved-list');
const clearSavedBtn = document.getElementById('clear-saved-btn');

const cardModal = document.getElementById('card-modal');
const modalCardCode = document.getElementById('modal-card-code');
const modalCardTitle = document.getElementById('modal-card-title');
const modalBody = document.getElementById('modal-body');
const modalCloseBtn = document.getElementById('modal-close-btn');
const modalPrevBtn = document.getElementById('modal-prev-btn');
const modalFlipBtn = document.getElementById('modal-flip-btn');
const modalNextBtn = document.getElementById('modal-next-btn');

// Build a single 3D Tarot Card element
function createTarotCardElement(card, { fullText = false, startFlipped = false, showActions = true } = {}) {
  const nak = getNak(card.nakIndex);
  const isWhiteBorder = nak.tibetanColor === 'အဖြူရောင်';

  const scene = document.createElement('div');
  scene.className = 'tcard-scene' + (startFlipped ? ' is-flipped' : '');
  scene.dataset.serial = String(card.serial);

  const clampClass = fullText ? '' : ' tcard-clamp';

  scene.innerHTML = `
    <div class="tcard-inner">
      <article class="tcard-face tcard-front${isWhiteBorder ? ' is-white-border' : ''}"
        style="--tibetan-border:${nak.tibetanStyle.hex}; --tibetan-accent:${nak.tibetanStyle.accent}; --benefic-bg:${nak.bgStyle.bg};">
        <div class="tcard-canvas">
          <div class="tcard-head">
            <span class="tcard-code-pill">${escapeHtml(card.code)}</span>
            <span class="tcard-serial">ကတ် #${escapeHtml(card.serialMy)}</span>
          </div>

          <div class="tcard-title-block">
            <h3 class="tcard-nak-name">${escapeHtml(card.nakName)}</h3>
            <span class="tcard-pada-name">${escapeHtml(card.padaName)}</span>
          </div>

          <div class="tcard-box tcard-box-pada">
            <span class="tcard-box-label">✦ ${escapeHtml(card.padaName)} အဟော</span>
            <p>${escapeHtml(card.padaText)}</p>
          </div>

          <div class="tcard-box">
            <span class="tcard-box-label">နက္ခတ်အထွေထွေ အဟော</span>
            <p class="${clampClass}">${escapeHtml(nak.general)}</p>
          </div>

          <div class="tcard-box tcard-box-yatra">
            <span class="tcard-box-label">တန်တြယတြာ</span>
            <p class="${clampClass}">${escapeHtml(nak.tantraYatra)}</p>
          </div>

          <div class="tcard-colors-bar">
            <span class="color-chip" title="အောက်ခံရောင် — နက္ခတ်ကောင်းကျိုးရစေသောအရောင်">
              <span class="color-dot" style="background:${nak.bgStyle.swatch};"></span>
              အောက်ခံ − ${escapeHtml(nak.beneficColor)}
            </span>
            <span class="color-chip" title="ဘေးဘောင်ကွက် — တိဗက်မူ">
              <span class="color-dot" style="background:${nak.tibetanStyle.ring};"></span>
              တိဗက်မူ − ${escapeHtml(nak.tibetanColor)}
            </span>
          </div>

          ${showActions ? `
          <div class="tcard-actions">
            <button type="button" class="tcard-btn tcard-btn-primary" data-action="detail">အသေးစိတ်ဖတ်ရန်</button>
            <button type="button" class="tcard-btn" data-action="flip">နောက်ကျောကြည့်</button>
          </div>` : ''}
        </div>
      </article>

      <div class="tcard-face tcard-back gold-sanwin-pattern" aria-label="နက္ခတ်ကတ် နောက်ကျော (ရွှေရောင် ဆနွင်းအကွက်)">
        <div class="tcard-back-frame">
          <div class="tcard-back-medallion">
            <strong>${escapeHtml(card.code)}</strong>
            <span>နက္ခတ်ကတ် (၁၀၈)</span>
          </div>
          <button type="button" class="tcard-back-flip-btn" data-action="flip">ရှေ့မျက်နှာ လှန်ကြည့်ရန်</button>
        </div>
      </div>
    </div>
  `;

  scene.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    if (btn.dataset.action === 'flip') {
      scene.classList.toggle('is-flipped');
    } else if (btn.dataset.action === 'detail') {
      openCardModal(card.serial);
    }
  });

  return scene;
}

// Fisher-Yates shuffle
function shuffleCards() {
  const copy = [...CARDS];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function requiredCount() {
  return spreadMode === '3' ? 3 : 1;
}

function updateDrawStatus() {
  const need = requiredCount();
  const got = drawnCards.length;
  drawProgress.textContent = `${toMyNum(got)} / ${toMyNum(need)} ကတ်`;
  if (spreadMode === 'number') {
    drawInstruction.textContent = '၁ မှ ၁၀၈ အတွင်း ကြိုက်ရာဂဏန်း ထည့်သွင်း၍ ကတ်ဖွင့်နိုင်ပါသည်';
  } else if (got >= need) {
    drawInstruction.textContent = 'ကတ်ဆွဲယူမှု ပြီးဆုံးပါပြီ — အောက်တွင် အဟောနှင့် တန်တြယတြာကို ဖတ်ရှုနိုင်ပါသည်';
  } else {
    drawInstruction.textContent = `အောက်ပါ မှောက်ထားသော ကတ်များထဲမှ နှစ်သက်ရာ ${toMyNum(need - got)} ကတ်ကို နှိပ်၍ ဆွဲယူပါ`;
  }
}

function renderTarotFan(animate = false) {
  tarotFan.replaceChildren();
  // Show a crisp selectable deck of 27 fanned cards drawn from the shuffled 108 deck
  const displayCount = 27;
  for (let i = 0; i < displayCount; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'fan-card gold-sanwin-pattern' + (animate ? ' is-shuffling' : '');
    btn.setAttribute('aria-label', `နက္ခတ်ကတ် ${toMyNum(i + 1)} ဆွဲယူရန်`);
    if (pickedIndices.includes(i)) {
      btn.classList.add('is-picked');
      btn.disabled = true;
    }
    btn.innerHTML = `<span class="fan-card-center">✦ ${toMyNum(i + 1)}</span>`;
    btn.addEventListener('click', () => pickFromFan(i));
    tarotFan.append(btn);
  }
  updateDrawStatus();
}

function pickFromFan(fanIdx) {
  if (pickedIndices.includes(fanIdx)) return;
  if (drawnCards.length >= requiredCount()) return;
  pickedIndices.push(fanIdx);
  drawnCards.push(shuffledDeck[fanIdx]);
  renderTarotFan(false);
  renderDrawnResults();
}

function renderDrawnResults() {
  if (!drawnCards.length) {
    drawnResultWrap.hidden = true;
    return;
  }
  drawnResultWrap.hidden = false;
  drawnFlipped = false;
  drawFeedback.textContent = '';

  const q = questionInput.value.trim();
  drawnResultTitle.textContent = q ? `“${q}” အတွက် နက္ခတ်ကတ်အဟော` : 'ဆွဲယူရရှိသော နက္ခတ်ကတ်အဟော';

  drawnCardsGrid.replaceChildren();
  drawnCards.forEach((card, idx) => {
    const slot = document.createElement('div');
    slot.className = 'spread-slot';
    if (drawnCards.length === 3) {
      const lbl = document.createElement('span');
      lbl.className = 'spread-slot-label';
      lbl.textContent = SPREAD_LABELS_3[idx];
      slot.append(lbl);
    }
    slot.append(createTarotCardElement(card, { fullText: true, startFlipped: false }));
    drawnCardsGrid.append(slot);
  });

  if (drawnCards.length >= requiredCount()) {
    drawnResultWrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function resetDraw(doShuffle = true) {
  if (doShuffle) shuffledDeck = shuffleCards();
  pickedIndices = [];
  drawnCards = [];
  drawFeedback.textContent = '';
  drawnResultWrap.hidden = true;
  renderTarotFan(doShuffle);
}

function setSpreadMode(mode) {
  spreadMode = mode;
  spreadBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.spread === mode)));
  const isNum = mode === 'number';
  numberPickWrap.hidden = !isNum;
  fanSection.hidden = isNum;
  resetDraw(true);
}

// Auto-draw
function handleAutoDraw() {
  if (spreadMode === 'number') {
    const randomNum = Math.floor(Math.random() * 108) + 1;
    numberPickInput.value = String(randomNum);
    openByNumber(randomNum);
    return;
  }
  resetDraw(true);
  const need = requiredCount();
  for (let i = 0; i < need; i++) {
    pickedIndices.push(i);
    drawnCards.push(shuffledDeck[i]);
  }
  renderTarotFan(false);
  renderDrawnResults();
}

function openByNumber(num) {
  const n = Number(num);
  if (!Number.isInteger(n) || n < 1 || n > 108) {
    drawFeedback.textContent = '၁ မှ ၁၀၈ အတွင်း ဂဏန်းတစ်ခု ထည့်သွင်းပေးပါ။';
    drawnResultWrap.hidden = false;
    return;
  }
  drawnCards = [CARDS[n - 1]];
  renderDrawnResults();
}

// Gallery (All 108 Cards)
function populateNakFilter() {
  for (const nak of NAKSHATRAS) {
    const opt = document.createElement('option');
    opt.value = String(nak.index);
    opt.textContent = `${nak.indexMy}။ ${nak.fullName} (${nak.tibetanColor})`;
    filterNak.append(opt);
  }
}

function renderGallery() {
  const q = deckSearch.value.trim().toLowerCase();
  const nakVal = filterNak.value;
  const padaVal = filterPada.value;
  const tibVal = filterTibetan.value;

  const filtered = CARDS.filter(card => {
    const nak = getNak(card.nakIndex);
    if (nakVal !== 'all' && String(card.nakIndex) !== nakVal) return false;
    if (padaVal !== 'all' && String(card.padaIndex) !== padaVal) return false;
    if (tibVal !== 'all' && nak.tibetanColor !== tibVal) return false;
    if (q) {
      const hay = [
        card.code, card.codeEn, card.serialMy, String(card.serial),
        card.nakName, card.padaName, card.padaText,
        nak.general, nak.tantraYatra, nak.beneficColor, nak.tibetanColor,
      ].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  deckCount.textContent = `ပြသထားသော ကတ် − ${toMyNum(filtered.length)} / ၁၀၈ ကတ်`;
  deckGrid.replaceChildren();
  const frag = document.createDocumentFragment();
  for (const card of filtered) {
    frag.append(createTarotCardElement(card, { fullText: false, startFlipped: galleryAllBack }));
  }
  deckGrid.append(frag);
}

// Modal Detail View
function openCardModal(serial) {
  modalCardSerial = Math.max(1, Math.min(108, serial));
  const card = CARDS[modalCardSerial - 1];
  const nak = getNak(card.nakIndex);

  modalCardCode.textContent = card.code;
  modalCardTitle.textContent = `${card.nakName} ${card.padaName} (ကတ် #${card.serialMy})`;

  modalBody.replaceChildren();
  const cardEl = createTarotCardElement(card, { fullText: true, startFlipped: false, showActions: false });
  modalBody.append(cardEl);

  const extra = document.createElement('details');
  extra.className = 'modal-extra-details';
  extra.open = true;
  extra.innerHTML = `
    <summary>MinAstro မှ နက္ခတ်အချက်အလက်အပြည့်အစုံ</summary>
    <dl class="modal-meta-list">
      <div><dt>အောက်ခံရောင် (နက္ခတ်ကောင်းကျိုးရစေသောအရောင်)</dt><dd>${escapeHtml(nak.beneficColor)}</dd></div>
      <div><dt>ဘေးဘောင်ကွက်အရောင် (တိဗက်မူ)</dt><dd>${escapeHtml(nak.tibetanColor)}</dd></div>
      <div><dt>စိုးမိုးသောအရောင် / စွမ်းအင်ရှိရာအရောင်</dt><dd>${escapeHtml(nak.rulingColor)} · ${escapeHtml(nak.powerColor)}</dd></div>
      <div><dt>နက္ခတ်၏ နတ်</dt><dd>${escapeHtml(nak.deity)}</dd></div>
      <div><dt>နက္ခတ်၏ ဆန္ဒ</dt><dd>${escapeHtml(nak.desire)}</dd></div>
      <div><dt>ပုံသဏ္ဌာန်</dt><dd>${escapeHtml(nak.shape)}</dd></div>
      <div><dt>အကျိုးပေးဂဏန်း နှင့် ရတနာ</dt><dd>ဂဏန်း − ${escapeHtml(nak.luckyNumber)} | ရတနာ − ${escapeHtml(nak.gem)}</dd></div>
      <div><dt>စွမ်းအင်ရှိရာ အရပ် · ဂဏန်း · နေ့ (အခန်း ၃၅)</dt><dd>အရပ် − ${escapeHtml(nak.powerDirection)} | ဂဏန်း − ${escapeHtml(nak.powerNumbers)} | နေ့ − ${escapeHtml(nak.powerDays)}</dd></div>
      ${nak.extraNote ? `<div><dt>ကျမ်းပါ အထူးမှတ်ချက်</dt><dd>${escapeHtml(nak.extraNote)}</dd></div>` : ''}
    </dl>
  `;
  modalBody.append(extra);

  if (!cardModal.open) cardModal.showModal();
  modalBody.scrollTop = 0;
}

// Saved Readings (localStorage)
function loadSaved() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveSaved(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  renderSavedList();
}

function handleSaveReading() {
  if (!drawnCards.length) return;
  const items = loadSaved();
  const entry = {
    id: Date.now(),
    date: new Date().toLocaleString('my-MM', { dateStyle: 'medium', timeStyle: 'short' }),
    question: questionInput.value.trim(),
    spread: spreadMode,
    serials: drawnCards.map(c => c.serial),
  };
  items.unshift(entry);
  saveSaved(items.slice(0, 100));
  drawFeedback.textContent = 'မှတ်တမ်းထဲသို့ သိမ်းဆည်းပြီးပါပြီ။';
}

function renderSavedList() {
  const items = loadSaved();
  savedCountBadge.textContent = toMyNum(items.length);
  savedEmpty.hidden = items.length > 0;
  savedList.replaceChildren();

  for (const item of items) {
    const card = document.createElement('article');
    card.className = 'saved-card';
    const chipsHtml = item.serials.map(s => {
      const c = CARDS[s - 1];
      return `<button type="button" class="saved-card-chip" data-open-serial="${s}">${escapeHtml(c.code)} · ${escapeHtml(c.nakName)} ${escapeHtml(c.padaName)}</button>`;
    }).join('');
    card.innerHTML = `
      <div class="saved-card-head">
        <div>
          <strong>${escapeHtml(item.question || 'နက္ခတ်ကတ် ဟောပြောချက်')}</strong>
          <p class="hint">${escapeHtml(item.date)}</p>
        </div>
        <button type="button" class="saved-delete-btn" data-delete-id="${item.id}">ဖျက်ရန်</button>
      </div>
      <div class="saved-card-chips">${chipsHtml}</div>
    `;
    card.addEventListener('click', (e) => {
      const openBtn = e.target.closest('[data-open-serial]');
      if (openBtn) {
        openCardModal(Number(openBtn.dataset.openSerial));
        return;
      }
      const delBtn = e.target.closest('[data-delete-id]');
      if (delBtn) {
        const id = Number(delBtn.dataset.deleteId);
        saveSaved(loadSaved().filter(x => x.id !== id));
      }
    });
    savedList.append(card);
  }
}

async function handleCopyReading() {
  if (!drawnCards.length) return;
  const lines = [];
  const q = questionInput.value.trim();
  if (q) lines.push(`မေးခွန်း − ${q}`, '');
  drawnCards.forEach((c, idx) => {
    const nak = getNak(c.nakIndex);
    if (drawnCards.length === 3) lines.push(`[${SPREAD_LABELS_3[idx]}]`);
    lines.push(`${c.code} · ${c.nakName} ${c.padaName} (ကတ် #${c.serialMy})`);
    lines.push(`ပါဒ်အဟော − ${c.padaText}`);
    lines.push(`နက္ခတ်အထွေထွေ − ${nak.general}`);
    lines.push(`တန်တြယတြာ − ${nak.tantraYatra}`);
    lines.push(`အောက်ခံရောင် − ${nak.beneficColor} | တိဗက်မူ ဘေးဘောင် − ${nak.tibetanColor}`);
    lines.push('');
  });
  try {
    await navigator.clipboard.writeText(lines.join('\n').trim());
    drawFeedback.textContent = 'ဟောပြောချက်ကို ကူးယူပြီးပါပြီ။';
  } catch {
    drawFeedback.textContent = 'ကူးယူ၍ မရပါ — စာသားကို ကိုယ်တိုင်ရွေးချယ်ကူးယူနိုင်ပါသည်။';
  }
}

// Guide content
function renderGuide() {
  document.getElementById('guide-intro').textContent = BOOK_INTRO;
  document.getElementById('guide-outro').textContent = BOOK_OUTRO;
  const notes = NAKSHATRAS
    .filter(n => n.extraNote)
    .map(n => `【 ${n.indexMy}။ ${n.fullName} 】\n${n.extraNote}`)
    .join('\n\n');
  document.getElementById('guide-special-notes').textContent = notes;
}

// Navigation
function switchTab(tabName) {
  if (!panels[tabName]) tabName = 'draw';
  activeTab = tabName;
  tabs.forEach(a => a.setAttribute('aria-current', a.dataset.tab === tabName ? 'page' : 'false'));
  Object.entries(panels).forEach(([k, el]) => { el.hidden = k !== tabName; });
  if (tabName === 'deck' && !deckGrid.childElementCount) renderGallery();
}

// Event bindings
tabs.forEach(a => {
  a.addEventListener('click', (e) => {
    e.preventDefault();
    const tab = a.dataset.tab;
    history.replaceState(null, '', '#' + tab);
    switchTab(tab);
  });
});

spreadBtns.forEach(btn => {
  btn.addEventListener('click', () => setSpreadMode(btn.dataset.spread));
});

shuffleBtn.addEventListener('click', () => resetDraw(true));
autoDrawBtn.addEventListener('click', handleAutoDraw);
resetDrawBtn.addEventListener('click', () => resetDraw(true));
quickRandomBtn.addEventListener('click', () => {
  switchTab('draw');
  setSpreadMode('1');
  handleAutoDraw();
});
printCardsBtn.addEventListener('click', () => {
  if (activeTab === 'draw' && !drawnCards.length) {
    switchTab('deck');
  }
  window.print();
});

numberPickBtn.addEventListener('click', () => openByNumber(numberPickInput.value));
numberPickInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    openByNumber(numberPickInput.value);
  }
});

flipDrawnBtn.addEventListener('click', () => {
  drawnFlipped = !drawnFlipped;
  drawnCardsGrid.querySelectorAll('.tcard-scene').forEach(el => el.classList.toggle('is-flipped', drawnFlipped));
});
copyReadingBtn.addEventListener('click', handleCopyReading);
saveReadingBtn.addEventListener('click', handleSaveReading);

deckSearch.addEventListener('input', renderGallery);
filterNak.addEventListener('change', renderGallery);
filterPada.addEventListener('change', renderGallery);
filterTibetan.addEventListener('change', renderGallery);
toggleAllSidesBtn.addEventListener('click', () => {
  galleryAllBack = !galleryAllBack;
  toggleAllSidesBtn.setAttribute('aria-pressed', String(galleryAllBack));
  toggleAllSidesBtn.textContent = galleryAllBack
    ? 'ရှေ့မျက်နှာ (အဟောများ) ကြည့်ရန်'
    : 'နောက်ကျော (ရွှေဆနွင်းကွက်) ကြည့်ရန်';
  deckGrid.querySelectorAll('.tcard-scene').forEach(el => el.classList.toggle('is-flipped', galleryAllBack));
});
clearFiltersBtn.addEventListener('click', () => {
  deckSearch.value = '';
  filterNak.value = 'all';
  filterPada.value = 'all';
  filterTibetan.value = 'all';
  renderGallery();
});

clearSavedBtn.addEventListener('click', () => {
  if (loadSaved().length) saveSaved([]);
});

modalCloseBtn.addEventListener('click', () => cardModal.close());
cardModal.addEventListener('click', (e) => {
  if (e.target === cardModal) cardModal.close();
});
modalPrevBtn.addEventListener('click', () => openCardModal(modalCardSerial > 1 ? modalCardSerial - 1 : 108));
modalNextBtn.addEventListener('click', () => openCardModal(modalCardSerial < 108 ? modalCardSerial + 1 : 1));
modalFlipBtn.addEventListener('click', () => {
  const sc = modalBody.querySelector('.tcard-scene');
  if (sc) sc.classList.toggle('is-flipped');
});

// Init
populateNakFilter();
renderGuide();
renderSavedList();
shuffledDeck = shuffleCards();
renderTarotFan(false);

const initialHash = location.hash.replace('#', '');
switchTab(panels[initialHash] ? initialHash : 'draw');
