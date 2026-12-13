import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: "*" } });

const UPGRADES = {
  bucket:     { name: 'Бак',             maxLevel: 10, baseCost: 40,  desc: '+150 л к ёмкости бака' },
  pumpSpeed:  { name: 'Скорость насоса', maxLevel: 10, baseCost: 50,  desc: '+15 л/с к скорости питья' },
  dumpSpeed:  { name: 'Сброс',           maxLevel: 8,  baseCost: 60,  desc: '+60 л/с к скорости сброса' },
  speed:      { name: 'Скорость бега',   maxLevel: 10, baseCost: 60,  desc: '+15% к скорости движения' },
  magnet:     { name: 'Магнит',          maxLevel: 5,  baseCost: 80,  desc: '+1 к радиусу сбора сокровищ' },
  multiplier: { name: 'Множитель',       maxLevel: 5,  baseCost: 100, desc: '+25% монет с сокровищ и сброса' },
};

const BASE_BUCKET    = 300;
const BASE_PUMP      = 30;
const BASE_DUMP_RATE = 120;
const FRESH_MULT     = 1.0;
const SALT_MULT      = 1.5;

const BOSS_THRESHOLD   = 0.05;
const BOSS_LOCK_HP     = 5000;
const BOSS_ATTACK_MS   = 8000;
const BOSS_WARN_MS     = 1500;
const WAVE_MAX_RADIUS  = 22;
const WAVE_GROWTH      = 2.2;
const WAVE_STEAL_PCT   = 0.25;
const WAVE_KNOCKBACK   = 15;
const BOSS_DAMAGE_MULT = 2.0;

const DUMP_ZONES = {
  fresh: { x: -40, z: 0, radius: 7, type: 'fresh' },
  salt:  { x:  50, z: 0, radius: 7, type: 'salt'  },
};

const WORLD = {
  totalWater: 12000,
  currentWater: 12000,
  coins: 0,
  upgrades: { bucket: 0, pumpSpeed: 0, dumpSpeed: 0, speed: 0, magnet: 0, multiplier: 0 },
  treasures: [],
  players: {},
  boss: null,
};

let waterDirty = false;

function bucketCapacity() { return BASE_BUCKET + WORLD.upgrades.bucket * 150; }
function pumpSpeed()      { return BASE_PUMP + WORLD.upgrades.pumpSpeed * 15; }
function dumpRate()       { return BASE_DUMP_RATE + WORLD.upgrades.dumpSpeed * 60; }

function costFor(key) {
  const def = UPGRADES[key];
  const lvl = WORLD.upgrades[key];
  if (lvl >= def.maxLevel) return null;
  return Math.round(def.baseCost * Math.pow(1.9, lvl));
}

function buildShopState() {
  return {
    coins: Math.floor(WORLD.coins),
    upgrades: { ...WORLD.upgrades },
    upgradeDefs: Object.fromEntries(
      Object.entries(UPGRADES).map(([k, v]) => [k, { ...v, cost: costFor(k) }])
    ),
    bucketCapacity: bucketCapacity(),
    pumpSpeed: pumpSpeed(),
    dumpRate: dumpRate(),
  };
}

function getZoneType(x) { return x < 0 ? 'fresh' : 'salt'; }

function inBossZone(p) {
  if (!WORLD.boss || !WORLD.boss.active) return false;
  const b = WORLD.boss;
  return Math.hypot(p.x - b.x, p.z - b.z) <= b.radius;
}

function findMatchingDumpZone(p) {
  if (!p.bucketType) return null;
  const zone = DUMP_ZONES[p.bucketType];
  if (!zone) return null;
  if (Math.hypot(p.x - zone.x, p.z - zone.z) <= zone.radius) return zone;
  return null;
}

function buildBucketState(p) {
  const dumping = p.bucketFill > 0 && (!!findMatchingDumpZone(p) || inBossZone(p));
  return {
    bucketFill: p.bucketFill,
    bucketCapacity: bucketCapacity(),
    pumpSpeed: pumpSpeed(),
    bucketType: p.bucketType,
    dumping,
  };
}

function serializeBoss() {
  const b = WORLD.boss;
  if (!b) return null;
  return {
    active: b.active,
    x: b.x, z: b.z, radius: b.radius,
    locks: b.locks.map(l => ({
      id: l.id, hp: l.hp, maxHp: l.maxHp,
      defeated: l.defeated, offset: l.offset,
    })),
    currentLock: b.currentLock,
  };
}

function activateBoss() {
  WORLD.boss = {
    active: true,
    x: 0, z: 0, radius: 10,
    locks: [
      { id: 0, hp: BOSS_LOCK_HP, maxHp: BOSS_LOCK_HP, offset: { x: 0,  z: -6 }, defeated: false },
      { id: 1, hp: BOSS_LOCK_HP, maxHp: BOSS_LOCK_HP, offset: { x: -5, z: 3  }, defeated: false },
      { id: 2, hp: BOSS_LOCK_HP, maxHp: BOSS_LOCK_HP, offset: { x: 5,  z: 3  }, defeated: false },
    ],
    currentLock: 0,
    attackTimer: BOSS_ATTACK_MS,
    warningTimer: 0,
    wave: null,
  };
  io.emit('bossSpawn', serializeBoss());
}

