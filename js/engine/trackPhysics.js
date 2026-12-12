// Pist sürüş fiziği: spline projeksiyonu, yumuşak kenar bariyeri, boost pedi, rampa ve kutu kırma.
import { CAR_TUNING } from './carPhysics.js';

export function stepTrackCar(car, carInput, stats, track, dt) {
  const T = CAR_TUNING;
  car.landed = false;
  car.bounced = false;
  car.boostStarted = false;
  car.brakingHard = false;
  car.hitSmash = null;
  car.padBoosted = false;
  car.ramped = false;
  car.hitWall = false;
  car.hitCrate = null;

  // Direksiyon yumuşatma
  const targetSteer = Math.max(-1, Math.min(1, carInput.steer || 0));
  car.steer += (targetSteer - car.steer) * Math.min(1, dt * 14);

  // Manuel turbo
  car.boostCd = Math.max(0, car.boostCd - dt);
  if (carInput.boostPressed && car.boostCd <= 0) {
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
  const maxFwd = stats.maxSpeed * (boosting ? 1.42 : 1);
  const gas = !!carInput.gas;
  const brake = !!carInput.brake;
  car.throttle = gas ? 1 : brake ? -1 : 0;

  if (gas) {
    const accel = stats.accel * (boosting ? 1.65 : 1);
    car.speed = Math.min(maxFwd, car.speed + accel * dt);
  } else if (brake) {
    if (car.speed > 0.4) {
      if (car.speed > 5.0) car.brakingHard = true;
      car.speed = Math.max(0, car.speed - T.brakeDecel * dt);
    } else {
      car.speed = Math.max(-T.reverseMax, car.speed - stats.accel * 0.75 * dt);
    }
  } else {
    if (car.speed > 0) car.speed = Math.max(0, car.speed - T.coastDecel * dt);
    else if (car.speed < 0) car.speed = Math.min(0, car.speed + T.coastDecel * dt);
  }

  // Direksiyon dönüşü
  const absSp = Math.abs(car.speed);
  if (absSp > 0.18 || (gas && Math.abs(car.steer) > 0.05)) {
    const dir = car.speed >= -0.05 ? 1 : -1;
    const factor = gas ? Math.max(0.35, Math.min(1, absSp / 2.6)) : Math.min(1, absSp / 2.6);
    car.yaw -= car.steer * stats.turnRate * dir * factor * dt;
  }

  // Minik sürücüler için viraj desteği: gazı tut, direksiyona dokununca kontrol sende.
  // Yol üzerindeki bir sonraki örneklere bak; tekrar bırakıldığında ortala.
  if (carInput.assist && car.speed > .25 && !brake && Math.abs(targetSteer)<.10) {
    const here = track.projectXZ(car.pos.x,car.pos.z);
    const count=track.points.length;
    const ahead=track.points[(Math.floor(here.u*count)+3)%count];
    const aim=Math.atan2(ahead.x-car.pos.x,ahead.z-car.pos.z);
    const diff=Math.atan2(Math.sin(aim-car.yaw),Math.cos(aim-car.yaw));
    car.yaw += diff*(1-Math.exp(-8*dt));
    car.steer += Math.max(-1,Math.min(1,-diff*1.7))*Math.min(1,dt*10);
  }
  // Yatay ilerleme
  let fwdX = Math.sin(car.yaw);
  let fwdZ = Math.cos(car.yaw);
  car.pos.x += fwdX * car.speed * dt;
  car.pos.z += fwdZ * car.speed * dt;

  // Pist eğrisine projeksiyon & yumuşak kenar bariyeri
  let proj = track.projectXZ(car.pos.x, car.pos.z);
  const maxLat = track.halfWidth - 0.78;
  if (Math.abs(proj.lateral) > maxLat) {
    const s = Math.sign(proj.lateral);
    car.pos.x = proj.x + proj.right.x * s * maxLat;
    car.pos.z = proj.z + proj.right.z * s * maxLat;
    car.hitWall = true;

    // Aracı yol yönüne nazikçe kaydır (takılma yok!)
    const dotF = fwdX * proj.tangent.x + fwdZ * proj.tangent.z;
    const targetSign = dotF >= -0.2 ? 1 : -1;
    const targetYaw = Math.atan2(proj.tangent.x * targetSign, proj.tangent.z * targetSign);
    const dy = Math.atan2(Math.sin(targetYaw - car.yaw), Math.cos(targetYaw - car.yaw));
    car.yaw += dy * Math.min(1, dt * 8);
    car.speed *= Math.max(0.82, 1 - dt * 1.4);
    proj = track.projectXZ(car.pos.x, car.pos.z);
  }

  // Hızlandırıcı pedler
  for (const pad of track.boostPads) {
    if (pad.cooldown > 0) pad.cooldown = Math.max(0, pad.cooldown - dt);
    if (car.grounded && pad.cooldown <= 0 && Math.hypot(car.pos.x - pad.x, car.pos.z - pad.z) < pad.radius) {
      pad.cooldown = 1.2;
      car.boostTimer = Math.max(car.boostTimer, 0.9);
      car.speed = Math.max(car.speed, stats.maxSpeed * 1.45);
      car.padBoosted = true;
    }
  }

  // Atlayış rampaları
  for (const ramp of track.ramps) {
    if (ramp.cooldown > 0) ramp.cooldown = Math.max(0, ramp.cooldown - dt);
    if (car.grounded && car.speed > 3.5 && ramp.cooldown <= 0 && Math.hypot(car.pos.x - ramp.x, car.pos.z - ramp.z) < ramp.radius) {
      ramp.cooldown = 1.0;
      car.vy = ramp.power * stats.bounceMul;
      car.grounded = false;
      car.ramped = true;
    }
  }

  // Kırılabilir pist kutuları
  for (const cr of track.crates) {
    if (cr.broken) continue;
    if (Math.hypot(car.pos.x - cr.x, car.pos.z - cr.z) < cr.radius + 0.75 && Math.abs(car.pos.y - cr.y) < 1.8) {
      car.hitCrate = cr;
      break;
    }
  }

  // Dikey fizik & yokuş yapışması
  car.vy = Math.max(T.fallMax, car.vy + T.gravity * dt);
  const wasGrounded = car.grounded;
  car.pos.y += car.vy * dt;
  car.grounded = false;

  if (car.vy <= 0 && car.pos.y <= proj.y + (wasGrounded ? 0.65 : 0.04)) {
    car.pos.y = proj.y;
    car.vy = 0;
    car.grounded = true;
    if (!wasGrounded) car.landed = true;
  }

  // Aracın yokuş eğimi (ileri gidiş yönüne göre)
  fwdX = Math.sin(car.yaw);
  fwdZ = Math.cos(car.yaw);
  const alongDir = fwdX * proj.tangent.x + fwdZ * proj.tangent.z;
  const targetPitch = car.grounded ? Math.atan(proj.slope) * alongDir : Math.max(-0.35, Math.min(0.35, car.vy * 0.025));
  car.roadPitch = (car.roadPitch || 0) + (targetPitch - (car.roadPitch || 0)) * Math.min(1, dt * 10);

  car.wheelSpin += (car.speed * dt) / Math.max(0.2, stats.wheelRadius);
  return proj;
}
