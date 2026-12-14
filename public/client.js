import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

window.addEventListener('startGame', () => {
  const input = document.getElementById('nickname-input').value.trim();
  const playerName = input || 'Безымянный';
  if (typeof io === 'undefined') { alert('Ошибка: Socket.io не загружен.'); return; }
  const socket = io();
  initGame(socket, playerName);
});

// ==========================================
// ТЕКСТУРЫ И МОДЕЛИ
// ==========================================
function createSandTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d6c3a1'; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.3)' : 'rgba(100,80,60,0.3)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 1.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(20, 20);
  tex.anisotropy = 16; 
  return tex;
}

function createBarkTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#3b2a1e'; ctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(Math.random() * 256, Math.random() * 512, 4 + Math.random() * 8, 30 + Math.random() * 80);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 16;
  return tex;
}

function createWaterNormalMap() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8080ff'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 15 + Math.random() * 40;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, 'rgba(128,128,255,0.8)'); gradient.addColorStop(1, 'rgba(128,128,255,0)');
    ctx.fillStyle = gradient; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(6, 6);
  return tex;
}

function createNameTag(name) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 30px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'black'; ctx.lineWidth = 6; ctx.strokeText(name, 128, 32);
  ctx.fillStyle = '#ffffff'; ctx.fillText(name, 128, 32);
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 16;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.scale.set(4, 1, 1); sprite.position.y = 4.5;
  return sprite;
}

function createRobloxModel(color) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.4, metalness: 0.1 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffcc99, roughness: 0.5 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 0.6), bodyMat);
  torso.position.y = 1.5; torso.castShadow = true; group.add(torso);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), skinMat);
  head.position.y = 2.6; head.castShadow = true; group.add(head);
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.4, 0.5), bodyMat);
  leftArm.position.set(-0.8, 1.5, 0); leftArm.castShadow = true; group.add(leftArm); leftArm.name = 'leftArm';
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.4, 0.5), bodyMat);
  rightArm.position.set(0.8, 1.5, 0); rightArm.castShadow = true; group.add(rightArm); rightArm.name = 'rightArm';
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.5, 0.5), bodyMat);
  leftLeg.position.set(-0.3, 0.2, 0); leftLeg.castShadow = true; group.add(leftLeg); leftLeg.name = 'leftLeg';
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.5, 0.5), bodyMat);
  rightLeg.position.set(0.3, 0.2, 0); rightLeg.castShadow = true; group.add(rightLeg); rightLeg.name = 'rightLeg';
  return group;
}

function createTreasureChest(type) {
  const group = new THREE.Group();
  let woodColor = 0x5c3a21; let metalColor = 0xffd700; 
  if (type === 'pearl') metalColor = 0xe0e0e0; 
  if (type === 'chest') { woodColor = 0x2b1d14; metalColor = 0x8a2be2; } 

  const woodMat = new THREE.MeshStandardMaterial({ color: woodColor, roughness: 0.8 });
  const metalMat = new THREE.MeshStandardMaterial({ color: metalColor, metalness: 0.8, roughness: 0.2 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 1.0), woodMat);
  base.position.y = 0.4; base.castShadow = true; base.receiveShadow = true; group.add(base);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.4, 16, 1, false, 0, Math.PI), woodMat);
  lid.rotation.z = Math.PI / 2; lid.position.y = 0.8; lid.castShadow = true; group.add(lid);
  const band1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 1.05), metalMat);
  band1.position.set(-0.5, 0.4, 0); group.add(band1);
  const band2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 1.05), metalMat);
  band2.position.set(0.5, 0.4, 0); group.add(band2);
  const lidBand1 = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 8, 16, Math.PI), metalMat);
  lidBand1.rotation.y = Math.PI / 2; lidBand1.position.set(-0.5, 0.8, 0); group.add(lidBand1);
  const lidBand2 = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 8, 16, Math.PI), metalMat);
  lidBand2.rotation.y = Math.PI / 2; lidBand2.position.set(0.5, 0.8, 0); group.add(lidBand2);
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.1), metalMat);
  lock.position.set(0, 0.7, 0.55); group.add(lock);

  return group;
}

// ==========================================
// ФИЗИКА ГЛУБИНЫ
// ==========================================
function getGroundHeight(x, z) {
  const dist = Math.sqrt(x*x + z*z);
  if (dist >= 65) return 0; 
  return -25 * (1 - Math.pow(dist / 65, 2));
}

// ==========================================
// ОСНОВНАЯ ИГРА
// ==========================================
let scene, camera, renderer, composer, world;
let sandTex, barkTex, waterNormal;
let lakeWater, lakeDepth, dumpZoneRing, toiletWater, skyMesh, clouds = [], foamRing;
let myId = null, myPlayer = null;
let bossData = null, bossGroup = null, bossZoneMesh = null, bossZonePulse = null, bossLocks = [], bossWaveMesh = null, bossWaveRing = null;

