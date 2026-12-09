'use strict';

/* =========================================================
   Kin a Rai D – script.js
   Vanilla JavaScript (ES6+), Fetch API, TheMealDB, LocalStorage

   Sections:
   1. Config, dictionaries & state  7. Recipes (search + filters + grid)
   2. DOM references                8. Surprise Me
   3. TheMealDB API                 9. Daily Meal Suggestion
   4. Thai translation & search    10. Favorites (LocalStorage)
   5. Helpers (DOM, safety)        11. Recipe modal
   6. Card components              12. Navigation · 13. Init

   Safety note: API text is only ever inserted with textContent /
   setAttribute (never innerHTML), so it cannot inject HTML.
   ========================================================= */

/* ---------- 1. Config, dictionaries & state ---------- */

const API_BASE = 'https://www.themealdb.com/api/json/v1/1/'; // "1" = free test key
const FAVORITES_KEY = 'mealmate:favorites';                    // preserve existing saved favorites
const TH_CACHE_KEY = 'kinaraid:th-names';
const MAX_TH_CACHE = 500;
const PAGE_SIZE = 12;               // cards shown per "page"
const REQUEST_TIMEOUT_MS = 12000;
const TRANSLATE_TIMEOUT_MS = 5000;

// Cuisines shown first in the filter bar (the rest follow alphabetically)
const PRIORITY_AREAS = ['Thai', 'Japanese', 'Chinese', 'American', 'British', 'Italian', 'Indian'];
const FALLBACK_AREAS = PRIORITY_AREAS;

// Thai labels for TheMealDB categories
const CATEGORY_TH = {
  Beef: 'เนื้อวัว',
  Breakfast: 'อาหารเช้า',
  Chicken: 'เนื้อไก่',
  Dessert: 'ของหวาน',
  Goat: 'เนื้อแพะ',
  Lamb: 'เนื้อแกะ',
  Miscellaneous: 'อื่นๆ',
  Pasta: 'พาสต้า',
  Pork: 'เนื้อหมู',
  Seafood: 'อาหารทะเล',
  Side: 'เครื่องเคียง',
  Starter: 'อาหารเรียกน้ำย่อย',
  Vegan: 'วีแกน',
  Vegetarian: 'มังสวิรัติ'
};

// Thai labels for common cuisines in TheMealDB
const AREA_TH = {
  Thai: 'ไทย',
  Japanese: 'ญี่ปุ่น',
  Chinese: 'จีน',
  American: 'อเมริกัน',
  British: 'อังกฤษ',
  Italian: 'อิตาเลียน',
  Indian: 'อินเดีย',
  French: 'ฝรั่งเศส',
  Mexican: 'เม็กซิกัน',
  Spanish: 'สเปน',
  Vietnamese: 'เวียดนาม',
  Korean: 'เกาหลี',
  'South Korean': 'เกาหลีใต้',
  Greek: 'กรีก',
  Turkish: 'ตุรกี',
  Malaysian: 'มาเลเซีย',
  Indonesian: 'อินโดนีเซีย',
  Taiwanese: 'ไต้หวัน',
  Filipino: 'ฟิลิปปินส์',
  Singaporean: 'สิงคโปร์',
  'Hong Konger': 'ฮ่องกง',
  Cambodian: 'กัมพูชา',
  Laotian: 'ลาว',
  Burmese: 'เมียนมา',
  German: 'เยอรมัน',
  Russian: 'รัสเซีย',
  Canadian: 'แคนาดา',
  Australian: 'ออสเตรเลีย',
  Moroccan: 'โมร็อกโก',
  Egyptian: 'อียิปต์',
  Jamaican: 'จาเมกา',
  Irish: 'ไอริช',
  Polish: 'โปแลนด์',
  Portuguese: 'โปรตุเกส',
  Dutch: 'ดัตช์',
  Kenyan: 'เคนยา',
  Tunisian: 'ตูนิเซีย',
  Croatian: 'โครเอเชีย',
  Ukrainian: 'ยูเครน',
  Argentine: 'อาร์เจนตินา',
  Brazilian: 'บราซิล',
  Peruvian: 'เปรู',
  Swedish: 'สวีเดน',
  Norwegian: 'นอร์เวย์',
  Swiss: 'สวิส',
  Austrian: 'ออสเตรีย',
  Belgian: 'เบลเยียม',
  Danish: 'เดนมาร์ก',
  Lebanese: 'เลบานอน',
  Iranian: 'อิหร่าน',
  Pakistani: 'ปากีสถาน',
  Bangladeshi: 'บังกลาเทศ',
  'Sri Lankan': 'ศรีลังกา',
  Nepalese: 'เนปาล',
  // Country-noun aliases occasionally returned by lookup.php
  Thailand: 'ไทย',
  Japan: 'ญี่ปุ่น',
  China: 'จีน',
  India: 'อินเดีย',
  Italy: 'อิตาลี',
  France: 'ฝรั่งเศส',
  Vietnam: 'เวียดนาม',
  Mexico: 'เม็กซิโก',
  Australia: 'ออสเตรเลีย',
  Spain: 'สเปน',
  Germany: 'เยอรมนี',
  Greece: 'กรีซ',
  Turkey: 'ตุรกี',
  Malaysia: 'มาเลเซีย',
  Indonesia: 'อินโดนีเซีย',
  Philippines: 'ฟิลิปปินส์',
  'United Kingdom': 'อังกฤษ',
  'United States': 'สหรัฐอเมริกา'
};

