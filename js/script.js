'use strict';

/* =========================================================
   Kin a Rai D – script.js (Chiang Mai Restaurant Guide)
   Vanilla JavaScript (ES6+), LocalStorage, Curated Chiang Mai Dataset

   Sections:
   1. Config & state          5. Restaurants (search + filters + grid)
   2. DOM references          6. Surprise Me · 7. Daily 3-Meal Plan
   3. Helpers (DOM, safety)   8. Favorites (LocalStorage)
   4. Card components         9. Detail Modal · 10. Navigation · 11. Init
   ========================================================= */

/* ---------- 1. Config & state ---------- */

const FAVORITES_KEY = 'kinaraid:cm-favorites';
const PAGE_SIZE = 12;

const DAILY_SLOTS = [
  { key: 'breakfast', name: 'มื้อเช้า', placeholder: 'ร้านอาหารเช้ายอดฮิตในเชียงใหม่จะแสดงที่นี่' },
  { key: 'lunch', name: 'มื้อกลางวัน', placeholder: 'ร้านอร่อยมื้อกลางวันจะแสดงที่นี่' },
  { key: 'dinner', name: 'มื้อเย็น', placeholder: 'ร้านเด็ดมื้อค่ำในเชียงใหม่จะแสดงที่นี่' }
];

const HEART_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3 5 6.4 5c2 0 3.7 1.1 5.6 3.2C13.9 6.100 15.600 5 17.600 5 21 5 22.800 8.600 21.500 11.800 19.500 16.400 12 21 12 21z"/></svg>';

const RESTAURANTS = Array.isArray(window.CHIANGMAI_RESTAURANTS) ? window.CHIANGMAI_RESTAURANTS : [];
const RESTAURANT_MAP = new Map(RESTAURANTS.map((r) => [r.id, r]));

const state = {
  zone: '',
  category: '',
  priceTier: '',
  query: '',
  filteredIds: [],
  shown: 0,
  lastSurpriseId: '',
  favorites: [], // array of restaurant ids
  lastFocused: null
};

/* ---------- 2. DOM references ---------- */

const $ = (id) => document.getElementById(id);

const dom = {
  navToggle: $('nav-toggle'),
  navLinks: $('nav-links'),
  favCount: $('fav-count'),
  homeView: $('home-view'),
  favoritesView: $('favorites-view'),
  searchForm: $('search-form'),
  searchInput: $('search-input'),
  searchHint: $('search-hint'),
  surpriseBtn: $('surprise-btn'),
  heroImageWrap: $('hero-image-wrap'),
  heroCaption: $('hero-caption'),
  surpriseSection: $('surprise'),
  surpriseResult: $('surprise-result'),
  restaurantsTitle: $('restaurants-title'),
  restaurantsSubtitle: $('restaurants-subtitle'),
  clearSearchBtn: $('clear-search-btn'),
  zoneFilters: $('zone-filters'),
  categorySelect: $('category-select'),
  priceSelect: $('price-select'),
  restaurantStatus: $('restaurant-status'),
  restaurantGrid: $('restaurant-grid'),
  loadMoreBtn: $('load-more-btn'),
  dailyBtn: $('daily-btn'),
  dailyStatus: $('daily-status'),
  dailyGrid: $('daily-grid'),
  favoritesGrid: $('favorites-grid'),
  favoritesEmpty: $('favorites-empty'),
  modal: $('modal'),
  modalDialog: document.querySelector('#modal .modal__dialog'),
  modalBody: $('modal-body'),
  modalClose: $('modal-close')
};

/* ---------- 3. Helpers (DOM, formatting, safety) ---------- */

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

function formatRestaurantTitle(shop) {
  if (!shop.enName || shop.enName.toLowerCase() === shop.name.toLowerCase()) return shop.name;
  return `${shop.name} (${shop.enName})`;
}

