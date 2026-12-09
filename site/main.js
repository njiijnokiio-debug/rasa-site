'use strict';

const menuToggle = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#navigation');
const mobile = window.matchMedia('(max-width: 1180px)');

function setMenu(open) {
  navigation.classList.toggle('open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
}

navigation.classList.add('enhanced');
menuToggle.hidden = false;
menuToggle.addEventListener('click', () => setMenu(!navigation.classList.contains('open')));
navigation.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || !mobile.matches) return;
  setMenu(false);
  if (!link.hash || link.pathname !== location.pathname) return;
  const target = document.getElementById(link.hash.slice(1));
  if (!target) return;
  target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
});
mobile.addEventListener('change', () => setMenu(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    setMenu(false);
    menuToggle.focus();
  }
});

const gallery = document.querySelector('#gallery-rail');
const filters = document.querySelector('.filters');
const galleryStatus = document.querySelector('#gallery-status');
const galleryEmpty = document.querySelector('#gallery-empty');
const galleryControls = document.querySelector('.gallery-controls');
const galleryPrev = galleryControls.querySelector('.gallery-prev');
const galleryNext = galleryControls.querySelector('.gallery-next');
const lightbox = document.querySelector('#lightbox');
const lightImage = lightbox.querySelector('img');
const lightStatus = document.querySelector('#light-status');
const lightPrev = lightbox.querySelector('.light-prev');
const lightNext = lightbox.querySelector('.light-next');
const close = lightbox.querySelector('.light-close');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let displayed = photos;
let active = 0;
let trigger;
let swipeStart;

function photoUrl(id, small = false) {
  const filename = String(id).padStart(2, '0');
  if (small) return `assets/photos/${filename}-preview.webp`;
  // The first 64 photos use the original JPEGs supplied by the center.
  return `assets/photos/${filename}-full.${id <= 64 ? 'jpg' : 'webp'}`;
}

function makeTile([id, , description, previewWidth, width, height], index) {
  const button = document.createElement('button');
  const img = document.createElement('img');
  button.type = 'button';
  button.className = 'gallery-image';
  button.tabIndex = -1;
  button.setAttribute('aria-label', `Увеличить фото: ${description}`);
  img.alt = '';
  img.loading = 'lazy';
  img.decoding = 'async';
  img.draggable = false;
  img.src = photoUrl(id, previewWidth < width);
  img.width = width;
  img.height = height;
  if (previewWidth < width) {
    img.srcset = `${photoUrl(id, true)} ${previewWidth}w, ${photoUrl(id)} ${width}w`;
    const coverScale = Math.max(1, (width / height) / (4 / 3));
    const mobileSize = Math.ceil(82 * coverScale);
    const desktopSize = Math.ceil(43 * coverScale);
    const maxSize = Math.ceil(620 * coverScale);
    img.sizes = `(max-width: 700px) ${mobileSize}vw, min(${desktopSize}vw, ${maxSize}px)`;
  }
  button.append(img);
  button.addEventListener('click', () => {
    trigger = button;
    active = index;
    showPhoto();
    lightbox.showModal();
    close.focus();
  });
  return button;
}

function updateGalleryControls() {
  const remaining = gallery.scrollWidth - gallery.clientWidth - gallery.scrollLeft;
  galleryControls.hidden = gallery.scrollWidth <= gallery.clientWidth + 2;
  galleryPrev.disabled = gallery.scrollLeft <= 2;
  galleryNext.disabled = remaining <= 2;
}

function renderGallery(category = 'all') {
  displayed = category === 'all' ? photos : photos.filter(([, type]) => type === category);
  gallery.replaceChildren(...displayed.map(makeTile));
  gallery.hidden = displayed.length === 0;
  galleryEmpty.hidden = displayed.length > 0;
  gallery.scrollTo({ left: 0, behavior: 'instant' });
  galleryStatus.textContent = displayed.length
    ? `Фотографий в категории: ${displayed.length}. Стрелки вправо и влево листают ленту. Enter открывает выбранный кадр.`
    : '';
  updateGalleryControls();
}

function moveGallery(direction) {
  const [first, second] = gallery.children;
  if (!second) return;
  const step = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
  gallery.scrollBy({ left: step * direction, behavior: reduceMotion.matches ? 'instant' : 'smooth' });
}

for (const [key, label] of Object.entries(categories)) {
  const filter = document.createElement('button');
  filter.type = 'button';
  filter.className = 'filter';
  filter.textContent = label;
  filter.setAttribute('aria-pressed', String(key === 'all'));
  filter.addEventListener('click', () => {
    filters.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
    filter.setAttribute('aria-pressed', 'true');
    renderGallery(key);
  });
  filters.append(filter);
}

galleryPrev.addEventListener('click', () => moveGallery(-1));
galleryNext.addEventListener('click', () => moveGallery(1));
gallery.addEventListener('scroll', updateGalleryControls, { passive: true });
gallery.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    moveGallery(event.key === 'ArrowLeft' ? -1 : 1);
  }
  if (event.target === gallery && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    const left = gallery.getBoundingClientRect().left;
    [...gallery.children].find(tile => tile.getBoundingClientRect().left >= left - 3)?.click();
  }
});
new ResizeObserver(updateGalleryControls).observe(gallery);
renderGallery();

function showPhoto() {
  const [id, , description] = displayed[active];
  lightImage.src = photoUrl(id);
  lightImage.alt = description;
  lightStatus.textContent = `${description} · ${active + 1} из ${displayed.length}`;
  lightPrev.disabled = lightNext.disabled = displayed.length < 2;
}

function stepPhoto(direction) {
  if (displayed.length < 2) return;
  active = (active + direction + displayed.length) % displayed.length;
  showPhoto();
}

close.addEventListener('click', () => lightbox.close());
lightPrev.addEventListener('click', () => stepPhoto(-1));
lightNext.addEventListener('click', () => stepPhoto(1));
lightbox.addEventListener('click', event => {
  if (event.target === lightbox || event.target.classList.contains('lightbox-layout')) lightbox.close();
});
lightbox.addEventListener('close', () => trigger?.focus({ preventScroll: true }));
lightbox.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    stepPhoto(event.key === 'ArrowLeft' ? -1 : 1);
  }
});
lightbox.addEventListener('touchstart', event => {
  swipeStart = event.touches.length === 1 ? event.touches[0] : null;
}, { passive: true });
lightbox.addEventListener('touchcancel', () => { swipeStart = null; });
lightbox.addEventListener('touchend', event => {
  if (!swipeStart) return;
  const end = event.changedTouches[0];
  const horizontal = end.clientX - swipeStart.clientX;
  const vertical = end.clientY - swipeStart.clientY;
  swipeStart = null;
  if (Math.abs(horizontal) > 48 && Math.abs(horizontal) > Math.abs(vertical) * 1.4) {
    stepPhoto(horizontal < 0 ? 1 : -1);
  }
}, { passive: true });

if (window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('on-view');
      observer.unobserve(entry.target);
    }
  }, { threshold: .12 });
  document.querySelectorAll('main .section-head, main .section-copy, .mission .centered')
    .forEach(element => observer.observe(element));
}
