import * as THREE from 'three';

const socket = io();

// --- Сцена ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87CEEB); 
scene.fog = new THREE.Fog(0x87CEEB, 100, 250);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 1000);
camera.rotation.order = 'YXZ'; 

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const crosshair = document.createElement('div');
crosshair.style.cssText = 'position:fixed;top:50%;left:50%;width:8px;height:8px;background:rgba(255,255,255,0.8);border-radius:50%;transform:translate(-50%,-50%);pointer-events:none;z-index:100;box-shadow:0 0 4px black;';
document.body.appendChild(crosshair);

const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
scene.add(ambientLight);
const dirLight = new THREE.DirectionalLight(0xfffaed, 1.2);
dirLight.position.set(50, 100, 50);
dirLight.castShadow = true;
scene.add(dirLight);

const world = new THREE.Group();
scene.add(world);

// 1. Дно озера
const sand = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.MeshStandardMaterial({ color: 0xeeddcc }) 
);
sand.rotation.x = -Math.PI / 2;
sand.receiveShadow = true;
world.add(sand);

// 2. Лес
const trunkGeo = new THREE.CylinderGeometry(0.8, 1.2, 4, 8);
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033 });
const leavesGeo = new THREE.ConeGeometry(3.5, 7, 8);
const leavesMat = new THREE.MeshStandardMaterial({ color: 0x228B22 });

function createTree(x, z) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 2;
  trunk.castShadow = true;
  tree.add(trunk);
  const leaves = new THREE.Mesh(leavesGeo, leavesMat);
  leaves.position.y = 5.5;
  leaves.castShadow = true;
  tree.add(leaves);
  tree.position.set(x, 0, z);
  const s = 0.8 + Math.random() * 0.5;
  tree.scale.set(s, s, s);
  world.add(tree);
}

for (let i = -90; i <= 90; i += 12) {
  createTree(i, -95);
  createTree(i, 95);
  createTree(-95, i);
  createTree(95, i);
}
for (let i = 0; i < 40; i++) {
  const angle = Math.random() * Math.PI * 2;
  const dist = 100 + Math.random() * 30;
  createTree(Math.cos(angle) * dist, Math.sin(angle) * dist);
}

// 3. Вода
let lakeRadius = 60;
let lakeWater = null;
let lakeDepth = null;

function createLake() {
  const beach = new THREE.Mesh(
    new THREE.RingGeometry(lakeRadius, lakeRadius + 20, 64),
    new THREE.MeshStandardMaterial({ color: 0xd4b886 })
  );
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(0, 0.02, 0);
  world.add(beach);

  lakeWater = new THREE.Mesh(
    new THREE.CircleGeometry(lakeRadius, 64),
    new THREE.MeshStandardMaterial({ 
      color: 0x0077be, 
      transparent: true, 
      opacity: 0.8, 
      roughness: 0.1, 
      metalness: 0.3, 
      side: THREE.DoubleSide 
    })
  );
  lakeWater.rotation.x = -Math.PI / 2;
  lakeWater.position.set(0, 0.2, 0); 
  world.add(lakeWater);

  lakeDepth = new THREE.Mesh(
    new THREE.CircleGeometry(lakeRadius - 2, 64),
    new THREE.MeshBasicMaterial({ color: 0x001a33 })
  );
  lakeDepth.rotation.x = -Math.PI / 2;
  lakeDepth.position.set(0, 0.1, 0);
  world.add(lakeDepth);
}

// --- Зона сдачи с УНИТАЗОМ ---
let dumpZoneData = { x: 0, z: -85, radius: 18 }; 
let dumpZoneRing = null;
let toiletWater = null; // Чтобы анимировать воду в унитазе