function googleMapsUrl(shop) {
  const query = `${shop.name} ${shop.enName || ''} เชียงใหม่`.trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function createImage(src, alt) {
  if (!src) return el('div', { class: 'img-placeholder', text: 'ไม่มีรูปภาพร้าน' });
  const img = el('img', { src, alt, loading: 'lazy' });
  img.addEventListener('error', () => {
    img.replaceWith(el('div', { class: 'img-placeholder', text: alt || 'ไม่สามารถโหลดรูปภาพได้' }));
  });
  return img;
}

function createTags(shop, { fullPrice = false } = {}) {
  const tags = el('div', { class: 'tags' });
  if (shop.category) tags.append(el('span', { class: 'tag', text: shop.category }));
  if (shop.zone) tags.append(el('span', { class: 'tag tag--area', text: shop.zone }));
  const priceLabel = fullPrice && shop.priceText ? `${shop.priceTier} (${shop.priceText})` : shop.priceTier;
  if (priceLabel) tags.append(el('span', { class: 'tag tag--price', text: priceLabel }));
  return tags;
}

function randomItem(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function showStatus(container, message, { kind = 'info', actionLabel = '', onAction = null } = {}) {
  container.replaceChildren();
  container.hidden = false;
  const box = el('div', { class: `status status--${kind}` });
  box.append(el('p', { text: message }));
  if (onAction && actionLabel) {
    const button = el('button', { class: 'btn btn--ghost btn--small', type: 'button', text: actionLabel });
    button.addEventListener('click', onAction);
    box.append(button);
  }
  container.append(box);
}

function clearStatus(container) {
  container.replaceChildren();
  container.hidden = true;
}

/* ---------- 4. Card components ---------- */

function createFavoriteButton(shop, { withLabel = false } = {}) {
  const button = el('button', { class: withLabel ? 'fav-btn fav-btn--labeled' : 'fav-btn', type: 'button' });
  button.dataset.id = shop.id;
  button.innerHTML = HEART_SVG;
  if (withLabel) button.append(el('span', { class: 'fav-btn__label' }));
  button.addEventListener('click', () => toggleFavorite(shop.id));
  setFavoriteButtonState(button, isFavorite(shop.id));
  return button;
}

function setFavoriteButtonState(button, active) {
  const label = active ? 'ลบออกจากร้านโปรด' : 'บันทึกเป็นร้านโปรด';
  button.setAttribute('aria-pressed', String(active));
  button.setAttribute('aria-label', label);
  button.title = label;
  const text = button.querySelector('.fav-btn__label');
  if (text) text.textContent = active ? 'บันทึกแล้ว' : 'บันทึกเป็นร้านโปรด';
}

function createRestaurantCard(shop, { showRemove = false } = {}) {
  const title = formatRestaurantTitle(shop);
  const media = el('div', { class: 'card__media' }, createImage(shop.image, title), createFavoriteButton(shop));

  const viewButton = el('button', { class: 'btn btn--primary btn--small', type: 'button', text: 'ดูรายละเอียด' });
  viewButton.addEventListener('click', () => openRestaurantModal(shop.id));

  const mapLink = el('a', {
    class: 'btn btn--ghost btn--small',
    href: googleMapsUrl(shop),
    target: '_blank',
    rel: 'noopener noreferrer',
    text: 'แผนที่'
  });

  const actions = el('div', { class: 'card__actions' }, viewButton, mapLink);
  if (showRemove) {
    const removeButton = el('button', { class: 'btn btn--ghost btn--small', type: 'button', text: 'ลบออก' });
    removeButton.addEventListener('click', () => toggleFavorite(shop.id));
    actions.append(removeButton);
  }

  return el('article', { class: 'card' },
    media,
    el('div', { class: 'card__body' },
      el('h3', { class: 'card__title', text: title }),
      createTags(shop),
      el('p', { class: 'card__meta', text: `เปิด ${shop.hours}` }),
      actions));
}

/* ---------- 5. Restaurants (search + filters + grid) ---------- */

function matchesQuery(shop, q) {
  const fields = [
    shop.name,
    shop.enName,
    shop.zone,
    shop.category,
    shop.description,
    shop.address,
    ...(shop.signatureDishes || [])
  ];
  return fields.some((field) => String(field || '').toLowerCase().includes(q));
}

function updateHeading(total) {
  if (state.query) {
    dom.restaurantsTitle.textContent = 'ผลการค้นหาร้านในเชียงใหม่';
    dom.restaurantsSubtitle.textContent = `พบ ${total} ร้านที่ตรงกับ “${state.query}”`;
  } else {
    dom.restaurantsTitle.textContent = 'ร้านอาหารแนะนำในเชียงใหม่';
    const zone = state.zone || 'ทุกย่าน';
    const category = state.category || 'ทุกประเภท';
    const price = state.priceTier || 'ทุกราคา';
    dom.restaurantsSubtitle.textContent = `${zone} · ${category} · ${price} (${total} ร้าน)`;
  }
  dom.clearSearchBtn.hidden = !state.query;
}

function resetFiltersAndSearch() {
  state.zone = '';
  state.category = '';
  state.priceTier = '';
  state.query = '';
  dom.searchInput.value = '';
  dom.categorySelect.value = '';
  dom.priceSelect.value = '';
  updateZoneChips();
  renderRestaurants();
}

function renderRestaurants() {
  const q = state.query.toLowerCase();
  const matches = RESTAURANTS.filter((shop) => {
    if (q) return matchesQuery(shop, q);
    if (state.zone && shop.zone !== state.zone) return false;
    if (state.category && shop.category !== state.category) return false;
    if (state.priceTier && shop.priceTier !== state.priceTier) return false;
    return true;
  });

  state.filteredIds = matches.map((shop) => shop.id);
  state.shown = 0;
  dom.restaurantGrid.replaceChildren();
  clearStatus(dom.restaurantStatus);
  updateHeading(matches.length);

  if (matches.length === 0) {
    dom.loadMoreBtn.hidden = true;
    showStatus(dom.restaurantStatus,
      state.query
        ? `ไม่พบร้านอาหารสำหรับ “${state.query}” ลองค้นหาคำอื่น เช่น “ข้าวซอย”, “นิมมาน” หรือ “คาเฟ่”`
        : 'ไม่พบร้านที่ตรงกับเงื่อนไขที่เลือก ลองเปลี่ยนย่าน ประเภท หรือช่วงราคาดูนะครับ',
      { kind: 'warn', actionLabel: 'แสดงร้านทั้งหมด', onAction: resetFiltersAndSearch });
    return;
  }

  renderNextPage();
}

function renderNextPage() {
  const nextIds = state.filteredIds.slice(state.shown, state.shown + PAGE_SIZE);
  nextIds.forEach((id) => {
    const shop = RESTAURANT_MAP.get(id);
    if (shop) dom.restaurantGrid.append(createRestaurantCard(shop));
  });
  state.shown += nextIds.length;
  dom.loadMoreBtn.hidden = state.shown >= state.filteredIds.length;
}

function handleSearchSubmit(event) {
  event.preventDefault();
  const query = dom.searchInput.value.trim();
  if (!query) {
    dom.searchHint.textContent = 'กรุณาพิมพ์ชื่อร้าน ย่าน หรือเมนูที่อยากทานก่อน เช่น “ข้าวซอย” หรือ “นิมมาน”';
    dom.searchHint.hidden = false;
    dom.searchInput.focus();
    return;
  }
  dom.searchHint.hidden = true;
  state.query = query;
  updateZoneChips();
  renderRestaurants();
  document.getElementById('restaurants').scrollIntoView();
}

function clearSearch() {
  state.query = '';
  dom.searchInput.value = '';
  updateZoneChips();
  renderRestaurants();
}

function renderFilters() {
  const zones = [...new Set(RESTAURANTS.map((r) => r.zone))];
  const makeChip = (label, value) => {
    const chip = el('button', { class: 'chip', type: 'button', text: label });
    chip.dataset.zone = value;
    chip.addEventListener('click', () => {
      state.zone = value;
      state.query = '';
      dom.searchInput.value = '';
      updateZoneChips();
      renderRestaurants();
    });
    return chip;
  };
  if (dom.zoneFilters) {
    dom.zoneFilters.replaceChildren(makeChip('ทั้งหมด', ''), ...zones.map((z) => makeChip(z, z)));
    updateZoneChips();
  }

  const categories = [...new Set(RESTAURANTS.map((r) => r.category))];
  dom.categorySelect.append(...categories.map((c) => el('option', { value: c, text: c })));
}

function updateZoneChips() {
  if (!dom.zoneFilters) return;
  dom.zoneFilters.querySelectorAll('.chip').forEach((chip) => {
    const active = !state.query && chip.dataset.zone === state.zone;
    chip.setAttribute('aria-pressed', String(active));
  });
}

/* ---------- 6. Surprise Me ---------- */

function createFeaturedCard(shop) {
  const title = formatRestaurantTitle(shop);
  const viewButton = el('button', { class: 'btn btn--primary', type: 'button', text: 'ดูรายละเอียด' });
  viewButton.addEventListener('click', () => openRestaurantModal(shop.id));

  const mapLink = el('a', {
    class: 'btn btn--ghost',
    href: googleMapsUrl(shop),
    target: '_blank',
    rel: 'noopener noreferrer',
    text: 'เปิด Google Maps'
  });

  const againButton = el('button', { class: 'btn btn--ghost', type: 'button', text: 'สุ่มร้านอื่นอีก' });
  againButton.addEventListener('click', handleSurprise);

  const dishes = shop.signatureDishes && shop.signatureDishes.length
    ? `เมนูแนะนำ: ${shop.signatureDishes.slice(0, 3).join(' · ')}`
    : '';

  return el('article', { class: 'featured' },
    el('div', { class: 'featured__media' }, createImage(shop.image, title)),
    el('div', { class: 'featured__body' },
      el('p', { class: 'featured__label', text: 'ร้านแนะนำสำหรับคุณวันนี้' }),
      el('h3', { class: 'featured__title', text: title }),
      createTags(shop, { fullPrice: true }),
      el('p', { class: 'featured__excerpt', text: `${shop.description}${dishes ? ` (${dishes})` : ''}` }),
      el('div', { class: 'featured__actions' }, viewButton, createFavoriteButton(shop, { withLabel: true }), mapLink, againButton)));
}

function handleSurprise() {
  if (RESTAURANTS.length === 0) return;
  const pool = RESTAURANTS.length > 1
    ? RESTAURANTS.filter((r) => r.id !== state.lastSurpriseId)
    : RESTAURANTS;
  const pick = randomItem(pool);
  state.lastSurpriseId = pick.id;
  dom.surpriseSection.hidden = false;
  dom.surpriseResult.replaceChildren(createFeaturedCard(pick));
  dom.surpriseSection.scrollIntoView({ block: 'center' });
}

function loadHeroImage() {
  if (RESTAURANTS.length === 0) return;
  const pick = randomItem(RESTAURANTS);
  const title = formatRestaurantTitle(pick);
  const img = el('img', { src: pick.image, alt: title });

  const showCaption = () => {
    const button = el('button', { type: 'button', text: `ร้านแนะนำ: ${pick.name} · ${pick.zone}` });
    button.addEventListener('click', () => openRestaurantModal(pick.id));
    dom.heroCaption.replaceChildren(button);
    dom.heroCaption.hidden = false;
  };

  img.addEventListener('load', () => {
    dom.heroImageWrap.replaceChildren(img);
    showCaption();
  });
  if (img.complete && img.naturalWidth > 0) {
    dom.heroImageWrap.replaceChildren(img);
    showCaption();
  }
}

/* ---------- 7. Daily 3-Meal Plan ---------- */

function renderDailySlots(meals = []) {
  const slots = DAILY_SLOTS.map((slot, index) => {
    const content = meals[index]
      ? createRestaurantCard(meals[index])
      : el('div', { class: 'card card--placeholder' }, el('p', { text: slot.placeholder }));
    return el('div', { class: 'daily-slot' }, el('h3', { class: 'daily-slot__label', text: slot.name }), content);
  });
  dom.dailyGrid.replaceChildren(...slots);
}

function generateDailyMeals() {
  clearStatus(dom.dailyStatus);
  const usedIds = new Set();
  const picks = DAILY_SLOTS.map((slot) => {
    const unused = RESTAURANTS.filter((r) => !usedIds.has(r.id));
    const slotCandidates = unused.filter((r) => Array.isArray(r.slots) && r.slots.includes(slot.key));
    const chosen = randomItem(slotCandidates.length > 0 ? slotCandidates : unused);
    if (chosen) usedIds.add(chosen.id);
    return chosen;
  }).filter(Boolean);

  renderDailySlots(picks);
}

/* ---------- 8. Favorites (LocalStorage) ---------- */

function loadFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(FAVORITES_KEY));
    if (!Array.isArray(saved)) return [];
    const seen = new Set();
    return saved.filter((id) => {
      const valid = typeof id === 'string' && RESTAURANT_MAP.has(id) && !seen.has(id);
      if (valid) seen.add(id);
      return valid;
    });
  } catch (error) {
    return [];
  }
}

