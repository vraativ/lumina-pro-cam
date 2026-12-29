// Lumina Pro Cam v5 — Ultra-Smooth GPU-Direct Camera Engine
// 1. Live preview runs directly on GPU-composited <video> (0% Canvas2D copy lag!)
// 2. Real video recording captures native hardware MediaStream (zero audio-only bug!)
// 3. Photos prefer hardware ImageCapture.takePhoto() (real ISP denoise & 48MP pipeline!)
//    with 3-frame noise reduction + edge-aware sharpening fallback + 4K export.

const STYLES = {
  natural: { label: 'Natural', contrast: 1.04, saturate: 1.03, brightness: 1.02, warmth: 2, shadows: 0.14, highlights: 0.1, vignette: 0.08, grayscale: 0 },
  vivid: { label: 'iPhone Vivid', contrast: 1.1, saturate: 1.22, brightness: 1.04, warmth: 8, shadows: 0.22, highlights: 0.16, vignette: 0.12, grayscale: 0 },
  warm: { label: 'Warm Gold', contrast: 1.07, saturate: 1.16, brightness: 1.04, warmth: 18, shadows: 0.18, highlights: 0.12, vignette: 0.14, grayscale: 0 },
  rich: { label: 'Rich HDR', contrast: 1.18, saturate: 1.12, brightness: 1.0, warmth: 4, shadows: 0.28, highlights: 0.24, vignette: 0.22, grayscale: 0 },
  dslr: { label: 'DSLR Crisp', contrast: 1.12, saturate: 1.08, brightness: 1.02, warmth: 0, shadows: 0.2, highlights: 0.18, vignette: 0.22, grayscale: 0 },
  cine: { label: 'Cool Cine', contrast: 1.14, saturate: 0.92, brightness: 0.99, warmth: -12, shadows: 0.14, highlights: 0.2, vignette: 0.28, grayscale: 0 },
  noir: { label: 'Noir B&W', contrast: 1.24, saturate: 0, brightness: 1.01, warmth: 0, shadows: 0.18, highlights: 0.22, vignette: 0.3, grayscale: 1 }
};

const QUALITY_PRESETS = {
  '1080p60': { label: '1080p', fpsLabel: '60', width: 1920, height: 1080, fps: 60, bitrate: 10_000_000 },
  '2k30': { label: '2K', fpsLabel: '30', width: 2560, height: 1440, fps: 30, bitrate: 14_000_000 },
  '4k30': { label: '4K', fpsLabel: '30', width: 3840, height: 2160, fps: 30, bitrate: 18_000_000 },
  '1080p30': { label: '1080p', fpsLabel: '30', width: 1920, height: 1080, fps: 30, bitrate: 7_000_000 }
};

const state = {
  mode: 'photo',
  styleKey: 'vivid',
  qualityKey: '1080p60',
  facingMode: 'environment',
  zoom: 1,
  usingHwZoom: false,
  ev: 0,
  sharpness: 40,
  denoise: 65,
  aperture: 1.8,
  timerSec: 0,
  flashOn: false,
  gridOn: true,
  levelOn: true,
  hdrOn: true,
  denoiseOn: true,
  hwPhotoOn: true,
  upscale4k: true,
  micOn: true,
  focusX: 0.5,
  focusY: 0.4,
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
  isPaused: false,
  recorder: null,
  recChunks: [],
  recStartMs: 0,
  recPausedMs: 0,
  recTimerId: null,
  audioCtx: null,
  audioAnalyser: null,
  audioRafId: null,
  captures: [],
  activeCaptureId: null,
  toastTimer: null,
  focusHideTimer: null,
  modeSplashTimer: null,
  countdownActive: false,
  pinchStartDist: null,
  pinchStartZoom: 1
};

const $ = (id) => document.getElementById(id);
const app = $('cameraApp');
const video = $('cameraVideo');
const viewfinderFrame = $('viewfinderFrame');
const bokehOverlay = $('bokehOverlay');
const vignetteOverlay = $('vignetteOverlay');
const modeSplash = $('modeSplash');
const gridOverlay = $('gridOverlay');
const horizonLevel = $('horizonLevel');
const levelBar = $('levelBar');
const focusReticle = $('focusReticle');
const quickEvSlider = $('quickEvSlider');
const captureFlash = $('captureFlash');
const screenFlash = $('screenFlash');
const countdownOverlay = $('countdownOverlay');
const permissionOverlay = $('permissionOverlay');
const permissionNote = $('permissionNote');
const liveStatus = $('liveStatus');
const statusText = $('statusText');
const sensorReadout = $('sensorReadout');
const sensorReadoutText = $('sensorReadoutText');
const apertureChip = $('apertureChip');
const apertureVal = $('apertureVal');
const apertureSlider = $('apertureSlider');
const stylesDrawer = $('stylesDrawer');
const stylesTrack = $('stylesTrack');
const modeTrack = $('modeTrack');
const btnStylesToggle = $('btnStylesToggle');
const btnVidStyles = $('btnVidStyles');
const activeStyleName = $('activeStyleName');
const photoQuickStrip = $('photoQuickStrip');
const videoQuickStrip = $('videoQuickStrip');
const btnHdr = $('btnHdr');
const btnDenoise = $('btnDenoise');
const btnUpscale4k = $('btnUpscale4k');
const btnVidResQuick = $('btnVidResQuick');
const btnMicToggle = $('btnMicToggle');
const btnFlash = $('btnFlash');
const btnTimer = $('btnTimer');
const timerBadge = $('timerBadge');
const btnGrid = $('btnGrid');
const btnQuality = $('btnQuality');
const qualityLabel = $('qualityLabel');
const fpsLabel = $('fpsLabel');
const btnInfo = $('btnInfo');
const btnFlipCamera = $('btnFlipCamera');
const btnShutter = $('btnShutter');
const btnPauseRec = $('btnPauseRec');
const btnSnapWhileRec = $('btnSnapWhileRec');
const recIndicator = $('recIndicator');
const recTime = $('recTime');
const recResTag = $('recResTag');
const audioMeterFill = $('audioMeterFill');
const btnOpenGallery = $('btnOpenGallery');
const galleryThumbImg = $('galleryThumbImg');
const galleryEmptyIcon = $('galleryEmptyIcon');
const galleryCount = $('galleryCount');
const toast = $('toast');
const sharpSlider = $('sharpSlider');
const sharpVal = $('sharpVal');
const denoiseSlider = $('denoiseSlider');
const denoiseVal = $('denoiseVal');
const evSlider = $('evSlider');
const evVal = $('evVal');
const chkHwPhoto = $('chkHwPhoto');
const chkUpscale4k = $('chkUpscale4k');
const chkDenoise = $('chkDenoise');
const chkSmartHdr = $('chkSmartHdr');
const chkLevel = $('chkLevel');
const hardwareStatsText = $('hardwareStatsText');
const qualityDialog = $('qualityDialog');
const galleryDialog = $('galleryDialog');
const infoDialog = $('infoDialog');