function spawnTreasure() {
  const roll = Math.random();
  let type = 'coin';
  if (roll > 0.92) type = 'chest';
  else if (roll > 0.7) type = 'pearl';
  WORLD.treasures.push({
    id: Math.random().toString(36).substr(2, 9),
    x: (Math.random() - 0.5) * 160,
    z: (Math.random() - 0.5) * 160,
    type,
  });
}
for (let i = 0; i < 8; i++) spawnTreasure();

const TREASURE_VALUE = { coin: 10, pearl: 25, chest: 50 };

io.on('connection', (socket) => {
  WORLD.players[socket.id] = {
    x: -20 + Math.random() * 10,
    y: 0,
    z: (Math.random() - 0.5) * 10,
    color: `hsl(${Math.random() * 360}, 70%, 55%)`,
    name: `Игрок_${socket.id.substr(0, 4)}`,
    bucketFill: 0,
    bucketType: null,
  };

  socket.emit('init', {
    waterLevel: WORLD.currentWater / WORLD.totalWater,
    players: WORLD.players,
    treasures: WORLD.treasures,
    myId: socket.id,
    dumpZones: DUMP_ZONES,
    bucketState: buildBucketState(WORLD.players[socket.id]),
    bossState: serializeBoss(),
    ...buildShopState(),
  });

  socket.broadcast.emit('playerJoined', { id: socket.id, player: WORLD.players[socket.id] });

  socket.on('move', (data) => {
    const p = WORLD.players[socket.id];
    if (!p) return;
    p.x = data.x; p.y = data.y; p.z = data.z;
    socket.broadcast.emit('playerMoved', { id: socket.id, position: data });
  });

  socket.on('drink', () => {
    if (socket.lastDrink && Date.now() - socket.lastDrink < 50) return;
    socket.lastDrink = Date.now();

    const p = WORLD.players[socket.id];
    if (!p) return;
    if (findMatchingDumpZone(p) || inBossZone(p)) return;

    const zoneType = getZoneType(p.x);
    if (p.bucketType === null) p.bucketType = zoneType;
    else if (p.bucketType !== zoneType) {
      socket.emit('bucketError', {
        message: p.bucketType === 'fresh'
          ? 'В баке пресная вода — сбрось её в пресной зоне'
          : 'В баке солёная вода — сбрось её в солёной зоне',
      });
      return;
    }

    const cap = bucketCapacity();
    if (p.bucketFill >= cap) {
      socket.emit('bucketError', { message: 'Бак полон' });
      return;
    }

    const actual = Math.min(pumpSpeed() * 0.05, cap - p.bucketFill);
    p.bucketFill += actual;

    if (!WORLD.boss || !WORLD.boss.active) {
      WORLD.currentWater = Math.max(0, WORLD.currentWater - actual);
    }
    waterDirty = true;

    socket.emit('bucketState', buildBucketState(p));
  });

  socket.on('collectTreasure', (treasureId) => {
    const idx = WORLD.treasures.findIndex(t => t.id === treasureId);
    if (idx === -1) return;

    const [t] = WORLD.treasures.splice(idx, 1);
    const mult = 1 + WORLD.upgrades.multiplier * 0.25;
    const earned = Math.round(TREASURE_VALUE[t.type] * mult);
    WORLD.coins += earned;

    io.emit('treasureCollected', {
      id: treasureId, coins: earned, total: Math.floor(WORLD.coins), treasures: WORLD.treasures,
    });

    setTimeout(spawnTreasure, 3000);
  });

  socket.on('buyUpgrade', (key) => {
    if (!UPGRADES[key]) return;
    if (WORLD.upgrades[key] >= UPGRADES[key].maxLevel) return;
    const cost = costFor(key);
    if (cost === null) return;
    if (Math.floor(WORLD.coins) < cost) {
      socket.emit('shopError', { message: 'Недостаточно монет' });
      return;
    }
    WORLD.coins -= cost;
    WORLD.upgrades[key] += 1;
    io.emit('shopUpdate', buildShopState());
  });

  socket.on('disconnect', () => {
    delete WORLD.players[socket.id];
    io.emit('playerLeft', socket.id);
  });
});

