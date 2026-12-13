import '@fontsource/bodoni-moda/400.css';
import '@fontsource/bodoni-moda/500.css';
import '@fontsource/allura/400.css';
import '@fontsource/cormorant-garamond/300.css';
import '@fontsource/cormorant-garamond/300-italic.css';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/aref-ruqaa/400.css';
import '@fontsource/aref-ruqaa/700.css';
import '@fontsource/cairo/400.css';
import '@fontsource/cairo/500.css';
import '@fontsource/cairo/600.css';
import '@fontsource/cairo/700.css';
import './styles.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { CONFIG } from './config.js';
import { STRINGS } from './i18n.js';
import { isReduced } from './modules/utils.js';
import { initVenueMap } from './modules/map.js';
import { initRSVP } from './modules/rsvp.js';
import { initWishesSky } from './modules/wishes.js';
import { createWorld } from './three/world.js';
import { createCameraRig } from './three/cameraRig.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = isReduced();
const isMobile = () => window.innerWidth <= 860;
const root = document.documentElement;
if (reduced) root.classList.add('reduce');
root.classList.add('is-locked');

let lenis = null;
let world = null;
let camRig = null;
let wishesApi = null;
let worldActive = false;
let theme = localStorage.getItem('wedding-theme') === 'light' ? 'light' : 'dark';
let lang = localStorage.getItem('wedding-lang') === 'en' ? 'en' : 'ar';
const isTouch = () => matchMedia('(pointer: coarse)').matches;

function updateThemeLabels() {
  const t = STRINGS[lang];
  $$('[data-theme-toggle]').forEach((btn) => {
    const icon = btn.querySelector('.theme-toggle__icon');
    const label = btn.querySelector('.theme-toggle__label');
    if (icon) icon.textContent = theme === 'light' ? '☾' : '☀';
    if (label) label.textContent = theme === 'light' ? t.themeDark : t.themeLight;
    btn.setAttribute('aria-label', theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode');
  });
}

function applyTheme(next) {
  theme = next === 'light' ? 'light' : 'dark';
  root.setAttribute('data-theme', theme);
  localStorage.setItem('wedding-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#f4eee4' : '#080706');
  updateThemeLabels();
  world?.setTheme(theme);
}

function applyLang(next) {
  lang = next === 'en' ? 'en' : 'ar';
  const t = STRINGS[lang];
  root.lang = lang;
  root.dir = t.dir;
  document.title = t.title;
  localStorage.setItem('wedding-lang', lang);

  $$('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (typeof t[key] === 'string') el.textContent = t[key];
  });
  $$('[data-cd-label]').forEach((el) => {
    const u = el.dataset.cdLabel;
    if (t.cdUnits[u]) el.textContent = t.cdUnits[u];
  });
  $$('[data-lang-label]').forEach((el) => {
    el.textContent = t.langSwitch;
  });

  const monoHtml = lang === 'ar' ? 'أحمد <em>و</em> لبنى' : 'A <em>&amp;</em> L';
  const topMono = $('#topbarMono');
  if (topMono) topMono.innerHTML = monoHtml;
  const loadMono = $('#loaderMono');
  if (loadMono) loadMono.innerHTML = monoHtml;

  const nameInput = $('#wishNameInput');
  if (nameInput) nameInput.placeholder = t.phName;
  const msgInput = $('#wishMsgInput');
  if (msgInput) msgInput.placeholder = t.phMsg;

  // Update Story chapter cards cleanly
  const cards = $$('.story-card');
  t.story.forEach((c, i) => {
    if (!cards[i]) return;
    const noEl = cards[i].querySelector('.story-card__no');
    const tiEl = cards[i].querySelector('.story-card__title');
    const txEl = cards[i].querySelector('.story-card__text');
    if (noEl) noEl.textContent = lang === 'ar' ? `الفصل ${c.no}` : `Chapter ${c.no}`;
    if (tiEl) tiEl.textContent = c.title;
    if (txEl) txEl.textContent = c.text;
  });

  updateThemeLabels();
  wishesApi?.refreshText?.();
  world?.setLang(lang);
}

function initControls() {
  applyTheme(theme);
  applyLang(lang);
  $$('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => applyTheme(theme === 'dark' ? 'light' : 'dark'));
  });
  $$('[data-lang-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => applyLang(lang === 'ar' ? 'en' : 'ar'));
  });
}

/* ───────── Static Editorial Content ───────── */
function buildStoryOverlay() {
  const host = $('#storyCards');
  const dots = $('#storyDots');
  host.innerHTML = CONFIG.story
    .map(
      (c, i) => `
      <article class="story-card ${i % 2 === 0 ? 'story-card--right' : 'story-card--left'}" data-story-idx="${i}">
        <span class="story-card__no">Chapter ${c.no}</span>
        <h3 class="story-card__title">${c.title}</h3>
        <p class="story-card__text">${c.text}</p>
      </article>`,
    )
    .join('');
  dots.innerHTML = CONFIG.story.map((_, i) => `<li class="${i === 0 ? 'on' : ''}"></li>`).join('');
}

