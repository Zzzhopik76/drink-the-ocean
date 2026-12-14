import * as THREE from 'three';

const socket = io();

// ==========================================
// ГЕНЕРАТОР ПРОЦЕДУРНЫХ ТЕКСТУР (рисуем прямо в коде)
// ==========================================

// 1. Текстура песка
function createSandTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d8c3a5';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 40000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.4)' : 'rgba(100,80,60,0.4)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(20, 20);
  return tex;
}

// 2. Текстура коры дерева
function createBarkTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#4a3626';
  ctx.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 80; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.1)';
    ctx.fillRect(Math.random() * 128, Math.random() * 512, 2 + Math.random() * 4, 20 + Math.random() * 50);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// 3. Текстура воды (для ряби)
function createWaterBump() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 10 + Math.random() * 30;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, 'rgba(255,255,255,0.5)');
    gradient.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

// ==========================================
// СЦЕНА И ОСВЕЩЕНИЕ
// ==========================================
const scene = new THREE.Scene();
// Красивый цвет неба (закат)
scene.background = new THREE.Color(0xffa07a); 
scene.fog = new THREE.Fog(0xffa07a, 80, 250);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 1000);
camera.rotation.order = 'YXZ'; 

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap; // Мягкие тени
document.body.appendChild(renderer.domElement);

const crosshair = document.createElement('div');
crosshair.style.cssText = 'position:fixed;top:50%;left:50%;width:8px;height:8px;background:rgba(255,255,255,0.8);border-radius:50%;transform:translate(-50%,-50%);pointer-events:none;z-index:100;box-shadow:0 0 4px black;';
document.body.appendChild(crosshair);

// Объемный свет неба и земли
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
scene.add(hemiLight);

// Солнце (источник теней)
const dirLight = new THREE.DirectionalLight(0xffddaa, 1.5);
dirLight.position.set(80, 100, 50);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.left = -120;
dirLight.shadow.camera.right = 120;
dirLight.shadow.camera.top = 120;
dirLight.shadow.camera.bottom = -120;
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);

const world = new THREE.Group();
scene.add(world);

// ==========================================
// ЗЕМЛЯ И ЛЕС
// ==========================================
const sandTex = createSandTexture();
const barkTex = createBarkTexture();

// 1. Дно (Песок)
const sand = new THREE.Mesh(
  new THREE.PlaneGeometry(300, 300),
  new THREE.MeshStandardMaterial({ 
    map: sandTex,
    roughness: 0.9,
    bumpMap: sandTex,
    bumpScale: 0.05
  }) 
);
sand.rotation.x = -Math.PI / 2;
sand.receiveShadow = true;
world.add(sand);

// 2. Густой лес
const trunkGeo = new THREE.CylinderGeometry(0.6, 1.0, 6, 8);
const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.8 });
const leavesMat1 = new THREE.MeshStandardMaterial({ color: 0x1a4d2e, roughness: 0.9 });
const leavesMat2 = new THREE.MeshStandardMaterial({ color: 0x2d6a3f, roughness: 0.9 });
const leavesMat3 = new THREE.MeshStandardMaterial({ color: 0x3a7d4d, roughness: 0.9 });

function createDetailedTree(x, z, scale = 1) {
  const tree = new THREE.Group();
  
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 3;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  // 3 слоя листвы для объема
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(4, 6, 8), leavesMat1);
  c1.position.y = 6; c1.castShadow = true; tree.add(c1);
  
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(3, 5, 8), leavesMat2);
  c2.position.y = 8.5; c2.castShadow = true; tree.add(c2);
  
  const c3 = new THREE.Mesh(new THREE.ConeGeometry(1.8, 4, 8), leavesMat3);
  c3.position.y = 10.5; c3.castShadow = true; tree.add(c3);

  tree.position.set(x, 0, z);
  tree.rotation.y = Math.random() * Math.PI;
  const s = scale * (0.8 + Math.random() * 0.4);
  tree.scale.set(s, s, s);
  world.add(tree);
}

// Сажаем деревья в несколько плотных колец
for (let ring = 0; ring < 4; ring++) {
  const radius = 70 + ring * 15;
  const count = 60 + ring * 30; // Чем дальше, тем гуще
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (Math.random() * 0.5);
    const r = radius + (Math.random() - 0.5) * 10;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    // Оставляем проход для зоны сброса (на севере)
    if (z < -70 && x > -25 && x < 25) continue;
    createDetailedTree(x, z, ring === 0 ? 1.2 : 1);
  }
}