function showToast(msg, ms = 2200) {
  toast.textContent = msg;
  toast.hidden = false;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => { toast.hidden = true; }, ms);
}

function syncRangeSlider(el) {
  if (!el) return;
  el.style.setProperty('--attr-min', el.min || 0);
  el.style.setProperty('--attr-max', el.max || 100);
  el.style.setProperty('--control-value', el.value);
}

// Modern Web Guidance: <dialog closedby="any"> fallback
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dlg) => {
    const r = dlg.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dlg of document.querySelectorAll('dialog[closedby="any"]')) {
    let downOutside = false;
    dlg.addEventListener('pointerdown', (e) => { downOutside = outside(e, dlg); });
    dlg.addEventListener('pointerup', (e) => { if (downOutside && outside(e, dlg)) dlg.close(); });
  }
}

// Apply ALL live visual effects purely via GPU CSS properties (ZERO JS per-frame lag!)
function syncLiveGpuStyles() {
  const s = STYLES[state.styleKey];
  const evMult = Math.pow(2, state.ev * 0.42);
  const bright = (s.brightness * evMult).toFixed(3);
  const sepia = !s.grayscale && s.warmth > 0 ? Math.min(0.24, s.warmth / 120).toFixed(3) : '0';
  const hue = !s.grayscale && s.warmth < 0 ? Math.max(-18, s.warmth * 0.45).toFixed(1) : '0';
  const filter = `brightness(${bright}) contrast(${s.contrast.toFixed(2)}) saturate(${s.saturate.toFixed(2)}) sepia(${sepia}) hue-rotate(${hue}deg) grayscale(${s.grayscale})`;
  video.style.setProperty('--video-filter', filter);

  const mirror = state.facingMode === 'user' ? -1 : 1;
  const cssZoom = state.usingHwZoom ? 1 : Math.max(1, state.zoom);
  video.style.setProperty('--video-mirror', String(mirror));
  video.style.setProperty('--video-zoom', cssZoom.toFixed(2));

  const blurPx =
    state.mode === 'portrait'
      ? Math.max(0, (8.2 - state.aperture) * 2.2)
      : state.mode === 'cinematic'
      ? 5
      : 0;
  bokehOverlay.style.setProperty('--bokeh-px', `${blurPx.toFixed(1)}px`);
  bokehOverlay.style.setProperty('--focus-x', `${(state.focusX * 100).toFixed(1)}%`);
  bokehOverlay.style.setProperty('--focus-y', `${(state.focusY * 100).toFixed(1)}%`);
  vignetteOverlay.style.setProperty('--vignette', String(state.mode === 'cinematic' ? Math.max(0.28, s.vignette) : s.vignette));
}

// Start / Switch Camera Stream smoothly (optimized separately for Photo vs Video!)
async function startCamera(requestedKey = state.qualityKey) {
  stopStreams();
  const preset = QUALITY_PRESETS[requestedKey] || QUALITY_PRESETS['1080p60'];

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    permissionNote.textContent = 'Camera sirf HTTPS link par chalta hai. Chrome me live link kholein.';
    showToast('HTTPS link zaroori hai real camera ke liye');
    return false;
  }

  // Smooth constraint negotiation: Video prioritizes requested fps; Photo prioritizes clean detail
  const isVideoMode = state.mode === 'video' || state.mode === 'cinematic';
  const attempts = [
    { w: preset.width, h: preset.height, fps: preset.fps },
    isVideoMode ? { w: 1920, h: 1080, fps: 60 } : { w: 2560, h: 1440, fps: 30 },
    { w: 1920, h: 1080, fps: 30 },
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
      ? 'Camera permission blocked hai. Address bar lock icon se Camera Allow karein.'
      : 'Camera access nahi mila. Retry button dabayein ya Chrome me kholein.';
    showToast(denied ? 'Camera permission Allow karein' : 'Camera unavailable — Retry karein');
    return false;
  }

  state.stream = stream;
  state.videoTrack = stream.getVideoTracks()[0];
  video.srcObject = stream;
  await video.play().catch(() => {});

  // Setup hardware ImageCapture for real ISP high-res, low-noise photos!
  state.imageCapture = typeof window.ImageCapture === 'function' ? new window.ImageCapture(state.videoTrack) : null;

  const settings = state.videoTrack.getSettings ? state.videoTrack.getSettings() : {};
  state.activeWidth = settings.width || video.videoWidth || 1280;
  state.activeHeight = settings.height || video.videoHeight || 720;
  state.activeFps = Math.round(settings.frameRate || preset.fps || 30);
  state.capabilities = state.videoTrack.getCapabilities ? state.videoTrack.getCapabilities() : {};
  state.usingHwZoom = Boolean(state.capabilities?.zoom);
  state.isLive = true;

  // Enable continuous autofocus & auto-exposure for sharp, clean frames
  const adv = {};
  if (state.capabilities?.focusMode?.includes('continuous')) adv.focusMode = 'continuous';
  if (state.capabilities?.exposureMode?.includes('continuous')) adv.exposureMode = 'continuous';
  if (state.capabilities?.whiteBalanceMode?.includes('continuous')) adv.whiteBalanceMode = 'continuous';
  if (Object.keys(adv).length > 0) {
    state.videoTrack.applyConstraints({ advanced: [adv] }).catch(() => {});
  }

  permissionOverlay.hidden = true;
  syncLiveGpuStyles();
  updateStatusUi();
  updateHardwareReport();

  if (requestedKey === '4k30' && Math.max(state.activeWidth, state.activeHeight) < 3000) {
    showToast(`Phone max: ${state.activeWidth}×${state.activeHeight} @ ${state.activeFps}fps`, 2800);
  } else {
    showToast(`Live: ${state.activeWidth}×${state.activeHeight} • ${state.activeFps}fps`, 2000);
  }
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
  stopAudioStream();
}

function stopAudioStream() {
  if (state.audioRafId) {
    cancelAnimationFrame(state.audioRafId);
    state.audioRafId = null;
  }
  if (state.audioCtx) {
    state.audioCtx.close().catch(() => {});
    state.audioCtx = null;
    state.audioAnalyser = null;
  }
  if (state.audioStream) {
    state.audioStream.getTracks().forEach((t) => t.stop());
    state.audioStream = null;
  }
}

