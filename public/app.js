const STYLES = {
  natural: {
    label: 'Natural',
    contrast: 1.04,
    saturate: 1.02,
    brightness: 1.02,
    warmth: 2,
    shadows: 0.16,
    highlights: 0.12,
    vignette: 0.08,
    grayscale: 0,
    clarityBonus: 0
  },
  vivid: {
    label: 'iPhone Vivid',
    contrast: 1.11,
    saturate: 1.24,
    brightness: 1.04,
    warmth: 8,
    shadows: 0.24,
    highlights: 0.18,
    vignette: 0.12,
    grayscale: 0,
    clarityBonus: 12
  },
  warm: {
    label: 'Warm Gold',
    contrast: 1.08,
    saturate: 1.18,
    brightness: 1.04,
    warmth: 20,
    shadows: 0.2,
    highlights: 0.14,
    vignette: 0.14,
    grayscale: 0,
    clarityBonus: 6
  },
  rich: {
    label: 'Rich HDR',
    contrast: 1.22,
    saturate: 1.12,
    brightness: 0.99,
    warmth: 4,
    shadows: 0.28,
    highlights: 0.26,
    vignette: 0.22,
    grayscale: 0,
    clarityBonus: 16
  },
  dslr: {
    label: 'DSLR Crisp',
    contrast: 1.14,
    saturate: 1.08,
    brightness: 1.01,
    warmth: 0,
    shadows: 0.22,
    highlights: 0.2,
    vignette: 0.24,
    grayscale: 0,
    clarityBonus: 28
  },
  cine: {
    label: 'Cool Cine',
    contrast: 1.16,
    saturate: 0.92,
    brightness: 0.98,
    warmth: -14,
    shadows: 0.14,
    highlights: 0.22,
    vignette: 0.28,
    grayscale: 0,
    clarityBonus: 10
  },
  noir: {
    label: 'Noir B&W',
    contrast: 1.28,
    saturate: 0,
    brightness: 1.01,
    warmth: 0,
    shadows: 0.2,
    highlights: 0.24,
    vignette: 0.3,
    grayscale: 1,
    clarityBonus: 18
  }
};

const QUALITY_PRESETS = {
  '4k60': { label: '4K', fpsLabel: '60', width: 3840, height: 2160, fps: 60, bitrate: 24_000_000 },
  '2k30': { label: '2K', fpsLabel: '30', width: 2560, height: 1440, fps: 30, bitrate: 12_000_000 },
  '1080p60': { label: '1080p', fpsLabel: '60', width: 1920, height: 1080, fps: 60, bitrate: 12_000_000 },
  '1080p30': { label: '1080p', fpsLabel: '30', width: 1920, height: 1080, fps: 30, bitrate: 8_000_000 }
};

const ASPECT_RATIOS = ['4:3', '16:9', '1:1'];

const state = {
  mode: 'photo', // photo | portrait | video | cinematic | pro
  aspectIndex: 0,
  styleKey: 'vivid',
  qualityKey: '4k60',
  facingMode: 'environment',
  zoom: 1,
  minZoom: 0.8,
  maxZoom: 5,
  ev: 0,
  clarity: 45,
  warmth: 8,
  aperture: 1.8,
  timerSec: 0,
  flashOn: false,
  gridOn: true,
  levelOn: true,
  upscale4k: true,
  video4kMaster: true,
  recCanvas: null,
  recLoopId: null,
  smartHdr: true,
  highBitrate: true,
  focusX: 0.5,
  focusY: 0.38,
  sourceMode: 'none', // none | live
  stream: null,
  audioStream: null,
  videoTrack: null,
  capabilities: null,
  activeWidth: 0,
  activeHeight: 0,
  activeFps: 0,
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
  blurBuffer: document.createElement('canvas'),
  subjectBuffer: document.createElement('canvas'),
  renderRafId: null,
  toastTimer: null,
  focusHideTimer: null,
  countdownActive: false,
  pinchStartDist: null,
  pinchStartZoom: 1,
  usingHardwareZoom: false
};

// DOM References
const $ = (id) => document.getElementById(id);
const app = $('cameraApp');
const video = $('cameraVideo');
const previewCanvas = $('previewCanvas');
const previewCtx = previewCanvas.getContext('2d', { alpha: false });
const viewfinderFrame = $('viewfinderFrame');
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
const statusDot = $('statusDot');
const statusText = $('statusText');
const liveStatus = $('liveStatus');
const sensorReadout = $('sensorReadout');
const sensorReadoutText = $('sensorReadoutText');
const apertureChip = $('apertureChip');
const apertureVal = $('apertureVal');
const apertureSlider = $('apertureSlider');
const stylesDrawer = $('stylesDrawer');
const stylesTrack = $('stylesTrack');
const modeTrack = $('modeTrack');
const btnStylesToggle = $('btnStylesToggle');
const activeStyleName = $('activeStyleName');
const btnAspect = $('btnAspect');
const btnUpscale4k = $('btnUpscale4k');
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
const audioMeterFill = $('audioMeterFill');
const btnOpenGallery = $('btnOpenGallery');
const galleryThumbImg = $('galleryThumbImg');
const galleryEmptyIcon = $('galleryEmptyIcon');
const galleryCount = $('galleryCount');
const toast = $('toast');
const claritySlider = $('claritySlider');
const clarityVal = $('clarityVal');
const evSlider = $('evSlider');
const evVal = $('evVal');
const warmthSlider = $('warmthSlider');
const warmthVal = $('warmthVal');
const chkVideo4kMaster = $('chkVideo4kMaster');
const chkUpscale4k = $('chkUpscale4k');
const chkSmartHdr = $('chkSmartHdr');
const chkHighBitrate = $('chkHighBitrate');
const chkLevel = $('chkLevel');
const hardwareStatsText = $('hardwareStatsText');

// Dialogs
const qualityDialog = $('qualityDialog');
const galleryDialog = $('galleryDialog');
const infoDialog = $('infoDialog');

// Helper: Toast
function showToast(msg, ms = 2200) {
  toast.textContent = msg;
  toast.hidden = false;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, ms);
}

// Helper: Sync native range slider CSS vars
function syncRangeSlider(el) {
  if (!el) return;
  el.style.setProperty('--attr-min', el.min || 0);
  el.style.setProperty('--attr-max', el.max || 100);
  el.style.setProperty('--control-value', el.value);
}

// Helper: Aspect ratio numeric value
function getTargetAspect() {
  if (state.mode === 'cinematic') return 16 / 9;
  const r = ASPECT_RATIOS[state.aspectIndex];
  if (r === '16:9') return 16 / 9;
  if (r === '1:1') return 1;
  return 3 / 4; // Portrait-friendly phone default 4:3 (3:4 in portrait orientation)
}

