'use strict';

/* =========================================================
   MealMate – script.js
   Vanilla JavaScript (ES6+), Fetch API, TheMealDB, LocalStorage

   Sections:
   1. Config & state          6. Recipes (search + filters + grid)
   2. DOM references          7. Surprise Me
   3. TheMealDB API           8. Daily Meal Suggestion
   4. Helpers (DOM, safety)   9. Favorites (LocalStorage)
   5. Card components        10. Recipe modal · 11. Navigation · 12. Init

   Safety note: API text is only ever inserted with textContent /
   setAttribute (never innerHTML), so it cannot inject HTML.
   ========================================================= */

/* ---------- 1. Config & state ---------- */

const API_BASE = 'https://www.themealdb.com/api/json/v1/1/'; // "1" = free test key
const FAVORITES_KEY = 'mealmate:favorites';
const PAGE_SIZE = 12;               // cards shown per "page"
const REQUEST_TIMEOUT_MS = 12000;

// Cuisines shown first in the filter bar (the rest follow alphabetically)
const PRIORITY_AREAS = ['Thai', 'Japanese', 'Chinese', 'American', 'British', 'Italian', 'Indian'];

// Used only if the area list cannot be loaded from the API
const FALLBACK_AREAS = PRIORITY_AREAS;

// Which TheMealDB categories feed each daily meal slot
const DAILY_SLOTS = [
  { name: 'Breakfast', categories: ['Breakfast'] },
  { name: 'Lunch', categories: ['Chicken', 'Pasta', 'Vegetarian', 'Vegan', 'Seafood', 'Side', 'Starter'] },
  { name: 'Dinner', categories: ['Beef', 'Lamb', 'Pork', 'Seafood', 'Chicken', 'Goat', 'Miscellaneous'] }
];

// Static icon markup (contains no API data, so innerHTML is safe here)
const HEART_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3 5 6.4 5c2 0 3.7 1.1 5.6 3.2C13.9 6.100 15.600 5 17.600 5 21 5 22.800 8.600 21.500 11.800 19.500 16.400 12 21 12 21z"/></svg>';