function createDumpZone() {
  const shore = new THREE.Mesh(
    new THREE.CircleGeometry(dumpZoneData.radius, 32),
    new THREE.MeshStandardMaterial({ color: 0xd4b886 })
  );
  shore.rotation.x = -Math.PI / 2;
  shore.position.set(dumpZoneData.x, 0.06, dumpZoneData.z);
  world.add(shore);

  dumpZoneRing = new THREE.Mesh(
    new THREE.RingGeometry(dumpZoneData.radius - 1.5, dumpZoneData.radius, 48),
    new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
  );
  dumpZoneRing.rotation.x = -Math.PI / 2;
  dumpZoneRing.position.set(dumpZoneData.x, 0.08, dumpZoneData.z);
  world.add(dumpZoneRing);

  // --- СОЗДАЕМ УНИТАЗ ---
  const toiletGroup = new THREE.Group();
  const toiletMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.1 });
  
  // Основание (ножка)
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.8, 1.5, 16), toiletMat);
  base.position.y = 0.75;
  base.castShadow = true;
  toiletGroup.add(base);

  // Чаша (расширяется кверху)
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 1.2, 2, 16), toiletMat);
  bowl.position.y = 2.5;
  bowl.castShadow = true;
  toiletGroup.add(bowl);

  // Сиденье (кольцо)
  const seat = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.3, 16, 32), toiletMat);
  seat.rotation.x = Math.PI / 2;
  seat.position.y = 3.6;
  seat.castShadow = true;
  toiletGroup.add(seat);

  // Бачок (сзади)
  const tank = new THREE.Mesh(new THREE.BoxGeometry(4, 3.5, 1.8), toiletMat);
  tank.position.set(0, 3.5, -2.2);
  tank.castShadow = true;
  toiletGroup.add(tank);

  // Кнопка смыва
  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.8, roughness: 0.2 }));
  button.position.set(0, 5.3, -2.2);
  button.rotation.x = Math.PI / 2;
  toiletGroup.add(button);

  // Вода в унитазе (синий диск)
  toiletWater = new THREE.Mesh(
    new THREE.CircleGeometry(1.8, 16),
    new THREE.MeshStandardMaterial({ color: 0x33bbff, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  toiletWater.rotation.x = -Math.PI / 2;
  toiletWater.position.y = 3.3;
  toiletGroup.add(toiletWater);

  // Ставим унитаз на берег
  toiletGroup.position.set(dumpZoneData.x, 0, dumpZoneData.z);
  world.add(toiletGroup);
  // ------------------------

  // Текст над унитазом
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#00ff88';
  g.font = 'bold 64px Arial';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('СБРОС ВОДЫ', 256, 64);
  const tex = new THREE.CanvasTexture(c);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sprite.scale.set(16, 4, 1);
  sprite.position.set(dumpZoneData.x, 8, dumpZoneData.z);
  world.add(sprite);
}

// --- Босс ---
let bossData = null;
let bossGroup = null;
let bossZoneMesh = null;
let bossZonePulse = null;
let bossLocks = [];
let bossWaveMesh = null;
let bossWaveRing = null;

function createBoss(d) {
  bossData = d;
  const ui = document.getElementById('boss-ui');
  if (ui) ui.style.display = 'block';

  const group = new THREE.Group();
  const plug = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3.5, 4, 24), new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.85 }));
  plug.position.y = 2;
  plug.castShadow = true;
  group.add(plug);

  const handle = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.3, 8, 24), new THREE.MeshStandardMaterial({ color: 0x654321, roughness: 0.9 }));
  handle.position.y = 4.5;
  handle.rotation.x = Math.PI / 2;
  group.add(handle);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.4, 32), new THREE.MeshStandardMaterial({ color: 0x222222 }));
  base.position.y = 0.2;
  group.add(base);

  group.position.set(d.x, 0, d.z);
  world.add(group);
  bossGroup = group;

  const ring = new THREE.Mesh(new THREE.RingGeometry(d.radius - 1.5, d.radius, 48), new THREE.MeshBasicMaterial({ color: 0xff4444, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(d.x, 0.08, d.z);
  world.add(ring);
  bossZoneMesh = ring;

  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 3, 22, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xff4444, transparent: true, opacity: 0.12, side: THREE.DoubleSide }));
  beam.position.set(d.x, 11, d.z);
  world.add(beam);
  bossZonePulse = beam;

  bossLocks = [];
  d.locks.forEach(lock => {
    const lockMesh = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 1.6), new THREE.MeshStandardMaterial({ color: 0xaa2222, emissive: 0x220000, roughness: 0.6 }));
    lockMesh.position.set(d.x + lock.offset.x, 1.2, d.z + lock.offset.z);
    lockMesh.castShadow = true;
    world.add(lockMesh);
    bossLocks.push({ mesh: lockMesh, id: lock.id });
  });

  updateBossLocks(d);
}