function getEffectiveAspect(sourceW, sourceH) {
  const isPortraitViewport = viewfinderFrame.clientHeight >= viewfinderFrame.clientWidth;
  const raw = getTargetAspect();
  if (state.mode === 'cinematic') return isPortraitViewport ? 9 / 16 : 16 / 9;
  if (raw === 1) return 1;
  // Flip 4:3 / 16:9 nicely when user holds phone vertically
  if (sourceH > sourceW || isPortraitViewport) {
    return raw > 1 ? 1 / raw : raw;
  }
  return raw < 1 ? 1 / raw : raw;
}

// Modern Web Guidance: <dialog closedby="any"> fallback for browsers without closedBy
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

// Modern Web Guidance: focusgroup roving tabindex fallback
if (!('focusGroup' in HTMLElement.prototype)) {
  document.querySelectorAll('[focusgroup~="toolbar"]').forEach((group) => {
    group.setAttribute('role', 'toolbar');
    const items = () =>
      [...group.querySelectorAll('button')].filter(
        (item) => item.closest('[focusgroup]') === group && !item.disabled
      );
    const syncTabIndex = () => {
      const list = items();
      let current = list.indexOf(document.activeElement);
      if (current < 0) {
        current = Math.max(0, list.indexOf(list.find((el) => el.classList.contains('active'))));
      }
      list.forEach((item, i) => {
        item.tabIndex = i === current ? 0 : -1;
      });
    };
    group.addEventListener('focusin', syncTabIndex);
    group.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      const list = items();
      const current = list.indexOf(document.activeElement);
      if (current < 0) return;
      const next = (current + (e.key === 'ArrowLeft' ? -1 : 1) + list.length) % list.length;
      e.preventDefault();
      list.forEach((item, i) => (item.tabIndex = i === next ? 0 : -1));
      list[next].focus({ preventScroll: true });
    });
    syncTabIndex();
  });
}

// Build CSS filter string for fast real-time viewfinder preview
function buildFilterString() {
  const s = STYLES[state.styleKey];
  const evMult = Math.pow(2, state.ev * 0.42);
  const bright = (s.brightness * evMult).toFixed(3);
  const contrast = s.contrast.toFixed(3);
  const sat = s.saturate.toFixed(3);
  const warmTotal = s.grayscale ? 0 : state.warmth;
  const sepia = warmTotal > 0 ? Math.min(0.28, warmTotal / 120).toFixed(3) : '0';
  const hue = warmTotal < 0 ? Math.max(-18, warmTotal * 0.45).toFixed(1) : '0';
  const gray = s.grayscale ? '1' : '0';
  return `brightness(${bright}) contrast(${contrast}) saturate(${sat}) sepia(${sepia}) hue-rotate(${hue}deg) grayscale(${gray})`;
}

// Compute source crop rectangle for WYSIWYG zoom & aspect ratio
function computeCropRect(srcW, srcH, dstW, dstH, digitalZoom) {
  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;
  let cropW = srcW;
  let cropH = srcH;
  if (srcRatio > dstRatio) {
    cropW = srcH * dstRatio;
  } else {
    cropH = srcW / dstRatio;
  }
  const z = Math.max(1, digitalZoom);
  cropW /= z;
  cropH /= z;
  const sx = (srcW - cropW) / 2;
  const sy = (srcH - cropH) / 2;
  return { sx, sy, sw: cropW, sh: cropH };
}

// Determine effective digital zoom (if hardware zoom covers it, don't double-crop)
function getDigitalZoom() {
  if (state.usingHardwareZoom) return 1;
  return state.zoom < 1 ? 1 : state.zoom;
}

// Real-time Portrait bokeh renderer
function drawWithBokeh(ctx, source, sx, sy, sw, sh, dstW, dstH, blurPx, fx, fy, innerRatio, mirror) {
  // 1) Draw blurred background into downscaled offscreen buffer for smooth 60fps on budget phones
  const scale = 0.25;
  const bw = Math.max(32, Math.round(dstW * scale));
  const bh = Math.max(32, Math.round(dstH * scale));
  const bCanvas = state.blurBuffer;
  if (bCanvas.width !== bw || bCanvas.height !== bh) {
    bCanvas.width = bw;
    bCanvas.height = bh;
  }
  const bctx = bCanvas.getContext('2d');
  bctx.save();
  bctx.clearRect(0, 0, bw, bh);
  bctx.filter = `${buildFilterString()} blur(${Math.max(1, blurPx * scale * 1.4).toFixed(1)}px)`;
  if (mirror) {
    bctx.translate(bw, 0);
    bctx.scale(-1, 1);
  }
  bctx.drawImage(source, sx, sy, sw, sh, 0, 0, bw, bh);
  bctx.restore();

  // Base blurred background
  ctx.save();
  ctx.filter = 'none';
  ctx.drawImage(bCanvas, 0, 0, bw, bh, 0, 0, dstW, dstH);
  ctx.restore();

  // 2) Sharp masked subject drawn over top with feathered radial alpha (reused buffer for 60fps smoothness)
  const temp = state.subjectBuffer;
  if (temp.width !== dstW || temp.height !== dstH) {
    temp.width = dstW;
    temp.height = dstH;
  }
  const tctx = temp.getContext('2d');
  tctx.save();
  tctx.clearRect(0, 0, dstW, dstH);
  tctx.filter = buildFilterString();
  if (mirror) {
    tctx.translate(dstW, 0);
    tctx.scale(-1, 1);
  }
  tctx.drawImage(source, sx, sy, sw, sh, 0, 0, dstW, dstH);
  tctx.restore();

  // Feathered elliptical focus mask (natural vertical portrait shape)
  tctx.save();
  tctx.globalCompositeOperation = 'destination-in';
  const cx = fx * dstW;
  const cy = fy * dstH;
  const maxR = Math.hypot(dstW, dstH) * innerRatio;
  tctx.translate(cx, cy);
  tctx.scale(0.82, 1.15);
  const grad = tctx.createRadialGradient(0, 0, maxR * 0.28, 0, 0, maxR);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.92)');
  grad.addColorStop(0.82, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  tctx.fillStyle = grad;
  tctx.beginPath();
  tctx.arc(0, 0, maxR, 0, Math.PI * 2);
  tctx.fill();
  tctx.restore();

  ctx.drawImage(temp, 0, 0);
}

// Fast subtle vignette
function drawVignette(ctx, w, h, strength) {
  if (strength <= 0.01) return;
  const grad = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.34,
    w / 2,
    h / 2,
    Math.hypot(w, h) * 0.58
  );
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.65, strength).toFixed(2)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