function saveFavorites() {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(state.favorites));
  } catch (error) {
    // Ignore storage quota or disabled storage errors
  }
}

const isFavorite = (id) => state.favorites.includes(id);

function toggleFavorite(id) {
  if (!RESTAURANT_MAP.has(id)) return;
  state.favorites = isFavorite(id)
    ? state.favorites.filter((favId) => favId !== id)
    : [...state.favorites, id];
  saveFavorites();
  updateFavoriteUI();
}

function updateFavoriteUI() {
  const count = state.favorites.length;
  dom.favCount.textContent = String(count);
  dom.favCount.setAttribute('aria-label', `${count} ร้านโปรด`);
  document.querySelectorAll('.fav-btn').forEach((button) => setFavoriteButtonState(button, isFavorite(button.dataset.id)));
  renderFavorites();
}

function renderFavorites() {
  const shops = state.favorites.map((id) => RESTAURANT_MAP.get(id)).filter(Boolean);
  dom.favoritesEmpty.hidden = shops.length > 0;
  dom.favoritesGrid.replaceChildren(...shops.map((shop) => createRestaurantCard(shop, { showRemove: true })));
}

/* ---------- 9. Detail Modal ---------- */

function renderRestaurantDetail(shop) {
  const title = formatRestaurantTitle(shop);
  const infoList = el('ul', { class: 'ingredients' },
    el('li', {}, el('span', { text: 'ย่าน' }), el('span', { class: 'measure', text: shop.zone })),
    el('li', {}, el('span', { text: 'เวลาเปิด-ปิด' }), el('span', { class: 'measure', text: shop.hours })),
    el('li', {}, el('span', { text: 'ช่วงราคา' }), el('span', { class: 'measure', text: `${shop.priceTier} (${shop.priceText})` })),
    el('li', {}, el('span', { text: 'ที่ตั้ง' }), el('span', { class: 'measure', text: shop.address }))
  );

  const dishes = shop.signatureDishes && shop.signatureDishes.length
    ? el('ol', { class: 'steps' }, ...shop.signatureDishes.map((dish) => el('li', { text: dish })))
    : el('p', { class: 'muted', text: 'ไม่มีข้อมูลเมนูแนะนำ' });

  const links = el('div', { class: 'recipe__links' },
    createFavoriteButton(shop, { withLabel: true }),
    el('a', {
      class: 'btn btn--primary btn--small',
      href: googleMapsUrl(shop),
      target: '_blank',
      rel: 'noopener noreferrer',
      text: 'เปิดใน Google Maps'
    })
  );

  return el('article', { class: 'recipe' },
    el('div', { class: 'recipe__hero' },
      el('div', { class: 'recipe__image' }, createImage(shop.image, title)),
      el('div', { class: 'recipe__info' },
        el('h2', { text: title }),
        createTags(shop, { fullPrice: true }),
        el('p', { class: 'muted', text: shop.description }),
        links)),
    el('div', { class: 'recipe__content' },
      el('section', {}, el('h3', { text: 'ข้อมูลร้าน' }), infoList),
      el('section', {}, el('h3', { text: 'เมนูแนะนำที่ไม่ควรพลาด' }), dishes),
      shop.tip
        ? el('div', { class: 'recipe__video' }, el('p', { class: 'tip-box', text: `ทิปส์: ${shop.tip}` }))
        : '',
      shop.photoCredit
        ? el('div', { class: 'recipe__video' }, el('p', { class: 'muted', text: `ภาพถ่ายจริงของร้าน · เครดิต: ${shop.photoCredit}` }))
        : ''));
}