function updateBossLocks(d) {
  if (!d) return;
  bossData = d;
  d.locks.forEach(lock => {
    const entry = bossLocks.find(l => l.id === lock.id);
    if (!entry) return;
    const mat = entry.mesh.material;
    if (lock.defeated) {
      mat.color.set(0x444444);
      mat.emissive.set(0x000000);
    } else if (lock.id === d.currentLock) {
      mat.color.set(0xff2222);
      mat.emissive.set(0xaa0000);
    } else {
      mat.color.set(0x662222);
      mat.emissive.set(0x110000);
    }
  });

  const row = document.getElementById('locks-row');
  if (!row) return;
  row.innerHTML = '';
  d.locks.forEach((lock, i) => {
    const div = document.createElement('div');
    div.className = 'lock-item';
    if (lock.defeated) div.classList.add('defeated');
    if (i === d.currentLock && !lock.defeated) div.classList.add('active');
    const pct = lock.maxHp > 0 ? (lock.hp / lock.maxHp) * 100 : 0;
    div.innerHTML = `
      <div class="lock-name">Защёлка ${i + 1}</div>
      <div class="lock-hp-bg"><div class="lock-hp" style="width: ${pct}%"></div></div>`;
    row.appendChild(div);
  });
}

function deflectLock(lockId) {
  const entry = bossLocks.find(l => l.id === lockId);
  if (!entry) return;
  const mesh = entry.mesh;
  const start = performance.now();
  const startY = mesh.position.y;
  const startX = mesh.position.x;
  const startZ = mesh.position.z;
  const vx = (Math.random() - 0.5) * 8;
  const vz = (Math.random() - 0.5) * 8;

  function fly() {
    const t = (performance.now() - start) / 1200;
    if (t >= 1) { world.remove(mesh); return; }
    mesh.position.y = startY + Math.sin(t * Math.PI) * 6 - t * 2;
    mesh.position.x = startX + vx * t;
    mesh.position.z = startZ + vz * t;
    mesh.rotation.x += 0.1;
    mesh.rotation.z += 0.1;
    requestAnimationFrame(fly);
  }
  fly();
}

function showWarning() {
  const el = document.getElementById('boss-warning');
  if (el) el.classList.add('show');
  if (bossGroup) bossGroup.userData.shaking = true;
}

function hideWarning() {
  const el = document.getElementById('boss-warning');
  if (el) el.classList.remove('show');
  if (bossGroup) bossGroup.userData.shaking = false;
}

function spawnWave() {
  hideWarning();
  if (bossWaveMesh) { world.remove(bossWaveMesh); bossWaveMesh = null; }
  if (bossWaveRing) { world.remove(bossWaveRing); bossWaveRing = null; }

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1, 64),
    new THREE.MeshBasicMaterial({ color: 0xff5522, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(bossData.x, 0.15, bossData.z);
  world.add(ring);
  bossWaveRing = ring;

  const cyl = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 3, 48, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff6633, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
  );
  cyl.position.set(bossData.x, 1.5, bossData.z);
  world.add(cyl);
  bossWaveMesh = cyl;
}

function updateWave(radius) {
  if (bossWaveRing) {
    bossWaveRing.scale.set(radius, radius, radius);
    bossWaveRing.material.opacity = 0.7 * (1 - radius / 25);
  }
  if (bossWaveMesh) {
    bossWaveMesh.scale.set(radius, 1, radius);
    bossWaveMesh.material.opacity = 0.35 * (1 - radius / 25);
  }
}

