import gsap from 'gsap';

const STORAGE_KEY = 'ahmed-lobna-wishes-v1';

// Thoughtfully distributed sky slots around the edges so floating wishes never block the center card
const SLOTS = [
  { x: 6, y: 12, d: 6.2, s: 0.98 },
  { x: 74, y: 14, d: 7.1, s: 1.0 },
  { x: 4, y: 42, d: 6.8, s: 0.94 },
  { x: 76, y: 44, d: 7.4, s: 0.96 },
  { x: 9, y: 74, d: 6.5, s: 0.95 },
  { x: 72, y: 72, d: 7.0, s: 0.97 },
  { x: 38, y: 8, d: 7.6, s: 0.92 },
  { x: 22, y: 20, d: 6.9, s: 0.93 },
  { x: 58, y: 18, d: 6.4, s: 0.94 },
];

export function initWishesSky() {
  const sky = document.getElementById('wishesSky');
  const countEl = document.getElementById('wishesCount');
  if (!sky) return { addWish: () => {} };

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  function save(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(-18)));
    } catch {
      // ignore storage quota errors
    }
  }

  function updateCount(n) {
    if (!countEl) return;
    countEl.textContent =
      n === 0
        ? 'Be the first to leave a wish floating in the sky'
        : n === 1
          ? '1 wish floating in the sky · Leave yours via RSVP'
          : `${n} wishes floating in the sky · Leave yours via RSVP`;
  }

  function createBubble(wish, index, animateLaunch = false) {
    const slot = SLOTS[index % SLOTS.length];
    const jitterX = ((index * 17) % 7) - 3;
    const jitterY = ((index * 13) % 7) - 3;

    const el = document.createElement('figure');
    el.className = 'wish-float';
    if (animateLaunch) el.classList.add('wish-float--new');
    el.style.setProperty('--x', `${Math.max(3, Math.min(78, slot.x + jitterX))}%`);
    el.style.setProperty('--y', `${Math.max(8, Math.min(78, slot.y + jitterY))}%`);
    el.style.setProperty('--dur', `${slot.d}s`);
    el.style.setProperty('--delay', `${-((index * 1.3) % 6)}s`);

    const quote = document.createElement('blockquote');
    quote.textContent = `“${wish.message}”`;
    const author = document.createElement('figcaption');
    author.textContent = `— ${wish.name}`;

    el.append(quote, author);
    sky.appendChild(el);

    if (animateLaunch) {
      gsap.fromTo(
        el,
        { y: 180, scale: 0.72, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 1.35, ease: 'power3.out' },
      );
    }
    return el;
  }

  const list = load();
  list.slice(-SLOTS.length).forEach((w, i) => createBubble(w, i, false));
  updateCount(list.length);

  function addWish(name, message) {
    const cleanMsg = (message || '').trim();
    const cleanName = (name || '').trim();
    if (!cleanMsg || !cleanName) return;

    const current = load();
    const entry = { name: cleanName, message: cleanMsg, at: Date.now() };
    current.push(entry);
    save(current);

    // Keep DOM clean if there are many wishes
    while (sky.children.length >= SLOTS.length) {
      sky.firstElementChild?.remove();
    }
    createBubble(entry, current.length - 1, true);
    updateCount(current.length);
  }

  return { addWish };
}
