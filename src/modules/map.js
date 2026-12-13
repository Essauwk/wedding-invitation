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

  // Replaceable venue image placeholder (never a fabricated photo of Tollip)
  if (CONFIG.images.venue) {
    photoHost.style.backgroundImage = `url(${CONFIG.images.venue})`;
    photoHost.classList.add('has-photo');
  } else {
    photoHost.innerHTML = placeholderHTML('Venue photo · replace in config');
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