const state = {
  area: 'Thai',          // selected cuisine ('' = all)
  category: '',          // selected category ('' = all)
  query: '',             // active search text ('' = browsing with filters)
  recipeIds: [],         // all meal ids for the current result list
  shown: 0,              // how many of recipeIds are already rendered
  recipeRequestId: 0,    // used to ignore out-of-date responses
  modalRequestId: 0,
  favorites: [],         // [{ id, name, thumb, category, area }]
  mealCache: new Map(),  // id -> normalized meal
  categoryCache: new Map(), // category name -> list of { idMeal, ... }
  dailyBusy: false,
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
      throw new Error(`TheMealDB responded with status ${response.status}.`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

// Turn any error into a short, friendly message for the user
function friendlyError(error) {
  if (error && error.name === 'AbortError') return 'The request took too long. Please try again.';
  if (error instanceof TypeError) return 'Could not reach TheMealDB. Please check your internet connection.';
  if (error instanceof SyntaxError) return 'TheMealDB sent an unexpected response. Please try again.';
  return (error && error.message) || 'Something went wrong. Please try again.';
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
    name: raw.strMeal || 'Untitled meal',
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
  if (!raw) throw new Error('TheMealDB did not return a meal.');
  return cacheMeal(raw);
}

async function getMealById(id) {
  if (state.mealCache.has(id)) return state.mealCache.get(id);
  const data = await fetchJson(`lookup.php?i=${encodeURIComponent(id)}`);
  const raw = mealsFrom(data)[0];
  if (!raw) throw new Error('This recipe could not be found.');
  return cacheMeal(raw);
}

async function getCategories() {
  const data = await fetchJson('categories.php');
  return Array.isArray(data.categories) ? data.categories.map((c) => c.strCategory) : [];
}

async function getAreas() {
  const data = await fetchJson('list.php?a=list');
  return mealsFrom(data).map((m) => m.strArea);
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

/* ---------- 4. Helpers (DOM, safety) ---------- */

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
  if (!safe) return el('div', { class: 'img-placeholder', text: 'No image available' });

  const img = el('img', { alt, loading: 'lazy', src: sizedImageUrl(safe, size) });
  img.addEventListener('error', () => {
    if (img.src !== safe) img.src = safe;                                  // try the original size once
    else img.replaceWith(el('div', { class: 'img-placeholder', text: 'Image unavailable' }));
  });
  return img;
}

function createTags(meal) {
  const tags = el('div', { class: 'tags' });
  if (meal.category) tags.append(el('span', { class: 'tag', text: meal.category }));
  if (meal.area) tags.append(el('span', { class: 'tag tag--area', text: meal.area }));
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
    const button = el('button', { class: 'btn btn--ghost btn--small', type: 'button', text: 'Try again' });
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

/* ---------- 5. Card components ---------- */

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
  const label = active ? 'Remove from favorites' : 'Add to favorites';
  button.setAttribute('aria-pressed', String(active));
  button.setAttribute('aria-label', label);
  button.title = label;
  const text = button.querySelector('.fav-btn__label');
  if (text) text.textContent = active ? 'Saved' : 'Save to favorites';
}

// Grid card used by recipes, daily meals and favorites
function createMealCard(meal, { showRemove = false } = {}) {
  const media = el('div', { class: 'card__media' }, createImage(meal.thumb, meal.name, 'medium'), createFavoriteButton(meal));

  const viewButton = el('button', { class: 'btn btn--primary btn--small', type: 'button', text: 'View Recipe' });
  viewButton.addEventListener('click', () => openRecipeModal(meal.id));

  const actions = el('div', { class: 'card__actions' }, viewButton);
  if (showRemove) {
    const removeButton = el('button', { class: 'btn btn--ghost btn--small', type: 'button', text: 'Remove' });
    removeButton.addEventListener('click', () => toggleFavorite(meal));
    actions.append(removeButton);
  }

  return el('article', { class: 'card' },
    media,
    el('div', { class: 'card__body' }, el('h3', { class: 'card__title', text: meal.name }), createTags(meal), actions));
}

/* ---------- 6. Recipes (search + filters + grid) ---------- */

function updateRecipeHeading() {
  if (state.query) {
    dom.recipesTitle.textContent = 'Search Results';
    dom.recipesSubtitle.textContent = `Showing meals matching “${state.query}”`;
  } else {
    dom.recipesTitle.textContent = 'Discover Recipes';
    const area = state.area || 'All cuisines';
    const category = state.category || 'all categories';
    dom.recipesSubtitle.textContent = state.area || state.category
      ? `${area} · ${category}`
      : 'A random selection from around the world';
  }
  dom.clearSearchBtn.hidden = !state.query;
}

// Build the list of meal ids for the current mode (search / filters / random)
async function fetchRecipeIds() {
  if (state.query) {
    const meals = await searchMeals(state.query);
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
  if (ids.length === 0) throw new Error('Could not load any meals.');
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
        ? `No meals found for “${state.query}”. Try another name, like “chicken” or “pasta”.`
        : 'No meals match these filters. Try a different cuisine or category.', { kind: 'warn' });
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
  dom.loadMoreBtn.textContent = 'Loading…';

  const results = await Promise.allSettled(nextIds.map(getMealById));
  if (requestId !== state.recipeRequestId) return;

  const meals = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  const failedCount = nextIds.length - meals.length;
  state.shown += nextIds.length;

  if (isFirstPage) dom.recipeGrid.replaceChildren();   // remove skeletons
  meals.forEach((meal) => dom.recipeGrid.append(createMealCard(meal)));

  if (meals.length === 0) {
    showStatus(dom.recipeStatus, 'Could not load the recipe details.', {
      kind: 'error',
      retry: isFirstPage ? loadRecipes : () => renderNextRecipes(requestId)
    });
  } else if (failedCount > 0) {
    showStatus(dom.recipeStatus, `${failedCount} recipe(s) could not be loaded.`, { kind: 'warn' });
  }

  dom.loadMoreBtn.disabled = false;
  dom.loadMoreBtn.textContent = 'Load more';
  dom.loadMoreBtn.hidden = state.shown >= state.recipeIds.length;
}

function handleSearchSubmit(event) {
  event.preventDefault();
  const query = dom.searchInput.value.trim();
  if (!query) {
    dom.searchHint.textContent = 'Please type a meal name first, for example “chicken”.';
    dom.searchHint.hidden = false;
    dom.searchInput.focus();
    return;
  }
  dom.searchHint.hidden = true;
  state.query = query;
  updateAreaChips();
  loadRecipes();
  document.getElementById('recipes').scrollIntoView();
}

function clearSearch() {
  state.query = '';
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
      dom.searchInput.value = '';
      updateAreaChips();
      loadRecipes();
    });
    return chip;
  };
  dom.areaFilters.replaceChildren(makeChip('All', ''), ...names.map((name) => makeChip(name, name)));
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
    dom.categorySelect.append(...categories.map((name) => el('option', { value: name, text: name })));
  } catch (error) {
    dom.categorySelect.disabled = true;
    dom.categorySelect.title = 'Categories could not be loaded';
  }
}

/* ---------- 7. Surprise Me ---------- */