// Curated Thai dish names for accurate bilingual display
const THAI_MEAL_NAMES = {
  'Drunken noodles (pad kee mao)': 'ผัดขี้เมา',
  'Lemongrass beef stew with noodles': 'ก๋วยเตี๋ยวเนื้อตุ๋นตะไคร้',
  'Massaman Beef curry': 'แกงมัสมั่นเนื้อ',
  'Pad See Ew': 'ผัดซีอิ๊ว',
  'Pad Thai': 'ผัดไทย',
  'Panang chicken curry (kaeng panang gai)': 'แกงพะแนงไก่',
  'Prawn stir-fry': 'กุ้งผัดซอส',
  'Red curry chicken kebabs': 'ไก่ย่างเสียบไม้พริกแกงแดง',
  'Spicy Thai prawn noodles': 'ผัดหมี่กุ้งรสเผ็ด',
  'Stir-fried chicken with chillies & basil': 'ผัดกะเพราไก่',
  'Thai beef stir-fry': 'เนื้อผัดสไตล์ไทย',
  'Thai chicken cakes with sweet chilli sauce': 'ทอดมันไก่ซอสพริกหวาน',
  'Thai coconut & veg broth': 'ต้มกะทิผักรวม',
  'Thai curry noodle soup': 'ก๋วยเตี๋ยวแกงไทย',
  'Thai drumsticks': 'น่องไก่ทอดสไตล์ไทย',
  'Thai fried rice with prawns & peas': 'ข้าวผัดกุ้ง',
  'Thai green chicken soup': 'ซุปไก่แกงเขียวหวาน',
  'Thai Green Curry': 'แกงเขียวหวาน',
  'Thai pork & peanut curry': 'แกงหมูถั่วลิสง',
  'Thai prawn curry': 'แกงกุ้งสไตล์ไทย',
  'Thai pumpkin soup': 'ซุปฟักทองสไตล์ไทย',
  'Thai rice noodle salad': 'ยำเส้นหมี่สไตล์ไทย',
  'Thai-style fish broth with greens': 'ต้มจืดปลาและผักสไตล์ไทย',
  'Thai-style steamed fish': 'ปลานึ่งสไตล์ไทย',
  'Tom kha gai': 'ต้มข่าไก่',
  'Tom yum (hot & sour) soup with prawns': 'ต้มยำกุ้ง',
  'Tom yum soup with prawns': 'ต้มยำกุ้งน้ำใส'
};

// Common Thai search terms mapped to English keywords for TheMealDB search
const THAI_SEARCH_KEYWORDS = {
  'ผัดไทย': 'Pad Thai',
  'ผัดซีอิ๊ว': 'Pad See Ew',
  'ผัดขี้เมา': 'Drunken noodles',
  'กะเพรา': 'basil',
  'ผัดกะเพรา': 'basil',
  'ต้มยำ': 'Tom yum',
  'ต้มข่า': 'Tom kha',
  'แกงเขียวหวาน': 'Green Curry',
  'พะแนง': 'Panang',
  'มัสมั่น': 'Massaman',
  'ข้าวผัด': 'fried rice',
  'ไก่': 'chicken',
  'หมู': 'pork',
  'เนื้อ': 'beef',
  'กุ้ง': 'prawn',
  'ปลา': 'fish',
  'ซีฟู้ด': 'seafood',
  'แกง': 'curry',
  'ซุป': 'soup',
  'ก๋วยเตี๋ยว': 'noodle',
  'พาสต้า': 'pasta',
  'สลัด': 'salad',
  'เค้ก': 'cake',
  'ไข่': 'egg'
};

// Which TheMealDB categories feed each daily meal slot
const DAILY_SLOTS = [
  { name: 'มื้อเช้า', placeholder: 'ไอเดียมื้อเช้าจะแสดงที่นี่', categories: ['Breakfast'] },
  { name: 'มื้อกลางวัน', placeholder: 'ไอเดียมื้อกลางวันจะแสดงที่นี่', categories: ['Chicken', 'Pasta', 'Vegetarian', 'Vegan', 'Seafood', 'Side', 'Starter'] },
  { name: 'มื้อเย็น', placeholder: 'ไอเดียมื้อเย็นจะแสดงที่นี่', categories: ['Beef', 'Lamb', 'Pork', 'Seafood', 'Chicken', 'Goat', 'Miscellaneous'] }
];

// Static icon markup (contains no API data, so innerHTML is safe here)
const HEART_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3 5 6.4 5c2 0 3.7 1.1 5.6 3.2C13.9 6.100 15.600 5 17.600 5 21 5 22.800 8.600 21.500 11.800 19.500 16.400 12 21 12 21z"/></svg>';

const state = {
  area: 'Thai',          // selected cuisine ('' = all)
  category: '',          // selected category ('' = all)
  query: '',             // active display search text
  apiQuery: '',          // English query sent to TheMealDB
  recipeIds: [],         // all meal ids for the current result list
  shown: 0,              // how many of recipeIds are already rendered
  recipeRequestId: 0,    // used to ignore out-of-date responses
  modalRequestId: 0,
  favorites: [],         // [{ id, name, thumb, category, area }]
  thNameCache: {},       // enName -> thName persisted in LocalStorage
  mealCache: new Map(),  // id -> normalized meal
  categoryCache: new Map(), // category name -> list of { idMeal, ... }
  dailyBusy: false,
  lastFocused: null
};

const inFlightTranslations = new Map();
const pendingBatch = new Map(); // enName -> [{ resolve }]
let batchScheduled = false;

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
  recipesTitle: $('recipes-title'),
  recipesSubtitle: $('recipes-subtitle'),
  clearSearchBtn: $('clear-search-btn'),
  areaFilters: $('area-filters'),
  categorySelect: $('category-select'),
  recipeStatus: $('recipe-status'),
  recipeGrid: $('recipe-grid'),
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

/* ---------- 3. TheMealDB API ---------- */

