import { reservedForCircuit } from "./circuit.js";
import * as C from "cannon-es";
import * as T from "three";
import { props, walls, tracks } from "./town.js";

export function dynamics(car, hit) {
  const world = new C.World({
    gravity: new C.Vec3(0, -19, 0),
    allowSleep: true,
  });
  world.broadphase = new C.SAPBroadphase(world);
  world.defaultContactMaterial.friction = 0.54;
  world.defaultContactMaterial.restitution = 0.22;
  world.solver.iterations = 6;
  function block(x, y, z, w, h, d) {
    const b = new C.Body({
      position: new C.Vec3(x, y, z),
      shape: new C.Box(new C.Vec3(w / 2, h / 2, d / 2)),
    });
    world.addBody(b);
    return b;
  }
  const ground = new C.Body({ shape: new C.Plane() });
  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(ground);
  for (const { x, z, w, d, yaw } of walls)
    block(
      x,
      w > 4 && d > 1 ? 3 : w > 4 ? 1.05 : 0.64,
      z,
      w * 2,
      w > 4 && d > 1 ? 6 : w > 4 ? 2.1 : 1.28,
      d * 2,
    ).quaternion.setFromEuler(0, yaw, 0);
  for (const { x, z, dir, rise } of tracks) {
    const b = block(
      x,
      rise / 2 - 0.16,
      z + dir * 4,
      7,
      0.4,
      Math.hypot(8, rise),
    );
    b.quaternion.setFromEuler(-dir * Math.atan(rise / 8), 0, 0);
  }
  const player = block(0, 1, 0, 2.18, 1.65, 3.8);
  player.type = C.Body.KINEMATIC;
  const moving = new Set();
  const transform = new T.Matrix4(),
    local = new T.Matrix4(),
    rotation = new T.Quaternion();
  function sync(p) {
    const b = p.body,
      q = b.position;
    transform
      .makeRotationFromQuaternion(rotation.copy(b.quaternion))
      .setPosition(q.x, q.y, q.z);
    for (const { mesh, i, m } of p.parts) {
      mesh.setMatrixAt(i, local.multiplyMatrices(transform, m));
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (p.mesh) {
      p.mesh.quaternion.copy(b.quaternion);
      p.mesh.position.set(0, -p.h / 2, 0).applyQuaternion(p.mesh.quaternion);
      p.mesh.position.x += q.x;
      p.mesh.position.y += q.y;
      p.mesh.position.z += q.z;
    }
    const width = p.kind === "tree" ? p.h : p.w * 2;
    p.shadowMesh.setMatrixAt(
      p.shadow,
      local
        .makeScale(width, 1, width * 0.77)
        .setPosition(q.x, q.y < 0 ? -30 : 0.115, q.z),
    );
    p.shadowMesh.instanceMatrix.needsUpdate = true;
  }
  function restore(p, x, z) {
    const b = p.body;
    b.position.set(x, p.h / 2 + 0.065, z);
    b.quaternion.setFromEuler(0, p.angle || 0, 0);
    b.velocity.setZero();
    b.angularVelocity.setZero();
    b.force.setZero();
    b.torque.setZero();
    b.aabbNeedsUpdate = true;
    b.sleep();
    moving.delete(p);
    sync(p);
  }
  for (const p of props) {
    const b = (p.body = new C.Body({
      mass: p.mass,
      angularDamping: p.kind === "pin" ? 0.1 : 0.29,
      linearDamping: p.kind === "ball" ? 0.095 : 0.22,
      sleepSpeedLimit: 0.33,
      sleepTimeLimit: 0.48,
    }));
    if (p.kind === "ball") b.addShape(new C.Sphere(1));
    else if (p.kind === "pin") {
      // A narrow foot lets even a glancing hit tip the wider body.
      b.addShape(
        new C.Box(new C.Vec3(0.26, 0.17, 0.26)),
        new C.Vec3(0, 0.17 - p.h / 2, 0),
      );
      b.addShape(new C.Sphere(0.56), new C.Vec3(0, -0.415, 0));
      b.addShape(new C.Sphere(0.38), new C.Vec3(0, 0.835, 0));
    } else b.addShape(new C.Box(new C.Vec3(p.w / 2, p.h / 2, p.d / 2)));
    if (p.kind === "tree")
      b.addShape(new C.Sphere(0.21 * p.h), new C.Vec3(0, p.h * 0.19, 0));
    b.addEventListener("wakeup", () => moving.add(p));
    b.addEventListener("sleep", () => {
      moving.delete(p);
      sync(p);
    });
    world.addBody(b);
  }
  // Reuse a fixed pool of trees as the car crosses the surrounding countryside.
  let lastX, lastZ;
  function stream() {
    const cx = Math.round(car.position.x / 24),
      cz = Math.round(car.position.z / 24);
    if (cx === lastX && cz === lastZ) return;
    lastX = cx;
    lastZ = cz;
    for (const p of props) {
      if (p.slot === undefined) continue;
      const wrap = (slot, center) =>
        center + ((((slot - center + 4) % 9) + 9) % 9) - 4;
      const x = wrap(p.slot % 9, cx),
        z = wrap(Math.floor(p.slot / 9), cz);
      if (x === p.cx && z === p.cz) continue;
      p.cx = x;
      p.cz = z;
      let seed =
        (Math.imul(x, 73856093) ^
          Math.imul(z, 19349663) ^
          Math.imul(p.index + 1, 83492791)) >>>
        0;
      const random = () =>
        (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      const px = x * 24 + random() * 22 - 11,
        pz = z * 24 + random() * 22 - 11;
      const hide =
        reservedForCircuit(px, pz) ||
        (Math.abs(px) < 62 && Math.abs(pz) < 58) ||
        (Math.abs(px) < 26 && pz > 30 && pz < 89);
      p.decorate(px, pz, random, hide);
      restore(p, px, pz);
      if (hide) {
        world.removeBody(p.body);
        p.body.position.y = -30;
        sync(p);
      } else if (!p.body.world) world.addBody(p.body);
    }
  }
  function reset() {
    for (const p of props) {
      if (p.slot === undefined) restore(p, p.x, p.z);
      else p.cx = undefined;
    }
    lastX = undefined;
    stream();
  }
  function step(dt, angle, previous) {
    if (!dt) return;
    stream();
    const q = car.position;
    player.position.set(previous.x, previous.y + 0.8, previous.z);
    player.quaternion.setFromEuler(0, angle, 0);
    player.aabbNeedsUpdate = true;
    player.velocity.set(
      (q.x - previous.x) / dt,
      (q.y - previous.y) / dt,
      (q.z - previous.z) / dt,
    );
    for (const p of props) {
      const b = p.body;
      if (!b.world || b.sleepState !== C.Body.SLEEPING) continue;
      const dx = b.position.x - q.x,
        dz = b.position.z - q.z;
      if (dx * dx + dz * dz > 14 || q.y > b.position.y + p.h / 2) continue;
      const side = dx * Math.cos(angle) - dz * Math.sin(angle);
      const forward = dx * Math.sin(angle) + dz * Math.cos(angle);
      if (
        Math.abs(side) > 1.11 + p.w * 0.5 ||
        Math.abs(forward) > 1.95 + p.d * 0.5
      )
        continue;
      const speed = player.velocity.length();
      if (speed < 0.01) continue;
      b.wakeUp();
      if (p.kind === "ball") {
        // Launch along the car's path and match spin to rolling speed.
        const boost = Math.min(36, 12 + speed * 1.35) / speed;
        const vx = player.velocity.x * boost,
          vz = player.velocity.z * boost;
        b.velocity.set(vx, 0.6, vz);
        b.angularVelocity.set(vz, 0, -vx);
        hit(speed);
      } else if (p.kind === "pin") {
        const kick = Math.min(12, 4 + speed) / speed;
        const vx = player.velocity.x * kick,
          vz = player.velocity.z * kick;
        b.velocity.set(vx, 2, vz);
        b.angularVelocity.set(vz, side * 2, -vx);
        hit(speed);
      } else if (speed > 1.8) {
        const kick = Math.min(1, 7 / speed);
        b.velocity.set(
          player.velocity.x * kick * 0.65,
          Math.min(5, speed * 0.26),
          player.velocity.z * kick * 0.65,
        );
        b.angularVelocity.set(
          player.velocity.z * kick * 0.65,
          side * 2,
          -player.velocity.x * kick * 0.65,
        );
        hit(speed);
      }
    }
    world.step(dt);
  }
  function rack() {
    for (const p of props)
      if (p.kind === "pin" || p.kind === "ball") restore(p, p.x, p.z);
  }
  return {
    reset,
    rack,
    step,
    active: () => moving.size > 0,
    draw() {
      stream();
      for (const p of moving) sync(p);
    },
  };
}