const playerMeshes = new Map();
const treasureMeshes = new Map();
const state = { coins: 0, upgrades: {}, upgradeDefs: {}, collected: 0 };
const myBucket = { fill: 0, capacity: 300, pumpSpeed: 50, dumping: false };
const keys = { KeyW: false, KeyA: false, KeyS: false, KeyD: false };
let isDrinkingSent = false, yaw = 0, pitch = 0;
const PI_2 = Math.PI / 2;
let socket = null, playerName = '';
let clock = new THREE.Clock();

let velocityY = 0;
let isGrounded = true;
const jumpForce = 12;
const gravity = -35;
let isHoldingSpace = false;
let bhopSpeed = 12;

function initGame(s, pName) {
  socket = s; playerName = pName;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87CEEB); 
  scene.fog = new THREE.FogExp2(0x87CEEB, 0.003); 

  camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 2000);
  camera.rotation.order = 'YXZ'; 

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); 
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; 
  renderer.toneMappingExposure = 1.0;
  document.body.appendChild(renderer.domElement);

  const renderScene = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.4, 0.5, 0.85);
  bloomPass.threshold = 0.9; bloomPass.strength = 0.3; bloomPass.radius = 0.5;
  const outputPass = new OutputPass();
  
  composer = new EffectComposer(renderer);
  composer.addPass(renderScene);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  const crosshair = document.createElement('div');
  crosshair.style.cssText = 'position:fixed;top:50%;left:50%;width:6px;height:6px;background:rgba(255,255,255,0.9);border-radius:50%;transform:translate(-50%,-50%);pointer-events:none;z-index:100;box-shadow:0 0 5px black;';
  document.body.appendChild(crosshair);

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x3d5a45, 0.6); 
  scene.add(hemiLight);
  
  const dirLight = new THREE.DirectionalLight(0xfff5e6, 2.5); 
  dirLight.position.set(100, 150, 50);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 4096; 
  dirLight.shadow.mapSize.height = 4096;
  dirLight.shadow.camera.left = -120; dirLight.shadow.camera.right = 120;
  dirLight.shadow.camera.top = 120; dirLight.shadow.camera.bottom = -120;
  dirLight.shadow.bias = -0.0005;
  dirLight.shadow.normalBias = 0.05;
  scene.add(dirLight);

  world = new THREE.Group();
  scene.add(world);

  sandTex = createSandTexture();
  barkTex = createBarkTexture();
  waterNormal = createWaterNormalMap();

  const skyGeo = new THREE.SphereGeometry(800, 32, 15);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { topColor: { value: new THREE.Color(0x0077ff) }, bottomColor: { value: new THREE.Color(0xb0e0ff) }, offset: { value: 33 }, exponent: { value: 0.7 } },
    vertexShader: `varying vec3 vWorldPosition; void main() { vec4 worldPosition = modelMatrix * vec4(position, 1.0); vWorldPosition = worldPosition.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 topColor; uniform vec3 bottomColor; uniform float offset; uniform float exponent; varying vec3 vWorldPosition; void main() { float h = normalize(vWorldPosition + offset).y; gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0); }`,
    side: THREE.BackSide
  });
  skyMesh = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyMesh);

  const sunGeo = new THREE.SphereGeometry(20, 32, 32);
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xffffcc });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  sunMesh.position.set(300, 250, -300);
  scene.add(sunMesh);

  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = 256; cloudCanvas.height = 256;
  const cCtx = cloudCanvas.getContext('2d');
  cCtx.fillStyle = 'rgba(0,0,0,0)'; cCtx.fillRect(0,0,256,256);
  for(let i=0; i<15; i++) {
    const grad = cCtx.createRadialGradient(128+Math.random()*40-20, 128+Math.random()*40-20, 10, 128, 128, 60);
    grad.addColorStop(0, 'rgba(255,255,255,0.8)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    cCtx.fillStyle = grad; cCtx.beginPath(); cCtx.arc(128, 128, 60, 0, Math.PI*2); cCtx.fill();
  }
  const cloudTex = new THREE.CanvasTexture(cloudCanvas);
  const cloudMat = new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.7 });

  for(let i=0; i<10; i++) {
    const cloudPlane = new THREE.Mesh(new THREE.PlaneGeometry(200, 100), cloudMat);
    cloudPlane.position.set((Math.random()-0.5)*800, 150 + Math.random()*50, (Math.random()-0.5)*800);
    cloudPlane.rotation.x = -Math.PI / 2;
    cloudPlane.rotation.z = Math.random() * Math.PI;
    scene.add(cloudPlane);
    clouds.push(cloudPlane);
  }

  const mountainMat = new THREE.MeshStandardMaterial({ color: 0x2a4a3a, roughness: 1, flatShading: true });
  for(let i=0; i<24; i++) {
    const angle = (i/24) * Math.PI * 2;
    const dist = 350 + Math.random() * 100;
    const mHeight = 80 + Math.random() * 120;
    const mountain = new THREE.Mesh(new THREE.ConeGeometry(60 + Math.random()*40, mHeight, 5), mountainMat);
    mountain.position.set(Math.cos(angle)*dist, mHeight/2 - 10, Math.sin(angle)*dist);
    mountain.rotation.y = Math.random() * Math.PI;
    world.add(mountain);
  }

  const groundBump = createSandTexture(); 
  const outerGround = new THREE.Mesh(
    new THREE.RingGeometry(64.9, 400, 64),
    new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.95, bumpMap: groundBump, bumpScale: 0.1, side: THREE.DoubleSide }) 
  );
  outerGround.rotation.x = -Math.PI / 2; outerGround.position.y = 0; outerGround.receiveShadow = true; world.add(outerGround);

  const trunkGeo = new THREE.CylinderGeometry(0.5, 1.0, 6, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.9 });
  const leavesMat1 = new THREE.MeshStandardMaterial({ color: 0x1a4d2e, roughness: 0.8, flatShading: true });
  const leavesMat2 = new THREE.MeshStandardMaterial({ color: 0x2d6a3f, roughness: 0.8, flatShading: true });
  const leavesMat3 = new THREE.MeshStandardMaterial({ color: 0x3a7d4d, roughness: 0.8, flatShading: true });

  for (let ring = 0; ring < 5; ring++) {
    const radius = 70 + ring * 15;
    const count = 80 + ring * 40;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() * 0.5);
      const r = radius + (Math.random() - 0.5) * 10;
      const x = Math.cos(angle) * r, z = Math.sin(angle) * r;
      if (z < -60 && x > -25 && x < 25) continue;

      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 3; trunk.castShadow = true; trunk.receiveShadow = true; tree.add(trunk);
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(4, 6, 7), leavesMat1);
      c1.position.y = 6; c1.castShadow = true; tree.add(c1);
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(3, 5, 7), leavesMat2);
      c2.position.y = 8.5; c2.castShadow = true; tree.add(c2);
      const c3 = new THREE.Mesh(new THREE.ConeGeometry(1.8, 4, 7), leavesMat3);
      c3.position.y = 10.5; c3.castShadow = true; tree.add(c3);
      tree.position.set(x, 0, z); tree.rotation.y = Math.random() * Math.PI;
      const s = (ring === 0 ? 1.2 : 1) * (0.8 + Math.random() * 0.4);
      tree.scale.set(s, s, s); world.add(tree);
    }
  }

  const lakeBedGeo = new THREE.RingGeometry(0.01, 65, 64, 32);
  lakeBedGeo.rotateX(-Math.PI / 2);
  const pos = lakeBedGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, getGroundHeight(x, z) - 0.2); 
  }
  lakeBedGeo.computeVertexNormals();

  lakeDepth = new THREE.Mesh(lakeBedGeo, new THREE.MeshStandardMaterial({ map: sandTex, color: 0x8fa8c4, roughness: 1, side: THREE.DoubleSide }));
  lakeDepth.position.set(0, 0, 0);
  world.add(lakeDepth);

  const waterGeo = new THREE.CircleGeometry(65, 128); 
  waterGeo.rotateX(-Math.PI / 2);
  lakeWater = new THREE.Mesh(
    waterGeo,
    new THREE.MeshPhysicalMaterial({ 
      color: 0x0077be, transparent: true, opacity: 0.6, roughness: 0.05, metalness: 0.1,
      clearcoat: 1.0, clearcoatRoughness: 0.1, normalMap: waterNormal, 
      normalScale: new THREE.Vector2(0.8, 0.8), side: THREE.DoubleSide 
    })
  );
  lakeWater.position.set(0, 0.2, 0); world.add(lakeWater);
  lakeWater.userData.basePositions = lakeWater.geometry.attributes.position.array.slice();

  foamRing = new THREE.Mesh(
    new THREE.RingGeometry(63, 65, 64),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, side: THREE.DoubleSide })
  );
  foamRing.rotation.x = -Math.PI / 2; foamRing.position.y = 0.22; world.add(foamRing);

  const shore = new THREE.Mesh(
    new THREE.CircleGeometry(15, 32),
    new THREE.MeshStandardMaterial({ color: 0xeeddcc, map: sandTex })
  );
  shore.rotation.x = -Math.PI / 2; shore.position.set(0, 0.06, -85); world.add(shore);

  dumpZoneRing = new THREE.Mesh(
    new THREE.RingGeometry(14, 15, 48),
    new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
  );
  dumpZoneRing.rotation.x = -Math.PI / 2; dumpZoneRing.position.set(0, 0.08, -85); world.add(dumpZoneRing);

  const toiletGroup = new THREE.Group();
  const ceramicMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0.1, clearcoat: 1.0 });
  
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.0, 2, 32), ceramicMat);
  base.position.y = 1; base.castShadow = true; toiletGroup.add(base);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 1.4, 1.8, 32), ceramicMat);
  bowl.position.y = 2.9; bowl.castShadow = true; toiletGroup.add(bowl);
  const seat = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.25, 16, 32), ceramicMat);
  seat.rotation.x = Math.PI / 2; seat.position.y = 3.8; seat.castShadow = true; toiletGroup.add(seat);
  const tank = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.8, 1.8), ceramicMat);
  tank.position.set(0, 3.5, -2.6); tank.castShadow = true; toiletGroup.add(tank);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.3, 32), ceramicMat);
  lid.position.set(0, 3.9, -2.6); lid.rotation.x = Math.PI / 2; lid.castShadow = true; toiletGroup.add(lid);
  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.2, 16), new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.9, roughness: 0.1 }));
  button.position.set(0, 5.5, -2.6); toiletGroup.add(button);
  toiletWater = new THREE.Mesh(new THREE.CircleGeometry(2.0, 32), new THREE.MeshPhysicalMaterial({ color: 0x33bbff, transparent: true, opacity: 0.9, roughness: 0.1, clearcoat: 1.0 }));
  toiletWater.rotation.x = -Math.PI / 2; toiletWater.position.y = 3.4; toiletGroup.add(toiletWater);

  toiletGroup.position.set(0, 0, -85); world.add(toiletGroup);

  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#00ff88'; g.font = 'bold 64px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('СБРОС ВОДЫ', 256, 64);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
  sprite.scale.set(18, 4.5, 1); sprite.position.set(0, 9, -85); world.add(sprite);

  document.body.addEventListener('click', () => {
    if (!document.pointerLockElement) document.body.requestPointerLock();
  });

  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === document.body) {
      yaw -= e.movementX * 0.002; pitch -= e.movementY * 0.002;
      pitch = Math.max(-PI_2 + 0.1, Math.min(PI_2 - 0.1, pitch));
    }
  });

  addEventListener('keydown', (e) => {
    if (e.code in keys) keys[e.code] = true;
    if (e.code === 'Space') {
      e.preventDefault();
      isHoldingSpace = true;
      if (isGrounded) { velocityY = jumpForce; isGrounded = false; }
    }
  });

  addEventListener('keyup', (e) => {
    if (e.code in keys) keys[e.code] = false;
    if (e.code === 'Space') isHoldingSpace = false;
  });

  document.addEventListener('mousedown', (e) => {
    if (e.button === 0 && document.pointerLockElement === document.body && !isDrinkingSent) {
      socket.emit('drinkStart'); isDrinkingSent = true;
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0 && isDrinkingSent) {
      socket.emit('drinkStop'); isDrinkingSent = false;
    }
  });

  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && isDrinkingSent) { socket.emit('drinkStop'); isDrinkingSent = false; }
  });

  socket.on('init', (data) => {
    myId = data.myId;
    state.coins = data.coins; state.upgrades = data.upgrades; state.upgradeDefs = data.upgradeDefs;
    myBucket.capacity = data.bucketCapacity; myBucket.pumpSpeed = data.pumpSpeed;
    updateWaterLevel(data.waterLevel);
    renderShop();

    const me = data.players[myId];
    if (me) {
      myPlayer = createRobloxModel(me.color);
      const startGround = getGroundHeight(me.x, me.z);
      myPlayer.position.set(me.x, startGround, me.z); 
      myPlayer.visible = false;
      world.add(myPlayer);
      playerMeshes.set(myId, myPlayer);
    }

    for (const [id, p] of Object.entries(data.players)) { if (id !== myId) addPlayerMesh(id, p); }
    data.treasures.forEach(addTreasureMesh);
    applyBucketState(data.bucketState);
    if (data.bossState && data.bossState.active) createBoss(data.bossState);
    animate();
  });

  socket.on('playerJoined', (d) => addPlayerMesh(d.id, d.player));
  
  socket.on('playerMoved', (d) => {
    const m = playerMeshes.get(d.id);
    if (m) {
      m.position.lerp(new THREE.Vector3(d.position.x, d.position.y, d.position.z), 0.4);
      if (d.position.rotY !== undefined) m.rotation.y = d.position.rotY;
      if (d.position.moving) {
        m.userData.walkTime = (m.userData.walkTime || 0) + 0.2;
        const armSwing = Math.sin(m.userData.walkTime) * 0.8;
        const legSwing = Math.sin(m.userData.walkTime) * 0.5;
        if (m.getObjectByName('leftArm')) m.getObjectByName('leftArm').rotation.x = armSwing;
        if (m.getObjectByName('rightArm')) m.getObjectByName('rightArm').rotation.x = -armSwing;
        if (m.getObjectByName('leftLeg')) m.getObjectByName('leftLeg').rotation.x = -legSwing;
        if (m.getObjectByName('rightLeg')) m.getObjectByName('rightLeg').rotation.x = legSwing;
      } else {
        ['leftArm', 'rightArm', 'leftLeg', 'rightLeg'].forEach(part => {
          const obj = m.getObjectByName(part);
          if (obj) obj.rotation.x = THREE.MathUtils.lerp(obj.rotation.x, 0, 0.2);
        });
      }
    }
  });

  socket.on('playerLeft', (id) => { const m = playerMeshes.get(id); if (m) { world.remove(m); playerMeshes.delete(id); } });
  socket.on('waterUpdate', (d) => { updateWaterLevel(d.waterLevel); syncTreasures(d.treasures); if (d.coins !== undefined) { state.coins = d.coins; updateCoins(); } });
  socket.on('bucketState', (d) => applyBucketState(d));
  socket.on('bucketError', (d) => toast(d.message));
  
  socket.on('treasureCollected', (d) => {
    state.coins = d.total; state.collected++; document.getElementById('score').textContent = state.collected;
    const m = treasureMeshes.get(d.id); if (m) { world.remove(m); treasureMeshes.delete(d.id); }
    syncTreasures(d.treasures); updateCoins();
  });
  
  socket.on('shopUpdate', (d) => { state.coins = d.coins; state.upgrades = d.upgrades; state.upgradeDefs = d.upgradeDefs; myBucket.capacity = d.bucketCapacity; myBucket.pumpSpeed = d.pumpSpeed; renderShop(); updateBucketUI(); });
  socket.emit('register', { name: playerName });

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
    document.body.appendChild(flash); setTimeout(() => flash.style.opacity = '0', 10); setTimeout(() => flash.remove(), 450);
  });
  socket.on('bossDefeated', () => {
    hideWarning(); endWave(); document.getElementById('boss-ui').style.display = 'none';
    if (bossGroup) {
      const mesh = bossGroup; const start = performance.now(); const startY = mesh.position.y;
      function fly() { const t = (performance.now() - start) / 1800; if (t >= 1) { world.remove(mesh); bossGroup = null; return; } mesh.position.y = startY + t * 300; mesh.rotation.y += 0.2; mesh.scale.setScalar(1 + t * 0.5); requestAnimationFrame(fly); }
      fly();
    }
    if (bossZoneMesh) { world.remove(bossZoneMesh); bossZoneMesh = null; }
    if (bossZonePulse) { world.remove(bossZonePulse); bossZonePulse = null; }
    playVictoryAnimation();
    setTimeout(() => { document.getElementById('win-overlay').style.display = 'flex'; }, 4000);
  });

  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); });
}