// Main Viewfinder Render Loop
function renderFrame() {
  state.renderRafId = requestAnimationFrame(renderFrame);

  let source = null;
  let srcW = 0;
  let srcH = 0;
  let mirror = false;

  if (state.sourceMode === 'live' && video.readyState >= 2 && video.videoWidth > 0) {
    source = video;
    srcW = video.videoWidth;
    srcH = video.videoHeight;
    mirror = state.facingMode === 'user';
  }

  if (!source) return;

  const rect = viewfinderFrame.getBoundingClientRect();
  // Low-load live preview keeps phone cool & smooth; recording/photo pipelines render at full quality
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const dstW = Math.max(2, Math.round(rect.width * dpr));
  const dstH = Math.max(2, Math.round(rect.height * dpr));

  if (previewCanvas.width !== dstW || previewCanvas.height !== dstH) {
    previewCanvas.width = dstW;
    previewCanvas.height = dstH;
  }

  const { sx, sy, sw, sh } = computeCropRect(srcW, srcH, dstW, dstH, getDigitalZoom());
  const style = STYLES[state.styleKey];

  const isPortrait = state.mode === 'portrait';
  const isCine = state.mode === 'cinematic';
  const blurStrength = isPortrait
    ? Math.max(0, (8.2 - state.aperture) * 3.1) * dpr
    : isCine
    ? 6.5 * dpr
    : 0;

  if (blurStrength > 1.2) {
    const innerRatio = isPortrait ? 0.28 + ((state.aperture - 1.4) / 6.6) * 0.22 : 0.42;
    drawWithBokeh(previewCtx, source, sx, sy, sw, sh, dstW, dstH, blurStrength, state.focusX, state.focusY, innerRatio, mirror);
  } else {
    previewCtx.save();
    previewCtx.filter = buildFilterString();
    if (mirror) {
      previewCtx.translate(dstW, 0);
      previewCtx.scale(-1, 1);
    }
    previewCtx.drawImage(source, sx, sy, sw, sh, 0, 0, dstW, dstH);
    previewCtx.restore();
  }

  drawVignette(previewCtx, dstW, dstH, isCine ? Math.max(0.28, style.vignette) : style.vignette);
}

// Start Live Camera with graceful quality fallback
async function startCamera(requestedQualityKey = state.qualityKey) {
  stopStreams();
  const preset = QUALITY_PRESETS[requestedQualityKey] || QUALITY_PRESETS['2k30'];

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    permissionNote.textContent =
      'Camera sirf HTTPS link par chalta hai. Please live HTTPS link ko apne phone ke Chrome me kholein.';
    showToast('HTTPS link zaroori hai real camera ke liye');
    return false;
  }

  const attempts = [
    { w: preset.width, h: preset.height, fps: preset.fps },
    { w: 2560, h: 1440, fps: 30 },
    { w: 1920, h: 1080, fps: 60 },
    { w: 1920, h: 1080, fps: 30 },
    { w: 1280, h: 720, fps: 30 },
    { w: null, h: null, fps: null }
  ];

  let stream = null;
  let lastErr = null;

  for (const a of attempts) {
    const videoConstraints = { facingMode: { ideal: state.facingMode } };
    if (a.w) {
      videoConstraints.width = { ideal: a.w };
      videoConstraints.height = { ideal: a.h };
      videoConstraints.frameRate = { ideal: a.fps };
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: false });
      break;
    } catch (err) {
      lastErr = err;
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') break;
    }
  }

  if (!stream) {
    const denied = lastErr && (lastErr.name === 'NotAllowedError' || lastErr.name === 'PermissionDeniedError');
    permissionNote.textContent = denied
      ? 'Camera permission blocked hai. Chrome address bar ke lock icon par tap karke Camera Allow karein.'
      : 'Is device par rear/front camera access nahi hua. Retry button dabayein ya Chrome me kholein.';
    showToast(denied ? 'Camera permission Allow karein' : 'Camera access nahi mila — Retry karein');
    return false;
  }

  state.stream = stream;
  state.videoTrack = stream.getVideoTracks()[0];
  video.srcObject = stream;
  await video.play().catch(() => {});

  const settings = state.videoTrack.getSettings ? state.videoTrack.getSettings() : {};
  state.activeWidth = settings.width || video.videoWidth || 1280;
  state.activeHeight = settings.height || video.videoHeight || 720;
  state.activeFps = Math.round(settings.frameRate || preset.fps || 30);
  state.capabilities = state.videoTrack.getCapabilities ? state.videoTrack.getCapabilities() : {};
  state.usingHardwareZoom = Boolean(state.capabilities && state.capabilities.zoom);
  if (state.capabilities?.focusMode && state.capabilities.focusMode.includes('continuous')) {
    state.videoTrack.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
  }
  state.sourceMode = 'live';

  permissionOverlay.hidden = true;
  updateLiveIndicators(preset);
  updateHardwareReport();

  if (requestedQualityKey === '4k60' && Math.max(state.activeWidth, state.activeHeight) < 3000) {
    showToast(state.video4kMaster ? `Sensor: ${state.activeWidth}×${state.activeHeight} → 4K Master ON` : `Live: ${state.activeWidth}×${state.activeHeight} @ ${state.activeFps}fps`, 3400);
  } else {
    showToast(`Live: ${state.activeWidth}×${state.activeHeight} • ${state.activeFps}fps`);
  }

  return true;
}

