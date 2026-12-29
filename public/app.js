// Lumina Cam v7 — Ultra-Simple Photo & Video Camera
// - Pure GPU <video> preview (zero lag, zero unwanted blur, zero extra clutter)
// - Automatic YCbCr AI Photo Clean (kills blue/yellow/red dot noise + edge sharpening)
// - Hardware H.264 smooth video recording (sane bitrate, 1s chunks, real audio)

const PRESETS = {
  '720p30': { label: '720p', width: 1280, height: 720, fps: 30, bitrate: 3_000_000 },
  '1080p30': { label: '1080p', width: 1920, height: 1080, fps: 30, bitrate: 4_500_000 },
  '2k30': { label: '2K', width: 2560, height: 1440, fps: 30, bitrate: 7_000_000 }
};

const state = {
  mode: 'photo', // 'photo' | 'video'
  qualityKey: '1080p30',
  facingMode: 'environment',
  zoom: 1,
  usingHwZoom: false,
  flashOn: false,
  stream: null,
  audioStream: null,
  videoTrack: null,
  imageCapture: null,
  capabilities: null,
  activeWidth: 0,
  activeHeight: 0,
  activeFps: 0,
  isLive: false,
  isRecording: false,
  recorder: null,
  recChunks: [],
  recStartMs: 0,
  recTimerId: null,
  captures: [],
  activeCaptureId: null,
  toastTimer: null,
  focusTimer: null,
  pinchStartDist: null,
  pinchStartZoom: 1
};

const $ = (id) => document.getElementById(id);
const app = $('cameraApp');
const video = $('cameraVideo');
const viewfinder = $('viewfinder');
const focusBox = $('focusBox');
const captureFlash = $('captureFlash');
const screenFlash = $('screenFlash');
const aiPill = $('aiPill');
const toast = $('toast');
const permissionOverlay = $('permissionOverlay');
const permissionNote = $('permissionNote');
const liveStatus = $('liveStatus');
const statusText = $('statusText');
const qualityLabel = $('qualityLabel');
const recIndicator = $('recIndicator');
const recTime = $('recTime');
const btnZoom = $('btnZoom');
const btnFlash = $('btnFlash');
const btnShutter = $('btnShutter');
const btnFlipCamera = $('btnFlipCamera');
const btnQuality = $('btnQuality');
const btnOpenGallery = $('btnOpenGallery');
const galleryThumbImg = $('galleryThumbImg');
const galleryEmptyIcon = $('galleryEmptyIcon');
const galleryCount = $('galleryCount');
const qualityDialog = $('qualityDialog');
const galleryDialog = $('galleryDialog');

function showToast(msg, ms = 2000) {
  toast.textContent = msg;
  toast.hidden = false;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => { toast.hidden = true; }, ms);
}

// <dialog closedby="any"> fallback for older browsers
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const out = (e, d) => {
    const r = d.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const d of document.querySelectorAll('dialog[closedby="any"]')) {
    let down = false;
    d.addEventListener('pointerdown', (e) => { down = out(e, d); });
    d.addEventListener('pointerup', (e) => { if (down && out(e, d)) d.close(); });
  }
}

function syncZoomCss() {
  video.style.setProperty('--video-mirror', state.facingMode === 'user' ? '-1' : '1');
  video.style.setProperty('--video-zoom', (state.usingHwZoom ? 1 : state.zoom).toFixed(2));
  btnZoom.textContent = `${state.zoom}×`;
}

function formatRes(w, h) {
  const m = Math.max(w, h);
  if (m >= 2200) return '2K';
  if (m >= 1600) return '1080p';
  return '720p';
}

function updateStatus() {
  qualityLabel.textContent = PRESETS[state.qualityKey].label;
  liveStatus.classList.toggle('is-live', state.isLive);
  statusText.textContent = state.isLive ? `${formatRes(state.activeWidth, state.activeHeight)} • ${state.activeFps}` : 'READY';
}