/* ───────── Live Countdown (drives both 3D monoliths and accessible mobile readout) ───────── */
function startCountdown() {
  const els = {
    days: $('[data-cd="days"]'),
    hours: $('[data-cd="hours"]'),
    minutes: $('[data-cd="minutes"]'),
    seconds: $('[data-cd="seconds"]'),
  };
  const pad = (n) => String(n).padStart(2, '0');
  function tick() {
    const diff = Math.max(0, CONFIG.date.getTime() - Date.now());
    const d = pad(Math.floor(diff / 864e5));
    const h = pad(Math.floor((diff / 36e5) % 24));
    const m = pad(Math.floor((diff / 6e4) % 60));
    const s = pad(Math.floor((diff / 1e3) % 60));
    if (els.days) els.days.textContent = d;
    if (els.hours) els.hours.textContent = h;
    if (els.minutes) els.minutes.textContent = m;
    if (els.seconds) els.seconds.textContent = s;
    world?.updateCountdown(d, h, m, s);
  }
  tick();
  setInterval(tick, 1000);
}

/* ───────── Scroll-Synchronized Editorial Overlays ───────── */
function initScrollChoreography() {
  // Scroll rail progress
  gsap.to('#scrollRail', {
    scaleY: 1,
    ease: 'none',
    scrollTrigger: { start: 0, end: 'max', scrub: true },
  });

  // Nav active state & smooth jump links
  const navLinks = $$('.topbar__nav a[data-goto]');
  $$('[data-goto]').forEach((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const target = $(a.dataset.goto);
      if (!target) return;
      if (lenis) lenis.scrollTo(target, { duration: 2.0, easing: (x) => 1 - Math.pow(1 - x, 4) });
      else target.scrollIntoView({ behavior: 'smooth' });
    });
  });
  navLinks.forEach((link) => {
    const sec = $(link.dataset.goto);
    if (!sec) return;
    ScrollTrigger.create({
      trigger: sec,
      start: 'top 45%',
      end: 'bottom 45%',
      onToggle: (s) => link.classList.toggle('is-active', s.isActive),
    });
  });

  if (reduced) return;

  // Scene 02 · Hero copy fades smoothly as camera passes through the floral arch
  gsap.to('.hero-copy, #scrollCue', {
    autoAlpha: 0,
    y: -36,
    ease: 'none',
    scrollTrigger: { trigger: '#hero', start: 'top top', end: '55% top', scrub: 1 },
  });

  // Scene 03 · Countdown heading reveal
  gsap.fromTo(
    '#countdown .display-title',
    { y: 26, opacity: 0 },
    {
      y: 0,
      opacity: 1,
      ease: 'power3.out',
      scrollTrigger: { trigger: '#countdown', start: 'top 75%', end: '28% top', scrub: 1 },
    },
  );
  gsap.to('.cd-header, .cd-mobile', {
    autoAlpha: 0,
    y: -24,
    ease: 'none',
    scrollTrigger: { trigger: '#countdown', start: '65% top', end: 'bottom top', scrub: 1 },
  });

  // Scene 04 · Chapters synchronized to camera weaving past the 3 framed plates
  const cards = $$('.story-card');
  const dots = $$('#storyDots li');
  ScrollTrigger.create({
    trigger: '#story',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate: (self) => {
      const p = self.progress;
      const idx = Math.min(cards.length - 1, Math.floor(p * cards.length));
      dots.forEach((d, i) => d.classList.toggle('on', i === idx));
      cards.forEach((card, i) => {
        const start = i / cards.length;
        const end = (i + 1) / cards.length;
        const mid = (start + end) / 2;
        const dist = Math.abs(p - mid) / ((end - start) * 0.5);
        const alpha = gsap.utils.clamp(0, 1, 1.35 - dist * 1.45);
        card.style.opacity = alpha.toFixed(3);
      });
    },
  });

  // Scene 05 · Wedding Day venue caption
  gsap.fromTo(
    '.day-overlay',
    { autoAlpha: 0, y: 24 },
    {
      autoAlpha: 1,
      y: 0,
      scrollTrigger: { trigger: '#day', start: '10% top', end: '40% top', scrub: 1 },
    },
  );
  gsap.to('.day-overlay', {
    autoAlpha: 0,
    y: -20,
    scrollTrigger: { trigger: '#day', start: '72% top', end: 'bottom top', scrub: 1 },
  });

  // Scene 06 · Venue & Map panel entrance
  gsap.fromTo(
    '.venue-panel, .venue-map-wrap',
    { y: 36, opacity: 0 },
    {
      y: 0,
      opacity: 1,
      stagger: 0.12,
      ease: 'power3.out',
      scrollTrigger: { trigger: '#venue', start: 'top 70%', end: '25% top', scrub: 1 },
    },
  );

  // Scene 07 · Final invitation card
  gsap.fromTo(
    '.final-card',
    { y: 32, opacity: 0, scale: 0.97 },
    {
      y: 0,
      opacity: 1,
      scale: 1,
      ease: 'power3.out',
      scrollTrigger: { trigger: '#final', start: 'top 68%', end: '30% top', scrub: 1 },
    },
  );
}

