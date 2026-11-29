// WealthMind HQ - Interactive Virtual Office Room Engine (HTML5 Canvas)

class VirtualOfficeEngine {
  constructor(canvas, onSelectAgent) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onSelectAgent = onSelectAgent;
    this.logicalWidth = 1000;
    this.logicalHeight = 560;
    this.time = 0;
    this.selectedAgentId = "raka";
    this.activeBeams = []; // { from, to, color, ttl, maxTtl }
    this.meetingActive = false;
    this.phaseLabel = "OPERATIONAL • AUTONOMOUS MONITORING";

    this.zones = {
      strategy: { x: 40, y: 40, w: 280, h: 195, label: "STRATEGY DESK", sub: "Raka • Finance Copywriter", color: "#10b981", seat: { x: 180, y: 155 } },
      analytics: { x: 680, y: 40, w: 280, h: 195, label: "TREND & ANALYTICS BAY", sub: "Nadia • TikTok Growth", color: "#38bdf8", seat: { x: 820, y: 155 } },
      design: { x: 40, y: 325, w: 280, h: 195, label: "DESIGN STUDIO", sub: "Bima • Product Designer", color: "#f59e0b", seat: { x: 180, y: 440 } },
      pm: { x: 680, y: 325, w: 280, h: 195, label: "PM COMMAND & PUBLISHER", sub: "Sinta • Project Manager", color: "#a78bfa", seat: { x: 820, y: 440 } },
      lounge: { x: 375, y: 35, w: 250, h: 95, label: "COFFEE & RECHARGE", sub: "Lounge", color: "#64748b", seat: { x: 500, y: 92 } },
      meeting: { x: 375, y: 195, w: 250, h: 175, label: "WAR ROOM / MEETING", sub: "Brainstorm & Research Sync", color: "#f5c451", center: { x: 500, y: 282 } }
    };

    this.meetingSeats = {
      raka: { x: 432, y: 248 },
      nadia: { x: 568, y: 248 },
      bima: { x: 432, y: 318 },
      sinta: { x: 568, y: 318 }
    };

    this.entities = {};
    Object.values(window.WEALTH_DATA.agents).forEach((ag) => {
      const seat = this.zones[ag.deskZone].seat;
      this.entities[ag.id] = {
        ...ag,
        x: seat.x,
        y: seat.y,
        targetX: seat.x,
        targetY: seat.y,
        speed: 2.5,
        bubble: "",
        bubbleTimer: 0,
        thinking: false,
        energy: 88 + Math.floor(Math.random() * 11),
        activity: ag.status,
        walking: false
      };
    });