function openRestaurantModal(id) {
  const shop = RESTAURANT_MAP.get(id);
  if (!shop) return;
  if (dom.modal.hidden) state.lastFocused = document.activeElement;
  dom.modal.hidden = false;
  document.body.classList.add('modal-open');
  dom.modalDialog.scrollTop = 0;
  dom.modalBody.replaceChildren(renderRestaurantDetail(shop));
  dom.modalClose.focus();
}

function closeModal() {
  dom.modal.hidden = true;
  document.body.classList.remove('modal-open');
  if (state.lastFocused && document.contains(state.lastFocused)) state.lastFocused.focus();
}

function trapFocus(event) {
  const focusable = dom.modal.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])');
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

/* ---------- 10. Navigation ---------- */

function handleRoute() {
  const hash = window.location.hash || '#home';
  const showFavorites = hash === '#favorites';
  dom.homeView.hidden = showFavorites;
  dom.favoritesView.hidden = !showFavorites;

  document.querySelectorAll('[data-nav]').forEach((link) => {
    link.classList.toggle('is-active', link.getAttribute('href') === hash);
  });
  dom.navLinks.classList.remove('is-open');
  dom.navToggle.setAttribute('aria-expanded', 'false');

  if (showFavorites) {
    window.scrollTo(0, 0);
  } else {
    const target = document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView();
  }
}