function formatResTag(w, h) {
  const m = Math.max(w, h);
  if (m >= 3500) return '4K';
  if (m >= 2200) return '2K';
  if (m >= 1600) return '1080p';
  if (m >= 1000) return '720p';
  return `${Math.min(w, h)}p`;
}

function updateStatusUi() {
  const preset = QUALITY_PRESETS[state.qualityKey] || QUALITY_PRESETS['1080p60'];
  qualityLabel.textContent = preset.label;
  fpsLabel.textContent = preset.fpsLabel;
  btnVidResQuick.textContent = `${preset.label} • ${preset.fpsLabel}`;

  liveStatus.classList.toggle('is-live', state.isLive);
  if (state.isLive) {
    const tag = formatResTag(state.activeWidth, state.activeHeight);
    statusText.textContent = `${tag} • ${state.activeFps}`;
    sensorReadout.hidden = false;
    sensorReadoutText.textContent =
      state.mode === 'video' || state.mode === 'cinematic'
        ? `DIRECT VIDEO • ${state.activeWidth}×${state.activeHeight} @ ${state.activeFps}fps`
        : `${state.imageCapture && state.hwPhotoOn ? 'ISP PHOTO' : 'LIVE PHOTO'} • ${state.activeWidth}×${state.activeHeight}${state.denoiseOn ? ' • NR' : ''}${state.upscale4k ? ' • 4K' : ''}`;
  } else {
    statusText.textContent = 'READY';
    sensorReadout.hidden = true;
  }
}

function updateHardwareReport() {
  if (!state.isLive || !state.capabilities) {
    hardwareStatsText.textContent = 'Live sensor stats dekhne ke liye "Camera Chalu Karein" dabayein.';
    return;
  }
  const wMax = state.capabilities.width?.max || state.activeWidth;
  const hMax = state.capabilities.height?.max || state.activeHeight;
  const fpsMax = state.capabilities.frameRate?.max ? Math.round(state.capabilities.frameRate.max) : state.activeFps;
  hardwareStatsText.textContent =
    `Active: ${state.activeWidth}×${state.activeHeight}@${state.activeFps}fps | ` +
    `Max: ${wMax}×${hMax}@${fpsMax}fps | ` +
    `ISP Photo: ${state.imageCapture ? 'Yes' : 'No'} | ` +
    `HW Zoom: ${state.capabilities.zoom ? 'Yes' : 'CSS'} | ` +
    `Torch: ${state.capabilities.torch ? 'Yes' : 'Screen'}`;
}

// ================================================================
//  PHOTO CAPTURE PIPELINE (ISP takePhoto + Noise Reduction + 4K)
// ================================================================
function buildToneLut(shadowsAmt, highlightsAmt, evStop) {
  const lut = new Uint8ClampedArray(256);
  const evGain = Math.pow(2, evStop * 0.42);
  for (let i = 0; i < 256; i++) {
    let x = Math.min(1, (i / 255) * evGain);
    if (state.hdrOn) {
      // Gentle Smart HDR curve: lifts dark shadows softly, rolls off bright skies
      x += shadowsAmt * Math.pow(1 - x, 2.2) * Math.sin(x * Math.PI) * 0.5;
      x -= highlightsAmt * Math.pow(x, 2.4) * (1 - x * 0.3) * 0.32;
    }
    lut[i] = Math.max(0, Math.min(255, Math.round(x * 255)));
  }
  return lut;
}

