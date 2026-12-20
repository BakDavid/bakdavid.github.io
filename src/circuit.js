import * as T from "three";

// Arc length is shared by the road, opponent, lap progress and minimap.
const path = [
  [110, 20],
  [110, -24],
  [116, -69],
  [147, -93],
  [191, -91],
  [222, -62],
  [252, -93],
  [294, -87],
  [311, -53],
  [287, -26],
  [236, -27],
  [216, -6],
  [244, 14],
  [299, 19],
  [312, 48],
  [289, 83],
  [237, 95],
  [206, 79],
  [193, 39],
  [168, 36],
  [152, 81],
  [121, 87],
  [106, 62],
  [110, 42],
];
const curve = new T.CatmullRomCurve3(
  path.map(([x, z]) => new T.Vector3(x, 0, z)),
  true,
);
curve.arcLengthDivisions = 3000;
export const length = curve.getLength();
const n = Math.ceil(length);
const line = curve.getSpacedPoints(n);
const wrap = (i) => ((i % n) + n) % n;
export function sample(d, offset = 0) {
  const f = (d * n) / length,
    k = Math.floor(f),
    p = line[wrap(k)],
    q = line[wrap(k + 1)];
  const a = line[wrap(k - 2)],
    b = line[wrap(k + 3)],
    yaw = Math.atan2(a.x - b.x, a.z - b.z);
  return {
    x: p.x + (q.x - p.x) * (f - k) + Math.cos(yaw) * offset,
    z: p.z + (q.z - p.z) * (f - k) - Math.sin(yaw) * offset,
    yaw,
  };
}
export function project(p, at) {
  let best = Infinity,
    distance = at;
  const i = Math.round((at * n) / length);
  for (let k = i - 4; k <= i + 4; k++) {
    const a = line[wrap(k)],
      b = line[wrap(k + 1)],
      dx = b.x - a.x,
      dz = b.z - a.z;
    const f = T.MathUtils.clamp(
      ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz),
      0,
      1,
    );
    const dist = (a.x + dx * f - p.x) ** 2 + (a.z + dz * f - p.z) ** 2;
    if (dist < best) {
      best = dist;
      distance = ((k + f) * length) / n;
    }
  }
  return distance;
}
// The access road joins the town loop and enters just behind the grid.
export const accessRoad = new T.CatmullRomCurve3(
  [
    [40, 6],
    [51, 9],
    [64, 22],
    [79, 25],
    [94, 36],
    [105, 36],
  ].map(([x, z]) => new T.Vector3(x, 0, z)),
);
export const accessPoints = accessRoad.getSpacedPoints(104);
export function onApproach(x, z, margin = 0) {
  return (
    x > 32 &&
    x < 113 &&
    z > -2 &&
    z < 45 &&
    accessPoints.some(
      (p) => (p.x - x) ** 2 + (p.z - z) ** 2 < (4.15 + margin) ** 2,
    )
  );
}
export function reservedForCircuit(x, z) {
  if (onApproach(x, z, 3.8)) return true;
  if (x < 72 || x > 340 || Math.abs(z) > 117) return false;
  return (
    (x < 135 && x > 85 && z > -39 && z < 48) ||
    (x > 260 && z > 73) ||
    (x > 232 && x < 304 && z > -20 && z < 9) ||
    line.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 105)
  );
}
export function buildCircuit(scene, { box, cyl, wall, pond, rand }) {
  const white = 0xfffcf1,
    red = 0xe92c39,
    navy = 0x20324c,
    yellow = 0xffc42b,
    blue = 0x188ee9;
  const root = new T.Group();
  scene.add(root);
  scene.userData.circuit = root;
  // Continuous ribbons keep the racing surface smooth at the hairpins.
  function strip(inner, outer, y, color) {
    const verts = [],
      indices = [],
      colors = [];
    for (let i = 0; i < n; i++) {
      const a = sample((i * length) / n, inner),
        b = sample((i * length) / n, outer);
      const c = sample(((i + 1) * length) / n, inner),
        d = sample(((i + 1) * length) / n, outer);
      const tint = new T.Color(typeof color === "function" ? color(i) : color);
      for (const p of [a, b, c, d]) {
        verts.push(p.x, y, p.z);
        colors.push(tint.r, tint.g, tint.b);
      }
      const k = i * 4;
      indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true }),
    );
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  strip(-7.5, 7.5, 0, 0x535e70);
  for (let side of [-1, 1]) {
    strip(side * 6.7, side * 6.95, 0.016, white);
    strip(side * 7.5, side * 8.46, 0.025, (i) =>
      Math.floor(i / 2) % 2 ? red : white,
    );
  }
  for (let d = 15; d < length - 15; d += 16) {
    for (let side of [-1, 1]) {
      const p = sample(d, side * 0.86);
      box(yellow, p.x, 0.03, p.z, 2.25, 0.025, 0.32, p.yaw - side * 0.62);
    }
  }
  // Starting grid, timing gantry and marshal lights.
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 2; j++)
      box(
        (i + j) % 2 ? white : navy,
        103.625 + i * 0.85,
        0.045,
        20 + j * 0.85,
        0.85,
        0.025,
        0.85,
      );
  for (let a of [-1, 1]) {
    box(navy, 110 + a * 8.8, 3.8, 20, 0.62, 7.6, 0.64);
    wall(110 + a * 8.8, 20, 0.62, 0.64);
    for (let k = 0; k < 4; k++) {
      const z = 24 + k * 6;
      box(white, 110 + a * 3, 0.033, z, 3.4, 0.022, 0.18);
      for (let b of [-1, 1])
        box(white, 110 + a * 3 + b * 1.6, 0.032, z + 0.54, 0.18, 0.02, 1.05);
    }
  }
  box(navy, 110, 7.3, 20, 18.3, 1.55, 1.24);
  for (let i = 0; i < 24; i++)
    for (let j = 0; j < 2; j++) {
      if (i >= 8 && i < 16) continue;
      box(
        (i + j) % 2 ? white : navy,
        101.95 + i * 0.7,
        6.98 + j * 0.69,
        20.64,
        0.7,
        0.69,
        0.08,
      );
    }
  const lights = [];
  for (let j = -1; j <= 1; j++) {
    const lamp = new T.Mesh(
      new T.SphereGeometry(0.54, 10, 8),
      new T.MeshBasicMaterial({ color: red }),
    );
    lamp.position.set(110 + j * 1.62, 7.32, 20.75);
    root.add(lamp);
    lights.push(lamp);
  }
  scene.userData.lights = lights;
  const fans = [];
  function stand(x, z, sign, rows, count) {
    const shirts = [red, blue, white, yellow, 0x9256e8, 0x0eb67d];
    wall(x + sign * rows * 0.8, z, 1.6 * rows, count * 1.42);
    for (let r = 0; r < rows; r++) {
      const sx = x + sign * (r + 0.5) * 1.6,
        h = 0.64 + r * 0.96;
      box(0xc9d2dd, sx, h / 2, z, 1.61, h, count * 1.42);
      for (let i = 0; i < count; i++) {
        if (i % 9 === 8 || rand() < 0.08) continue;
        const sz = z + (i - count / 2 + 0.5) * 1.42,
          shirt = shirts[Math.floor(rand() * shirts.length)],
          lift = rand() * 0.28;
        fans.push({
          sx,
          sz,
          h,
          shirt,
          lift,
          i,
          sign,
          phase: rand() * Math.PI * 2,
        });
      }
    }
    for (let a of [-1, 1])
      box(
        navy,
        x + sign * rows * 1.6,
        (rows + 3.2) / 2,
        z + a * count * 0.686,
        0.35,
        rows + 3.2,
        0.35,
      );
    box(
      blue,
      x + sign * (rows * 1.6 - 0.42),
      rows + 3.2,
      z,
      2.4,
      0.36,
      count * 1.46,
    );
  }
  stand(99, 13, -1, 5, 21);
  stand(99, -20, -1, 4, 16);
  stand(323, 46, 1, 4, 14);
  stand(205, -6, -1, 4, 12);
  scene.userData.cheer = makeCrowd(root, fans, rand);
  function pits(x, z, accent, levels) {
    wall(x, z, 10, 21);
    box(white, x, 1.8, z, 10, 3.6, 21);
    for (let s of [-1, 1]) {
      box(navy, x + s * 2.35, 1.48, z + 10.53, 4.08, 2.96, 0.14);
      for (let i = 0; i < 5; i++)
        box(
          0x697e95,
          x + s * 2.35,
          0.38 + i * 0.48,
          z + 10.62,
          3.74,
          0.34,
          0.1,
        );
      box(accent, x + s * 2.35, 2.94, z + 10.66, 4.09, 0.39, 0.2);
    }
    for (let j = -2; j <= 2; j++) {
      box(navy, x - 5.01, 1.5, z + j * 4, 0.14, 3, 3.45);
      box(accent, x - 5.12, 2.94, z + j * 4, 0.22, 0.43, 3.45);
      for (let k = 0; k < 4; k++)
        box(0x758594, x - 5.1, 0.4 + k * 0.55, z + j * 4, 0.06, 0.12, 3.2);
    }
    for (let i = 0; i < levels; i++) {
      const h = 3.65 + i * 2.7;
      box(white, x, h, z, 11.4, 0.42, 22);
      box(0x287596, x, h + 1.3, z, 9.7, 2.38, 20.7);
      for (let k = -4; k <= 4; k++)
        box(navy, x - 4.9, h + 1.3, z + k * 2.25, 0.2, 2.4, 0.12);
      box(0x68c9e2, x, h + 1.89, z, 9.8, 0.52, 20.8);
    }
    const h = 3.65 + levels * 2.7;
    box(accent, x, h, z, 11.4, 0.7, 22);
    for (let j of [-3, 3]) {
      box(white, x + 1, h + 0.81, z + j, 3, 0.94, 3);
      for (let k = -1; k <= 1; k++)
        box(navy, x + 1 + k * 0.7, h + 1.3, z + j, 0.42, 0.04, 2.33);
    }
    for (let j = -1; j <= 1; j++) {
      cyl(navy, x - 4, h + 1.85, z + j * 7, 0.1, 3.6, 0.1);
      box(j ? yellow : white, x - 3, h + 3, z + j * 7, 2.16, 1.32, 0.1);
    }
  }
  pits(127, 14, red, 1);
  pits(127, -10, blue, 3);
  pits(325, -51, yellow, 2);
  pond(266, -5, 24, 9);
  // Color-coded arches break the lap into distinct sections.
  for (let k = 1; k <= 7; k++) {
    const d = (length * k) / 8,
      accent = [blue, yellow, 0xd64487][k % 3];
    for (let side of [-1, 1]) {
      const p = sample(d, side * 9);
      box(accent, p.x, 3.2, p.z, 1, 6.4, 1, p.yaw);
      for (let j = 0; j < 3; j++)
        box(white, p.x, 1 + j * 0.82, p.z, 1.04, 0.36, 1.04, p.yaw);
    }
    const p = sample(d);
    box(accent, p.x, 6.45, p.z, 19, 1, 1.16, p.yaw);
    box(white, p.x, 6.48, p.z, 7, 1.04, 1.25, p.yaw);
  }
  for (let [x, z] of [
    [152, -57],
    [168, -67],
    [185, -54],
    [249, 60],
    [269, 52],
    [287, 61],
  ]) {
    cyl(white, x, 5, z, 0.92, 10, 0.92);
    for (let j = 0; j < 3; j++) {
      const a = (j * 2 * Math.PI) / 3 + x;
      box(
        white,
        x + Math.cos(a) * 3.2,
        10 + Math.sin(a) * 3.2,
        z + 0.45,
        6.4,
        0.61,
        0.28,
        0,
        a,
      );
      box(
        red,
        x + Math.cos(a) * 6,
        10 + Math.sin(a) * 6,
        z + 0.45,
        1,
        0.65,
        0.32,
        0,
        a,
      );
    }
    box(blue, x, 10, z + 0.6, 1.3, 1.3, 1);
  }
}

