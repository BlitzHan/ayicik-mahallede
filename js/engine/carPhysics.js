// Arcade araba sürüş fiziği: direksiyon, gaz, fren/geri, turbo, çarpışma ve mantar zıplaması.
import { groundHeightAt } from './physics.js';

import {FEEL} from './surfaces.js';

export const CAR_TUNING = {
  radius: 0.72,
  height: 1.45,
  step: 0.50,
  gravity: -25,
  fallMax: -22,
  reverseMax: 5.5,
  brakeDecel: 26,
  coastDecel: 9,
};

export function createCarBody(x, y, z, yaw = Math.PI) {
  return {
    pos: { x, y, z },
    yaw,
    speed: 0,
    vy: 0,
    steer: 0,
    wheelSpin: 0,
    grounded: false,
    groundCollider: null,
    landed: false,
    bounced: false,
    boostTimer: 0,
    boostCd: 0,
    boostStarted: false,
    brakingHard: false,
    hitSmash: null,
    throttle: 0,
  };
}

const top = c => (c.type === 'cyl' ? c.y1 : c.max.y);
const bottom = c => (c.type === 'cyl' ? c.y0 : c.min.y);

function overlapsXZ(c, x, z, r) {
  if (c.type === 'cyl') {
    const dx = x - c.x, dz = z - c.z;
    return dx * dx + dz * dz < (c.r + r) * (c.r + r);
  }
  return x + r > c.min.x && x - r < c.max.x && z + r > c.min.z && z - r < c.max.z;
}

function pushOutCar(c, p, r) {
  if (c.type === 'cyl') {
    const dx = p.x - c.x, dz = p.z - c.z;
    const d = Math.hypot(dx, dz) || 0.0001;
    const need = c.r + r;
    if (d < need) {
      const nx = dx / d, nz = dz / d;
      p.x = c.x + nx * need;
      p.z = c.z + nz * need;
      return { nx, nz };
    }
    return null;
  }
  const cx = Math.max(c.min.x, Math.min(p.x, c.max.x));
  const cz = Math.max(c.min.z, Math.min(p.z, c.max.z));
  const dx = p.x - cx, dz = p.z - cz;
  const d = Math.hypot(dx, dz);
  if (d > 0.0001) {
    if (d < r) {
      const nx = dx / d, nz = dz / d;
      p.x = cx + nx * r;
      p.z = cz + nz * r;
      return { nx, nz };
    }
    return null;
  }
  const ex = [p.x - c.min.x + r, c.max.x - p.x + r, p.z - c.min.z + r, c.max.z - p.z + r];
  const i = ex.indexOf(Math.min(...ex));
  if (i === 0) { p.x = c.min.x - r; return { nx: -1, nz: 0 }; }
  if (i === 1) { p.x = c.max.x + r; return { nx: 1, nz: 0 }; }
  if (i === 2) { p.z = c.min.z - r; return { nx: 0, nz: -1 }; }
  p.z = c.max.z + r;
  return { nx: 0, nz: 1 };
}