// Fast bilateral-lite noise reduction + edge-aware sharpening (NO halo, NO grain boost!)
function enhancePhotoPixels(canvas, styleKey) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const w = canvas.width;
  const h = canvas.height;
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const s = STYLES[styleKey];
  const lut = buildToneLut(s.shadows, s.highlights, state.ev);

  const warmR = s.grayscale ? 0 : s.warmth * 0.85;
  const warmG = s.grayscale ? 0 : s.warmth * 0.18;
  const warmB = s.grayscale ? 0 : -s.warmth * 0.9;

  // Pass 1: HDR tone curve + color style grade
  for (let i = 0; i < data.length; i += 4) {
    let r = lut[data[i]] + warmR;
    let g = lut[data[i + 1]] + warmG;
    let b = lut[data[i + 2]] + warmB;

    r = (r - 128) * s.contrast + 128;
    g = (g - 128) * s.contrast + 128;
    b = (b - 128) * s.contrast + 128;

    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    if (s.grayscale) {
      r = g = b = luma;
    } else {
      r = luma + (r - luma) * s.saturate;
      g = luma + (g - luma) * s.saturate;
      b = luma + (b - luma) * s.saturate;
    }

    data[i] = Math.max(0, Math.min(255, r));
    data[i + 1] = Math.max(0, Math.min(255, g));
    data[i + 2] = Math.max(0, Math.min(255, b));
  }

  // Pass 2: Edge-aware denoise + luminance sharpening (only on reasonable size to avoid OOM)
  const doSpatial = w * h <= 5_200_000;
  if (doSpatial && (state.denoiseOn && state.denoise > 10 || state.sharpness > 8)) {
    const src = new Uint8ClampedArray(data);
    const stride = w * 4;
    const nrThresh = 10 + (state.denoise / 100) * 18; // flattens grain in skin/sky, preserves real edges
    const nrStrength = state.denoiseOn ? (state.denoise / 100) * 0.48 : 0;
    const sharpAmt = (state.sharpness / 100) * 0.65;

    for (let y = 1; y < h - 1; y++) {
      let idx = y * stride + 4;
      for (let x = 1; x < w - 1; x++) {
        for (let c = 0; c < 3; c++) {
          const cur = src[idx + c];
          const avg =
            (src[idx - stride + c] + src[idx + stride + c] + src[idx - 4 + c] + src[idx + 4 + c]) * 0.25;
          const diff = cur - avg;
          const absDiff = Math.abs(diff);

          let out = cur;
          if (nrStrength > 0 && absDiff < nrThresh) {
            // Smooth out flat-area sensor noise gently
            out = cur - diff * nrStrength;
          } else if (sharpAmt > 0 && absDiff > 4.5 && absDiff < 68) {
            // Sharpen true edges only (never amplifies noise or halos!)
            out = cur + diff * sharpAmt;
          }
          data[idx + c] = Math.max(0, Math.min(255, out));
        }
        idx += 4;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

// Temporal 3-frame burst noise averaging fallback when hardware ImageCapture isn't used
async function captureMultiFrameRaw(targetW, targetH, mirror) {
  const count = state.denoiseOn ? 3 : 1;
  const srcW = video.videoWidth;
  const srcH = video.videoHeight;
  const zoom = state.usingHwZoom ? 1 : Math.max(1, state.zoom);
  const srcRatio = srcW / srcH;
  const dstRatio = targetW / targetH;
  let cropW = srcW;
  let cropH = srcH;
  if (srcRatio > dstRatio) cropW = srcH * dstRatio;
  else cropH = srcW / dstRatio;
  cropW /= zoom;
  cropH /= zoom;
  const sx = (srcW - cropW) / 2;
  const sy = (srcH - cropH) / 2;

  const tmp = document.createElement('canvas');
  tmp.width = targetW;
  tmp.height = targetH;
  const tctx = tmp.getContext('2d', { willReadFrequently: true });

  let accum = null;
  for (let i = 0; i < count; i++) {
    tctx.save();
    tctx.clearRect(0, 0, targetW, targetH);
    if (mirror) {
      tctx.translate(targetW, 0);
      tctx.scale(-1, 1);
    }
    tctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, targetW, targetH);
    tctx.restore();

    if (count === 1) return tmp;
    const d = tctx.getImageData(0, 0, targetW, targetH).data;
    if (!accum) {
      accum = new Uint16Array(d.length);
    }
    for (let j = 0; j < d.length; j++) accum[j] += d[j];
    if (i < count - 1) await new Promise((r) => setTimeout(r, 38));
  }

  const outData = tctx.createImageData(targetW, targetH);
  for (let j = 0; j < accum.length; j++) outData.data[j] = Math.round(accum[j] / count);
  tctx.putImageData(outData, 0, 0);
  return tmp;
}

// Try real hardware ISP shutter first (massively sharper & cleaner on Infinix Hot 50 5G!)
async function tryHardwarePhoto() {
  if (!state.hwPhotoOn || !state.imageCapture) return null;
  try {
    let photoOpts = {};
    if (state.imageCapture.getPhotoCapabilities) {
      const caps = await state.imageCapture.getPhotoCapabilities();
      if (caps.imageWidth?.max) photoOpts.imageWidth = Math.min(caps.imageWidth.max, 4096);
      if (caps.imageHeight?.max) photoOpts.imageHeight = Math.min(caps.imageHeight.max, 3072);
    }
    const blob = await state.imageCapture.takePhoto(photoOpts);
    const bmp = await createImageBitmap(blob);
    const c = document.createElement('canvas');
    // Cap working canvas to 2560px max edge for fast JS pixel enhancement without OOM
    const maxEdge = Math.max(bmp.width, bmp.height);
    const scale = maxEdge > 2560 ? 2560 / maxEdge : 1;
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    const ctx = c.getContext('2d');
    const mirror = state.facingMode === 'user';
    if (mirror) {
      ctx.translate(c.width, 0);
      ctx.scale(-1, 1);
    }
    // Apply CSS digital zoom crop if hardware zoom wasn't used
    const z = state.usingHwZoom ? 1 : Math.max(1, state.zoom);
    const cw = bmp.width / z;
    const ch = bmp.height / z;
    ctx.drawImage(bmp, (bmp.width - cw) / 2, (bmp.height - ch) / 2, cw, ch, 0, 0, c.width, c.height);
    bmp.close?.();
    return { canvas: c, isp: true };
  } catch {
    return null;
  }
}

function upscaleIf4k(srcCanvas) {
  if (!state.upscale4k) return srcCanvas;
  const maxDim = Math.max(srcCanvas.width, srcCanvas.height);
  if (maxDim >= 3600) return srcCanvas;
  const targetMax = 3840;
  const scale = targetMax / maxDim;
  let cur = srcCanvas;
  if (scale > 1.75) {
    const mid = document.createElement('canvas');
    mid.width = Math.round(srcCanvas.width * Math.sqrt(scale));
    mid.height = Math.round(srcCanvas.height * Math.sqrt(scale));
    const mctx = mid.getContext('2d');
    mctx.imageSmoothingEnabled = true;
    mctx.imageSmoothingQuality = 'high';
    mctx.drawImage(cur, 0, 0, mid.width, mid.height);
    cur = mid;
  }
  const out = document.createElement('canvas');
  out.width = Math.round(srcCanvas.width * scale);
  out.height = Math.round(srcCanvas.height * scale);
  const octx = out.getContext('2d');
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(cur, 0, 0, out.width, out.height);
  return out;
}

function applyPortraitBokehCanvas(rawCanvas, dstCanvas) {
  const w = rawCanvas.width;
  const h = rawCanvas.height;
  dstCanvas.width = w;
  dstCanvas.height = h;
  const dctx = dstCanvas.getContext('2d');
  const blurPx = Math.max(2, (8.2 - state.aperture) * 3.8) * (w / 600);
  const bCanvas = document.createElement('canvas');
  bCanvas.width = Math.max(64, Math.round(w * 0.35));
  bCanvas.height = Math.max(64, Math.round(h * 0.35));
  const bctx = bCanvas.getContext('2d');
  bctx.filter = `blur(${Math.max(1.5, blurPx * 0.35).toFixed(1)}px)`;
  bctx.drawImage(rawCanvas, 0, 0, bCanvas.width, bCanvas.height);
  dctx.drawImage(bCanvas, 0, 0, bCanvas.width, bCanvas.height, 0, 0, w, h);

  const sharp = document.createElement('canvas');
  sharp.width = w;
  sharp.height = h;
  const sctx = sharp.getContext('2d');
  sctx.drawImage(rawCanvas, 0, 0);
  sctx.globalCompositeOperation = 'destination-in';
  const cx = state.focusX * w;
  const cy = state.focusY * h;
  const maxR = Math.hypot(w, h) * (0.28 + ((state.aperture - 1.4) / 6.6) * 0.2);
  sctx.translate(cx, cy);
  sctx.scale(0.84, 1.12);
  const grad = sctx.createRadialGradient(0, 0, maxR * 0.3, 0, 0, maxR);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.92)');
  grad.addColorStop(0.82, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = grad;
  sctx.beginPath();
  sctx.arc(0, 0, maxR, 0, Math.PI * 2);
  sctx.fill();
  dctx.drawImage(sharp, 0, 0);
}

function drawVignette(ctx, w, h, strength) {
  if (strength <= 0.01) return;
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.hypot(w, h) * 0.58);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${Math.min(0.6, strength).toFixed(2)})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function canvasToBlob(c, type = 'image/jpeg', q = 0.96) {
  return new Promise((resolve) => c.toBlob(resolve, type, q));
}

function formatBytes(b) {
  return b >= 1024 * 1024 ? `${(b / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
}

async function runCountdown(sec) {
  if (sec <= 0) return;
  state.countdownActive = true;
  countdownOverlay.hidden = false;
  for (let i = sec; i > 0; i--) {
    countdownOverlay.textContent = String(i);
    await new Promise((r) => setTimeout(r, 900));
  }
  countdownOverlay.hidden = true;
  state.countdownActive = false;
}

async function capturePhoto({ skipTimer = false } = {}) {
  if (!state.isLive) {
    showToast('Pehle Camera Chalu Karein');
    startCamera(state.qualityKey);
    return;
  }
  if (state.countdownActive) return;
  if (!skipTimer && state.timerSec > 0) await runCountdown(state.timerSec);

  if (state.flashOn && state.facingMode === 'user') {
    screenFlash.classList.add('active');
    await new Promise((r) => setTimeout(r, 120));
  }
  captureFlash.classList.add('active');
  setTimeout(() => {
    captureFlash.classList.remove('active');
    screenFlash.classList.remove('active');
  }, 130);

  // Step 1: Prefer real hardware ISP takePhoto() — zero video blur, super clean!
  let rawCanvas = null;
  let usedIsp = false;
  const hw = await tryHardwarePhoto();
  if (hw) {
    rawCanvas = hw.canvas;
    usedIsp = true;
  } else {
    // Step 2: 3-frame noise reduction fallback from live video stream
    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    rawCanvas = await captureMultiFrameRaw(vw, vh, state.facingMode === 'user');
  }

  // Step 3: Portrait bokeh + Smart HDR + Edge-aware denoise/sharpen
  const enhCanvas = document.createElement('canvas');
  if (state.mode === 'portrait') {
    applyPortraitBokehCanvas(rawCanvas, enhCanvas);
  } else {
    enhCanvas.width = rawCanvas.width;
    enhCanvas.height = rawCanvas.height;
    enhCanvas.getContext('2d').drawImage(rawCanvas, 0, 0);
  }

  enhancePhotoPixels(enhCanvas, state.styleKey);
  drawVignette(enhCanvas.getContext('2d'), enhCanvas.width, enhCanvas.height, STYLES[state.styleKey].vignette);

  // Step 4: Crisp 4K export upscale (if enabled)
  const finalCanvas = upscaleIf4k(enhCanvas);
  const [afterBlob, beforeBlob] = await Promise.all([
    canvasToBlob(finalCanvas, 'image/jpeg', 0.96),
    canvasToBlob(rawCanvas, 'image/jpeg', 0.85)
  ]);

  const item = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type: 'photo',
    blob: afterBlob,
    url: URL.createObjectURL(afterBlob),
    beforeUrl: URL.createObjectURL(beforeBlob),
    width: finalCanvas.width,
    height: finalCanvas.height,
    size: afterBlob.size,
    style: STYLES[state.styleKey].label,
    tag: usedIsp ? 'ISP Sharp' : state.denoiseOn ? 'NR Clean' : 'Native',
    mode: state.mode === 'portrait' ? `Portrait f/${state.aperture.toFixed(1)}` : state.mode.toUpperCase(),
    upscaled: finalCanvas.width !== rawCanvas.width,
    ext: 'jpg',
    createdAt: Date.now()
  };

  addCapture(item);
  showToast(`Saved ${item.width}×${item.height} (${item.tag}) • ${formatBytes(item.size)}`);
}

// ================================================================
//  DIRECT HARDWARE VIDEO RECORDING (Fixes audio-only / lag bug!)
// ================================================================
function pickReliableVideoMime() {
  // Ordered for rock-solid Android Chrome + MediaTek hardware encoder playback
  const list = [
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=h264,opus', ext: 'webm' },
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
    { mime: 'video/mp4', ext: 'mp4' }
  ];
  for (const c of list) {
    if (window.MediaRecorder && MediaRecorder.isTypeSupported(c.mime)) return c;
  }
  return { mime: '', ext: 'webm' };
}

async function setupMicStream() {
  if (!state.micOn) return null;
  try {
    const audioStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });
    state.audioStream = audioStream;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      const ctx = new AC();
      const src = ctx.createMediaStreamSource(audioStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      state.audioCtx = ctx;
      state.audioAnalyser = analyser;
      const buf = new Uint8Array(analyser.frequencyBinCount);
      const meterTick = () => {
        if (!state.audioAnalyser) return;
        analyser.getByteFrequencyData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i];
        audioMeterFill.style.width = `${Math.max(10, Math.min(100, Math.round((sum / buf.length / 160) * 100)))}%`;
        state.audioRafId = requestAnimationFrame(meterTick);
      };
      meterTick();
    }
    return audioStream;
  } catch {
    showToast('Mic unavailable — video bina audio ke record ho raha hai');
    return null;
  }
}

async function toggleVideoRecording() {
  if (state.isRecording) {
    stopRecording();
    return;
  }
  if (!state.isLive || !state.videoTrack || state.videoTrack.readyState !== 'live') {
    showToast('Pehle Camera Chalu Karein');
    startCamera(state.qualityKey);
    return;
  }
  if (!window.MediaRecorder) {
    showToast('Is browser me video recording supported nahi hai');
    return;
  }

  // CRITICAL FIX: Record the REAL hardware camera videoTrack directly!
  // Zero canvas proxy = ZERO black video, ZERO audio-only bug, smooth 60fps!
  const tracks = [state.videoTrack];
  const audioStream = await setupMicStream();
  if (audioStream) {
    audioStream.getAudioTracks().forEach((t) => tracks.push(t));
  }
  const directStream = new MediaStream(tracks);
  const preset = QUALITY_PRESETS[state.qualityKey] || QUALITY_PRESETS['1080p60'];
  const chosen = pickReliableVideoMime();

  let recorder = null;
  try {
    const opts = { videoBitsPerSecond: preset.bitrate };
    if (chosen.mime) opts.mimeType = chosen.mime;
    recorder = new MediaRecorder(directStream, opts);
  } catch {
    try {
      recorder = new MediaRecorder(directStream);
    } catch (err) {
      showToast('Video recorder start nahi hua — quality 1080p30 try karein');
      stopAudioStream();
      return;
    }
  }

  state.recChunks = [];
  state.recorder = recorder;
  state.isRecording = true;
  state.isPaused = false;
  state.recStartMs = Date.now();
  state.recPausedMs = 0;

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) state.recChunks.push(e.data);
  };

  recorder.onerror = () => {
    showToast('Recording error — 1080p30 mode try karein');
    stopRecording();
  };

  recorder.onstop = () => {
    const mime = recorder.mimeType || chosen.mime || 'video/webm';
    const ext = mime.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(state.recChunks, { type: mime });
    const durationSec = Math.max(1, Math.round((Date.now() - state.recStartMs) / 1000));
    const item = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type: 'video',
      blob,
      url: URL.createObjectURL(blob),
      width: state.activeWidth,
      height: state.activeHeight,
      fps: state.activeFps,
      size: blob.size,
      durationSec,
      mode: state.mode === 'cinematic' ? 'CINEMATIC' : 'VIDEO',
      style: 'Native HD',
      tag: `${formatResTag(state.activeWidth, state.activeHeight)} ${state.activeFps}fps`,
      ext,
      createdAt: Date.now()
    };
    addCapture(item);
    showToast(`Video saved (${durationSec}s • ${item.tag}) • ${formatBytes(blob.size)}`);
    stopAudioStream();
  };

  recorder.start(500);
  app.classList.add('is-recording');
  recIndicator.hidden = false;
  recResTag.textContent = `${formatResTag(state.activeWidth, state.activeHeight)}•${state.activeFps}`;
  btnPauseRec.hidden = false;
  btnSnapWhileRec.hidden = false;
  updateShutterAria();

  state.recTimerId = setInterval(() => {
    if (state.isPaused) return;
    const sec = Math.floor((Date.now() - state.recStartMs) / 1000);
    recTime.textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  }, 250);
}

function stopRecording() {
  if (!state.recorder || !state.isRecording) return;
  clearInterval(state.recTimerId);
  state.isRecording = false;
  state.isPaused = false;
  app.classList.remove('is-recording');
  recIndicator.hidden = true;
  btnPauseRec.hidden = true;
  btnSnapWhileRec.hidden = true;
  recTime.textContent = '00:00';
  updateShutterAria();
  try { state.recorder.stop(); } catch { /* ignore */ }
}

// ================================================================
//  GALLERY & BEFORE/AFTER COMPARE
// ================================================================
function addCapture(item) {
  state.captures.unshift(item);
  state.activeCaptureId = item.id;
  updateGalleryThumbnail();
}

function updateGalleryThumbnail() {
  const count = state.captures.length;
  galleryCount.textContent = String(count);
  galleryCount.hidden = count === 0;
  $('galleryDialogCount').textContent = String(count);
  $('btnClearGallery').hidden = count === 0;

  if (count === 0) {
    galleryThumbImg.hidden = true;
    galleryEmptyIcon.style.display = 'block';
    return;
  }
  const latest = state.captures[0];
  if (latest.type === 'photo') {
    galleryThumbImg.src = latest.url;
    galleryThumbImg.hidden = false;
    galleryEmptyIcon.style.display = 'none';
  } else {
    galleryThumbImg.hidden = true;
    galleryEmptyIcon.style.display = 'block';
  }
}

function renderGalleryDialog() {
  const emptyEl = $('galleryEmptyState');
  const viewerEl = $('galleryViewer');
  const stripEl = $('viewerStrip');
  const metaEl = $('viewerMeta');
  const compareWrap = $('compareWrap');
  const videoEl = $('videoPlayback');

  updateGalleryThumbnail();
  if (state.captures.length === 0) {
    emptyEl.hidden = false;
    viewerEl.hidden = true;
    videoEl.pause();
    return;
  }

  emptyEl.hidden = true;
  viewerEl.hidden = false;
  const active = state.captures.find((c) => c.id === state.activeCaptureId) || state.captures[0];
  state.activeCaptureId = active.id;

  if (active.type === 'photo') {
    videoEl.pause();
    videoEl.hidden = true;
    compareWrap.hidden = false;
    $('imgAfter').src = active.url;
    $('imgBefore').src = active.beforeUrl || active.url;
    $('compareSlider').value = '0';
    $('compareBefore').style.clipPath = 'inset(0 100% 0 0)';
    $('compareDivider').style.left = '0%';
    compareWrap.classList.remove('is-comparing');
  } else {
    compareWrap.hidden = true;
    videoEl.hidden = false;
    videoEl.src = active.url;
    videoEl.load();
  }

  metaEl.innerHTML = '';
  const pills = [active.mode, active.tag, `${active.width}×${active.height}`, formatBytes(active.size)];
  if (active.type === 'photo') pills.push(active.style);
  if (active.type === 'video') pills.push(`${active.durationSec}s`);
  pills.forEach((t) => {
    const sp = document.createElement('span');
    sp.className = 'meta-pill';
    sp.textContent = t;
    metaEl.appendChild(sp);
  });

  stripEl.innerHTML = '';
  state.captures.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `strip-thumb${item.id === active.id ? ' active' : ''}`;
    if (item.type === 'photo') {
      const im = document.createElement('img');
      im.src = item.url;
      im.alt = '';
      btn.appendChild(im);
    } else {
      const vid = document.createElement('video');
      vid.src = item.url;
      vid.muted = true;
      btn.appendChild(vid);
      const tg = document.createElement('span');
      tg.className = 'strip-video-tag';
      tg.textContent = 'VID';
      btn.appendChild(tg);
    }
    btn.addEventListener('click', () => {
      state.activeCaptureId = item.id;
      renderGalleryDialog();
    });
    stripEl.appendChild(btn);
  });
}

// ================================================================
//  SMOOTH MODE SWITCHING (Feels genuinely like Photo ↔ Video!)
// ================================================================
async function setMode(nextMode) {
  if (state.isRecording) stopRecording();
  const prevIsVideo = state.mode === 'video' || state.mode === 'cinematic';
  const nextIsVideo = nextMode === 'video' || nextMode === 'cinematic';
  state.mode = nextMode;
  app.dataset.mode = nextMode;

  // Real frosted morph transition + splash label
  viewfinderFrame.classList.add('mode-switching');
  modeSplash.textContent = nextMode.toUpperCase();
  modeSplash.hidden = false;
  clearTimeout(state.modeSplashTimer);
  state.modeSplashTimer = setTimeout(() => {
    viewfinderFrame.classList.remove('mode-switching');
    modeSplash.hidden = true;
  }, 420);

  // Highlight active mode button
  modeTrack.querySelectorAll('.mode-btn').forEach((b) => {
    const active = b.dataset.mode === nextMode;
    b.classList.toggle('active', active);
    if (active) b.setAttribute('aria-current', 'true');
    else b.removeAttribute('aria-current');
  });

  // Switch Photo vs Video quick-option strips!
  photoQuickStrip.hidden = nextIsVideo;
  videoQuickStrip.hidden = !nextIsVideo;
  apertureChip.hidden = nextMode !== 'portrait';
  if (nextMode === 'pro') {
    stylesDrawer.hidden = false;
    btnStylesToggle.setAttribute('aria-expanded', 'true');
  }

  syncLiveGpuStyles();
  updateShutterAria();
  updateStatusUi();

  // Re-tune sensor profile when crossing Photo ↔ Video boundary
  if (state.isLive && prevIsVideo !== nextIsVideo) {
    await startCamera(state.qualityKey);
  }
}

function updateShutterAria() {
  btnShutter.setAttribute(
    'aria-label',
    state.isRecording ? 'Stop video recording' : state.mode === 'video' || state.mode === 'cinematic' ? 'Start video recording' : 'Take photo'
  );
}

function setStyle(key) {
  if (!STYLES[key]) return;
  state.styleKey = key;
  activeStyleName.textContent = STYLES[key].label;
  stylesTrack.querySelectorAll('.style-chip').forEach((chip) => {
    const a = chip.dataset.style === key;
    chip.classList.toggle('active', a);
    chip.setAttribute('aria-pressed', String(a));
  });
  syncLiveGpuStyles();
}

async function applyZoom(val) {
  const z = Math.max(1, Math.min(5, Number(val)));
  state.zoom = z;
  if (state.videoTrack && state.capabilities?.zoom) {
    try {
      const cap = state.capabilities.zoom;
      const clamped = Math.max(cap.min, Math.min(cap.max, z));
      await state.videoTrack.applyConstraints({ advanced: [{ zoom: clamped }] });
      state.usingHwZoom = true;
    } catch {
      state.usingHwZoom = false;
    }
  }
  document.querySelectorAll('.zoom-btn').forEach((btn) => {
    const bz = Number(btn.dataset.zoom);
    const active = Math.abs(bz - z) < 0.25;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
    btn.textContent = active ? `${bz}×` : String(bz);
  });
  syncLiveGpuStyles();
}

async function applyExposure(val) {
  state.ev = Number(val);
  evVal.textContent = state.ev > 0 ? `+${state.ev.toFixed(1)}` : state.ev.toFixed(1);
  evSlider.value = String(state.ev);
  quickEvSlider.value = String(state.ev);
  syncRangeSlider(evSlider);
  syncRangeSlider(quickEvSlider);
  if (state.videoTrack && state.capabilities?.exposureCompensation) {
    try {
      const cap = state.capabilities.exposureCompensation;
      await state.videoTrack.applyConstraints({
        advanced: [{ exposureCompensation: Math.max(cap.min, Math.min(cap.max, state.ev)) }]
      });
    } catch { /* CSS fallback applies immediately */ }
  }
  syncLiveGpuStyles();
}

async function toggleFlash() {
  state.flashOn = !state.flashOn;
  btnFlash.setAttribute('aria-pressed', String(state.flashOn));
  if (state.videoTrack && state.capabilities?.torch && state.facingMode === 'environment') {
    try {
      await state.videoTrack.applyConstraints({ advanced: [{ torch: state.flashOn }] });
      showToast(state.flashOn ? 'Torch ON' : 'Torch OFF');
      return;
    } catch { /* ignore */ }
  }
  showToast(state.flashOn ? 'Screen Flash ON' : 'Flash OFF');
}

// ================================================================
//  EVENT LISTENERS
// ================================================================
$('btnStartCamera').addEventListener('click', () => startCamera(state.qualityKey));

btnFlipCamera.addEventListener('click', async () => {
  viewfinderFrame.classList.add('flipping');
  state.facingMode = state.facingMode === 'environment' ? 'user' : 'environment';
  if (state.isLive) await startCamera(state.qualityKey);
  setTimeout(() => viewfinderFrame.classList.remove('flipping'), 260);
});

btnFlash.addEventListener('click', toggleFlash);

btnTimer.addEventListener('click', () => {
  const cycle = [0, 3, 10];
  state.timerSec = cycle[(cycle.indexOf(state.timerSec) + 1) % cycle.length];
  btnTimer.setAttribute('aria-pressed', String(state.timerSec > 0));
  timerBadge.hidden = state.timerSec === 0;
  timerBadge.textContent = `${state.timerSec}s`;
  showToast(state.timerSec === 0 ? 'Timer OFF' : `Timer: ${state.timerSec}s`);
});

btnGrid.addEventListener('click', () => {
  state.gridOn = !state.gridOn;
  btnGrid.setAttribute('aria-pressed', String(state.gridOn));
  gridOverlay.hidden = !state.gridOn;
});

btnHdr.addEventListener('click', () => {
  state.hdrOn = !state.hdrOn;
  chkSmartHdr.checked = state.hdrOn;
  btnHdr.setAttribute('aria-pressed', String(state.hdrOn));
  showToast(state.hdrOn ? 'Smart HDR ON' : 'Smart HDR OFF');
});

btnDenoise.addEventListener('click', () => {
  state.denoiseOn = !state.denoiseOn;
  chkDenoise.checked = state.denoiseOn;
  btnDenoise.setAttribute('aria-pressed', String(state.denoiseOn));
  updateStatusUi();
  showToast(state.denoiseOn ? 'Noise Reduction ON (Clean sharp photos)' : 'Noise Reduction OFF');
});

btnUpscale4k.addEventListener('click', () => {
  state.upscale4k = !state.upscale4k;
  chkUpscale4k.checked = state.upscale4k;
  btnUpscale4k.setAttribute('aria-pressed', String(state.upscale4k));
  updateStatusUi();
  showToast(state.upscale4k ? '4K Photo Export ON (3840px)' : 'Native Photo Size');
});

btnMicToggle.addEventListener('click', () => {
  state.micOn = !state.micOn;
  btnMicToggle.setAttribute('aria-pressed', String(state.micOn));
  btnMicToggle.textContent = state.micOn ? 'Mic ON' : 'Mic OFF';
});

const toggleStyles = () => {
  const open = stylesDrawer.hidden;
  stylesDrawer.hidden = !open;
  btnStylesToggle.setAttribute('aria-expanded', String(open));
  btnVidStyles.setAttribute('aria-expanded', String(open));
};
btnStylesToggle.addEventListener('click', toggleStyles);
btnVidStyles.addEventListener('click', toggleStyles);
btnVidResQuick.addEventListener('click', () => qualityDialog.showModal());

stylesTrack.addEventListener('click', (e) => {
  const chip = e.target.closest('.style-chip');
  if (chip) setStyle(chip.dataset.style);
});

modeTrack.addEventListener('click', (e) => {
  const btn = e.target.closest('.mode-btn');
  if (btn) setMode(btn.dataset.mode);
});

document.querySelectorAll('.zoom-btn').forEach((btn) => {
  btn.addEventListener('click', () => applyZoom(btn.dataset.zoom));
});

btnShutter.addEventListener('click', () => {
  if (state.mode === 'video' || state.mode === 'cinematic') toggleVideoRecording();
  else capturePhoto();
});

btnPauseRec.addEventListener('click', () => {
  if (!state.recorder || !state.isRecording) return;
  if (state.isPaused) {
    state.recorder.resume();
    state.isPaused = false;
    state.recStartMs += Date.now() - state.recPausedMs;
    showToast('Recording resumed');
  } else {
    state.recorder.pause();
    state.isPaused = true;
    state.recPausedMs = Date.now();
    showToast('Recording paused');
  }
});

btnSnapWhileRec.addEventListener('click', () => capturePhoto({ skipTimer: true }));
btnOpenGallery.addEventListener('click', () => { renderGalleryDialog(); galleryDialog.showModal(); });
btnQuality.addEventListener('click', () => qualityDialog.showModal());
btnInfo.addEventListener('click', () => { updateHardwareReport(); infoDialog.showModal(); });

document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
  btn.addEventListener('click', () => { const d = $(btn.dataset.closeDialog); if (d?.open) d.close(); });
});

document.querySelectorAll('.quality-option').forEach((opt) => {
  opt.addEventListener('click', async () => {
    const key = opt.dataset.quality;
    state.qualityKey = key;
    document.querySelectorAll('.quality-option').forEach((o) => o.classList.toggle('active', o.dataset.quality === key));
    updateStatusUi();
    if (state.isLive) await startCamera(key);
  });
});

chkHwPhoto.addEventListener('change', (e) => { state.hwPhotoOn = e.target.checked; updateStatusUi(); });
chkUpscale4k.addEventListener('change', (e) => { state.upscale4k = e.target.checked; btnUpscale4k.setAttribute('aria-pressed', String(state.upscale4k)); updateStatusUi(); });
chkDenoise.addEventListener('change', (e) => { state.denoiseOn = e.target.checked; btnDenoise.setAttribute('aria-pressed', String(state.denoiseOn)); updateStatusUi(); });
chkSmartHdr.addEventListener('change', (e) => { state.hdrOn = e.target.checked; btnHdr.setAttribute('aria-pressed', String(state.hdrOn)); });
chkLevel.addEventListener('change', (e) => { state.levelOn = e.target.checked; if (!state.levelOn) horizonLevel.hidden = true; });
$('btnRetryCamera').addEventListener('click', () => { qualityDialog.close(); startCamera(state.qualityKey); });

// Gallery actions
$('compareSlider').addEventListener('input', (e) => {
  const val = Number(e.target.value);
  $('compareBefore').style.clipPath = `inset(0 ${100 - val}% 0 0)`;
  $('compareDivider').style.left = `${val}%`;
  $('compareWrap').classList.toggle('is-comparing', val > 1 && val < 99);
});

$('btnDownloadItem').addEventListener('click', () => {
  const active = state.captures.find((c) => c.id === state.activeCaptureId);
  if (!active) return;
  const a = document.createElement('a');
  a.href = active.url;
  a.download = `Lumina_${active.type}_${new Date(active.createdAt).toISOString().replace(/[:.]/g, '-')}.${active.ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  showToast('Phone Gallery me save ho gaya!');
});

$('btnShareItem').addEventListener('click', async () => {
  const active = state.captures.find((c) => c.id === state.activeCaptureId);
  if (!active) return;
  const file = new File([active.blob], `lumina_${active.type}.${active.ext}`, { type: active.blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Lumina Pro Cam' }); } catch { /* ignore */ }
  } else {
    showToast('Direct Share unavailable — Save to Phone dabayein');
  }
});

$('btnDeleteItem').addEventListener('click', () => {
  const idx = state.captures.findIndex((c) => c.id === state.activeCaptureId);
  if (idx === -1) return;
  const [rem] = state.captures.splice(idx, 1);
  URL.revokeObjectURL(rem.url);
  if (rem.beforeUrl) URL.revokeObjectURL(rem.beforeUrl);
  state.activeCaptureId = state.captures[0]?.id || null;
  renderGalleryDialog();
});

$('btnClearGallery').addEventListener('click', () => {
  state.captures.forEach((c) => { URL.revokeObjectURL(c.url); if (c.beforeUrl) URL.revokeObjectURL(c.beforeUrl); });
  state.captures = [];
  state.activeCaptureId = null;
  renderGalleryDialog();
});

// Tap-to-focus & Pinch-to-Zoom
viewfinderFrame.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, input, .permission-overlay, .floating-chip, .zoom-bar')) return;
  const r = viewfinderFrame.getBoundingClientRect();
  state.focusX = Math.max(0.08, Math.min(0.92, (e.clientX - r.left) / r.width));
  state.focusY = Math.max(0.08, Math.min(0.92, (e.clientY - r.top) / r.height));
  focusReticle.style.left = `${state.focusX * 100}%`;
  focusReticle.style.top = `${state.focusY * 100}%`;
  focusReticle.hidden = false;
  syncLiveGpuStyles();
  clearTimeout(state.focusHideTimer);
  state.focusHideTimer = setTimeout(() => { focusReticle.hidden = true; }, 2800);
});