function stopStreams() {
  if (state.stream) {
    state.stream.getTracks().forEach((t) => t.stop());
    state.stream = null;
    state.videoTrack = null;
  }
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

function updateLiveIndicators(preset) {
  const isLive = state.sourceMode === 'live';
  liveStatus.classList.toggle('is-live', isLive);
  if (isLive) {
    const shortRes =
      Math.max(state.activeWidth, state.activeHeight) >= 3500
        ? '4K'
        : Math.max(state.activeWidth, state.activeHeight) >= 2200
        ? '2K'
        : Math.max(state.activeWidth, state.activeHeight) >= 1600
        ? '1080p'
        : `${Math.min(state.activeWidth, state.activeHeight)}p`;
    statusText.textContent = `${shortRes} • ${state.activeFps}`;
    sensorReadout.hidden = false;
    const outTag = state.qualityKey === '4k60' && state.video4kMaster && Math.max(state.activeWidth, state.activeHeight) < 3000 ? ' • 4K MASTER OUT' : (state.upscale4k ? ' • 4K PHOTO EXPORT' : '');
    sensorReadoutText.textContent = `SENSOR: ${state.activeWidth}×${state.activeHeight}@${state.activeFps}fps${outTag}`;
  } else {
    statusText.textContent = 'READY';
    sensorReadout.hidden = true;
  }

  qualityLabel.textContent = preset.label;
  fpsLabel.textContent = preset.fpsLabel;
}

function updateHardwareReport() {
  if (state.sourceMode === 'live' && state.capabilities) {
    const wMax = state.capabilities.width?.max || state.activeWidth;
    const hMax = state.capabilities.height?.max || state.activeHeight;
    const fpsMax = state.capabilities.frameRate?.max ? Math.round(state.capabilities.frameRate.max) : state.activeFps;
    const hasTorch = Boolean(state.capabilities.torch);
    const hasZoom = Boolean(state.capabilities.zoom);
    const hasEv = Boolean(state.capabilities.exposureCompensation);
    hardwareStatsText.textContent =
      `Active: ${state.activeWidth}×${state.activeHeight} @ ${state.activeFps}fps | ` +
      `Max Reported: ${wMax}×${hMax} @ ${fpsMax}fps | ` +
      `Torch: ${hasTorch ? 'Yes' : 'Screen Flash'} | ` +
      `HW Zoom: ${hasZoom ? 'Yes' : 'Digital'} | ` +
      `HW EV: ${hasEv ? 'Yes' : 'Software'}`;
  } else {
    hardwareStatsText.textContent = 'Live sensor stats dekhne ke liye "Camera Chalu Karein" dabayein.';
  }
}

// Computational Photo Enhancement Pipeline (Smart HDR + Clarity Unsharp Mask + Style Grade)
function buildToneLut(shadowsAmt, highlightsAmt, evStop) {
  const lut = new Uint8ClampedArray(256);
  const evGain = Math.pow(2, evStop * 0.42);
  for (let i = 0; i < 256; i++) {
    let x = i / 255;
    x = Math.min(1, x * evGain);
    if (state.smartHdr) {
      // Lift shadows softly without washing out blacks
      x += shadowsAmt * Math.pow(1 - x, 2.2) * Math.sin(x * Math.PI) * 0.55;
      // Gently roll off bright highlights
      x -= highlightsAmt * Math.pow(x, 2.4) * (1 - x * 0.3) * 0.35;
    }
    lut[i] = Math.max(0, Math.min(255, Math.round(x * 255)));
  }
  return lut;
}

function applyComputationalEnhancement(canvas, styleKey) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const w = canvas.width;
  const h = canvas.height;
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const style = STYLES[styleKey];
  const lut = buildToneLut(style.shadows, style.highlights, state.ev);

  const contrast = style.contrast;
  const sat = style.saturate;
  const gray = style.grayscale === 1;
  const warmR = gray ? 0 : state.warmth * 0.9;
  const warmB = gray ? 0 : -state.warmth * 0.95;
  const warmG = gray ? 0 : state.warmth * 0.2;

  // Pass 1: Tone curve, contrast, warmth, and saturation
  for (let i = 0; i < data.length; i += 4) {
    let r = lut[data[i]];
    let g = lut[data[i + 1]];
    let b = lut[data[i + 2]];

    // Warmth balance
    r += warmR;
    g += warmG;
    b += warmB;

    // Gentle S-curve contrast around midpoint
    r = (r - 128) * contrast + 128;
    g = (g - 128) * contrast + 128;
    b = (b - 128) * contrast + 128;

    // Saturation / monochrome
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    if (gray) {
      r = g = b = luma;
    } else {
      r = luma + (r - luma) * sat;
      g = luma + (g - luma) * sat;
      b = luma + (b - luma) * sat;
    }

    data[i] = Math.max(0, Math.min(255, r));
    data[i + 1] = Math.max(0, Math.min(255, g));
    data[i + 2] = Math.max(0, Math.min(255, b));
  }

  // Pass 2: Lightweight 3x3 Unsharp Mask (DSLR Clarity) on luminance-weighted channels
  const totalClarity = Math.min(100, state.clarity + (state.smartHdr ? style.clarityBonus : 0));
  if (totalClarity > 5 && w * h <= 6_500_000) {
    const amount = (totalClarity / 100) * 0.62;
    const src = new Uint8ClampedArray(data);
    const rowStride = w * 4;
    for (let y = 1; y < h - 1; y++) {
      let idx = y * rowStride + 4;
      for (let x = 1; x < w - 1; x++) {
        for (let c = 0; c < 3; c++) {
          const center = src[idx + c];
          const avg =
            (src[idx - rowStride + c] +
              src[idx + rowStride + c] +
              src[idx - 4 + c] +
              src[idx + 4 + c]) *
            0.25;
          const diff = center - avg;
          // Threshold avoids amplifying sensor noise in flat shadows
          if (Math.abs(diff) > 2.2) {
            data[idx + c] = Math.max(0, Math.min(255, center + diff * amount));
          }
        }
        idx += 4;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

// Multi-step clean upscale to 4K longest edge (3840px)
function upscaleCanvasIfNeeded(srcCanvas) {
  if (!state.upscale4k) return srcCanvas;
  const maxDim = Math.max(srcCanvas.width, srcCanvas.height);
  const targetMax = 3840;
  if (maxDim >= targetMax * 0.92) return srcCanvas;

  const scale = targetMax / maxDim;
  const dstW = Math.round(srcCanvas.width * scale);
  const dstH = Math.round(srcCanvas.height * scale);

  // Two-step bicubic scaling avoids mushy single-pass upscale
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
  out.width = dstW;
  out.height = dstH;
  const octx = out.getContext('2d');
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(cur, 0, 0, dstW, dstH);
  return out;
}

function triggerShutterFlash() {
  if (state.flashOn && state.facingMode === 'user') {
    screenFlash.classList.add('active');
    setTimeout(() => screenFlash.classList.remove('active'), 180);
  }
  captureFlash.classList.add('active');
  setTimeout(() => captureFlash.classList.remove('active'), 110);
}

async function runCountdown(seconds) {
  if (seconds <= 0) return;
  state.countdownActive = true;
  countdownOverlay.hidden = false;
  for (let i = seconds; i > 0; i--) {
    countdownOverlay.textContent = String(i);
    await new Promise((r) => setTimeout(r, 900));
  }
  countdownOverlay.hidden = true;
  state.countdownActive = false;
}

function canvasToBlob(canvas, type = 'image/jpeg', quality = 0.96) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// Capture crisp DSLR-enhanced photo
async function capturePhoto({ skipTimer = false } = {}) {
  if (state.sourceMode === 'none') {
    showToast('Pehle Camera Chalu Karein');
    startCamera(state.qualityKey);
    return;
  }
  if (state.countdownActive) return;
  if (!skipTimer && state.timerSec > 0) {
    await runCountdown(state.timerSec);
  }

  triggerShutterFlash();

  let source = null;
  let srcW = 0;
  let srcH = 0;
  let mirror = false;

  if (state.sourceMode === 'live' && video.readyState >= 2) {
    source = video;
    srcW = video.videoWidth;
    srcH = video.videoHeight;
    mirror = state.facingMode === 'user';
  }

  if (!source) return;

  const targetAspect = getEffectiveAspect(srcW, srcH);
  const baseW = Math.min(srcW, 2560);
  const baseH = Math.round(baseW / targetAspect);
  const workW = baseH > srcH ? Math.round(srcH * targetAspect) : baseW;
  const workH = baseH > srcH ? srcH : baseH;
  const { sx, sy, sw, sh } = computeCropRect(srcW, srcH, workW, workH, getDigitalZoom());

  // 1) Original unenhanced frame for Before/After comparison
  const rawCanvas = document.createElement('canvas');
  rawCanvas.width = workW;
  rawCanvas.height = workH;
  const rctx = rawCanvas.getContext('2d');
  rctx.save();
  if (mirror) {
    rctx.translate(workW, 0);
    rctx.scale(-1, 1);
  }
  rctx.drawImage(source, sx, sy, sw, sh, 0, 0, workW, workH);
  rctx.restore();

  // 2) Enhanced Lumina frame (Bokeh + Smart HDR + Clarity + Style)
  const enhCanvas = document.createElement('canvas');
  enhCanvas.width = workW;
  enhCanvas.height = workH;
  const ectx = enhCanvas.getContext('2d');

  if (state.mode === 'portrait') {
    const blurPx = Math.max(0, (8.2 - state.aperture) * 3.6) * (workW / 540);
    const innerRatio = 0.28 + ((state.aperture - 1.4) / 6.6) * 0.22;
    // Draw clean un-filtered bokeh composite first, then run computational pixel pass
    const bCanvas = document.createElement('canvas');
    bCanvas.width = Math.max(64, Math.round(workW * 0.35));
    bCanvas.height = Math.max(64, Math.round(workH * 0.35));
    const bctx = bCanvas.getContext('2d');
    bctx.filter = `blur(${Math.max(1, blurPx * 0.35).toFixed(1)}px)`;
    bctx.drawImage(rawCanvas, 0, 0, bCanvas.width, bCanvas.height);

    ectx.drawImage(bCanvas, 0, 0, bCanvas.width, bCanvas.height, 0, 0, workW, workH);

    const sharpMask = document.createElement('canvas');
    sharpMask.width = workW;
    sharpMask.height = workH;
    const sctx = sharpMask.getContext('2d');
    sctx.drawImage(rawCanvas, 0, 0);
    sctx.globalCompositeOperation = 'destination-in';
    const cx = state.focusX * workW;
    const cy = state.focusY * workH;
    const maxR = Math.hypot(workW, workH) * innerRatio;
    sctx.translate(cx, cy);
    sctx.scale(0.82, 1.15);
    const grad = sctx.createRadialGradient(0, 0, maxR * 0.28, 0, 0, maxR);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.92)');
    grad.addColorStop(0.82, 'rgba(0,0,0,0.28)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = grad;
    sctx.beginPath();
    sctx.arc(0, 0, maxR, 0, Math.PI * 2);
    sctx.fill();
    ectx.drawImage(sharpMask, 0, 0);
  } else {
    ectx.drawImage(rawCanvas, 0, 0);
  }

  applyComputationalEnhancement(enhCanvas, state.styleKey);
  drawVignette(ectx, workW, workH, STYLES[state.styleKey].vignette);

  // Optional 4K Photo Upscale Export
  const finalCanvas = upscaleCanvasIfNeeded(enhCanvas);
  const [afterBlob, beforeBlob] = await Promise.all([
    canvasToBlob(finalCanvas, 'image/jpeg', 0.96),
    canvasToBlob(rawCanvas, 'image/jpeg', 0.86)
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
    mode: state.mode === 'portrait' ? `Portrait f/${state.aperture.toFixed(1)}` : state.mode.toUpperCase(),
    upscaled: finalCanvas.width !== workW,
    ext: 'jpg',
    createdAt: Date.now()
  };

  addCapture(item);
  showToast(
    item.upscaled
      ? `4K Photo saved (${item.width}×${item.height}) • ${formatBytes(item.size)}`
      : `Photo saved (${item.width}×${item.height}) • ${formatBytes(item.size)}`
  );
}

// Smooth Video Recording
function pickSupportedMime() {
  const candidates = [
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' }
  ];
  for (const c of candidates) {
    if (window.MediaRecorder && MediaRecorder.isTypeSupported(c.mime)) return c;
  }
  return { mime: '', ext: 'webm' };
}

async function setupMicAudio() {
  try {
    const audioStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }
    });
    state.audioStream = audioStream;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      const ctx = new AudioContextClass();
      const src = ctx.createMediaStreamSource(audioStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      state.audioCtx = ctx;
      state.audioAnalyser = analyser;
      const buf = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!state.audioAnalyser) return;
        analyser.getByteFrequencyData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i];
        const level = Math.min(100, Math.round((sum / buf.length / 180) * 100));
        audioMeterFill.style.width = `${Math.max(8, level)}%`;
        state.audioRafId = requestAnimationFrame(tick);
      };
      tick();
    }
    return audioStream;
  } catch {
    return null;
  }
}