// Вспомогательные функции
function applyBucketState(d) { myBucket.fill = d.bucketFill; myBucket.capacity = d.bucketCapacity; myBucket.pumpSpeed = d.pumpSpeed; myBucket.dumping = d.dumping; updateBucketUI(); }
function addPlayerMesh(id, data) {
  const m = createRobloxModel(data.color);
  m.position.set(data.x, data.y, data.z);
  if (data.rotY !== undefined) m.rotation.y = data.rotY;
  if (data.name) m.add(createNameTag(data.name));
  world.add(m); playerMeshes.set(id, m);
}

function addTreasureMesh(t) {
  const m = createTreasureChest(t.type);
  const groundY = getGroundHeight(t.x, t.z);
  m.position.set(t.x, groundY, t.z); 
  m.rotation.y = Math.random() * Math.PI * 2;
  world.add(m); 
  treasureMeshes.set(t.id, m);
}

function syncTreasures(list) {
  const ids = new Set(list.map(t => t.id));
  for (const [id, m] of treasureMeshes) { if (!ids.has(id)) { world.remove(m); treasureMeshes.delete(id); } }
  list.forEach(t => { if (!treasureMeshes.has(t.id)) addTreasureMesh(t); });
}

// ==========================================
// ОБНОВЛЕННАЯ ФУНКЦИЯ УРОВНЯ ВОДЫ (РЕАЛИСТИЧНОЕ ПОГРУЖЕНИЕ)
// ==========================================
function updateWaterLevel(level) {
  if (lakeWater) { 
    // 1. Вычисляем, на какую глубину опускается вода (максимум -25)
    const waterHeight = -25 * (1 - level);
    
    // 2. Вычисляем новый радиус поверхности воды на этой глубине (формула параболы)
    const radiusScale = Math.max(0.001, Math.sqrt(level)); // 0.001 чтобы избежать бага с масштабом 0

    // 3. Применяем позицию и масштаб
    lakeWater.position.y = waterHeight + 0.2; // +0.2 — изначальный уровень
    lakeWater.scale.set(radiusScale, 1, radiusScale);
    lakeWater.material.opacity = 0.6 * (level > 0.05 ? 1 : level * 20); 

    if (foamRing) {
      foamRing.position.y = waterHeight + 0.22;
      foamRing.scale.set(radiusScale, 1, radiusScale);
      foamRing.material.opacity = 0.3 * (level > 0.05 ? 1 : level * 20);
    }
  }
  document.getElementById('water-bar').style.width = `${level * 100}%`;
}

