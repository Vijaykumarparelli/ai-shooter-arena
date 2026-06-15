import * as THREE from "three";

// ── Config ──────────────────────────────────────────────────────────────────
const ARENA_SIZE = 40;
const WALL_HEIGHT = 5;
const PLAYER_SPEED = 12;
const TURN_SPEED = 2.2;
const MAX_HEALTH = 100;
const SHOOT_COOLDOWN = 0.35;
const BULLET_SPEED = 55;
const BULLET_DAMAGE = 20;
const ENEMY_SPEED = 7;
const ENEMY_SHOOT_RANGE = 28;
const ENEMY_SHOOT_COOLDOWN = 0.9;
const MOUSE_SENSITIVITY = 0.002;

// ── State ───────────────────────────────────────────────────────────────────
const keys = {};
let gameRunning = false;
let pointerLocked = false;
let mouseDown = false;
let yaw = 0;
let pitch = 0;
let playerHealth = MAX_HEALTH;
let enemyHealth = MAX_HEALTH;
let playerShootTimer = 0;
let enemyShootTimer = 0;
let enemyDir = 1;
let enemyPatrolTarget = 0;

const bullets = [];
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);
scene.fog = new THREE.Fog(0x1a1a2e, 30, 70);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1.7, 15);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// ── Lighting ────────────────────────────────────────────────────────────────
const ambient = new THREE.AmbientLight(0x404060, 0.6);
scene.add(ambient);

const sun = new THREE.DirectionalLight(0xfff5e6, 1.2);
sun.position.set(15, 25, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 60;
sun.shadow.camera.left = -25;
sun.shadow.camera.right = 25;
sun.shadow.camera.top = 25;
sun.shadow.camera.bottom = -25;
scene.add(sun);

const fillLight = new THREE.PointLight(0x6688ff, 0.4, 50);
fillLight.position.set(-10, 8, -10);
scene.add(fillLight);

// ── Arena ───────────────────────────────────────────────────────────────────
const floorGeo = new THREE.PlaneGeometry(ARENA_SIZE, ARENA_SIZE);
const floorMat = new THREE.MeshStandardMaterial({
  color: 0x2a2a3e,
  roughness: 0.85,
  metalness: 0.1,
});
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// Grid lines on floor
const gridHelper = new THREE.GridHelper(ARENA_SIZE, 20, 0x444466, 0x333355);
gridHelper.position.y = 0.01;
scene.add(gridHelper);

const wallMat = new THREE.MeshStandardMaterial({
  color: 0x3d3d5c,
  roughness: 0.7,
  metalness: 0.2,
});
const half = ARENA_SIZE / 2;
const wallThickness = 1;

function createWall(w, h, d, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.isWall = true;
  scene.add(mesh);
  return mesh;
}

const walls = [
  createWall(ARENA_SIZE + wallThickness * 2, WALL_HEIGHT, wallThickness, 0, WALL_HEIGHT / 2, -half - wallThickness / 2),
  createWall(ARENA_SIZE + wallThickness * 2, WALL_HEIGHT, wallThickness, 0, WALL_HEIGHT / 2, half + wallThickness / 2),
  createWall(wallThickness, WALL_HEIGHT, ARENA_SIZE, -half - wallThickness / 2, WALL_HEIGHT / 2, 0),
  createWall(wallThickness, WALL_HEIGHT, ARENA_SIZE, half + wallThickness / 2, WALL_HEIGHT / 2, 0),
];

// Cover obstacles
const coverMat = new THREE.MeshStandardMaterial({ color: 0x4a4a6a, roughness: 0.6, metalness: 0.3 });
const covers = [];
function addCover(w, h, d, x, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), coverMat);
  mesh.position.set(x, h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.isWall = true;
  scene.add(mesh);
  covers.push(mesh);
  return mesh;
}

addCover(4, 2.5, 1.5, -8, -5);
addCover(4, 2.5, 1.5, 8, 5);
addCover(1.5, 2.5, 4, -5, 8);
addCover(1.5, 2.5, 4, 5, -8);
addCover(6, 1.8, 6, 0, 0);

// ── Enemy bot ───────────────────────────────────────────────────────────────
const enemyGroup = new THREE.Group();

const bodyGeo = new THREE.CapsuleGeometry(0.5, 1.2, 8, 16);
const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.5, metalness: 0.3 });
const enemyBody = new THREE.Mesh(bodyGeo, bodyMat);
enemyBody.position.y = 1.1;
enemyBody.castShadow = true;
enemyGroup.add(enemyBody);