    this.bindEvents();
    this.resize();
    window.addEventListener("resize", () => this.resize());
    this.loop();
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(320, rect.width);
    const height = width * (this.logicalHeight / this.logicalWidth);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.scaleX = this.canvas.width / this.logicalWidth;
    this.scaleY = this.canvas.height / this.logicalHeight;
  }

  bindEvents() {
    this.canvas.addEventListener("click", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const lx = ((e.clientX - rect.left) / rect.width) * this.logicalWidth;
      const ly = ((e.clientY - rect.top) / rect.height) * this.logicalHeight;

      for (const id of Object.keys(this.entities)) {
        const ag = this.entities[id];
        const dist = Math.hypot(lx - ag.x, ly - ag.y);
        if (dist <= 34) {
          this.selectedAgentId = id;
          if (this.onSelectAgent) this.onSelectAgent(id);
          return;
        }
      }
    });
  }

  moveAgentTo(agentId, x, y, activityText) {
    const ag = this.entities[agentId];
    if (!ag) return;
    ag.targetX = x;
    ag.targetY = y;
    if (activityText) ag.activity = activityText;
  }

  sendToDesk(agentId, activityText) {
    const ag = this.entities[agentId];
    if (!ag) return;
    const seat = this.zones[ag.deskZone].seat;
    this.moveAgentTo(agentId, seat.x, seat.y, activityText || ag.status);
  }

  gatherForMeeting(phaseLabel) {
    this.meetingActive = true;
    this.phaseLabel = phaseLabel || "WAR ROOM MEETING • BRAINSTORMING";
    Object.keys(this.meetingSeats).forEach((id) => {
      const seat = this.meetingSeats[id];
      this.moveAgentTo(id, seat.x, seat.y, "Diskusi strategi di War Room");
    });
  }

  returnAllToDesks(phaseLabel) {
    this.meetingActive = false;
    this.phaseLabel = phaseLabel || "OPERATIONAL • EXECUTING PIPELINE";
    Object.keys(this.entities).forEach((id) => {
      this.sendToDesk(id);
    });
  }

  say(agentId, text, durationSec = 5.5) {
    const ag = this.entities[agentId];
    if (!ag) return;
    ag.thinking = false;
    ag.bubble = text;
    ag.bubbleTimer = durationSec * 60;
  }

  think(agentId, isThinking, activityText) {
    const ag = this.entities[agentId];
    if (!ag) return;
    ag.thinking = !!isThinking;
    if (activityText) ag.activity = activityText;
  }

  visitZone(agentId, zoneKey, offsetX = 0, offsetY = 0, activityText) {
    const z = this.zones[zoneKey];
    if (!z) return;
    const base = z.seat || z.center;
    this.moveAgentTo(agentId, base.x + offsetX, base.y + offsetY, activityText);
  }

  pulseBeam(fromId, toId, color) {
    this.activeBeams.push({
      from: fromId,
      to: toId,
      color: color || "#10b981",
      ttl: 90,
      maxTtl: 90
    });
  }

  setPhase(label) {
    this.phaseLabel = label;
  }

  update() {
    this.time += 0.03;

    Object.values(this.entities).forEach((ag) => {
      const dx = ag.targetX - ag.x;
      const dy = ag.targetY - ag.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 2) {
        ag.x += (dx / dist) * Math.min(ag.speed, dist);
        ag.y += (dy / dist) * Math.min(ag.speed, dist);
        ag.walking = true;
      } else {
        ag.x = ag.targetX;
        ag.y = ag.targetY;
        ag.walking = false;
      }
      if (ag.bubbleTimer > 0) {
        ag.bubbleTimer -= 1;
        if (ag.bubbleTimer <= 0) ag.bubble = "";
      }
    });

    this.activeBeams = this.activeBeams.filter((b) => {
      b.ttl -= 1;
      return b.ttl > 0;
    });
  }

  drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  drawFloor(ctx) {
    // Deep office floor gradient
    const bg = ctx.createRadialGradient(500, 280, 60, 500, 280, 620);
    bg.addColorStop(0, "#131c2e");
    bg.addColorStop(1, "#090e1a");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.logicalWidth, this.logicalHeight);

    // Subtle architectural tile grid
    ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.logicalWidth; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.logicalHeight);
      ctx.stroke();
    }
    for (let y = 0; y <= this.logicalHeight; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.logicalWidth, y);
      ctx.stroke();
    }

    // Outer office glass perimeter
    ctx.strokeStyle = "rgba(56, 189, 248, 0.18)";
    ctx.lineWidth = 2;
    this.drawRoundRect(ctx, 18, 18, this.logicalWidth - 36, this.logicalHeight - 36, 18);
    ctx.stroke();
  }

  drawZoneBox(ctx, z) {
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
    ctx.strokeStyle = z.color + "44";
    ctx.lineWidth = 1.5;
    this.drawRoundRect(ctx, z.x, z.y, z.w, z.h, 14);
    ctx.fill();
    ctx.stroke();

    // Top accent bar
    ctx.fillStyle = z.color;
    this.drawRoundRect(ctx, z.x + 14, z.y + 10, 28, 3, 2);
    ctx.fill();

    // Label
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 11px Inter, system-ui, sans-serif";
    ctx.fillText(z.label, z.x + 14, z.y + 28);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 10px Inter, system-ui, sans-serif";
    ctx.fillText(z.sub, z.x + 14, z.y + 42);
    ctx.restore();
  }

  drawFurniture(ctx) {
    // Draw the 4 agent desks & lounge
    ["strategy", "analytics", "design", "pm", "lounge"].forEach((key) => {
      this.drawZoneBox(ctx, this.zones[key]);
    });

    // Strategy Desk Furniture (Top-Left)
    this.drawDeskStation(ctx, 115, 92, 130, 38, "#10b981", "script");
    // Analytics Desk Furniture (Top-Right)
    this.drawDeskStation(ctx, 755, 92, 130, 38, "#38bdf8", "chart");
    // Design Desk Furniture (Bottom-Left)
    this.drawDeskStation(ctx, 115, 378, 130, 38, "#f59e0b", "carousel");
    // PM Desk Furniture (Bottom-Right)
    this.drawDeskStation(ctx, 755, 378, 130, 38, "#a78bfa", "kanban");

    // Coffee Lounge details
    ctx.fillStyle = "#1e293b";
    this.drawRoundRect(ctx, 410, 72, 74, 34, 8);
    ctx.fill();
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(430, 89, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#334155";
    this.drawRoundRect(ctx, 518, 70, 82, 36, 10);
    ctx.fill();

    // Office Plants
    this.drawPlant(ctx, 336, 56);
    this.drawPlant(ctx, 658, 56);
    this.drawPlant(ctx, 336, 504);
    this.drawPlant(ctx, 658, 504);

    // Central War Room / Meeting Table
    const m = this.zones.meeting;
    ctx.save();
    // Ambient glow when meeting active
    const glowRadius = this.meetingActive ? 135 + Math.sin(this.time * 2) * 8 : 95;
    const glow = ctx.createRadialGradient(m.center.x, m.center.y, 10, m.center.x, m.center.y, glowRadius);
    glow.addColorStop(0, this.meetingActive ? "rgba(245, 196, 81, 0.25)" : "rgba(56, 189, 248, 0.10)");
    glow.addColorStop(1, "rgba(15, 23, 42, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(m.center.x, m.center.y, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    // Table surface
    ctx.fillStyle = "#162033";
    ctx.strokeStyle = this.meetingActive ? "#f5c451" : "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = this.meetingActive ? 2.2 : 1.5;
    this.drawRoundRect(ctx, m.center.x - 76, m.center.y - 44, 152, 88, 34);
    ctx.fill();
    ctx.stroke();

    // Holographic center ring
    ctx.strokeStyle = this.meetingActive ? "rgba(245, 196, 81, 0.75)" : "rgba(16, 185, 129, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(m.center.x, m.center.y, 20 + Math.sin(this.time * 1.6) * 2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = this.meetingActive ? "#fde68a" : "#94a3b8";
    ctx.font = "700 9px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("WAR ROOM", m.center.x, m.center.y + 3);
    ctx.textAlign = "left";
    ctx.restore();

    // TikTok Auto-Publisher Server Rack (Bottom Center)
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.strokeStyle = "rgba(16, 185, 129, 0.45)";
    ctx.lineWidth = 1.5;
    this.drawRoundRect(ctx, 405, 466, 190, 56, 10);
    ctx.fill();
    ctx.stroke();

    const pulse = (Math.sin(this.time * 3) + 1) / 2;
    ctx.fillStyle = `rgba(16, 185, 129, ${0.45 + pulse * 0.55})`;
    ctx.beginPath();
    ctx.arc(424, 494, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f1f5f9";
    ctx.font = "700 10px Inter, system-ui, sans-serif";
    ctx.fillText("TIKTOK AUTO-PUBLISHER", 438, 490);
    ctx.fillStyle = "#34d399";
    ctx.font = "500 9.5px Inter, system-ui, sans-serif";
    ctx.fillText("SYNC READY • PRIME-TIME QUEUE", 438, 505);
    ctx.restore();
  }

  drawDeskStation(ctx, x, y, w, h, color, screenType) {
    ctx.save();
    // Desk body
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.lineWidth = 1;
    this.drawRoundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    // Monitor screen
    ctx.fillStyle = "#0b1120";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    this.drawRoundRect(ctx, x + 22, y + 6, 86, 22, 4);
    ctx.fill();
    ctx.stroke();

    // Mini animated screen visuals
    if (screenType === "chart") {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 28, y + 23);
      ctx.lineTo(x + 48, y + 18);
      ctx.lineTo(x + 68, y + 20);
      ctx.lineTo(x + 86, y + 12 + Math.sin(this.time * 2) * 2);
      ctx.lineTo(x + 102, y + 10);
      ctx.stroke();
    } else if (screenType === "carousel") {
      ctx.fillStyle = color + "aa";
      ctx.fillRect(x + 32, y + 10, 12, 14);
      ctx.fillRect(x + 50, y + 10, 12, 14);
      ctx.fillRect(x + 68, y + 10, 12, 14);
      ctx.fillStyle = "#ffffff55";
      ctx.fillRect(x + 86, y + 10, 12, 14);
    } else if (screenType === "kanban") {
      ctx.fillStyle = color;
      ctx.fillRect(x + 30, y + 11, 20, 4);
      ctx.fillRect(x + 56, y + 11, 20, 4);
      ctx.fillRect(x + 82, y + 11, 18, 4);
      ctx.fillStyle = "#34d399";
      ctx.fillRect(x + 30, y + 18, 14, 4);
      ctx.fillRect(x + 56, y + 18, 18, 4);
    } else {
      ctx.fillStyle = color + "cc";
      ctx.fillRect(x + 30, y + 11, 48, 3);
      ctx.fillRect(x + 30, y + 17, 66, 3);
      ctx.fillRect(x + 30, y + 22, 34, 2);
    }
    ctx.restore();
  }

  drawPlant(ctx, x, y) {
    ctx.save();
    ctx.fillStyle = "#064e3b";
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#10b981";
    ctx.beginPath();
    ctx.arc(x - 3, y - 3, 5, 0, Math.PI * 2);
    ctx.arc(x + 4, y - 1, 4.5, 0, Math.PI * 2);
    ctx.arc(x, y + 4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawBeams(ctx) {
    this.activeBeams.forEach((b) => {
      const a = this.entities[b.from];
      const c = this.entities[b.to];
      if (!a || !c) return;
      const alpha = b.ttl / b.maxTtl;
      ctx.save();
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -this.time * 24;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();

      // Traveling data packet
      const progress = 1 - alpha;
      const px = a.x + (c.x - a.x) * progress;
      const py = a.y + (c.y - a.y) * progress;
      ctx.setLineDash([]);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  drawAgents(ctx) {
    Object.values(this.entities).forEach((ag) => {
      const bob = ag.walking ? Math.sin(this.time * 8) * 3 : Math.sin(this.time * 2.2 + ag.x) * 1.4;
      const y = ag.y + bob;
      const isSelected = this.selectedAgentId === ag.id;

      ctx.save();

      // Selection ring
      if (isSelected) {
        ctx.strokeStyle = ag.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ag.x, y, 27 + Math.sin(this.time * 3) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Soft ambient aura
      const aura = ctx.createRadialGradient(ag.x, y, 4, ag.x, y, 28);
      aura.addColorStop(0, ag.color + "55");
      aura.addColorStop(1, ag.color + "00");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(ag.x, y, 28, 0, Math.PI * 2);
      ctx.fill();

      // Avatar circle
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = ag.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(ag.x, y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Initials
      ctx.fillStyle = "#f8fafc";
      ctx.font = "800 12px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(ag.avatar, ag.x, y + 1);

      // Online green dot
      ctx.fillStyle = "#22c55e";
      ctx.beginPath();
      ctx.arc(ag.x + 13, y - 13, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Nameplate pill
      const nameText = `${ag.name} • ${ag.badge}`;
      ctx.font = "700 9.5px Inter, system-ui, sans-serif";
      const pillW = ctx.measureText(nameText).width + 14;
      ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
      ctx.strokeStyle = ag.color + "88";
      ctx.lineWidth = 1;
      this.drawRoundRect(ctx, ag.x - pillW / 2, y + 23, pillW, 18, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e2e8f0";
      ctx.fillText(nameText, ag.x, y + 32);

      ctx.restore();
    });

    // Draw thinking indicators & speech bubbles on top layer
    Object.values(this.entities).forEach((ag) => {
      if (ag.thinking && !ag.bubble) {
        this.drawThinkingBadge(ctx, ag.x, ag.y - 34, ag.color);
      }
      if (ag.bubble) {
        this.drawSpeechBubble(ctx, ag.x, ag.y - 34, ag.bubble, ag.color);
      }
    });
  }

  drawThinkingBadge(ctx, x, y, color) {
    ctx.save();
    const dots = ".".repeat((Math.floor(this.time * 2.5) % 3) + 1);
    const label = `💭 Berpikir${dots}`;
    ctx.font = "700 10px Inter, system-ui, sans-serif";
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    this.drawRoundRect(ctx, x - w / 2, y - 22, w, 22, 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fde68a";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x, y - 11);
    ctx.restore();
  }

  drawSpeechBubble(ctx, x, y, text, color) {
    ctx.save();
    ctx.font = "600 10.5px Inter, system-ui, sans-serif";
    const maxW = 200;
    const words = text.split(" ");
    const lines = [];
    let line = "";
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxW && line) {
        lines.push(line);
        line = w;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);

    const boxW = Math.min(maxW + 18, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 20);
    const boxH = lines.length * 14 + 14;
    const bx = Math.max(24, Math.min(this.logicalWidth - boxW - 24, x - boxW / 2));
    const by = Math.max(24, y - boxH);

    ctx.fillStyle = "rgba(15, 23, 42, 0.96)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    this.drawRoundRect(ctx, bx, by, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f8fafc";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    lines.forEach((l, i) => {
      ctx.fillText(l, bx + 10, by + 7 + i * 14);
    });
    ctx.restore();
  }

  drawHudOverlay(ctx) {
    ctx.save();
    // Live phase status pill at bottom-left of office
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.lineWidth = 1;
    this.drawRoundRect(ctx, 355, 528, 290, 22, 11);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "700 9.5px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(this.phaseLabel, 500, 542);
    ctx.restore();
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.scaleX, this.scaleY);
    this.drawFloor(ctx);
    this.drawFurniture(ctx);
    this.drawBeams(ctx);
    this.drawAgents(ctx);
    this.drawHudOverlay(ctx);
    ctx.restore();
  }

  loop() {
    this.update();
    this.render();
    requestAnimationFrame(() => this.loop());
  }
}

window.VirtualOfficeEngine = VirtualOfficeEngine;