function updateBucketUI() { const pct = (myBucket.fill / myBucket.capacity) * 100; document.getElementById('bucket-bar').style.width = pct + '%'; document.getElementById('bucket-text').textContent = `${Math.floor(myBucket.fill)} / ${myBucket.capacity} л`; const statusEl = document.getElementById('bucket-status'); statusEl.className = ''; if (myBucket.dumping) { statusEl.textContent = '🚽 СЛИВ...'; statusEl.classList.add('dumping'); } else if (myBucket.fill >= myBucket.capacity - 1) { statusEl.textContent = 'Бак полон → беги к зоне'; statusEl.classList.add('full'); } }
function updateCoins() { const c = Math.floor(state.coins); document.getElementById('coins').textContent = c; document.getElementById('shop-coins').textContent = c; document.querySelectorAll('.upgrade button').forEach(btn => { const def = state.upgradeDefs[btn.dataset.key]; if (!def) return; const maxed = state.upgrades[btn.dataset.key] >= def.maxLevel || def.cost === null; if (maxed) { btn.disabled = true; btn.textContent = 'МАКС'; } else { btn.disabled = c < def.cost; btn.textContent = `Купить · ${def.cost} 💰`; } }); }
function renderShop() { const list = document.getElementById('upgrade-list'); if (list.children.length === 0) { for (const [key, def] of Object.entries(state.upgradeDefs)) { const div = document.createElement('div'); div.className = 'upgrade'; div.innerHTML = `<div class="name">${def.name} <span class="level" id="lvl-${key}"></span></div><div class="desc">${def.desc}</div><button data-key="${key}">Купить</button>`; div.querySelector('button').addEventListener('click', () => socket.emit('buyUpgrade', key)); list.appendChild(div); } } for (const [key, def] of Object.entries(state.upgradeDefs)) { document.getElementById(`lvl-${key}`).textContent = `[${state.upgrades[key]}/${def.maxLevel}]`; } updateCoins(); }
function toast(msg) { const el = document.getElementById('toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 1800); }

// Босс функции
function createBoss(d) { bossData = d; document.getElementById('boss-ui').style.display = 'block'; const group = new THREE.Group(); const plug = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3.5, 4, 24), new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.85 })); plug.position.y = 2; plug.castShadow = true; group.add(plug); const handle = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.3, 8, 24), new THREE.MeshStandardMaterial({ color: 0x654321, roughness: 0.9 })); handle.position.y = 4.5; handle.rotation.x = Math.PI / 2; group.add(handle); const base = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.4, 32), new THREE.MeshStandardMaterial({ color: 0x222222 })); base.position.y = 0.2; group.add(base); const bossY = getGroundHeight(d.x, d.z); group.position.set(d.x, bossY, d.z); world.add(group); bossGroup = group; const ring = new THREE.Mesh(new THREE.RingGeometry(d.radius - 1.5, d.radius, 48), new THREE.MeshBasicMaterial({ color: 0xff4444, transparent: true, opacity: 0.55, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(d.x, bossY + 0.08, d.z); world.add(ring); bossZoneMesh = ring; const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 3, 22, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xff4444, transparent: true, opacity: 0.12, side: THREE.DoubleSide })); beam.position.set(d.x, bossY + 11, d.z); world.add(beam); bossZonePulse = beam; bossLocks = []; d.locks.forEach(lock => { const lockMesh = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 1.6), new THREE.MeshStandardMaterial({ color: 0xaa2222, emissive: 0x220000, roughness: 0.6 })); lockMesh.position.set(d.x + lock.offset.x, bossY + 1.2, d.z + lock.offset.z); lockMesh.castShadow = true; world.add(lockMesh); bossLocks.push({ mesh: lockMesh, id: lock.id }); }); updateBossLocks(d); }
function updateBossLocks(d) { if (!d) return; bossData = d; d.locks.forEach(lock => { const entry = bossLocks.find(l => l.id === lock.id); if (!entry) return; const mat = entry.mesh.material; if (lock.defeated) { mat.color.set(0x444444); mat.emissive.set(0x000000); } else if (lock.id === d.currentLock) { mat.color.set(0xff2222); mat.emissive.set(0xaa0000); } else { mat.color.set(0x662222); mat.emissive.set(0x110000); } }); const row = document.getElementById('locks-row'); if (!row) return; row.innerHTML = ''; d.locks.forEach((lock, i) => { const div = document.createElement('div'); div.className = 'lock-item'; if (lock.defeated) div.classList.add('defeated'); if (i === d.currentLock && !lock.defeated) div.classList.add('active'); const pct = lock.maxHp > 0 ? (lock.hp / lock.maxHp) * 100 : 0; div.innerHTML = `<div class="lock-name">Защёлка ${i + 1}</div><div class="lock-hp-bg"><div class="lock-hp" style="width: ${pct}%"></div></div>`; row.appendChild(div); }); }
function deflectLock(lockId) { const entry = bossLocks.find(l => l.id === lockId); if (!entry) return; const mesh = entry.mesh; const start = performance.now(); const startY = mesh.position.y, startX = mesh.position.x, startZ = mesh.position.z; const vx = (Math.random() - 0.5) * 8, vz = (Math.random() - 0.5) * 8; function fly() { const t = (performance.now() - start) / 1200; if (t >= 1) { world.remove(mesh); return; } mesh.position.y = startY + Math.sin(t * Math.PI) * 6 - t * 2; mesh.position.x = startX + vx * t; mesh.position.z = startZ + vz * t; mesh.rotation.x += 0.1; mesh.rotation.z += 0.1; requestAnimationFrame(fly); } fly(); }
function showWarning() { const el = document.getElementById('boss-warning'); if (el) el.classList.add('show'); if (bossGroup) bossGroup.userData.shaking = true; }
function hideWarning() { const el = document.getElementById('boss-warning'); if (el) el.classList.remove('show'); if (bossGroup) bossGroup.userData.shaking = false; }
function spawnWave() { hideWarning(); if (bossWaveMesh) { world.remove(bossWaveMesh); bossWaveMesh = null; } if (bossWaveRing) { world.remove(bossWaveRing); bossWaveRing = null; } const bossY = getGroundHeight(bossData.x, bossData.z); const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), new THREE.MeshBasicMaterial({ color: 0xff5522, transparent: true, opacity: 0.7, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(bossData.x, bossY + 0.15, bossData.z); world.add(ring); bossWaveRing = ring; const cyl = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 3, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0xff6633, transparent: true, opacity: 0.35, side: THREE.DoubleSide })); cyl.position.set(bossData.x, bossY + 1.5, bossData.z); world.add(cyl); bossWaveMesh = cyl; }
function updateWave(radius) { if (bossWaveRing) { bossWaveRing.scale.set(radius, radius, radius); bossWaveRing.material.opacity = 0.7 * (1 - radius / 25); } if (bossWaveMesh) { bossWaveMesh.scale.set(radius, 1, radius); bossWaveMesh.material.opacity = 0.35 * (1 - radius / 25); } }
function endWave() { if (bossWaveRing) { world.remove(bossWaveRing); bossWaveRing = null; } if (bossWaveMesh) { world.remove(bossWaveMesh); bossWaveMesh = null; } }
function playVictoryAnimation() { bossLocks.forEach(l => { if (l.mesh.parent) world.remove(l.mesh); }); bossLocks = []; const sun = new THREE.Mesh(new THREE.SphereGeometry(4, 32, 32), new THREE.MeshBasicMaterial({ color: 0xffdd44 })); sun.position.set(-80, -30, -60); scene.add(sun); const sunGlow = new THREE.Mesh(new THREE.SphereGeometry(7, 32, 32), new THREE.MeshBasicMaterial({ color: 0xffaa22, transparent: true, opacity: 0.3 })); sun.add(sunGlow); const start = performance.now(); function animateVictory() { const t = (performance.now() - start) / 1000; const wp = Math.min(1, t / 2.5); if (lakeWater) { lakeWater.material.opacity = 0.6 * (1 - wp); lakeWater.scale.set(1 - wp, 1, 1 - wp); } if (lakeDepth) lakeDepth.material.opacity = 1 - wp; const sp = Math.min(1, t / 2.5); const sEase = 1 - Math.pow(1 - sp, 2); sun.position.y = -30 + sEase * 60; sun.position.x = -80 + sEase * 20; if (t < 4) requestAnimationFrame(animateVictory); } animateVictory(); }

