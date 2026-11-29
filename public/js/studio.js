// WealthMind HQ - TikTok 9:16 Carousel & Kinetic Video Motion Studio (1080x1920)

window.TikTokStudio = {
  _previewRaf: null,
  _previewPlaying: false,
  _recording: false,

  renderSlideToCanvas(canvas, post, slideIndex, accountHandle, animProgress = 1, globalTime = 0) {
    const ctx = canvas.getContext("2d");
    const W = canvas.width;   // 1080
    const H = canvas.height;  // 1920
    const theme = window.WEALTH_DATA.themes[post.theme] || window.WEALTH_DATA.themes["midnight-gold"];
    const slides = post.slides || [];
    const slide = slides[slideIndex] || slides[0] || { tag: "WEALTH", headline: post.title, body: post.hook };

    // Smooth easing helper
    const easeOut = (t) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
    const pTag = easeOut(animProgress * 2.6);
    const pHead = easeOut((animProgress - 0.12) * 2.4);
    const pLine = easeOut((animProgress - 0.24) * 2.4);
    const pBody = easeOut((animProgress - 0.30) * 2.2);

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, theme.bgStart);
    grad.addColorStop(1, theme.bgEnd);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Animated luxury radial glow
    const glowX = W * (0.78 + Math.sin(globalTime * 0.7) * 0.12);
    const glowY = H * (0.20 + Math.cos(globalTime * 0.5) * 0.06);
    const glow = ctx.createRadialGradient(glowX, glowY, 30, glowX, glowY, 720);
    glow.addColorStop(0, theme.accent + "30");
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Subtle floating wealth particles (visible during video playback)
    if (globalTime > 0) {
      ctx.save();
      for (let i = 0; i < 14; i++) {
        const px = ((i * 197 + globalTime * (18 + (i % 4) * 7)) % (W + 80)) - 40;
        const py = ((i * 313 - globalTime * (22 + (i % 3) * 9)) % (H + 80) + H + 80) % (H + 80) - 40;
        const r = 3 + (i % 4) * 2;
        ctx.fillStyle = i % 2 === 0 ? theme.accent + "38" : theme.secondary + "2e";
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Editorial frame
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 3;
    ctx.strokeRect(64, 140, W - 128, H - 300);

    // Top video/story segmented progress bars
    const barGap = 14;
    const totalBarW = W - 220;
    const segW = (totalBarW - barGap * (slides.length - 1)) / Math.max(1, slides.length);
    for (let i = 0; i < slides.length; i++) {
      const bx = 110 + i * (segW + barGap);
      ctx.fillStyle = theme.muted + "35";
      this._roundRect(ctx, bx, 174, segW, 8, 4);
      ctx.fill();
      let fillRatio = i < slideIndex ? 1 : i === slideIndex ? Math.min(1, animProgress) : 0;
      if (fillRatio > 0) {
        ctx.fillStyle = theme.accent;
        this._roundRect(ctx, bx, 174, segW * fillRatio, 8, 4);
        ctx.fill();
      }
    }

    // Top header: account & slide indicator
    ctx.fillStyle = theme.muted;
    ctx.font = "600 32px Inter, system-ui, sans-serif";
    ctx.fillText(accountHandle || "@bangunfinansial.id", 110, 244);

    ctx.textAlign = "right";
    ctx.fillStyle = theme.accent;
    ctx.font = "700 32px Inter, system-ui, sans-serif";
    ctx.fillText(`0${slideIndex + 1} / 0${slides.length}`, W - 110, 244);
    ctx.textAlign = "left";

    // Tag pill (kinetic entrance)
    ctx.save();
    ctx.globalAlpha = pTag;
    const tagY = 515 + (1 - pTag) * 42;
    const tagText = (slide.tag || post.pillar || "WEALTH").toUpperCase();
    ctx.font = "800 28px Inter, system-ui, sans-serif";
    const tagW = ctx.measureText(tagText).width + 56;
    ctx.fillStyle = theme.accent + "22";
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    this._roundRect(ctx, 110, tagY, tagW, 64, 32);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = theme.accent;
    ctx.fillText(tagText, 138, tagY + 42);
    ctx.restore();

    // Main Headline (kinetic slide-up)
    ctx.save();
    ctx.globalAlpha = pHead;
    ctx.fillStyle = theme.text;
    ctx.font = "800 78px Inter, system-ui, sans-serif";
    const headStartY = 690 + (1 - pHead) * 58;
    const headlineEndY = this._drawWrappedText(ctx, slide.headline, 110, headStartY, W - 220, 96);
    ctx.restore();

    // Animated accent divider line
    ctx.save();
    ctx.fillStyle = theme.accent;
    ctx.fillRect(110, headlineEndY + 34, 160 * pLine, 8);
    ctx.restore();

    // Body text (kinetic fade-in)
    ctx.save();
    ctx.globalAlpha = pBody;
    ctx.fillStyle = theme.muted;
    ctx.font = "500 44px Inter, system-ui, sans-serif";
    this._drawWrappedText(ctx, slide.body, 110, headlineEndY + 125 + (1 - pBody) * 34, W - 220, 66);
    ctx.restore();

    // Bottom CTA bar
    ctx.fillStyle = theme.muted;
    ctx.font = "600 30px Inter, system-ui, sans-serif";
    const isVideo = (post.format || "").toLowerCase().includes("video");
    const footerText = slideIndex < slides.length - 1
      ? (isVideo ? "Tonton sampai habis  •  @bangunfinansial.id" : "Geser untuk lanjut  →")
      : "Simpan & Follow untuk tips wealth harian";
    ctx.fillText(footerText, 110, H - 230);

    // Progress dots
    for (let i = 0; i < slides.length; i++) {
      ctx.fillStyle = i === slideIndex ? theme.accent : theme.muted + "44";
      ctx.fillRect(110 + i * 54, H - 190, i === slideIndex ? 42 : 20, 10);
    }
  },

  exportSlidePNG(post, slideIndex, accountHandle) {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    this.renderSlideToCanvas(canvas, post, slideIndex, accountHandle, 1, 0);

    const safeTitle = (post.title || "tiktok-post").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const link = document.createElement("a");
    link.download = `${safeTitle}-slide-${slideIndex + 1}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  },

  exportAllSlidesPNG(post, accountHandle) {
    (post.slides || []).forEach((_, idx) => {
      setTimeout(() => this.exportSlidePNG(post, idx, accountHandle), idx * 320);
    });
  },

  renderAllSlidesBase64(post, accountHandle) {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    return (post.slides || []).map((slide, idx) => {
      this.renderSlideToCanvas(canvas, post, idx, accountHandle, 1, 0);
      return {
        index: idx + 1,
        tag: slide.tag || "",
        headline: slide.headline || "",
        body: slide.body || "",
        mimeType: "image/jpeg",
        dataUrl: canvas.toDataURL("image/jpeg", 0.92)
      };
    });
  },

  stopVideoPreview() {
    this._previewPlaying = false;
    if (this._previewRaf) {
      cancelAnimationFrame(this._previewRaf);
      this._previewRaf = null;
    }
  },

  playVideoPreview(canvas, post, accountHandle, secPerSlide = 3.2, onSlideChange, onEnd) {
    this.stopVideoPreview();
    const slides = post.slides || [];
    if (!slides.length) return;
    this._previewPlaying = true;
    const totalMs = slides.length * secPerSlide * 1000;
    const startTs = performance.now();
    let lastIdx = -1;

    const tick = (now) => {
      if (!this._previewPlaying) return;
      const elapsed = now - startTs;
      if (elapsed >= totalMs) {
        this._previewPlaying = false;
        this.renderSlideToCanvas(canvas, post, slides.length - 1, accountHandle, 1, totalMs / 1000);
        if (onEnd) onEnd();
        return;
      }
      const idx = Math.min(slides.length - 1, Math.floor(elapsed / (secPerSlide * 1000)));
      const localProgress = (elapsed % (secPerSlide * 1000)) / (secPerSlide * 1000);
      if (idx !== lastIdx) {
        lastIdx = idx;
        if (onSlideChange) onSlideChange(idx);
      }
      this.renderSlideToCanvas(canvas, post, idx, accountHandle, localProgress, elapsed / 1000);
      this._previewRaf = requestAnimationFrame(tick);
    };
    this._previewRaf = requestAnimationFrame(tick);
  },

  _createAmbientAudioTrack(durationSec) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioCtx();
      const dest = audioCtx.createMediaStreamDestination();
      const master = audioCtx.createGain();
      master.gain.setValueAtTime(0.001, audioCtx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.14, audioCtx.currentTime + 1.0);
      master.gain.setValueAtTime(0.14, audioCtx.currentTime + Math.max(1.2, durationSec - 1.2));
      master.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + durationSec);
      master.connect(dest);

      // Warm minimalist wealth lo-fi chord progression (Cmaj9 -> Am9 -> Fmaj7 -> G6)
      const chords = [
        [261.63, 329.63, 392.0, 493.88],
        [220.0, 261.63, 329.63, 392.0],
        [174.61, 220.0, 261.63, 329.63],
        [196.0, 246.94, 329.63, 392.0]
      ];
      const stepDur = durationSec / chords.length;
      chords.forEach((notes, ci) => {
        const start = audioCtx.currentTime + ci * stepDur;
        notes.forEach((freq) => {
          const osc = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, start);
          g.gain.setValueAtTime(0.001, start);
          g.gain.linearRampToValueAtTime(0.22 / notes.length, start + 0.35);
          g.gain.linearRampToValueAtTime(0.001, start + stepDur);
          osc.connect(g);
          g.connect(master);
          osc.start(start);
          osc.stop(start + stepDur + 0.05);
        });
      });

      return { audioCtx, track: dest.stream.getAudioTracks()[0] };
    } catch {
      return null;
    }
  },

  async exportVideoFile(post, accountHandle, options = {}) {
    if (this._recording) return { ok: false, error: "Sedang merender video..." };
    this._recording = true;

    const secPerSlide = options.secPerSlide || 3.2;
    const includeAudio = !!options.includeAudio;
    const onProgress = options.onProgress || (() => {});
    const slides = post.slides || [];
    const totalSec = slides.length * secPerSlide;

    // 720x1280 (HD 9:16) keeps browser recording butter-smooth at 30fps and crisp on TikTok
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 1280;

    // Scale drawing context for 1080x1920 logical layout onto 720x1280 canvas
    const renderScaled = (idx, localP, gTime) => {
      const ctx = canvas.getContext("2d");
      ctx.save();
      ctx.setTransform(720 / 1080, 0, 0, 1280 / 1920, 0, 0);
      const proxyCanvas = { width: 1080, height: 1920, getContext: () => ctx };
      this.renderSlideToCanvas(proxyCanvas, post, idx, accountHandle, localP, gTime);
      ctx.restore();
    };

    const videoStream = canvas.captureStream(30);
    let audioBundle = null;
    if (includeAudio) {
      audioBundle = this._createAmbientAudioTrack(totalSec);
      if (audioBundle && audioBundle.track) {
        videoStream.addTrack(audioBundle.track);
      }
    }

    const candidates = [
      { mime: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
      { mime: "video/mp4", ext: "mp4" },
      { mime: "video/webm;codecs=vp9,opus", ext: "webm" },
      { mime: "video/webm;codecs=vp8,opus", ext: "webm" },
      { mime: "video/webm", ext: "webm" }
    ];
    const picked = candidates.find((c) => window.MediaRecorder && MediaRecorder.isTypeSupported(c.mime))
      || { mime: "video/webm", ext: "webm" };

    const chunks = [];
    const recorder = new MediaRecorder(videoStream, {
      mimeType: picked.mime,
      videoBitsPerSecond: 4500000
    });

    return new Promise((resolve) => {
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        this._recording = false;
        if (audioBundle && audioBundle.audioCtx) {
          try { audioBundle.audioCtx.close(); } catch {}
        }
        const blob = new Blob(chunks, { type: picked.mime });
        const url = URL.createObjectURL(blob);
        const safeTitle = (post.title || "tiktok-video").toLowerCase().replace(/[^a-z0-9]+/g, "-");
        const a = document.createElement("a");
        a.href = url;
        a.download = `${safeTitle}-tiktok-9x16.${picked.ext}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        onProgress(100);
        resolve({ ok: true, ext: picked.ext, sizeKB: Math.round(blob.size / 1024) });
      };

      recorder.start(200);
      const startTs = performance.now();
      const totalMs = totalSec * 1000;

      const step = (now) => {
        const elapsed = now - startTs;
        if (elapsed >= totalMs) {
          renderScaled(slides.length - 1, 1, totalSec);
          setTimeout(() => recorder.stop(), 120);
          return;
        }
        const idx = Math.min(slides.length - 1, Math.floor(elapsed / (secPerSlide * 1000)));
        const localP = (elapsed % (secPerSlide * 1000)) / (secPerSlide * 1000);
        renderScaled(idx, localP, elapsed / 1000);
        onProgress(Math.min(99, Math.round((elapsed / totalMs) * 100)));
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  },

  _drawWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = (text || "").split(" ");
    let line = "";
    let curY = y;
    for (let n = 0; n < words.length; n++) {
      const testLine = line ? `${line} ${words[n]}` : words[n];
      if (ctx.measureText(testLine).width > maxWidth && line) {
        ctx.fillText(line, x, curY);
        line = words[n];
        curY += lineHeight;
      } else {
        line = testLine;
      }
    }
    if (line) ctx.fillText(line, x, curY);
    return curY;
  },

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
};