// Fetch JSON with a timeout and HTTP error check
async function fetchJson(endpoint, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(API_BASE + endpoint, { ...options, signal: controller.signal });
    if (!response.ok) {
      throw new Error(`TheMealDB ตอบกลับด้วยสถานะ ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

// Turn any error into a short, friendly Thai message for the user
function friendlyError(error) {
  if (error && error.name === 'AbortError') return 'คำขอใช้เวลานานเกินไป กรุณาลองใหม่อีกครั้ง';
  if (error instanceof TypeError) return 'ไม่สามารถเชื่อมต่อกับ TheMealDB ได้ กรุณาตรวจสอบอินเทอร์เน็ตของคุณ';
  if (error instanceof SyntaxError) return 'ได้รับข้อมูลที่ไม่คาดคิดจาก TheMealDB กรุณาลองใหม่';
  return (error && error.message) || 'เกิดข้อผิดพลาดบางอย่าง กรุณาลองใหม่อีกครั้ง';
}

// The API returns { meals: null } (or a string) when nothing matches
const mealsFrom = (data) => (data && Array.isArray(data.meals) ? data.meals : []);

// Convert the raw API meal (strIngredient1..20, etc.) into a clean object
function normalizeMeal(raw) {
  const ingredients = [];
  for (let i = 1; i <= 20; i++) {
    const name = (raw[`strIngredient${i}`] || '').trim();
    const measure = (raw[`strMeasure${i}`] || '').trim();
    if (name) ingredients.push({ name, measure }); // skip empty ingredients
  }
  return {
    id: String(raw.idMeal),
    name: raw.strMeal || 'เมนูไม่มีชื่อ',
    category: raw.strCategory || '',
    area: raw.strArea || '',
    thumb: raw.strMealThumb || '',
    instructions: raw.strInstructions || '',
    youtube: raw.strYoutube || '',
    source: raw.strSource || '',
    ingredients
  };
}

function cacheMeal(raw) {
  const meal = normalizeMeal(raw);
  state.mealCache.set(meal.id, meal);
  return meal;
}

async function searchMeals(query) {
  const data = await fetchJson(`search.php?s=${encodeURIComponent(query)}`);
  return mealsFrom(data).map(cacheMeal);
}

async function getRandomMeal() {
  // no-store so the browser never replays an old "random" answer
  const data = await fetchJson('random.php', { cache: 'no-store' });
  const raw = mealsFrom(data)[0];
  if (!raw) throw new Error('ไม่พบเมนูสุ่มจาก TheMealDB');
  return cacheMeal(raw);
}

async function getMealById(id) {
  if (state.mealCache.has(id)) return state.mealCache.get(id);
  const data = await fetchJson(`lookup.php?i=${encodeURIComponent(id)}`);
  const raw = mealsFrom(data)[0];
  if (!raw) throw new Error('ไม่พบสูตรอาหารนี้');
  return cacheMeal(raw);
}

async function getCategories() {
  const data = await fetchJson('categories.php');
  return Array.isArray(data.categories) ? data.categories.map((c) => c.strCategory) : [];
}

async function getAreas() {
  const data = await fetchJson('list.php?a=list');
  return [...new Set(mealsFrom(data).map((m) => m.strArea).filter(Boolean))];
}

async function filterByArea(area) {
  return mealsFrom(await fetchJson(`filter.php?a=${encodeURIComponent(area)}`));
}

async function filterByCategory(category) {
  return mealsFrom(await fetchJson(`filter.php?c=${encodeURIComponent(category)}`));
}

// Category lists are cached because the daily generator reuses them
async function getCategoryList(category) {
  if (!state.categoryCache.has(category)) {
    state.categoryCache.set(category, await filterByCategory(category));
  }
  return state.categoryCache.get(category);
}

/* ---------- 4. Thai translation & search ---------- */

const translateArea = (area) => AREA_TH[area] || area;
const translateCategory = (category) => CATEGORY_TH[category] || category;

function loadThNameCache() {
  try {
    const saved = JSON.parse(localStorage.getItem(TH_CACHE_KEY));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch (error) {
    return {};
  }
}

function saveThNameCache() {
  try {
    const entries = Object.entries(state.thNameCache);
    if (entries.length > MAX_TH_CACHE) {
      state.thNameCache = Object.fromEntries(entries.slice(entries.length - MAX_TH_CACHE));
    }
    localStorage.setItem(TH_CACHE_KEY, JSON.stringify(state.thNameCache));
  } catch (error) {
    // Ignore storage quota or disabled storage errors
  }
}

function getCachedThaiName(enName) {
  return THAI_MEAL_NAMES[enName] || state.thNameCache[enName] || '';
}

function formatBilingualName(enName, thName) {
  const cleanEn = (enName || '').trim();
  const cleanTh = (thName || '').trim();
  if (!cleanTh || cleanTh.toLowerCase() === cleanEn.toLowerCase()) return cleanEn;
  return `${cleanTh} (${cleanEn})`;
}

async function fetchJsonWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function translateText(text, sourceLang, targetLang) {
  const clean = (text || '').trim();
  if (!clean) return '';

  const gtxUrl =
    `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodeURIComponent(clean)}`;
  try {
    const data = await fetchJsonWithTimeout(gtxUrl, TRANSLATE_TIMEOUT_MS);
    if (Array.isArray(data) && Array.isArray(data[0])) {
      const translated = data[0].map((part) => (Array.isArray(part) ? part[0] : '')).join('').trim();
      if (translated) return translated;
    }
  } catch (error) {
    // Fall back to MyMemory if the primary translator is unreachable
  }

  try {
    const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=${sourceLang}|${targetLang}`;
    const data = await fetchJsonWithTimeout(mmUrl, TRANSLATE_TIMEOUT_MS);
    const translated = data && data.responseData && data.responseData.translatedText;
    if (translated && !/MYMEMORY WARNING/i.test(translated)) return translated.trim();
  } catch (error) {
    // Both translators unavailable; caller falls back to English
  }

  return '';
}

