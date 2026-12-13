import gsap from 'gsap';
import { CONFIG } from '../config.js';

export function initRSVP({ onOpen, onClose, onWish }) {
  const dlg = document.getElementById('rsvp');
  const form = document.getElementById('rsvpForm');
  const done = document.getElementById('rsvpDone');
  const err = document.getElementById('rsvpErr');
  const btn = document.getElementById('rsvpSubmit');
  const guests = document.getElementById('guestsField');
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

  form.addEventListener('change', () => {
    guests.style.display = form.elements.attending.value === 'yes' ? '' : 'none';
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.textContent = '';
    const fd = new FormData(form);
    const name = (fd.get('name') || '').toString().trim();
    const message = (fd.get('message') || '').toString().trim();
    if (!name) {
      err.textContent = 'Please enter your name.';
      form.elements.name.focus();
      return;
    }

    const attending = fd.get('attending') === 'yes';
    const payload = {
      name,
      attending,
      guests: attending ? Number(fd.get('guests')) : 0,
      message,
      event: `${CONFIG.groom} & ${CONFIG.bride} — 25.12.2026 · ${CONFIG.venue}`,
      sentAt: new Date().toISOString(),
    };

    btn.disabled = true;
    let note = '';
    try {
      if (CONFIG.rsvp.endpoint) {
        const res = await fetch(CONFIG.rsvp.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error('Request failed');
        note = message
          ? 'Your RSVP has been received and your wish is now floating in our sky.'
          : 'Your response has been received. We look forward to celebrating with you.';
      } else if (CONFIG.rsvp.mailto) {
        const body = `Guest: ${payload.name}\nAttendance: ${attending ? 'Joyfully accepts' : 'Regretfully declines'}\nGuests: ${payload.guests}\nWish: ${message}`;
        window.location.href = `mailto:${CONFIG.rsvp.mailto}?subject=${encodeURIComponent(`RSVP — ${payload.name}`)}&body=${encodeURIComponent(body)}`;
        note = 'Your mail application has been opened with your RSVP ready to send.';
      } else {
        note = message
          ? 'Your wish is now floating in the sky! (Connect an RSVP backend in src/config.js to receive responses.)'
          : 'Preview mode: no RSVP backend is configured yet. Add an endpoint or mailto address in src/config.js.';
      }
    } catch {
      err.textContent = 'Unable to send your response right now. Please try again.';
      btn.disabled = false;
      return;
    }

    btn.disabled = false;
    form.reset();
    guests.style.display = '';

    // If the guest left a wish, close the modal smoothly, scroll to Final, and launch their wish into the sky!
    if (message && onWish) {
      close();
      const finalSec = document.getElementById('final');
      if (finalSec) {
        const y = finalSec.offsetTop + Math.max(0, finalSec.offsetHeight - window.innerHeight) * 0.55;
        if (Math.abs(window.scrollY - y) > window.innerHeight * 0.4) {
          window.scrollTo({ top: Math.round(y), behavior: 'smooth' });
        }
      }
      setTimeout(() => onWish(name, message), 350);
      return;
    }

    document.getElementById('rsvpDoneMsg').textContent = note;
    form.hidden = true;
    done.hidden = false;
    gsap.fromTo('.rsvp-done > *', { opacity: 0, y: 12 }, { opacity: 1, y: 0, stagger: 0.08, duration: 0.45 });
  });
}
