import '@fontsource/bodoni-moda/400.css';
import '@fontsource/allura/400.css';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import './vault.css';

const SESSION_KEY = 'ahmed-lobna-vault-pass';
const lockScreen = document.getElementById('lockScreen');
const board = document.getElementById('board');
const lockForm = document.getElementById('lockForm');
const passInput = document.getElementById('passInput');
const lockErr = document.getElementById('lockErr');
const unlockBtn = document.getElementById('unlockBtn');
const grid = document.getElementById('wishesGrid');
const emptyState = document.getElementById('emptyState');

let allWishes = [];
let activeFilter = 'all';
let adminPass = sessionStorage.getItem(SESSION_KEY) || '';

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function render() {
  document.getElementById('statTotal').textContent = String(allWishes.length);
  document.getElementById('statVideos').textContent = String(allWishes.filter((w) => w.video_url || w.has_db_video).length);
  document.getElementById('statText').textContent = String(allWishes.filter((w) => w.message).length);

  const list = allWishes.filter((w) => {
    if (activeFilter === 'video') return Boolean(w.video_url || w.has_db_video);
    if (activeFilter === 'text') return Boolean(w.message);
    return true;
  });

  grid.innerHTML = '';
  emptyState.hidden = list.length > 0;

  list.forEach((w) => {
    const card = document.createElement('article');
    card.className = 'card';

    const top = document.createElement('div');
    top.className = 'card__top';
    const nameEl = document.createElement('h2');
    nameEl.className = 'card__name';
    nameEl.textContent = w.name;
    const timeEl = document.createElement('span');
    timeEl.className = 'card__time';
    timeEl.textContent = formatDate(w.created_at);
    top.append(nameEl, timeEl);
    card.appendChild(top);

    if (w.message) {
      const msg = document.createElement('p');
      msg.className = 'card__msg';
      msg.textContent = `“${w.message}”`;
      card.appendChild(msg);
    }

    const hasVideo = Boolean(w.video_url || w.has_db_video);
    if (hasVideo) {
      const video = document.createElement('video');
      video.className = 'card__video';
      video.controls = true;
      video.playsInline = true;
      video.preload = 'auto';
      card.appendChild(video);

      if (w.has_db_video && !w.video_url) {
        fetch(`/api/wishes?admin=1&videoId=${encodeURIComponent(w.id)}`, {
          headers: { 'x-admin-pass': adminPass },
        })
          .then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.json();
          })
          .then(({ videoData, videoMime }) => {
            const b64Idx = String(videoData || '').indexOf('base64,');
            const cleanB64 = (b64Idx >= 0 ? videoData.slice(b64Idx + 7) : String(videoData || '')).replace(/\s+/g, '');
            const bin = atob(cleanB64);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            const blob = new Blob([bytes], { type: videoMime || 'video/webm' });
            const objUrl = URL.createObjectURL(blob);
            video.src = objUrl;
            video.load();
            const dlEl = card.querySelector('.card__dl');
            if (dlEl) {
              dlEl.href = objUrl;
              const ext = (videoMime || '').includes('mp4') ? 'mp4' : 'webm';
              dlEl.download = `wish-${w.name.replace(/\s+/g, '-')}.${ext}`;
            }
          })
          .catch((e) => {
            const errNote = document.createElement('p');
            errNote.className = 'lock__err';
            errNote.textContent = `Could not load video (${e.message})`;
            card.appendChild(errNote);
          });
      } else {
        video.src = w.video_url;
      }
    }

    const foot = document.createElement('div');
    foot.className = 'card__foot';
    if (hasVideo) {
      const dl = document.createElement('a');
      dl.className = 'card__dl';
      dl.href = w.video_url || '#';
      dl.download = `wish-${w.name.replace(/\s+/g, '-')}.webm`;
      dl.target = '_blank';
      dl.rel = 'noopener noreferrer';
      dl.textContent = 'Download Video ↓';
      foot.appendChild(dl);
    } else {
      foot.appendChild(document.createElement('span'));
    }

    const delBtn = document.createElement('button');
    delBtn.className = 'card__del';
    delBtn.type = 'button';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', async () => {
      if (!confirm(`Delete wish from ${w.name}?`)) return;
      const res = await fetch(`/api/wishes?id=${encodeURIComponent(w.id)}`, {
        method: 'DELETE',
        headers: { 'x-admin-pass': adminPass },
      });
      if (res.ok) {
        allWishes = allWishes.filter((x) => x.id !== w.id);
        render();
      }
    });
    foot.appendChild(delBtn);
    card.appendChild(foot);

    grid.appendChild(card);
  });
}

async function fetchWishes(pass) {
  const res = await fetch('/api/wishes?admin=1', {
    headers: { 'x-admin-pass': pass },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Could not unlock vault.');
  allWishes = Array.isArray(data.wishes) ? data.wishes : [];
  adminPass = pass;
  sessionStorage.setItem(SESSION_KEY, pass);
  lockScreen.hidden = true;
  board.hidden = false;
  render();
}

lockForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  lockErr.textContent = '';
  const p = passInput.value.trim();
  if (!p) return;
  unlockBtn.disabled = true;
  unlockBtn.textContent = 'Checking…';
  try {
    await fetchWishes(p);
  } catch (ex) {
    lockErr.textContent = ex.message;
  } finally {
    unlockBtn.disabled = false;
    unlockBtn.textContent = 'Unlock Vault';
  }
});

document.getElementById('refreshBtn').addEventListener('click', () => {
  if (adminPass) fetchWishes(adminPass).catch(() => {});
});

document.getElementById('logoutBtn').addEventListener('click', () => {
  sessionStorage.removeItem(SESSION_KEY);
  adminPass = '';
  allWishes = [];
  passInput.value = '';
  board.hidden = true;
  lockScreen.hidden = false;
});

document.querySelectorAll('.filter').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeFilter = btn.dataset.filter;
    document.querySelectorAll('.filter').forEach((b) => b.classList.toggle('on', b === btn));
    render();
  });
});

if (adminPass) {
  fetchWishes(adminPass).catch(() => {
    sessionStorage.removeItem(SESSION_KEY);
    adminPass = '';
  });
}
