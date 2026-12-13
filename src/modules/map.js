import { CONFIG } from '../config.js';
import { placeholderHTML } from './utils.js';

/**
 * Mounts the real interactive Google Map for the resolved destination of the
 * supplied short link, styled to harmonize with the obsidian & gold art direction.
 */
export function initVenueMap() {
  const mapHost = document.getElementById('venueMapFrame');
  const addrEl = document.getElementById('venueAddr');
  const dirBtn = document.getElementById('directionsBtn');
  const photoHost = document.getElementById('venuePhoto');

  dirBtn.href = CONFIG.mapsUrl;
  addrEl.textContent = CONFIG.mapsResolvedLabel;

  // Luxury engraved architectural venue crest (or custom venue photo if provided)
  if (CONFIG.images.venue) {
    photoHost.style.backgroundImage = `url(${CONFIG.images.venue})`;
    photoHost.classList.add('has-photo');
  } else {
    photoHost.innerHTML = `
      <div class="venue-crest">
        <svg class="venue-crest__svg" viewBox="0 0 280 96" aria-hidden="true">
          <path d="M24 88 V44 C24 18 52 8 140 8 C228 8 256 18 256 44 V88" fill="none" stroke="currentColor" stroke-width="1" opacity=".55"/>
          <path d="M40 88 V46 C40 26 64 18 140 18 C216 18 240 26 240 46 V88" fill="none" stroke="currentColor" stroke-width="0.6" opacity=".35"/>
          <line x1="16" y1="88" x2="264" y2="88" stroke="currentColor" stroke-width="0.8" opacity=".45"/>
        </svg>
        <span class="venue-crest__date">25 · 12 · 2026</span>
        <span class="venue-crest__sub" data-i18n="venueCrestSub">حفل الزفاف · 6 أكتوبر</span>
      </div>`;
  }

  const q = encodeURIComponent(CONFIG.mapsResolvedQuery);
  const src = CONFIG.googleMapsApiKey
    ? `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(CONFIG.googleMapsApiKey)}&q=${q}&zoom=15`
    : `https://maps.google.com/maps?q=${q}&t=&z=15&ie=UTF8&iwloc=&output=embed`;

  const iframe = document.createElement('iframe');
  iframe.title = 'Tollip — Wedding Venue Location on Google Maps';
  iframe.src = src;
  iframe.loading = 'eager';
  iframe.referrerPolicy = 'no-referrer-when-downgrade';
  iframe.tabIndex = -1;
  iframe.setAttribute('aria-hidden', 'true');
  mapHost.appendChild(iframe);

  // Transparent click-shield so scrolling over the map NEVER gets hijacked;
  // clicking anywhere on the map opens the exact Google Maps destination cleanly.
  const cover = document.createElement('a');
  cover.className = 'venue-map-cover';
  cover.href = CONFIG.mapsUrl;
  cover.target = '_blank';
  cover.rel = 'noopener noreferrer';
  cover.setAttribute('aria-label', 'Open Tollip location in Google Maps');
  mapHost.appendChild(cover);
}