async function toggleVideoRecording() {
  if (state.isRecording) {
    stopRecording();
    return;
  }
  if (state.sourceMode === 'none') {
    showToast('Pehle Camera Chalu Karein');
    startCamera(state.qualityKey);
    return;
  }
  if (!window.MediaRecorder || !previewCanvas.captureStream) {
    showToast('Is browser me video recording supported nahi hai');
    return;
  }

  const preset = QUALITY_PRESETS[state.qualityKey] || QUALITY_PRESETS['1080p60'];
  const is4kMaster = state.qualityKey === '4k60' && state.video4kMaster;
  const targetFps = is4kMaster ? 60 : Math.min(60, Math.max(24, state.activeFps || preset.fps));

  let recordSourceCanvas = previewCanvas;
  let recWidth = previewCanvas.width;
  let recHeight = previewCanvas.height;
  let used4kMaster = false;

  if (is4kMaster && previewCanvas.width > 0 && previewCanvas.height > 0) {
    const isPortrait = previewCanvas.height >= previewCanvas.width;
    const aspect = previewCanvas.width / previewCanvas.height;
    if (isPortrait) {
      recHeight = 3840;
      recWidth = Math.max(2, Math.round(recHeight * aspect));
      if (recWidth % 2) recWidth += 1;
    } else {
      recWidth = 3840;
      recHeight = Math.max(2, Math.round(recWidth / aspect));
      if (recHeight % 2) recHeight += 1;
    }
    const rCanvas = document.createElement('canvas');
    rCanvas.width = recWidth;
    rCanvas.height = recHeight;
    const rCtx = rCanvas.getContext('2d', { alpha: false });
    rCtx.imageSmoothingEnabled = true;
    rCtx.imageSmoothingQuality = 'high';
    state.recCanvas = rCanvas;
    recordSourceCanvas = rCanvas;
    used4kMaster = true;

    const pump4k = () => {
      if (!state.isRecording) return;
      if (!state.isPaused) {
        rCtx.drawImage(previewCanvas, 0, 0, recWidth, recHeight);
      }
      state.recLoopId = requestAnimationFrame(pump4k);
    };
    state.recLoopId = requestAnimationFrame(pump4k);
  }

  const canvasStream = recordSourceCanvas.captureStream(targetFps);
  const combined = new MediaStream([...canvasStream.getVideoTracks()]);

  const audioStream = await setupMicAudio();
  if (audioStream) {
    audioStream.getAudioTracks().forEach((t) => combined.addTrack(t));
  }

  const chosen = pickSupportedMime();
  const options = {
    videoBitsPerSecond: state.highBitrate ? preset.bitrate : 5_000_000
  };
  if (chosen.mime) options.mimeType = chosen.mime;

  let recorder;
  try {
    recorder = new MediaRecorder(combined, options);
  } catch {
    if (used4kMaster) {
      if (state.recLoopId) cancelAnimationFrame(state.recLoopId);
      state.recLoopId = null;
      state.recCanvas = null;
      used4kMaster = false;
      recWidth = previewCanvas.width;
      recHeight = previewCanvas.height;
      const fbStream = previewCanvas.captureStream(Math.min(60, Math.max(24, state.activeFps || 30)));
      const fbCombined = new MediaStream([...fbStream.getVideoTracks(), ...combined.getAudioTracks()]);
      recorder = new MediaRecorder(fbCombined);
      showToast('Phone encoder 4K reject kiya — smooth native mode use ho raha hai', 3000);
    } else {
      recorder = new MediaRecorder(combined);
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

  recorder.onstop = () => {
    const type = chosen.mime || recorder.mimeType || 'video/webm';
    const blob = new Blob(state.recChunks, { type });
    const durationSec = Math.max(1, Math.round((Date.now() - state.recStartMs) / 1000));
    const item = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type: 'video',
      blob,
      url: URL.createObjectURL(blob),
      width: recWidth,
      height: recHeight,
      size: blob.size,
      durationSec,
      upscaled: used4kMaster && Math.max(state.activeWidth, state.activeHeight) < 3000,
      style: STYLES[state.styleKey].label,
      mode: state.mode === 'cinematic' ? 'CINEMATIC' : 'VIDEO',
      ext: chosen.ext,
      createdAt: Date.now()
    };
    addCapture(item);
    showToast(`Video saved (${durationSec}s • ${chosen.ext.toUpperCase()}) • ${formatBytes(blob.size)}`);
    stopAudioStream();
  };

  recorder.start(250);
  app.classList.add('is-recording');
  recIndicator.hidden = false;
  btnPauseRec.hidden = false;
  btnSnapWhileRec.hidden = false;
  updateShutterAria();

  state.recTimerId = setInterval(() => {
    if (state.isPaused) return;
    const sec = Math.floor((Date.now() - state.recStartMs) / 1000);
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    recTime.textContent = `${m}:${s}`;
  }, 250);
}

function stopRecording() {
  if (!state.recorder || !state.isRecording) return;
  clearInterval(state.recTimerId);
  if (state.recLoopId) {
    cancelAnimationFrame(state.recLoopId);
    state.recLoopId = null;
  }
  state.recCanvas = null;
  state.isRecording = false;
  state.isPaused = false;
  app.classList.remove('is-recording');
  recIndicator.hidden = true;
  btnPauseRec.hidden = true;
  btnSnapWhileRec.hidden = true;
  recTime.textContent = '00:00';
  updateShutterAria();
  try {
    state.recorder.stop();
  } catch {
    // ignore
  }
}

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

// Gallery Dialog Rendering
function openGallery() {
  renderGalleryDialog();
  galleryDialog.showModal();
}

function renderGalleryDialog() {
  const emptyEl = $('galleryEmptyState');
  const viewerEl = $('galleryViewer');
  const stripEl = $('viewerStrip');
  const metaEl = $('viewerMeta');
  const compareWrap = $('compareWrap');
  const videoEl = $('videoPlayback');
  const imgAfter = $('imgAfter');
  const imgBefore = $('imgBefore');
  const compareSlider = $('compareSlider');
  const compareBefore = $('compareBefore');
  const compareDivider = $('compareDivider');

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
    imgAfter.src = active.url;
    imgBefore.src = active.beforeUrl || active.url;
    compareSlider.value = '0';
    compareBefore.style.clipPath = 'inset(0 100% 0 0)';
    compareDivider.style.left = '0%';
    compareWrap.classList.remove('is-comparing');
  } else {
    compareWrap.hidden = true;
    videoEl.hidden = false;
    videoEl.src = active.url;
  }

  metaEl.innerHTML = '';
  const pills = [
    active.mode,
    active.style,
    `${active.width}×${active.height}`,
    formatBytes(active.size),
    active.type === 'video' ? (active.upscaled ? `4K Master • ${active.durationSec}s` : `Native • ${active.durationSec}s`) : (active.upscaled ? '4K Export' : 'Native')
  ];
  pills.forEach((text) => {
    const span = document.createElement('span');
    span.className = 'meta-pill';
    span.textContent = text;
    metaEl.appendChild(span);
  });

  stripEl.innerHTML = '';
  state.captures.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `strip-thumb${item.id === active.id ? ' active' : ''}`;
    btn.setAttribute('aria-label', `View ${item.type}`);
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
      const tag = document.createElement('span');
      tag.className = 'strip-video-tag';
      tag.textContent = 'VID';
      btn.appendChild(tag);
    }
    btn.addEventListener('click', () => {
      state.activeCaptureId = item.id;
      renderGalleryDialog();
    });
    stripEl.appendChild(btn);
  });
}