const headGeo = new THREE.SphereGeometry(0.35, 16, 16);
const headMat = new THREE.MeshStandardMaterial({ color: 0xff6b6b, roughness: 0.4 });
const enemyHead = new THREE.Mesh(headGeo, headMat);
enemyHead.position.y = 2.1;
enemyHead.castShadow = true;
enemyGroup.add(enemyHead);

// Gun on enemy
const gunGeo = new THREE.BoxGeometry(0.15, 0.15, 0.8);
const gunMat = new THREE.MeshStandardMaterial({ color: 0x222233, metalness: 0.8, roughness: 0.3 });
const enemyGun = new THREE.Mesh(gunGeo, gunMat);
enemyGun.position.set(0.4, 1.5, 0.5);
enemyGroup.add(enemyGun);

enemyGroup.position.set(0, 0, -12);
scene.add(enemyGroup);

// ── Bullets ─────────────────────────────────────────────────────────────────
const bulletGeo = new THREE.SphereGeometry(0.12, 8, 8);
const playerBulletMat = new THREE.MeshBasicMaterial({ color: 0x44ff88 });
const enemyBulletMat = new THREE.MeshBasicMaterial({ color: 0xff4444 });

function spawnBullet(origin, direction, fromPlayer) {
  const mesh = new THREE.Mesh(bulletGeo, fromPlayer ? playerBulletMat : enemyBulletMat);
  mesh.position.copy(origin);
  scene.add(mesh);

  const glow = new THREE.PointLight(fromPlayer ? 0x44ff88 : 0xff4444, 0.6, 4);
  mesh.add(glow);

  bullets.push({
    mesh,
    velocity: direction.clone().normalize().multiplyScalar(BULLET_SPEED),
    fromPlayer,
    life: 2,
  });
}

// ── Muzzle flash ────────────────────────────────────────────────────────────
function flashMuzzle(position, color) {
  const flash = new THREE.PointLight(color, 3, 6);
  flash.position.copy(position);
  scene.add(flash);
  setTimeout(() => scene.remove(flash), 60);
}

// ── Collision helpers ─────────────────────────────────────────────────────────
const playerRadius = 0.5;
const enemyRadius = 0.6;

function getColliders() {
  return [...walls, ...covers];
}

function circleRectCollision(px, pz, radius, box) {
  const hw = box.geometry.parameters.width / 2;
  const hd = box.geometry.parameters.depth / 2;
  const closestX = THREE.MathUtils.clamp(px, box.position.x - hw, box.position.x + hw);
  const closestZ = THREE.MathUtils.clamp(pz, box.position.z - hd, box.position.z + hd);
  const dx = px - closestX;
  const dz = pz - closestZ;
  return dx * dx + dz * dz < radius * radius;
}

function canMoveTo(x, z, radius) {
  const margin = half - radius - 0.5;
  if (Math.abs(x) > margin || Math.abs(z) > margin) return false;
  for (const c of getColliders()) {
    if (circleRectCollision(x, z, radius, c)) return false;
  }
  return true;
}

function resolveMovement(pos, dx, dz, radius) {
  const newX = pos.x + dx;
  const newZ = pos.z + dz;
  if (canMoveTo(newX, newZ, radius)) {
    pos.x = newX;
    pos.z = newZ;
    return;
  }
  if (canMoveTo(newX, pos.z, radius)) pos.x = newX;
  if (canMoveTo(pos.x, newZ, radius)) pos.z = newZ;
}

// ── Camera rotation ─────────────────────────────────────────────────────────
function applyCameraRotation() {
  camera.rotation.order = "YXZ";
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;
}

// ── Shooting ────────────────────────────────────────────────────────────────
function playerShoot() {
  if (playerShootTimer > 0 || !gameRunning) return;
  playerShootTimer = SHOOT_COOLDOWN;

  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const origin = camera.position.clone().add(dir.clone().multiplyScalar(0.5));
  spawnBullet(origin, dir, true);

  const muzzlePos = origin.clone().add(dir.clone().multiplyScalar(0.3));
  flashMuzzle(muzzlePos, 0x44ff88);
}

