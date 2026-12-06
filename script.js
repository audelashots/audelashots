const cards = [...document.querySelectorAll('.photo-card')];
// Charge les photos locales ; en cas d'absence, conserve la vignette de remplacement.
cards.forEach(card => {
  const visual = card.querySelector('.photo-visual');
  const photo = document.createElement('img');
  photo.className = 'actual-photo';
  photo.src = card.dataset.src;
  photo.alt = '';
  photo.loading = 'lazy';
  photo.decoding = 'async';
  photo.onload = () => {
    visual.classList.add('has-photo');
    visual.classList.remove('is-missing');
    visual.querySelector('.scene-label')?.setAttribute('hidden', '');
  };
  photo.onerror = () => {
    photo.remove();
    visual.classList.add('is-missing');
  };
  visual.prepend(photo);
});
const collections = [...document.querySelectorAll('.collection')];
const gameMap = new Map();
collections.forEach(collection => {
  const gameKey = collection.dataset.game;
  const photoCount = collection.querySelectorAll('.photo-card').length;
  collection.querySelector('.photo-count').textContent = `${String(photoCount).padStart(2, '0')} CAPTURES`;
  if (!gameMap.has(gameKey)) {
    gameMap.set(gameKey, {
      key: gameKey,
      name: collection.dataset.gameName,
      collections: [],
      photoCount: 0,
      updatedAt: 0
    });
  }
  const game = gameMap.get(gameKey);
  game.collections.push(collection);
  game.photoCount += photoCount;
  const updatedAt = Date.parse(collection.dataset.updated || '');
  if (!Number.isNaN(updatedAt)) game.updatedAt = Math.max(game.updatedAt, updatedAt);
});
const games = [...gameMap.values()].reverse()
  .map((game, homeOrder) => ({ ...game, homeOrder }))
  .sort((a, b) => b.updatedAt - a.updatedAt || a.homeOrder - b.homeOrder);
const collectionList = document.getElementById('collection-list');
games.forEach(game => {
  game.collections.sort((a, b) => {
    const aUpdatedAt = Date.parse(a.dataset.updated || '');
    const bUpdatedAt = Date.parse(b.dataset.updated || '');
    return (Number.isNaN(bUpdatedAt) ? 0 : bUpdatedAt) -
      (Number.isNaN(aUpdatedAt) ? 0 : aUpdatedAt);
  });
  game.collections.forEach(collection => collectionList.append(collection));
});
const initialGames = games.slice(0, 3);
const gameOptions = document.getElementById('game-options');
const gameToggle = document.getElementById('all-games-toggle');
const gameDialog = document.getElementById('all-games-dialog');
const allGameOptions = document.getElementById('all-game-options');
const gameSearch = document.getElementById('game-search');
const noGameResults = document.getElementById('no-game-results');
const gameTitle = document.getElementById('selected-game-title');
const gameSummary = document.getElementById('selected-game-summary');
const featuredLinks = document.getElementById('featured-game-links');
const seriesBrowser = document.getElementById('series-browser');
const seriesSelect = document.getElementById('series-select');
let selectedGame = null;

function createGameButton(game, index, className) {
  const button = document.createElement('button');
  const number = document.createElement('span');
  const name = document.createElement('span');
  const details = document.createElement('span');
  button.type = 'button';
  button.className = className;
  button.dataset.game = game.key;
  button.dataset.gameChoice = '';
  button.setAttribute('aria-pressed', 'false');
  number.className = 'game-number';
  number.textContent = String(index + 1).padStart(2, '0');
  name.className = 'game-name';
  name.textContent = game.name;
  details.className = 'game-details';
  details.textContent = `${game.collections.length} ${game.collections.length === 1 ? 'série' : 'séries'} · ${game.photoCount} photos`;
  button.append(number, name, details);
  button.addEventListener('click', () => {
    selectGame(game.key);
    if (className === 'featured-game-link') {
      document.getElementById('galerie').scrollIntoView({ behavior: 'smooth' });
    }
  });
  return button;
}