// ==========================================
// ОЗЕРО (КРАСИВАЯ ВОДА)
// ==========================================
let lakeRadius = 65;
let lakeWater = null;
let waterBump = createWaterBump();

function createLake() {
  // Пляж (светлый песок)
  const beach = new THREE.Mesh(
    new THREE.RingGeometry(lakeRadius, lakeRadius + 20, 64),
    new THREE.MeshStandardMaterial({ map: sandTex, color: 0xffeebb, roughness: 0.9 })
  );
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(0, 0.02, 0);
  beach.receiveShadow = true;
  world.add(beach);

  // Вода (физический материал с преломлением и бликами)
  lakeWater = new THREE.Mesh(
    new THREE.CircleGeometry(lakeRadius, 64),
    new THREE.MeshPhysicalMaterial({ 
      color: 0x005588, 
      transparent: true, 
      opacity: 0.85, 
      roughness: 0.05, // Очень гладкая
      metalness: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      bumpMap: waterBump,
      bumpScale: 0.15, // Глубина волн
      side: THREE.DoubleSide 
    })
  );
  lakeWater.rotation.x = -Math.PI / 2;
  lakeWater.position.set(0, 0.3, 0); 
  world.add(lakeWater);

  // Темная глубина под водой
  const lakeDepth = new THREE.Mesh(
    new THREE.CircleGeometry(lakeRadius - 2, 64),
    new THREE.MeshBasicMaterial({ color: 0x001122 })
  );
  lakeDepth.rotation.x = -Math.PI / 2;
  lakeDepth.position.set(0, 0.1, 0);
  world.add(lakeDepth);
}

// ==========================================
// ЗОНА СДАЧИ И УНИТАЗ
// ==========================================
let dumpZoneData = { x: 0, z: -85, radius: 15 }; 
let dumpZoneRing = null;
let toiletWater = null;

function createDumpZone() {
  const shore = new THREE.Mesh(
    new THREE.CircleGeometry(dumpZoneData.radius, 32),
    new THREE.MeshStandardMaterial({ color: 0xeeddcc, map: sandTex })
  );
  shore.rotation.x = -Math.PI / 2;
  shore.position.set(dumpZoneData.x, 0.06, dumpZoneData.z);
  world.add(shore);

  dumpZoneRing = new THREE.Mesh(
    new THREE.RingGeometry(dumpZoneData.radius - 1, dumpZoneData.radius, 48),
    new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
  );
  dumpZoneRing.rotation.x = -Math.PI / 2;
  dumpZoneRing.position.set(dumpZoneData.x, 0.08, dumpZoneData.z);
  world.add(dumpZoneRing);

  // --- СОЗДАЕМ КРАСИВЫЙ УНИТАЗ ---
  const toiletGroup = new THREE.Group();
  // Глянцевая керамика
  const ceramicMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0.1, clearcoat: 1.0 });
  
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.0, 2, 32), ceramicMat);
  base.position.y = 1;
  base.castShadow = true; base.receiveShadow = true;
  toiletGroup.add(base);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 1.4, 1.8, 32), ceramicMat);
  bowl.position.y = 2.9;
  bowl.castShadow = true; toiletGroup.add(bowl);

  const seat = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.25, 16, 32), ceramicMat);
  seat.rotation.x = Math.PI / 2;
  seat.position.y = 3.8;
  seat.castShadow = true; toiletGroup.add(seat);

  const tank = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.8, 1.8), ceramicMat);
  tank.position.set(0, 3.5, -2.6);
  tank.castShadow = true; toiletGroup.add(tank);

  const lid = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.3, 32), ceramicMat);
  lid.position.set(0, 3.9, -2.6);
  lid.rotation.x = Math.PI / 2;
  lid.castShadow = true; toiletGroup.add(lid);

  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.2, 16), new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.9, roughness: 0.1 }));
  button.position.set(0, 5.5, -2.6);
  toiletGroup.add(button);

  // Вода в унитазе
  toiletWater = new THREE.Mesh(
    new THREE.CircleGeometry(2.0, 32),
    new THREE.MeshPhysicalMaterial({ color: 0x33bbff, transparent: true, opacity: 0.9, roughness: 0.1, clearcoat: 1.0 })
  );
  toiletWater.rotation.x = -Math.PI / 2;
  toiletWater.position.y = 3.4;
  toiletGroup.add(toiletWater);

  toiletGroup.position.set(dumpZoneData.x, 0, dumpZoneData.z);
  world.add(toiletGroup);

  // Текст
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#00ff88';
  g.font = 'bold 64px Arial';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('СБРОС ВОДЫ', 256, 64);
  const tex = new THREE.CanvasTexture(c);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.scale.set(18, 4.5, 1);
  sprite.position.set(dumpZoneData.x, 9, dumpZoneData.z);
  world.add(sprite);
}