function flushTranslationBatch() {
  batchScheduled = false;
  const entries = [...pendingBatch.entries()];
  pendingBatch.clear();
  if (entries.length === 0) return;

  const names = entries.map(([name]) => name);
  translateBatchToThai(names).then((results) => {
    entries.forEach(([name, callbacks], idx) => {
      const translated = results[idx] || '';
      if (translated) {
        state.thNameCache[name] = translated;
      }
      callbacks.forEach((cb) => cb(translated));
    });
    if (results.some(Boolean)) saveThNameCache();
  });
}

async function translateBatchToThai(names) {
  if (names.length === 1) {
    return [await translateText(names[0], 'en', 'th')];
  }

  const joined = names.map((n) => n.replace(/\r?\n/g, ' ').trim()).join('\n');
  const gtxUrl =
    `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=th&dt=t&q=${encodeURIComponent(joined)}`;
  try {
    const data = await fetchJsonWithTimeout(gtxUrl, TRANSLATE_TIMEOUT_MS);
    if (Array.isArray(data) && Array.isArray(data[0])) {
      const full = data[0].map((part) => (Array.isArray(part) ? part[0] : '')).join('');
      const lines = full.split('\n').map((s) => s.trim());
      if (lines.length === names.length) return lines;
    }
  } catch (error) {
    // Fall back to individual translations below
  }

  return Promise.all(names.map((name) => translateText(name, 'en', 'th')));
}

function translateMealName(enName) {
  const cached = getCachedThaiName(enName);
  if (cached) return Promise.resolve(cached);
  if (inFlightTranslations.has(enName)) return inFlightTranslations.get(enName);

  const promise = new Promise((resolve) => {
    const list = pendingBatch.get(enName) || [];
    list.push(resolve);
    pendingBatch.set(enName, list);
    if (!batchScheduled) {
      batchScheduled = true;
      queueMicrotask(flushTranslationBatch);
    }
  }).finally(() => {
    inFlightTranslations.delete(enName);
  });

  inFlightTranslations.set(enName, promise);
  return promise;
}

// Render immediate text (cached Thai + English if known) and update asynchronously when translated
function attachMealTitle(element, meal, { prefix = '', attr = 'textContent' } = {}) {
  const setText = (value) => {
    if (attr === 'textContent') element.textContent = value;
    else element.setAttribute(attr, value);
  };

  const cached = getCachedThaiName(meal.name);
  setText(prefix + formatBilingualName(meal.name, cached));
  if (cached || !meal.name) return;

  translateMealName(meal.name).then((thName) => {
    if (!thName || !element.isConnected) return;
    setText(prefix + formatBilingualName(meal.name, thName));
  });
}

// Convert Thai search input into an English query that TheMealDB understands
async function resolveSearchQuery(query) {
  if (!/[\u0E00-\u0E7F]/.test(query)) return query;

  if (THAI_SEARCH_KEYWORDS[query]) return THAI_SEARCH_KEYWORDS[query];

  for (const [enName, thName] of Object.entries(THAI_MEAL_NAMES)) {
    if (thName.includes(query)) return enName;
  }

  for (const [thKey, enTerm] of Object.entries(THAI_SEARCH_KEYWORDS)) {
    if (query.includes(thKey)) return enTerm;
  }

  const translated = await translateText(query, 'th', 'en');
  return translated || query;
}

/* ---------- 5. Helpers (DOM, safety) ---------- */

// Create an element: el('p', { class: 'x', text: 'Hi', href: '#' }, child1, child2)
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

// Only allow http(s) URLs coming from the API
function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch (error) {
    return '';
  }
}

// TheMealDB supports /small, /medium, /large suffixes for faster images
function sizedImageUrl(url, size) {
  return size && /\.(jpe?g|png)$/i.test(url) ? `${url}/${size}` : url;
}

function createImage(url, alt, size) {
  const safe = safeUrl(url);
  if (!safe) return el('div', { class: 'img-placeholder', text: 'ไม่มีรูปภาพ' });

  const img = el('img', { alt, loading: 'lazy', src: sizedImageUrl(safe, size) });
  img.addEventListener('error', () => {
    if (img.src !== safe) img.src = safe;                                  // try the original size once
    else img.replaceWith(el('div', { class: 'img-placeholder', text: 'ไม่สามารถโหลดรูปภาพได้' }));
  });
  return img;
}

function createTags(meal) {
  const tags = el('div', { class: 'tags' });
  if (meal.category) tags.append(el('span', { class: 'tag', text: translateCategory(meal.category) }));
  if (meal.area) tags.append(el('span', { class: 'tag tag--area', text: translateArea(meal.area) }));
  return tags;
}

function randomItem(list) {
  return list[Math.floor(Math.random() * list.length)];
}

// Status box (message + optional "Try again" button)
function showStatus(container, message, { retry = null, kind = 'info', loading = false } = {}) {
  container.replaceChildren();
  container.hidden = false;
  const box = el('div', { class: `status status--${kind}` });
  if (loading) box.append(el('span', { class: 'spinner', 'aria-hidden': 'true' }));
  box.append(el('p', { text: message }));
  if (retry) {
    const button = el('button', { class: 'btn btn--ghost btn--small', type: 'button', text: 'ลองใหม่อีกครั้ง' });
    button.addEventListener('click', retry);
    box.append(button);
  }
  container.append(box);
}

function clearStatus(container) {
  container.replaceChildren();
  container.hidden = true;
}

function createSkeletonCard() {
  return el('div', { class: 'card card--skeleton', 'aria-hidden': 'true' },
    el('div', { class: 'skeleton skeleton--img' }),
    el('div', { class: 'card__body' },
      el('div', { class: 'skeleton skeleton--line' }),
      el('div', { class: 'skeleton skeleton--line skeleton--short' })));
}