/* ───────── 3D World Render Loop ───────── */
function startWorldLoop() {
  const t0 = performance.now();
  gsap.ticker.add(() => {
    if (!world || !camRig || !worldActive) return;
    const { pos, look, storyProgress, dayProgress } = camRig.update(isMobile(), reduced);
    world.render((performance.now() - t0) / 1000, storyProgress, dayProgress, pos, look);
  });
}

/* ───────── Intro → Main 3D World Transition ───────── */
function enterWorld() {
  worldActive = true;
  const intro = $('#intro');
  gsap.to(intro, {
    autoAlpha: 0,
    duration: 1.0,
    ease: 'power2.inOut',
    onComplete: () => { intro.hidden = true; },
  });
  root.classList.remove('is-locked');
  lenis?.start();
  ScrollTrigger.refresh();
  gsap.fromTo('.hero-copy', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 1.2, delay: 0.25, ease: 'power3.out' });
  gsap.fromTo('#topbar', { autoAlpha: 0, y: -12 }, { autoAlpha: 1, y: 0, duration: 1.0, delay: 0.35, ease: 'power2.out' });
}

function startIntro() {
  const intro = $('#intro');
  intro.hidden = false;
  worldActive = true; // render the 3D sky & palace behind the silk curtains so it's ready instantly!

  gsap.fromTo('#introCard', { autoAlpha: 0, y: 20, scale: 0.98 }, { autoAlpha: 1, y: 0, scale: 1, duration: 1.0, ease: 'power3.out' });

  let opened = false;
  function reveal(fast = false) {
    if (opened) return;
    opened = true;
    if (fast || reduced) {
      enterWorld();
      return;
    }
    const tl = gsap.timeline({ onComplete: () => { intro.hidden = true; } });
    tl.to('#introCard, .intro__seam, .intro__skip, .intro__controls', {
      autoAlpha: 0,
      scale: 0.96,
      duration: 0.55,
      ease: 'power2.inOut',
    }, 0)
      .to('.intro__curtain--left', { xPercent: -102, duration: 1.25, ease: 'power4.inOut' }, 0.25)
      .to('.intro__curtain--right', { xPercent: 102, duration: 1.25, ease: 'power4.inOut' }, 0.25)
      .add(() => {
        root.classList.remove('is-locked');
        lenis?.start();
        ScrollTrigger.refresh();
        camRig?.refresh?.();
        gsap.fromTo('.hero-copy', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 1.1, ease: 'power3.out' });
        gsap.fromTo('#topbar', { autoAlpha: 0, y: -12 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power2.out' });
      }, 0.65);
  }

  $('#openBtn').addEventListener('click', () => reveal(false));
  $('#skipBtn').addEventListener('click', () => reveal(true));
  $('#openBtn').focus({ preventScroll: true });
}

/* ───────── Boot ───────── */
async function boot() {
  const bar = $('#loaderBar');
  const setProgress = (v) => gsap.to(bar, { scaleX: v, duration: 0.35, ease: 'power2.out', overwrite: true });
  setProgress(0.12);

  buildStoryOverlay();
  initVenueMap();
  wishesApi = initWishesSky(() => lang);
  initControls();
  initRSVP({
    onOpen: () => lenis?.stop(),
    onClose: () => lenis?.start(),
    onWish: (name, msg) => wishesApi.addWish(name, msg),
    getLang: () => lang,
  });

  await Promise.race([
    Promise.all([
      document.fonts.load('400 140px "Diwani Letter"', 'أحمد و لبنى').catch(() => {}),
      document.fonts.load('700 140px "Aref Ruqaa"', 'أحمد و لبنى'),
      document.fonts.load('400 140px "Aref Ruqaa"', 'أحمد و لبنى'),
      document.fonts.load('600 40px Cairo', 'أحمد و لبنى'),
      document.fonts.load('400 120px Allura', 'Ahmed Lobna'),
      document.fonts.load('400 60px "Bodoni Moda"', '25 DECEMBER 2026'),
    ]).then(() => document.fonts.ready),
    new Promise((r) => setTimeout(r, 3000)),
  ]);
  setProgress(0.3);

  try {
    world = await createWorld({
      canvas: $('#worldCanvas'),
      isMobile: isMobile(),
      reduced,
      onProgress: (p) => setProgress(0.3 + p * 0.65),
    });
    world.setTheme(theme);
    world.setLang(lang);
    camRig = createCameraRig();
  } catch (e) {
    console.error('3D world initialization failed:', e);
  }

  startCountdown();

  // Use Lenis on desktop mouse-wheel; keep native silky 60fps momentum scroll on touch/mobile devices!
  if (!reduced && !isTouch()) {
    lenis = new Lenis({ lerp: 0.08, wheelMultiplier: 0.9, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }

  initScrollChoreography();
  startWorldLoop();

  setProgress(1);
  await new Promise((r) => setTimeout(r, 380));
  gsap.to('#loader', { autoAlpha: 0, duration: 0.7, onComplete: () => $('#loader').remove() });

  if (reduced) {
    $('#intro').remove();
    enterWorld();
  } else {
    startIntro();
  }
}

boot();
