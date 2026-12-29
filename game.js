(() => {
  "use strict";

  const WATCH_DURATION = 60;
  const WORLD_DEGREES = 360;
  const FOV_DEGREES = 90;
  const PAN_SPEED_DEG = 85;
  const TARGET_COUNT = 5;

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const frame = document.getElementById("canvas-frame");

  const hudBearing = document.getElementById("hud-bearing");
  const hudScore = document.getElementById("hud-score");
  const hudTime = document.getElementById("hud-time");
  const finalScoreEl = document.getElementById("final-score");
  const statusMessage = document.getElementById("status-message");

  const overlayMenu = document.getElementById("overlay-menu");
  const overlayPause = document.getElementById("overlay-pause");
  const overlayGameOver = document.getElementById("overlay-gameover");

  const btnStart = document.getElementById("btn-start");
  const btnPause = document.getElementById("btn-pause");
  const btnResume = document.getElementById("btn-resume");
  const btnRestart = document.getElementById("btn-restart");
  const btnPauseRestart = document.getElementById("btn-pause-restart");
  const btnPlayAgain = document.getElementById("btn-play-again");

  const state = {
    mode: "menu", // menu | playing | paused | gameover
    width: 0,
    height: 0,
    dpr: 1,
    bearing: 0,
    reticleOffsetX: 0,
    reticleOffsetY: 0,
    score: 0,
    timeLeft: WATCH_DURATION,
    elapsed: 0,
    pulseFlash: 0,
    keys: new Set(),
    dragging: false,
    lastPointerX: 0,
    targets: [],
    ripples: [],
  };

  function normalizeDeg(deg) {
    return ((deg % WORLD_DEGREES) + WORLD_DEGREES) % WORLD_DEGREES;
  }

  function shortestAngleDelta(fromDeg, toDeg) {
    let delta = normalizeDeg(toDeg) - normalizeDeg(fromDeg);
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    return delta;
  }

  function formatBearing(deg) {
    return `${String(Math.round(normalizeDeg(deg)) % 360).padStart(3, "0")}°`;
  }

  function setStatus(text) {
    statusMessage.textContent = text;
  }

  function createTarget(existing = []) {
    let angle = Math.random() * WORLD_DEGREES;
    for (let attempt = 0; attempt < 12; attempt++) {
      const tooClose = existing.some((t) => Math.abs(shortestAngleDelta(t.angle, angle)) < 22);
      if (!tooClose) break;
      angle = Math.random() * WORLD_DEGREES;
    }

    return {
      angle,
      elevation: (Math.random() - 0.5) * 0.14, // relative to horizon
      drift: (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 8),
      phase: Math.random() * Math.PI * 2,
      radius: 14 + Math.random() * 6,
      locked: false,
      lockFade: 1,
    };
  }

  function seedTargets() {
    state.targets = [];
    for (let i = 0; i < TARGET_COUNT; i++) {
      state.targets.push(createTarget(state.targets));
    }
  }

  function updateHUD() {
    hudBearing.textContent = formatBearing(state.bearing);
    hudScore.textContent = String(state.score);
    hudTime.textContent = `${Math.max(0, Math.ceil(state.timeLeft))}s`;
  }

  function setMode(nextMode) {
    state.mode = nextMode;
    overlayMenu.classList.toggle("hidden", nextMode !== "menu");
    overlayPause.classList.toggle("hidden", nextMode !== "paused");
    overlayGameOver.classList.toggle("hidden", nextMode !== "gameover");
    btnPause.disabled = nextMode !== "playing" && nextMode !== "paused";
    btnPause.textContent = nextMode === "paused" ? "Resume" : "Pause";

    if (nextMode === "menu") {
      setStatus("Ready — press Launch Periscope to begin Phase 01 watch.");
    } else if (nextMode === "playing") {
      setStatus("Watch active — sweep horizon and lock Fresnel beacons.");
    } else if (nextMode === "paused") {
      setStatus("Watch paused.");
    } else if (nextMode === "gameover") {
      finalScoreEl.textContent = String(state.score);
      setStatus(`Watch complete — ${state.score} beacon(s) logged.`);
    }
  }

  function resetGame(startImmediately = false) {
    state.bearing = 0;
    state.reticleOffsetX = 0;
    state.reticleOffsetY = 0;
    state.score = 0;
    state.timeLeft = WATCH_DURATION;
    state.pulseFlash = 0;
    state.ripples = [];
    seedTargets();
    updateHUD();
    setMode(startImmediately ? "playing" : "menu");
  }

  function togglePause() {
    if (state.mode === "playing") {
      setMode("paused");
    } else if (state.mode === "paused") {
      setMode("playing");
    }
  }

  function attemptLock() {
    if (state.mode !== "playing") return;

    const cx = state.width * 0.5 + state.reticleOffsetX;
    const horizonY = state.height * 0.54;
    const cy = horizonY + state.reticleOffsetY;
    const lensRadius = Math.min(state.width, state.height) * 0.44;

    state.pulseFlash = 1;
    state.ripples.push({ x: cx, y: cy, radius: 10, maxRadius: 72, alpha: 0.9 });

    let bestTarget = null;
    let bestDist = Infinity;

    for (const target of state.targets) {
      if (target.locked) continue;
      const deltaDeg = shortestAngleDelta(state.bearing, target.angle);
      if (Math.abs(deltaDeg) > FOV_DEGREES * 0.65) continue;

      const tx = state.width * 0.5 + (deltaDeg / (FOV_DEGREES * 0.5)) * lensRadius;
      const ty = horizonY + target.elevation * lensRadius + Math.sin(state.elapsed * 2.2 + target.phase) * 4;
      const dist = Math.hypot(cx - tx, cy - ty);
      const hitRadius = target.radius + 26;

      if (dist <= hitRadius && dist < bestDist) {
        bestDist = dist;
        bestTarget = target;
      }
    }

    if (bestTarget) {
      bestTarget.locked = true;
      state.score += 1;
      setStatus(`Beacon locked at ${formatBearing(bestTarget.angle)} (+1).`);
      updateHUD();
    } else {
      setStatus("No beacon inside reticle — keep sweeping.");
    }
  }

  function resize() {
    const rect = frame.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    state.width = width;
    state.height = height;
    state.dpr = dpr;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function update(dt) {
    state.elapsed += dt;

    if (state.pulseFlash > 0) {
      state.pulseFlash = Math.max(0, state.pulseFlash - dt * 3.2);
    }

    for (let i = state.ripples.length - 1; i >= 0; i--) {
      const r = state.ripples[i];
      r.radius += dt * 165;
      r.alpha -= dt * 1.9;
      if (r.alpha <= 0) state.ripples.splice(i, 1);
    }

    if (state.mode !== "playing") {
      if (state.mode === "menu") {
        state.bearing = normalizeDeg(state.bearing + dt * 8);
      }
      return;
    }

    const left = state.keys.has("ArrowLeft") || state.keys.has("KeyA");
    const right = state.keys.has("ArrowRight") || state.keys.has("KeyD");
    if (left) state.bearing = normalizeDeg(state.bearing - PAN_SPEED_DEG * dt);
    if (right) state.bearing = normalizeDeg(state.bearing + PAN_SPEED_DEG * dt);

    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      updateHUD();
      setMode("gameover");
      return;
    }

    for (let i = 0; i < state.targets.length; i++) {
      const t = state.targets[i];
      t.angle = normalizeDeg(t.angle + t.drift * dt);
      if (t.locked) {
        t.lockFade -= dt * 1.8;
        if (t.lockFade <= 0) {
          state.targets[i] = createTarget(state.targets);
        }
      }
    }

    updateHUD();
  }

  function drawSkyAndSea(cx, cy, horizonY, r) {
    const skyGrad = ctx.createLinearGradient(0, cy - r, 0, horizonY);
    skyGrad.addColorStop(0, "#05111b");
    skyGrad.addColorStop(0.7, "#0d2a3d");
    skyGrad.addColorStop(1, "#1e5166");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(cx - r, cy - r, r * 2, horizonY - (cy - r));

    const seaGrad = ctx.createLinearGradient(0, horizonY, 0, cy + r);
    seaGrad.addColorStop(0, "#0f3b4d");
    seaGrad.addColorStop(0.35, "#07202c");
    seaGrad.addColorStop(1, "#030b12");
    ctx.fillStyle = seaGrad;
    ctx.fillRect(cx - r, horizonY, r * 2, cy + r - horizonY);

    // Subtle animated horizon wave lines
    ctx.strokeStyle = "rgba(82, 229, 207, 0.22)";
    ctx.lineWidth = 1.25;
    for (let row = 0; row < 5; row++) {
      const yBase = horizonY + 8 + row * (r * 0.14);
      ctx.beginPath();
      for (let x = cx - r; x <= cx + r; x += 14) {
        const wave = Math.sin(x * 0.025 + state.elapsed * (1.2 + row * 0.25) + row) * (1.8 + row * 0.6);
        if (x === cx - r) ctx.moveTo(x, yBase + wave);
        else ctx.lineTo(x, yBase + wave);
      }
      ctx.stroke();
    }

    // Horizon rule
    ctx.strokeStyle = "rgba(114, 240, 221, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - r, horizonY);
    ctx.lineTo(cx + r, horizonY);
    ctx.stroke();
  }

  function drawBearingTicks(cx, horizonY, r) {
    ctx.save();
    ctx.font = '11px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";

    const startDeg = Math.floor((state.bearing - FOV_DEGREES * 0.6) / 10) * 10;
    const endDeg = Math.ceil((state.bearing + FOV_DEGREES * 0.6) / 10) * 10;

    for (let deg = startDeg; deg <= endDeg; deg += 10) {
      const delta = deg - state.bearing;
      const x = cx + (delta / (FOV_DEGREES * 0.5)) * r;
      const isMajor = normalizeDeg(deg) % 30 === 0;
      const tickH = isMajor ? 14 : 7;

      ctx.strokeStyle = isMajor ? "rgba(82, 229, 207, 0.78)" : "rgba(82, 229, 207, 0.35)";
      ctx.lineWidth = isMajor ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(x, horizonY - 2);
      ctx.lineTo(x, horizonY - 2 - tickH);
      ctx.stroke();

      if (isMajor) {
        ctx.fillStyle = "rgba(230, 246, 247, 0.85)";
        ctx.fillText(`${String(normalizeDeg(deg)).padStart(3, "0")}°`, x, horizonY - 20);
      }
    }
    ctx.restore();
  }

  function drawTargets(cx, horizonY, r) {
    for (const target of state.targets) {
      const deltaDeg = shortestAngleDelta(state.bearing, target.angle);
      if (Math.abs(deltaDeg) > FOV_DEGREES * 0.65) continue;

      const x = cx + (deltaDeg / (FOV_DEGREES * 0.5)) * r;
      const bob = Math.sin(state.elapsed * 2.2 + target.phase) * 4;
      const y = horizonY + target.elevation * r + bob;
      const pulse = 0.7 + Math.sin(state.elapsed * 5 + target.phase) * 0.3;
      const alpha = target.locked ? Math.max(0, target.lockFade) : 1;

      ctx.save();
      ctx.globalAlpha = alpha;

      // Fresnel beacon glow
      const glow = ctx.createRadialGradient(x, y, 2, x, y, target.radius * 2.2);
      glow.addColorStop(0, target.locked ? "rgba(82, 229, 207, 0.9)" : `rgba(255, 190, 85, ${0.85 * pulse})`);
      glow.addColorStop(0.5, target.locked ? "rgba(82, 229, 207, 0.25)" : "rgba(255, 190, 85, 0.22)");
      glow.addColorStop(1, "rgba(255, 190, 85, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, target.radius * 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Core beacon ring
      ctx.strokeStyle = target.locked ? "#52e5cf" : "#ffbe55";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, target.radius * 0.7, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = target.locked ? "#e6f6f7" : "#fff1cf";
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  function drawFresnelRings(cx, cy, r) {
    ctx.save();
    const ringCount = 6;
    for (let i = 1; i <= ringCount; i++) {
      const rr = (r * i) / (ringCount + 0.3);
      ctx.strokeStyle = i % 2 === 0 ? "rgba(82, 229, 207, 0.14)" : "rgba(230, 246, 247, 0.08)";
      ctx.lineWidth = i === ringCount ? 1.5 : 1;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle radial Fresnel prism spokes
    ctx.strokeStyle = "rgba(82, 229, 207, 0.08)";
    ctx.lineWidth = 1;
    for (let a = 0; a < 12; a++) {
      const angle = (a * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * (r * 0.2), cy + Math.sin(angle) * (r * 0.2));
      ctx.lineTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawReticle(cx, horizonY) {
    const rx = cx + state.reticleOffsetX;
    const ry = horizonY + state.reticleOffsetY;

    ctx.save();
    const color = state.pulseFlash > 0.2 ? "#fff1cf" : "#52e5cf";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;

    // Crosshair lines
    ctx.beginPath();
    ctx.moveTo(rx - 28, ry);
    ctx.lineTo(rx - 9, ry);
    ctx.moveTo(rx + 9, ry);
    ctx.lineTo(rx + 28, ry);
    ctx.moveTo(rx, ry - 28);
    ctx.lineTo(rx, ry - 9);
    ctx.moveTo(rx, ry + 9);
    ctx.lineTo(rx, ry + 28);
    ctx.stroke();

    // Inner lock ring
    ctx.beginPath();
    ctx.arc(rx, ry, 16 + state.pulseFlash * 6, 0, Math.PI * 2);
    ctx.stroke();

    // Lock ripples
    for (const ripple of state.ripples) {
      ctx.strokeStyle = `rgba(82, 229, 207, ${Math.max(0, ripple.alpha)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function render() {
    const w = state.width;
    const h = state.height;
    if (w <= 0 || h <= 0) return;

    const cx = w * 0.5;
    const cy = h * 0.5;
    const horizonY = h * 0.54;
    const lensRadius = Math.min(w, h) * 0.44;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#03090f";
    ctx.fillRect(0, 0, w, h);

    // Clip to Fresnel periscope viewport
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, lensRadius, 0, Math.PI * 2);
    ctx.clip();

    drawSkyAndSea(cx, cy, horizonY, lensRadius);
    drawBearingTicks(cx, horizonY, lensRadius);
    drawTargets(cx, horizonY, lensRadius);
    drawFresnelRings(cx, cy, lensRadius);
    drawReticle(cx, horizonY);

    // Soft lens vignette
    const vignette = ctx.createRadialGradient(cx, cy, lensRadius * 0.55, cx, cy, lensRadius);
    vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignette.addColorStop(1, "rgba(0, 0, 0, 0.55)");
    ctx.fillStyle = vignette;
    ctx.fillRect(cx - lensRadius, cy - lensRadius, lensRadius * 2, lensRadius * 2);

    ctx.restore();

    // Outer brass/teal bezel ring
    ctx.strokeStyle = "rgba(82, 229, 207, 0.5)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, lensRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, lensRadius + 8, 0, Math.PI * 2);
    ctx.stroke();
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Input listeners
  window.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    state.keys.add(e.code);

    if (e.code === "Space" && state.mode === "playing") {
      attemptLock();
    } else if (e.code === "KeyP") {
      togglePause();
    } else if (e.code === "KeyR") {
      resetGame(state.mode === "playing" || state.mode === "gameover");
    }
  });

  window.addEventListener("keyup", (e) => {
    state.keys.delete(e.code);
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (state.mode !== "playing") return;
    state.dragging = true;
    state.lastPointerX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
    attemptLock();
  });

  canvas.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    const lensRadius = Math.min(rect.width, rect.height) * 0.44;
    const dx = e.clientX - (rect.left + rect.width * 0.5);
    const dy = e.clientY - (rect.top + rect.height * 0.54);
    const maxOffset = lensRadius * 0.55;

    state.reticleOffsetX = Math.max(-maxOffset, Math.min(maxOffset, dx));
    state.reticleOffsetY = Math.max(-maxOffset, Math.min(maxOffset, dy));

    if (state.dragging && state.mode === "playing") {
      const moveX = e.clientX - state.lastPointerX;
      state.lastPointerX = e.clientX;
      state.bearing = normalizeDeg(state.bearing - moveX * 0.25);
    }
  });

  canvas.addEventListener("pointerup", (e) => {
    state.dragging = false;
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  });

  btnStart.addEventListener("click", () => resetGame(true));
  btnPause.addEventListener("click", togglePause);
  btnResume.addEventListener("click", togglePause);
  btnRestart.addEventListener("click", () => resetGame(state.mode !== "menu"));
  btnPauseRestart.addEventListener("click", () => resetGame(true));
  btnPlayAgain.addEventListener("click", () => resetGame(true));

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(frame);
  window.addEventListener("resize", resize);

  resize();
  resetGame(false);
  requestAnimationFrame(loop);
})();