function enemyShoot() {
  if (enemyShootTimer > 0 || !gameRunning) return;

  const toPlayer = new THREE.Vector3()
    .subVectors(camera.position, enemyGroup.position)
    .setY(0);
  const dist = toPlayer.length();
  if (dist > ENEMY_SHOOT_RANGE) return;

  enemyShootTimer = ENEMY_SHOOT_COOLDOWN;

  const dir = toPlayer.normalize();
  dir.y = (camera.position.y - 1.5) / dist * 0.3;
  dir.normalize();

  const origin = enemyGroup.position.clone();
  origin.y = 1.5;
  origin.add(dir.clone().multiplyScalar(0.8));
  spawnBullet(origin, dir, false);
  flashMuzzle(origin, 0xff4444);
}

// ── Enemy AI ────────────────────────────────────────────────────────────────
function updateEnemyAI(dt) {
  const toPlayer = new THREE.Vector3().subVectors(camera.position, enemyGroup.position);
  const dist = toPlayer.length();
  toPlayer.y = 0;
  toPlayer.normalize();

  // Face player
  const targetAngle = Math.atan2(toPlayer.x, toPlayer.z);
  let currentAngle = enemyGroup.rotation.y;
  let diff = targetAngle - currentAngle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  enemyGroup.rotation.y += diff * Math.min(1, dt * 4);

  // Movement: chase if far, strafe if close
  let moveDir = new THREE.Vector3();
  if (dist > 10) {
    moveDir.copy(toPlayer);
  } else if (dist < 6) {
    moveDir.copy(toPlayer).negate();
  } else {
    const strafe = new THREE.Vector3(-toPlayer.z, 0, toPlayer.x).multiplyScalar(enemyDir);
    moveDir.copy(strafe);
    enemyPatrolTarget += dt;
    if (enemyPatrolTarget > 2) {
      enemyPatrolTarget = 0;
      enemyDir *= -1;
    }
  }

  const speed = ENEMY_SPEED * dt;
  const newX = enemyGroup.position.x + moveDir.x * speed;
  const newZ = enemyGroup.position.z + moveDir.z * speed;
  resolveMovement(enemyGroup.position, newX - enemyGroup.position.x, newZ - enemyGroup.position.z, enemyRadius);

  // Shoot when facing player and in range
  if (dist < ENEMY_SHOOT_RANGE && Math.abs(diff) < 0.4) {
    enemyShoot();
  }
}

// ── Bullet update ───────────────────────────────────────────────────────────
function updateBullets(dt) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.life -= dt;
    b.mesh.position.addScaledVector(b.velocity, dt);

    if (b.life <= 0) {
      scene.remove(b.mesh);
      bullets.splice(i, 1);
      continue;
    }

    // Wall collision
    let hitWall = false;
    for (const c of getColliders()) {
      if (circleRectCollision(b.mesh.position.x, b.mesh.position.z, 0.1, c)) {
        hitWall = true;
        break;
      }
    }
    if (hitWall) {
      scene.remove(b.mesh);
      bullets.splice(i, 1);
      continue;
    }

    if (b.fromPlayer) {
      const dx = b.mesh.position.x - enemyGroup.position.x;
      const dz = b.mesh.position.z - enemyGroup.position.z;
      const dy = b.mesh.position.y - 1.5;
      if (dx * dx + dz * dz + dy * dy < enemyRadius * enemyRadius + 0.5) {
        enemyHealth = Math.max(0, enemyHealth - BULLET_DAMAGE);
        updateHealthUI();
        showHitMarker();
        scene.remove(b.mesh);
        bullets.splice(i, 1);
        if (enemyHealth <= 0) endGame(true);
      }
    } else {
      const dx = b.mesh.position.x - camera.position.x;
      const dz = b.mesh.position.z - camera.position.z;
      if (dx * dx + dz * dz < playerRadius * playerRadius + 0.3) {
        playerHealth = Math.max(0, playerHealth - BULLET_DAMAGE);
        updateHealthUI();
        scene.remove(b.mesh);
        bullets.splice(i, 1);
        if (playerHealth <= 0) endGame(false);
      }
    }
  }
}

// ── UI ──────────────────────────────────────────────────────────────────────
const overlay = document.getElementById("overlay");
const menu = document.getElementById("menu");
const gameOver = document.getElementById("game-over");
const hud = document.getElementById("hud");
const playerHealthBar = document.getElementById("player-health");
const enemyHealthBar = document.getElementById("enemy-health");
const hitMarker = document.getElementById("hit-marker");

function updateHealthUI() {
  playerHealthBar.style.width = `${(playerHealth / MAX_HEALTH) * 100}%`;
  enemyHealthBar.style.width = `${(enemyHealth / MAX_HEALTH) * 100}%`;
}