function renderSkeletons(container, count) {
  container.replaceChildren(...Array.from({ length: count }, createSkeletonCard));
}

/* ---------- 6. Card components ---------- */

// Heart button. With { withLabel: true } it becomes a text button (used in the modal)
function createFavoriteButton(meal, { withLabel = false } = {}) {
  const button = el('button', { class: withLabel ? 'fav-btn fav-btn--labeled' : 'fav-btn', type: 'button' });
  button.dataset.id = meal.id;
  button.innerHTML = HEART_SVG;
  if (withLabel) button.append(el('span', { class: 'fav-btn__label' }));
  button.addEventListener('click', () => toggleFavorite(meal));
  setFavoriteButtonState(button, isFavorite(meal.id));
  return button;
}

function setFavoriteButtonState(button, active) {
  const label = active ? 'ลบออกจากเมนูโปรด' : 'บันทึกเป็นเมนูโปรด';
  button.setAttribute('aria-pressed', String(active));
  button.setAttribute('aria-label', label);
  button.title = label;
  const text = button.querySelector('.fav-btn__label');
  if (text) text.textContent = active ? 'บันทึกแล้ว' : 'บันทึกเป็นเมนูโปรด';
}

// Grid card used by recipes, daily meals and favorites
function createMealCard(meal, { showRemove = false } = {}) {
  const img = createImage(meal.thumb, meal.name, 'medium');
  if (img.tagName === 'IMG') attachMealTitle(img, meal, { attr: 'alt' });

  const media = el('div', { class: 'card__media' }, img, createFavoriteButton(meal));

  const viewButton = el('button', { class: 'btn btn--primary btn--small', type: 'button', text: 'ดูสูตรอาหาร' });
  viewButton.addEventListener('click', () => openRecipeModal(meal.id));

  const actions = el('div', { class: 'card__actions' }, viewButton);
  if (showRemove) {
    const removeButton = el('button', { class: 'btn btn--ghost btn--small', type: 'button', text: 'ลบออก' });
    removeButton.addEventListener('click', () => toggleFavorite(meal));
    actions.append(removeButton);
  }

  const title = el('h3', { class: 'card__title' });
  attachMealTitle(title, meal);

  return el('article', { class: 'card' },
    media,
    el('div', { class: 'card__body' }, title, createTags(meal), actions));
}

/* ---------- 7. Recipes (search + filters + grid) ---------- */

function updateRecipeHeading() {
  if (state.query) {
    dom.recipesTitle.textContent = 'ผลการค้นหา';
    const suffix = state.apiQuery && state.apiQuery.toLowerCase() !== state.query.toLowerCase()
      ? ` (${state.apiQuery})`
      : '';
    dom.recipesSubtitle.textContent = `กำลังแสดงเมนูที่ตรงกับ “${state.query}”${suffix}`;
  } else {
    dom.recipesTitle.textContent = 'ค้นหาเมนูอาหาร';
    const area = state.area ? translateArea(state.area) : 'ทุกสัญชาติ';
    const category = state.category ? translateCategory(state.category) : 'ทุกหมวดหมู่';
    dom.recipesSubtitle.textContent = state.area || state.category
      ? `${area} · ${category}`
      : 'สุ่มเมนูแนะนำจากทั่วโลก';
  }
  dom.clearSearchBtn.hidden = !state.query;
}

// Build the list of meal ids for the current mode (search / filters / random)
async function fetchRecipeIds() {
  if (state.query) {
    state.apiQuery = await resolveSearchQuery(state.query);
    updateRecipeHeading();
    const meals = await searchMeals(state.apiQuery);
    return meals.map((meal) => meal.id);
  }

  if (state.area && state.category) {
    // filter.php supports only one filter at a time, so intersect two lists
    const [byArea, byCategory] = await Promise.all([filterByArea(state.area), filterByCategory(state.category)]);
    const inCategory = new Set(byCategory.map((m) => m.idMeal));
    return byArea.filter((m) => inCategory.has(m.idMeal)).map((m) => m.idMeal);
  }
  if (state.area) return (await filterByArea(state.area)).map((m) => m.idMeal);
  if (state.category) return (await filterByCategory(state.category)).map((m) => m.idMeal);

  // No filter at all: collect a handful of random meals
  const results = await Promise.allSettled(Array.from({ length: PAGE_SIZE }, getRandomMeal));
  const ids = results.filter((r) => r.status === 'fulfilled').map((r) => r.value.id);
  if (ids.length === 0) throw new Error('ไม่สามารถโหลดเมนูอาหารได้');
  return [...new Set(ids)];
}

async function loadRecipes() {
  const requestId = ++state.recipeRequestId;
  state.recipeIds = [];
  state.shown = 0;
  dom.loadMoreBtn.hidden = true;
  clearStatus(dom.recipeStatus);
  renderSkeletons(dom.recipeGrid, 6);
  updateRecipeHeading();

  try {
    const ids = await fetchRecipeIds();
    if (requestId !== state.recipeRequestId) return;   // a newer request replaced this one

    if (ids.length === 0) {
      dom.recipeGrid.replaceChildren();
      showStatus(dom.recipeStatus, state.query
        ? `ไม่พบเมนูสำหรับ “${state.query}” ลองค้นหาคำอื่น เช่น “ผัดไทย”, “ไก่” หรือ “pasta”`
        : 'ไม่พบเมนูที่ตรงกับตัวกรองนี้ ลองเลือกสัญชาติหรือหมวดหมู่อื่นดูนะครับ', { kind: 'warn' });
      return;
    }
    state.recipeIds = ids;
    await renderNextRecipes(requestId);
  } catch (error) {
    if (requestId !== state.recipeRequestId) return;
    dom.recipeGrid.replaceChildren();
    showStatus(dom.recipeStatus, friendlyError(error), { kind: 'error', retry: loadRecipes });
  }
}

