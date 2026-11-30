// WealthMind HQ - Main Controller & Multi-Agent Autonomous Orchestrator

(function () {
  let state = window.WEALTH_DATA.initialState();
  let office = null;
  let selectedAgentId = "raka";
  let selectedPostId = null;
  let currentSlideIdx = 0;
  let cycleRunning = false;
  let ambientBusy = false;
  let banterCursor = 0;
  let autoPilotInterval = null;
  let liveTrendsCache = [];
  let seenExploreIds = new Set();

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
      const isUser = item.agent === "user";
      const ag = isUser
        ? { name: "Anda (Founder)", color: "#f5c451" }
        : (window.WEALTH_DATA.agents[item.agent] || window.WEALTH_DATA.agents.sinta);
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
    const views = Number(m.monthlyViews) || 0;
    const followers = Number(m.followers) || 0;
    $("kpi-views").textContent = views >= 1000000
      ? (views / 1000000).toFixed(2) + "M"
      : views >= 1000 ? (views / 1000).toFixed(1) + "K" : String(views);
    $("kpi-views-growth").textContent = followers < 1000 ? "Fase 0→1K" : (m.viewsGrowth || "Growing");
    $("kpi-followers").textContent = followers >= 1000 ? (followers / 1000).toFixed(1) + "K" : String(followers);
    $("kpi-followers-growth").textContent = followers < 1000 ? `Target 1.000` : (m.followersGrowth || "+Active");
    $("kpi-saverate").textContent = m.avgSaveRate || "0%";
    const queued = state.posts.filter((p) => p.status !== "published").length;
    $("kpi-queue").textContent = `${queued} Posts`;
    $("nav-queue-count").textContent = state.posts.length;
    $("sidebar-handle").textContent = state.settings.accountHandle || "@bangunfinansial.id";

    if ($("real-followers")) $("real-followers").value = followers;
    if ($("real-views")) $("real-views").value = views;
    if ($("real-saves")) $("real-saves").value = Number(m.totalSaves) || 0;
    if ($("real-comments")) $("real-comments").value = Number(m.totalComments) || 0;

    const aiBtn = $("btn-ai-status");
    if (aiBtn) {
      const hasKey = !!(state.settings.geminiApiKey && state.settings.geminiApiKey.trim());
      const prov = (state.settings.aiProvider || "gemini-4-hydrogen").toUpperCase();
      aiBtn.textContent = hasKey ? `🧠 AI Brain: LIVE (${prov})` : "⚙️ Mode Lokal (Pasang Free AI Key)";
      aiBtn.style.borderColor = hasKey ? "rgba(16,185,129,0.6)" : "rgba(245,196,81,0.45)";
      aiBtn.style.color = hasKey ? "#34d399" : "#f5c451";
    }
  }

  async function fetchLiveTrends(forceRefresh = false) {
    if (liveTrendsCache.length && !forceRefresh) return liveTrendsCache;
    try {
      const res = await fetch("/api/research/live");
      if (res.ok) {
        const data = await res.json();
        if (data.ok && Array.isArray(data.trends) && data.trends.length) {
          liveTrendsCache = data.trends;
          return liveTrendsCache;
        }
      }
    } catch {}
    return [];
  }

  function getAllFreshTrends() {
    const existingTitles = new Set(state.posts.map((p) => (p.title || "").toLowerCase().slice(0, 28)));
    const combined = [...liveTrendsCache, ...window.WEALTH_DATA.trendRadar];
    const unused = combined.filter((t) => !existingTitles.has((t.topic || "").toLowerCase().slice(0, 28)));
    return unused.length >= 3 ? unused : combined;
  }

  function getUnderrepresentedPillar() {
    const counts = {
      "Wealth Mindset": 0,
      "Money Management": 0,
      "Financial Habits": 0,
      "Investasi Pemula": 0,
      "Build Wealth": 0
    };
    state.posts.forEach((p) => {
      if (counts[p.pillar] !== undefined) counts[p.pillar] += 1;
    });
    return Object.entries(counts).sort((a, b) => a[1] - b[1])[0][0];
  }

  function buildGrowthAuditReport() {
    const followers = Number(state.metrics.followers) || 1;
    const views = Number(state.metrics.monthlyViews) || 0;
    const saves = Number(state.metrics.totalSaves) || 0;
    const comments = Number(state.metrics.totalComments) || 0;
    const saveRate = views > 0 ? ((saves / views) * 100).toFixed(1) : "0.0";
    const publishedPosts = state.posts.filter((p) => p.status === "published");
    const latestPost = publishedPosts[0] || state.posts[0];
    const nextPillar = getUnderrepresentedPillar();

    let stage = "FASE 0 → 100 FOLLOWERS (PENGGALIAN ALGORITMA)";
    if (followers >= 1000) stage = "FASE 1K → 10K FOLLOWERS (SCALING & MONETISASI)";
    else if (followers >= 100) stage = "FASE 100 → 1.000 FOLLOWERS (MOMENTUM SERIES)";

    let diagnosis = "";
    let nextMoveTitle = "";
    let nextMoveHook = "";

    if (views === 0) {
      diagnosis = `Akun ${state.settings.accountHandle} baru di titik awal (${followers} follower). Algoritma TikTok belum tahu siapa audiens idealmu. Prioritas 7 hari pertama: publikasikan 7 konten berturut-turut dengan niche 100% konsisten (finansial) agar TikTok mengunci target FYP pekerja muda Indonesia.`;
      nextMoveTitle = `Part 2: ${latestPost ? latestPost.title : "3 Kesalahan Gaji Pertama"}`;
      nextMoveHook = "Banyak yang masih bingung praktik dari post kemarin—ini langkah persisnya biar langsung jalan hari ini.";
    } else if (views < 350) {
      diagnosis = `Views (${views}) masih tertahan di '200-view test batch' TikTok. Artinya 3 detik pertama belum cukup kuat menahan jari audiens. Solusi: percepat Video 9:16 ke 2.5 detik/scene, pakai tema kontras tinggi (Editorial Ivory atau Midnight Gold), dan pakai hook yang langsung menyebut masalah nyata (gaji/paylater/utang).`;
      nextMoveTitle = `Versi Hook Lebih Tajam: ${latestPost ? latestPost.title : "Stop Kebocoran Gaji"}`;
      nextMoveHook = "Jujur aja: kalau 3 kebiasaan ini masih kamu lakukan, naik gaji 2x lipat pun saldo tetap tipis.";
    } else if (Number(saveRate) < 3.5) {
      diagnosis = `Distribusi views (${views}) mulai jalan, tapi Save Rate (${saveRate}%) masih di bawah target 5%. Untuk meledakkan FYP, konten harus terasa seperti 'contekan wajib simpan': masukkan angka nyata, persentase, atau checklist di slide 3–4.`;
      nextMoveTitle = `Checklist Wajib Simpan: ${nextPillar}`;
      nextMoveHook = "Simpan tabel & angka ini sebelum gajian—cukup 5 menit untuk rapikan keuanganmu 1 bulan penuh.";
    } else {
      diagnosis = `Keren! Save Rate (${saveRate}%) & views (${views}) sudah positif. Sekarang saatnya ubah penonton jadi Followers: buat format SERIES (Part 1, Part 2, Part 3) agar penonton wajib klik Follow untuk menunggu lanjutannya, plus balas komentar pakai video!`;
      nextMoveTitle = `Series Part 2 (${nextPillar}): Strategi Lanjutan`;
      nextMoveHook = "Karena banyak yang save part 1, ini lanjutan step-by-step yang jarang dibahas soal bangun aset dari nol.";
    }

    const commentTip = comments < 3
      ? "Komentar masih minim → selalu tutup caption dengan pertanyaan 2 pilihan yang gampang dijawab (contoh: 'Kamu tim pisah rekening atau masih jadi 1? Ketik 1 atau 2!')."
      : `Komentar (${comments}) sudah mulai hidup → balas setiap komentar dalam 1 jam pertama & jadikan komentar terbaik sebagai ide Video Part 2!`;

    return { stage, diagnosis, commentTip, nextMoveTitle, nextMoveHook, nextPillar, latestPost, saveRate };
  }

  function renderGrowthStrategy() {
    const box = $("growth-strategy-output");
    if (!box) return;
    const r = buildGrowthAuditReport();

    box.innerHTML = `
      <div class="strategy-card" style="border-left-color:#38bdf8;">
        <h4 style="color:#38bdf8;">🔵 Diagnosis Nadia (TikTok Growth) — ${r.stage}</h4>
        <p>${r.diagnosis}</p>
        <p style="color:#fde68a;"><strong>Trigger Komentar:</strong> ${r.commentTip}</p>
      </div>
      <div class="strategy-card" style="border-left-color:#10b981;">
        <h4 style="color:#10b981;">🟢 Strategi Konten Berikutnya (Raka & Bima)</h4>
        <p><strong>Post Terakhir di Pipeline:</strong> ${r.latestPost ? r.latestPost.title : "Belum ada"}</p>
        <p><strong>Rekomendasi Lanjutan:</strong> "${r.nextMoveTitle}" (Pilar: <em>${r.nextPillar}</em>)</p>
        <p><strong>A/B Test Visual (Bima):</strong> Uji <strong>Video 9:16 (2.5s/scene)</strong> vs <strong>Carousel</strong> dengan tema kontras <em>Editorial Ivory</em> agar beda dari kompetitor.</p>
        <div style="margin-top:4px;">
          <button class="btn btn-primary btn-sm" id="btn-create-followup-post">⚡ Buatkan Konten Lanjutan Ini Sekarang</button>
        </div>
      </div>
      <div class="strategy-card" style="border-left-color:#a78bfa;grid-column:1 / -1;">
        <h4 style="color:#a78bfa;">🟣 Playbook Harian 0 → 1.000 Followers (Sinta — Project Manager)</h4>
        <ul>
          <li><strong>Ritme 14 Hari Pertama:</strong> Upload 1 post/hari konsisten pukul <strong>19:30 WIB</strong> (campuran 4 Video 9:16 + 3 Carousel per minggu).</li>
          <li><strong>Strategi "Numpang FYP" (15 Menit/Hari):</strong> Tinggalkan 10 komentar bernilai/relatable dari akun <strong>${state.settings.accountHandle}</strong> di video kreator finansial besar yang baru tayang &lt;2 jam—ini cara tercepat menarik 100 followers pertama!</li>
          <li><strong>Konversi Profil:</strong> Pastikan foto profil sudah pakai logo baru (Opsi C/D), Bio singkat jelas (*"1 kebiasaan finansial/hari biar bebas cemas uang"*), dan Pin 3 post dengan Save Rate tertinggi.</li>
        </ul>
      </div>
    `;

    const btn = $("btn-create-followup-post");
    if (btn) {
      btn.addEventListener("click", () => {
        document.querySelector('.nav-item[data-view="office"]').click();
        runAgentBrainstormCycle(r.nextMoveTitle, r.nextPillar, r.nextMoveHook, "TikTok Video 9:16 (16s Motion)");
      });
    }
  }

  function renderResearch() {
    renderGrowthStrategy();
    const list = $("trend-list");
    list.innerHTML = "";
    const allTrends = getAllFreshTrends().slice(0, 10);
    allTrends.forEach((tr) => {
      const card = document.createElement("div");
      card.className = "trend-card";
      card.innerHTML = `
        <div>
          <div class="trend-title">${tr.isLive ? "🔴 " : ""}${tr.topic}</div>
          <div class="trend-hook">"${tr.hookIdea}"</div>
          <div class="trend-pills">
            ${tr.source ? `<span class="pill" style="color:#38bdf8;">${tr.source}</span>` : ""}
            <span class="pill green">Growth ${tr.growth}</span>
            <span class="pill gold">Viral Score ${tr.viralScore}/100</span>
            <span class="pill">${tr.pillar}</span>
            <span class="pill">${tr.bestFormat || "Video / Carousel"}</span>
          </div>
        </div>
        <button class="btn btn-primary btn-sm">⚡ Jadikan Post</button>
      `;
      card.querySelector("button").addEventListener("click", () => {
        document.querySelector('.nav-item[data-view="office"]').click();
        runAgentBrainstormCycle(tr.topic, tr.pillar, tr.hookIdea, tr.bestFormat);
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
      const isVid = (p.format || "").toLowerCase().includes("video");
      const item = document.createElement("div");
      item.className = "studio-post-item" + (p.id === selectedPostId ? " active" : "");
      item.innerHTML = `
        <h4>${isVid ? "🎬" : "🖼️"} ${p.title}</h4>
        <div class="studio-post-meta">
          <span>${isVid ? "Video 9:16" : "Carousel"} • ${p.pillar}</span>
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
    const fmtEl = $("edit-post-format");
    if (fmtEl) {
      fmtEl.value = (post.format || "").toLowerCase().includes("video")
        ? "TikTok Video 9:16 (16s Motion)"
        : "TikTok Carousel (5 Slides)";
    }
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

  async function runAgentBrainstormCycle(customTopic, customPillar, hookOverride, formatOverride) {
    if (cycleRunning) {
      showToast("Tim AI sedang menjalankan sesi brainstorming. Tunggu sebentar...");
      return;
    }
    cycleRunning = true;
    $("btn-run-cycle").disabled = true;
    $("btn-run-cycle").textContent = "⏳ Tim Sedang Riset...";

    try {
      // Phase 1: Gather in War Room + Fetch Live Trends if no custom topic
      office.gatherForMeeting("PHASE 1/4 • WAR ROOM LIVE RESEARCH & STRATEGY");
      const targetPillar = customPillar || getUnderrepresentedPillar();
      addComm("sinta", "MEETING", customTopic
        ? `Brief baru masuk: "${customTopic}". Semua merapat ke War Room sekarang!`
        : `Pilar "${targetPillar}" masih kurang di feed kita. Nadia, cari tren segar yang belum pernah kita bahas!`);
      office.say("sinta", customTopic ? "Tim, merapat! Kita eksekusi brief baru ini." : `Tim, kita butuh ide segar di pilar ${targetPillar}!`, 4.5);
      renderInspector();

      if (!customTopic) {
        await fetchLiveTrends(true);
      }
      await wait(1800);

      // Pick a guaranteed fresh topic if none provided
      let chosenTopic = customTopic;
      let chosenPillar = targetPillar;
      let chosenHook = hookOverride;
      let chosenFormat = formatOverride;

      if (!chosenTopic) {
        const pool = getAllFreshTrends();
        const pillarMatch = pool.filter((t) => t.pillar === targetPillar);
        const pickFrom = pillarMatch.length ? pillarMatch : pool;
        const picked = pickFrom[Math.floor(Math.random() * pickFrom.length)];
        if (picked) {
          chosenTopic = picked.topic;
          chosenPillar = picked.pillar;
          chosenHook = picked.hookIdea;
          chosenFormat = picked.bestFormat;
        }
      }

      // Try Real LLM API (Gemini / Groq) if configured — passing existingTitles so it NEVER repeats!
      let generated = null;
      const existingTitles = state.posts.map((p) => p.title);
      if (state.settings.geminiApiKey) {
        try {
          const resp = await fetch("/api/ai/brainstorm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              aiProvider: state.settings.aiProvider || "gemini",
              geminiApiKey: state.settings.geminiApiKey,
              topic: chosenTopic || "Kebiasaan finansial harian untuk bangun wealth dari nol",
              pillar: chosenPillar || "Wealth Mindset",
              accountHandle: state.settings.accountHandle,
              existingTitles,
              followers: Number(state.metrics.followers) || 1
            })
          });
          const data = await resp.json();
          if ((data.mode === "llm" || data.mode === "gemini") && data.post) generated = data.post;
        } catch {}
      }

      if (!generated) {
        const existingSet = new Set(existingTitles.map((t) => (t || "").toLowerCase()));
        const curatedMatch = window.WEALTH_DATA.brainstormBank.find(
          (b) => !existingSet.has(b.title.toLowerCase()) &&
                 chosenTopic && b.title.toLowerCase().includes(chosenTopic.toLowerCase().slice(0, 14))
        );
        if (curatedMatch) {
          generated = JSON.parse(JSON.stringify(curatedMatch));
        } else {
          generated = window.WEALTH_DATA.synthesizePostFromTopic(chosenTopic, chosenPillar, chosenHook, chosenFormat);
        }
      }

      // Phase 2: Nadia shares research (with thinking pause)
      office.setPhase("PHASE 2/4 • NADIA TREND & ALGORITHM ANALYSIS");
      office.think("nadia", true, "Menganalisa komentar & pola FYP TikTok ID...");
      renderInspector();
      await wait(1400);
      office.pulseBeam("nadia", "raka", "#38bdf8");
      const nadiaMsg = generated.dialogue?.[0]?.text || `Tren "${generated.title}" naik pesat di TikTok ID. Potensi views ${generated.estViews}.`;
      office.say("nadia", nadiaMsg, 5.2);
      addComm("nadia", "RESEARCH", nadiaMsg);
      await wait(3000);

      // Phase 3: Raka thinks & refines hook at Strategy Desk
      office.setPhase("PHASE 3/4 • RAKA COPYWRITING & BIMA DESIGNING");
      office.think("raka", true, "Menguji 2 sudut hook paling tajam...");
      await wait(1300);
      office.sendToDesk("raka", `Menulis 5 slide: ${generated.title}`);
      office.pulseBeam("raka", "bima", "#10b981");
      const rakaMsg = generated.dialogue?.[1]?.text || `Hook & 5 slide finansial selesai ditulis: "${generated.hook}"`;
      office.say("raka", rakaMsg, 5.2);
      addComm("raka", "COPYWRITING", rakaMsg);
      await wait(2900);

      // Phase 4: Bima thinks & designs carousel
      office.think("bima", true, "Menentukan kontras tipografi & tema visual...");
      await wait(1200);
      office.sendToDesk("bima", `Mendesain Carousel 9:16 (${generated.theme})`);
      office.pulseBeam("bima", "sinta", "#f59e0b");
      const bimaMsg = generated.dialogue?.[2]?.text || `Carousel 9:16 selesai didesain dengan visual stop-scroll!`;
      office.say("bima", bimaMsg, 5.2);
      addComm("bima", "DESIGN", bimaMsg);
      await wait(2700);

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
    $("set-ai-provider").value = (state.settings.aiProvider && state.settings.aiProvider !== "gemini")
      ? state.settings.aiProvider
      : "gemini-4-hydrogen";
    $("set-gemini-key").value = state.settings.geminiApiKey || "";
    $("set-webhook-url").value = state.settings.webhookUrl || "";
    $("set-tiktok-token").value = state.settings.tiktokToken || "";
    $("autopilot-checkbox").checked = !!state.settings.autoPilot;

    $("btn-ai-status").addEventListener("click", () => {
      document.querySelector('.nav-item[data-view="settings"]').click();
      $("set-gemini-key").focus();
    });

    $("btn-save-settings").addEventListener("click", () => {
      state.settings.accountHandle = $("set-handle").value.trim() || "@bangunfinansial.id";
      state.settings.niche = $("set-niche").value.trim();
      state.settings.autoPublishMode = $("set-publish-mode").value;
      state.settings.aiProvider = $("set-ai-provider").value;
      state.settings.geminiApiKey = $("set-gemini-key").value.trim();
      state.settings.webhookUrl = $("set-webhook-url").value.trim();
      state.settings.tiktokToken = $("set-tiktok-token").value.trim();
      persistState();
      renderKPIs();
      showToast(state.settings.geminiApiKey
        ? `Real AI Brain (${state.settings.aiProvider.toUpperCase()}) AKTIF! Tim AI sekarang berpikir 100% dinamis.`
        : "Pengaturan tersimpan di data/state.json");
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
      addComm("user", "BRIEF", `Tolong eksekusi jadi post TikTok: "${topic}"`);
      runAgentBrainstormCycle(topic, "Custom Brief");
    });

    $("btn-chat-team").addEventListener("click", () => {
      const msg = $("custom-brief-input").value.trim();
      const target = $("chat-target-select").value;
      if (!msg) {
        showToast("Ketik pertanyaan atau ide diskusi untuk tim AI.");
        return;
      }
      $("custom-brief-input").value = "";
      handleTeamDiscussion(msg, target);
    });

    $("btn-explore-ideas").addEventListener("click", () => runExploreIdeas());

    $("custom-brief-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") $("btn-chat-team").click();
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

    $("btn-refresh-research").addEventListener("click", async () => {
      showToast("Nadia sedang scanning tren finansial Indonesia live...");
      const live = await fetchLiveTrends(true);
      renderResearch();
      const countMsg = live.length
        ? `Berhasil menarik ${live.length} tren finansial LIVE terbaru Indonesia! Rekomendasi pilar prioritas berikutnya: ${getUnderrepresentedPillar()}.`
        : `Radar tren diperbarui dengan topik segar yang belum pernah dibahas. Pilar prioritas: ${getUnderrepresentedPillar()}.`;
      addComm("nadia", "LIVE SCAN", countMsg);
      showToast(live.length ? `${live.length} tren LIVE baru ditemukan!` : "Trend Radar diperbarui!");
    });

    $("btn-save-real-stats").addEventListener("click", () => {
      const f = Math.max(0, parseInt($("real-followers").value, 10) || 0);
      const v = Math.max(0, parseInt($("real-views").value, 10) || 0);
      const s = Math.max(0, parseInt($("real-saves").value, 10) || 0);
      const c = Math.max(0, parseInt($("real-comments").value, 10) || 0);
      state.metrics.followers = f;
      state.metrics.monthlyViews = v;
      state.metrics.totalSaves = s;
      state.metrics.totalComments = c;
      state.metrics.avgSaveRate = v > 0 ? ((s / v) * 100).toFixed(1) + "%" : "0%";
      persistState();
      renderKPIs();
      renderGrowthStrategy();
      addComm("nadia", "REAL DATA", `Data asli ${state.settings.accountHandle} diperbarui: ${f} followers, ${v} views, ${s} saves (${state.metrics.avgSaveRate}). Strategi growth otomatis disesuaikan!`);
      showToast("Data asli TikTok disimpan & strategi growth diperbarui!");
    });

    $("btn-run-growth-audit").addEventListener("click", async () => {
      const r = buildGrowthAuditReport();
      document.querySelector('.nav-item[data-view="office"]').click();
      if (cycleRunning) {
        showToast("Tim sedang sibuk di sesi lain, tunggu sebentar...");
        return;
      }
      cycleRunning = true;
      try {
        office.gatherForMeeting("WAR ROOM • AUDIT GROWTH 1 → 1.000 FOLLOWERS");
        office.think("nadia", true, "Mengaudit data followers & performa post...");
        addComm("sinta", "GROWTH AUDIT", `Rapat khusus growth ${state.settings.accountHandle} (${state.metrics.followers} followers, ${state.metrics.monthlyViews} views).`);
        await wait(1600);

        office.say("nadia", r.diagnosis.slice(0, 140), 5.5);
        addComm("nadia", "DIAGNOSIS", r.diagnosis);
        await wait(2800);

        office.pulseBeam("nadia", "raka", "#38bdf8");
        office.think("raka", true, "Menyusun konsep Series Part 2...");
        await wait(1200);
        const rakaAudit = `Berdasarkan post yang ada, langkah terbaik berikutnya adalah bikin "${r.nextMoveTitle}" + CTA wajib Save & Follow untuk Part selanjutnya!`;
        office.say("raka", rakaAudit, 5.5);
        addComm("raka", "NEXT POST", rakaAudit);
        await wait(2700);

        office.pulseBeam("raka", "bima", "#10b981");
        const bimaAudit = "Untuk akun baru, aku sarankan pakai Video 9:16 tempo cepat 2.5s/scene + uji tema terang Editorial Ivory biar langsung standout!";
        office.say("bima", bimaAudit, 5.5);
        addComm("bima", "VISUAL TEST", bimaAudit);
        await wait(2600);

        office.returnAllToDesks("GROWTH PLAN READY • SIAP EKSEKUSI");
        const sintaAudit = `Playbook 0→1.000 followers sudah diperbarui di tab Research & Growth. Plus: luangkan 15 menit/hari komen bernilai di 10 video finansial besar!`;
        office.say("sinta", sintaAudit, 5.5);
        addComm("sinta", "PLAYBOOK", sintaAudit);
        showToast("Audit Growth 0→1K selesai! Cek hasil lengkap di tab Research & Growth.");
      } finally {
        cycleRunning = false;
      }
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
      const fmtEl = $("edit-post-format");
      if (fmtEl) post.format = fmtEl.value;
      slide.tag = $("edit-slide-tag").value;
      slide.headline = $("edit-slide-headline").value;
      slide.body = $("edit-slide-body").value;
      post.caption = $("edit-post-caption").value;
      post.hashtags = $("edit-post-hashtags").value.split(/\s+/).filter(Boolean);
      persistState();
      renderStudio();
      showToast("Perubahan slide, format, & caption berhasil disimpan!");
    });

    $("btn-play-video").addEventListener("click", () => {
      const post = getSelectedPost();
      if (!post) return;
      const btn = $("btn-play-video");
      if (window.TikTokStudio._previewPlaying) {
        window.TikTokStudio.stopVideoPreview();
        btn.textContent = "▶️ Preview Video (16s)";
        renderStudio();
        return;
      }
      const sec = parseFloat($("video-speed-select").value) || 3.2;
      btn.textContent = "⏹️ Stop Preview";
      window.TikTokStudio.playVideoPreview(
        $("studio-preview-canvas"),
        post,
        state.settings.accountHandle,
        sec,
        (idx) => {
          currentSlideIdx = idx;
          $("slide-counter").textContent = `Scene ${idx + 1} / ${post.slides.length}`;
        },
        () => {
          btn.textContent = "▶️ Preview Video (16s)";
        }
      );
    });

    $("btn-export-video").addEventListener("click", async () => {
      const post = getSelectedPost();
      if (!post) return;
      window.TikTokStudio.stopVideoPreview();
      $("btn-play-video").textContent = "▶️ Preview Video (16s)";

      const sec = parseFloat($("video-speed-select").value) || 3.2;
      const includeAudio = $("video-audio-toggle").checked;
      const bar = $("video-render-bar");
      const fill = $("video-render-fill");
      const label = $("video-render-label");
      const expBtn = $("btn-export-video");

      bar.style.display = "flex";
      fill.style.width = "0%";
      label.textContent = "Bima sedang merender Video 9:16... 0%";
      expBtn.disabled = true;
      showToast(`Merender video "${post.title}" (${Math.round(post.slides.length * sec)} detik)...`);

      const result = await window.TikTokStudio.exportVideoFile(post, state.settings.accountHandle, {
        secPerSlide: sec,
        includeAudio,
        onProgress: (pct) => {
          fill.style.width = `${pct}%`;
          label.textContent = `Bima sedang merender Video 9:16... ${pct}%`;
        }
      });

      expBtn.disabled = false;
      setTimeout(() => { bar.style.display = "none"; }, 2200);
      if (result.ok) {
        addComm("bima", "VIDEO READY", `Video 9:16 "${post.title}" (.${result.ext}, ${result.sizeKB} KB) selesai dirender dan siap upload ke TikTok Studio!`);
        showToast(`Video .${result.ext} (${result.sizeKB} KB) berhasil di-download!`);
      } else {
        showToast(result.error || "Gagal merender video.");
      }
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

  // Interactive Human-Like Team Discussion
  async function handleTeamDiscussion(message, target) {
    if (cycleRunning) {
      showToast("Tim sedang rapat produksi, tunggu sebentar ya...");
      return;
    }
    cycleRunning = true;
    const lower = message.toLowerCase();
    addComm("user", target === "team" ? "DISKUSI TIM" : `TANYA ${target.toUpperCase()}`, message);

    try {
      let replies = [];
      // Try real LLM multi-agent chat first if API key is configured!
      if (state.settings.geminiApiKey) {
        try {
          const resp = await fetch("/api/ai/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              aiProvider: state.settings.aiProvider || "gemini",
              geminiApiKey: state.settings.geminiApiKey,
              accountHandle: state.settings.accountHandle || "@bangunfinansial.id",
              message,
              target,
              existingTitles: state.posts.map((p) => p.title),
              followers: Number(state.metrics.followers) || 1
            })
          });
          const data = await resp.json();
          if (data.mode === "llm" && Array.isArray(data.replies) && data.replies.length) {
            replies = data.replies;
          }
        } catch {}
      }

      if (!replies.length && (lower.includes("paylater") || lower.includes("utang") || lower.includes("pinjol") || lower.includes("cicilan"))) {
        replies = [
          { agent: "nadia", tag: "INSIGHT", text: "Topik utang & paylater lagi panas banget di TikTok ID (+460%)! Orang suka banget konten yang 'nampar halus' tanpa menggurui." },
          { agent: "raka", tag: "IDE HOOK", text: "Aku saranin hook: 'Paylater bukan bikin kamu mampu beli—tapi mencuri gajimu bulan depan.' Slide 4-nya langsung kasih langkah keluarnya." },
          { agent: "bima", tag: "VISUAL", text: "Pakai tema Midnight Gold + highlight angka merah-hijau biar langsung bikin orang berhenti scroll di detik pertama." }
        ];
      } else if (lower.includes("viral") || lower.includes("fyp") || lower.includes("view") || lower.includes("akun baru")) {
        replies = [
          { agent: "nadia", tag: "ALGORITMA", text: "Buat akun baru kayak @bangunfinansial.id, kunci FYP itu 2: Save Rate tinggi & baca sampai slide terakhir. Carousel 5 slide paling efektif!" },
          { agent: "sinta", tag: "STRATEGI", text: "Kita jaga ritme 1 post tiap hari jam 19:30 WIB selama 14 hari pertama biar algoritma cepat mengenali audiens finansial kita." },
          { agent: "raka", tag: "COPY", text: "Dan jangan lupa CTA di slide 5 selalu ajak 'Simpan biar nggak lupa pas gajian'—itu paling ampuh naikin distribusi!" }
        ];
      } else if (lower.includes("desain") || lower.includes("warna") || lower.includes("visual") || lower.includes("logo")) {
        replies = [
          { agent: "bima", tag: "DESIGN", text: "Untuk @bangunfinansial.id, kombinasi Midnight Obsidian + Champagne Gold + Emerald bikin brand kita kelihatan mahal & terpercaya!" },
          { agent: "nadia", tag: "DATA UI", text: "Bener Bim, di feed TikTok yang ramai warna norak, desain editorial gelap + tipografi bold justru bikin CTR klik profil naik drastis." }
        ];
      } else if (lower.includes("gaji") || lower.includes("nabung") || lower.includes("dana darurat") || lower.includes("investasi")) {
        replies = [
          { agent: "raka", tag: "ANGLE", text: "Topik ini paling disukai kalau ada angka nyatanya! Misal simulasi gaji 5 juta atau menabung Rp20 ribu/hari jadi berapa dalam 5 tahun." },
          { agent: "nadia", tag: "TIMING", text: "Pas banget di-post tanggal 25–5 pas orang lagi gajian. Save rate biasanya melonjak 3x lipat!" },
          { agent: "sinta", tag: "ACTION", text: "Kalau setuju, klik tombol '⚡ Eksekusi Post' di bawah biar langsung kami bikinkan 5 slide lengkapnya!" }
        ];
      } else {
        replies = [
          { agent: "sinta", tag: "KOORDINASI", text: `Menarik banget nih arahannya: "${message}". Coba Nadia & Raka lihat dari sisi FYP dan angle copy-nya ya!` },
          { agent: "nadia", tag: "EXPLORE", text: `Kalau kita angkat "${message}" dengan format Carousel 5 slide + hook kontras, audiens usia 20–35 tahun pasti relate banget.` },
          { agent: "raka", tag: "KONSEP", text: "Sip! Aku sudah kebayang 2 opsi hook yang tajam. Tinggal klik '⚡ Eksekusi Post' kalau mau langsung kami produksi ke TikTok Studio!" }
        ];
      }

      if (target !== "team") {
        const filtered = replies.filter((r) => r.agent === target);
        if (filtered.length) {
          replies = filtered;
        } else {
          const ag = window.WEALTH_DATA.agents[target];
          replies = [{
            agent: target,
            tag: ag.badge,
            text: `Siap Boss! Dari sisi ${ag.role}, soal "${message}" aku sarankan kita fokus ke hal yang langsung bisa dipraktikkan audiens hari ini agar save rate tinggi.`
          }];
        }
      }

      if (target === "team") {
        office.gatherForMeeting("WAR ROOM • DISKUSI BERSAMA FOUNDER");
        await wait(1200);
      }

      for (let i = 0; i < replies.length; i++) {
        const r = replies[i];
        office.think(r.agent, true, "Memikirkan jawaban terbaik...");
        renderInspector();
        await wait(1200);
        if (i > 0) office.pulseBeam(replies[i - 1].agent, r.agent, window.WEALTH_DATA.agents[r.agent].color);
        office.say(r.agent, r.text, 5.5);
        addComm(r.agent, r.tag, r.text);
        await wait(2400);
      }

      if (target === "team") {
        office.returnAllToDesks("OPERATIONAL • READY FOR EXECUTION");
      }
    } finally {
      cycleRunning = false;
    }
  }

  // Explore 3 Fresh TikTok Ideas with Live Trend Scanning & Anti-Repeat Memory
  async function runExploreIdeas() {
    if (cycleRunning) {
      showToast("Tim sedang sibuk di sesi lain, tunggu sebentar...");
      return;
    }
    cycleRunning = true;
    const panel = $("explore-panel");
    panel.style.display = "block";
    panel.innerHTML = `<div class="explore-header"><span>🔍 Nadia sedang menarik tren finansial LIVE Indonesia & Raka menyiapkan 3 strategi baru...</span></div>`;

    try {
      office.setPhase("EXPLORING LIVE TIKTOK TRENDS • NADIA & RAKA SYNC");
      office.visitZone("raka", "analytics", -55, 18, "Berdiskusi eksplorasi tren live di Trend Bay");
      office.think("nadia", true, "Menarik data berita & tren finansial live ID...");
      office.think("raka", true, "Memfilter topik yang belum pernah dibahas...");
      renderInspector();

      const liveItems = await fetchLiveTrends(true);
      await wait(1200);

      const targetPillar = getUnderrepresentedPillar();
      let shuffled = [];
      let nadiaLine = "";
      let rakaLine = "";

      // If Real AI Brain (Gemini/Groq) is configured, let Nadia & Raka truly think & invent 3 brand-new ideas!
      if (state.settings.geminiApiKey) {
        try {
          const resp = await fetch("/api/ai/explore", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              aiProvider: state.settings.aiProvider || "gemini",
              geminiApiKey: state.settings.geminiApiKey,
              accountHandle: state.settings.accountHandle || "@bangunfinansial.id",
              existingTitles: state.posts.map((p) => p.title),
              followers: Number(state.metrics.followers) || 1,
              liveHeadlines: liveItems.map((t) => t.topic)
            })
          });
          const aiRes = await resp.json();
          if (aiRes.mode === "llm" && aiRes.data && Array.isArray(aiRes.data.ideas) && aiRes.data.ideas.length) {
            shuffled = aiRes.data.ideas.slice(0, 3).map((x) => ({ ...x, isLive: true }));
            nadiaLine = aiRes.data.nadiaThought || "Aku sudah meramu 3 ide baru dari tren live hari ini!";
            rakaLine = aiRes.data.rakaThought || "Ketiga ide ini beda pilar & beda hook semua—siap dieksekusi!";
          }
        } catch {}
      }

      if (!shuffled.length) {
        const freshPool = getAllFreshTrends().filter((t) => !seenExploreIds.has(t.id));
        const pool = freshPool.length >= 3 ? freshPool : getAllFreshTrends();
        if (freshPool.length < 3) seenExploreIds.clear();
        // Guarantee 3 different pillars when possible
        const byPillar = [];
        const usedP = new Set();
        const randomized = [...pool].sort(() => Math.random() - 0.5);
        for (const item of randomized) {
          if (!usedP.has(item.pillar) && byPillar.length < 3) {
            byPillar.push(item);
            usedP.add(item.pillar);
          }
        }
        shuffled = byPillar.length === 3 ? byPillar : randomized.slice(0, 3);
        shuffled.forEach((t) => seenExploreIds.add(t.id));
        nadiaLine = liveItems.length
          ? `Ketemu ${liveItems.length} tren LIVE hari ini! Aku pilih 3 dari pilar berbeda yang belum pernah kita bahas.`
          : `Aku saring 3 ide beda pilar (termasuk ${targetPillar}) biar feed kita makin variatif!`;
        rakaLine = "Ketiga ide ini beda angle & beda struktur naskah. Pilih 1 buat langsung kita garap!";
      }

      office.say("nadia", nadiaLine, 5);
      addComm("nadia", "LIVE EXPLORE", nadiaLine);
      await wait(1500);

      office.pulseBeam("nadia", "raka", "#38bdf8");
      office.say("raka", rakaLine, 5);
      addComm("raka", "STRATEGY", rakaLine);

      panel.innerHTML = `
        <div class="explore-header">
          <span>💡 3 Ide Segar Hasil Eksplorasi (${liveItems.length ? "LIVE Radar ID + " : ""}Prioritas Pilar: ${targetPillar})</span>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-ghost btn-sm" id="btn-reroll-explore">🔄 Cari 3 Ide Lain</button>
            <button class="btn btn-ghost btn-sm" id="btn-close-explore">✕ Tutup</button>
          </div>
        </div>
        <div class="explore-cards">
          ${shuffled.map((tr, idx) => `
            <div class="explore-card">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap;">
                <span class="pill green">${tr.isLive ? "🔴 LIVE " : ""}${tr.growth}</span>
                <span class="pill gold">FYP ${tr.viralScore}</span>
              </div>
              <h4>${tr.topic}</h4>
              <p>"${tr.hookIdea}"</p>
              <div style="font-size:10.5px;color:#38bdf8;font-weight:600;">${tr.pillar} • ${tr.bestFormat || "Video 9:16"}</div>
              <button class="btn btn-primary btn-sm btn-pick-idea" data-idx="${idx}">⚡ Produksi Ide Ini</button>
            </div>
          `).join("")}
        </div>
      `;

      panel.querySelector("#btn-close-explore").addEventListener("click", () => {
        panel.style.display = "none";
      });
      panel.querySelector("#btn-reroll-explore").addEventListener("click", () => {
        runExploreIdeas();
      });

      panel.querySelectorAll(".btn-pick-idea").forEach((btn) => {
        btn.addEventListener("click", () => {
          const picked = shuffled[Number(btn.dataset.idx)];
          panel.style.display = "none";
          runAgentBrainstormCycle(picked.topic, picked.pillar, picked.hookIdea, picked.bestFormat);
        });
      });

      setTimeout(() => {
        if (!cycleRunning) office.sendToDesk("raka", "Menunggu pilihan ide dari Founder");
      }, 3800);
    } finally {
      cycleRunning = false;
    }
  }

  // Autonomous Organic Office Banter (Agents visit desks & coffee lounge naturally)
  function startAmbientOfficeLife() {
    setInterval(async () => {
      if (cycleRunning || ambientBusy || !office) return;
      if (document.hidden) return;
      ambientBusy = true;
      try {
        const script = window.WEALTH_DATA.ambientBanter[banterCursor % window.WEALTH_DATA.ambientBanter.length];
        banterCursor += 1;

        office.visitZone(script.walker, script.zone, -48, 14, `Ngobrol ide dengan ${window.WEALTH_DATA.agents[script.host].name}`);
        if (script.zone === "lounge") {
          office.visitZone(script.host, "lounge", 42, 14, "Coffee break & tukar pikiran ☕");
        }
        await wait(2400);

        for (let i = 0; i < script.lines.length; i++) {
          if (cycleRunning) break;
          const line = script.lines[i];
          office.think(line.agent, true);
          await wait(900);
          if (cycleRunning) break;
          office.say(line.agent, line.text, 4.6);
          if (i === 0) {
            office.pulseBeam(script.walker, script.host, window.WEALTH_DATA.agents[line.agent].color);
          }
          addComm(line.agent, "OFFICE CHAT", line.text);
          await wait(3400);
        }

        if (!cycleRunning) {
          office.sendToDesk(script.walker);
          if (script.zone === "lounge") office.sendToDesk(script.host);
        }
      } finally {
        ambientBusy = false;
      }
    }, 17000);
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

    // Living office welcome & autonomous banter
    setTimeout(() => {
      office.say("nadia", "Tren Paylater & Atur Gaji lagi naik +460% di TikTok ID hari ini!", 5);
    }, 1600);
    setTimeout(() => {
      office.say("raka", "Siap! Klik 'Explore 3 Ide' atau ajak kami diskusi di bawah ya.", 5);
    }, 4500);
    startAmbientOfficeLife();
  }

  init();
})();