async function startCamera(key = state.qualityKey) {
  stopStreams();
  const preset = PRESETS[key] || PRESETS['1080p30'];

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    permissionNote.textContent = 'Camera sirf HTTPS link par chalta hai.';
    return false;
  }

  const attempts = [
    { w: preset.width, h: preset.height, fps: preset.fps },
    { w: 1280, h: 720, fps: 30 },
    { w: null, h: null, fps: null }
  ];

  let stream = null;
  let lastErr = null;
  for (const a of attempts) {
    const vc = { facingMode: { ideal: state.facingMode } };
    if (a.w) {
      vc.width = { ideal: a.w };
      vc.height = { ideal: a.h };
      vc.frameRate = { ideal: a.fps };
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: vc, audio: false });
      break;
    } catch (err) {
      lastErr = err;
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') break;
    }
  }

  if (!stream) {
    const denied = lastErr && (lastErr.name === 'NotAllowedError' || lastErr.name === 'PermissionDeniedError');
    permissionNote.textContent = denied
      ? 'Camera blocked hai. Address bar lock icon se Allow karein.'
      : 'Camera start nahi hua. Button dobara dabayein.';
    return false;
  }

  state.stream = stream;
  state.videoTrack = stream.getVideoTracks()[0];
  video.srcObject = stream;
  await video.play().catch(() => {});

  state.imageCapture = typeof window.ImageCapture === 'function' ? new window.ImageCapture(state.videoTrack) : null;
  const s = state.videoTrack.getSettings ? state.videoTrack.getSettings() : {};
  state.activeWidth = s.width || video.videoWidth || 1280;
  state.activeHeight = s.height || video.videoHeight || 720;
  state.activeFps = Math.round(s.frameRate || preset.fps || 30);
  state.capabilities = state.videoTrack.getCapabilities ? state.videoTrack.getCapabilities() : {};
  state.usingHwZoom = Boolean(state.capabilities?.zoom);
  state.isLive = true;

  const adv = {};
  if (state.capabilities?.focusMode?.includes('continuous')) adv.focusMode = 'continuous';
  if (state.capabilities?.exposureMode?.includes('continuous')) adv.exposureMode = 'continuous';
  if (state.capabilities?.whiteBalanceMode?.includes('continuous')) adv.whiteBalanceMode = 'continuous';
  if (Object.keys(adv).length) state.videoTrack.applyConstraints({ advanced: [adv] }).catch(() => {});

  permissionOverlay.hidden = true;
  syncZoomCss();
  updateStatus();
  return true;
}

function stopStreams() {
  if (state.stream) {
    state.stream.getTracks().forEach((t) => t.stop());
    state.stream = null;
    state.videoTrack = null;
    state.imageCapture = null;
  }
  state.isLive = false;
  if (state.audioStream) {
    state.audioStream.getTracks().forEach((t) => t.stop());
    state.audioStream = null;
  }
}

// ================================================================
//  AUTOMATIC AI PHOTO CLEANER (Removes blue/yellow/red dot noise!)
// ================================================================
function median9(a) {
  for (let i = 0; i < 5; i++) {
    let min = i;
    for (let j = i + 1; j < 9; j++) if (a[j] < a[min]) min = j;
    if (min !== i) { const t = a[i]; a[i] = a[min]; a[min] = t; }
  }
  return a[4];
}