// Show the next PAGE_SIZE meals (filter.php only gives id/name/photo, so look up the details)
async function renderNextRecipes(requestId) {
  const isFirstPage = state.shown === 0;
  const nextIds = state.recipeIds.slice(state.shown, state.shown + PAGE_SIZE);

  dom.loadMoreBtn.disabled = true;
  dom.loadMoreBtn.textContent = 'กำลังโหลด…';

  const results = await Promise.allSettled(nextIds.map(getMealById));
  if (requestId !== state.recipeRequestId) return;

  const meals = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  const failedCount = nextIds.length - meals.length;
  state.shown += nextIds.length;

  if (isFirstPage) dom.recipeGrid.replaceChildren();   // remove skeletons
  meals.forEach((meal) => dom.recipeGrid.append(createMealCard(meal)));

  if (meals.length === 0) {
    showStatus(dom.recipeStatus, 'ไม่สามารถโหลดรายละเอียดเมนูได้', {
      kind: 'error',
      retry: isFirstPage ? loadRecipes : () => renderNextRecipes(requestId)
    });
  } else if (failedCount > 0) {
    showStatus(dom.recipeStatus, `ไม่สามารถโหลดข้อมูลได้ ${failedCount} เมนู`, { kind: 'warn' });
  }

  dom.loadMoreBtn.disabled = false;
  dom.loadMoreBtn.textContent = 'โหลดเพิ่มเติม';
  dom.loadMoreBtn.hidden = state.shown >= state.recipeIds.length;
}

function handleSearchSubmit(event) {
  event.preventDefault();
  const query = dom.searchInput.value.trim();
  if (!query) {
    dom.searchHint.textContent = 'กรุณาพิมพ์ชื่อเมนูอาหารก่อน เช่น “ผัดไทย” หรือ “chicken”';
    dom.searchHint.hidden = false;
    dom.searchInput.focus();
    return;
  }
  dom.searchHint.hidden = true;
  state.query = query;
  state.apiQuery = '';
  updateAreaChips();
  loadRecipes();
  document.getElementById('recipes').scrollIntoView();
}

function clearSearch() {
  state.query = '';
  state.apiQuery = '';
  dom.searchInput.value = '';
  updateAreaChips();
  loadRecipes();
}

/* Filters */

function renderAreaChips(areas) {
  const names = [
    ...PRIORITY_AREAS.filter((a) => areas.includes(a)),
    ...areas.filter((a) => !PRIORITY_AREAS.includes(a) && a !== 'Unknown').sort()
  ];
  const makeChip = (label, value) => {
    const chip = el('button', { class: 'chip', type: 'button', text: label });
    chip.dataset.area = value;
    chip.addEventListener('click', () => {
      state.area = value;
      state.query = '';
      state.apiQuery = '';
      dom.searchInput.value = '';
      updateAreaChips();
      loadRecipes();
    });
    return chip;
  };
  dom.areaFilters.replaceChildren(makeChip('ทั้งหมด', ''), ...names.map((name) => makeChip(translateArea(name), name)));
  updateAreaChips();
}

function updateAreaChips() {
  dom.areaFilters.querySelectorAll('.chip').forEach((chip) => {
    const active = !state.query && chip.dataset.area === state.area;
    chip.setAttribute('aria-pressed', String(active));
  });
}

async function loadFilters() {
  // Cuisines (Area)
  try {
    renderAreaChips(await getAreas());
  } catch (error) {
    renderAreaChips(FALLBACK_AREAS);
  }
  // Categories
  try {
    const categories = await getCategories();
    dom.categorySelect.append(...categories.map((name) => el('option', { value: name, text: translateCategory(name) })));
  } catch (error) {
    dom.categorySelect.disabled = true;
    dom.categorySelect.title = 'ไม่สามารถโหลดหมวดหมู่ได้';
  }
}

/* ---------- 8. Surprise Me ---------- */

function createFeaturedCard(meal) {
  const excerpt = meal.instructions.length > 180 ? `${meal.instructions.slice(0, 180).trim()}…` : meal.instructions;

  const viewButton = el('button', { class: 'btn btn--primary', type: 'button', text: 'ดูสูตรอาหาร' });
  viewButton.addEventListener('click', () => openRecipeModal(meal.id));
  const againButton = el('button', { class: 'btn btn--ghost', type: 'button', text: 'สุ่มใหม่อีกครั้ง' });
  againButton.addEventListener('click', handleSurprise);

  const img = createImage(meal.thumb, meal.name, 'large');
  if (img.tagName === 'IMG') attachMealTitle(img, meal, { attr: 'alt' });

  const title = el('h3', { class: 'featured__title' });
  attachMealTitle(title, meal);

  return el('article', { class: 'featured' },
    el('div', { class: 'featured__media' }, img),
    el('div', { class: 'featured__body' },
      el('p', { class: 'featured__label', text: 'เมนูสุ่มสำหรับคุณ' }),
      title,
      createTags(meal),
      excerpt ? el('p', { class: 'featured__excerpt', text: excerpt }) : '',
      el('div', { class: 'featured__actions' }, viewButton, createFavoriteButton(meal, { withLabel: true }), againButton)));
}

async function handleSurprise() {
  dom.surpriseBtn.disabled = true;
  dom.surpriseSection.hidden = false;
  showStatus(dom.surpriseResult, 'กำลังสุ่มเมนูอร่อยๆ ให้คุณ…', { loading: true });
  dom.surpriseSection.scrollIntoView({ block: 'center' });

  try {
    const meal = await getRandomMeal();
    dom.surpriseResult.replaceChildren(createFeaturedCard(meal));
  } catch (error) {
    showStatus(dom.surpriseResult, friendlyError(error), { kind: 'error', retry: handleSurprise });
  } finally {
    dom.surpriseBtn.disabled = false;
  }
}