// Игровой цикл
const forward = new THREE.Vector3(), right = new THREE.Vector3(), moveVec = new THREE.Vector3();

function animate() {
  if (!renderer) return;
  requestAnimationFrame(animate);
  const dt = clock.getDelta(); const t = clock.elapsedTime;

  clouds.forEach(c => { c.position.x += 0.05; if (c.position.x > 400) c.position.x = -400; });
  if (waterNormal) { waterNormal.offset.x += 0.02 * dt; waterNormal.offset.y += 0.01 * dt; }
  
  if (lakeWater) {
    const positions = lakeWater.geometry.attributes.position.array;
    const basePositions = lakeWater.userData.basePositions;
    for (let i = 0; i < positions.length; i += 3) {
      const x = basePositions[i]; const z = basePositions[i + 2];
      const dist = Math.sqrt(x*x + z*z);
      positions[i + 1] = Math.sin(dist * 0.2 + t * 2) * 0.1;
    }
    lakeWater.geometry.attributes.position.needsUpdate = true;
  }

  if (dumpZoneRing) { dumpZoneRing.material.opacity = 0.4 + Math.sin(t * 3) * 0.2; const s = 1 + Math.sin(t * 2) * 0.05; dumpZoneRing.scale.set(s, s, s); }
  if (toiletWater) toiletWater.position.y = 3.4 + Math.sin(t * 4) * 0.05;

  if (bossGroup) { bossGroup.rotation.y = t * 0.4; if (bossGroup.userData.shaking) { bossGroup.position.x = bossData.x + (Math.random() - 0.5) * 0.4; bossGroup.position.z = bossData.z + (Math.random() - 0.5) * 0.4; } else { bossGroup.position.x = bossData.x; bossGroup.position.z = bossData.z; } }

  if (myPlayer) {
    const groundY = getGroundHeight(myPlayer.position.x, myPlayer.position.z);
    if (!isGrounded) {
      velocityY += gravity * dt;
      myPlayer.position.y += velocityY * dt;
      if (myPlayer.position.y <= groundY) {
        myPlayer.position.y = groundY; velocityY = 0; isGrounded = true;
        if (isHoldingSpace) { velocityY = jumpForce; isGrounded = false; bhopSpeed *= 1.08; if (bhopSpeed > 100) bhopSpeed = 100; } else { bhopSpeed = 12; }
      }
    } else {
      if (myPlayer.position.y > groundY + 0.1) { isGrounded = false; } else { myPlayer.position.y = groundY; bhopSpeed = 12; }
    }

    const currentSpeed = bhopSpeed;
    forward.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
    right.set(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();
    moveVec.set(0, 0, 0);
    if (keys.KeyW) moveVec.add(forward); if (keys.KeyS) moveVec.sub(forward); if (keys.KeyD) moveVec.add(right); if (keys.KeyA) moveVec.sub(right);

    let moved = false;
    if (moveVec.lengthSq() > 0) { moveVec.normalize(); myPlayer.position.x += moveVec.x * currentSpeed * dt; myPlayer.position.z += moveVec.z * currentSpeed * dt; moved = true; }
    myPlayer.position.x = Math.max(-95, Math.min(95, myPlayer.position.x));
    myPlayer.position.z = Math.max(-95, Math.min(95, myPlayer.position.z));

    if (moved || !isGrounded) socket.emit('move', { x: myPlayer.position.x, y: myPlayer.position.y, z: myPlayer.position.z, rotY: yaw, moving: moved });
    else socket.emit('move', { x: myPlayer.position.x, y: myPlayer.position.y, z: myPlayer.position.z, rotY: yaw, moving: false });

    camera.position.copy(myPlayer.position); camera.position.y += 2.5; camera.rotation.set(pitch, yaw, 0);      

    // ИСПРАВЛЕНО: Туман зависит от реального уровня воды
    if (lakeWater && camera.position.y < lakeWater.position.y) {
      scene.fog.color.setHex(0x003366); scene.fog.density = 0.05; scene.background.setHex(0x003366);
    } else {
      scene.fog.color.setHex(0x87CEEB); scene.fog.density = 0.003; scene.background.setHex(0x87CEEB);
    }

    const magnetRadius = 3 + state.upgrades.magnet; 
    for (const [id, mesh] of treasureMeshes) {
      const dx = myPlayer.position.x - mesh.position.x, dz = myPlayer.position.z - mesh.position.z;
      if (Math.sqrt(dx * dx + dz * dz) < magnetRadius) socket.emit('collectTreasure', id);
    }
  }
  
  composer.render();
}