function endWave() {
  if (bossWaveRing) { world.remove(bossWaveRing); bossWaveRing = null; }
  if (bossWaveMesh) { world.remove(bossWaveMesh); bossWaveMesh = null; }
}

function playVictoryAnimation() {
  bossLocks.forEach(l => { if (l.mesh.parent) world.remove(l.mesh); });
  bossLocks = [];

  const sun = new THREE.Mesh(new THREE.SphereGeometry(4, 32, 32), new THREE.MeshBasicMaterial({ color: 0xffdd44 }));
  sun.position.set(-80, -30, -60);
  scene.add(sun);

  const sunGlow = new THREE.Mesh(new THREE.SphereGeometry(7, 32, 32), new THREE.MeshBasicMaterial({ color: 0xffaa22, transparent: true, opacity: 0.3 }));
  sun.add(sunGlow);

  const start = performance.now();

  function animateVictory() {
    const t = (performance.now() - start) / 1000;
    const wp = Math.min(1, t / 2.5);
    
    if (lakeWater) {
      lakeWater.material.opacity = 0.8 * (1 - wp);
      lakeWater.scale.set(1 - wp, 1 - wp, 1);
    }
    if (lakeDepth) lakeDepth.material.opacity = 1 - wp;

    const sp = Math.min(1, t / 2.5);
    const sEase = 1 - Math.pow(1 - sp, 2);
    sun.position.y = -30 + sEase * 60;
    sun.position.x = -80 + sEase * 20;

    if (t < 4) requestAnimationFrame(animateVictory);
  }
  animateVictory();
}

// --- Игроки / Сокровища ---
const playerGeo = new THREE.BoxGeometry(1.5, 2.5, 1.5);
const playerMeshes = new Map();
const treasureMeshes = new Map();
const treasureGeo = new THREE.BoxGeometry(1.2, 1.2, 1.2);
const treasureColors = { coin: 0xffd700, pearl: 0xf0f0ff, chest: 0x8B4513 };

let myId = null;
let myPlayer = null;

const state = {
  coins: 0,
  upgrades: { bucket: 0, pumpSpeed: 0, dumpSpeed: 0, speed: 0, magnet: 0, multiplier: 0 },
  upgradeDefs: {},
  collected: 0,
};

const myBucket = { fill: 0, capacity: 300, pumpSpeed: 50, dumping: false };

const keys = { KeyW: false, KeyA: false, KeyS: false, KeyD: false, Space: false };
let isDrinkingSent = false; 
let yaw = 0;   
let pitch = 0; 
const PI_2 = Math.PI / 2;

document.body.addEventListener('click', () => {
  if (!document.pointerLockElement) document.body.requestPointerLock();
});

document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === document.body) {
    yaw -= e.movementX * 0.002;
    pitch -= e.movementY * 0.002;
    pitch = Math.max(-PI_2 + 0.1, Math.min(PI_2 - 0.1, pitch));
  }
});

addEventListener('keydown', (e) => {
  if (e.code in keys) {
    keys[e.code] = true;
    if (e.code === 'Space') {
      e.preventDefault();
      if (!isDrinkingSent) {
        socket.emit('drinkStart');
        isDrinkingSent = true;
      }
    }
  }
});
addEventListener('keyup', (e) => {
  if (e.code in keys) {
    keys[e.code] = false;
    if (e.code === 'Space') {
      if (isDrinkingSent) {
        socket.emit('drinkStop');
        isDrinkingSent = false;
      }
    }
  }
});