// Before / After Slider handler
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
  showToast('Phone Gallery me download ho gaya!');
});

$('btnShareItem').addEventListener('click', async () => {
  const active = state.captures.find((c) => c.id === state.activeCaptureId);
  if (!active) return;
  const file = new File([active.blob], `lumina_${active.type}.${active.ext}`, { type: active.blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Lumina Pro Cam' });
    } catch {
      // cancelled
    }
  } else {
    showToast('Share supported nahi — "Save to Phone" dabayein');
  }
});

$('btnDeleteItem').addEventListener('click', () => {
  const idx = state.captures.findIndex((c) => c.id === state.activeCaptureId);
  if (idx === -1) return;
  const [removed] = state.captures.splice(idx, 1);
  URL.revokeObjectURL(removed.url);
  if (removed.beforeUrl) URL.revokeObjectURL(removed.beforeUrl);
  state.activeCaptureId = state.captures[0]?.id || null;
  renderGalleryDialog();
});

$('btnClearGallery').addEventListener('click', () => {
  state.captures.forEach((c) => {
    URL.revokeObjectURL(c.url);
    if (c.beforeUrl) URL.revokeObjectURL(c.beforeUrl);
  });
  state.captures = [];
  state.activeCaptureId = null;
  renderGalleryDialog();
});