// A random meal for the hero photo. If it fails, the placeholder stays.
async function loadHeroImage() {
  try {
    const meal = await getRandomMeal();
    const safe = safeUrl(meal.thumb);
    if (!safe) return;

    const img = el('img', { src: safe, alt: meal.name });
    attachMealTitle(img, meal, { attr: 'alt' });

    img.addEventListener('load', () => {
      dom.heroImageWrap.replaceChildren(img);
      const button = el('button', { type: 'button' });
      attachMealTitle(button, meal, { prefix: 'เมนูแนะนำ: ' });
      button.addEventListener('click', () => openRecipeModal(meal.id));
      dom.heroCaption.replaceChildren(button);
      dom.heroCaption.hidden = false;
    });
  } catch (error) {
    // Decorative only: keep the placeholder
  }
}

/* ---------- 9. Daily Meal Suggestion ---------- */

// Render the three slots. mode: 'idle' | 'loading' | 'done'
function renderDailySlots(mode, meals = []) {
  const slots = DAILY_SLOTS.map((slot, index) => {
    let content;
    if (mode === 'done') {
      content = createMealCard(meals[index]);
    } else if (mode === 'loading') {
      content = createSkeletonCard();
    } else {
      content = el('div', { class: 'card card--placeholder' },
        el('p', { text: slot.placeholder }));
    }
    return el('div', { class: 'daily-slot' }, el('h3', { class: 'daily-slot__label', text: slot.name }), content);
  });
  dom.dailyGrid.replaceChildren(...slots);
}

// Pick a meal for a slot that has not been used yet
async function pickMealForSlot(slot, usedIds) {
  // Try the slot's categories in random order until one has an unused meal
  const categories = [...slot.categories].sort(() => Math.random() - 0.5);
  for (const category of categories) {
    const list = await getCategoryList(category);
    const candidates = list.filter((m) => !usedIds.has(m.idMeal));
    if (candidates.length > 0) return randomItem(candidates);
  }
  throw new Error(`ไม่สามารถสุ่มเมนูสำหรับ${slot.name}ได้`);
}

async function generateDailyMeals() {
  if (state.dailyBusy) return;
  state.dailyBusy = true;
  dom.dailyBtn.disabled = true;
  dom.dailyBtn.textContent = 'กำลังสุ่ม…';
  clearStatus(dom.dailyStatus);
  renderDailySlots('loading');

  try {
    const usedIds = new Set();
    const picks = [];
    for (const slot of DAILY_SLOTS) {          // one by one so the three meals never repeat
      const pick = await pickMealForSlot(slot, usedIds);
      usedIds.add(pick.idMeal);
      picks.push(pick);
    }
    const meals = await Promise.all(picks.map((pick) => getMealById(pick.idMeal)));
    renderDailySlots('done', meals);
  } catch (error) {
    renderDailySlots('idle');
    showStatus(dom.dailyStatus, friendlyError(error), { kind: 'error', retry: generateDailyMeals });
  } finally {
    state.dailyBusy = false;
    dom.dailyBtn.disabled = false;
    dom.dailyBtn.textContent = 'สุ่มชุดอาหาร 3 มื้อ';
  }
}

/* ---------- 10. Favorites (LocalStorage) ---------- */

function loadFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(FAVORITES_KEY));
    if (!Array.isArray(saved)) return [];
    const seen = new Set();
    return saved.filter((item) => {
      const valid = item && item.id && item.name && !seen.has(String(item.id));
      if (valid) seen.add(String(item.id));
      return valid;
    });
  } catch (error) {
    return [];   // blocked storage or corrupted JSON
  }
}

function saveFavorites() {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(state.favorites));
  } catch (error) {
    // Storage may be full or disabled; favorites then last until the page closes
  }
}

const isFavorite = (id) => state.favorites.some((fav) => fav.id === id);

function toggleFavorite(meal) {
  if (isFavorite(meal.id)) {
    state.favorites = state.favorites.filter((fav) => fav.id !== meal.id);
  } else {
    // Save only what the cards need (no duplicates thanks to the check above)
    state.favorites.push({ id: meal.id, name: meal.name, thumb: meal.thumb, category: meal.category, area: meal.area });
  }
  saveFavorites();
  updateFavoriteUI();
}

// Refresh badge, every heart button on the page, and the Favorites page
function updateFavoriteUI() {
  const count = state.favorites.length;
  dom.favCount.textContent = String(count);
  dom.favCount.setAttribute('aria-label', `${count} เมนูโปรด`);
  document.querySelectorAll('.fav-btn').forEach((button) => setFavoriteButtonState(button, isFavorite(button.dataset.id)));
  renderFavorites();
}

function renderFavorites() {
  dom.favoritesEmpty.hidden = state.favorites.length > 0;
  dom.favoritesGrid.replaceChildren(...state.favorites.map((meal) => createMealCard(meal, { showRemove: true })));
}

/* ---------- 11. Recipe modal ---------- */

// Split instructions into readable steps
function splitInstructions(text) {
  let steps = text.replace(/\r/g, '\n').split(/\n+/).map((line) => line.trim()).filter(Boolean);
  steps = steps
    .filter((line) => !/^(step\s*)?\d+[.):]?$/i.test(line))         // lines like "STEP 1" or "2."
    .map((line) => line.replace(/^(step\s*)?\d+[.):]\s+/i, ''));    // strip "1. " prefixes

  // One big paragraph: group sentences, two per step
  if (steps.length <= 2 && text.length > 250) {
    const sentences = steps.join(' ').split(/(?<=[.!?])\s+(?=[A-Z0-9])/);
    steps = [];
    for (let i = 0; i < sentences.length; i += 2) steps.push(sentences.slice(i, i + 2).join(' '));
  }
  return steps;
}

