import gsap from 'gsap';
import { CONFIG } from '../config.js';
import { STRINGS } from '../i18n.js';

export function initRSVP({ onOpen, onClose, onWish, getLang }) {
  const dlg = document.getElementById('rsvp');
  const form = document.getElementById('rsvpForm');
  const done = document.getElementById('rsvpDone');
  const err = document.getElementById('rsvpErr');
  const btn = document.getElementById('rsvpSubmit');
  let opener = null;

  function open(e) {
    opener = e?.currentTarget || null;
    form.hidden = false;
    done.hidden = true;
    err.textContent = '';
    dlg.showModal();
    onOpen?.();
    gsap.fromTo(dlg, { opacity: 0, y: 24, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'power3.out' });
  }

  function close() {
    gsap.to(dlg, { opacity: 0, y: 14, duration: 0.22, onComplete: () => dlg.close() });
  }

  dlg.addEventListener('close', () => {
    onClose?.();
    opener?.focus?.();
  });
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close();
  });

  document.querySelectorAll('[data-open-rsvp]').forEach((el) => el.addEventListener('click', open));
  document.getElementById('rsvpClose').addEventListener('click', close);
  document.getElementById('rsvpDoneClose').addEventListener('click', close);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.textContent = '';
    const fd = new FormData(form);
    const name = (fd.get('name') || '').toString().trim();
    const message = (fd.get('message') || '').toString().trim();

    const t = STRINGS[getLang?.() || 'ar'];
    if (!name) {
      err.textContent = t.errName;
      form.elements.name.focus();
      return;
    }
    if (!message) {
      err.textContent = t.errMsg;
      form.elements.message.focus();
      return;
    }

    const payload = {
      name,
      message,
      event: `${CONFIG.groom} & ${CONFIG.bride} — 25.12.2026 · ${CONFIG.venue}`,
      sentAt: new Date().toISOString(),
    };

    btn.disabled = true;
    try {
      if (CONFIG.rsvp.endpoint) {
        const res = await fetch(CONFIG.rsvp.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error('Request failed');
      } else if (CONFIG.rsvp.mailto) {
        const body = `From: ${payload.name}\nWish: ${payload.message}`;
        window.location.href = `mailto:${CONFIG.rsvp.mailto}?subject=${encodeURIComponent(`Wedding Wish — ${payload.name}`)}&body=${encodeURIComponent(body)}`;
      }
    } catch {
      err.textContent = 'Unable to send right now. Please try again.';
      btn.disabled = false;
      return;
    }

    btn.disabled = false;
    form.reset();

    // Launch the guest's wish directly into the floating sky!
    close();
    const finalSec = document.getElementById('final');
    if (finalSec) {
      const y = finalSec.offsetTop + Math.max(0, finalSec.offsetHeight - window.innerHeight) * 0.55;
      if (Math.abs(window.scrollY - y) > window.innerHeight * 0.4) {
        window.scrollTo({ top: Math.round(y), behavior: 'smooth' });
      }
    }
    setTimeout(() => onWish?.(name, message), 320);
  });
}