// Mode Switching
function setMode(mode) {
  if (state.isRecording) stopRecording();
  state.mode = mode;
  app.dataset.mode = mode;

  modeTrack.querySelectorAll('.mode-btn').forEach((btn) => {
    const active = btn.dataset.mode === mode;
    btn.classList.toggle('active', active);
    btn.classList.remove('pending');
    if (active) btn.setAttribute('aria-current', 'true');
    else btn.removeAttribute('aria-current');
  });

  apertureChip.hidden = mode !== 'portrait';
  if (mode === 'pro') {
    stylesDrawer.hidden = false;
    btnStylesToggle.setAttribute('aria-expanded', 'true');
  }
  updateShutterAria();
}

function updateShutterAria() {
  if (state.isRecording) {
    btnShutter.setAttribute('aria-label', 'Stop video recording');
  } else if (state.mode === 'video' || state.mode === 'cinematic') {
    btnShutter.setAttribute('aria-label', 'Start video recording');
  } else {
    btnShutter.setAttribute('aria-label', 'Take photo');
  }
}

// Style Selection
function setStyle(key) {
  if (!STYLES[key]) return;
  state.styleKey = key;
  activeStyleName.textContent = STYLES[key].label;
  stylesTrack.querySelectorAll('.style-chip').forEach((chip) => {
    const active = chip.dataset.style === key;
    chip.classList.toggle('active', active);
    chip.setAttribute('aria-pressed', String(active));
  });
  // Sync warmth slider gently to style default
  state.warmth = STYLES[key].warmth;
  warmthSlider.value = String(state.warmth);
  warmthVal.textContent = state.warmth > 0 ? `+${state.warmth}` : String(state.warmth);
  syncRangeSlider(warmthSlider);
}

// Zoom control (hardware when supported, digital otherwise)
async function applyZoom(val) {
  const z = Math.max(state.minZoom, Math.min(state.maxZoom, Number(val)));
  state.zoom = z;

  if (state.videoTrack && state.capabilities?.zoom) {
    try {
      const cap = state.capabilities.zoom;
      const clamped = Math.max(cap.min, Math.min(cap.max, z));
      await state.videoTrack.applyConstraints({ advanced: [{ zoom: clamped }] });
      state.usingHardwareZoom = true;
    } catch {
      state.usingHardwareZoom = false;
    }
  } else {
    state.usingHardwareZoom = false;
  }

  document.querySelectorAll('.zoom-btn').forEach((btn) => {
    const bz = Number(btn.dataset.zoom);
    const active = Math.abs(bz - z) < 0.08;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
    btn.textContent = active ? `${Number.isInteger(bz) ? bz : bz.toFixed(1)}×` : String(bz);
  });
}

// Exposure control
async function applyExposure(val) {
  state.ev = Number(val);
  const label = state.ev > 0 ? `+${state.ev.toFixed(1)}` : state.ev.toFixed(1);
  evVal.textContent = label;
  evSlider.value = String(state.ev);
  quickEvSlider.value = String(state.ev);
  syncRangeSlider(evSlider);
  syncRangeSlider(quickEvSlider);

  if (state.videoTrack && state.capabilities?.exposureCompensation) {
    try {
      const cap = state.capabilities.exposureCompensation;
      const mapped = Math.max(cap.min, Math.min(cap.max, state.ev));
      await state.videoTrack.applyConstraints({ advanced: [{ exposureCompensation: mapped }] });
    } catch {
      // software EV fallback still runs live
    }
  }
}

// Flash / Torch
async function toggleFlash() {
  state.flashOn = !state.flashOn;
  btnFlash.setAttribute('aria-pressed', String(state.flashOn));

  if (state.videoTrack && state.capabilities?.torch && state.facingMode === 'environment') {
    try {
      await state.videoTrack.applyConstraints({ advanced: [{ torch: state.flashOn }] });
      showToast(state.flashOn ? 'Torch ON' : 'Torch OFF');
      return;
    } catch {
      // fall through
    }
  }
  showToast(state.flashOn ? 'Screen Flash ON (Selfie ready)' : 'Flash OFF');
}

// Tap-to-Focus + Pinch-to-Zoom on viewfinder
viewfinderFrame.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, input, .permission-overlay, .floating-chip, .zoom-bar')) return;
  const r = viewfinderFrame.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width;
  const y = (e.clientY - r.top) / r.height;
  state.focusX = Math.max(0.08, Math.min(0.92, x));
  state.focusY = Math.max(0.08, Math.min(0.92, y));

  focusReticle.style.left = `${state.focusX * 100}%`;
  focusReticle.style.top = `${state.focusY * 100}%`;
  focusReticle.hidden = false;

  clearTimeout(state.focusHideTimer);
  state.focusHideTimer = setTimeout(() => {
    focusReticle.hidden = true;
  }, 3000);
});

viewfinderFrame.addEventListener(
  'touchstart',
  (e) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      state.pinchStartDist = Math.hypot(dx, dy);
      state.pinchStartZoom = state.zoom;
    }
  },
  { passive: true }
);

viewfinderFrame.addEventListener(
  'touchmove',
  (e) => {
    if (e.touches.length === 2 && state.pinchStartDist) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const ratio = Math.hypot(dx, dy) / state.pinchStartDist;
      applyZoom(state.pinchStartZoom * ratio);
    }
  },
  { passive: true }
);

viewfinderFrame.addEventListener(
  'touchend',
  () => {
    state.pinchStartDist = null;
  },
  { passive: true }
);

// Modern Web Guidance: scrollsnapchanging with fallback for mode track
const modeBtns = [...modeTrack.querySelectorAll('.mode-btn')];
if ('onscrollsnapchanging' in HTMLElement.prototype) {
  modeTrack.addEventListener('scrollsnapchanging', (e) => {
    const t = e.snapTargetInline;
    if (!t) return;
    modeBtns.forEach((b) => b.classList.remove('pending'));
    t.classList.add('pending');
  });
} else {
  let raf = null;
  modeTrack.addEventListener(
    'scroll',
    () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = null;
        const center = modeTrack.scrollLeft + modeTrack.clientWidth / 2;
        let closest = modeBtns[0];
        let min = Infinity;
        for (const b of modeBtns) {
          const d = Math.abs(center - (b.offsetLeft + b.offsetWidth / 2));
          if (d < min) {
            min = d;
            closest = b;
          }
        }
        modeBtns.forEach((b) => b.classList.remove('pending'));
        closest?.classList.add('pending');
      });
    },
    { passive: true }
  );
}

// Device Orientation Horizon Level
window.addEventListener('deviceorientation', (e) => {
  if (!state.levelOn || typeof e.gamma !== 'number') return;
  horizonLevel.hidden = false;
  const tilt = Math.max(-25, Math.min(25, e.gamma));
  levelBar.style.transform = `rotate(${(-tilt).toFixed(1)}deg)`;
  horizonLevel.classList.toggle('is-level', Math.abs(tilt) <= 1.5);
});

// Wire Event Listeners
$('btnStartCamera').addEventListener('click', () => startCamera(state.qualityKey));