function renderGameOptions() {
  gameOptions.replaceChildren(...initialGames.map((game, index) => createGameButton(game, index, 'game-choice')));
  allGameOptions.replaceChildren(...games.map((game, index) => createGameButton(game, index, 'dialog-game-choice')));
  gameToggle.hidden = games.length <= initialGames.length;
}

document.getElementById('featured-game-count').textContent = String(initialGames.length).padStart(2, '0');
featuredLinks.replaceChildren(...initialGames.map((game, index) => {
  const link = createGameButton(game, index, 'featured-game-link');
  link.setAttribute('aria-label', `Afficher les galeries de ${game.name}`);
  return link;
}));
gameToggle.addEventListener('click', () => {
  gameDialog.showModal();
  gameSearch.value = '';
  filterGameDialog('');
  gameSearch.focus();
});
document.getElementById('close-game-dialog').addEventListener('click', () => gameDialog.close());
gameDialog.addEventListener('click', event => {
  if (event.target === gameDialog) gameDialog.close();
});

function filterGameDialog(query) {
  const normalizedQuery = query.trim().toLocaleLowerCase('fr');
  let visibleCount = 0;
  allGameOptions.querySelectorAll('.dialog-game-choice').forEach(button => {
    const matches = button.querySelector('.game-name').textContent.toLocaleLowerCase('fr').includes(normalizedQuery);
    button.hidden = !matches;
    if (matches) visibleCount += 1;
  });
  noGameResults.hidden = visibleCount > 0;
}

gameSearch.addEventListener('input', () => filterGameDialog(gameSearch.value));
const lightbox = document.getElementById('lightbox');
const image = document.getElementById('lightbox-image');
const lightboxPhotoFrame = document.querySelector('.lightbox-photo-frame');
const fallback = document.getElementById('image-fallback');
const title = document.getElementById('lightbox-title');
const meta = document.getElementById('lightbox-meta');
const counter = document.getElementById('lightbox-counter');
const download = document.getElementById('download-photo');
const lightboxImageWrap = document.querySelector('.lightbox-image-wrap');
let current = 0;
let visibleCards = cards;
let lastFocusedCard = null;
let swipeStart = null;

lightboxImageWrap.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
  swipeStart = { x: event.clientX, y: event.clientY };
});
lightboxImageWrap.addEventListener('pointerup', event => {
  if (!swipeStart) return;
  const deltaX = event.clientX - swipeStart.x;
  const deltaY = event.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.abs(deltaX) < 48 || Math.abs(deltaX) < Math.abs(deltaY) * 1.2) return;
  showPhoto(current + (deltaX < 0 ? 1 : -1));
});
lightboxImageWrap.addEventListener('pointercancel', () => { swipeStart = null; });

function selectGame(gameKey) {
  selectedGame = gameKey;
  const game = gameMap.get(gameKey);
  seriesSelect.replaceChildren();
  if (game.collections.length > 1) {
    const defaultSeriesLabel = game.collections.length > 2 ? 'Par défaut' : 'Toutes les séries';
    seriesSelect.add(new Option(defaultSeriesLabel, ''));
  }
  game.collections.forEach(collection => {
    const seriesName = collection.querySelector('.collection-title h3').textContent.trim();
    seriesSelect.add(new Option(seriesName, collection.dataset.collection));
  });
  seriesSelect.value = game.collections.length === 1 ? game.collections[0].dataset.collection : '';
  seriesBrowser.hidden = game.collections.length === 0;
  updateVisibleCollection();
  gameTitle.textContent = game.name;
  gameSummary.textContent = `${game.collections.length} ${game.collections.length === 1 ? 'série' : 'séries'} · ${game.photoCount} photos`;
  document.querySelectorAll('[data-game-choice]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.game === gameKey));
  });
  if (gameDialog.open) gameDialog.close();
}

