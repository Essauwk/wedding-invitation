import gsap from 'gsap';

const STORAGE_KEY = 'ahmed-lobna-wishes-v1';

const SLOTS = [
  { x: 6, y: 12, d: 6.2 },
  { x: 74, y: 14, d: 7.1 },
  { x: 4, y: 42, d: 6.8 },
  { x: 76, y: 44, d: 7.4 },
  { x: 9, y: 74, d: 6.5 },
  { x: 72, y: 72, d: 7.0 },
  { x: 38, y: 8, d: 7.6 },
  { x: 22, y: 20, d: 6.9 },
  { x: 58, y: 18, d: 6.4 },
];

export function initWishesSky() {
  const sky = document.getElementById('wishesSky');
  const countEl = document.getElementById('wishesCount');
  if (!sky) return { addWish: () => {} };

  let totalCount = 0;

  function loadLocal() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  function saveLocal(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(-18)));
    } catch { /* ignore */ }
  }

  function updateCount(n) {
    totalCount = n;
    if (!countEl) return;
    countEl.textContent =
      n === 0
        ? 'Be the first to leave a wish floating in the sky'
        : n === 1
          ? '1 wish floating in the sky'
          : `${n} wishes floating in the sky`;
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

  function renderList(list) {
    sky.innerHTML = '';
    const textOnly = list.filter((w) => w.message && w.message.trim());
    textOnly.slice(-SLOTS.length).forEach((w, i) => createBubble(w, i, false));
    updateCount(textOnly.length);
  }

  // Load permanent wishes exclusively from Neon Postgres in production.
  // Clears any old local test wishes (like "Mahmoud") so they never reappear after deploy.
  async function hydrate() {
    try {
      const res = await fetch('/api/wishes');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.wishes)) {
          try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
          renderList(data.wishes);
          return;
        }
      }
    } catch { /* local dev without serverless functions */ }
    if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      renderList(loadLocal());
    } else {
      renderList([]);
    }
  }
  hydrate();

  function addWish(name, message) {
    const cleanMsg = (message || '').trim();
    const cleanName = (name || '').trim();
    if (!cleanMsg || !cleanName) return;

    const local = loadLocal();
    local.push({ name: cleanName, message: cleanMsg, at: Date.now() });
    saveLocal(local);

    while (sky.children.length >= SLOTS.length) {
      sky.firstElementChild?.remove();
    }
    createBubble({ name: cleanName, message: cleanMsg }, totalCount, true);
    updateCount(totalCount + 1);
  }

  return { addWish };
}