setInterval(() => {
  if (!WORLD.boss && WORLD.currentWater / WORLD.totalWater <= BOSS_THRESHOLD) {
    WORLD.currentWater = WORLD.totalWater * BOSS_THRESHOLD;
    activateBoss();
    waterDirty = true;
  }

  if (WORLD.boss && WORLD.boss.active) {
    const b = WORLD.boss;

    if (!b.wave) {
      if (b.warningTimer > 0) {
        b.warningTimer -= 100;
        if (b.warningTimer <= 0) {
          b.wave = { radius: 0, maxRadius: WAVE_MAX_RADIUS, hitSet: new Set() };
          io.emit('bossAttackStart');
        }
      } else {
        b.attackTimer -= 100;
        if (b.attackTimer <= 0) {
          b.warningTimer = BOSS_WARN_MS;
          b.attackTimer = BOSS_ATTACK_MS;
          io.emit('bossWarning');
        }
      }
    } else {
      b.wave.radius += WAVE_GROWTH;
      io.emit('bossAttackTick', { radius: b.wave.radius });

      for (const [id, p] of Object.entries(WORLD.players)) {
        if (b.wave.hitSet.has(id)) continue;
        const dist = Math.hypot(p.x - b.x, p.z - b.z);
        if (dist <= b.wave.radius) {
          b.wave.hitSet.add(id);
          const angle = Math.atan2(p.z - b.z, p.x - b.x);
          p.x = Math.max(-95, Math.min(95, b.x + Math.cos(angle) * WAVE_KNOCKBACK));
          p.z = Math.max(-95, Math.min(95, b.z + Math.sin(angle) * WAVE_KNOCKBACK));
          p.bucketFill = Math.max(0, p.bucketFill * (1 - WAVE_STEAL_PCT));
          if (p.bucketFill <= 0.01) { p.bucketFill = 0; p.bucketType = null; }
          io.emit('playerMoved', { id, position: { x: p.x, y: p.y, z: p.z } });
          io.to(id).emit('bossHit');
          io.to(id).emit('bucketState', buildBucketState(p));
        }
      }

      if (b.wave.radius >= b.wave.maxRadius) {
        b.wave = null;
        io.emit('bossAttackEnd');
      }
    }
  }

  const coinMult = 1 + WORLD.upgrades.multiplier * 0.25;

  for (const [id, p] of Object.entries(WORLD.players)) {
    if (p.bucketFill <= 0) {
      if (p.bucketType !== null) {
        p.bucketFill = 0;
        p.bucketType = null;
        io.to(id).emit('bucketState', buildBucketState(p));
      }
      continue;
    }

    if (inBossZone(p) && WORLD.boss && WORLD.boss.active) {
      const b = WORLD.boss;
      const rate = dumpRate();
      const drain = Math.min(rate * 0.1, p.bucketFill);
      p.bucketFill -= drain;

      // ДОБАВЛЯЕМ МОНЕТЫ ЗА СБРОС В БОССА
      WORLD.coins += drain * 0.15 * coinMult;
      waterDirty = true;

      const mult = p.bucketType === 'salt' ? SALT_MULT : FRESH_MULT;
      const damage = drain * mult * BOSS_DAMAGE_MULT;

      if (b.currentLock < b.locks.length) {
        const lock = b.locks[b.currentLock];
        lock.hp = Math.max(0, lock.hp - damage);

        if (lock.hp <= 0) {
          lock.defeated = true;
          b.currentLock++;
          io.emit('bossLockDefeated', { id: lock.id });
          io.emit('bossUpdate', serializeBoss());

          if (b.currentLock >= b.locks.length) {
            b.active = false;
            WORLD.currentWater = 0;
            waterDirty = true;
            io.emit('bossDefeated');
          }
        } else {
          io.emit('bossUpdate', serializeBoss());
        }
      }

      if (p.bucketFill <= 0.01) { p.bucketFill = 0; p.bucketType = null; }
      io.to(id).emit('bucketState', buildBucketState(p));
      continue;
    }

    const zone = findMatchingDumpZone(p);
    if (!zone) continue;

    const rate = dumpRate();
    const drain = Math.min(rate * 0.1, p.bucketFill);
    p.bucketFill -= drain;

    // ДОБАВЛЯЕМ МОНЕТЫ ЗА СБРОС В ОБЫЧНУЮ ЗОНУ (за каждые 10 литров = 1 монета)
    WORLD.coins += drain * 0.1 * coinMult;
    waterDirty = true;

    if (!WORLD.boss || !WORLD.boss.active) {
      const mult = p.bucketType === 'salt' ? SALT_MULT : FRESH_MULT;
      WORLD.currentWater = Math.max(0, WORLD.currentWater - drain * mult);
    }

    if (p.bucketFill <= 0.01) { p.bucketFill = 0; p.bucketType = null; }
    io.to(id).emit('bucketState', buildBucketState(p));
  }
}, 100);

setInterval(() => {
  if (!waterDirty) return;
  waterDirty = false;
  const cap = bucketCapacity();
  const buckets = {};
  for (const [id, p] of Object.entries(WORLD.players)) {
    buckets[id] = p.bucketFill / cap;
  }
  io.emit('waterUpdate', {
    waterLevel: WORLD.currentWater / WORLD.totalWater,
    treasures: WORLD.treasures,
    playerBuckets: buckets,
    coins: Math.floor(WORLD.coins) // Отправляем монеты всем игрокам
  });
}, 150);

app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (req, res) => res.send('ok'));

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => {
  console.log(`Сервер запущен на http://localhost:${PORT}`);
});