// --- Сеть ---
socket.on('init', (data) => {
  myId = data.myId;
  state.coins = data.coins;
  state.upgrades = data.upgrades;
  state.upgradeDefs = data.upgradeDefs;
  dumpZoneData = data.dumpZone || { x: 0, z: -85, radius: 18 };
  
  if (data.lakeRadius) lakeRadius = data.lakeRadius;

  myBucket.capacity = data.bucketCapacity;
  myBucket.pumpSpeed = data.pumpSpeed;

  createLake();
  createDumpZone();

  updateWaterLevel(data.waterLevel);
  renderShop();

  const me = data.players[myId];
  if (me) {
    myPlayer = new THREE.Mesh(playerGeo, new THREE.MeshStandardMaterial({ color: new THREE.Color(me.color) }));
    myPlayer.castShadow = true;
    myPlayer.position.set(me.x, me.y + 1.25, me.z); 
    myPlayer.visible = false; 
    world.add(myPlayer);
    playerMeshes.set(myId, myPlayer);
  }

  for (const [id, p] of Object.entries(data.players)) {
    if (id !== myId) addPlayerMesh(id, p);
  }
  data.treasures.forEach(addTreasureMesh);
  applyBucketState(data.bucketState);

  if (data.bossState && data.bossState.active) createBoss(data.bossState);

  animate();
});

socket.on('playerJoined', (d) => addPlayerMesh(d.id, d.player));

socket.on('playerMoved', (d) => {
  const m = playerMeshes.get(d.id);
  if (m) {
    m.position.lerp(new THREE.Vector3(d.position.x, d.position.y + 1, d.position.z), 0.3);
    if (d.position.rotY !== undefined) m.rotation.y = d.position.rotY;
  }
});

socket.on('playerLeft', (id) => {
  const m = playerMeshes.get(id);
  if (m) { world.remove(m); playerMeshes.delete(id); }
});

socket.on('waterUpdate', (d) => {
  updateWaterLevel(d.waterLevel);
  syncTreasures(d.treasures);
  if (d.coins !== undefined) {
    state.coins = d.coins;
    updateCoins();
  }
  if (d.playerBuckets) {
    for (const [id, pct] of Object.entries(d.playerBuckets)) {
      const m = playerMeshes.get(id);
      if (m && m.material.emissive) m.material.emissive.setRGB(pct * 0.6, pct * 0.15, 0);
    }
  }
});

socket.on('bucketState', (d) => applyBucketState(d));
socket.on('bucketError', (d) => toast(d.message));

socket.on('bossSpawn', (d) => createBoss(d));
socket.on('bossUpdate', (d) => updateBossLocks(d));
socket.on('bossLockDefeated', (d) => deflectLock(d.id));
socket.on('bossWarning', () => showWarning());
socket.on('bossAttackStart', () => spawnWave());
socket.on('bossAttackTick', (d) => updateWave(d.radius));
socket.on('bossAttackEnd', () => endWave());

socket.on('bossHit', () => {
  const flash = document.createElement('div');
  flash.style.cssText = 'position:fixed;inset:0;background:rgba(255,30,0,0.35);pointer-events:none;z-index:6;transition:opacity 0.4s;';
  document.body.appendChild(flash);
  setTimeout(() => flash.style.opacity = '0', 10);
  setTimeout(() => flash.remove(), 450);
});

socket.on('bossDefeated', () => {
  hideWarning();
  endWave();
  const ui = document.getElementById('boss-ui');
  if (ui) ui.style.display = 'none';

  if (bossGroup) {
    const mesh = bossGroup;
    const start = performance.now();
    const startY = mesh.position.y;
    function fly() {
      const t = (performance.now() - start) / 1800;
      if (t >= 1) { world.remove(mesh); bossGroup = null; return; }
      mesh.position.y = startY + t * 300;
      mesh.rotation.y += 0.2;
      mesh.scale.setScalar(1 + t * 0.5);
      requestAnimationFrame(fly);
    }
    fly();
  }

  if (bossZoneMesh) { world.remove(bossZoneMesh); bossZoneMesh = null; }
  if (bossZonePulse) { world.remove(bossZonePulse); bossZonePulse = null; }

  playVictoryAnimation();

  setTimeout(() => {
    const win = document.getElementById('win-overlay');
    if (win) win.style.display = 'flex';
  }, 4000);
});