function updateVisibleCollection() {
  const seriesKey = seriesSelect.value;
  const recentSeries = new Set(
    gameMap.get(selectedGame).collections
      .slice(0, 2)
      .map(collection => collection.dataset.collection)
  );
  collections.forEach(section => {
    const isSelectedSeries = seriesKey
      ? section.dataset.collection === seriesKey
      : recentSeries.has(section.dataset.collection);
    section.hidden = section.dataset.game !== selectedGame || !isSelectedSeries;
    if (!section.hidden) updateCarouselControls(section);
  });
  visibleCards = cards.filter(card => !card.closest('.collection').hidden);
  const emptyState = document.getElementById('empty-state');
  emptyState.textContent = seriesKey
    ? 'Aucune photo n’est encore disponible pour cette série.'
    : 'Aucune photo n’est encore disponible pour ce jeu.';
  emptyState.hidden = visibleCards.length !== 0;
}

seriesSelect.addEventListener('change', updateVisibleCollection);

function updateCarouselControls(collection) {
  const gallery = collection.querySelector('.photo-grid');
  const controls = collection.querySelectorAll('.carousel-control');
  const atStart = gallery.scrollLeft <= 1;
  const atEnd = gallery.scrollLeft + gallery.clientWidth >= gallery.scrollWidth - 1;
  controls.forEach(button => {
    button.disabled = button.dataset.direction === '-1' ? atStart : atEnd;
  });
}

collections.forEach(collection => {
  const gallery = collection.querySelector('.photo-grid');
  collection.querySelectorAll('.carousel-control').forEach(button => {
    button.addEventListener('click', () => {
      gallery.scrollBy({
        left: gallery.clientWidth * Number(button.dataset.direction),
        behavior: 'auto'
      });
      updateCarouselControls(collection);
    });
  });
  gallery.addEventListener('scroll', () => updateCarouselControls(collection), { passive: true });
  updateCarouselControls(collection);
});
window.addEventListener('resize', () => collections.forEach(updateCarouselControls));

function showPhoto(index) {
  if (!visibleCards.length) return;
  current = (index + visibleCards.length) % visibleCards.length;
  const card = visibleCards[current];
  image.src = card.dataset.src;
  image.alt = card.dataset.title;
  title.textContent = card.dataset.title;
  meta.textContent = `${card.dataset.game} / ${card.dataset.series}`.toUpperCase();
  download.href = card.dataset.src;
  download.download = card.dataset.src.split('/').pop();
  fallback.hidden = true;
  image.hidden = false;
  lightboxPhotoFrame.classList.remove('has-photo');
  download.hidden = true;
  image.onerror = () => { image.hidden = true; lightboxPhotoFrame.classList.remove('has-photo'); fallback.hidden = false; download.hidden = true; };
  image.onload = () => { image.hidden = false; lightboxPhotoFrame.classList.add('has-photo'); fallback.hidden = true; download.hidden = false; };
  counter.textContent = `${String(current + 1).padStart(2, '0')} / ${String(visibleCards.length).padStart(2, '0')}`;
}
function openLightbox(card) {
  visibleCards = cards.filter(item => !item.closest('.collection').hidden);
  lastFocusedCard = card;
  showPhoto(visibleCards.indexOf(card));
  lightbox.classList.add('open');
  lightbox.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  document.getElementById('close-lightbox').focus();
}
function closeLightbox() {
  lightbox.classList.remove('open');
  lightbox.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  lastFocusedCard?.focus();
}
cards.forEach(card => card.addEventListener('click', () => openLightbox(card)));
document.getElementById('close-lightbox').addEventListener('click', closeLightbox);
document.getElementById('prev-photo').addEventListener('click', () => showPhoto(current - 1));
document.getElementById('next-photo').addEventListener('click', () => showPhoto(current + 1));
lightbox.addEventListener('click', event => { if (event.target === lightbox) closeLightbox(); });
document.addEventListener('keydown', event => {
  if (!lightbox.classList.contains('open')) return;
  if (event.key === 'Escape') closeLightbox();
  if (event.key === 'ArrowLeft') showPhoto(current - 1);
  if (event.key === 'ArrowRight') showPhoto(current + 1);
  if (event.key === 'Tab') {
    const focusable = [...lightbox.querySelectorAll('button:not([disabled]), a[href]:not([hidden])')];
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
});
document.getElementById('year').textContent = new Date().getFullYear();
renderGameOptions();
selectGame(initialGames[0]?.key);
