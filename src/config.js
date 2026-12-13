// ─────────────────────────────────────────────────────────────
//  Ahmed & Lobna — site configuration. Edit freely.
// ─────────────────────────────────────────────────────────────
export const CONFIG = {
  groom: 'Ahmed',
  bride: 'Lobna',
  // December 25, 2026 (local midnight). Add a time here if/when announced.
  date: new Date(2026, 11, 25, 0, 0, 0),
  venue: 'Tollip',

  // Exact Google Maps URL supplied for the event (opened by GET DIRECTIONS):
  mapsUrl: 'https://maps.app.goo.gl/BfX5tWNH9GEt5UDR8?g_st=ic',

  // Resolved destination from the supplied short link (do not invent details):
  mapsResolvedQuery: 'Mountain Rose hotel, First 6th of October, 6th of October City (3), Giza Governorate 3260440',
  mapsResolvedLabel: 'Mountain Rose Hotel · 6th of October City, Giza',

  // Optional: supply a Google Maps Embed API key to use the official Embed API v1.
  // Without a key, the embedded map still loads the exact resolved destination.
  googleMapsApiKey: '',

  // Replaceable images. Place files in /public/images and reference them,
  // e.g. '/images/story-1.jpg'. Empty string = refined architectural placeholder.
  images: {
    story: ['', '', ''],
    venue: '',
  },

  story: [
    {
      no: 'I',
      title: 'The Beginning',
      text: 'Replace this frame with your photograph in src/config.js.',
    },
    {
      no: 'II',
      title: 'The Journey',
      text: 'Replace this frame with your photograph in src/config.js.',
    },
    {
      no: 'III',
      title: 'Forever',
      text: 'Replace this frame with your photograph in src/config.js.',
    },
  ],

  // RSVP integration. Nothing is sent anywhere until you configure ONE of these:
  //  endpoint : any JSON POST backend (Formspree, Getform, Google Apps Script, your API…)
  //  mailto   : an email address to open in the guest's mail app
  rsvp: {
    endpoint: '',
    mailto: '',
  },
};