function showHitMarker() {
  hitMarker.classList.remove("hidden");
  setTimeout(() => hitMarker.classList.add("hidden"), 200);
}

function endGame(playerWon) {
  gameRunning = false;
  mouseDown = false;
  document.exitPointerLock();
  overlay.classList.remove("hidden");
  menu.classList.add("hidden");
  gameOver.classList.remove("hidden");
  document.getElementById("result-title").textContent = playerWon ? "You Win!" : "You Lose!";
  document.getElementById("result-message").textContent = playerWon
    ? "The bot has been eliminated."
    : "The bot got you. Try again!";
}

function resetGame() {
  playerHealth = MAX_HEALTH;
  enemyHealth = MAX_HEALTH;
  playerShootTimer = 0;
  enemyShootTimer = 0;
  enemyDir = 1;
  enemyPatrolTarget = 0;

  camera.position.set(0, 1.7, 15);
  yaw = 0;
  pitch = 0;
  applyCameraRotation();

  enemyGroup.position.set(0, 0, -12);
  enemyGroup.rotation.set(0, 0, 0);

  for (const b of bullets) scene.remove(b.mesh);
  bullets.length = 0;

  updateHealthUI();
  gameRunning = true;
}

function startGame() {
  overlay.classList.add("hidden");
  menu.classList.remove("hidden");
  gameOver.classList.add("hidden");
  hud.classList.remove("hidden");
  resetGame();
  renderer.domElement.requestPointerLock();
}

document.getElementById("start-btn").addEventListener("click", startGame);
document.getElementById("restart-btn").addEventListener("click", () => {
  gameOver.classList.add("hidden");
  menu.classList.remove("hidden");
  startGame();
});

// ── Input ───────────────────────────────────────────────────────────────────
renderer.domElement.addEventListener("click", () => {
  if (gameRunning && document.pointerLockElement !== renderer.domElement) {
    renderer.domElement.requestPointerLock();
  }
});

document.addEventListener("pointerlockchange", () => {
  pointerLocked = document.pointerLockElement === renderer.domElement;
  document.body.classList.toggle("pointer-locked", pointerLocked);
});

document.addEventListener("mousemove", (e) => {
  if (!pointerLocked || !gameRunning) return;
  yaw -= e.movementX * MOUSE_SENSITIVITY;
  pitch -= e.movementY * MOUSE_SENSITIVITY;
  pitch = THREE.MathUtils.clamp(pitch, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
  applyCameraRotation();
});

renderer.domElement.addEventListener("mousedown", (e) => {
  if (e.button !== 0 || !gameRunning) return;
  mouseDown = true;
  playerShoot();
});

window.addEventListener("mouseup", (e) => {
  if (e.button === 0) mouseDown = false;
});

window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "Space") {
    e.preventDefault();
    playerShoot();
  }
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "KeyW", "KeyA", "KeyS", "KeyD"].includes(e.code)) {
    e.preventDefault();
  }
});

window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

// ── Game loop ───────────────────────────────────────────────────────────────
const clock = new THREE.Clock();

function update(dt) {
  if (!gameRunning) return;

  if (playerShootTimer > 0) playerShootTimer -= dt;
  if (enemyShootTimer > 0) enemyShootTimer -= dt;

  if (mouseDown) playerShoot();

  // Player movement
  let forward = 0;
  let strafe = 0;
  if (keys["ArrowUp"] || keys["KeyW"]) forward += 1;
  if (keys["ArrowDown"] || keys["KeyS"]) forward -= 1;
  if (keys["KeyA"]) strafe -= 1;
  if (keys["KeyD"]) strafe += 1;
  if (keys["ArrowLeft"]) yaw += TURN_SPEED * dt;
  if (keys["ArrowRight"]) yaw -= TURN_SPEED * dt;
  applyCameraRotation();

  if (forward !== 0 || strafe !== 0) {
    const moveDir = new THREE.Vector3(strafe, 0, -forward);
    moveDir.applyQuaternion(camera.quaternion);
    moveDir.y = 0;
    moveDir.normalize();
    const dx = moveDir.x * PLAYER_SPEED * dt;
    const dz = moveDir.z * PLAYER_SPEED * dt;
    resolveMovement(camera.position, dx, dz, playerRadius);
  }

  camera.position.y = 1.7;

  updateEnemyAI(dt);
  updateBullets(dt);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