/* ---------- 11. Init ---------- */

function bindEvents() {
  dom.searchForm.addEventListener('submit', handleSearchSubmit);
  dom.clearSearchBtn.addEventListener('click', clearSearch);
  dom.surpriseBtn.addEventListener('click', handleSurprise);
  dom.dailyBtn.addEventListener('click', generateDailyMeals);
  dom.loadMoreBtn.addEventListener('click', renderNextPage);

  const onSelectFilterChange = () => {
    state.category = dom.categorySelect.value;
    state.priceTier = dom.priceSelect.value;
    state.query = '';
    dom.searchInput.value = '';
    updateZoneChips();
    renderRestaurants();
  };
  dom.categorySelect.addEventListener('change', onSelectFilterChange);
  dom.priceSelect.addEventListener('change', onSelectFilterChange);

  dom.navToggle.addEventListener('click', () => {
    const open = dom.navLinks.classList.toggle('is-open');
    dom.navToggle.setAttribute('aria-expanded', String(open));
  });

  dom.navLinks.addEventListener('click', (event) => {
    if (event.target.closest('a')) {
      dom.navLinks.classList.remove('is-open');
      dom.navToggle.setAttribute('aria-expanded', 'false');
    }
  });

  dom.modalClose.addEventListener('click', closeModal);
  dom.modal.addEventListener('click', (event) => { if (event.target === dom.modal) closeModal(); });
  document.addEventListener('keydown', (event) => {
    if (dom.modal.hidden) return;
    if (event.key === 'Escape') closeModal();
    if (event.key === 'Tab') trapFocus(event);
  });

  window.addEventListener('hashchange', handleRoute);

  window.addEventListener('storage', (event) => {
    if (event.key === FAVORITES_KEY) {
      state.favorites = loadFavorites();
      updateFavoriteUI();
    }
  });
}

function init() {
  state.favorites = loadFavorites();
  bindEvents();
  renderFilters();
  renderDailySlots();
  updateFavoriteUI();
  handleRoute();
  renderRestaurants();
  loadHeroImage();
}

init();