function createFeaturedCard(meal) {
  const excerpt = meal.instructions.length > 180 ? `${meal.instructions.slice(0, 180).trim()}…` : meal.instructions;

  const viewButton = el('button', { class: 'btn btn--primary', type: 'button', text: 'View Recipe' });
  viewButton.addEventListener('click', () => openRecipeModal(meal.id));
  const againButton = el('button', { class: 'btn btn--ghost', type: 'button', text: 'Surprise me again' });
  againButton.addEventListener('click', handleSurprise);

  return el('article', { class: 'featured' },
    el('div', { class: 'featured__media' }, createImage(meal.thumb, meal.name, 'large')),
    el('div', { class: 'featured__body' },
      el('p', { class: 'featured__label', text: 'Your surprise meal' }),
      el('h3', { class: 'featured__title', text: meal.name }),
      createTags(meal),
      excerpt ? el('p', { class: 'featured__excerpt', text: excerpt }) : '',
      el('div', { class: 'featured__actions' }, viewButton, createFavoriteButton(meal, { withLabel: true }), againButton)));
}

async function handleSurprise() {
  dom.surpriseBtn.disabled = true;
  dom.surpriseSection.hidden = false;
  showStatus(dom.surpriseResult, 'Picking something delicious…', { loading: true });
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
    img.addEventListener('load', () => {
      dom.heroImageWrap.replaceChildren(img);
      const button = el('button', { type: 'button', text: `Featured: ${meal.name}` });
      button.addEventListener('click', () => openRecipeModal(meal.id));
      dom.heroCaption.replaceChildren(button);
      dom.heroCaption.hidden = false;
    });
  } catch (error) {
    // Decorative only: keep the placeholder
  }
}

/* ---------- 8. Daily Meal Suggestion ---------- */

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
        el('p', { text: `Your ${slot.name.toLowerCase()} idea will appear here.` }));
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
  throw new Error(`Could not find a ${slot.name.toLowerCase()} idea.`);
}

async function generateDailyMeals() {
  if (state.dailyBusy) return;
  state.dailyBusy = true;
  dom.dailyBtn.disabled = true;
  dom.dailyBtn.textContent = 'Generating…';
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
    dom.dailyBtn.textContent = 'Generate Daily Meals';
  }
}

/* ---------- 9. Favorites (LocalStorage) ---------- */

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
  dom.favCount.setAttribute('aria-label', `${count} favorites`);
  document.querySelectorAll('.fav-btn').forEach((button) => setFavoriteButtonState(button, isFavorite(button.dataset.id)));
  renderFavorites();
}

function renderFavorites() {
  dom.favoritesEmpty.hidden = state.favorites.length > 0;
  dom.favoritesGrid.replaceChildren(...state.favorites.map((meal) => createMealCard(meal, { showRemove: true })));
}

/* ---------- 10. Recipe modal ---------- */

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
    links.append(el('a', { class: 'btn btn--ghost btn--small', href: source, target: '_blank', rel: 'noopener noreferrer', text: 'Original source' }));
  }

  const video = el('div', { class: 'recipe__video' }, el('h3', { text: 'Video' }));
  if (youtube) {
    video.append(el('a', { class: 'btn btn--secondary', href: youtube, target: '_blank', rel: 'noopener noreferrer', text: 'Watch on YouTube' }));
  } else {
    video.append(el('p', { class: 'muted', text: 'No video is available for this recipe.' }));
  }

  return el('article', { class: 'recipe' },
    el('div', { class: 'recipe__hero' },
      el('div', { class: 'recipe__image' }, createImage(meal.thumb, meal.name, 'large')),
      el('div', { class: 'recipe__info' }, el('h2', { text: meal.name }), createTags(meal), links)),
    el('div', { class: 'recipe__content' },
      el('section', {}, el('h3', { text: 'Ingredients' }),
        meal.ingredients.length ? ingredientList : el('p', { class: 'muted', text: 'No ingredient information is available.' })),
      el('section', {}, el('h3', { text: 'Cooking Instructions' }),
        steps.length ? el('ol', { class: 'steps' }, ...steps.map((step) => el('li', { text: step })))
                     : el('p', { class: 'muted', text: 'No cooking instructions are available.' })),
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
  showStatus(holder, 'Loading recipe…', { loading: true, kind: 'loading' });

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

/* ---------- 11. Navigation ---------- */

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

/* ---------- 12. Init ---------- */

function bindEvents() {
  dom.searchForm.addEventListener('submit', handleSearchSubmit);
  dom.clearSearchBtn.addEventListener('click', clearSearch);
  dom.surpriseBtn.addEventListener('click', handleSurprise);
  dom.dailyBtn.addEventListener('click', generateDailyMeals);
  dom.loadMoreBtn.addEventListener('click', () => renderNextRecipes(state.recipeRequestId));

  dom.categorySelect.addEventListener('change', () => {
    state.category = dom.categorySelect.value;
    state.query = '';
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