function cleanPhotoWithAI(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const w = canvas.width;
  const h = canvas.height;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const n = w * h;

  const Y = new Float32Array(n);
  let Cb = new Float32Array(n);
  let Cr = new Float32Array(n);
  const hist = new Uint32Array(256);
  let sumR = 0, sumG = 0, sumB = 0, sumY = 0, samples = 0;

  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const r = d[p], g = d[p + 1], b = d[p + 2];
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    Y[i] = y;
    Cb[i] = -0.168736 * r - 0.331264 * g + 0.5 * b + 128;
    Cr[i] = 0.5 * r - 0.418688 * g - 0.081312 * b + 128;
    hist[Math.min(255, Math.max(0, Math.round(y)))]++;
    if ((i & 7) === 0) { sumR += r; sumG += g; sumB += b; sumY += y; samples++; }
  }

  const avgY = sumY / Math.max(1, samples);
  const isLowLight = avgY < 96;

  // Estimate noise level
  let nSum = 0, nCnt = 0;
  for (let y = 2; y < h - 2; y += 4) {
    for (let x = 2; x < w - 2; x += 4) {
      const idx = y * w + x;
      const diff = Math.abs(2 * Y[idx] - Y[idx - 1] - Y[idx + 1]);
      if (diff < 28) { nSum += diff; nCnt++; }
    }
  }
  const estNoise = nCnt > 0 ? nSum / nCnt : 3;

  // 1) YCbCr 3x3 Median on Cb/Cr ONLY — wipes out blue, yellow, red color dots!
  const passes = isLowLight || estNoise > 4 ? 2 : 1;
  const wCb = new Float32Array(9);
  const wCr = new Float32Array(9);
  for (let pass = 0; pass < passes; pass++) {
    const nCb = new Float32Array(Cb);
    const nCr = new Float32Array(Cr);
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const idx = row + x;
        let k = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const rr = (y + dy) * w;
          for (let dx = -1; dx <= 1; dx++) {
            const ni = rr + x + dx;
            wCb[k] = Cb[ni];
            wCr[k] = Cr[ni];
            k++;
          }
        }
        const mCb = median9(wCb);
        const mCr = median9(wCr);
        const a = Y[idx] < 80 ? 1.0 : Y[idx] < 145 ? 0.85 : 0.7;
        nCb[idx] = Cb[idx] + (mCb - Cb[idx]) * a;
        nCr[idx] = Cr[idx] + (mCr - Cr[idx]) * a;
      }
    }
    Cb = nCb;
    Cr = nCr;
  }

  // 2) Adaptive shadow luminance denoise (keeps sharp edges crisp)
  const YClean = new Float32Array(Y);
  const sigma = (14 + Math.min(18, estNoise * 3.2)) * (isLowLight ? 1.25 : 0.9);
  const inv2s2 = 1 / (2 * sigma * sigma);
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      const yc = Y[idx];
      let wSum = 1, vSum = yc;
      const nb = [idx - 1, idx + 1, idx - w, idx + w, idx - w - 1, idx - w + 1, idx + w - 1, idx + w + 1];
      for (let k = 0; k < 8; k++) {
        const yn = Y[nb[k]];
        const dv = yn - yc;
        const wt = Math.exp(-(dv * dv) * inv2s2);
        wSum += wt;
        vSum += yn * wt;
      }
      const blend = yc < 72 ? 0.78 : yc < 135 ? 0.56 : 0.34;
      YClean[idx] = yc + (vSum / wSum - yc) * blend;
    }
  }

  // 3) Sobel edge-masked luminance-ONLY sharpening (never creates colored dots!)
  const YFinal = new Float32Array(YClean);
  const edgeThr = isLowLight ? 16 : 10;
  const sharpGain = isLowLight ? 0.28 : 0.42;
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      const c = YClean[idx];
      const gx = YClean[idx + 1] - YClean[idx - 1];
      const gy = YClean[idx + w] - YClean[idx - w];
      const em = Math.abs(gx) + Math.abs(gy);
      if (em > edgeThr) {
        const avg = (YClean[idx - 1] + YClean[idx + 1] + YClean[idx - w] + YClean[idx + w]) * 0.25;
        const mask = Math.min(1, (em - edgeThr) / 36);
        YFinal[idx] = Math.max(0, Math.min(255, c + (c - avg) * sharpGain * mask));
      }
    }
  }

  // 4) Auto HDR percentiles + gentle auto white balance + shadow desaturation
  let pLo = 0, pHi = 255, acc = 0;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (pLo === 0 && acc >= n * 0.01) pLo = i;
    if (acc >= n * 0.99) { pHi = i; break; }
  }
  const lo = Math.min(28, pLo * 0.65);
  const hi = Math.max(222, 255 - (255 - pHi) * 0.65);
  const span = Math.max(125, hi - lo);
  const gamma = isLowLight ? 0.86 : avgY > 170 ? 1.04 : 0.96;

  const avgR = sumR / samples, avgG = sumG / samples, avgB = sumB / samples;
  const gray = (avgR + avgG + avgB) / 3;
  const wbCr = (Math.max(0.92, Math.min(1.08, gray / Math.max(1, avgR))) - 1) * 36;
  const wbCb = (Math.max(0.92, Math.min(1.08, gray / Math.max(1, avgB))) - 1) * 36;

  for (let i = 0, p = 0; i < n; i++, p += 4) {
    let yv = Math.max(0, Math.min(1, (YFinal[i] - lo) / span));
    yv = Math.pow(yv, gamma) * 255;
    // Lower color saturation in deep shadows so dark noise stays neutral black
    const sat = yv < 26 ? 0.42 : yv < 64 ? 0.42 + ((yv - 26) / 38) * 0.62 : 1.05;
    const cb = 128 + (Cb[i] - 128 + wbCb) * sat;
    const cr = 128 + (Cr[i] - 128 + wbCr) * sat;

    d[p] = Math.max(0, Math.min(255, yv + 1.402 * (cr - 128)));
    d[p + 1] = Math.max(0, Math.min(255, yv - 0.344136 * (cb - 128) - 0.714136 * (cr - 128)));
    d[p + 2] = Math.max(0, Math.min(255, yv + 1.772 * (cb - 128)));
  }

  ctx.putImageData(img, 0, 0);
}