btnFlipCamera.addEventListener('click', async () => {
  viewfinderFrame.classList.add('flipping');
  state.facingMode = state.facingMode === 'environment' ? 'user' : 'environment';
  if (state.sourceMode === 'live') {
    await startCamera(state.qualityKey);
  } else {
    showToast(state.facingMode === 'user' ? 'Front camera selected' : 'Rear camera selected');
  }
  setTimeout(() => viewfinderFrame.classList.remove('flipping'), 220);
});

btnFlash.addEventListener('click', toggleFlash);

btnTimer.addEventListener('click', () => {
  const cycle = [0, 3, 10];
  state.timerSec = cycle[(cycle.indexOf(state.timerSec) + 1) % cycle.length];
  btnTimer.setAttribute('aria-pressed', String(state.timerSec > 0));
  btnTimer.setAttribute('aria-label', `Shutter timer: ${state.timerSec === 0 ? 'Off' : state.timerSec + 's'}`);
  timerBadge.hidden = state.timerSec === 0;
  timerBadge.textContent = `${state.timerSec}s`;
  showToast(state.timerSec === 0 ? 'Timer OFF' : `Timer: ${state.timerSec}s`);
});

btnGrid.addEventListener('click', () => {
  state.gridOn = !state.gridOn;
  btnGrid.setAttribute('aria-pressed', String(state.gridOn));
  gridOverlay.hidden = !state.gridOn;
});

btnAspect.addEventListener('click', () => {
  state.aspectIndex = (state.aspectIndex + 1) % ASPECT_RATIOS.length;
  const r = ASPECT_RATIOS[state.aspectIndex];
  btnAspect.textContent = r;
  btnAspect.setAttribute('aria-label', `Aspect ratio: ${r}`);
  app.dataset.aspect = r;
  showToast(`Aspect ratio: ${r}`);
});

btnStylesToggle.addEventListener('click', () => {
  const open = stylesDrawer.hidden;
  stylesDrawer.hidden = !open;
  btnStylesToggle.setAttribute('aria-expanded', String(open));
});

btnUpscale4k.addEventListener('click', () => {
  state.upscale4k = !state.upscale4k;
  chkUpscale4k.checked = state.upscale4k;
  btnUpscale4k.setAttribute('aria-pressed', String(state.upscale4k));
  updateLiveIndicators(QUALITY_PRESETS[state.qualityKey]);
  showToast(state.upscale4k ? '4K Photo Export ON (3840px crisp JPEG)' : '4K Photo Export OFF (Native size)');
});

stylesTrack.addEventListener('click', (e) => {
  const chip = e.target.closest('.style-chip');
  if (!chip) return;
  setStyle(chip.dataset.style);
});

modeTrack.addEventListener('click', (e) => {
  const btn = e.target.closest('.mode-btn');
  if (!btn) return;
  setMode(btn.dataset.mode);
});

document.querySelectorAll('.zoom-btn').forEach((btn) => {
  btn.addEventListener('click', () => applyZoom(btn.dataset.zoom));
});

btnShutter.addEventListener('click', () => {
  if (state.mode === 'video' || state.mode === 'cinematic') {
    toggleVideoRecording();
  } else {
    capturePhoto();
  }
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

btnOpenGallery.addEventListener('click', openGallery);
btnQuality.addEventListener('click', () => qualityDialog.showModal());
btnInfo.addEventListener('click', () => {
  updateHardwareReport();
  infoDialog.showModal();
});

// Close buttons inside dialogs
document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const dlg = $(btn.dataset.closeDialog);
    if (dlg && dlg.open) dlg.close();
  });
});

// Quality dialog options
document.querySelectorAll('.quality-option').forEach((opt) => {
  opt.addEventListener('click', async () => {
    const key = opt.dataset.quality;
    state.qualityKey = key;
    document.querySelectorAll('.quality-option').forEach((o) =>
      o.classList.toggle('active', o.dataset.quality === key)
    );
    const preset = QUALITY_PRESETS[key];
    qualityLabel.textContent = preset.label;
    fpsLabel.textContent = preset.fpsLabel;
    if (state.sourceMode === 'live') {
      await startCamera(key);
    } else {
      updateLiveIndicators(preset);
      showToast(`Selected ${preset.label} • ${preset.fpsLabel}fps`);
    }
  });
});

if (chkVideo4kMaster) {
  chkVideo4kMaster.addEventListener('change', (e) => {
    state.video4kMaster = e.target.checked;
    showToast(state.video4kMaster ? '4K 60fps Video Master ON' : 'Native Video Resolution ON');
  });
}

chkUpscale4k.addEventListener('change', (e) => {
  state.upscale4k = e.target.checked;
  btnUpscale4k.setAttribute('aria-pressed', String(state.upscale4k));
  updateLiveIndicators(QUALITY_PRESETS[state.qualityKey]);
});

chkSmartHdr.addEventListener('change', (e) => {
  state.smartHdr = e.target.checked;
  showToast(state.smartHdr ? 'Smart HDR Clarity ON' : 'Smart HDR Clarity OFF');
});

chkHighBitrate.addEventListener('change', (e) => {
  state.highBitrate = e.target.checked;
});

chkLevel.addEventListener('change', (e) => {
  state.levelOn = e.target.checked;
  if (!state.levelOn) horizonLevel.hidden = true;
});

$('btnRetryCamera').addEventListener('click', async () => {
  qualityDialog.close();
  await startCamera(state.qualityKey);
});

// Sliders sync
claritySlider.addEventListener('input', (e) => {
  state.clarity = Number(e.target.value);
  clarityVal.textContent = String(state.clarity);
  syncRangeSlider(claritySlider);
});

evSlider.addEventListener('input', (e) => applyExposure(e.target.value));
quickEvSlider.addEventListener('input', (e) => applyExposure(e.target.value));

warmthSlider.addEventListener('input', (e) => {
  state.warmth = Number(e.target.value);
  warmthVal.textContent = state.warmth > 0 ? `+${state.warmth}` : String(state.warmth);
  syncRangeSlider(warmthSlider);
});

apertureSlider.addEventListener('input', (e) => {
  state.aperture = Number(e.target.value);
  apertureVal.textContent = state.aperture.toFixed(1);
  syncRangeSlider(apertureSlider);
});

// Keyboard shortcuts for desktop testing
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || qualityDialog.open || galleryDialog.open || infoDialog.open) return;
  if (e.code === 'Space') {
    e.preventDefault();
    btnShutter.click();
  }
});

// Initialize all sliders & start render loop
[claritySlider, evSlider, warmthSlider, apertureSlider, quickEvSlider].forEach(syncRangeSlider);
updateLiveIndicators(QUALITY_PRESETS[state.qualityKey]);
renderFrame();

// Auto-connect real phone camera when page opens (falls back to button if permission prompt needs tap)
if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
  startCamera(state.qualityKey).catch(() => {});
}

// Register lightweight service worker for PWA install
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
