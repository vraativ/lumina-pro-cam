# Lumina Pro Cam

Lightweight, zero-storage online Pro camera web app (PWA) inspired by the iPhone 16 Pro Camera interface.

## Features
- **Real Live Camera & Smooth Video Recording**: Direct access to rear/front camera and microphone with `MP4`/`WebM` recording, Pause/Resume, live audio level meter, and snap-photo-while-recording.
- **4K 60fps Master Export Mode**: Requests native 4K 60fps when supported by the device, with a lightweight low-load live preview and optional **4K Video Master (`3840×2160` / `2160×3840` @ up to 60fps, high bitrate)** and **4K Photo Upscale Export (3840px JPEG)**.
- **iPhone-Style Photographic Styles**: Natural, iPhone Vivid, Warm Gold, Rich HDR, DSLR Crisp, Cool Cine, and Noir B&W with live Clarity, Exposure (`EV`), and Warmth sliders.
- **Computational Smart HDR & DSLR Clarity**: Shadow lift, highlight protection, and edge-sharpening unsharp mask applied on photo capture, plus an interactive **Before / After** comparison slider in the gallery.
- **Portrait Bokeh (`f/1.4`–`f/8.0`)**: Tap-to-focus subject area with adjustable feathered depth blur.
- **Installable PWA**: Works over HTTPS in Chrome with **Add to Home screen** support and no heavy APK storage.

## Hardware Note
Web apps capture from the device's physical camera sensor. On phones whose chipset encoder caps native video at `2K@30fps` or `1080p@60fps` (such as the Infinix Hot 50 5G), the 4K 60fps mode clearly indicates when output is **4K Upscaled** vs **Native 4K**.

## Run Locally
```bash
npm start
```
Open `http://localhost:8080`.