function renderRecipeDetail(meal) {
  const ingredientList = el('ul', { class: 'ingredients' },
    ...meal.ingredients.map((item) =>
      el('li', {}, el('span', { text: item.name }), item.measure ? el('span', { class: 'measure', text: item.measure }) : '')));

  const steps = splitInstructions(meal.instructions);
  const youtube = safeUrl(meal.youtube);
  const source = safeUrl(meal.source);

  const links = el('div', { class: 'recipe__links' }, createFavoriteButton(meal, { withLabel: true }));
  if (source) {
    links.append(el('a', { class: 'btn btn--ghost btn--small', href: source, target: '_blank', rel: 'noopener noreferrer', text: 'ดูสูตรต้นฉบับ' }));
  }

  const video = el('div', { class: 'recipe__video' }, el('h3', { text: 'วิดีโอสอนทำ' }));
  if (youtube) {
    video.append(el('a', { class: 'btn btn--secondary', href: youtube, target: '_blank', rel: 'noopener noreferrer', text: 'ดูบน YouTube' }));
  } else {
    video.append(el('p', { class: 'muted', text: 'ไม่มีวิดีโอสำหรับสูตรอาหารนี้' }));
  }

  const img = createImage(meal.thumb, meal.name, 'large');
  if (img.tagName === 'IMG') attachMealTitle(img, meal, { attr: 'alt' });

  const title = el('h2');
  attachMealTitle(title, meal);

  return el('article', { class: 'recipe' },
    el('div', { class: 'recipe__hero' },
      el('div', { class: 'recipe__image' }, img),
      el('div', { class: 'recipe__info' }, title, createTags(meal), links)),
    el('div', { class: 'recipe__content' },
      el('section', {}, el('h3', { text: 'วัตถุดิบ' }),
        meal.ingredients.length ? ingredientList : el('p', { class: 'muted', text: 'ไม่มีข้อมูลวัตถุดิบ' })),
      el('section', {}, el('h3', { text: 'วิธีทำ' }),
        steps.length ? el('ol', { class: 'steps' }, ...steps.map((step) => el('li', { text: step })))
                     : el('p', { class: 'muted', text: 'ไม่มีข้อมูลวิธีทำ' })),
      video));
}

async function openRecipeModal(id) {
  const requestId = ++state.modalRequestId;
  if (dom.modal.hidden) state.lastFocused = document.activeElement;
  dom.modal.hidden = false;
  document.body.classList.add('modal-open');
  dom.modalDialog.scrollTop = 0;
  dom.modalClose.focus();

  const holder = el('div', { class: 'status-wrap', style: 'padding:56px 24px 24px' });
  dom.modalBody.replaceChildren(holder);
  showStatus(holder, 'กำลังโหลดสูตรอาหาร…', { loading: true, kind: 'loading' });

  try {
    const meal = await getMealById(id);
    if (requestId !== state.modalRequestId || dom.modal.hidden) return;
    dom.modalBody.replaceChildren(renderRecipeDetail(meal));
  } catch (error) {
    if (requestId !== state.modalRequestId || dom.modal.hidden) return;
    showStatus(holder, friendlyError(error), { kind: 'error', retry: () => openRecipeModal(id) });
  }
}

function closeModal() {
  state.modalRequestId++;                 // ignore any recipe still loading
  dom.modal.hidden = true;
  document.body.classList.remove('modal-open');
  if (state.lastFocused && document.contains(state.lastFocused)) state.lastFocused.focus();
}

// Keep Tab focus inside the open modal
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

/* ---------- 12. Navigation ---------- */

// Hash routing: #favorites shows the Favorites page, anything else shows Home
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

/* ---------- 13. Init ---------- */

function bindEvents() {
  dom.searchForm.addEventListener('submit', handleSearchSubmit);
  dom.clearSearchBtn.addEventListener('click', clearSearch);
  dom.surpriseBtn.addEventListener('click', handleSurprise);
  dom.dailyBtn.addEventListener('click', generateDailyMeals);
  dom.loadMoreBtn.addEventListener('click', () => renderNextRecipes(state.recipeRequestId));

  dom.categorySelect.addEventListener('change', () => {
    state.category = dom.categorySelect.value;
    state.query = '';
    state.apiQuery = '';
    dom.searchInput.value = '';
    updateAreaChips();
    loadRecipes();
  });

  dom.navToggle.addEventListener('click', () => {
    const open = dom.navLinks.classList.toggle('is-open');
    dom.navToggle.setAttribute('aria-expanded', String(open));
  });

  // Close the mobile menu on any link click (the hash may not change if you stay on the same section)
  dom.navLinks.addEventListener('click', (event) => {
    if (event.target.closest('a')) {
      dom.navLinks.classList.remove('is-open');
      dom.navToggle.setAttribute('aria-expanded', 'false');
    }
  });

  // Modal: close button, click on the dark backdrop, Escape key
  dom.modalClose.addEventListener('click', closeModal);
  dom.modal.addEventListener('click', (event) => { if (event.target === dom.modal) closeModal(); });
  document.addEventListener('keydown', (event) => {
    if (dom.modal.hidden) return;
    if (event.key === 'Escape') closeModal();
    if (event.key === 'Tab') trapFocus(event);
  });

  window.addEventListener('hashchange', handleRoute);

  // Keep favorites in sync if the site is open in another tab
  window.addEventListener('storage', (event) => {
    if (event.key === FAVORITES_KEY) {
      state.favorites = loadFavorites();
      updateFavoriteUI();
    }
  });
}

function init() {
  state.thNameCache = loadThNameCache();
  state.favorites = loadFavorites();
  bindEvents();
  renderDailySlots('idle');
  updateFavoriteUI();
  handleRoute();
  loadFilters();
  loadRecipes();
  loadHeroImage();
}

init();
