export const isReduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Splits an element's text into word > char spans (accessible: label on parent, spans hidden). */
export function splitChars(el) {
  const text = (el.dataset.text || el.textContent).trim();
  el.setAttribute('aria-label', text);
  el.textContent = '';
  const words = text.split(/\s+/);
  words.forEach((w, wi) => {
    const ws = document.createElement('span');
    ws.className = 'w';
    ws.setAttribute('aria-hidden', 'true');
    [...w].forEach((ch) => {
      const c = document.createElement('span');
      c.className = 'c';
      c.textContent = ch;
      ws.appendChild(c);
    });
    el.appendChild(ws);
    if (wi < words.length - 1) el.appendChild(document.createTextNode(' '));
  });
  return [...el.querySelectorAll('.c')];
}

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Elegant placeholder markup for replaceable images. */
export function placeholderHTML(label) {
  return `<div class="ph__inner">
    <svg class="ph__arch" viewBox="0 0 200 300" aria-hidden="true"><path d="M20 290V110C20 55 56 18 100 18s80 37 80 92v180" fill="none" stroke="currentColor" stroke-width="1"/><path d="M36 290V112C36 66 64 34 100 34s64 32 64 78v178" fill="none" stroke="currentColor" stroke-width=".5" opacity=".6"/></svg>
    <span class="ph__mono">A<i>&amp;</i>L</span>
    <span class="ph__label">${label}</span>
  </div>`;
}