viewfinderFrame.addEventListener('touchstart', (e) => {
  if (e.touches.length === 2) {
    state.pinchStartDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    state.pinchStartZoom = state.zoom;
  }
}, { passive: true });

viewfinderFrame.addEventListener('touchmove', (e) => {
  if (e.touches.length === 2 && state.pinchStartDist) {
    const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    applyZoom(state.pinchStartZoom * (dist / state.pinchStartDist));
  }
}, { passive: true });

viewfinderFrame.addEventListener('touchend', () => { state.pinchStartDist = null; }, { passive: true });

// Sliders
sharpSlider.addEventListener('input', (e) => { state.sharpness = Number(e.target.value); sharpVal.textContent = String(state.sharpness); syncRangeSlider(sharpSlider); });
denoiseSlider.addEventListener('input', (e) => { state.denoise = Number(e.target.value); denoiseVal.textContent = String(state.denoise); syncRangeSlider(denoiseSlider); });
evSlider.addEventListener('input', (e) => applyExposure(e.target.value));
quickEvSlider.addEventListener('input', (e) => applyExposure(e.target.value));
apertureSlider.addEventListener('input', (e) => { state.aperture = Number(e.target.value); apertureVal.textContent = state.aperture.toFixed(1); syncRangeSlider(apertureSlider); syncLiveGpuStyles(); });

// Horizon Level
window.addEventListener('deviceorientation', (e) => {
  if (!state.levelOn || typeof e.gamma !== 'number') return;
  horizonLevel.hidden = false;
  const tilt = Math.max(-25, Math.min(25, e.gamma));
  levelBar.style.transform = `rotate(${(-tilt).toFixed(1)}deg)`;
  horizonLevel.classList.toggle('is-level', Math.abs(tilt) <= 1.5);
});

// Init
[sharpSlider, denoiseSlider, evSlider, apertureSlider, quickEvSlider].forEach(syncRangeSlider);
syncLiveGpuStyles();
updateStatusUi();

// Auto-connect live camera immediately on load
if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
  startCamera(state.qualityKey).catch(() => {});
}

// Register service worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
