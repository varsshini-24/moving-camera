
"use strict";

(() => {
  const W = 960;
  const H = 540;
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const liveRegion = document.getElementById("a11y-status");
  const State = { MENU: "MENU", SELECT: "SELECT", CONTROLS: "CONTROLS", PLAYING: "PLAYING", PAUSED: "PAUSED", STAGE_CLEAR: "STAGE_CLEAR" };
  const COLORS = {
    ink: "#080d18", panel: "#111c2c", panelEdge: "#2b425b", white: "#eaf7ff",
    muted: "#91a8bb", cyan: "#62e8f4", blue: "#5c9dff", amber: "#ffc46b",
    pink: "#ff608c", green: "#8df2bb", platform: "#334d66"
  };
  const SAVE_KEY = "moving-camera-save-v1";
  const PLAYER_ACCELERATION = 1900;
  const PLAYER_MAX_SPEED = 280;
  const MAX_COLLISION_STEP = 9;
  const COYOTE_TIME = 0.1;
  const JUMP_BUFFER_TIME = 0.1;
  const DEATH_PLANE_MARGIN = 100;
  const PORTAL_COLLISION = { w: 42, h: 56 };
  const CAMERA_LERP_SPEED = 7.5;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const lerp = (a, b, t) => a + (b - a) * t;
  const intersects = (a, b) => {
    const aw = a.w === undefined ? a.width : a.w;
    const ah = a.h === undefined ? a.height : a.h;
    const bw = b.w === undefined ? b.width : b.w;
    const bh = b.h === undefined ? b.height : b.h;
    return a.x < b.x + bw && a.x + aw > b.x && a.y < b.y + bh && a.y + ah > b.y;
  };
  const roundedRect = (c, x, y, w, h, r) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
  };

  const stages = [
    {
      name: "First Contact", subtitle: "A bridge is only as far away as your camera.",
      spawn: [74, 398], bounds: [-220, 360, 0, 0], prompt: "WASD MOVE   ·   SPACE JUMP   ·   J / DRAG RIGHT TO PULL THE BRIDGE",
      platforms: [
        { x: 0, y: 470, w: 240, h: 70 }, { x: 670, y: 470, w: 290, h: 70 },
        { x: 285, y: 405, w: 90, h: 18, type: "CAM_LOCKED" },
        { x: 415, y: 405, w: 90, h: 18, type: "CAM_LOCKED" },
        { x: 545, y: 405, w: 90, h: 18, type: "CAM_LOCKED" },
        { x: 770, y: 365, w: 70, h: 16 }
      ],
      spikes: [{ x: 240, y: 492, w: 430, h: 32 }],
      signs: [{ x: 20, y: 300, lines: ["A / D  MOVE", "SPACE  JUMP", "J / DRAG  PAN"] }],
      portal: [874, 408], shard: [592, 355], par: [520, 3], parScore: 560
    },
    {
      name: "Elevator Logic", subtitle: "Move the view. Ride the platform. Keep your footing.",
      spawn: [88, 380], bounds: [0, 0, -280, 0], prompt: "WASD MOVE   ·   SPACE JUMP   ·   PAN UP WITH I / DRAG",
      platforms: [
        { x: 0, y: 465, w: 255, h: 75 }, { x: 120, y: 370, w: 110, h: 18 },
        { x: 265, y: 285, w: 100, h: 18, type: "CAM_LOCKED" },
        { x: 315, y: 190, w: 110, h: 18, type: "CAM_LOCKED" },
        { x: 490, y: 120, w: 160, h: 18 }, { x: 660, y: 120, w: 300, h: 420 }
      ],
      spikes: [{ x: 0, y: 515, w: 255, h: 25 }],
      signs: [{ x: 18, y: 275, lines: ["WASD  MOVE", "SPACE  JUMP", "I / DRAG  PAN UP"] }],
      portal: [820, 58], shard: [359, 142], par: [350, 3], parScore: 500
    },
    {
      name: "Negative Space", subtitle: "Inverse parallax retracts the wall from your path.",
      spawn: [70, 390], bounds: [0, 300, 0, 0], par: [520, 4], prompt: "PAN RIGHT - INVERSE WALL RETRACTS LEFT",
      platforms: [
        { x: 0, y: 470, w: 230, h: 70 }, { x: 565, y: 470, w: 395, h: 70 },
        { x: 285, y: 400, w: 90, h: 18, type: "CAM_LOCKED" },
        { x: 420, y: 390, w: 110, h: 18, type: "CAM_LOCKED" },
        { x: 392, y: 300, w: 38, h: 190, type: "PARALLAX", factor: -1 },
        { x: 742, y: 395, w: 110, h: 16 }
      ],
      spikes: [{ x: 230, y: 500, w: 335, h: 24 }],
      portal: [875, 408], shard: [338, 348], par: [420, 3], parScore: 500
    },
    {
      name: "Air Control", subtitle: "The camera can move the landing spot while you're airborne.",
      spawn: [62, 385], bounds: [-300, 360, 0, 0], par: [580, 4], prompt: "JUMP FIRST, PAN MID-AIR, CATCH THE SHIFTED STEP",
      platforms: [
        { x: 0, y: 470, w: 155, h: 70 }, { x: 280, y: 415, w: 105, h: 18, type: "CAM_LOCKED" },
        { x: 430, y: 350, w: 100, h: 18, type: "CAM_LOCKED" },
        { x: 600, y: 420, w: 105, h: 18, type: "CAM_LOCKED" },
        { x: 760, y: 470, w: 200, h: 70 }, { x: 800, y: 390, w: 75, h: 16 }
      ],
      spikes: [{ x: 155, y: 500, w: 605, h: 26 }],
      portal: [875, 408], shard: [467, 295], par: [520, 3], parScore: 640
    },
    {
      name: "Switchboard", subtitle: "A pressure plate calls the camera to its scripted mark.",
      spawn: [64, 405], bounds: [-220, 460, -100, 0], prompt: "STEP ON THE PLATE - CAMERA PANS TO ALIGN THE BRIDGE",
      platforms: [
        { x: 0, y: 470, w: 340, h: 70 }, { x: 510, y: 440, w: 115, h: 18, type: "CAM_LOCKED" },
        { x: 705, y: 470, w: 255, h: 70 }, { x: 830, y: 390, w: 85, h: 16 }
      ],
      spikes: [{ x: 340, y: 500, w: 365, h: 24 }],
      triggers: [{ x: 260, y: 448, w: 38, h: 18, target: [-190, 0], duration: 3.2 }],
      portal: [875, 408], shard: [580, 375], par: [540, 4], parScore: 600
    },
    {
      name: "Lock Zone", subtitle: "Free pan beyond the signal zone. In the zone, your view is fixed.",
      spawn: [64, 405], bounds: [0, 420, 0, 0], par: [560, 4], prompt: "FREE PAN OUTSIDE - CAMERA LOCKS INSIDE THE STRIPED ZONE",
      platforms: [
        { x: 0, y: 470, w: 230, h: 70 }, { x: 285, y: 410, w: 105, h: 18, type: "CAM_LOCKED" },
        { x: 480, y: 350, w: 110, h: 18, type: "PARALLAX", factor: 0.5 },
        { x: 710, y: 470, w: 250, h: 70 }, { x: 795, y: 390, w: 90, h: 16 }
      ],
      spikes: [{ x: 230, y: 500, w: 480, h: 24 }],
      zones: [{ x: 435, y: 260, w: 105, h: 210 }],
      portal: [875, 408], shard: [501, 294], par: [500, 3], parScore: 620
    },
    {
      name: "Alignment", subtitle: "Two parallax layers. One narrow alignment window.",
      spawn: [58, 405], bounds: [0, 520, 0, 0], par: [780, 6], prompt: "ALIGN BOTH PARALLAX STEPS WITH THE CYAN MARKERS",
      platforms: [
        { x: 0, y: 470, w: 175, h: 70 }, { x: 265, y: 420, w: 78, h: 16, type: "CAM_LOCKED" },
        { x: 430, y: 360, w: 80, h: 16, type: "PARALLAX", factor: 0.5 },
        { x: 605, y: 305, w: 80, h: 16, type: "PARALLAX", factor: -0.5 },
        { x: 795, y: 470, w: 165, h: 70 }, { x: 830, y: 390, w: 75, h: 16 }
      ],
      spikes: [{ x: 175, y: 500, w: 620, h: 24 }],
      triggers: [{ x: 118, y: 450, w: 32, h: 20, target: [160, 0], duration: 2 }],
      portal: [875, 408], shard: [645, 246], par: [700, 4], parScore: 760
    },
    {
      name: "Final Exposure", subtitle: "Everything you learned. One last image to frame.",
      spawn: [58, 405], bounds: [-220, 620, -150, 0], prompt: "FINAL TEST - TRIGGERS - INVERSE WALL - DUAL-AXIS PAN",
      platforms: [
        { x: 0, y: 470, w: 170, h: 70 }, { x: 265, y: 415, w: 85, h: 16, type: "CAM_LOCKED" },
        { x: 420, y: 350, w: 88, h: 16, type: "PARALLAX", factor: -0.6 },
        { x: 570, y: 305, w: 80, h: 16, type: "CAM_LOCKED" },
        { x: 760, y: 410, w: 90, h: 16, type: "CAM_LOCKED" },
        { x: 872, y: 470, w: 250, h: 70 }, { x: 970, y: 390, w: 85, h: 16 }
      ],
      spikes: [{ x: 170, y: 500, w: 702, h: 24 }, { x: 390, y: 458, w: 88, h: 18 }],
      triggers: [{ x: 110, y: 448, w: 34, h: 20, target: [-160, -25], duration: 2.5 }],
      zones: [{ x: 735, y: 265, w: 130, h: 205 }],
      portal: [1010, 408], shard: [613, 249], par: [960, 7], parScore: 1140
    }
  ];

  function loadSave() {
    const empty = { unlocked: 0, stars: Array(stages.length).fill(0), shards: Array(stages.length).fill(false), muted: false, sensitivity: 1 };
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (!saved || typeof saved !== "object") return empty;
      return {
        unlocked: clamp(Number(saved.unlocked) || 0, 0, stages.length - 1),
        stars: empty.stars.map((_, i) => clamp(Number(saved.stars && saved.stars[i]) || 0, 0, 3)),
        shards: empty.shards.map((_, i) => Boolean(saved.shards && saved.shards[i])),
        muted: Boolean(saved.muted),
        sensitivity: clamp(Number(saved.sensitivity) || 1, 0.4, 2)
      };
    } catch (error) {
      console.warn("Save data could not be read; starting with a fresh profile.", error);
      return empty;
    }
  }
  const save = loadSave();
  function persist() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch (error) {
      console.warn("Progress could not be saved in this browser.", error);
    }
  }

  class Platform {
    constructor(data) {
      Object.assign(this, data);
      this.type = data.type || "STATIC";
      this.factor = Number.isFinite(data.factor) ? data.factor : 1;
      this.originX = data.originX === undefined ? data.x : data.originX;
      this.originY = data.originY === undefined ? data.y : data.originY;
      this.prevX = data.x;
      this.prevY = data.y;
      this.dx = 0;
      this.dy = 0;
    }
    update(camera) {
      this.prevX = this.x;
      this.prevY = this.y;
      if (this.type === "CAM_LOCKED") {
        this.x = this.originX + camera.x;
        this.y = this.originY + camera.y;
      } else if (this.type === "PARALLAX") {
        this.x = this.originX + camera.x * this.factor;
        this.y = this.originY + camera.y * this.factor;
      }
      this.dx = this.x - this.prevX;
      this.dy = this.y - this.prevY;
    }
    get moving() { return this.type !== "STATIC"; }
  }

  class Player {
    constructor() {
      this.width = 27;
      this.height = 37;
      this.reset(0, 0);
    }
    reset(x, y) {
      this.x = x; this.y = y; this.vx = 0; this.vy = 0;
      this.grounded = false; this.coyote = 0; this.jumpBuffer = 0;
      this.facing = 1; this.runTime = 0; this.squash = 1; this.stretch = 1;
    }
  }

  const player = new Player();
  const camera = { x: 0, y: 0, targetX: 0, targetY: 0, lerpSpeed: CAMERA_LERP_SPEED, manualLock: false, limitsHit: false, shifts: 0, distance: 0 };
  let state = State.MENU;
  let stageIndex = 0;
  let level = null;
  let platforms = [];
  let particles = [];
  let keys = new Set();
  let mouse = { x: 0, y: 0, down: false, dragging: false, lastX: 0, lastY: 0 };
  let lastTime = 0;
  let time = 0;
  let shake = 0;
  let clearTimer = 0;
  let scriptedCamera = 0;
  let triggerUsed = false;
  let zoneLock = false;
  let shardTaken = false;
  let stageShifts = 0;
  let stageDistance = 0;
  let pendingShiftDistance = 0;
  let runStars = 0;
  let limitFlash = 0;
  let deathCount = 0;
  let audioContext = null;
  let musicMuted = save.muted;
  let panTick = 0;

  function sound(kind) {
    if (musicMuted) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      audioContext = audioContext || new Audio();
      if (audioContext.state === "suspended") audioContext.resume().catch((error) => console.warn("Audio context could not resume.", error));
      const osc = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const now = audioContext.currentTime;
      const config = {
        jump: [440, 720, 0.12, "sine"], land: [170, 90, 0.11, "triangle"],
        pan: [240, 280, 0.035, "sine"], trigger: [520, 920, 0.24, "sine"],
        death: [320, 70, 0.34, "sawtooth"], clear: [520, 1040, 0.6, "triangle"]
      }[kind];
      if (!config) return;
      osc.type = config[3];
      osc.frequency.setValueAtTime(config[0], now);
      osc.frequency.exponentialRampToValueAtTime(config[1], now + config[2]);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.045, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + config[2]);
      osc.connect(gain); gain.connect(audioContext.destination);
      osc.start(now); osc.stop(now + config[2] + 0.02);
    } catch (error) {
      console.warn("Audio could not be started.", error);
      musicMuted = true;
    }
  }

  function emit(x, y, color, count, opts) {
    if (particles.length > 240) particles.splice(0, particles.length - 240);
    const o = opts || {};
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (o.speed || 70) * (0.25 + Math.random());
      particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - (o.lift || 0),
        life: (o.life || 0.45) * (0.6 + Math.random() * 0.7),
        maxLife: o.life || 0.45, size: 2 + Math.random() * (o.size || 3), color
      });
    }
  }

  function setStatus(message) {
    liveRegion.textContent = message;
  }

  function loadStage(index) {
    stageIndex = clamp(index, 0, stages.length - 1);
    level = stages[stageIndex];
    platforms = level.platforms.map((p) => new Platform(p));
    player.reset(level.spawn[0], level.spawn[1]);
    camera.x = camera.y = camera.targetX = camera.targetY = 0;
    camera.manualLock = false;
    camera.shifts = camera.distance = 0;
    particles = [];
    triggerUsed = false; scriptedCamera = 0; zoneLock = false;
    shardTaken = Boolean(save.shards[stageIndex]); stageShifts = 0; stageDistance = 0; deathCount = 0;
    pendingShiftDistance = 0;
    runStars = 0;
    state = State.PLAYING;
    setStatus(`Stage ${stageIndex + 1}: ${level.name}`);
  }

  function respawn() {
    sound("death");
    shake = 0.28;
    emit(player.x + player.width / 2, player.y + player.height / 2, COLORS.cyan, 22, { speed: 130, life: 0.6, size: 4 });
    deathCount++;
    player.reset(level.spawn[0], level.spawn[1]);
    camera.targetX = camera.x; camera.targetY = camera.y;
  }

  function nextStage() {
    const silverDistance = Math.max(level.parScore, level.par[0] * 1.45);
    runStars = stageDistance <= level.par[0] && stageShifts <= level.par[1] && shardTaken ? 3 :
      stageDistance <= silverDistance && stageShifts <= level.par[1] + 2 ? 2 : 1;
    save.stars[stageIndex] = Math.max(save.stars[stageIndex], runStars);
    if (shardTaken) save.shards[stageIndex] = true;
    save.unlocked = Math.max(save.unlocked, Math.min(stages.length - 1, stageIndex + 1));
    persist();
    sound("clear");
    state = State.STAGE_CLEAR;
    clearTimer = 0;
    setStatus(`Stage ${stageIndex + 1} cleared. ${runStars} stars.`);
  }

  function activeCameraBounds() {
    return { minX: level.bounds[0], maxX: level.bounds[1], minY: level.bounds[2], maxY: level.bounds[3] };
  }

  function cameraPan(dx, dy) {
    if (camera.manualLock || zoneLock || scriptedCamera > 0) return;
    const b = activeCameraBounds();
    const nextX = clamp(camera.targetX + dx, b.minX, b.maxX);
    const nextY = clamp(camera.targetY + dy, b.minY, b.maxY);
    if (nextX !== camera.targetX + dx || nextY !== camera.targetY + dy) limitFlash = 0.25;
    if (nextX !== camera.targetX || nextY !== camera.targetY) {
      pendingShiftDistance += Math.hypot(nextX - camera.targetX, nextY - camera.targetY);
      if (pendingShiftDistance >= 80) {
        stageShifts++;
        camera.shifts++;
        pendingShiftDistance %= 80;
      }
      camera.targetX = nextX; camera.targetY = nextY;
    }
  }

  function moveCamera(dt) {
    const oldX = camera.x, oldY = camera.y;
    const ease = 1 - Math.exp(-camera.lerpSpeed * dt);
    let nx = lerp(camera.x, camera.targetX, ease);
    let ny = lerp(camera.y, camera.targetY, ease);
    camera.limitsHit = limitFlash > 0;
    camera.x = nx; camera.y = ny;
    const dx = camera.x - oldX, dy = camera.y - oldY;
    if (Math.abs(dx) + Math.abs(dy) > 0.25) {
      camera.distance += Math.hypot(dx, dy);
      stageDistance += Math.hypot(dx, dy);
      panTick += dt;
      if (panTick > 0.18) { sound("pan"); panTick = 0; }
    }
  }

  function resolveAxis(entity, delta, axis, collisionPlatforms) {
    const entityWidth = entity.w === undefined ? entity.width : entity.w;
    const entityHeight = entity.h === undefined ? entity.height : entity.h;
    const pos = axis;
    entity[pos] += delta;
    for (const p of collisionPlatforms) {
      if (!intersects(entity, { x: p.x, y: p.y, w: p.w, h: p.h })) continue;
      if (axis === "x") {
        if (delta > 0) entity.x = p.x - entityWidth;
        else if (delta < 0) entity.x = p.x + p.w;
        entity.vx = 0;
      } else {
        if (delta > 0) {
          entity.y = p.y - entityHeight;
          entity.grounded = true;
          entity.groundPlatform = p;
        } else if (delta < 0) entity.y = p.y + p.h;
        entity.vy = 0;
      }
    }
  }

  function updatePlayer(dt) {
    const left = keys.has("a") || keys.has("arrowleft");
    const right = keys.has("d") || keys.has("arrowright");
    const jump = keys.has("w") || keys.has("arrowup") || keys.has(" ");
    const accel = PLAYER_ACCELERATION;
    const maxSpeed = PLAYER_MAX_SPEED;
    if (left !== right) {
      player.vx += (right ? 1 : -1) * accel * dt;
      player.facing = right ? 1 : -1;
    } else player.vx *= Math.exp(-10 * dt);
    player.vx = clamp(player.vx, -maxSpeed, maxSpeed);
    if (Math.abs(player.vx) < 4) player.vx = 0;
    if (jump && !player.jumpHeld) player.jumpBuffer = JUMP_BUFFER_TIME;
    player.jumpHeld = jump;
    player.jumpBuffer = Math.max(0, player.jumpBuffer - dt);
    player.coyote = player.grounded ? COYOTE_TIME : Math.max(0, player.coyote - dt);

    if (player.grounded && player.groundPlatform && player.groundPlatform.moving) {
      const p = player.groundPlatform;
      player.x += p.dx;
      player.y += p.dy;
      for (const wall of platforms) {
        if (wall === p || wall.moving) continue;
        if (intersects(player, wall)) {
          respawn();
          return;
        }
      }
    }

    if (player.jumpBuffer > 0 && player.coyote > 0) {
      player.vy = -585;
      player.grounded = false;
      player.coyote = 0;
      player.jumpBuffer = 0;
      player.stretch = 1.22; player.squash = 0.84;
      sound("jump");
      emit(player.x + player.width / 2, player.y + player.height, COLORS.cyan, 8, { speed: 50, lift: 35 });
    }
    if (!jump && player.vy < -170) player.vy *= 0.55;

    player.vy = Math.min(900, player.vy + 1650 * dt);
    const substeps = Math.max(1, Math.ceil(Math.max(Math.abs(player.vx * dt), Math.abs(player.vy * dt)) / MAX_COLLISION_STEP));
    const sx = player.vx * dt / substeps;
    const sy = player.vy * dt / substeps;
    const oldGrounded = player.grounded;
    player.grounded = false; player.groundPlatform = null;
    for (let i = 0; i < substeps; i++) {
      resolveAxis(player, sx, "x", platforms);
      resolveAxis(player, sy, "y", platforms);
    }
    if (!oldGrounded && player.grounded) {
      player.squash = 1.23; player.stretch = 0.8;
      sound("land");
      emit(player.x + player.width / 2, player.y + player.height, COLORS.amber, 9, { speed: 80, life: 0.35 });
    }
    player.squash = lerp(player.squash, 1, Math.min(1, dt * 10));
    player.stretch = lerp(player.stretch, 1, Math.min(1, dt * 10));
    if (Math.abs(player.vx) > 25) player.runTime += dt * Math.abs(player.vx) / 75;
    if (player.y > H + camera.y + DEATH_PLANE_MARGIN) respawn();
  }

  function updateWorld(dt) {
    if (keys.has("i")) cameraPan(0, -CAMERA_PAN_SPEED * dt * save.sensitivity);
    if (keys.has("k")) cameraPan(0, CAMERA_PAN_SPEED * dt * save.sensitivity);
    if (keys.has("j")) cameraPan(-CAMERA_PAN_SPEED * dt * save.sensitivity, 0);
    if (keys.has("l")) cameraPan(CAMERA_PAN_SPEED * dt * save.sensitivity, 0);

    const b = activeCameraBounds();
    camera.targetX = clamp(camera.targetX, b.minX, b.maxX);
    camera.targetY = clamp(camera.targetY, b.minY, b.maxY);
    moveCamera(dt);
    for (const p of platforms) p.update(camera);

    const px = player.x + player.width / 2, py = player.y + player.height;
    zoneLock = (level.zones || []).some((z) => px >= z.x && px <= z.x + z.w && py >= z.y && py <= z.y + z.h);
    if (zoneLock) camera.targetX = camera.x, camera.targetY = camera.y;

    updatePlayer(dt);
    if (state !== State.PLAYING) return;
    if (platforms.some((p) => p.moving && intersects(player, p))) {
      respawn();
      return;
    }

    if ((level.spikes || []).some((spike) => intersects(player, spike))) {
      respawn(); return;
    }
    if (level.portal && intersects(player, { x: level.portal[0], y: level.portal[1], w: PORTAL_COLLISION.w, h: PORTAL_COLLISION.h })) {
      nextStage(); return;
    }
    if (level.shard && !shardTaken && intersects(player, { x: level.shard[0] - 12, y: level.shard[1] - 12, w: 24, h: 24 })) {
      shardTaken = true;
      save.shards[stageIndex] = true;
      persist();
      emit(level.shard[0], level.shard[1], COLORS.amber, 18, { speed: 100, life: 0.65 });
      sound("trigger");
      setStatus("Aperture shard collected.");
    }
    if (!triggerUsed) {
      for (const t of level.triggers || []) {
        if (intersects(player, t)) {
          triggerUsed = true;
          camera.targetX = clamp(t.target[0], b.minX, b.maxX);
          camera.targetY = clamp(t.target[1], b.minY, b.maxY);
          stageShifts++; camera.shifts++; pendingShiftDistance = 0;
          scriptedCamera = t.duration;
          camera.manualLock = true;
          sound("trigger");
          emit(t.x + t.w / 2, t.y, COLORS.cyan, 14, { speed: 70, lift: 20 });
          break;
        }
      }
    }
    scriptedCamera = Math.max(0, scriptedCamera - dt);
    if (scriptedCamera <= 0) camera.manualLock = false;
  }

  function updateParticles(dt) {
    for (const p of particles) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= Math.exp(-2.2 * dt); p.vy += 220 * dt;
    }
    particles = particles.filter((p) => p.life > 0);
  }

  function update(dt) {
    time += dt;
    if (state === State.PLAYING) updateWorld(dt);
    else if (state === State.STAGE_CLEAR) {
      clearTimer += dt;
      if (clearTimer > 0.8 && keys.has("enter")) {
        if (stageIndex === stages.length - 1) state = State.MENU;
        else loadStage(stageIndex + 1);
      }
    }
    updateParticles(dt);
    shake = Math.max(0, shake - dt);
    limitFlash = Math.max(0, limitFlash - dt);
  }

  function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, "#0b1422"); gradient.addColorStop(1, "#101c2a");
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalAlpha = 0.28;
    for (let i = 0; i < 38; i++) {
      const x = ((i * 197 + 45 - camera.x * 0.12) % (W + 80) + W + 80) % (W + 80);
      const y = (i * 83 + 22) % H;
      ctx.fillStyle = i % 4 === 0 ? COLORS.cyan : "#96b2ca";
      ctx.globalAlpha = 0.16 + ((i * 7) % 10) / 40;
      ctx.fillRect(x, y, i % 6 === 0 ? 2 : 1, i % 6 === 0 ? 2 : 1);
    }
    ctx.globalAlpha = 0.13;
    ctx.strokeStyle = COLORS.cyan; ctx.lineWidth = 1;
    const gridOffset = ((-camera.x * 0.22) % 64 + 64) % 64;
    for (let x = gridOffset; x < W; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.restore();
  }

  function drawPlatform(p) {
    if (p.moving) {
      ctx.save();
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1;
      ctx.strokeStyle = p.type === "PARALLAX" ? "#ffc46b55" : "#62e8f455";
      ctx.strokeRect(p.originX, p.originY, p.w, p.h);
      ctx.setLineDash([]);
      if (Math.abs(p.x - p.originX) + Math.abs(p.y - p.originY) > 1) {
        ctx.beginPath(); ctx.moveTo(p.originX + p.w / 2, p.originY + p.h / 2); ctx.lineTo(p.x + p.w / 2, p.y + p.h / 2); ctx.stroke();
      }
      ctx.restore();
    }
    const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
    grad.addColorStop(0, p.moving ? (p.type === "PARALLAX" ? "#866b44" : "#356476") : "#354a61");
    grad.addColorStop(1, "#172536");
    roundedRect(ctx, p.x, p.y, p.w, p.h, 4); ctx.fillStyle = grad; ctx.fill();
    ctx.fillStyle = p.type === "PARALLAX" ? COLORS.amber : (p.moving ? COLORS.cyan : "#71869a");
    ctx.fillRect(p.x + 2, p.y, Math.max(0, p.w - 4), 2);
    if (p.type !== "STATIC") {
      ctx.fillStyle = "#d9fbff99";
      for (let x = p.x + 10; x < p.x + p.w - 5; x += 18) ctx.fillRect(x, p.y + 6, 3, 2);
    }
  }

  function drawPlayer() {
    const bob = player.grounded && Math.abs(player.vx) > 20 ? Math.sin(player.runTime * 9) * 2 : 0;
    const tilt = player.grounded ? clamp(player.vx / 1600, -0.12, 0.12) : clamp(player.vx / 2400, -0.08, 0.08);
    ctx.save();
    ctx.translate(player.x + player.width / 2, player.y + player.height / 2 + bob);
    ctx.rotate(tilt);
    ctx.scale(player.stretch, player.squash);
    ctx.shadowColor = "#62e8f4aa"; ctx.shadowBlur = 18;
    const body = ctx.createLinearGradient(0, -18, 0, 18);
    body.addColorStop(0, "#d5ffff"); body.addColorStop(0.45, "#70e8ee"); body.addColorStop(1, "#39a9c5");
    roundedRect(ctx, -13.5, -18, 27, 36, 9); ctx.fillStyle = body; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#092331";
    ctx.beginPath(); ctx.ellipse(player.facing * 4 + clamp(player.vx / 280, -1, 1), -3, 2.7, 4.4, -player.facing * 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(player.facing * 4.6, -4.6, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#a9ffff";
    ctx.fillRect(-6, 10, 12, 2);
    ctx.restore();
  }

  function drawStageWorld() {
    ctx.save();
    const offsetX = shake ? (Math.random() - 0.5) * 10 * (shake / 0.28) : 0;
    const offsetY = shake ? (Math.random() - 0.5) * 8 * (shake / 0.28) : 0;
    ctx.translate(offsetX - camera.x, offsetY - camera.y);

    for (const p of platforms) if (p.moving) drawPlatform(p);
    for (const p of platforms) if (!p.moving) drawPlatform(p);
    for (const spike of level.spikes || []) {
      ctx.fillStyle = "#602b45";
      ctx.fillRect(spike.x, spike.y, spike.w, spike.h);
      const count = Math.max(1, Math.floor(spike.w / 18));
      ctx.fillStyle = COLORS.pink;
      for (let i = 0; i < count; i++) {
        const x = spike.x + i * (spike.w / count);
        ctx.beginPath(); ctx.moveTo(x, spike.y + spike.h); ctx.lineTo(x + spike.w / count / 2, spike.y); ctx.lineTo(x + spike.w / count, spike.y + spike.h); ctx.closePath(); ctx.fill();
      }
    }
    for (const zone of level.zones || []) {
      ctx.fillStyle = zoneLock ? "#ffc46b18" : "#62e8f40b";
      ctx.fillRect(zone.x, zone.y, zone.w, zone.h);
      ctx.strokeStyle = zoneLock ? "#ffc46b88" : "#62e8f455";
      ctx.setLineDash([5, 6]); ctx.strokeRect(zone.x, zone.y, zone.w, zone.h); ctx.setLineDash([]);
      ctx.fillStyle = zoneLock ? COLORS.amber : COLORS.cyan;
      ctx.font = "9px monospace"; ctx.fillText("CAMERA LOCK ZONE", zone.x + 8, zone.y + 15);
    }
    for (const sign of level.signs || []) {
      ctx.fillStyle = "#0b1724e8";
      roundedRect(ctx, sign.x, sign.y, 152, sign.lines.length * 17 + 14, 7); ctx.fill();
      ctx.strokeStyle = "#62e8f466"; ctx.stroke();
      ctx.font = "10px monospace"; ctx.fillStyle = COLORS.cyan;
      sign.lines.forEach((line, i) => ctx.fillText(line, sign.x + 10, sign.y + 18 + i * 17));
    }
    for (const t of level.triggers || []) {
      const pulse = 0.6 + Math.sin(time * 5) * 0.16;
      ctx.fillStyle = triggerUsed ? "#315263" : `rgba(98,232,244,${pulse})`;
      roundedRect(ctx, t.x, t.y, t.w, t.h, 4); ctx.fill();
      ctx.fillStyle = "#eaffff";
      ctx.fillRect(t.x + 5, t.y + 4, t.w - 10, 3);
      ctx.font = "9px monospace"; ctx.fillStyle = COLORS.cyan;
      ctx.fillText("PAN", t.x - 1, t.y - 7);
    }
    if (level.shard && !shardTaken) {
      const [x, y] = level.shard;
      ctx.save(); ctx.translate(x, y); ctx.rotate(time * 0.7);
      ctx.shadowColor = COLORS.amber; ctx.shadowBlur = 20;
      ctx.fillStyle = COLORS.amber;
      ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(9, -3); ctx.lineTo(5, 11); ctx.lineTo(-7, 7); ctx.lineTo(-10, -5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    if (level.portal) {
      const [x, y] = level.portal;
      ctx.save(); ctx.translate(x + 21, y + 28);
      ctx.shadowColor = COLORS.cyan; ctx.shadowBlur = 25;
      ctx.strokeStyle = COLORS.cyan; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, 17 + Math.sin(time * 3) * 2, 27, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.35; ctx.fillStyle = COLORS.cyan; ctx.beginPath(); ctx.ellipse(0, 0, 10, 21, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.8;
      for (let i = 0; i < 4; i++) {
        const angle = time * 1.8 + i * Math.PI / 2;
        ctx.beginPath(); ctx.arc(Math.cos(angle) * 22, Math.sin(angle) * 31, 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    drawPlayer();
    for (const p of particles) {
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawText(text, x, y, size, color, align) {
    ctx.fillStyle = color; ctx.font = `600 ${size}px "Segoe UI", sans-serif`;
    ctx.textAlign = align || "left"; ctx.fillText(text, x, y);
  }

  function drawHud() {
    ctx.save();
    ctx.fillStyle = "#08111dcc"; roundedRect(ctx, 22, 18, 358, 64, 12); ctx.fill();
    ctx.strokeStyle = "#b4eaff20"; ctx.stroke();
    drawText(`STAGE ${String(stageIndex + 1).padStart(2, "0")}  /  ${String(stages.length).padStart(2, "0")}`, 40, 43, 13, COLORS.white);
    drawText(level.name.toUpperCase(), 40, 65, 12, COLORS.cyan);
    ctx.fillStyle = "#08111dcc"; roundedRect(ctx, 694, 18, 244, 64, 12); ctx.fill();
    ctx.strokeStyle = "#b4eaff20"; ctx.stroke();
    const mode = camera.manualLock || zoneLock || scriptedCamera > 0 ? "LOCKED" : "FREE";
    drawText(`CAM ${mode}`, 712, 43, 13, mode === "LOCKED" ? COLORS.amber : COLORS.cyan);
    drawText(`SHIFTS ${stageShifts}   ·   ${Math.round(stageDistance)}u`, 712, 65, 11, COLORS.white);
    drawText(`SHARD ${shardTaken || save.shards[stageIndex] ? "◆" : "◇"}   ·   DEATHS ${deathCount}`, 40, 105, 11, shardTaken ? COLORS.amber : COLORS.muted);
    drawText(`TOTAL SHARDS ${save.shards.filter(Boolean).length}/${stages.length}`, 40, 124, 9, COLORS.muted);

    const barX = 398, barY = H - 31, barW = 164;
    const sliderW = (barW - 24) / 2;
    ctx.fillStyle = "#08111dcc"; roundedRect(ctx, 380, H - 51, 200, 39, 10); ctx.fill();
    drawText("X", 394, barY + 4, 8, COLORS.muted); drawText("Y", 480, barY + 4, 8, COLORS.muted);
    ctx.fillStyle = "#26374a"; ctx.fillRect(barX, barY - 5, sliderW, 4); ctx.fillRect(barX + sliderW + 24, barY - 5, sliderW, 4);
    const b = activeCameraBounds();
    const rx = b.maxX > b.minX ? (camera.x - b.minX) / (b.maxX - b.minX) : 0;
    const ry = b.maxY > b.minY ? (camera.y - b.minY) / (b.maxY - b.minY) : 0;
    ctx.fillStyle = COLORS.cyan; ctx.fillRect(barX + sliderW * clamp(rx, 0, 1) - 3, barY - 7, 6, 8);
    ctx.fillStyle = COLORS.amber; ctx.fillRect(barX + sliderW + 24 + sliderW * clamp(ry, 0, 1) - 3, barY - 7, 6, 8);
    drawText("IJKL / DRAG PAN", W / 2, 28, 9, COLORS.muted, "center");

    const color = camera.limitsHit ? COLORS.amber : (Math.abs(camera.targetX - camera.x) + Math.abs(camera.targetY - camera.y) > 4 ? COLORS.cyan : "#4c7588");
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.lineJoin = "miter"; ctx.globalAlpha = 0.7 + Math.sin(time * 5) * 0.2;
    const m = 16, len = 34;
    for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(x + sx * len, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * len); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#07101dbd"; ctx.fillRect(0, H - 20, W, 20);
    drawText(level.prompt, W / 2, H - 7, 9, "#a9c4d2", "center");
    ctx.restore();
  }

  const buttons = [];
  function button(label, x, y, w, h, action, disabled) {
    buttons.push({ x, y, w, h, action, disabled });
    const hover = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
    ctx.fillStyle = disabled ? "#101a26" : hover ? "#1c3548" : "#132336";
    roundedRect(ctx, x, y, w, h, 9); ctx.fill();
    ctx.strokeStyle = disabled ? "#314253" : hover ? COLORS.cyan : "#39536d";
    ctx.lineWidth = 1; ctx.stroke();
    drawText(label, x + w / 2, y + h / 2 + 5, 14, disabled ? "#637687" : hover ? COLORS.cyan : COLORS.white, "center");
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = "#0b1423ee"; roundedRect(ctx, x, y, w, h, 18); ctx.fill();
    ctx.strokeStyle = "#9ceeff33"; ctx.lineWidth = 1; ctx.stroke();
  }

  function drawMenu() {
    drawBackground();
    ctx.save();
    const px = (mouse.x / W - 0.5) * 18, py = (mouse.y / H - 0.5) * 12;
    ctx.translate(px, py);
    ctx.strokeStyle = "#62e8f424";
    for (let i = 0; i < 6; i++) {
      ctx.strokeRect(90 + i * 14, 125 + i * 12, 780 - i * 28, 260 - i * 24);
    }
    ctx.restore();
    drawText("MOVING", W / 2, 142, 18, COLORS.cyan, "center");
    drawText("CAMERA", W / 2, 196, 50, COLORS.white, "center");
    drawText("SIGNAL LOST", W / 2, 229, 13, COLORS.muted, "center");
    drawText("THE CAMERA IS PART OF THE PUZZLE", W / 2, 265 + py * 0.18, 12, "#9ab2c3", "center");
    buttons.length = 0;
    button("PLAY", W / 2 - 100, 304, 200, 42, () => loadStage(save.unlocked));
    button("STAGE SELECT", W / 2 - 100, 356, 200, 42, () => { state = State.SELECT; });
    button("CONTROLS", W / 2 - 100, 408, 200, 42, () => { state = State.CONTROLS; });
    drawText("A/D OR ARROWS MOVE   ·   W/SPACE JUMP   ·   IJKL / MOUSE PAN", W / 2, 490, 10, COLORS.muted, "center");
  }

  function drawSelect() {
    drawBackground(); buttons.length = 0; panel(135, 49, 690, 440);
    drawText("STAGE SELECT", W / 2, 91, 24, COLORS.white, "center");
    drawText(`SHARDS ${save.shards.filter(Boolean).length}/${stages.length}   -   SELECT AN UNLOCKED SIGNAL`, W / 2, 115, 11, COLORS.muted, "center");
    const cols = 4, cellW = 142, cellH = 116, gap = 14, startX = 168, startY = 144;
    for (let i = 0; i < stages.length; i++) {
      const x = startX + (i % cols) * (cellW + gap), y = startY + Math.floor(i / cols) * (cellH + 10);
      const unlocked = i <= save.unlocked;
      const hover = mouse.x >= x && mouse.x <= x + cellW && mouse.y >= y && mouse.y <= y + cellH;
      ctx.fillStyle = unlocked ? (hover ? "#1b3447" : "#142435") : "#101722";
      roundedRect(ctx, x, y, cellW, cellH, 10); ctx.fill();
      ctx.strokeStyle = unlocked ? "#4b788d" : "#263342"; ctx.stroke();
      drawText(`${String(i + 1).padStart(2, "0")}`, x + 12, y + 25, 16, unlocked ? COLORS.cyan : "#546374");
      drawText(unlocked ? stages[i].name : "LOCKED", x + 12, y + 49, 11, unlocked ? COLORS.white : "#627181");
      const starCount = save.stars[i];
      drawText("★".repeat(starCount) + "☆".repeat(3 - starCount), x + 12, y + 75, 14, COLORS.amber);
      drawText(save.shards[i] ? "SHARD ◆" : "SHARD ◇", x + 12, y + 96, 9, save.shards[i] ? COLORS.amber : COLORS.muted);
      if (unlocked) buttons.push({ x, y, w: cellW, h: cellH, action: () => loadStage(i), disabled: false });
    }
    button("BACK", W / 2 - 80, 455, 160, 36, () => { state = State.MENU; });
  }

  function drawControls() {
    drawBackground(); panel(190, 65, 580, 410); buttons.length = 0;
    drawText("FIELD MANUAL", W / 2, 110, 24, COLORS.white, "center");
    const rows = [
      ["MOVE", "A / D  or  ← / →"],
      ["JUMP", "W / SPACE  or  ↑"],
      ["CAMERA", "I / J / K / L  or  click + drag"],
      ["RESTART", "R"],
      ["PAUSE", "ESC"],
      ["PUZZLES", "Stand on pressure plates; frame your landing."]
    ];
    rows.forEach((row, i) => {
      drawText(row[0], 240, 166 + i * 38, 11, COLORS.cyan);
      drawText(row[1], 370, 166 + i * 38, 13, COLORS.white);
    });
    drawText("Camera-shift distance and shifts determine your stage rating.", W / 2, 424, 10, COLORS.muted, "center");
    button("BACK", W / 2 - 80, 445, 160, 36, () => { state = State.MENU; });
  }

  function drawPause() {
    ctx.fillStyle = "#040811bb"; ctx.fillRect(0, 0, W, H);
    panel(310, 95, 340, 354); buttons.length = 0;
    drawText("PAUSED", W / 2, 139, 25, COLORS.white, "center");
    button("RESUME", 370, 160, 220, 38, () => { state = State.PLAYING; });
    button("RESTART STAGE", 370, 207, 220, 38, () => loadStage(stageIndex));
    button(`AUDIO  ${musicMuted ? "OFF" : "ON"}`, 370, 254, 220, 38, () => {
      musicMuted = !musicMuted; save.muted = musicMuted; persist(); if (!musicMuted) sound("trigger");
    });
    drawText("CAMERA SENSITIVITY", W / 2, 324, 10, COLORS.muted, "center");
    ctx.fillStyle = "#24384d"; roundedRect(ctx, 382, 340, 196, 8, 4); ctx.fill();
    ctx.fillStyle = COLORS.cyan; roundedRect(ctx, 382, 340, 196 * ((save.sensitivity - 0.4) / 1.6), 8, 4); ctx.fill();
    ctx.beginPath(); ctx.arc(382 + 196 * ((save.sensitivity - 0.4) / 1.6), 344, 8, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.white; ctx.fill();
    buttons.push({ x: 372, y: 330, w: 216, h: 28, action: (x) => {
      save.sensitivity = clamp(0.4 + ((x - 382) / 196) * 1.6, 0.4, 2); persist();
    }, disabled: false, slider: true });
    button("QUIT TO TITLE", 370, 385, 220, 38, () => { state = State.MENU; });
  }

  function drawClear() {
    ctx.fillStyle = "#050b14b8"; ctx.fillRect(0, 0, W, H);
    panel(255, 88, 450, 365);
    drawText("STAGE CLEARED", W / 2, 139, 27, COLORS.cyan, "center");
    drawText(stages[stageIndex].name, W / 2, 167, 14, COLORS.white, "center");
    const stars = runStars;
    drawText("★".repeat(stars) + "☆".repeat(3 - stars), W / 2, 220, 35, COLORS.amber, "center");
    drawText(`CAMERA DISTANCE   ${Math.round(stageDistance)} / ${level.par[0]}`, W / 2, 265, 12, COLORS.white, "center");
    drawText(`CAMERA SHIFTS   ${stageShifts} / ${level.par[1]}`, W / 2, 290, 12, COLORS.white, "center");
    drawText(shardTaken ? "APERTURE SHARD RECOVERED ◆" : "APERTURE SHARD MISSED ◇", W / 2, 321, 11, shardTaken ? COLORS.amber : COLORS.muted, "center");
    drawText("PRESS ENTER OR CLICK TO CONTINUE", W / 2, 373, 10, COLORS.cyan, "center");
    buttons.length = 0;
    button(stageIndex === stages.length - 1 ? "FINISH" : "NEXT STAGE", W / 2 - 100, 394, 200, 38, () => {
      if (stageIndex === stages.length - 1) state = State.MENU;
      else loadStage(stageIndex + 1);
    });
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    if (state === State.MENU) drawMenu();
    else if (state === State.SELECT) drawSelect();
    else if (state === State.CONTROLS) drawControls();
    else {
      drawBackground();
      drawStageWorld();
      drawHud();
      buttons.length = 0;
      if (state === State.PAUSED) drawPause();
      if (state === State.STAGE_CLEAR) drawClear();
    }
  }

  function frame(timestamp) {
    const dt = lastTime ? Math.min((timestamp - lastTime) / 1000, 0.032) : 0;
    lastTime = timestamp;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * W / rect.width, y: (event.clientY - rect.top) * H / rect.height };
  }

  canvas.addEventListener("pointerdown", (event) => {
    const p = canvasPoint(event);
    mouse.x = p.x; mouse.y = p.y; mouse.down = true; mouse.dragging = false;
    mouse.lastX = p.x; mouse.lastY = p.y;
    canvas.setPointerCapture(event.pointerId);
    if (state === State.PLAYING && p.y > 82) return;
    for (const b of buttons) {
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h && !b.disabled) {
        if (b.slider) b.action(p.x); else b.action();
        return;
      }
    }
  });
  canvas.addEventListener("pointermove", (event) => {
    const p = canvasPoint(event);
    mouse.x = p.x; mouse.y = p.y;
    if (mouse.down && state === State.PLAYING) {
      const dx = p.x - mouse.lastX, dy = p.y - mouse.lastY;
      if (Math.abs(dx) + Math.abs(dy) > 1) mouse.dragging = true;
      if (mouse.dragging) cameraPan(-dx * save.sensitivity, -dy * save.sensitivity);
    } else if (mouse.down && state === State.PAUSED) {
      const slider = buttons.find((b) => b.slider);
      if (slider && p.x >= slider.x && p.x <= slider.x + slider.w && p.y >= slider.y && p.y <= slider.y + slider.h) slider.action(p.x);
    }
    mouse.lastX = p.x; mouse.lastY = p.y;
  });
  canvas.addEventListener("pointerup", () => { mouse.down = false; mouse.dragging = false; });
  canvas.addEventListener("pointercancel", () => { mouse.down = false; mouse.dragging = false; });

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) event.preventDefault();
    if (key === "escape" && !event.repeat) {
      if (state === State.PLAYING) state = State.PAUSED;
      else if (state === State.PAUSED) state = State.PLAYING;
      else if (state !== State.MENU) state = State.MENU;
      return;
    }
    if (key === "r" && !event.repeat && state === State.PLAYING) { loadStage(stageIndex); return; }
    if (key === "enter" && state === State.STAGE_CLEAR) {
      if (stageIndex === stages.length - 1) state = State.MENU;
      else loadStage(stageIndex + 1);
      return;
    }
    keys.add(key);
    if (state === State.MENU && key === "enter") loadStage(save.unlocked);
    if (state === State.PAUSED && key === "enter") state = State.PLAYING;
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => {
    keys.clear();
    if (state === State.PLAYING) state = State.PAUSED;
  });

  requestAnimationFrame(frame);
})();