socket.on('treasureCollected', (d) => {
  state.coins = d.total;
  state.collected++;
  const scoreEl = document.getElementById('score');
  if (scoreEl) scoreEl.textContent = state.collected;
  
  const m = treasureMeshes.get(d.id);
  if (m) { world.remove(m); treasureMeshes.delete(d.id); }
  syncTreasures(d.treasures);
  updateCoins();
});

socket.on('shopUpdate', (d) => {
  state.coins = d.coins;
  state.upgrades = d.upgrades;
  state.upgradeDefs = d.upgradeDefs;
  myBucket.capacity = d.bucketCapacity;
  myBucket.pumpSpeed = d.pumpSpeed;
  renderShop();
  updateBucketUI();
});

socket.on('shopError', () => {
  const shop = document.getElementById('shop');
  if (shop) {
    shop.style.borderColor = '#ff4444';
    setTimeout(() => shop.style.borderColor = '#4a90e2', 350);
  }
});

// --- Вспомогательные ---
function applyBucketState(d) {
  myBucket.fill = d.bucketFill;
  myBucket.capacity = d.bucketCapacity;
  myBucket.pumpSpeed = d.pumpSpeed;
  myBucket.dumping = d.dumping;
  updateBucketUI();
}

function addPlayerMesh(id, data) {
  const m = new THREE.Mesh(playerGeo, new THREE.MeshStandardMaterial({ color: new THREE.Color(data.color) }));
  m.castShadow = true;
  m.position.set(data.x, data.y + 1, data.z);
  if (data.rotY !== undefined) m.rotation.y = data.rotY;
  world.add(m);
  playerMeshes.set(id, m);
}

function addTreasureMesh(t) {
  const m = new THREE.Mesh(treasureGeo, new THREE.MeshStandardMaterial({ color: treasureColors[t.type] || 0xffd700 }));
  m.position.set(t.x, 0.5, t.z);
  m.castShadow = true;
  world.add(m);
  treasureMeshes.set(t.id, m);
}

function syncTreasures(list) {
  const ids = new Set(list.map(t => t.id));
  for (const [id, m] of treasureMeshes) {
    if (!ids.has(id)) { world.remove(m); treasureMeshes.delete(id); }
  }
  list.forEach(t => { if (!treasureMeshes.has(t.id)) addTreasureMesh(t); });
}

function updateWaterLevel(level) {
  if (lakeWater) {
    lakeWater.scale.set(level, level, 1);
    lakeWater.material.opacity = 0.8 * (level > 0.1 ? 1 : level * 10);
  }
  if (lakeDepth) {
    lakeDepth.scale.set(level, level, 1);
  }
  const bar = document.getElementById('water-bar');
  if (bar) bar.style.width = `${level * 100}%`;
}

function updateBucketUI() {
  const pct = myBucket.capacity > 0 ? (myBucket.fill / myBucket.capacity) * 100 : 0;
  const bar = document.getElementById('bucket-bar');
  const text = document.getElementById('bucket-text');
  const statusEl = document.getElementById('bucket-status');
  
  if (bar) bar.style.width = pct + '%';
  if (text) text.textContent = `${Math.floor(myBucket.fill)} / ${myBucket.capacity} л`;
  if (statusEl) {
    statusEl.className = '';
    if (myBucket.dumping) {
      statusEl.textContent = '🚽 СЛИВ...';
      statusEl.classList.add('dumping');
    } else if (myBucket.fill >= myBucket.capacity - 1) {
      const bossHint = bossData ? ' к красной зоне у ПРОБКИ' : ' на берег к зеленой зоне';
      statusEl.textContent = `Бак полон → беги${bossHint}`;
      statusEl.classList.add('full');
    }
  }
}