export function stepCar(car, carInput, stats, colliders, dt) {
  const T = CAR_TUNING;
  car.landed = false;
  car.bounced = false;
  car.boostStarted = false;
  car.brakingHard = false;
  car.hitSmash = null;

  // Hareketli platformu izle (vapur)
  if (car.grounded && car.groundCollider?.delta) {
    car.pos.x += car.groundCollider.delta.x;
    car.pos.y += car.groundCollider.delta.y;
    car.pos.z += car.groundCollider.delta.z;
  }

  // Direksiyon yumuşatma
  const feel = FEEL[car.surface] || FEEL.asfalt;
  const targetSteer = Math.max(-1, Math.min(1, carInput.steer || 0));
  car.steer += (targetSteer - car.steer) * (1-Math.exp(-dt * 16 * feel.grip));

  // Turbo
  car.boostCd = Math.max(0, car.boostCd - dt);
  if (carInput.boostPressed && !carInput.brake && car.boostCd <= 0) {
    car.boostTimer = 0.75;
    car.boostCd = 1.6;
    car.boostStarted = true;
    car.speed = Math.max(car.speed, stats.maxSpeed * 1.25);
    if (car.grounded) {
      car.vy = 4.6;
      car.grounded = false;
    }
  }
  if (car.boostTimer > 0) car.boostTimer = Math.max(0, car.boostTimer - dt);

  const boosting = car.boostTimer > 0;
  const maxFwd = stats.maxSpeed * (boosting ? 1.38 : feel.top);
  const brake = !!carInput.brake;
  const gas = !!carInput.gas && !brake;
  if (!brake) car.reverseWait = 0;
  car.throttle = gas ? 1 : brake ? -1 : 0;

  if (gas) {
    const accel = stats.accel * (boosting ? 1.6 : feel.accel);
    // Zemin geçişinde ve turbo biterken hız bir karede kesilmesin.
    car.speed = car.speed > maxFwd ? Math.max(maxFwd,car.speed - feel.brake * 11 * dt)
      : Math.min(maxFwd, car.speed + accel * dt);
  } else if (brake) {
    if (car.speed > 0.4) {
      if (car.speed > 5.0) car.brakingHard = true;
      car.speed = Math.max(0, car.speed - T.brakeDecel * feel.brake * dt);
      car.reverseWait = .18;
    } else if (car.reverseWait > 0) {
      car.speed = 0;
      car.reverseWait -= dt;
    } else {
      car.speed = Math.max(-T.reverseMax, car.speed - stats.accel * feel.accel * 0.75 * dt);
    }
  } else {
    if (car.speed > 0) car.speed = Math.max(0, car.speed - T.coastDecel * feel.brake * dt);
    else if (car.speed < 0) car.speed = Math.min(0, car.speed + T.coastDecel * feel.brake * dt);
  }

  // Direksiyon yön değişimi (sağa dönüş steer > 0 => ileri giderken yaw azalır)
  const absSp = Math.abs(car.speed);
  if (absSp > 0.18 || (gas && Math.abs(car.steer) > 0.05)) {
    const dir = car.speed >= -0.05 ? 1 : -1;
    const factor = gas ? Math.max(0.35, Math.min(1, absSp / 2.6)) : Math.min(1, absSp / 2.6);
    const control = 1 - .22 * Math.min(1,absSp/stats.maxSpeed)**2;
    car.yaw -= car.steer * stats.turnRate * dir * factor * dt * feel.grip * control;
  }

  // Yatay hareket
  const fwdX = Math.sin(car.yaw);
  const fwdZ = Math.cos(car.yaw);
  car.pos.x += fwdX * car.speed * dt;
  car.pos.z += fwdZ * car.speed * dt;

  // Çarpışma çözümü
  const r = T.radius;
  const feet0 = car.pos.y;
  for (let pass = 0; pass < 2; pass++) {
    for (const c of colliders) {
      if (c.disabled || c.solid === false || c.carSelf === true) continue;
      const t = top(c), bt = bottom(c);
      if (t - car.pos.y <= T.step && car.vy <= 0.5) continue;
      if (t <= car.pos.y + 0.02) continue;
      if (bt >= car.pos.y + T.height) continue;
      if (!overlapsXZ(c, car.pos.x, car.pos.z, r)) continue;

      if (c.smash && absSp > 2.2) {
        car.hitSmash = c;
        continue;
      }
      const norm = pushOutCar(c, car.pos, r);
      if (norm) {
        if (c.smash) car.hitSmash = c;
        // Kafa kafaya çarpma şiddetine göre hızı yumuşak azalt, köprü korkuluğunda kaymaya izin ver
        const vx = fwdX * car.speed, vz = fwdZ * car.speed;
        const into = -(vx * norm.nx + vz * norm.nz);
        if (into > 0 && absSp > 0.01) {
          const factor = Math.max(0.25, 1 - (into / absSp) * 0.72);
          car.speed *= factor;
        }
      }
    }
  }

  // Dikey fizik
  car.vy = Math.max(T.fallMax, car.vy + T.gravity * dt);
  const wasGrounded = car.grounded;
  car.pos.y += car.vy * dt;
  car.grounded = false;
  car.groundCollider = null;

  if (car.vy <= 0) {
    const g = groundHeightAt(colliders, car.pos.x, car.pos.z, Math.max(feet0, car.pos.y) + T.step, r);
    if (g.collider && car.pos.y <= g.y + 0.02) {
      if (g.collider.bounce) {
        car.pos.y = g.y;
        car.vy = g.collider.bounce * stats.bounceMul;
        car.bounced = true;
      } else {
        car.pos.y = g.y;
        car.vy = 0;
        car.grounded = true;
        car.groundCollider = g.collider;
        if (!wasGrounded) car.landed = true;
      }
    } else if (wasGrounded && g.collider && car.pos.y - g.y < 0.25) {
      car.pos.y = g.y;
      car.vy = 0;
      car.grounded = true;
      car.groundCollider = g.collider;
    }
  }

  car.wheelSpin += (car.speed * dt) / Math.max(0.2, stats.wheelRadius);
  return car;
}
