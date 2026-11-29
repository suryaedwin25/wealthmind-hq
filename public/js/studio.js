// WealthMind HQ - TikTok 9:16 Carousel Renderer & PNG Exporter

window.TikTokStudio = {
  renderSlideToCanvas(canvas, post, slideIndex, accountHandle) {
    const ctx = canvas.getContext("2d");
    const W = canvas.width;   // 1080
    const H = canvas.height;  // 1920
    const theme = window.WEALTH_DATA.themes[post.theme] || window.WEALTH_DATA.themes["midnight-gold"];
    const slide = post.slides[slideIndex] || post.slides[0];

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, theme.bgStart);
    grad.addColorStop(1, theme.bgEnd);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle luxury radial glow
    const glow = ctx.createRadialGradient(W * 0.82, H * 0.18, 30, W * 0.82, H * 0.18, 650);
    glow.addColorStop(0, theme.accent + "2a");
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Subtle editorial frame
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 3;
    ctx.strokeRect(64, 140, W - 128, H - 300);

    // Top header: account & slide indicator
    ctx.fillStyle = theme.muted;
    ctx.font = "600 32px Inter, system-ui, sans-serif";
    ctx.fillText(accountHandle || "@bangunfinansial.id", 110, 230);

    ctx.textAlign = "right";
    ctx.fillStyle = theme.accent;
    ctx.font = "700 32px Inter, system-ui, sans-serif";
    ctx.fillText(`0${slideIndex + 1} / 0${post.slides.length}`, W - 110, 230);
    ctx.textAlign = "left";

    // Tag pill
    const tagText = (slide.tag || post.pillar || "WEALTH").toUpperCase();
    ctx.font = "800 28px Inter, system-ui, sans-serif";
    const tagW = ctx.measureText(tagText).width + 56;
    ctx.fillStyle = theme.accent + "22";
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    this._roundRect(ctx, 110, 520, tagW, 64, 32);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = theme.accent;
    ctx.fillText(tagText, 138, 562);

    // Main Headline (wrapped)
    ctx.fillStyle = theme.text;
    ctx.font = "800 78px Inter, system-ui, sans-serif";
    const headlineEndY = this._drawWrappedText(ctx, slide.headline, 110, 690, W - 220, 96);

    // Accent divider line
    ctx.fillStyle = theme.accent;
    ctx.fillRect(110, headlineEndY + 34, 140, 8);

    // Body text
    ctx.fillStyle = theme.muted;
    ctx.font = "500 44px Inter, system-ui, sans-serif";
    this._drawWrappedText(ctx, slide.body, 110, headlineEndY + 125, W - 220, 66);

    // Bottom swipe CTA bar
    ctx.fillStyle = theme.muted;
    ctx.font = "600 30px Inter, system-ui, sans-serif";
    const footerText = slideIndex < post.slides.length - 1 ? "Geser untuk lanjut  →" : "Simpan & Follow untuk tips wealth harian";
    ctx.fillText(footerText, 110, H - 230);

    // Progress dots
    for (let i = 0; i < post.slides.length; i++) {
      ctx.fillStyle = i === slideIndex ? theme.accent : theme.muted + "44";
      ctx.fillRect(110 + i * 54, H - 190, i === slideIndex ? 42 : 20, 10);
    }
  },

  exportSlidePNG(post, slideIndex, accountHandle) {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    this.renderSlideToCanvas(canvas, post, slideIndex, accountHandle);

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
      this.renderSlideToCanvas(canvas, post, idx, accountHandle);
      return {
        index: idx + 1,
        tag: slide.tag || "",
        headline: slide.headline || "",
        body: slide.body || "",
        mimeType: "image/png",
        dataUrl: canvas.toDataURL("image/png")
      };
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