// All spectators share one draw call. Only update their poses during a win.
function makeCrowd(root, fans, rand) {
  const cube = new T.BoxGeometry(),
    pose = new T.Object3D();
  const crowd = new T.InstancedMesh(
    cube,
    new T.MeshStandardMaterial({ flatShading: true }),
    fans.length * 8,
  );
  crowd.castShadow = crowd.receiveShadow = true;
  root.add(crowd);
  const confetti = new T.InstancedMesh(cube, new T.MeshBasicMaterial(), 220);
  confetti.frustumCulled = false;
  root.add(confetti);
  const particles = Array.from({ length: confetti.count }, (_, i) => {
    confetti.setColorAt(
      i,
      new T.Color([0xffdb29, 0xff4631, 0x469fff, 0x74f4ae, 0xffffff][i % 5]),
    );
    return {
      side: i % 2 ? 1 : -1,
      z: rand() * 31 - 8,
      delay: rand() * 1.85,
      speed: 3 + rand() * 7,
      up: 9 + rand() * 7,
    };
  });
  let index = 0,
    init = true;
  function part(color, x, y, z, w, h, d, tilt = 0) {
    pose.position.set(x, y, z);
    pose.scale.set(w, h, d);
    pose.rotation.set(tilt, 0, 0);
    pose.updateMatrix();
    if (init) crowd.setColorAt(index, new T.Color(color));
    crowd.setMatrixAt(index++, pose.matrix);
  }
  function cheer(t) {
    const power = Math.min(1, t * 5, Math.max(0, 4 - t) * 2);
    index = 0;
    for (const { sx, sz, h, shirt, lift, i, sign, phase } of fans) {
      const wave = Math.sin(t * 9 + phase);
      const y = h + power * (0.5 + 0.47 * wave);
      const skin = [0xffc08a, 0x9a573a, 0xe29b66][i % 3];
      part(0x20324c, sx, y + 0.24, sz, 0.54, 0.48, 0.6);
      part(shirt, sx, y + 0.78 + lift / 2, sz, 0.65, 0.74 + lift, 0.79);
      part(skin, sx, y + 1.48 + lift, sz, 0.59, 0.63, 0.61);
      part(i % 3 ? 0x393148 : shirt, sx, y + 1.83 + lift, sz, 0.65, 0.22, 0.69);
      for (const side of [-1, 1]) {
        const angle = side * (2.92 - power * (2.55 + 0.28 * wave));
        part(
          shirt,
          sx - sign * 0.13,
          y + 1 + lift + Math.cos(angle) * 0.4,
          sz + side * 0.4 + Math.sin(angle) * 0.4,
          0.28,
          0.96,
          0.23,
          angle,
        );
      }
      if (i % 3 === 0) {
        const tilt = power * wave * 0.34;
        part(
          0xfffcf1,
          sx - sign * 0.4,
          y + 1.62 + power * 0.4,
          sz + 0.48 + Math.sin(tilt) * 0.85,
          0.06,
          1.85,
          0.06,
          tilt,
        );
        part(
          shirt,
          sx - sign * 0.4,
          y + 2.32 + power * 0.4,
          sz + 0.91 + Math.sin(tilt) * 1.55,
          0.07,
          0.63,
          0.89,
          tilt,
        );
      }
    }
    crowd.count = index;
    crowd.instanceMatrix.needsUpdate = true;
    confetti.visible = power > 0;
    if (confetti.visible) {
      particles.forEach(({ side, z, delay, speed, up }, i) => {
        const a = t - delay,
          y = 1.6 + a * up - 7 * a * a;
        pose.position.set(110 + side * (8 - speed * a), y, z + Math.sin(i) * a);
        pose.rotation.set(7 * a, i + 5 * a, 3 * a);
        pose.scale.setScalar(a > 0 && y > 0 ? power : 0);
        pose.scale.multiply(new T.Vector3(0.2, 0.44, 0.06));
        pose.updateMatrix();
        confetti.setMatrixAt(i, pose.matrix);
      });
      confetti.instanceMatrix.needsUpdate = true;
    }
  }
  cheer(0);
  init = false;
  return cheer;
}