async function captureStackedFrames(w, h) {
  const srcW = video.videoWidth || w;
  const srcH = video.videoHeight || h;
  const z = state.usingHwZoom ? 1 : state.zoom;
  const cw = srcW / z;
  const ch = srcH / z;
  const sx = (srcW - cw) / 2;
  const sy = (srcH - ch) / 2;
  const mirror = state.facingMode === 'user';

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const accum = new Uint32Array(w * h * 4);
  const frames = 4;

  for (let i = 0; i < frames; i++) {
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    if (mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(video, sx, sy, cw, ch, 0, 0, w, h);
    ctx.restore();
    const px = ctx.getImageData(0, 0, w, h).data;
    for (let j = 0; j < px.length; j++) accum[j] += px[j];
    if (i < frames - 1) await new Promise((r) => setTimeout(r, 32));
  }

  const out = ctx.createImageData(w, h);
  for (let j = 0; j < accum.length; j++) out.data[j] = Math.round(accum[j] / frames);
  ctx.putImageData(out, 0, 0);
  return c;
}

async function tryIspPhoto() {
  if (!state.imageCapture) return null;
  try {
    const opts = {};
    if (state.imageCapture.getPhotoCapabilities) {
      const caps = await state.imageCapture.getPhotoCapabilities();
      if (caps.imageWidth?.max) opts.imageWidth = Math.min(caps.imageWidth.max, 4096);
      if (caps.imageHeight?.max) opts.imageHeight = Math.min(caps.imageHeight.max, 3072);
    }
    const blob = await state.imageCapture.takePhoto(opts);
    const bmp = await createImageBitmap(blob);
    const maxEdge = Math.max(bmp.width, bmp.height);
    const scale = maxEdge > 1920 ? 1920 / maxEdge : 1;
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    const ctx = c.getContext('2d');
    if (state.facingMode === 'user') { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
    const z = state.usingHwZoom ? 1 : state.zoom;
    const cw = bmp.width / z;
    const ch = bmp.height / z;
    ctx.drawImage(bmp, (bmp.width - cw) / 2, (bmp.height - ch) / 2, cw, ch, 0, 0, c.width, c.height);
    bmp.close?.();
    return c;
  } catch {
    return null;
  }
}

function toBlob(c, q = 0.95) {
  return new Promise((r) => c.toBlob(r, 'image/jpeg', q));
}

function fmtSize(b) {
  return b >= 1024 * 1024 ? `${(b / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
}

async function takePhoto() {
  if (!state.isLive) { startCamera(); return; }

  if (state.flashOn && state.facingMode === 'user') {
    screenFlash.classList.add('active');
    await new Promise((r) => setTimeout(r, 90));
  }
  captureFlash.classList.add('active');
  setTimeout(() => { captureFlash.classList.remove('active'); screenFlash.classList.remove('active'); }, 100);

  aiPill.hidden = false;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  let raw = await tryIspPhoto();
  if (!raw) {
    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    const scale = Math.max(vw, vh) > 1920 ? 1920 / Math.max(vw, vh) : 1;
    raw = await captureStackedFrames(Math.round(vw * scale), Math.round(vh * scale));
  }

  const clean = document.createElement('canvas');
  clean.width = raw.width;
  clean.height = raw.height;
  clean.getContext('2d').drawImage(raw, 0, 0);
  cleanPhotoWithAI(clean);

  const [afterBlob, beforeBlob] = await Promise.all([toBlob(clean, 0.95), toBlob(raw, 0.85)]);
  aiPill.hidden = true;

  addCapture({
    id: `${Date.now()}`,
    type: 'photo',
    blob: afterBlob,
    url: URL.createObjectURL(afterBlob),
    beforeUrl: URL.createObjectURL(beforeBlob),
    width: clean.width,
    height: clean.height,
    size: afterBlob.size,
    ext: 'jpg'
  });
  showToast(`Saved • ${clean.width}×${clean.height} • ${fmtSize(afterBlob.size)}`);
}

// ================================================================
//  SMOOTH DIRECT HARDWARE VIDEO RECORDING (H.264 priority)
// ================================================================
function pickMime() {
  const list = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/webm;codecs=h264,opus',
    'video/mp4',
    'video/webm;codecs=vp8,opus',
    'video/webm'
  ];
  for (const m of list) {
    if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m;
  }
  return '';
}

async function toggleRecording() {
  if (state.isRecording) {
    stopRecording();
    return;
  }
  if (!state.isLive || !state.videoTrack || state.videoTrack.readyState !== 'live') {
    startCamera();
    return;
  }

  const tracks = [state.videoTrack];
  try {
    const aStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });
    state.audioStream = aStream;
    aStream.getAudioTracks().forEach((t) => tracks.push(t));
  } catch { /* silent video ok */ }

  const stream = new MediaStream(tracks);
  const preset = PRESETS[state.qualityKey] || PRESETS['1080p30'];
  const mime = pickMime();

  let rec;
  try {
    rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: preset.bitrate } : { videoBitsPerSecond: preset.bitrate });
  } catch {
    try { rec = new MediaRecorder(stream); } catch {
      showToast('720p mode try karein');
      return;
    }
  }

  state.recChunks = [];
  state.recorder = rec;
  state.isRecording = true;
  state.recStartMs = Date.now();

  rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) state.recChunks.push(e.data); };
  rec.onerror = () => { showToast('Video error — 720p try karein'); stopRecording(); };
  rec.onstop = () => {
    const type = rec.mimeType || mime || 'video/webm';
    const ext = type.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(state.recChunks, { type });
    const sec = Math.max(1, Math.round((Date.now() - state.recStartMs) / 1000));
    if (state.audioStream) { state.audioStream.getTracks().forEach((t) => t.stop()); state.audioStream = null; }
    if (blob.size < 1024) { showToast('Video save nahi hua — 720p try karein'); return; }
    addCapture({
      id: `${Date.now()}`,
      type: 'video',
      blob,
      url: URL.createObjectURL(blob),
      width: state.activeWidth,
      height: state.activeHeight,
      durationSec: sec,
      size: blob.size,
      ext
    });
    showToast(`Video saved • ${sec}s • ${fmtSize(blob.size)}`);
  };

  rec.start(1000);
  app.classList.add('is-recording');
  recIndicator.hidden = false;
  btnShutter.setAttribute('aria-label', 'Stop video');
  state.recTimerId = setInterval(() => {
    const s = Math.floor((Date.now() - state.recStartMs) / 1000);
    recTime.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }, 500);
}

function stopRecording() {
  if (!state.recorder || !state.isRecording) return;
  clearInterval(state.recTimerId);
  state.isRecording = false;
  app.classList.remove('is-recording');
  recIndicator.hidden = true;
  recTime.textContent = '00:00';
  btnShutter.setAttribute('aria-label', state.mode === 'video' ? 'Start video' : 'Take photo');
  try { state.recorder.stop(); } catch { /* ignore */ }
}

// ================================================================
//  GALLERY
// ================================================================
function addCapture(item) {
  state.captures.unshift(item);
  state.activeCaptureId = item.id;
  updateGalleryThumb();
}

function updateGalleryThumb() {
  const n = state.captures.length;
  galleryCount.textContent = String(n);
  galleryCount.hidden = n === 0;
  $('galleryDialogCount').textContent = String(n);
  if (n > 0 && state.captures[0].type === 'photo') {
    galleryThumbImg.src = state.captures[0].url;
    galleryThumbImg.hidden = false;
    galleryEmptyIcon.style.display = 'none';
  } else {
    galleryThumbImg.hidden = true;
    galleryEmptyIcon.style.display = 'block';
  }
}

function renderGallery() {
  updateGalleryThumb();
  const empty = $('galleryEmptyState');
  const viewer = $('galleryViewer');
  const vid = $('videoPlayback');
  const cmp = $('compareWrap');
  if (state.captures.length === 0) {
    empty.hidden = false;
    viewer.hidden = true;
    vid.pause();
    return;
  }
  empty.hidden = true;
  viewer.hidden = false;
  const active = state.captures.find((c) => c.id === state.activeCaptureId) || state.captures[0];
  state.activeCaptureId = active.id;

  if (active.type === 'photo') {
    vid.pause();
    vid.hidden = true;
    cmp.hidden = false;
    $('imgAfter').src = active.url;
    $('imgBefore').src = active.beforeUrl || active.url;
    $('compareSlider').value = '0';
    $('compareBefore').style.clipPath = 'inset(0 100% 0 0)';
    $('compareDivider').style.left = '0%';
    cmp.classList.remove('is-comparing');
    $('viewerMeta').textContent = `Photo • ${active.width}×${active.height} • ${fmtSize(active.size)} • AI Color-Grain Clean`;
  } else {
    cmp.hidden = true;
    vid.hidden = false;
    vid.src = active.url;
    vid.load();
    $('viewerMeta').textContent = `Video • ${active.width}×${active.height} • ${active.durationSec}s • ${fmtSize(active.size)}`;
  }

  const strip = $('viewerStrip');
  strip.innerHTML = '';
  state.captures.forEach((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `strip-thumb${c.id === active.id ? ' active' : ''}`;
    if (c.type === 'photo') {
      const im = document.createElement('img');
      im.src = c.url;
      im.alt = '';
      b.appendChild(im);
    } else {
      const v = document.createElement('video');
      v.src = c.url;
      v.muted = true;
      b.appendChild(v);
      const t = document.createElement('span');
      t.className = 'strip-tag';
      t.textContent = 'VID';
      b.appendChild(t);
    }
    b.addEventListener('click', () => { state.activeCaptureId = c.id; renderGallery(); });
    strip.appendChild(b);
  });
}

// Mode Switch (ONLY Photo & Video)
function setMode(m) {
  if (state.isRecording) stopRecording();
  state.mode = m;
  app.dataset.mode = m;
  viewfinder.classList.add('switching');
  setTimeout(() => viewfinder.classList.remove('switching'), 160);
  document.querySelectorAll('.mode-btn').forEach((b) => {
    const a = b.dataset.mode === m;
    b.classList.toggle('active', a);
    if (a) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  });
  btnShutter.setAttribute('aria-label', m === 'video' ? 'Start video' : 'Take photo');
}

// Events
$('btnStartCamera').addEventListener('click', () => startCamera());
document.querySelectorAll('.mode-btn').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
btnShutter.addEventListener('click', () => (state.mode === 'video' ? toggleRecording() : takePhoto()));

btnFlipCamera.addEventListener('click', async () => {
  viewfinder.classList.add('switching');
  state.facingMode = state.facingMode === 'environment' ? 'user' : 'environment';
  if (state.isLive) await startCamera();
  setTimeout(() => viewfinder.classList.remove('switching'), 160);
});

btnFlash.addEventListener('click', async () => {
  state.flashOn = !state.flashOn;
  btnFlash.setAttribute('aria-pressed', String(state.flashOn));
  if (state.videoTrack && state.capabilities?.torch && state.facingMode === 'environment') {
    try { await state.videoTrack.applyConstraints({ advanced: [{ torch: state.flashOn }] }); } catch { /* ignore */ }
  }
});

btnZoom.addEventListener('click', async () => {
  const next = state.zoom >= 2 ? 1 : 2;
  state.zoom = next;
  if (state.videoTrack && state.capabilities?.zoom) {
    try {
      const c = state.capabilities.zoom;
      await state.videoTrack.applyConstraints({ advanced: [{ zoom: Math.max(c.min, Math.min(c.max, next)) }] });
      state.usingHwZoom = true;
    } catch { state.usingHwZoom = false; }
  }
  syncZoomCss();
});

viewfinder.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, .permission-overlay')) return;
  const r = viewfinder.getBoundingClientRect();
  focusBox.style.left = `${e.clientX - r.left}px`;
  focusBox.style.top = `${e.clientY - r.top}px`;
  focusBox.hidden = false;
  clearTimeout(state.focusTimer);
  state.focusTimer = setTimeout(() => { focusBox.hidden = true; }, 1600);
});

viewfinder.addEventListener('touchstart', (e) => {
  if (e.touches.length === 2) {
    state.pinchStartDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    state.pinchStartZoom = state.zoom;
  }
}, { passive: true });

viewfinder.addEventListener('touchmove', (e) => {
  if (e.touches.length === 2 && state.pinchStartDist) {
    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    state.zoom = Math.max(1, Math.min(4, +(state.pinchStartZoom * (d / state.pinchStartDist)).toFixed(1)));
    syncZoomCss();
  }
}, { passive: true });

viewfinder.addEventListener('touchend', () => { state.pinchStartDist = null; }, { passive: true });

btnQuality.addEventListener('click', () => qualityDialog.showModal());
btnOpenGallery.addEventListener('click', () => { renderGallery(); galleryDialog.showModal(); });
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => $(b.dataset.close)?.close()));

document.querySelectorAll('.quality-opt').forEach((opt) => {
  opt.addEventListener('click', async () => {
    state.qualityKey = opt.dataset.quality;
    document.querySelectorAll('.quality-opt').forEach((o) => o.classList.toggle('active', o.dataset.quality === state.qualityKey));
    updateStatus();
    qualityDialog.close();
    if (state.isLive) await startCamera(state.qualityKey);
  });
});

$('compareSlider').addEventListener('input', (e) => {
  const v = Number(e.target.value);
  $('compareBefore').style.clipPath = `inset(0 ${100 - v}% 0 0)`;
  $('compareDivider').style.left = `${v}%`;
  $('compareWrap').classList.toggle('is-comparing', v > 1 && v < 99);
});

$('btnDownloadItem').addEventListener('click', () => {
  const a = state.captures.find((c) => c.id === state.activeCaptureId);
  if (!a) return;
  const link = document.createElement('a');
  link.href = a.url;
  link.download = `Lumina_${a.type}_${Date.now()}.${a.ext}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  showToast('Phone Gallery me save ho gaya!');
});

$('btnShareItem').addEventListener('click', async () => {
  const a = state.captures.find((c) => c.id === state.activeCaptureId);
  if (!a) return;
  const f = new File([a.blob], `lumina_${a.type}.${a.ext}`, { type: a.blob.type });
  if (navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f] }); } catch { /* ignore */ }
  } else showToast('Save button dabayein');
});

$('btnDeleteItem').addEventListener('click', () => {
  const i = state.captures.findIndex((c) => c.id === state.activeCaptureId);
  if (i === -1) return;
  const [rem] = state.captures.splice(i, 1);
  URL.revokeObjectURL(rem.url);
  if (rem.beforeUrl) URL.revokeObjectURL(rem.beforeUrl);
  state.activeCaptureId = state.captures[0]?.id || null;
  renderGallery();
});

updateStatus();
if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) startCamera().catch(() => {});
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
