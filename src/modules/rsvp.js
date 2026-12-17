import gsap from 'gsap';
import { upload } from '@vercel/blob/client';

const MAX_VIDEO_SECONDS = 30;
const MAX_VIDEO_BYTES = 60 * 1024 * 1024;
const DIRECT_DB_MAX_BYTES = 3.2 * 1024 * 1024;

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const str = String(reader.result || '');
      const idx = str.indexOf(',');
      resolve(idx >= 0 ? str.slice(idx + 1) : str);
    };
    reader.onerror = () => reject(new Error('Failed to read video'));
    reader.readAsDataURL(blob);
  });
}

export function initRSVP({ onOpen, onClose, onWish }) {
  const dlg = document.getElementById('rsvp');
  const form = document.getElementById('rsvpForm');
  const done = document.getElementById('rsvpDone');
  const err = document.getElementById('rsvpErr');
  const btn = document.getElementById('rsvpSubmit');

  const recordBtn = document.getElementById('recordBtn');
  const stopRecBtn = document.getElementById('stopRecBtn');
  const videoFile = document.getElementById('videoFile');
  const videoActions = document.getElementById('videoActions');
  const videoLive = document.getElementById('videoLive');
  const livePreview = document.getElementById('livePreview');
  const recTimer = document.getElementById('recTimer');
  const videoPreviewWrap = document.getElementById('videoPreviewWrap');
  const recordedPreview = document.getElementById('recordedPreview');
  const removeVideoBtn = document.getElementById('removeVideoBtn');

  let opener = null;
  let mediaStream = null;
  let recorder = null;
  let chunks = [];
  let timerId = null;
  let seconds = 0;
  let selectedVideoBlob = null;
  let selectedVideoName = '';
  let previewObjectUrl = '';

  function stopStream() {
    clearInterval(timerId);
    timerId = null;
    if (recorder && recorder.state !== 'inactive') {
      try { recorder.stop(); } catch { /* ignore */ }
    }
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => t.stop());
      mediaStream = null;
    }
    livePreview.srcObject = null;
    videoLive.hidden = true;
  }

  function clearVideo() {
    stopStream();
    selectedVideoBlob = null;
    selectedVideoName = '';
    videoFile.value = '';
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = '';
    }
    recordedPreview.removeAttribute('src');
    recordedPreview.load();
    videoPreviewWrap.hidden = true;
    videoActions.hidden = false;
  }

  function attachVideo(blob, filename) {
    if (blob.size > MAX_VIDEO_BYTES) {
      err.textContent = 'Video is larger than 60 MB. Please record a shorter clip.';
      return;
    }
    err.textContent = '';
    selectedVideoBlob = blob;
    selectedVideoName = filename;
    if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = URL.createObjectURL(blob);
    recordedPreview.src = previewObjectUrl;
    videoActions.hidden = true;
    videoLive.hidden = true;
    videoPreviewWrap.hidden = false;
  }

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
    stopStream();
    gsap.to(dlg, { opacity: 0, y: 14, duration: 0.22, onComplete: () => dlg.close() });
  }

  dlg.addEventListener('close', () => {
    stopStream();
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
  removeVideoBtn.addEventListener('click', clearVideo);

  // Native file/camera video picker (works universally on iOS Safari, Android, desktop)
  videoFile.addEventListener('change', () => {
    const file = videoFile.files?.[0];
    if (!file) return;
    attachVideo(file, file.name || `wish-${Date.now()}.mp4`);
  });

  // In-browser live camera recorder
  recordBtn.addEventListener('click', async () => {
    err.textContent = '';
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      // Fallback gracefully to native camera capture picker
      videoFile.click();
      return;
    }
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });
    } catch {
      err.textContent = 'Camera permission was denied. You can use "Upload / Camera" instead.';
      return;
    }

    const mimeCandidates = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
    chunks = [];
    seconds = 0;
    recTimer.textContent = '00:00 / 00:30';
    livePreview.srcObject = mediaStream;
    videoActions.hidden = true;
    videoLive.hidden = false;

    const opts = { videoBitsPerSecond: 650_000, audioBitsPerSecond: 64_000 };
    if (mimeType) opts.mimeType = mimeType;
    recorder = new MediaRecorder(mediaStream, opts);
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      const type = recorder.mimeType || 'video/webm';
      const ext = type.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type });
      stopStream();
      if (blob.size > 0) attachVideo(blob, `wish-${Date.now()}.${ext}`);
    };
    recorder.start(500);

    timerId = setInterval(() => {
      seconds += 1;
      const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
      const ss = String(seconds % 60).padStart(2, '0');
      recTimer.textContent = `${mm}:${ss} / 00:30`;
      if (seconds >= MAX_VIDEO_SECONDS) stopStream();
    }, 1000);
  });

  stopRecBtn.addEventListener('click', () => {
    if (recorder && recorder.state !== 'inactive') recorder.stop();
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
    if (!message && !selectedVideoBlob) {
      err.textContent = 'Please write a wish or record a short video for Ahmed & Lobna.';
      form.elements.message.focus();
      return;
    }

    btn.disabled = true;
    const origLabel = btn.textContent;
    let videoUrl = '';
    let videoData = '';
    let videoMime = '';

    try {
      if (selectedVideoBlob) {
        btn.textContent = 'Uploading video…';
        // 1. Try Vercel Blob first (for large videos if Blob is connected)
        const safeName = `wishes/${Date.now()}-${selectedVideoName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        try {
          const blobRes = await upload(safeName, selectedVideoBlob, {
            access: 'public',
            handleUploadUrl: '/api/upload-video',
          });
          videoUrl = blobRes.url;
        } catch {
          // 2. Automatic seamless fallback: save video directly inside Neon Postgres (no Blob setup needed!)
          if (selectedVideoBlob.size > DIRECT_DB_MAX_BYTES) {
            throw new Error('Video is a bit too large. Please record a shorter clip (under 25 seconds).');
          }
          videoData = await blobToBase64(selectedVideoBlob);
          videoMime = selectedVideoBlob.type || 'video/webm';
        }
      }

      btn.textContent = 'Saving wish…';
      const res = await fetch('/api/wishes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, message, videoUrl, videoData, videoMime }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        // If running locally via plain `vite` without Vercel API routes, fall back to local preview for text wishes
        if (res.status === 404 && !selectedVideoBlob) {
          // fall through to local floating sky preview
        } else {
          throw new Error(data.error || 'Could not save your wish. Please try again.');
        }
      }
    } catch (ex) {
      // Allow local preview of text-only wishes when running offline without Vercel API
      if (!selectedVideoBlob && location.hostname === 'localhost') {
        // continue to local sky preview
      } else {
        err.textContent = ex?.message || 'Unable to send right now. Please try again.';
        btn.disabled = false;
        btn.textContent = origLabel;
        return;
      }
    }

    btn.disabled = false;
    btn.textContent = origLabel;
    const hadVideo = Boolean(selectedVideoBlob);
    form.reset();
    clearVideo();

    if (message) {
      close();
      const finalSec = document.getElementById('final');
      if (finalSec) {
        const y = finalSec.offsetTop + Math.max(0, finalSec.offsetHeight - window.innerHeight) * 0.55;
        if (Math.abs(window.scrollY - y) > window.innerHeight * 0.4) {
          window.scrollTo({ top: Math.round(y), behavior: 'smooth' });
        }
      }
      setTimeout(() => onWish?.(name, message), 320);
      return;
    }

    // Video-only wish confirmation
    document.getElementById('rsvpDoneMsg').textContent = hadVideo
      ? 'Your private video wish has been safely saved for Ahmed & Lobna. Thank you!'
      : 'Your wish has been saved. Thank you!';
    form.hidden = true;
    done.hidden = false;
    gsap.fromTo('.rsvp-done > *', { opacity: 0, y: 12 }, { opacity: 1, y: 0, stagger: 0.08, duration: 0.45 });
  });
}
