// WealthMind HQ - Main Controller & Multi-Agent Autonomous Orchestrator

(function () {
  let state = window.WEALTH_DATA.initialState();
  let office = null;
  let selectedAgentId = "raka";
  let selectedPostId = null;
  let currentSlideIdx = 0;
  let cycleRunning = false;
  let autoPilotInterval = null;
  let bankCursor = 0;

  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    $("toast-container").appendChild(el);
    setTimeout(() => el.remove(), 3800);
  }

  function nowWIB() {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm} WIB`;
  }

  async function loadPersistedState() {
    try {
      const res = await fetch("/api/state");
      if (res.ok) {
        const data = await res.json();
        if (data.exists && data.state && data.state.posts) {
          state = data.state;
        }
      }
    } catch {
      const local = localStorage.getItem("wealthmind_state");
      if (local) {
        try { state = JSON.parse(local); } catch {}
      }
    }
    if (!selectedPostId && state.posts.length) {
      selectedPostId = state.posts[0].id;
    }
  }

  async function persistState() {
    try {
      localStorage.setItem("wealthmind_state", JSON.stringify(state));
      await fetch("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state)
      });
    } catch {}
  }

  function addComm(agentId, tag, text) {
    state.commsLog.unshift({
      id: "msg-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      agent: agentId,
      time: nowWIB(),
      tag,
      text
    });
    if (state.commsLog.length > 40) state.commsLog.pop();
    renderComms();
    persistState();
  }

  // Navigation
  function setupNavigation() {
    const titles = {
      office: ["AI Agent Office & Command Center", "4 AI Agent bekerja kolaboratif meriset, mendesain, & menjadwalkan konten finansial TikTok Anda."],
      research: ["Research & Viral Growth Lab", "Analisa tren finansial TikTok oleh Nadia & proyeksi lonjakan views organik."],
      studio: ["TikTok 9:16 Content Studio", "Preview slide carousel desain Bima, edit copy, dan export PNG 1080×1920 siap upload."],
      scheduler: ["Content Pipeline & Auto-Scheduler", "Pengaturan jadwal prime-time WIB & kontrol kualitas oleh Sinta (Project Manager)."],
      settings: ["TikTok & AI Integration Setup", "Hubungkan akun TikTok & Gemini API atau jalankan penuh dalam mode lokal."]
    };

    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const view = btn.dataset.view;
        document.querySelectorAll(".nav-item").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        document.querySelectorAll(".view-section").forEach((v) => v.classList.remove("active"));
        $("view-" + view).classList.add("active");
        $("page-title").textContent = titles[view][0];
        $("page-subtitle").textContent = titles[view][1];

        if (view === "office" && office) office.resize();
        if (view === "studio") renderStudio();
        if (view === "scheduler") renderPipeline();
        if (view === "research") renderResearch();
      });
    });
  }

  // Renderers
  function renderSidebarAgents() {
    const container = $("sidebar-agent-list");
    container.innerHTML = "";
    Object.values(window.WEALTH_DATA.agents).forEach((ag) => {
      const div = document.createElement("div");
      div.className = "mini-agent-card" + (ag.id === selectedAgentId ? " selected" : "");
      div.innerHTML = `
        <div class="mini-avatar" style="background:${ag.bgSoft};color:${ag.color};border:1.5px solid ${ag.color}">
          ${ag.avatar}
        </div>
        <div class="mini-agent-info">
          <div class="mini-agent-name">${ag.name}</div>
          <div class="mini-agent-role">${ag.role}</div>
        </div>
      `;
      div.addEventListener("click", () => {
        selectedAgentId = ag.id;
        if (office) office.selectedAgentId = ag.id;
        renderSidebarAgents();
        renderInspector();
      });
      container.appendChild(div);
    });
  }

  function renderInspector() {
    const ag = window.WEALTH_DATA.agents[selectedAgentId];
    const entity = office ? office.entities[selectedAgentId] : null;
    const liveActivity = entity ? entity.activity : ag.status;

    $("agent-inspector").innerHTML = `
      <div class="inspector-header">
        <div class="inspector-avatar" style="background:${ag.bgSoft};color:${ag.color};border:2px solid ${ag.color}">
          ${ag.avatar}
        </div>
        <div>
          <span class="inspector-badge" style="background:${ag.bgSoft};color:${ag.color}">${ag.badge}</span>
          <h3 style="font-size:15px;">${ag.name} — ${ag.role}</h3>
        </div>
      </div>
      <p style="font-size:12.5px;color:#cbd5e1;line-height:1.45;">
        <strong>Fokus:</strong> ${ag.specialty}
      </p>
      <div class="inspector-meta">
        <div class="inspector-stat">
          <small>Aktivitas Saat Ini</small>
          <strong style="color:${ag.color};font-size:12px;">${liveActivity}</strong>
        </div>
        <div class="inspector-stat">
          <small>${ag.kpiLabel}</small>
          <strong>${ag.kpiValue}</strong>
        </div>
      </div>
    `;
  }

  function renderComms() {
    const feed = $("comms-feed");
    feed.innerHTML = "";
    state.commsLog.forEach((item) => {
      const ag = window.WEALTH_DATA.agents[item.agent] || window.WEALTH_DATA.agents.sinta;
      const el = document.createElement("div");
      el.className = "comm-item";
      el.style.borderLeftColor = ag.color;
      el.innerHTML = `
        <div class="comm-top">
          <span class="comm-author" style="color:${ag.color}">${ag.name}</span>
          <span class="comm-tag">${item.tag}</span>
          <span class="comm-time">${item.time}</span>
        </div>
        <div class="comm-text">${item.text}</div>
      `;
      feed.appendChild(el);
    });
  }

  function renderKPIs() {
    const m = state.metrics;
    $("kpi-views").textContent = (m.monthlyViews / 1000000).toFixed(2) + "M";
    $("kpi-views-growth").textContent = m.viewsGrowth;
    $("kpi-followers").textContent = (m.followers / 1000).toFixed(1) + "K";
    $("kpi-followers-growth").textContent = m.followersGrowth;
    $("kpi-saverate").textContent = m.avgSaveRate;
    const queued = state.posts.filter((p) => p.status !== "published").length;
    $("kpi-queue").textContent = `${queued} Posts`;
    $("nav-queue-count").textContent = state.posts.length;
    $("sidebar-handle").textContent = state.settings.accountHandle || "@bangunfinansial.id";
  }

  function renderResearch() {
    const list = $("trend-list");
    list.innerHTML = "";
    window.WEALTH_DATA.trendRadar.forEach((tr) => {
      const card = document.createElement("div");
      card.className = "trend-card";
      card.innerHTML = `
        <div>
          <div class="trend-title">${tr.topic}</div>
          <div class="trend-hook">"${tr.hookIdea}"</div>
          <div class="trend-pills">
            <span class="pill green">Growth ${tr.growth}</span>
            <span class="pill gold">Viral Score ${tr.viralScore}/100</span>
            <span class="pill">${tr.pillar}</span>
            <span class="pill">Est. ${tr.estViews}</span>
          </div>
        </div>
        <button class="btn btn-primary btn-sm">⚡ Jadikan Post</button>
      `;
      card.querySelector("button").addEventListener("click", () => {
        document.querySelector('.nav-item[data-view="office"]').click();
        runAgentBrainstormCycle(tr.topic, tr.pillar);
      });
      list.appendChild(card);
    });

    // Growth SVG Chart
    const series = state.metrics.weeklyViewsSeries || [95, 140, 188, 245, 310, 420, 540];
    const maxVal = Math.max(...series) * 1.15;
    const w = 460;
    const h = 180;
    const pts = series.map((v, i) => {
      const x = 34 + (i * (w - 56)) / (series.length - 1);
      const y = h - 28 - (v / maxVal) * (h - 50);
      return { x, y, v, label: `W${i + 1}` };
    });
    const polyline = pts.map((p) => `${p.x},${p.y}`).join(" ");
    const area = `34,${h - 28} ${polyline} ${pts[pts.length - 1].x},${h - 28}`;

    $("growth-chart-box").innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;">
        <defs>
          <linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#10b981" stop-opacity="0.45"/>
            <stop offset="100%" stop-color="#10b981" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <polygon points="${area}" fill="url(#gArea)" />
        <polyline points="${polyline}" fill="none" stroke="#10b981" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
        ${pts.map((p) => `
          <circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#f5c451" stroke="#0b1120" stroke-width="2" />
          <text x="${p.x}" y="${p.y - 10}" fill="#e2e8f0" font-size="10" font-weight="700" text-anchor="middle">${p.v}K</text>
          <text x="${p.x}" y="${h - 8}" fill="#94a3b8" font-size="10" text-anchor="middle">${p.label}</text>
        `).join("")}
      </svg>
    `;
  }

  // TikTok Studio
  function getSelectedPost() {
    return state.posts.find((p) => p.id === selectedPostId) || state.posts[0];
  }

  function renderStudio() {
    const list = $("studio-post-list");
    list.innerHTML = "";
    state.posts.forEach((p) => {
      const item = document.createElement("div");
      item.className = "studio-post-item" + (p.id === selectedPostId ? " active" : "");
      item.innerHTML = `
        <h4>${p.title}</h4>
        <div class="studio-post-meta">
          <span>${p.pillar}</span>
          <span style="color:#34d399;font-weight:700;">Score ${p.viralScore}</span>
        </div>
      `;
      item.addEventListener("click", () => {
        selectedPostId = p.id;
        currentSlideIdx = 0;
        renderStudio();
      });
      list.appendChild(item);
    });

    const post = getSelectedPost();
    if (!post) return;
    if (currentSlideIdx >= post.slides.length) currentSlideIdx = 0;

    // Render 9:16 canvas
    window.TikTokStudio.renderSlideToCanvas(
      $("studio-preview-canvas"),
      post,
      currentSlideIdx,
      state.settings.accountHandle
    );

    $("preview-tt-handle").textContent = state.settings.accountHandle || "@bangunfinansial.id";
    $("preview-tt-caption").textContent = `${post.caption} ${(post.hashtags || []).join(" ")}`;
    $("slide-counter").textContent = `Slide ${currentSlideIdx + 1} / ${post.slides.length}`;

    // Theme picker
    const picker = $("theme-picker");
    picker.innerHTML = "";
    Object.entries(window.WEALTH_DATA.themes).forEach(([key, th]) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "theme-chip" + (post.theme === key ? " active" : "");
      btn.innerHTML = `<span class="theme-swatch" style="background:${th.accent};border:1px solid ${th.text}"></span>${th.name}`;
      btn.addEventListener("click", () => {
        post.theme = key;
        persistState();
        renderStudio();
      });
      picker.appendChild(btn);
    });

    // Populate editor fields
    const slide = post.slides[currentSlideIdx];
    $("edit-slide-tag").value = slide.tag || "";
    $("edit-slide-headline").value = slide.headline || "";
    $("edit-slide-body").value = slide.body || "";
    $("edit-post-caption").value = post.caption || "";
    $("edit-post-hashtags").value = (post.hashtags || []).join(" ");
  }

  // Pipeline & Scheduler
  function renderPipeline() {
    const cols = [
      { key: "in_review", label: "📝 In Review (QA Sinta)", color: "#f5c451" },
      { key: "scheduled", label: "⏰ Scheduled (Prime Time)", color: "#38bdf8" },
      { key: "published", label: "✅ Published to TikTok", color: "#10b981" }
    ];

    const container = $("pipeline-columns");
    container.innerHTML = "";

    cols.forEach((col) => {
      const posts = state.posts.filter((p) => p.status === col.key);
      const colEl = document.createElement("div");
      colEl.className = "pipeline-col";
      colEl.innerHTML = `
        <div class="pipeline-col-title">
          <span style="color:${col.color}">${col.label}</span>
          <span class="pill">${posts.length}</span>
        </div>
      `;

      posts.forEach((p) => {
        const card = document.createElement("div");
        card.className = "pipeline-card";
        card.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="pill gold">${p.pillar}</span>
            <span class="pill green">FYP ${p.viralScore}/100</span>
          </div>
          <h4>${p.title}</h4>
          <p>${p.hook}</p>
          <div style="font-size:11.5px;color:#94a3b8;">
            📅 ${p.scheduledDate || "Hari ini"} • 🕒 ${p.bestTime} • 👁️ ${p.estViews}
          </div>
          <div class="pipeline-card-actions">
            <button class="btn btn-ghost btn-sm btn-open-studio">🎨 Edit Studio</button>
            ${col.key === "in_review" ? `<button class="btn btn-accent btn-sm btn-approve">✓ Approve & Schedule</button>` : ""}
            ${col.key !== "published" ? `<button class="btn btn-primary btn-sm btn-pub">🚀 Publish Now</button>` : ""}
          </div>
        `;

        card.querySelector(".btn-open-studio").addEventListener("click", () => {
          selectedPostId = p.id;
          currentSlideIdx = 0;
          document.querySelector('.nav-item[data-view="studio"]').click();
        });

        const approveBtn = card.querySelector(".btn-approve");
        if (approveBtn) {
          approveBtn.addEventListener("click", () => {
            p.status = "scheduled";
            addComm("sinta", "APPROVED", `Post "${p.title}" disetujui & masuk antrean auto-publish pukul ${p.bestTime}.`);
            persistState();
            renderKPIs();
            renderPipeline();
            showToast(`"${p.title}" dijadwalkan untuk ${p.bestTime}`);
          });
        }

        const pubBtn = card.querySelector(".btn-pub");
        if (pubBtn) {
          pubBtn.addEventListener("click", () => publishPostToTikTok(p));
        }

        colEl.appendChild(card);
      });

      container.appendChild(colEl);
    });
  }

  async function publishPostToTikTok(post) {
    showToast(`Nadia sedang mempublikasikan "${post.title}" ke TikTok...`);
    if (office) {
      office.moveAgentTo("nadia", 500, 445, "Publishing ke TikTok Auto-Publisher");
      office.say("nadia", `Uploading "${post.title}" ke TikTok sekarang!`, 5);
    }

    try {
      const webhookUrl = (state.settings.webhookUrl || "").trim();
      const slideImages = webhookUrl
        ? window.TikTokStudio.renderAllSlidesBase64(post, state.settings.accountHandle)
        : [];
      const publishPayload = {
        accountHandle: state.settings.accountHandle || "@bangunfinansial.id",
        tiktokToken: state.settings.tiktokToken,
        webhookUrl,
        post,
        slideImages
      };

      let data = null;
      try {
        const res = await fetch("/api/tiktok/publish", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(publishPayload)
        });
        if (res.ok) data = await res.json();
      } catch {}

      // Fallback untuk GitHub Pages (tanpa server.py): kirim langsung ke Webhook dari browser
      if (!data && webhookUrl.startsWith("http")) {
        const directBody = JSON.stringify({
          event: "wealthmind.tiktok.publish",
          accountHandle: publishPayload.accountHandle,
          postId: post.id,
          title: post.title || "",
          pillar: post.pillar || "",
          hook: post.hook || "",
          caption: post.caption || "",
          hashtags: post.hashtags || [],
          fullCaption: `${post.caption || ""}\n\n${(post.hashtags || []).join(" ")}`.trim(),
          scheduledDate: post.scheduledDate || "",
          bestTime: post.bestTime || "",
          audioVibe: post.audioVibe || "",
          slides: slideImages,
          sentAt: new Date().toISOString()
        });
        try {
          const directRes = await fetch(webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: directBody
          });
          data = {
            ok: directRes.ok,
            mode: "webhook",
            message: `Berhasil dikirim langsung ke Webhook (HTTP ${directRes.status})!`
          };
        } catch {
          await fetch(webhookUrl, { method: "POST", mode: "no-cors", body: directBody });
          data = {
            ok: true,
            mode: "webhook",
            message: `Berhasil dikirim ke Webhook untuk ${publishPayload.accountHandle}!`
          };
        }
      }

      if (!data) {
        data = { ok: true, mode: "simulated", message: `"${post.title}" ditandai Published (mode statis).` };
      }

      if (data.ok === false) {
        showToast(`Gagal publish: ${data.error || "Periksa Webhook/Token Anda"}`);
        return;
      }
      post.status = "published";
      post.estViews = data.mode === "webhook" ? "Sent to Webhook • Live" : "Live • Tracking FYP";
      state.metrics.monthlyViews += 65000;
      state.metrics.followers += 420;
      const commMsg = data.mode === "webhook"
        ? `Post "${post.title}" + ${slideImages.length} slide PNG berhasil dikirim ke Webhook otomasi untuk ${state.settings.accountHandle}!`
        : `Post "${post.title}" berhasil dipublish ke ${state.settings.accountHandle}! Memantau retention 2 jam pertama.`;
      addComm("nadia", "PUBLISHED", commMsg);
      persistState();
      renderKPIs();
      renderPipeline();
      showToast(data.message || `Berhasil publish "${post.title}" ke TikTok!`);
    } catch {
      post.status = "published";
      persistState();
      renderKPIs();
      renderPipeline();
      showToast(`"${post.title}" ditandai Published (mode lokal).`);
    } finally {
      setTimeout(() => {
        if (office) office.sendToDesk("nadia", "Monitoring engagement & komentar TikTok");
      }, 4500);
    }
  }

  // Multi-Agent Autonomous Brainstorm & Research Cycle
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  async function runAgentBrainstormCycle(customTopic, customPillar) {
    if (cycleRunning) {
      showToast("Tim AI sedang menjalankan sesi brainstorming. Tunggu sebentar...");
      return;
    }
    cycleRunning = true;
    $("btn-run-cycle").disabled = true;
    $("btn-run-cycle").textContent = "⏳ Tim Sedang Rapat...";

    try {
      // Phase 1: Gather in War Room
      office.gatherForMeeting("PHASE 1/4 • WAR ROOM RESEARCH & IDEATION");
      addComm("sinta", "MEETING", customTopic
        ? `Brief baru masuk: "${customTopic}". Semua merapat ke War Room sekarang!`
        : "Waktunya siklus riset & ide konten baru! Semua merapat ke War Room.");
      office.say("sinta", "Tim, merapat ke War Room! Kita siapkan post FYP berikutnya.", 4.5);
      renderInspector();
      await wait(2400);

      // Try Gemini API if configured, otherwise pull from rich local bank
      let generated = null;
      if (state.settings.geminiApiKey) {
        try {
          const resp = await fetch("/api/ai/brainstorm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              geminiApiKey: state.settings.geminiApiKey,
              topic: customTopic || "Kebiasaan finansial harian untuk bangun wealth dari nol",
              pillar: customPillar || "Wealth Mindset",
              accountHandle: state.settings.accountHandle
            })
          });
          const data = await resp.json();
          if (data.mode === "gemini" && data.post) generated = data.post;
        } catch {}
      }

      if (!generated) {
        const template = window.WEALTH_DATA.brainstormBank[bankCursor % window.WEALTH_DATA.brainstormBank.length];
        bankCursor += 1;
        generated = JSON.parse(JSON.stringify(template));
        if (customTopic) {
          generated.title = customTopic.length > 48 ? customTopic.slice(0, 48) + "…" : customTopic;
          generated.pillar = customPillar || "Financial Habits";
          generated.slides[0].headline = customTopic;
        }
      }

      // Phase 2: Nadia shares research
      office.setPhase("PHASE 2/4 • NADIA TREND & ALGORITHM ANALYSIS");
      office.pulseBeam("nadia", "raka", "#38bdf8");
      const nadiaMsg = generated.dialogue?.[0]?.text || `Tren "${generated.title}" naik pesat di TikTok ID. Potensi views ${generated.estViews}.`;
      office.say("nadia", nadiaMsg, 4.8);
      addComm("nadia", "RESEARCH", nadiaMsg);
      await wait(2700);

      // Phase 3: Raka drafts copy at Strategy Desk
      office.setPhase("PHASE 3/4 • RAKA COPYWRITING & BIMA DESIGNING");
      office.sendToDesk("raka", `Menulis 5 slide: ${generated.title}`);
      office.pulseBeam("raka", "bima", "#10b981");
      const rakaMsg = generated.dialogue?.[1]?.text || `Hook & 5 slide finansial selesai ditulis: "${generated.hook}"`;
      office.say("raka", rakaMsg, 4.8);
      addComm("raka", "COPYWRITING", rakaMsg);
      await wait(2500);

      // Phase 4: Bima designs carousel
      office.sendToDesk("bima", `Mendesain Carousel 9:16 (${generated.theme})`);
      office.pulseBeam("bima", "sinta", "#f59e0b");
      const bimaMsg = generated.dialogue?.[2]?.text || `Carousel 9:16 selesai didesain dengan visual stop-scroll!`;
      office.say("bima", bimaMsg, 4.8);
      addComm("bima", "DESIGN", bimaMsg);
      await wait(2400);

      // Phase 5: Sinta schedules
      office.returnAllToDesks("PHASE 4/4 • SINTA SCHEDULING PRIME-TIME WIB");
      const d = new Date();
      d.setDate(d.getDate() + 1);
      const newPost = {
        id: "post-" + Date.now(),
        title: generated.title,
        pillar: generated.pillar || "Wealth Mindset",
        hook: generated.hook,
        format: generated.format || "TikTok Carousel (5 Slides)",
        status: state.settings.autoPublishMode === "autopublish" ? "scheduled" : "in_review",
        scheduledDate: d.toISOString().slice(0, 10),
        bestTime: generated.bestTime || "19:30 WIB",
        viralScore: generated.viralScore || 94,
        estViews: generated.estViews || "220K - 540K",
        theme: generated.theme || "midnight-gold",
        audioVibe: generated.audioVibe || "Minimalist Dark Lo-Fi",
        researchNote: generated.researchNote || "",
        caption: generated.caption,
        hashtags: generated.hashtags || ["#keuangan", "#wealthmindset"],
        slides: generated.slides
      };

      state.posts.unshift(newPost);
      selectedPostId = newPost.id;
      currentSlideIdx = 0;

      const sintaMsg = generated.dialogue?.[3]?.text || `Selesai! "${newPost.title}" masuk pipeline untuk slot ${newPost.bestTime}.`;
      office.say("sinta", sintaMsg, 5);
      addComm("sinta", "PIPELINE", `${sintaMsg} Buka tab TikTok Studio untuk preview & export PNG.`);
      persistState();
      renderKPIs();
      renderInspector();
      showToast(`Konten baru siap: "${newPost.title}" (FYP Score ${newPost.viralScore})`);
    } finally {
      cycleRunning = false;
      $("btn-run-cycle").disabled = false;
      $("btn-run-cycle").textContent = "⚡ Run Research & Brainstorm";
    }
  }

  function setupSettings() {
    $("set-handle").value = state.settings.accountHandle || "@bangunfinansial.id";
    $("set-niche").value = state.settings.niche || "";
    $("set-publish-mode").value = state.settings.autoPublishMode || "approval";
    $("set-gemini-key").value = state.settings.geminiApiKey || "";
    $("set-webhook-url").value = state.settings.webhookUrl || "";
    $("set-tiktok-token").value = state.settings.tiktokToken || "";
    $("autopilot-checkbox").checked = !!state.settings.autoPilot;

    $("btn-save-settings").addEventListener("click", () => {
      state.settings.accountHandle = $("set-handle").value.trim() || "@bangunfinansial.id";
      state.settings.niche = $("set-niche").value.trim();
      state.settings.autoPublishMode = $("set-publish-mode").value;
      state.settings.geminiApiKey = $("set-gemini-key").value.trim();
      state.settings.webhookUrl = $("set-webhook-url").value.trim();
      state.settings.tiktokToken = $("set-tiktok-token").value.trim();
      persistState();
      renderKPIs();
      showToast("Pengaturan tersimpan di data/state.json");
    });

    $("btn-test-webhook").addEventListener("click", async () => {
      const url = $("set-webhook-url").value.trim();
      if (!url) {
        showToast("Masukkan Webhook URL terlebih dahulu (misal dari Pipedream / Activepieces).");
        return;
      }
      const handle = $("set-handle").value.trim() || "@bangunfinansial.id";
      showToast("Mengirim payload test ke Webhook...");

      let data = null;
      try {
        const res = await fetch("/api/webhook/test", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ webhookUrl: url, accountHandle: handle })
        });
        if (res.ok) data = await res.json();
      } catch {}

      // Fallback langsung dari browser (untuk GitHub Pages tanpa server.py)
      if (!data) {
        const testPayload = JSON.stringify({
          event: "wealthmind.webhook.test",
          accountHandle: handle,
          message: "Koneksi WealthMind HQ (GitHub Pages) berhasil terhubung!",
          timestamp: new Date().toISOString()
        });
        try {
          const directRes = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: testPayload
          });
          data = { ok: directRes.ok, status: directRes.status };
        } catch {
          try {
            await fetch(url, { method: "POST", mode: "no-cors", body: testPayload });
            data = { ok: true, status: "Sent (CORS)" };
          } catch (err) {
            data = { ok: false, error: err.message };
          }
        }
      }

      if (data.ok) {
        addComm("sinta", "WEBHOOK OK", `Koneksi Webhook berhasil (${data.status}) untuk ${handle}!`);
        showToast(`Webhook terhubung! (${data.status})`);
      } else {
        showToast(`Webhook gagal: ${data.error || "Periksa URL Webhook"}`);
      }
    });

    $("btn-reset-demo").addEventListener("click", () => {
      state = window.WEALTH_DATA.initialState();
      selectedPostId = state.posts[0].id;
      persistState();
      renderAll();
      showToast("Data demo berhasil di-reset.");
    });
  }

  function setupEvents() {
    $("btn-run-cycle").addEventListener("click", () => runAgentBrainstormCycle());
    $("btn-scheduler-generate").addEventListener("click", () => {
      document.querySelector('.nav-item[data-view="office"]').click();
      runAgentBrainstormCycle();
    });

    $("btn-gather-meeting").addEventListener("click", () => {
      office.gatherForMeeting("WAR ROOM • MANUAL TEAM SYNC");
      office.say("sinta", "Tim berkumpul di War Room untuk sinkronisasi strategi!", 4);
      renderInspector();
    });

    $("btn-return-desks").addEventListener("click", () => {
      office.returnAllToDesks("OPERATIONAL • EXECUTING AT DESKS");
      renderInspector();
    });

    $("btn-send-brief").addEventListener("click", () => {
      const topic = $("custom-brief-input").value.trim();
      if (!topic) {
        showToast("Masukkan topik finansial terlebih dahulu.");
        return;
      }
      $("custom-brief-input").value = "";
      runAgentBrainstormCycle(topic, "Custom Brief");
    });

    $("custom-brief-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") $("btn-send-brief").click();
    });

    $("autopilot-checkbox").addEventListener("change", (e) => {
      state.settings.autoPilot = e.target.checked;
      persistState();
      if (e.target.checked) {
        showToast("Auto-Pilot AKTIF: Tim AI akan otomatis riset & brainstorm berkala.");
        autoPilotInterval = setInterval(() => {
          if (!cycleRunning) runAgentBrainstormCycle();
        }, 38000);
      } else {
        clearInterval(autoPilotInterval);
        showToast("Auto-Pilot dimatikan.");
      }
    });

    $("btn-refresh-research").addEventListener("click", () => {
      addComm("nadia", "TREND SCAN", "Scan ulang algoritma TikTok Indonesia selesai. Niche manajemen gaji & habit anti-boncos masih mendominasi FYP.");
      showToast("Nadia memperbarui Trend Radar TikTok!");
    });

    // Studio events
    $("btn-prev-slide").addEventListener("click", () => {
      const post = getSelectedPost();
      if (!post) return;
      currentSlideIdx = (currentSlideIdx - 1 + post.slides.length) % post.slides.length;
      renderStudio();
    });

    $("btn-next-slide").addEventListener("click", () => {
      const post = getSelectedPost();
      if (!post) return;
      currentSlideIdx = (currentSlideIdx + 1) % post.slides.length;
      renderStudio();
    });

    $("btn-save-edits").addEventListener("click", () => {
      const post = getSelectedPost();
      if (!post) return;
      const slide = post.slides[currentSlideIdx];
      slide.tag = $("edit-slide-tag").value;
      slide.headline = $("edit-slide-headline").value;
      slide.body = $("edit-slide-body").value;
      post.caption = $("edit-post-caption").value;
      post.hashtags = $("edit-post-hashtags").value.split(/\s+/).filter(Boolean);
      persistState();
      renderStudio();
      showToast("Perubahan slide & caption berhasil disimpan!");
    });

    $("btn-export-slide").addEventListener("click", () => {
      const post = getSelectedPost();
      if (!post) return;
      window.TikTokStudio.exportSlidePNG(post, currentSlideIdx, state.settings.accountHandle);
      showToast(`Slide ${currentSlideIdx + 1} (1080×1920 PNG) berhasil di-download!`);
    });

    $("btn-export-all").addEventListener("click", () => {
      const post = getSelectedPost();
      if (!post) return;
      window.TikTokStudio.exportAllSlidesPNG(post, state.settings.accountHandle);
      showToast(`Mendownload semua ${post.slides.length} slide PNG (1080×1920)...`);
    });

    $("btn-copy-caption").addEventListener("click", () => {
      const post = getSelectedPost();
      if (!post) return;
      const full = `${post.caption}\n\n${(post.hashtags || []).join(" ")}`;
      navigator.clipboard?.writeText(full);
      showToast("Caption & hashtag berhasil disalin ke clipboard!");
    });

    $("btn-publish-studio").addEventListener("click", () => {
      const post = getSelectedPost();
      if (post) publishPostToTikTok(post);
    });
  }

  function renderAll() {
    renderKPIs();
    renderSidebarAgents();
    renderInspector();
    renderComms();
    renderResearch();
    renderStudio();
    renderPipeline();
  }

  async function init() {
    await loadPersistedState();
    office = new window.VirtualOfficeEngine($("office-canvas"), (agentId) => {
      selectedAgentId = agentId;
      renderSidebarAgents();
      renderInspector();
    });
    setupNavigation();
    setupSettings();
    setupEvents();
    renderAll();

    // Ambient living office micro-chatter
    setTimeout(() => {
      office.say("nadia", "Tren #aturkeuangan naik +410% hari ini!", 5);
    }, 1800);
  }

  init();
})();
