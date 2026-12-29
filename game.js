(() => {
  "use strict";

  const PLAYER_STORAGE_KEY = "fresnel_periscope_player_v1";
  const SETTINGS_STORAGE_KEY = "fresnel_periscope_settings_v1";
  const SCOREBOARD_STORAGE_KEY = "fresnel_periscope_scoreboard_v1";
  const DEFAULT_WATCH_DURATION = 60;
  const WORLD_DEGREES = 360;
  const DEFAULT_FOV = 90;
  const MIN_FOV = 55;
  const MAX_FOV = 105;
  const PAN_ACCEL_DEG = 320;
  const PAN_MAX_SPEED = 120;
  const PAN_LIMIT_DEG = 140; // Tower bulkhead wall limits: [-140°, +140°]
  const SHADOW_DELAY = 3.0; // Seconds before shadow replays player path
  const TARGET_COUNT = 5;
  const FIXED_DT = 1 / 60;

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const frame = document.getElementById("canvas-frame");

  const hudBearing = document.getElementById("hud-bearing");
  const hudScore = document.getElementById("hud-score");
  const hudObjective = document.getElementById("hud-objective");
  const hudTime = document.getElementById("hud-time");
  const hudLevelBadge = document.getElementById("hud-level-badge");
  const finalScoreEl = document.getElementById("final-score");
  const finalStarsEl = document.getElementById("final-stars");
  const finalBreakdownEl = document.getElementById("final-breakdown");
  const finalBestTextEl = document.getElementById("final-best-text");

  const victoryStarsEl = document.getElementById("victory-stars");
  const victoryScoreEl = document.getElementById("victory-score");
  const victoryBreakdownEl = document.getElementById("victory-breakdown");
  const victoryBestTextEl = document.getElementById("victory-best-text");
  const statusMessage = document.getElementById("status-message");

  const overlayMenu = document.getElementById("overlay-menu");
  const overlayRegister = document.getElementById("overlay-register");
  const overlayInstructions = document.getElementById("overlay-instructions");
  const overlaySettings = document.getElementById("overlay-settings");
  const overlayPause = document.getElementById("overlay-pause");
  const overlayScoreboard = document.getElementById("overlay-scoreboard");
  const overlayVictory = document.getElementById("overlay-victory");
  const overlayGameOver = document.getElementById("overlay-gameover");

  const scoreboardBody = document.getElementById("scoreboard-body");
  const scoreboardReward = document.getElementById("scoreboard-reward");

  const menuPlayerNameEl = document.getElementById("menu-player-name");
  const menuPlayerBestEl = document.getElementById("menu-player-best");

  const registerForm = document.getElementById("register-form");
  const inputPlayerName = document.getElementById("input-player-name");
  const inputPlayerRank = document.getElementById("input-player-rank");
  const registerError = document.getElementById("register-error");

  const settingDuration = document.getElementById("setting-duration");
  const settingFov = document.getElementById("setting-fov");
  const settingSway = document.getElementById("setting-sway");

  const btnStart = document.getElementById("btn-start");
  const btnContinue = document.getElementById("btn-continue");
  const btnLevel1 = document.getElementById("btn-level-1");
  const btnLevel2 = document.getElementById("btn-level-2");
  const btnLevel3 = document.getElementById("btn-level-3");
  const btnLevel4 = document.getElementById("btn-level-4");
  const btnLevel5 = document.getElementById("btn-level-5");
  const btnOpenRegister = document.getElementById("btn-open-register");
  const btnOpenInstructions = document.getElementById("btn-open-instructions");
  const btnOpenSettings = document.getElementById("btn-open-settings");
  const btnOpenScoreboard = document.getElementById("btn-open-scoreboard");
  const btnScoreboardReplay = document.getElementById("btn-scoreboard-replay");
  const btnScoreboardBack = document.getElementById("btn-scoreboard-back");
  const btnRegisterBack = document.getElementById("btn-register-back");
  const btnInstructionsBack = document.getElementById("btn-instructions-back");
  const btnSettingsSave = document.getElementById("btn-settings-save");
  const btnSettingsBack = document.getElementById("btn-settings-back");
  const btnGameOverMenu = document.getElementById("btn-gameover-menu");
  const btnNextLevel = document.getElementById("btn-next-level");
  const btnVictoryRetry = document.getElementById("btn-victory-retry");
  const btnVictoryMenu = document.getElementById("btn-victory-menu");
  const btnPause = document.getElementById("btn-pause");
  const btnResume = document.getElementById("btn-resume");
  const btnRestart = document.getElementById("btn-restart");
  const btnPauseRestart = document.getElementById("btn-pause-restart");
  const btnPlayAgain = document.getElementById("btn-play-again");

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

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function createSeededRandom(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  const rand = createSeededRandom(20261229);

  function loadJSON(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota or privacy-mode errors
    }
  }

  const profile = Object.assign(
    { name: "", rank: "Lookout", bestScore: 0, gamesPlayed: 0, totalStars: 0, unlockedLevel: 1, lastLevel: 1, levelBest: {} },
    loadJSON(PLAYER_STORAGE_KEY, {})
  );

  const settings = Object.assign(
    { duration: DEFAULT_WATCH_DURATION, defaultFov: DEFAULT_FOV, swayEnabled: true },
    loadJSON(SETTINGS_STORAGE_KEY, {})
  );

  const scoreboard = Array.isArray(loadJSON(SCOREBOARD_STORAGE_KEY, []))
    ? loadJSON(SCOREBOARD_STORAGE_KEY, [])
    : [];

  function renderScoreboardUI() {
    if (!scoreboardBody) return;
    scoreboardBody.innerHTML = "";
    const clearedFinal = (profile.unlockedLevel || 1) >= 5 && (profile.levelBest && profile.levelBest[5] > 0);
    if (scoreboardReward) {
      scoreboardReward.textContent = clearedFinal
        ? "🏆 Reward Unlocked: Grand Lighthouse Keeper"
        : "Clear Level 05 to unlock the Grand Lighthouse Keeper reward.";
    }
    if (scoreboard.length === 0) {
      scoreboardBody.innerHTML = '<tr><td colspan="5" style="padding:10px 4px;color:#8fb4bd;text-align:center;">No watches logged yet.</td></tr>';
      return;
    }
    scoreboard.slice(0, 10).forEach((entry, idx) => {
      const tr = document.createElement("tr");
      tr.style.borderBottom = "1px solid rgba(114,214,219,0.1)";
      const safeName = String(entry.name || "Guest Lookout").replace(/[&<>"']/g, (ch) => (
        { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]
      ));
      tr.innerHTML = `
        <td style="padding:6px 4px;color:#8fb4bd;">${idx + 1}</td>
        <td style="padding:6px 4px;">${safeName}</td>
        <td style="padding:6px 4px;">L0${entry.level}</td>
        <td style="padding:6px 4px;color:#ffbe55;">${"★".repeat(entry.stars)}${"☆".repeat(3 - entry.stars)}</td>
        <td style="padding:6px 4px;text-align:right;font-family:var(--font-mono);color:#52e5cf;">${entry.score}</td>
      `;
      scoreboardBody.appendChild(tr);
    });
  }

  function syncProfileUI() {
    if (profile.name) {
      menuPlayerNameEl.textContent = `${profile.rank} ${profile.name}`;
    } else {
      menuPlayerNameEl.textContent = "Unregistered Guest";
    }
    menuPlayerBestEl.textContent = `Best: ${profile.bestScore}`;
    inputPlayerName.value = profile.name;
    inputPlayerRank.value = profile.rank;

    const unlocked = Math.max(1, Math.min(5, Number(profile.unlockedLevel) || 1));
    const last = Math.max(1, Math.min(unlocked, Number(profile.lastLevel) || 1));
    if (btnContinue) {
      btnContinue.textContent = `Continue Game (Level 0${last})`;
      btnContinue.disabled = false;
    }
    const levelBtns = [
      { btn: btnLevel1, lvl: 1, label: "Level 01: Shore" },
      { btn: btnLevel2, lvl: 2, label: "Level 02: Caves" },
      { btn: btnLevel3, lvl: 3, label: "Level 03: Harbor" },
      { btn: btnLevel4, lvl: 4, label: "Level 04: Fortress" },
      { btn: btnLevel5, lvl: 5, label: "Level 05: Final Lighthouse" },
    ];
    for (const item of levelBtns) {
      if (!item.btn) continue;
      const locked = item.lvl > unlocked;
      item.btn.disabled = locked;
      item.btn.textContent = locked ? `🔒 ${item.label}` : item.label;
    }
  }

  function syncSettingsUI() {
    settingDuration.value = String(settings.duration);
    settingFov.value = String(settings.defaultFov);
    settingSway.checked = Boolean(settings.swayEnabled);
  }

  // Core Phase 10 engine state
  const state = {
    mode: "menu", // menu | register | instructions | settings | playing | paused | gameover
    level: 1, // 1: Coastal Shore | 2: Dark Cliff Caves
    width: 0,
    height: 0,
    dpr: 1,
    score: 0,
    timeLeft: settings.duration,
    elapsed: 0,
    playTime: 0,
    accumulator: 0,
    pulseFlash: 0,
    keys: new Set(),
    dragging: false,
    lastPointerX: 0,
    ripples: [],
    perf: { hitsTaken: 0, prismsRotated: 0, levelCleared: false },
  };

  // Player (periscope observer)
  const player = {
    bearing: 0,
    angularVel: 0,
    reticleOffsetX: 0,
    reticleOffsetY: 0,
    bankAngle: 0,
    movingDir: 0,
    wallHitSide: 0, // -1 left wall, 1 right wall, 0 none
    wallHitFlash: 0,
  };

  // Smooth damped camera
  const camera = {
    bearing: 0,
    fov: DEFAULT_FOV,
    targetFov: DEFAULT_FOV,
    shake: 0,
    swayY: 0,
  };

  // Static & animated lighthouse world environment
  const environment = {
    stars: Array.from({ length: 46 }, () => ({
      angle: rand() * WORLD_DEGREES,
      elevation: 0.14 + rand() * 0.72,
      size: 0.8 + rand() * 1.6,
      twinklePhase: rand() * Math.PI * 2,
    })),
    clouds: Array.from({ length: 9 }, () => ({
      angle: rand() * WORLD_DEGREES,
      elevation: 0.22 + rand() * 0.32,
      width: 55 + rand() * 65,
      height: 12 + rand() * 10,
      speed: 0.6 + rand() * 1.1,
    })),
    islands: [
      { angle: 12, widthDeg: 44, peak: 0.18, color: "#0b2434" },
      { angle: 82, widthDeg: 32, peak: 0.11, color: "#091e2c" },
      { angle: 165, widthDeg: 52, peak: 0.15, color: "#0a2130" },
      { angle: 258, widthDeg: 38, peak: 0.12, color: "#081c29" },
      { angle: 318, widthDeg: 28, peak: 0.14, color: "#09202e" },
    ],
    moonAngle: 42,
    lighthouse: {
      angle: 14,
      beamPhase: 0,
      beamSpeed: 0.9,
      towerHeight: 0.26,
    },
    fogBands: [
      { angle: -70, widthDeg: 34, speed: 3.2, density: 0.55, yOffset: -0.02 },
      { angle: 28, widthDeg: 40, speed: -2.4, density: 0.62, yOffset: 0.05 },
      { angle: 108, widthDeg: 30, speed: 2.8, density: 0.48, yOffset: 0.01 },
    ],
    inFog: false,
    fogFactor: 0,
  };

  // Game objects
  const objects = {
    targets: [],
    ships: [],
    birds: [],
    prisms: [],
    obstacles: [],
    corridors: [],
    receivers: [],
    sentries: [],
    exitGate: { angle: 118, unlocked: false, pulse: 0 },
    shadow: { active: false, bearing: 0, reticleOffsetX: 0, reticleOffsetY: 0, hitCooldown: 0, trail: [] },
    pathHistory: [],
  };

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
      elevation: (Math.random() - 0.5) * 0.14,
      drift: (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 8),
      phase: Math.random() * Math.PI * 2,
      radius: 14 + Math.random() * 6,
      locked: false,
      lockFade: 1,
    };
  }

  function seedWorldObjects() {
    objects.targets = [];
    for (let i = 0; i < TARGET_COUNT; i++) {
      objects.targets.push(createTarget(objects.targets));
    }

    objects.ships = [
      { angle: 58, speed: 2.1, size: 1.0, phase: 0.4 },
      { angle: 196, speed: -1.6, size: 0.85, phase: 1.9 },
      { angle: 294, speed: 1.4, size: 0.72, phase: 3.1 },
    ];

    objects.birds = Array.from({ length: 6 }, (_, idx) => ({
      angle: (idx * 61 + 15) % WORLD_DEGREES,
      elevation: 0.26 + (idx % 3) * 0.1,
      speed: 2.8 + (idx % 4) * 0.7,
      flapPhase: idx * 1.1,
    }));

    environment.lighthouse.towerHeight = state.level === 5 ? 0.4 : 0.26;
    environment.lighthouse.beamSpeed = state.level === 5 ? 1.25 : 0.9;

    if (state.level === 5) {
      // Level 05: Grand Final Lighthouse — massive tower, all mechanics combined
      environment.fogBands = [
        { angle: -116, widthDeg: 38, speed: 4.6, density: 0.84, yOffset: -0.02 },
        { angle: -56, widthDeg: 40, speed: -4.2, density: 0.86, yOffset: 0.02 },
        { angle: 8, widthDeg: 36, speed: 4.0, density: 0.82, yOffset: -0.01 },
        { angle: 66, widthDeg: 42, speed: -4.4, density: 0.88, yOffset: 0.03 },
        { angle: 118, widthDeg: 34, speed: 4.1, density: 0.8, yOffset: 0.01 },
      ];

      objects.prisms = [
        { id: 1, angle: -120, aimDir: 1, targetAimDir: 1, glow: 0, receiving: false },
        { id: 2, angle: -86, aimDir: 1, targetAimDir: 1, glow: 0, receiving: false },
        { id: 3, angle: -50, aimDir: 1, targetAimDir: 1, glow: 0, receiving: false },
        { id: 4, angle: -10, aimDir: -1, targetAimDir: -1, glow: 0, receiving: false },
        { id: 5, angle: 32, aimDir: 1, targetAimDir: 1, glow: 0, receiving: false },
        { id: 6, angle: 72, aimDir: -1, targetAimDir: -1, glow: 0, receiving: false },
        { id: 7, angle: 108, aimDir: -1, targetAimDir: -1, glow: 0, receiving: false },
      ];

      objects.obstacles = [
        { angle: -102, width: 22, height: 0.31, moveSpeed: 16, minAngle: -126, maxAngle: -80, dir: 1 },
        { angle: -42, width: 20, height: 0.29, moveSpeed: 15, minAngle: -64, maxAngle: -20, dir: -1 },
        { angle: 12, width: 21, height: 0.3, moveSpeed: 17, minAngle: -8, maxAngle: 34, dir: 1 },
        { angle: 58, width: 20, height: 0.32, moveSpeed: 16, minAngle: 38, maxAngle: 78, dir: -1 },
        { angle: 102, width: 21, height: 0.29, moveSpeed: 15, minAngle: 82, maxAngle: 120, dir: 1 },
      ];

      objects.corridors = [
        { startAngle: -92, endAngle: -78 },
        { startAngle: 64, endAngle: 80 },
      ];

      objects.receivers = [
        { id: 1, angle: -68, charge: 0, activated: false },
        { id: 2, angle: -28, charge: 0, activated: false },
        { id: 3, angle: 52, charge: 0, activated: false },
        { id: 4, angle: 90, charge: 0, activated: false },
      ];

      objects.sentries = [
        { angle: -108, minAngle: -130, maxAngle: -76, dir: 1, speed: 30, coneDeg: 16, alert: false },
        { angle: -36, minAngle: -62, maxAngle: -10, dir: -1, speed: 28, coneDeg: 15, alert: false },
        { angle: 40, minAngle: 12, maxAngle: 68, dir: 1, speed: 31, coneDeg: 16, alert: false },
        { angle: 108, minAngle: 78, maxAngle: 132, dir: -1, speed: 32, coneDeg: 16, alert: false },
      ];

      objects.exitGate = { angle: 130, unlocked: false, pulse: 0 };
    } else if (state.level === 4) {
      // Level 04: Stormy Coastal Fortress — multi-prism, strong fog, faster sentries, moving barriers
      environment.fogBands = [
        { angle: -102, widthDeg: 40, speed: 4.4, density: 0.82, yOffset: -0.02 },
        { angle: -24, widthDeg: 42, speed: -3.8, density: 0.84, yOffset: 0.03 },
        { angle: 44, widthDeg: 38, speed: 4.2, density: 0.8, yOffset: 0.01 },
        { angle: 108, widthDeg: 36, speed: -4.0, density: 0.85, yOffset: 0.04 },
      ];

      objects.prisms = [
        { id: 1, angle: -112, aimDir: 1, targetAimDir: 1, glow: 0, receiving: false },
        { id: 2, angle: -74, aimDir: 1, targetAimDir: 1, glow: 0, receiving: false },
        { id: 3, angle: -36, aimDir: 1, targetAimDir: 1, glow: 0, receiving: false },
        { id: 4, angle: 18, aimDir: -1, targetAimDir: -1, glow: 0, receiving: false },
        { id: 5, angle: 64, aimDir: 1, targetAimDir: 1, glow: 0, receiving: false },
        { id: 6, angle: 102, aimDir: -1, targetAimDir: -1, glow: 0, receiving: false },
      ];

      objects.obstacles = [
        { angle: -92, width: 22, height: 0.3, moveSpeed: 15, minAngle: -118, maxAngle: -70, dir: 1 },
        { angle: -18, width: 20, height: 0.28, moveSpeed: 14, minAngle: -42, maxAngle: 2, dir: -1 },
        { angle: 40, width: 21, height: 0.3, moveSpeed: 16, minAngle: 16, maxAngle: 62, dir: 1 },
        { angle: 90, width: 20, height: 0.29, moveSpeed: 14, minAngle: 66, maxAngle: 112, dir: -1 },
      ];

      objects.corridors = [
        { startAngle: -80, endAngle: -64 },
        { startAngle: 56, endAngle: 72 },
      ];

      objects.receivers = [
        { id: 1, angle: -52, charge: 0, activated: false },
        { id: 2, angle: 4, charge: 0, activated: false },
        { id: 3, angle: 82, charge: 0, activated: false },
      ];

      objects.sentries = [
        { angle: -96, minAngle: -128, maxAngle: -56, dir: 1, speed: 29, coneDeg: 16, alert: false },
        { angle: 2, minAngle: -32, maxAngle: 36, dir: -1, speed: 27, coneDeg: 15, alert: false },
        { angle: 102, minAngle: 58, maxAngle: 128, dir: -1, speed: 30, coneDeg: 16, alert: false },
      ];

      objects.exitGate = { angle: 126, unlocked: false, pulse: 0 };
    } else if (state.level === 3) {
      // Level 03: Abandoned Harbor — docks, moving obstacles, multiple beam routes, 3 sentries
      environment.fogBands = [
        { angle: -86, widthDeg: 34, speed: 3.8, density: 0.72, yOffset: -0.01 },
        { angle: 10, widthDeg: 38, speed: -3.1, density: 0.74, yOffset: 0.03 },
        { angle: 92, widthDeg: 32, speed: 3.4, density: 0.68, yOffset: 0.01 },
      ];

      objects.prisms = [
        { id: 1, angle: -108, aimDir: 1, targetAimDir: 1, glow: 0, receiving: false },
        { id: 2, angle: -64, aimDir: 1, targetAimDir: 1, glow: 0, receiving: false },
        { id: 3, angle: -14, aimDir: 1, targetAimDir: 1, glow: 0, receiving: false },
        { id: 4, angle: 42, aimDir: -1, targetAimDir: -1, glow: 0, receiving: false },
        { id: 5, angle: 94, aimDir: -1, targetAimDir: -1, glow: 0, receiving: false },
      ];

      objects.obstacles = [
        { angle: -90, width: 20, height: 0.25, moveSpeed: 11, minAngle: -115, maxAngle: -72, dir: 1 },
        { angle: -30, width: 18, height: 0.22, moveSpeed: 9, minAngle: -50, maxAngle: -18, dir: -1 },
        { angle: 26, width: 19, height: 0.24, moveSpeed: 12, minAngle: 8, maxAngle: 46, dir: 1 },
        { angle: 82, width: 18, height: 0.26, moveSpeed: 10, minAngle: 60, maxAngle: 104, dir: -1 },
      ];

      objects.corridors = [
        { startAngle: -72, endAngle: -54 },
        { startAngle: 34, endAngle: 52 },
      ];

      objects.receivers = [
        { id: 1, angle: -42, charge: 0, activated: false },
        { id: 2, angle: 16, charge: 0, activated: false },
        { id: 3, angle: 74, charge: 0, activated: false },
      ];

      objects.sentries = [
        { angle: -96, minAngle: -124, maxAngle: -58, dir: 1, speed: 22, coneDeg: 14, alert: false },
        { angle: 0, minAngle: -28, maxAngle: 32, dir: 1, speed: 20, coneDeg: 13, alert: false },
        { angle: 98, minAngle: 58, maxAngle: 126, dir: -1, speed: 23, coneDeg: 14, alert: false },
      ];

      objects.exitGate = { angle: 124, unlocked: false, pulse: 0 };
    } else if (state.level === 2) {
      // Level 02: Dark Cliff Caves — multiple prisms, narrow pathways, stronger fog
      environment.fogBands = [
        { angle: -95, widthDeg: 36, speed: 3.6, density: 0.72, yOffset: -0.02 },
        { angle: -18, widthDeg: 34, speed: -2.8, density: 0.68, yOffset: 0.03 },
        { angle: 44, widthDeg: 38, speed: 3.0, density: 0.75, yOffset: 0.0 },
        { angle: 105, widthDeg: 32, speed: -3.2, density: 0.7, yOffset: 0.04 },
      ];

      objects.prisms = [
        { id: 1, angle: -82, aimDir: 1, targetAimDir: 1, glow: 0, receiving: false },
        { id: 2, angle: -34, aimDir: 1, targetAimDir: 1, glow: 0, receiving: false },
        { id: 3, angle: 28, aimDir: -1, targetAimDir: -1, glow: 0, receiving: false },
        { id: 4, angle: 84, aimDir: -1, targetAimDir: -1, glow: 0, receiving: false },
      ];

      objects.obstacles = [
        { angle: -108, width: 22, height: 0.3 },
        { angle: -58, width: 18, height: 0.28 },
        { angle: 4, width: 20, height: 0.27 },
        { angle: 48, width: 18, height: 0.29 },
        { angle: 96, width: 17, height: 0.26 },
      ];

      objects.corridors = [
        { startAngle: -44, endAngle: -24 },
        { startAngle: 54, endAngle: 74 },
      ];

      objects.receivers = [
        { id: 1, angle: -12, charge: 0, activated: false },
        { id: 2, angle: 66, charge: 0, activated: false },
      ];

      objects.sentries = [
        { angle: -72, minAngle: -116, maxAngle: -46, dir: 1, speed: 20, coneDeg: 14, alert: false },
        { angle: 92, minAngle: 34, maxAngle: 124, dir: -1, speed: 22, coneDeg: 14, alert: false },
      ];

      objects.exitGate = { angle: 118, unlocked: false, pulse: 0 };
    } else {
      // Level 01: Coastal Shore
      environment.fogBands = [
        { angle: -70, widthDeg: 34, speed: 3.2, density: 0.55, yOffset: -0.02 },
        { angle: 28, widthDeg: 40, speed: -2.4, density: 0.62, yOffset: 0.05 },
        { angle: 108, widthDeg: 30, speed: 2.8, density: 0.48, yOffset: 0.01 },
      ];

      objects.prisms = [
        { id: 1, angle: -38, aimDir: 1, targetAimDir: 1, glow: 0, receiving: false },
        { id: 2, angle: 38, aimDir: -1, targetAimDir: -1, glow: 0, receiving: false },
      ];

      objects.obstacles = [
        { angle: -92, width: 16, height: 0.16 },
        { angle: 16, width: 14, height: 0.14 },
      ];

      objects.corridors = [
        { startAngle: -48, endAngle: 108 },
      ];

      objects.receivers = [
        { id: 1, angle: 72, charge: 0, activated: false },
      ];

      objects.sentries = [
        { angle: -86, minAngle: -115, maxAngle: -56, dir: 1, speed: 12, coneDeg: 12, alert: false },
      ];

      objects.exitGate = { angle: 96, unlocked: false, pulse: 0 };
    }
    if (hudLevelBadge) {
      hudLevelBadge.textContent = `LEVEL 0${state.level}`;
    }
  }

  function updateHUD() {
    hudBearing.textContent = formatBearing(camera.bearing);
    hudScore.textContent = String(state.score);
    hudTime.textContent = `${Math.max(0, Math.ceil(state.timeLeft))}s`;
    if (hudObjective) {
      if (objects.exitGate && objects.exitGate.unlocked) {
        hudObjective.textContent = "EXIT OPEN";
      } else {
        const done = objects.receivers.filter((r) => r.activated).length;
        hudObjective.textContent = `${done}/${objects.receivers.length}`;
      }
    }
  }

  function setMode(nextMode) {
    state.mode = nextMode;
    overlayMenu.classList.toggle("hidden", nextMode !== "menu");
    overlayRegister.classList.toggle("hidden", nextMode !== "register");
    overlayInstructions.classList.toggle("hidden", nextMode !== "instructions");
    overlaySettings.classList.toggle("hidden", nextMode !== "settings");
    if (overlayScoreboard) overlayScoreboard.classList.toggle("hidden", nextMode !== "scoreboard");
    overlayPause.classList.toggle("hidden", nextMode !== "paused");
    if (overlayVictory) overlayVictory.classList.toggle("hidden", nextMode !== "victory");
    overlayGameOver.classList.toggle("hidden", nextMode !== "gameover");
    btnPause.disabled = nextMode !== "playing" && nextMode !== "paused";
    btnPause.textContent = nextMode === "paused" ? "Resume" : "Pause";

    if (nextMode === "menu") {
      syncProfileUI();
      setStatus("Ready — press Start Watch to begin Phase 03.");
    } else if (nextMode === "register") {
      registerError.classList.add("hidden");
      syncProfileUI();
      inputPlayerName.focus();
      setStatus("Register officer name to save your watch log.");
    } else if (nextMode === "instructions") {
      setStatus("Review periscope controls and beacon locking rules.");
    } else if (nextMode === "settings") {
      syncSettingsUI();
      setStatus("Adjust watch duration, default zoom, and horizon sway.");
    } else if (nextMode === "scoreboard") {
      renderScoreboardUI();
      setStatus("Viewing saved harbor scoreboard.");
    } else if (nextMode === "playing") {
      setStatus("Watch active — pan, zoom (W/S), and lock Fresnel beacons.");
    } else if (nextMode === "paused") {
      setStatus("Watch paused.");
    } else if (nextMode === "victory" || nextMode === "gameover") {
      const timeBonus = state.perf.levelCleared ? Math.max(0, Math.round(state.timeLeft)) : 0;
      const stealthBonus = state.perf.levelCleared && state.perf.hitsTaken === 0 ? 15 : 0;
      const totalScore = state.score + timeBonus + stealthBonus;
      state.score = totalScore;

      let stars = 0;
      if (state.perf.levelCleared) {
        stars = state.perf.hitsTaken === 0 && timeBonus >= 15 ? 3 : 2;
      } else if (totalScore >= 5) {
        stars = 1;
      }

      profile.gamesPlayed += 1;
      profile.totalStars = (profile.totalStars || 0) + stars;
      profile.lastLevel = state.level;
      if (!profile.levelBest || typeof profile.levelBest !== "object") profile.levelBest = {};
      if (totalScore > (profile.levelBest[state.level] || 0)) {
        profile.levelBest[state.level] = totalScore;
      }
      if (state.perf.levelCleared && state.level < 5) {
        profile.unlockedLevel = Math.max(profile.unlockedLevel || 1, state.level + 1);
        profile.lastLevel = state.level + 1;
      }
      if (totalScore > profile.bestScore) {
        profile.bestScore = totalScore;
      }
      saveJSON(PLAYER_STORAGE_KEY, profile);

      scoreboard.push({
        name: profile.name ? `${profile.rank} ${profile.name}` : "Guest Lookout",
        level: state.level,
        stars,
        score: totalScore,
      });
      scoreboard.sort((a, b) => b.score - a.score);
      if (scoreboard.length > 10) scoreboard.length = 10;
      saveJSON(SCOREBOARD_STORAGE_KEY, scoreboard);

      const starStr = "★".repeat(stars) + "☆".repeat(3 - stars);
      const breakdownStr = `Time +${timeBonus} • Stealth +${stealthBonus} • Hits ${state.perf.hitsTaken}`;
      const bestStr = `Best: ${profile.bestScore} • Total Stars: ${profile.totalStars}`;

      if (nextMode === "victory" && victoryScoreEl) {
        victoryStarsEl.textContent = starStr;
        victoryScoreEl.textContent = String(totalScore);
        victoryBreakdownEl.textContent = breakdownStr;
        victoryBestTextEl.textContent = bestStr;
        if (btnNextLevel) btnNextLevel.style.display = state.level < 5 ? "" : "none";
        setStatus(`Victory! Level 0${state.level} cleared — ${totalScore} pts (${stars}★).`);
      } else {
        if (finalStarsEl) finalStarsEl.textContent = starStr;
        finalScoreEl.textContent = String(totalScore);
        if (finalBreakdownEl) finalBreakdownEl.textContent = breakdownStr;
        finalBestTextEl.textContent = bestStr;
        setStatus(`Watch complete — ${totalScore} pts (${stars}★).`);
      }
    }
  }

  function toSignedBearing(deg) {
    let s = normalizeDeg(deg);
    if (s > 180) s -= 360;
    return s;
  }

  function applyWallLimits(nextBearing) {
    const signed = toSignedBearing(nextBearing);
    if (signed <= -PAN_LIMIT_DEG) {
      player.bearing = normalizeDeg(-PAN_LIMIT_DEG);
      if (player.angularVel < -10) {
        player.angularVel = 18; // Soft wall recoil
        player.wallHitSide = -1;
        player.wallHitFlash = 1;
        camera.shake = Math.min(7, camera.shake + 2.6);
        setStatus("Left bulkhead limit reached (-140°).");
      } else {
        player.angularVel = 0;
      }
      return true;
    }
    if (signed >= PAN_LIMIT_DEG) {
      player.bearing = normalizeDeg(PAN_LIMIT_DEG);
      if (player.angularVel > 10) {
        player.angularVel = -18; // Soft wall recoil
        player.wallHitSide = 1;
        player.wallHitFlash = 1;
        camera.shake = Math.min(7, camera.shake + 2.6);
        setStatus("Right bulkhead limit reached (+140°).");
      } else {
        player.angularVel = 0;
      }
      return true;
    }
    player.bearing = normalizeDeg(nextBearing);
    return false;
  }

  function resetGame(startImmediately = false) {
    player.bearing = 0;
    player.angularVel = 0;
    player.reticleOffsetX = 0;
    player.reticleOffsetY = 0;
    player.bankAngle = 0;
    player.movingDir = 0;
    player.wallHitSide = 0;
    player.wallHitFlash = 0;

    camera.bearing = 0;
    camera.fov = Number(settings.defaultFov) || DEFAULT_FOV;
    camera.targetFov = camera.fov;
    camera.shake = 0;
    camera.swayY = 0;

    state.score = 0;
    state.timeLeft = Number(settings.duration) || DEFAULT_WATCH_DURATION;
    state.playTime = 0;
    state.accumulator = 0;
    state.pulseFlash = 0;
    state.dragging = false;
    state.ripples = [];
    state.perf = { hitsTaken: 0, prismsRotated: 0, levelCleared: false };
    objects.pathHistory = [];
    objects.shadow = { active: false, bearing: 0, reticleOffsetX: 0, reticleOffsetY: 0, hitCooldown: 0, trail: [] };

    seedWorldObjects();
    updateHUD();
    setMode(startImmediately ? "playing" : "menu");
  }

  function togglePause() {
    if (state.mode === "playing") setMode("paused");
    else if (state.mode === "paused") setMode("playing");
  }

  function angleToScreenX(angleDeg, cx, lensRadius) {
    const deltaDeg = shortestAngleDelta(camera.bearing, angleDeg);
    return {
      deltaDeg,
      x: cx + (deltaDeg / (camera.fov * 0.5)) * lensRadius,
    };
  }

  function rotatePrism(prism) {
    if (!prism) return;
    prism.targetAimDir = prism.targetAimDir === 1 ? -1 : 1;
    state.perf.prismsRotated += 1;
    state.pulseFlash = 0.85;
    camera.shake = Math.min(6, camera.shake + 2);
    setStatus(`Prism #${prism.id} redirected ${prism.targetAimDir > 0 ? "East →" : "← West"}.`);
  }

  function findPrismNearReticle() {
    const cx = state.width * 0.5 + player.reticleOffsetX;
    const horizonY = state.height * 0.54 + camera.swayY;
    const cy = horizonY + player.reticleOffsetY;
    const lensRadius = Math.min(state.width, state.height) * 0.44;

    let best = null;
    let bestDist = Infinity;
    for (const prism of objects.prisms) {
      const { deltaDeg, x: px } = angleToScreenX(prism.angle, state.width * 0.5, lensRadius);
      if (Math.abs(deltaDeg) > camera.fov * 0.65) continue;
      const py = horizonY - lensRadius * 0.08;
      const dist = Math.hypot(cx - px, cy - py);
      if (dist <= 44 && dist < bestDist) {
        bestDist = dist;
        best = prism;
      }
    }
    return best;
  }

  function attemptLock() {
    if (state.mode !== "playing") return;

    const hitPrism = findPrismNearReticle();
    if (hitPrism) {
      rotatePrism(hitPrism);
      return;
    }

    // Check unlocked Harbor Exit Gate
    if (objects.exitGate.unlocked) {
      const cx0 = state.width * 0.5 + player.reticleOffsetX;
      const lensRadius0 = Math.min(state.width, state.height) * 0.44;
      const { deltaDeg, x: ex } = angleToScreenX(objects.exitGate.angle, state.width * 0.5, lensRadius0);
      if (Math.abs(deltaDeg) <= camera.fov * 0.65 && Math.abs(cx0 - ex) < 42) {
        state.perf.levelCleared = true;
        state.score += 10;
        updateHUD();
        setStatus("Harbor Exit reached! Sector clear (+10 bonus).");
        setMode("victory");
        return;
      }
    }

    const cx = state.width * 0.5 + player.reticleOffsetX;
    const horizonY = state.height * 0.54 + camera.swayY;
    const cy = horizonY + player.reticleOffsetY;
    const lensRadius = Math.min(state.width, state.height) * 0.44;

    state.pulseFlash = 1;
    camera.shake = Math.min(8, camera.shake + 3.2);
    state.ripples.push({ x: cx, y: cy, radius: 10, maxRadius: 72, alpha: 0.9 });

    let bestTarget = null;
    let bestDist = Infinity;

    for (const target of objects.targets) {
      if (target.locked) continue;
      const { deltaDeg, x: tx } = angleToScreenX(target.angle, state.width * 0.5, lensRadius);
      if (Math.abs(deltaDeg) > camera.fov * 0.65) continue;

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
      camera.shake = 6.5;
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

  function fixedUpdate(dt) {
    state.elapsed += dt;

    // Environment motion always runs smoothly
    environment.lighthouse.beamPhase += dt * environment.lighthouse.beamSpeed;
    for (const cloud of environment.clouds) {
      cloud.angle = normalizeDeg(cloud.angle + cloud.speed * dt);
    }
    for (const fog of environment.fogBands) {
      fog.angle = normalizeDeg(fog.angle + fog.speed * dt);
    }
    const targetFog = environment.fogBands.some((f) => Math.abs(shortestAngleDelta(f.angle, camera.bearing)) < f.widthDeg * 0.5) ? 1 : 0;
    environment.inFog = targetFog > 0;
    environment.fogFactor += (targetFog - environment.fogFactor) * Math.min(1, dt * 3.5);
    for (const ship of objects.ships) {
      ship.angle = normalizeDeg(ship.angle + ship.speed * dt);
    }
    for (const bird of objects.birds) {
      bird.angle = normalizeDeg(bird.angle + bird.speed * dt);
      bird.flapPhase += dt * 7.5;
    }

    // Visual pulses & ripples
    if (state.pulseFlash > 0) {
      state.pulseFlash = Math.max(0, state.pulseFlash - dt * 3.2);
    }
    camera.shake = Math.max(0, camera.shake - dt * 22);
    camera.swayY = settings.swayEnabled ? Math.sin(state.elapsed * 0.9) * 2.2 : 0;

    for (let i = state.ripples.length - 1; i >= 0; i--) {
      const r = state.ripples[i];
      r.radius += dt * 165;
      r.alpha -= dt * 1.9;
      if (r.alpha <= 0) state.ripples.splice(i, 1);
    }

    if (["menu", "register", "instructions", "settings"].includes(state.mode)) {
      player.bearing = normalizeDeg(player.bearing + dt * 7);
      camera.bearing = player.bearing;
      return;
    }

    if (state.mode !== "playing") return;

    // Player angular acceleration, damping & bulkhead wall collision
    const left = state.keys.has("ArrowLeft") || state.keys.has("KeyA");
    const right = state.keys.has("ArrowRight") || state.keys.has("KeyD");
    player.movingDir = (right ? 1 : 0) - (left ? 1 : 0);

    if (left) player.angularVel -= PAN_ACCEL_DEG * dt;
    if (right) player.angularVel += PAN_ACCEL_DEG * dt;

    if (!left && !right) {
      player.angularVel *= Math.pow(0.06, dt);
      if (Math.abs(player.angularVel) < 0.05) player.angularVel = 0;
    }

    player.angularVel = clamp(player.angularVel, -PAN_MAX_SPEED, PAN_MAX_SPEED);
    applyWallLimits(player.bearing + player.angularVel * dt);

    // Clear player animations: smooth bank tilt & wall hit decay
    const targetBank = clamp(player.angularVel / PAN_MAX_SPEED, -1, 1) * 0.11;
    player.bankAngle += (targetBank - player.bankAngle) * Math.min(1, dt * 10);
    if (player.wallHitFlash > 0) {
      player.wallHitFlash = Math.max(0, player.wallHitFlash - dt * 2.8);
    }

    // Zoom control
    const zoomIn = state.keys.has("KeyW") || state.keys.has("ArrowUp");
    const zoomOut = state.keys.has("KeyS") || state.keys.has("ArrowDown");
    if (zoomIn) camera.targetFov = clamp(camera.targetFov - 42 * dt, MIN_FOV, MAX_FOV);
    if (zoomOut) camera.targetFov = clamp(camera.targetFov + 42 * dt, MIN_FOV, MAX_FOV);

    // Smooth camera follow & FOV easing
    const deltaBearing = shortestAngleDelta(camera.bearing, player.bearing);
    camera.bearing = normalizeDeg(camera.bearing + deltaBearing * Math.min(1, dt * 10));
    camera.fov += (camera.targetFov - camera.fov) * Math.min(1, dt * 8);

    // Watch countdown
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      updateHUD();
      setMode("gameover");
      return;
    }

    // Update prism stalks & multi-hop reflected beam propagation
    const lhSweepDir = Math.sin(environment.lighthouse.beamPhase) >= 0 ? 1 : -1;
    const directReach = state.level === 5 ? 150 : 120;

    // Pass 1: smooth prism rotation & direct lighthouse beam capture
    for (const prism of objects.prisms) {
      prism.aimDir += (prism.targetAimDir - prism.aimDir) * Math.min(1, dt * 10);
      const fromLighthouse = shortestAngleDelta(environment.lighthouse.angle, prism.angle);
      prism.receiving = (lhSweepDir > 0 && fromLighthouse > 0 && fromLighthouse <= directReach) ||
        (lhSweepDir < 0 && fromLighthouse < 0 && fromLighthouse >= -directReach);
    }

    // Pass 2: prism-to-prism ray propagation (up to 3 bounces so chains light up)
    for (let bounce = 0; bounce < 3; bounce++) {
      let changed = false;
      for (const src of objects.prisms) {
        if (!src.receiving || Math.abs(src.aimDir) < 0.5) continue;
        const dir = src.aimDir > 0 ? 1 : -1;
        for (const dst of objects.prisms) {
          if (dst === src || dst.receiving) continue;
          const rel = shortestAngleDelta(src.angle, dst.angle);
          if ((dir > 0 && rel > 4 && rel <= 56) || (dir < 0 && rel < -4 && rel >= -56)) {
            dst.receiving = true;
            changed = true;
          }
        }
      }
      if (!changed) break;
    }

    // Pass 3: update glow & activate beacons/receivers along every lit prism ray
    for (const prism of objects.prisms) {
      const caught = prism.receiving;
      prism.glow += ((caught ? 1 : 0) - prism.glow) * Math.min(1, dt * 7);

      if (caught && Math.abs(prism.aimDir) > 0.6) {
        const dir = prism.aimDir > 0 ? 1 : -1;
        for (const t of objects.targets) {
          if (t.locked) continue;
          const rel = shortestAngleDelta(prism.angle, t.angle);
          if ((dir > 0 && rel > 6 && rel < 56) || (dir < 0 && rel < -6 && rel > -56)) {
            t.locked = true;
            state.score += 2;
            camera.shake = Math.min(7, camera.shake + 3);
            setStatus(`Beacon activated via Prism #${prism.id} (+2)!`);
            updateHUD();
          }
        }

        // Charge Beacon Receivers with reflected prism beam (fog softens speed slightly, never blocks)
        const chargeRate = environment.inFog ? 0.5 : 0.72;
        for (const rec of objects.receivers) {
          if (rec.activated) continue;
          const rel = shortestAngleDelta(prism.angle, rec.angle);
          if ((dir > 0 && rel > 4 && rel <= 62) || (dir < 0 && rel < -4 && rel >= -62)) {
            rec.charge = Math.min(1, rec.charge + dt * chargeRate);
            if (rec.charge >= 1) {
              rec.activated = true;
              state.score += 3;
              camera.shake = Math.min(7, camera.shake + 3.5);
              setStatus(`Receiver #${rec.id} charged (+3)!`);
              updateHUD();
            }
          }
        }
      }
    }

    // Unlock Exit Gate once all receivers are activated
    const allActive = objects.receivers.length > 0 && objects.receivers.every((r) => r.activated);
    if (allActive && !objects.exitGate.unlocked) {
      objects.exitGate.unlocked = true;
      const exitDeg = String(objects.exitGate.angle).padStart(3, "0");
      setStatus(`Level 0${state.level} receivers powered — Safe Exit Gate UNLOCKED at +${exitDeg}°!`);
    }
    objects.exitGate.pulse += dt * 4;

    // Move dynamic harbor obstacles (Level 03)
    for (const obs of objects.obstacles) {
      if (obs.moveSpeed) {
        obs.angle += obs.dir * obs.moveSpeed * dt;
        if (obs.angle <= obs.minAngle) {
          obs.angle = obs.minAngle;
          obs.dir = 1;
        } else if (obs.angle >= obs.maxAngle) {
          obs.angle = obs.maxAngle;
          obs.dir = -1;
        }
      }
    }

    // Patrolling sentries & safe light corridor check
    const signedPlayer = toSignedBearing(camera.bearing);
    const inSafeCorridor = objects.corridors.some((c) => signedPlayer >= c.startAngle && signedPlayer <= c.endAngle);
    for (const sentry of objects.sentries) {
      sentry.angle += sentry.dir * sentry.speed * dt;
      if (sentry.angle <= sentry.minAngle) {
        sentry.angle = sentry.minAngle;
        sentry.dir = 1;
      } else if (sentry.angle >= sentry.maxAngle) {
        sentry.angle = sentry.maxAngle;
        sentry.dir = -1;
      }
      const dist = Math.abs(shortestAngleDelta(sentry.angle, camera.bearing));
      sentry.alert = !inSafeCorridor && dist < sentry.coneDeg * 0.65;
      if (sentry.alert) {
        state.timeLeft = Math.max(0, state.timeLeft - dt * 1.4);
      }
    }

    // Record player path & replay 3-second delayed Shadow Hazard
    state.playTime += dt;
    objects.pathHistory.push({
      t: state.playTime,
      bearing: camera.bearing,
      rx: player.reticleOffsetX,
      ry: player.reticleOffsetY,
    });
    const cutoff = state.playTime - (SHADOW_DELAY + 1.5);
    while (objects.pathHistory.length > 0 && objects.pathHistory[0].t < cutoff) {
      objects.pathHistory.shift();
    }

    const sh = objects.shadow;
    if (sh.hitCooldown > 0) sh.hitCooldown = Math.max(0, sh.hitCooldown - dt);
    if (state.playTime >= SHADOW_DELAY && objects.pathHistory.length > 0) {
      const targetTime = state.playTime - SHADOW_DELAY;
      let sample = objects.pathHistory[0];
      for (let i = 0; i < objects.pathHistory.length; i++) {
        if (objects.pathHistory[i].t <= targetTime) sample = objects.pathHistory[i];
        else break;
      }
      if (!sh.active) {
        sh.active = true;
        setStatus("Shadow echo active — keep moving to dodge your past path!");
      }
      sh.bearing = sample.bearing;
      sh.reticleOffsetX = sample.rx;
      sh.reticleOffsetY = sample.ry;
      sh.trail.push({ bearing: sh.bearing, rx: sh.reticleOffsetX, ry: sh.reticleOffsetY });
      if (sh.trail.length > 18) sh.trail.shift();

      const bearingGap = Math.abs(shortestAngleDelta(sh.bearing, camera.bearing));
      if (!inSafeCorridor && sh.hitCooldown <= 0 && bearingGap < 5.5) {
        sh.hitCooldown = 1.4;
        state.perf.hitsTaken += 1;
        state.timeLeft = Math.max(0, state.timeLeft - 3);
        camera.shake = Math.min(8, camera.shake + 4.5);
        setStatus("Shadow hazard hit! (-3s) Dodge or enter a safe corridor.");
      }
    }

    // Drifting beacons
    for (let i = 0; i < objects.targets.length; i++) {
      const t = objects.targets[i];
      t.angle = normalizeDeg(t.angle + t.drift * dt);
      if (t.locked) {
        t.lockFade -= dt * 1.8;
        if (t.lockFade <= 0) {
          objects.targets[i] = createTarget(objects.targets);
        }
      }
    }

    updateHUD();
  }

  function drawSkyAndSea(cx, cy, horizonY, r) {
    const palettes = {
      1: ["#040d17", "#0d2a3d", "#21586e"],
      2: ["#030712", "#0b1a30", "#193852"],
      3: ["#061019", "#132938", "#274a5a"],
      4: ["#050b14", "#122136", "#233c54"],
      5: ["#040814", "#10213a", "#2b5266"],
    };
    const [topCol, midCol, horCol] = palettes[state.level] || palettes[1];
    const skyGrad = ctx.createLinearGradient(0, cy - r, 0, horizonY);
    skyGrad.addColorStop(0, topCol);
    skyGrad.addColorStop(0.65, midCol);
    skyGrad.addColorStop(1, horCol);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(cx - r, cy - r, r * 2, horizonY - (cy - r));

    if (state.level === 5) {
      // Final Lighthouse twilight aurora accent
      const ag = ctx.createLinearGradient(cx - r, cy - r, cx + r, horizonY);
      ag.addColorStop(0, "rgba(82, 229, 207, 0.14)");
      ag.addColorStop(0.5, "rgba(255, 190, 85, 0.10)");
      ag.addColorStop(1, "rgba(184, 67, 59, 0.08)");
      ctx.fillStyle = ag;
      ctx.fillRect(cx - r, cy - r, r * 2, horizonY - (cy - r));
    }

    // Stars
    for (const star of environment.stars) {
      const { deltaDeg, x } = angleToScreenX(star.angle, cx, r);
      if (Math.abs(deltaDeg) > camera.fov * 0.65) continue;
      const y = horizonY - star.elevation * r;
      const twinkle = 0.45 + 0.55 * Math.sin(state.elapsed * 2.1 + star.twinklePhase);
      ctx.fillStyle = `rgba(230, 246, 247, ${0.65 * twinkle})`;
      ctx.beginPath();
      ctx.arc(x, y, star.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Moon & reflection hint
    const moon = angleToScreenX(environment.moonAngle, cx, r);
    const moonY = horizonY - r * 0.48;
    if (Math.abs(moon.deltaDeg) <= camera.fov * 0.7) {
      const mg = ctx.createRadialGradient(moon.x, moonY, 4, moon.x, moonY, 44);
      mg.addColorStop(0, "rgba(255, 245, 214, 0.92)");
      mg.addColorStop(0.35, "rgba(255, 232, 178, 0.25)");
      mg.addColorStop(1, "rgba(255, 232, 178, 0)");
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(moon.x, moonY, 44, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fff8e0";
      ctx.beginPath();
      ctx.arc(moon.x, moonY, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drifting clouds
    ctx.fillStyle = "rgba(18, 49, 68, 0.52)";
    for (const cloud of environment.clouds) {
      const { deltaDeg, x } = angleToScreenX(cloud.angle, cx, r);
      if (Math.abs(deltaDeg) > camera.fov * 0.75) continue;
      const y = horizonY - cloud.elevation * r;
      ctx.beginPath();
      ctx.ellipse(x, y, cloud.width, cloud.height, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sea gradient
    const seaGrad = ctx.createLinearGradient(0, horizonY, 0, cy + r);
    seaGrad.addColorStop(0, "#104054");
    seaGrad.addColorStop(0.35, "#07202c");
    seaGrad.addColorStop(1, "#030b12");
    ctx.fillStyle = seaGrad;
    ctx.fillRect(cx - r, horizonY, r * 2, cy + r - horizonY);

    // Moon shimmer on sea
    if (Math.abs(moon.deltaDeg) <= camera.fov * 0.7) {
      ctx.strokeStyle = "rgba(255, 241, 207, 0.22)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const y = horizonY + 10 + i * 16;
        const w = 16 + i * 8 + Math.sin(state.elapsed * 2 + i) * 5;
        ctx.beginPath();
        ctx.moveTo(moon.x - w, y);
        ctx.lineTo(moon.x + w, y);
        ctx.stroke();
      }
    }

    // Subtle animated horizon wave lines
    ctx.strokeStyle = "rgba(82, 229, 207, 0.2)";
    ctx.lineWidth = 1.2;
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

  function drawIslandsAndLighthouse(cx, horizonY, r) {
    // Distant coastal islands
    for (const isl of environment.islands) {
      const { deltaDeg, x } = angleToScreenX(isl.angle, cx, r);
      if (Math.abs(deltaDeg) > camera.fov * 0.85) continue;
      const halfW = (isl.widthDeg / camera.fov) * r;
      const peakH = isl.peak * r;

      ctx.fillStyle = isl.color;
      ctx.beginPath();
      ctx.moveTo(x - halfW, horizonY + 1);
      ctx.quadraticCurveTo(x - halfW * 0.35, horizonY - peakH * 0.8, x, horizonY - peakH);
      ctx.quadraticCurveTo(x + halfW * 0.4, horizonY - peakH * 0.65, x + halfW, horizonY + 1);
      ctx.closePath();
      ctx.fill();
    }

    // Hero Fresnel Lighthouse
    const lh = environment.lighthouse;
    const { deltaDeg, x } = angleToScreenX(lh.angle, cx, r);
    if (Math.abs(deltaDeg) > camera.fov * 0.78) return;

    const baseY = horizonY - r * 0.08;
    const towerH = lh.towerHeight * r;
    const lanternY = baseY - towerH;

    // Rotating volumetric Fresnel beam
    const sweep = Math.sin(lh.beamPhase);
    const beamAlpha = 0.08 + Math.abs(Math.cos(lh.beamPhase)) * 0.22;
    const beamLen = r * 0.95;
    const beamDir = sweep >= 0 ? 1 : -1;

    const beamGrad = ctx.createLinearGradient(x, lanternY, x + beamDir * beamLen, lanternY);
    beamGrad.addColorStop(0, `rgba(255, 224, 130, ${beamAlpha})`);
    beamGrad.addColorStop(1, "rgba(255, 224, 130, 0)");
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(x, lanternY - 5);
    ctx.lineTo(x + beamDir * beamLen, lanternY - 38);
    ctx.lineTo(x + beamDir * beamLen, lanternY + 28);
    ctx.lineTo(x, lanternY + 5);
    ctx.closePath();
    ctx.fill();

    // Tower body (striped silhouette)
    ctx.fillStyle = "#d9e6eb";
    ctx.beginPath();
    ctx.moveTo(x - 10, baseY);
    ctx.lineTo(x - 6, lanternY + 8);
    ctx.lineTo(x + 6, lanternY + 8);
    ctx.lineTo(x + 10, baseY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#b8433b";
    ctx.fillRect(x - 8, baseY - towerH * 0.56, 16, towerH * 0.22);

    // Lantern house & roof
    ctx.fillStyle = "#11222e";
    ctx.fillRect(x - 8, lanternY - 4, 16, 12);
    ctx.beginPath();
    ctx.moveTo(x - 10, lanternY - 4);
    ctx.lineTo(x, lanternY - 14);
    ctx.lineTo(x + 10, lanternY - 4);
    ctx.closePath();
    ctx.fill();

    // Bright Fresnel core lens
    const core = ctx.createRadialGradient(x, lanternY + 2, 1, x, lanternY + 2, 22);
    core.addColorStop(0, "#fff8d6");
    core.addColorStop(0.4, "rgba(255, 190, 85, 0.7)");
    core.addColorStop(1, "rgba(255, 190, 85, 0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x, lanternY + 2, 22, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawShipsAndBirds(cx, horizonY, r) {
    // Ships cruising on the horizon
    for (const ship of objects.ships) {
      const { deltaDeg, x } = angleToScreenX(ship.angle, cx, r);
      if (Math.abs(deltaDeg) > camera.fov * 0.68) continue;

      const s = ship.size;
      const y = horizonY + 1 + Math.sin(state.elapsed * 1.8 + ship.phase) * 1.5;

      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = "#081722";
      ctx.beginPath();
      ctx.moveTo(-22 * s, 0);
      ctx.lineTo(22 * s, 0);
      ctx.lineTo(17 * s, -6 * s);
      ctx.lineTo(-18 * s, -6 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-7 * s, -12 * s, 14 * s, 6 * s);

      // Blinking navigation light
      const navOn = Math.sin(state.elapsed * 4 + ship.phase) > 0;
      if (navOn) {
        ctx.fillStyle = "#ff6b6b";
        ctx.beginPath();
        ctx.arc(-5 * s, -14 * s, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Seabirds
    ctx.strokeStyle = "rgba(210, 232, 238, 0.65)";
    ctx.lineWidth = 1.4;
    for (const bird of objects.birds) {
      const { deltaDeg, x } = angleToScreenX(bird.angle, cx, r);
      if (Math.abs(deltaDeg) > camera.fov * 0.65) continue;
      const y = horizonY - bird.elevation * r;
      const wing = Math.sin(bird.flapPhase) * 3.5;

      ctx.beginPath();
      ctx.moveTo(x - 7, y + wing);
      ctx.quadraticCurveTo(x - 3, y - 3, x, y);
      ctx.quadraticCurveTo(x + 3, y - 3, x + 7, y + wing);
      ctx.stroke();
    }
  }

  function drawBearingTicks(cx, horizonY, r) {
    ctx.save();
    ctx.font = '11px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";

    const startDeg = Math.floor((camera.bearing - camera.fov * 0.6) / 10) * 10;
    const endDeg = Math.ceil((camera.bearing + camera.fov * 0.6) / 10) * 10;

    for (let deg = startDeg; deg <= endDeg; deg += 10) {
      const delta = deg - camera.bearing;
      const x = cx + (delta / (camera.fov * 0.5)) * r;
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

  function drawPhase06World(cx, horizonY, r) {
    // Safe light corridors
    for (const c of objects.corridors) {
      const a = angleToScreenX(c.startAngle, cx, r);
      const b = angleToScreenX(c.endAngle, cx, r);
      const leftX = Math.min(a.x, b.x);
      const width = Math.abs(b.x - a.x);
      if (leftX + width < cx - r || leftX > cx + r) continue;

      const cg = ctx.createLinearGradient(0, horizonY - r * 0.35, 0, horizonY + r * 0.25);
      cg.addColorStop(0, "rgba(82, 229, 207, 0)");
      cg.addColorStop(0.55, "rgba(82, 229, 207, 0.14)");
      cg.addColorStop(1, "rgba(82, 229, 207, 0)");
      ctx.fillStyle = cg;
      ctx.fillRect(leftX, horizonY - r * 0.35, width, r * 0.6);
    }

    // Environmental rock pillar obstacles
    for (const obs of objects.obstacles) {
      const { deltaDeg, x } = angleToScreenX(obs.angle, cx, r);
      if (Math.abs(deltaDeg) > camera.fov * 0.72) continue;
      const h = obs.height * r;
      ctx.fillStyle = "#06131c";
      ctx.beginPath();
      ctx.moveTo(x - obs.width, horizonY + 4);
      ctx.lineTo(x - obs.width * 0.55, horizonY - h);
      ctx.lineTo(x + obs.width * 0.35, horizonY - h * 0.85);
      ctx.lineTo(x + obs.width, horizonY + 4);
      ctx.closePath();
      ctx.fill();
    }

    // Beacon Receivers
    for (const rec of objects.receivers) {
      const { deltaDeg, x } = angleToScreenX(rec.angle, cx, r);
      if (Math.abs(deltaDeg) > camera.fov * 0.72) continue;
      const topY = horizonY - r * 0.14;
      ctx.save();
      ctx.fillStyle = rec.activated ? "#52e5cf" : "#224656";
      ctx.fillRect(x - 6, topY, 12, horizonY - topY + 2);
      ctx.strokeStyle = rec.activated ? "#fff8d6" : "#ffbe55";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, topY, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rec.charge);
      ctx.stroke();
      ctx.restore();
    }

    // Patrolling Sentries
    for (const sentry of objects.sentries) {
      const { deltaDeg, x } = angleToScreenX(sentry.angle, cx, r);
      if (Math.abs(deltaDeg) > camera.fov * 0.72) continue;
      const coneW = (sentry.coneDeg / camera.fov) * r;
      ctx.save();
      ctx.fillStyle = sentry.alert ? "rgba(255, 107, 107, 0.34)" : "rgba(255, 107, 107, 0.16)";
      ctx.beginPath();
      ctx.moveTo(x, horizonY - r * 0.36);
      ctx.lineTo(x - coneW, horizonY + 12);
      ctx.lineTo(x + coneW, horizonY + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ff6b6b";
      ctx.beginPath();
      ctx.arc(x, horizonY - r * 0.36, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Harbor Exit Gate
    const ex = angleToScreenX(objects.exitGate.angle, cx, r);
    if (Math.abs(ex.deltaDeg) <= camera.fov * 0.72) {
      const topY = horizonY - r * 0.18;
      const glow = objects.exitGate.unlocked ? 0.65 + Math.sin(objects.exitGate.pulse) * 0.3 : 0.25;
      ctx.save();
      ctx.strokeStyle = objects.exitGate.unlocked ? `rgba(82, 229, 207, ${glow})` : "rgba(143, 180, 189, 0.45)";
      ctx.lineWidth = 3;
      ctx.strokeRect(ex.x - 14, topY, 28, horizonY - topY + 2);
      if (objects.exitGate.unlocked) {
        ctx.fillStyle = "rgba(82, 229, 207, 0.22)";
        ctx.fillRect(ex.x - 12, topY + 2, 24, horizonY - topY - 2);
      }
      ctx.restore();
    }
  }

  function drawPrisms(cx, horizonY, r) {
    for (const prism of objects.prisms) {
      const { deltaDeg, x } = angleToScreenX(prism.angle, cx, r);
      if (Math.abs(deltaDeg) > camera.fov * 0.72) continue;

      const baseY = horizonY + 4;
      const headY = horizonY - r * 0.11;

      ctx.save();
      // Reflected secondary beam
      if (prism.glow > 0.08) {
        const dir = prism.aimDir >= 0 ? 1 : -1;
        const beamLen = r * 0.78;
        const bg = ctx.createLinearGradient(x, headY, x + dir * beamLen, headY);
        bg.addColorStop(0, `rgba(82, 229, 207, ${0.42 * prism.glow})`);
        bg.addColorStop(1, "rgba(82, 229, 207, 0)");
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(x, headY - 4);
        ctx.lineTo(x + dir * beamLen, headY - 24);
        ctx.lineTo(x + dir * beamLen, headY + 24);
        ctx.lineTo(x, headY + 4);
        ctx.closePath();
        ctx.fill();
      }

      // Vertical stalk
      ctx.strokeStyle = "#8fb4bd";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.lineTo(x, headY + 10);
      ctx.stroke();

      // Rotatable triangular Fresnel prism crystal
      ctx.translate(x, headY);
      ctx.rotate(prism.aimDir > 0 ? 0.25 : -0.25);
      ctx.fillStyle = prism.glow > 0.35 ? "rgba(82, 229, 207, 0.9)" : "rgba(180, 232, 238, 0.65)";
      ctx.strokeStyle = prism.glow > 0.35 ? "#fff8d6" : "#52e5cf";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(13, 10);
      ctx.lineTo(-13, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  }

  function drawTargets(cx, horizonY, r) {
    for (const target of objects.targets) {
      const { deltaDeg, x } = angleToScreenX(target.angle, cx, r);
      if (Math.abs(deltaDeg) > camera.fov * 0.65) continue;

      const bob = Math.sin(state.elapsed * 2.2 + target.phase) * 4;
      const y = horizonY + target.elevation * r + bob;
      const pulse = 0.7 + Math.sin(state.elapsed * 5 + target.phase) * 0.3;
      const alpha = target.locked ? Math.max(0, target.lockFade) : 1;

      ctx.save();
      ctx.globalAlpha = alpha;

      const glow = ctx.createRadialGradient(x, y, 2, x, y, target.radius * 2.2);
      glow.addColorStop(0, target.locked ? "rgba(82, 229, 207, 0.9)" : `rgba(255, 190, 85, ${0.85 * pulse})`);
      glow.addColorStop(0.5, target.locked ? "rgba(82, 229, 207, 0.25)" : "rgba(255, 190, 85, 0.22)");
      glow.addColorStop(1, "rgba(255, 190, 85, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, target.radius * 2.2, 0, Math.PI * 2);
      ctx.fill();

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

  function drawShadowHazard(cx, horizonY, r) {
    const sh = objects.shadow;
    if (!sh.active) return;

    ctx.save();
    // Echo trail
    for (let i = 0; i < sh.trail.length; i++) {
      const pt = sh.trail[i];
      const { deltaDeg, x } = angleToScreenX(pt.bearing, cx, r);
      if (Math.abs(deltaDeg) > camera.fov * 0.72) continue;
      const alpha = ((i + 1) / sh.trail.length) * 0.25;
      ctx.fillStyle = `rgba(255, 82, 112, ${alpha})`;
      ctx.beginPath();
      ctx.arc(x + pt.rx * 0.5, horizonY + pt.ry * 0.5, 4 + i * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shadow hazard core
    const { deltaDeg, x } = angleToScreenX(sh.bearing, cx, r);
    if (Math.abs(deltaDeg) <= camera.fov * 0.72) {
      const sy = horizonY + sh.reticleOffsetY * 0.5;
      const sg = ctx.createRadialGradient(x, sy, 2, x, sy, 28);
      sg.addColorStop(0, "rgba(255, 82, 112, 0.92)");
      sg.addColorStop(0.5, "rgba(120, 12, 34, 0.55)");
      sg.addColorStop(1, "rgba(120, 12, 34, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(x, sy, 28, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#ff5270";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, sy, 13 + Math.sin(state.elapsed * 8) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFogBands(cx, cy, horizonY, r) {
    ctx.save();
    for (const fog of environment.fogBands) {
      const { deltaDeg, x } = angleToScreenX(fog.angle, cx, r);
      if (Math.abs(deltaDeg) > camera.fov * 0.95) continue;
      const bandW = (fog.widthDeg / camera.fov) * r * 1.4;
      const y = horizonY + fog.yOffset * r;
      const waveShift = Math.sin(state.elapsed * 1.8 + fog.angle * 0.08) * 10;

      const fg = ctx.createRadialGradient(x + waveShift, y, bandW * 0.08, x + waveShift, y, bandW);
      fg.addColorStop(0, `rgba(176, 224, 230, ${0.34 * fog.density})`);
      fg.addColorStop(0.55, `rgba(122, 188, 200, ${0.18 * fog.density})`);
      fg.addColorStop(1, "rgba(122, 188, 200, 0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.ellipse(x + waveShift, y, bandW, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Shimmering refraction distortion ribbon
      ctx.strokeStyle = `rgba(218, 245, 248, ${0.16 * fog.density})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let ox = -bandW * 0.6; ox <= bandW * 0.6; ox += 14) {
        const wy = y + Math.sin((ox + state.elapsed * 40) * 0.06) * 5;
        if (ox === -bandW * 0.6) ctx.moveTo(x + ox, wy);
        else ctx.lineTo(x + ox, wy);
      }
      ctx.stroke();
    }

    // Optical fog wash & visibility warning when observer is inside a fog band
    if (environment.fogFactor > 0.04) {
      ctx.fillStyle = `rgba(165, 214, 222, ${0.22 * environment.fogFactor})`;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      if (environment.fogFactor > 0.35 && state.mode === "playing") {
        ctx.font = 'bold 11px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const pillY = cy - r * 0.68;
        ctx.fillStyle = "rgba(6, 16, 24, 0.78)";
        ctx.fillRect(cx - 88, pillY - 12, 176, 24);
        ctx.strokeStyle = `rgba(255, 190, 85, ${0.75 * environment.fogFactor})`;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cx - 88, pillY - 12, 176, 24);
        ctx.fillStyle = "#ffbe55";
        ctx.fillText("LOW VISIBILITY — FOG", cx, pillY);
      }
    }
    ctx.restore();
  }

  function drawReticle(cx, horizonY) {
    const rx = cx + player.reticleOffsetX;
    const ry = horizonY + player.reticleOffsetY;
    const speedRatio = Math.min(1, Math.abs(player.angularVel) / PAN_MAX_SPEED);
    const spread = 9 + speedRatio * 7;

    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(player.bankAngle);
    ctx.strokeStyle = state.pulseFlash > 0.2 ? "#fff1cf" : "#52e5cf";
    ctx.lineWidth = 1.6;

    ctx.beginPath();
    ctx.moveTo(-28 - speedRatio * 5, 0);
    ctx.lineTo(-spread, 0);
    ctx.moveTo(spread, 0);
    ctx.lineTo(28 + speedRatio * 5, 0);
    ctx.moveTo(0, -28 - speedRatio * 5);
    ctx.lineTo(0, -spread);
    ctx.moveTo(0, spread);
    ctx.lineTo(0, 28 + speedRatio * 5);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 16 + speedRatio * 4 + state.pulseFlash * 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    for (const ripple of state.ripples) {
      ctx.strokeStyle = `rgba(82, 229, 207, ${Math.max(0, ripple.alpha)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawLevelObjective(cx, cy, r) {
    if (state.mode !== "playing") return;
    const exitDeg = String(objects.exitGate.angle).padStart(3, "0");
    let text;
    if (objects.exitGate.unlocked) {
      text = `OBJECTIVE: Aim at Safe Exit (+${exitDeg}°) & Press Space/Click`;
    } else if (state.level === 5) {
      const done = objects.receivers.filter((rec) => rec.activated).length;
      text = `FINAL LEVEL 05: Grand Lighthouse — Receivers (${done}/${objects.receivers.length})`;
    } else if (state.level === 4) {
      const done = objects.receivers.filter((rec) => rec.activated).length;
      text = `LEVEL 04: Stormy Fortress — Power Receivers (${done}/${objects.receivers.length})`;
    } else if (state.level === 3) {
      const done = objects.receivers.filter((rec) => rec.activated).length;
      text = `LEVEL 03: Abandoned Harbor — Power Receivers (${done}/${objects.receivers.length})`;
    } else if (state.level === 2) {
      const done = objects.receivers.filter((rec) => rec.activated).length;
      text = `LEVEL 02: Cliff Caves — Power Receivers (${done}/${objects.receivers.length})`;
    } else {
      text = "LEVEL 01: Rotate Prism (+038°) East → Power Receiver (+072°)";
    }

    ctx.save();
    ctx.font = '600 11px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const y = cy + r * 0.56;
    const w = Math.min(r * 1.48, 390);
    ctx.fillStyle = "rgba(6, 16, 24, 0.72)";
    ctx.fillRect(cx - w * 0.5, y - 12, w, 24);
    ctx.strokeStyle = objects.exitGate.unlocked ? "rgba(82, 229, 207, 0.75)" : "rgba(255, 190, 85, 0.45)";
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - w * 0.5, y - 12, w, 24);
    ctx.fillStyle = objects.exitGate.unlocked ? "#52e5cf" : "#e6f6f7";
    ctx.fillText(text, cx, y);
    ctx.restore();
  }

  function drawMovementBar(cx, cy, r) {
    const barW = Math.min(r * 1.15, 220);
    const barY = cy + r * 0.72;
    const signed = clamp(toSignedBearing(camera.bearing), -PAN_LIMIT_DEG, PAN_LIMIT_DEG);
    const t = (signed + PAN_LIMIT_DEG) / (PAN_LIMIT_DEG * 2);
    const markerX = cx - barW * 0.5 + barW * t;

    ctx.save();
    // Track
    ctx.strokeStyle = "rgba(143, 180, 189, 0.35)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - barW * 0.5, barY);
    ctx.lineTo(cx + barW * 0.5, barY);
    ctx.stroke();

    // Wall stop caps
    ctx.strokeStyle = player.wallHitFlash > 0 && player.wallHitSide === -1 ? "#ff6b6b" : "rgba(255, 190, 85, 0.7)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - barW * 0.5, barY - 6);
    ctx.lineTo(cx - barW * 0.5, barY + 6);
    ctx.stroke();

    ctx.strokeStyle = player.wallHitFlash > 0 && player.wallHitSide === 1 ? "#ff6b6b" : "rgba(255, 190, 85, 0.7)";
    ctx.beginPath();
    ctx.moveTo(cx + barW * 0.5, barY - 6);
    ctx.lineTo(cx + barW * 0.5, barY + 6);
    ctx.stroke();

    // Player marker
    ctx.fillStyle = "#52e5cf";
    ctx.beginPath();
    ctx.arc(markerX, barY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function render() {
    const w = state.width;
    const h = state.height;
    if (w <= 0 || h <= 0) return;

    const shakeX = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake : 0;
    const shakeY = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake : 0;

    const cx = w * 0.5 + shakeX;
    const cy = h * 0.5 + shakeY;
    const horizonY = h * 0.54 + camera.swayY + shakeY;
    const lensRadius = Math.min(w, h) * 0.44;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#03090f";
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, lensRadius, 0, Math.PI * 2);
    ctx.clip();

    drawSkyAndSea(cx, cy, horizonY, lensRadius);
    drawIslandsAndLighthouse(cx, horizonY, lensRadius);
    drawPhase06World(cx, horizonY, lensRadius);
    drawPrisms(cx, horizonY, lensRadius);
    drawShipsAndBirds(cx, horizonY, lensRadius);
    drawBearingTicks(cx, horizonY, lensRadius);
    drawTargets(cx, horizonY, lensRadius);
    drawShadowHazard(cx, horizonY, lensRadius);
    drawFogBands(cx, cy, horizonY, lensRadius);
    drawFresnelRings(cx, cy, lensRadius);
    drawReticle(cx, horizonY);
    drawLevelObjective(cx, cy, lensRadius);
    drawMovementBar(cx, cy, lensRadius);

    // Wall-collision bumper glow on lens edge
    if (player.wallHitFlash > 0) {
      const sideX = player.wallHitSide < 0 ? cx - lensRadius : cx + lensRadius;
      const wg = ctx.createRadialGradient(sideX, cy, 4, sideX, cy, lensRadius * 0.45);
      wg.addColorStop(0, `rgba(255, 107, 107, ${0.45 * player.wallHitFlash})`);
      wg.addColorStop(1, "rgba(255, 107, 107, 0)");
      ctx.fillStyle = wg;
      ctx.fillRect(cx - lensRadius, cy - lensRadius, lensRadius * 2, lensRadius * 2);
    }

    environment.lighthouse.towerHeight = state.level === 5 ? 0.4 : 0.26;
    environment.lighthouse.beamSpeed = state.level === 5 ? 1.25 : 0.9;

    if (state.level === 5) {
      // Level 05: Grand Final Lighthouse — massive tower, all mechanics combined
      environment.fogBands = [
        { angle: -116, widthDeg: 38, speed: 4.6, density: 0.84, yOffset: -0.02 },
        { angle: -56, widthDeg: 40, speed: -4.2, density: 0.86, yOffset: 0.02 },
        { angle: 8, widthDeg: 36, speed: 4.0, density: 0.82, yOffset: -0.01 },
        { angle: 66, widthDeg: 42, speed: -4.4, density: 0.88, yOffset: 0.03 },
        { angle: 118, widthDeg: 34, speed: 4.1, density: 0.8, yOffset: 0.01 },
      ];

      objects.prisms = [
        { id: 1, angle: -120, aimDir: 1, targetAimDir: 1, glow: 0, receiving: false },
        { id: 2, angle: -86, aimDir: 1, targetAimDir: 1, glow: 0, receiving: false },
        { id: 3, angle: -50, aimDir: 1, targetAimDir: 1, glow: 0, receiving: false },
        { id: 4, angle: -10, aimDir: -1, targetAimDir: -1, glow: 0, receiving: false },
        { id: 5, angle: 32, aimDir: 1, targetAimDir: 1, glow: 0, receiving: false },
        { id: 6, angle: 72, aimDir: -1, targetAimDir: -1, glow: 0, receiving: false },
        { id: 7, angle: 108, aimDir: -1, targetAimDir: -1, glow: 0, receiving: false },
      ];

      objects.obstacles = [
        { angle: -102, width: 22, height: 0.31, moveSpeed: 16, minAngle: -126, maxAngle: -80, dir: 1 },
        { angle: -42, width: 20, height: 0.29, moveSpeed: 15, minAngle: -64, maxAngle: -20, dir: -1 },
        { angle: 12, width: 21, height: 0.3, moveSpeed: 17, minAngle: -8, maxAngle: 34, dir: 1 },
        { angle: 58, width: 20, height: 0.32, moveSpeed: 16, minAngle: 38, maxAngle: 78, dir: -1 },
        { angle: 102, width: 21, height: 0.29, moveSpeed: 15, minAngle: 82, maxAngle: 120, dir: 1 },
      ];

      objects.corridors = [
        { startAngle: -92, endAngle: -78 },
        { startAngle: 64, endAngle: 80 },
      ];

      objects.receivers = [
        { id: 1, angle: -68, charge: 0, activated: false },
        { id: 2, angle: -28, charge: 0, activated: false },
        { id: 3, angle: 52, charge: 0, activated: false },
        { id: 4, angle: 90, charge: 0, activated: false },
      ];

      objects.sentries = [
        { angle: -108, minAngle: -130, maxAngle: -76, dir: 1, speed: 30, coneDeg: 16, alert: false },
        { angle: -36, minAngle: -62, maxAngle: -10, dir: -1, speed: 28, coneDeg: 15, alert: false },
        { angle: 40, minAngle: 12, maxAngle: 68, dir: 1, speed: 31, coneDeg: 16, alert: false },
        { angle: 108, minAngle: 78, maxAngle: 132, dir: -1, speed: 32, coneDeg: 16, alert: false },
      ];

      objects.exitGate = { angle: 130, unlocked: false, pulse: 0 };
    } else if (state.level === 4) {
      const lightning = Math.sin(state.elapsed * 0.9) > 0.985 || Math.sin(state.elapsed * 2.3) > 0.992;
      if (lightning) {
        ctx.fillStyle = "rgba(220, 244, 255, 0.22)";
        ctx.fillRect(cx - lensRadius, cy - lensRadius, lensRadius * 2, lensRadius * 2);
      }
    }

    const vignette = ctx.createRadialGradient(cx, cy, lensRadius * 0.55, cx, cy, lensRadius);
    vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignette.addColorStop(1, "rgba(0, 0, 0, 0.55)");
    ctx.fillStyle = vignette;
    ctx.fillRect(cx - lensRadius, cy - lensRadius, lensRadius * 2, lensRadius * 2);

    ctx.restore();

    ctx.strokeStyle = objects.exitGate.unlocked ? "rgba(255, 190, 85, 0.85)" : "rgba(82, 229, 207, 0.5)";
    ctx.lineWidth = objects.exitGate.unlocked ? 3.5 : 3;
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
    const frameDt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;

    state.accumulator += frameDt;
    while (state.accumulator >= FIXED_DT) {
      fixedUpdate(FIXED_DT);
      state.accumulator -= FIXED_DT;
    }

    render();
    requestAnimationFrame(loop);
  }

  // Input listeners
  window.addEventListener("keydown", (e) => {
    const typing = document.activeElement && ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName);
    if (typing) return;

    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    state.keys.add(e.code);

    if (e.code === "Space" && state.mode === "playing") {
      attemptLock();
    } else if (e.code === "KeyE" && state.mode === "playing") {
      const p = findPrismNearReticle();
      if (p) rotatePrism(p);
      else setStatus("Aim reticle over a prism stalk and press E to rotate.");
    } else if (e.code === "KeyP") {
      togglePause();
    } else if (e.code === "KeyR") {
      resetGame(state.mode === "playing" || state.mode === "gameover");
    }
  });

  window.addEventListener("keyup", (e) => {
    state.keys.delete(e.code);
  });

  canvas.addEventListener("wheel", (e) => {
    if (state.mode !== "playing") return;
    e.preventDefault();
    camera.targetFov = clamp(camera.targetFov + Math.sign(e.deltaY) * 6, MIN_FOV, MAX_FOV);
  }, { passive: false });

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

    player.reticleOffsetX = clamp(dx, -maxOffset, maxOffset);
    player.reticleOffsetY = clamp(dy, -maxOffset, maxOffset);

    if (state.dragging && state.mode === "playing") {
      const moveX = e.clientX - state.lastPointerX;
      state.lastPointerX = e.clientX;
      applyWallLimits(player.bearing - moveX * 0.25);
    }
  });

  canvas.addEventListener("pointerup", (e) => {
    state.dragging = false;
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  });

  btnStart.addEventListener("click", () => resetGame(true));
  if (btnContinue) {
    btnContinue.addEventListener("click", () => {
      const unlocked = Math.max(1, Math.min(5, Number(profile.unlockedLevel) || 1));
      state.level = Math.max(1, Math.min(unlocked, Number(profile.lastLevel) || 1));
      resetGame(true);
    });
  }
  btnLevel1.addEventListener("click", () => {
    state.level = 1;
    resetGame(true);
  });
  btnLevel2.addEventListener("click", () => {
    state.level = 2;
    resetGame(true);
  });
  btnLevel3.addEventListener("click", () => {
    state.level = 3;
    resetGame(true);
  });
  btnLevel4.addEventListener("click", () => {
    state.level = 4;
    resetGame(true);
  });
  btnLevel5.addEventListener("click", () => {
    state.level = 5;
    resetGame(true);
  });
  btnOpenRegister.addEventListener("click", () => setMode("register"));
  btnOpenInstructions.addEventListener("click", () => setMode("instructions"));
  btnOpenSettings.addEventListener("click", () => setMode("settings"));
  if (btnOpenScoreboard) btnOpenScoreboard.addEventListener("click", () => setMode("scoreboard"));
  if (btnScoreboardReplay) btnScoreboardReplay.addEventListener("click", () => resetGame(true));
  if (btnScoreboardBack) btnScoreboardBack.addEventListener("click", () => setMode("menu"));
  btnRegisterBack.addEventListener("click", () => setMode("menu"));
  btnInstructionsBack.addEventListener("click", () => setMode("menu"));
  btnSettingsBack.addEventListener("click", () => setMode("menu"));
  btnGameOverMenu.addEventListener("click", () => resetGame(false));
  if (btnNextLevel) {
    btnNextLevel.addEventListener("click", () => {
      if (state.level < 5) state.level += 1;
      resetGame(true);
    });
  }
  if (btnVictoryRetry) btnVictoryRetry.addEventListener("click", () => resetGame(true));
  if (btnVictoryMenu) btnVictoryMenu.addEventListener("click", () => resetGame(false));

  registerForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const cleaned = inputPlayerName.value.trim();
    if (cleaned.length < 2 || cleaned.length > 24) {
      registerError.classList.remove("hidden");
      return;
    }
    registerError.classList.add("hidden");
    profile.name = cleaned;
    profile.rank = inputPlayerRank.value || "Lookout";
    saveJSON(PLAYER_STORAGE_KEY, profile);
    syncProfileUI();
    setMode("menu");
    setStatus(`Profile saved — welcome aboard, ${profile.rank} ${profile.name}.`);
  });

  btnSettingsSave.addEventListener("click", () => {
    settings.duration = Number(settingDuration.value) || DEFAULT_WATCH_DURATION;
    settings.defaultFov = clamp(Number(settingFov.value) || DEFAULT_FOV, MIN_FOV, MAX_FOV);
    settings.swayEnabled = Boolean(settingSway.checked);
    saveJSON(SETTINGS_STORAGE_KEY, settings);
    camera.fov = settings.defaultFov;
    camera.targetFov = settings.defaultFov;
    state.timeLeft = settings.duration;
    updateHUD();
    setMode("menu");
    setStatus("Settings saved.");
  });

  btnPause.addEventListener("click", togglePause);
  btnResume.addEventListener("click", togglePause);
  btnRestart.addEventListener("click", () => resetGame(state.mode === "playing" || state.mode === "paused" || state.mode === "gameover"));
  btnPauseRestart.addEventListener("click", () => resetGame(true));
  btnPlayAgain.addEventListener("click", () => resetGame(true));

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(frame);
  window.addEventListener("resize", resize);

  syncProfileUI();
  syncSettingsUI();
  resize();
  resetGame(false);
  requestAnimationFrame(loop);
})();