// ==========================================
// ИГРОВАЯ ЛОГИКА (Без изменений)
// ==========================================
const playerGeo = new THREE.BoxGeometry(1.5, 2.5, 1.5);
const playerMeshes = new Map();
const treasureMeshes = new Map();
const treasureGeo = new THREE.BoxGeometry(1.2, 1.2, 1.2);
const treasureColors = { coin: 0xffd700, pearl: 0xf0f0ff, chest: 0x8B4513 };

let myId = null;
let myPlayer = null;
const state = { coins: 0, upgrades: {}, upgradeDefs: {}, collected: 0 };
const myBucket = { fill: 0, capacity: 300, pumpSpeed: 50, dumping: false };
const keys = { KeyW: false, KeyA: false, KeyS: false, KeyD: false, Space: false };
let isDrinkingSent = false; 
let yaw = 0, pitch = 0; 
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
      if (!isDrinkingSent) { socket.emit('drinkStart'); isDrinkingSent = true; }
    }
  }
});

addEventListener('keyup', (e) => {
  if (e.code in keys) keys[e.code] = false;
  if (e.code === 'Space') {
    if (isDrinkingSent) { socket.emit('drinkStop'); isDrinkingSent = false; }
  }
});

socket.on('init', (data) => {
  myId = data.myId;
  state.coins = data.coins; state.upgrades = data.upgrades; state.upgradeDefs = data.upgradeDefs;
  dumpZoneData = data.dumpZone || { x: 0, z: -85, radius: 15 };
  if (data.lakeRadius) lakeRadius = data.lakeRadius;
  myBucket.capacity = data.bucketCapacity; myBucket.pumpSpeed = data.pumpSpeed;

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

  for (const [id, p] of Object.entries(data.players)) { if (id !== myId) addPlayerMesh(id, p); }
  data.treasures.forEach(addTreasureMesh);
  applyBucketState(data.bucketState);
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
socket.on('playerLeft', (id) => { const m = playerMeshes.get(id); if (m) { world.remove(m); playerMeshes.delete(id); } });
socket.on('waterUpdate', (d) => {
  updateWaterLevel(d.waterLevel);
  syncTreasures(d.treasures);
  if (d.coins !== undefined) { state.coins = d.coins; updateCoins(); }
});
socket.on('bucketState', (d) => applyBucketState(d));
socket.on('bucketError', (d) => toast(d.message));
socket.on('treasureCollected', (d) => {
  state.coins = d.total; state.collected++;
  document.getElementById('score').textContent = state.collected;
  const m = treasureMeshes.get(d.id); if (m) { world.remove(m); treasureMeshes.delete(d.id); }
  syncTreasures(d.treasures); updateCoins();
});
socket.on('shopUpdate', (d) => {
  state.coins = d.coins; state.upgrades = d.upgrades; state.upgradeDefs = d.upgradeDefs;
  myBucket.capacity = d.bucketCapacity; myBucket.pumpSpeed = d.pumpSpeed;
  renderShop(); updateBucketUI();
});

// --- Функции ---
function applyBucketState(d) {
  myBucket.fill = d.bucketFill; myBucket.capacity = d.bucketCapacity; myBucket.pumpSpeed = d.pumpSpeed; myBucket.dumping = d.dumping;
  updateBucketUI();
}
function addPlayerMesh(id, data) {
  const m = new THREE.Mesh(playerGeo, new THREE.MeshStandardMaterial({ color: new THREE.Color(data.color) }));
  m.castShadow = true; m.position.set(data.x, data.y + 1, data.z);
  world.add(m); playerMeshes.set(id, m);
}
function addTreasureMesh(t) {
  const m = new THREE.Mesh(treasureGeo, new THREE.MeshStandardMaterial({ color: treasureColors[t.type] || 0xffd700 }));
  m.position.set(t.x, 0.5, t.z); m.castShadow = true;
  world.add(m); treasureMeshes.set(t.id, m);
}
function syncTreasures(list) {
  const ids = new Set(list.map(t => t.id));
  for (const [id, m] of treasureMeshes) { if (!ids.has(id)) { world.remove(m); treasureMeshes.delete(id); } }
  list.forEach(t => { if (!treasureMeshes.has(t.id)) addTreasureMesh(t); });
}
function updateWaterLevel(level) {
  if (lakeWater) {
    lakeWater.scale.set(level, level, 1);
    lakeWater.material.opacity = 0.85 * (level > 0.1 ? 1 : level * 10);
  }
  document.getElementById('water-bar').style.width = `${level * 100}%`;
}
function updateBucketUI() {
  const pct = (myBucket.fill / myBucket.capacity) * 100;
  document.getElementById('bucket-bar').style.width = pct + '%';
  document.getElementById('bucket-text').textContent = `${Math.floor(myBucket.fill)} / ${myBucket.capacity} л`;
  const statusEl = document.getElementById('bucket-status');
  statusEl.className = '';
  if (myBucket.dumping) { statusEl.textContent = '🚽 СЛИВ...'; statusEl.classList.add('dumping'); }
  else if (myBucket.fill >= myBucket.capacity - 1) { statusEl.textContent = 'Бак полон → беги к зоне'; statusEl.classList.add('full'); }
}
function updateCoins() {
  const c = Math.floor(state.coins);
  document.getElementById('coins').textContent = c; document.getElementById('shop-coins').textContent = c;
  document.querySelectorAll('.upgrade button').forEach(btn => {
    const def = state.upgradeDefs[btn.dataset.key]; if (!def) return;
    const maxed = state.upgrades[btn.dataset.key] >= def.maxLevel || def.cost === null;
    if (maxed) { btn.disabled = true; btn.textContent = 'МАКС'; }
    else { btn.disabled = c < def.cost; btn.textContent = `Купить · ${def.cost} 💰`; }
  });
}
function renderShop() {
  const list = document.getElementById('upgrade-list');
  if (list.children.length === 0) {
    for (const [key, def] of Object.entries(state.upgradeDefs)) {
      const div = document.createElement('div'); div.className = 'upgrade';
      div.innerHTML = `<div class="name">${def.name} <span class="level" id="lvl-${key}"></span></div><div class="desc">${def.desc}</div><button data-key="${key}">Купить</button>`;
      div.querySelector('button').addEventListener('click', () => socket.emit('buyUpgrade', key));
      list.appendChild(div);
    }
  }
  for (const [key, def] of Object.entries(state.upgradeDefs)) { document.getElementById(`lvl-${key}`).textContent = `[${state.upgrades[key]}/${def.maxLevel}]`; }
  updateCoins();
}
function toast(msg) {
  const el = document.getElementById('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 1800);
}

// --- Игровой цикл ---
const clock = new THREE.Clock();
const forward = new THREE.Vector3(), right = new THREE.Vector3(), moveVec = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  const t = clock.elapsedTime;

  // Анимация воды: двигаем текстуру bumpMap (создаем иллюзию течения)
  if (waterBump) {
    waterBump.offset.x += 0.02 * dt;
    waterBump.offset.y += 0.01 * dt;
  }

  // Пульсация зоны сброса
  if (dumpZoneRing) {
    dumpZoneRing.material.opacity = 0.4 + Math.sin(t * 3) * 0.2;
    const s = 1 + Math.sin(t * 2) * 0.05; dumpZoneRing.scale.set(s, s, s);
  }

  // Плескание воды в унитазе
  if (toiletWater) toiletWater.position.y = 3.4 + Math.sin(t * 4) * 0.05;

  if (myPlayer) {
    const speed = 12 * (1 + state.upgrades.speed * 0.15) * dt;
    forward.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
    right.set(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();

    moveVec.set(0, 0, 0);
    if (keys.KeyW) moveVec.add(forward); if (keys.KeyS) moveVec.sub(forward);
    if (keys.KeyD) moveVec.add(right); if (keys.KeyA) moveVec.sub(right);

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
      socket.emit('move', { x: myPlayer.position.x, y: myPlayer.position.y - 1.25, z: myPlayer.position.z, rotY: yaw });
    }

    camera.position.copy(myPlayer.position); 
    camera.rotation.set(pitch, yaw, 0);      

    const magnetRadius = 3 + state.upgrades.magnet; 
    for (const [id, mesh] of treasureMeshes) {
      const dx = myPlayer.position.x - mesh.position.x;
      const dz = myPlayer.position.z - mesh.position.z;
      if (Math.sqrt(dx * dx + dz * dz) < magnetRadius) socket.emit('collectTreasure', id);
    }
  }
  renderer.render(scene, camera);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