function updateCoins() {
  const displayCoins = Math.floor(state.coins);
  const coinsEl = document.getElementById('coins');
  const shopCoinsEl = document.getElementById('shop-coins');
  
  if (coinsEl) coinsEl.textContent = displayCoins;
  if (shopCoinsEl) shopCoinsEl.textContent = displayCoins;
  
  document.querySelectorAll('.upgrade button').forEach(btn => {
    const key = btn.dataset.key;
    const def = state.upgradeDefs[key];
    if (!def) return;
    const maxed = state.upgrades[key] >= def.maxLevel || def.cost === null;
    if (maxed) { btn.disabled = true; btn.textContent = 'МАКС'; }
    else { btn.disabled = displayCoins < def.cost; btn.textContent = `Купить · ${def.cost} 💰`; }
  });
}

function renderShop() {
  const list = document.getElementById('upgrade-list');
  if (!list) return;
  
  if (list.children.length === 0) {
    for (const [key, def] of Object.entries(state.upgradeDefs)) {
      const div = document.createElement('div');
      div.className = 'upgrade';
      div.innerHTML = `
        <div class="name">${def.name} <span class="level" id="lvl-${key}"></span></div>
        <div class="desc">${def.desc}</div>
        <button data-key="${key}">Купить</button>`;
      div.querySelector('button').addEventListener('click', () => socket.emit('buyUpgrade', key));
      list.appendChild(div);
    }
  }
  for (const [key, def] of Object.entries(state.upgradeDefs)) {
    const el = document.getElementById(`lvl-${key}`);
    if (el) el.textContent = `[${state.upgrades[key]}/${def.maxLevel}]`;
  }
  updateCoins();
}

function toast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 1800);
}

// --- Игровой цикл ---
const clock = new THREE.Clock();
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const moveVec = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  const now = performance.now();
  const t = clock.elapsedTime;

  if (dumpZoneRing) {
    dumpZoneRing.material.opacity = 0.4 + Math.sin(t * 3) * 0.2;
    const s = 1 + Math.sin(t * 2) * 0.05;
    dumpZoneRing.scale.set(s, s, s);
  }

  // Анимация воды в унитазе (легкое покачивание)
  if (toiletWater) {
    toiletWater.position.y = 3.3 + Math.sin(t * 4) * 0.05;
  }

  if (bossGroup) {
    bossGroup.rotation.y = t * 0.4;
    if (bossGroup.userData.shaking) {
      bossGroup.position.x = bossData.x + (Math.random() - 0.5) * 0.4;
      bossGroup.position.z = bossData.z + (Math.random() - 0.5) * 0.4;
    } else {
      bossGroup.position.x = bossData.x;
      bossGroup.position.z = bossData.z;
    }
  }

  if (myPlayer) {
    const speedLvl = state.upgrades.speed;
    const speed = 12 * (1 + speedLvl * 0.15) * dt;

    forward.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
    right.set(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();

    moveVec.set(0, 0, 0);
    if (keys.KeyW) moveVec.add(forward);
    if (keys.KeyS) moveVec.sub(forward);
    if (keys.KeyD) moveVec.add(right);
    if (keys.KeyA) moveVec.sub(right);

    let moved = false;
    if (moveVec.lengthSq() > 0) {
      moveVec.normalize();
      myPlayer.position.x += moveVec.x * speed;
      myPlayer.position.z += moveVec.z * speed;
      moved = true;
    }

    myPlayer.position.x = Math.max(-95, Math.min(95, myPlayer.position.x));
    myPlayer.position.z = Math.max(-95, Math.min(95, myPlayer.position.z));

    if (moved) {
      socket.emit('move', {
        x: myPlayer.position.x, y: myPlayer.position.y - 1.25, z: myPlayer.position.z, rotY: yaw
      });
    }

    camera.position.copy(myPlayer.position); 
    camera.rotation.set(pitch, yaw, 0);      

    const magnetRadius = 3 + state.upgrades.magnet; 
    for (const [id, mesh] of treasureMeshes) {
      const dx = myPlayer.position.x - mesh.position.x;
      const dz = myPlayer.position.z - mesh.position.z;
      if (Math.sqrt(dx * dx + dz * dz) < magnetRadius) {
        socket.emit('collectTreasure', id);
      }
    }
  }

  renderer.render(scene, camera);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
