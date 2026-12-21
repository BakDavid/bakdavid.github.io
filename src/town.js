import {
  buildCircuit,
  accessRoad,
  accessPoints,
  onApproach,
} from "./circuit.js";
import * as T from "three";
import { stops, route } from "./ui.js";
const cube = new T.BoxGeometry(),
  round = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  cone = new T.CylinderGeometry(0.08, 0.5, 1, 8),
  leaf = new T.DodecahedronGeometry(0.56),
  ball = new T.IcosahedronGeometry(0.56, 0);
const mat = new T.MeshStandardMaterial({ flatShading: true, roughness: 0.92 });
// The facade, parking pad and barriers share the same local axes.
function frame(x, z, yaw = 0) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return {
    x,
    z,
    c,
    s,
    yaw,
    point(dx, dz) {
      return [x + dx * c + dz * s, z - dx * s + dz * c];
    },
    local(px, pz) {
      return [(px - x) * c - (pz - z) * s, (px - x) * s + (pz - z) * c];
    },
  };
}
const lots = stops.map(([name, , , x, z]) =>
  frame(x, z, name === "Anitya" ? 0.86 : 0),
);
export const pads = lots.map((lot) => frame(...lot.point(0, 6.6), lot.yaw));
let site = null,
  section = null;
const road = new T.CatmullRomCurve3(
  route.map(([x, z]) => new T.Vector3(x, 0, z)),
  true,
);
const points = road.getSpacedPoints(256);
function nearRoad(x, z, margin) {
  // Outer verge is at most 4.08 units wide. Allow for spacing between samples.
  return (
    onApproach(x, z, margin) ||
    points.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < (4.14 + margin) ** 2)
  );
}
const shadows = [];
let owner = null;
export const props = [];
function prop(x, z, w, h, d, mass, kind) {
  owner = { x, z, w, h, d, mass, kind, parts: [], shadow: shadows.length };
  props.push(owner);
  shade(x, z, w * 2.7, d * 2.7);
  return owner;
}
function shade(x, z, w, d) {
  if (site && !owner) [x, z] = site.point(x, z);
  shadows.push([x, z, w, d, site?.yaw || 0, owner ? null : site]);
}
function groundShadows(scene, buildings) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const c = canvas.getContext("2d"),
    g = c.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0, "rgba(24,18,42,.49)");
  g.addColorStop(0.55, "rgba(24,18,42,.19)");
  g.addColorStop(1, "rgba(24,18,42,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  const geometry = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const material = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
  });
  const mesh = new T.InstancedMesh(geometry, material, shadows.length);
  shadows.forEach(([x, z, w, d, yaw = 0], i) =>
    mesh.setMatrixAt(
      i,
      new T.Matrix4()
        .makeRotationY(yaw)
        .scale(new T.Vector3(w, 1, d))
        .setPosition(x, 0.116, z),
    ),
  );
  mesh.frustumCulled = false;
  if (buildings)
    shadows.forEach((entry, i) => {
      if (entry[5]) buildings.get(entry[5]).push({ mesh, i });
    });
  for (const p of props) p.shadowMesh = mesh;
  scene.add(mesh);
  return new T.Mesh(geometry, material);
}
const batches = new Map(),
  dummy = new T.Object3D();
const ink = 0x233349,
  white = 0xfff9e9,
  gold = 0xffbc22,
  red = 0xf63124,
  wood = 0xb56737;
let group = null,
  seed = 34;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
function shape(g, c, x, y, z, w, h, d, ry = 0, rz = 0) {
  const obj = group
    ? new T.Mesh(g, new T.MeshStandardMaterial({ color: c, flatShading: true }))
    : dummy;
  if (site && !owner) {
    [x, z] = site.point(x, z);
    ry += site.yaw;
  }
  obj.position.set(x, y, z);
  obj.scale.set(w, h, d);
  obj.rotation.set(0, ry, rz);
  if (group) {
    obj.castShadow = obj.receiveShadow = true;
    group.add(obj);
    return obj;
  }
  obj.updateMatrix();
  if (!batches.has(g)) batches.set(g, []);
  batches
    .get(g)
    .push([
      obj.matrix.clone(),
      new T.Color(c),
      owner,
      section ? site : null,
      section,
    ]);
}
const box = (...a) => shape(cube, ...a),
  cyl = (...a) => shape(round, ...a);
export const walls = [];
function wall(x, z, w, d) {
  if (site) [x, z] = site.point(x, z);
  walls.push({ ...frame(x, z, site?.yaw), w: w / 2, d: d / 2 });
}
function tree(x, z, s = 1, type = rand(), streamed = false) {
  if (site) [x, z] = site.point(x, z);
  if (x > 1 && x < 6 && z > 4 && z < 10) x += 5;
  if (!streamed && nearRoad(x, z, 1.1 * s)) return;
  const trunk = prop(x, z, 0.62 * s, 3.8 * s, 0.62 * s, 3 * s, "tree");
  shadows[trunk.shadow] = [x, z, 4.4 * s, 3.8 * s];
  cyl(wood, x, 1 * s, z, 0.43 * s, 2 * s, 0.43 * s);
  if (type < 0.36) {
    for (let i = 0; i < 3; i++)
      shape(
        cone,
        [0x168359, 0x24a75a, 0x46bd58][i],
        x,
        (1.6 + i * 0.83) * s,
        z,
        (2.5 - i * 0.45) * s,
        2.1 * s,
        (2.5 - i * 0.45) * s,
      );
  } else {
    const color = type > 0.86 ? 0xffba24 : type > 0.62 ? 0x87cf31 : 0x42b747;
    shape(leaf, color, x, 2.48 * s, z, 2.65 * s, 3.05 * s, 2.55 * s, type);
    shape(
      ball,
      color,
      x + 0.81 * s,
      2.1 * s,
      z + 0.37 * s,
      1.66 * s,
      1.84 * s,
      1.65 * s,
    );
  }
  owner = null;
  return trunk;
}
function bush(x, z, s) {
  shade(x, z, 2 * s, 2 * s);
  shape(
    leaf,
    rand() > 0.5 ? 0x70bf31 : 0x339f43,
    x,
    s * 0.32,
    z,
    s,
    s * 0.88,
    s,
  );
}
function bench(x, z) {
  for (let a of [-1, 1]) {
    box(ink, x + a * 0.91, 0.38, z, 0.14, 0.76, 0.58);
    box(ink, x + a * 0.91, 0.94, z - 0.28, 0.12, 0.91, 0.12);
  }
  for (let a of [0, 1, 2])
    box(wood, x, 0.73, z - 0.2 + a * 0.22, 2.65, 0.12, 0.18);
  for (let a of [0, 1]) box(wood, x, 1 + a * 0.27, z - 0.32, 2.65, 0.21, 0.11);
  wall(x, z, 2.6, 0.65);
}
function lamp(x, z) {
  wall(x, z, 0.27, 0.27);
  cyl(ink, x, 0.3, z, 0.38, 0.6, 0.38);
  cyl(ink, x, 1.65, z, 0.15, 3.2, 0.15);
  box(ink, x, 3.28, z + 0.4, 0.16, 0.15, 0.95);
  box(ink, x, 3.26, z + 0.92, 0.52, 0.2, 0.77);
  box(white, x, 3.13, z + 0.92, 0.43, 0.12, 0.65);
}
function fence(x, z, n) {
  for (let j = 0; j < n; j++) box(white, x + j * 0.6, 0.5, z, 0.4, 1, 0.16);
  for (let j of [0.3, 0.7])
    box(white, x + (n - 1) * 0.3, j, z - 0.09, n * 0.6, 0.13, 0.14);
  wall(x + (n - 1) * 0.3, z, n * 0.6, 0.2);
}
function building([name, , , , , color], i) {
  const x = 0,
    z = 0;
  const pad = z + 6.6,
    accent = new T.Color(color);
  shade(x, z, 15, 12);
  wall(x, z, 9, 6.6);
  box(0xe4ddca, x, 0.03, z + 0.45, 11, 0.16, 8.35);
  for (let a of [-1, 1]) {
    for (let b = 0; b < 4; b++) bush(x + a * 5, z + 3.4 - b * 0.88, 1.08);
    lamp(x + a * 4.8, z + 4.88);
    if (!((i === 1 && a === -1) || (i === 0 && a === 1)))
      tree(x + a * 5.77, z + 4.65, 0.71, 0.22);
    for (let k = 0; k < 3; k++) {
      const bx = x + a * (3.22 + k * 0.58);
      bush(bx, z + 5.23, 0.74);
      for (let j = 0; j < 3; j++) {
        box(
          [0xfffaf0, 0xff603b, 0xffdb2a][(j + k) % 3],
          bx + rand() * 0.45 - 0.23,
          0.22,
          z + 5.82 + rand() * 0.55,
          0.17,
          0.23,
          0.17,
        );
      }
    }
    tree(
      x + a * 6.7,
      i === 1 && a === -1 ? z - 4 : z + 1,
      1.02 + rand() * 0.28,
    );
    tree(x + a * 5.9, z - 3, 0.9);
  }
  box(ink, x, 0.038, pad, 5.55, 0.08, 5.45);
  box(0xffcf18, x, 0.081, pad, 5.18, 0.027, 5.08);
  for (let a of [-1, 1]) {
    for (const b of [-1, 1]) {
      box(white, x + 2.3 * a, 0.111, pad + 1.67 * b, 0.27, 0.03, 1.45);
      box(white, x + 1.71 * a, 0.111, pad + 2.24 * b, 1.45, 0.03, 0.27);
    }
    for (let b of [-0.42, 0.42])
      box(ink, x + a * 0.56, 0.12, pad + b, 1.48, 0.025, 0.36, -a * 0.59);
  }
  section = "body";
  if (i === 6) {
    // Brick lecture hall with a mortarboard and gold tassel.
    box(0xc95b3b, x, 2.1, z, 8.8, 4.2, 6);
    for (let i of [-3, -1, 1, 3]) {
      box(ink, x + i, 2.1, z + 3.01, 1.42, 3.8, 0.12);
      box(0x64bdd8, x + i, 2.2, z + 3.09, 1.13, 3.31, 0.1);
      box(white, x + i, 2.65, z + 3.16, 1.2, 0.15, 0.1);
    }
    for (let i of [-4, -2, 0, 2, 4]) {
      cyl(white, x + i, 2.22, z + 3.46, 0.51, 4.4, 0.51);
      for (let y of [0.36, 4.08])
        box(white, x + i, y, z + 3.46, 0.78, 0.28, 0.78);
    }
    box(white, x, 4.46, z + 0.28, 9.52, 0.47, 7.56);
    section = "roof";
    cyl(ink, x, 5.25, z, 3.26, 1.2, 3.26);
    box(0x263967, x, 5.97, z, 5.3, 0.28, 5.3, 0.62);
    cyl(gold, x, 6.18, z, 0.54, 0.18, 0.54);
    box(gold, x, 6.14, z + 1.57, 0.14, 0.12, 3.25);
    cyl(gold, x, 5.61, z + 3.2, 0.15, 1.2, 0.15);
    shape(cone, gold, x, 4.97, z + 3.2, 0.47, 0.86, 0.47);
    return;
  }
  if (i === 5) {
    construction(x, z);
    return;
  }
  const office = i === 0 || i === 4;
  const glass = office ? 0x309bc2 : 0x423666;
  const trim = office ? white : accent;
  const h = office ? 6.6 : 4.7;
  box(trim, x, h / 2, z, 8.75, h, 6.25);
  for (let j = 0; j < (office ? 3 : 2); j++) {
    const y = 1.26 + j * 2.08;
    box(glass, x, y, z, 8.86, 1.7, 6.36);
    for (let k = -4; k <= 4; k++) {
      box(office ? 0x145581 : ink, x + k, y, z + 3.2, 0.09, 1.72, 0.1);
      if (k < 4)
        box(
          office ? 0x60c6dc : 0x8061a4,
          x + k + 0.5,
          y + 0.57,
          z + 3.19,
          0.89,
          0.35,
          0.04,
        );
    }
    for (let a of [-1, 1])
      for (let k = -3; k <= 3; k++)
        box(ink, x + a * 4.46, y, z + k, 0.08, 1.74, 0.083);
    box(trim, x, y + 0.98, z, 9.12, 0.39, 6.66);
  }
  for (let a of [-1, 1]) {
    box(trim, x + a * 4.24, h / 2, z + 3.14, 0.42, h, 0.44);
    box(ink, x + a * 0.62, 1.24, z + 3.38, 1.21, 2.48, 0.3);
    box(0x66ccde, x + a * 0.62, 1.27, z + 3.56, 1, 2.2, 0.07);
    box(white, x + a * 0.18, 1.16, z + 3.63, 0.085, 0.54, 0.12);
  }
  box(white, x, h, z, 9.21, 0.25, 6.75);
  box(office ? 0xb7c5c6 : accent, x, h + 0.19, z, 8.72, 0.15, 6.23);
  if (office) {
    section = "roof";
    for (let k of [-2.7, -0.9, 1.8]) {
      box(0xe4e9e9, x + k, h + 0.58, z - 0.95, 1.42, 0.87, 1.69);
      cyl(ink, x + k, h + 1.03, z - 0.95, 1, 0.06, 1);
      for (let j = -2; j <= 2; j++)
        box(0x8799aa, x + k + j * 0.2, h + 1.075, z - 0.95, 0.07, 0.04, 0.79);
    }
    section = "body";
    box(accent, x, 4.55, z + 3.43, 3.5, 4.69, 0.45);
    box(white, x, 2.44, z + 3.76, 3.98, 0.32, 1.57);
    for (let a of [-1, 1])
      for (let b of [-1, 1])
        box(
          white,
          x + a * 0.93,
          4.74 + b * 0.31,
          z + 3.7,
          0.95,
          0.23,
          0.12,
          0,
          -a * b * 0.79,
        );
    box(white, x, 4.74, z + 3.71, 0.23, 1.84, 0.12, 0, -0.32);
  } else {
    for (let k = -5; k <= 5; k++) {
      const c = k % 2 ? white : accent;
      box(c, x + k * 0.65, 2.72, z + 3.84, 0.65, 0.24, 1.51);
      box(c, x + k * 0.65, 2.5, z + 4.54, 0.65, 0.43, 0.16);
    }
    for (let a of [-1, 1]) {
      box(accent, x + a * 3.47, 1.13, z + 3.5, 0.87, 2.06, 0.8);
      box(ink, x + a * 3.47, 1.35, z + 3.92, 0.68, 0.71, 0.12);
      box(gold, x + a * 3.47, 1.98, z + 3.93, 0.62, 0.18, 0.1);
    }
    section = "roof";
    const sprite =
      i === 1
        ? [
            "00100000100",
            "00010001000",
            "00111111100",
            "01111111110",
            "11100100111",
            "11111111111",
            "10111111101",
            "10100000101",
            "00011011000",
          ]
        : i === 2
          ? [
              "01100110",
              "11111111",
              "11111111",
              "01111110",
              "00111100",
              "00011000",
            ]
          : [
              "0011001100",
              "0111111110",
              "1111111111",
              "1010111101",
              "1111101111",
              "1110000111",
              "1100000011",
            ];
    // Keep the roof icon readable when the facade turns away from the camera.
    const sign = frame(x, z + 0.68, -site.yaw);
    sprite.forEach((row, r) =>
      [...row].forEach((v, k) => {
        if (v !== "1") return;
        const [sx, sz] = sign.point((k - row.length / 2 + 0.5) * 0.49, 0);
        box(
          i === 2 ? 0xff6176 : gold,
          sx,
          h + 0.57 + (sprite.length - r - 1) * 0.45,
          sz,
          0.495,
          0.455,
          0.78,
          sign.yaw,
        );
      }),
    );
    for (let a of [-1, 1]) {
      const [sx, sz] = sign.point(a * (i === 2 ? 0.29 : 1.35), 0);
      box(ink, sx, h + 0.64, sz, 0.21, 1.19, 0.22);
    }
  }
}
function construction(x, z) {
  for (let i = 0; i < 3; i++) {
    box(0xcdc6b7, x, 0.28 + i * 2.4, z, 8.7, 0.29, 6);
    for (let a of [-4, 0, 4])
      for (let b of [-2.7, 2.7])
        box(
          i === 2 ? wood : 0x919ba4,
          x + a,
          1.5 + i * 2.4,
          z + b,
          0.34,
          2.4,
          0.34,
        );
  }
  for (let a of [-1, 1])
    for (let b of [-1, 1])
      box(gold, x + 3 + a * 0.5, 5, z - 2 + b * 0.5, 0.16, 10, 0.16);
  for (let i = 0; i < 10; i++)
    box(
      gold,
      x + 3,
      i + 0.5,
      z - 1.5,
      1.45,
      0.14,
      0.14,
      0,
      i % 2 ? 0.78 : -0.78,
    );
  box(gold, x + 1, 10, z - 2, 12, 0.78, 1.3);
  box(ink, x + 5.8, 9.3, z - 2, 2, 1, 1);
  box(gold, x + 2, 9.1, z - 1, 1.6, 1.8, 1.6);
  box(ink, x + 2, 9.25, z - 0.15, 1.3, 1, 0.1);
  cyl(ink, x - 4, 8, z - 2, 0.091, 4, 0.09);
  box(wood, x - 4, 6, z - 2, 2, 0.4, 1);
  for (let a of [-3, 3])
    for (let j = -2; j <= 2; j++)
      box(
        j % 2 ? white : 0xff6e14,
        x + a + j * 0.48,
        0.86,
        z + 3.6,
        0.48,
        0.6,
        0.26,
      );
}

export const ponds = [
  [1, -24, 8, 6],
  [25, 8, 8, 6],
  [-9, 7, 5.6, 3.8],
  [-44, 29, 9, 7],
];
function pond(x, z, w, d) {
  for (let [r, c, y] of [
    [1.1, 0xeed999, 0.001],
    [1, 0x62dae1, 0.026],
    [0.9, 0x3ec5de, 0.036],
  ]) {
    cyl(c, x, y - 0.06, z, w * r * 2, 0.12, d * r * 2);
  }
  for (let i = 0; i < 13; i++) {
    const a = rand() * 6.28,
      r = rand() * 0.78;
    box(
      0xa6f6f1,
      x + w * r * Math.cos(a),
      0.048,
      z + d * r * Math.sin(a),
      0.28 + rand() * 0.87,
      0.012,
      0.09,
    );
  }
  for (let i = 0; i < 7; i++) {
    const a = rand() * 6.28,
      bx = x + w * 1.04 * Math.cos(a),
      bz = z + d * 1.04 * Math.sin(a);
    shape(ball, 0xa8a497, bx, 0.16, bz, 1.34, 0.9, 1.1);
    for (let j = 0; j < 4; j++)
      cyl(
        0x5ca543,
        bx + rand(),
        0.32,
        bz + rand() * 0.6,
        0.09,
        0.62 + rand(),
        0.09,
      );
  }
}
function landscape(scene) {
  const ground = new T.Mesh(
    new T.PlaneGeometry(520, 520).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ color: 0x94d655 }),
  );
  ground.position.y = -0.03;
  ground.receiveShadow = true;
  scene.add(ground);
  scene.userData.ground = ground;

  function dirtRoad(path, samples, offset) {
    // Build both verges from the same centerline as the driving path.
    for (let [width, y, color] of [
      [3.85, -0.017, 0xadd355],
      [3.46, -0.009, 0xe1b976],
      [3.28, 0, 0xffdb98],
    ]) {
      const vertices = [],
        indices = [];
      samples.forEach((p, i) => {
        const tangent = path.getTangentAt(i / (samples.length - 1));
        const w = width + 0.23 * Math.sin((i * Math.PI) / 8);
        for (let side of [-w, w])
          vertices.push(
            p.x + tangent.z * side,
            y + offset,
            p.z - tangent.x * side,
          );
        const k = 2 * i;
        if (i) indices.push(k - 2, k - 1, k, k - 1, k + 1, k);
      });
      const geometry = new T.BufferGeometry();
      geometry.setAttribute(
        "position",
        new T.Float32BufferAttribute(vertices, 3),
      );
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const mesh = new T.Mesh(
        geometry,
        new T.MeshStandardMaterial({ color, side: T.DoubleSide }),
      );
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }
  dirtRoad(road, points, 0);
  dirtRoad(accessRoad, accessPoints, -0.003);
  // Checkered signs and painted arrows mark the way out of town.
  for (const fraction of [0.09, 0.34, 0.61, 0.88]) {
    const p = accessRoad.getPointAt(fraction),
      t = accessRoad.getTangentAt(fraction);
    const yaw = Math.atan2(-t.x, -t.z);
    for (const a of [-1, 1])
      box(
        white,
        p.x + a * 0.66 * Math.cos(yaw),
        0.015,
        p.z - a * 0.66 * Math.sin(yaw),
        1.81,
        0.023,
        0.32,
        yaw - a * 0.64,
      );
    const x = p.x + 4.9 * t.z,
      z = p.z - 4.9 * t.x;
    cyl(wood, x, 1.66, z, 0.2, 3.32, 0.2);
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 5; col++)
        box(
          (col + row) % 2 ? ink : white,
          x + 0.26 + 0.48 * col,
          3.15 - row * 0.48,
          z,
          0.482,
          0.49,
          0.14,
        );
  }
  ponds.forEach((p) => pond(...p));
  function available(x, z, margin) {
    return (
      !onApproach(x, z, margin + 1.25) &&
      !lots.some((lot) => {
        const [dx, dz] = lot.local(x, z);
        return Math.abs(dx) < 7 + margin && dz > -4 - margin && dz < 8 + margin;
      }) &&
      !ponds.some(
        ([a, b, w, d]) =>
          ((x - a) / (w + margin)) ** 2 + ((z - b) / (d + margin)) ** 2 < 1.1,
      ) &&
      !points.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (3.7 + margin) ** 2)
    );
  }
  for (let i = 0; i < 165; i++) {
    let cx = rand() * 130 - 65,
      cz = rand() * 122 - 62;
    for (let j = 0; j < 7; j++) {
      let x = cx + rand() * 9 - 4.5,
        z = cz + rand() * 9 - 4.5;
      if (!available(x, z, 1.1) || reserved(x, z)) continue;
      if (j < 4) tree(x, z, 0.65 + rand() * 0.86);
      else bush(x, z, 0.86 + rand() * 1.23);
    }
  }
  for (let i = 0; i < 960; i++) {
    let x = rand() * 102 - 51,
      z = rand() * 80 - 37;
    if (!available(x, z, 0) || reserved(x, z)) continue;
    if (i % 5 === 0) {
      for (let j = 0; j < 4; j++) {
        box(
          j === 0 ? 0xff6845 : j === 1 ? gold : white,
          x + rand() * 1.2,
          0.16,
          z + rand(),
          0.18,
          0.25,
          0.18,
        );
      }
    } else {
      for (let j = 0; j < 3; j++)
        box(
          i % 2 ? 0x76bf3b : 0xb6df56,
          x + rand() * 0.8,
          0.06,
          z + rand() * 0.47,
          0.11,
          0.15 + rand() * 0.22,
          0.12,
          0,
          rand() - 0.5,
        );
    }
  }
  for (let i = 0; i < 180; i++) {
    const p = points[Math.floor(rand() * 256)];
    box(
      i % 2 ? 0xeac88c : 0xffe6b2,
      p.x + rand() * 4 - 2,
      0.009,
      p.z + rand() * 4 - 2,
      0.16 + rand() * 0.33,
      0.01,
      0.15,
      rand(),
    );
  }
  for (let [x, z, n] of [
    [11, 7, 9],
    [-21, 9, 7],
    [19, -20, 8],
    [-30, -12, 8],
    [6, 33, 7],
  ])
    fence(x, z, n);
  bench(-9, 12);

  bench(19, 15);
  for (let [x, z] of [
    [-6.3, -18.3],

    [8, -18],
    [-17, 6],
    [6, 7],
    [9, 9],
  ])
    tree(x, z, 0.9 + rand() * 0.46);
}
function toy(x, z, c, traffic = false) {
  group = new T.Group();
  if (traffic) {
    box(ink, 0, 0.09, 0, 0.81, 0.18, 0.81);
    shape(cone, 0xff6216, 0, 0.64, 0, 0.71, 1.11, 0.71);
    cyl(white, 0, 0.7, 0, 0.42, 0.21, 0.42);
  } else {
    box(c, 0, 0.37, 0, 1.56, 0.74, 0.83);
    for (let a of [-0.38, 0.38]) cyl(c, a, 0.82, 0, 0.47, 0.18, 0.47);
  }
  const p = prop(
    x,
    z,
    traffic ? 0.86 : 1.56,
    traffic ? 1.13 : 0.77,
    0.82,
    1,
    "toy",
  );
  p.mesh = group;
  p.angle = rand() * 2;
  owner = null;
  group = null;
}
export function town(scene, buildings) {
  landscape(scene);
  stops.forEach((stop, i) => {
    site = lots[i];
    buildings?.set(site, []);
    building(stop, i);
    section = null;
    site = null;
  });
  signage();
  playground(scene);
  for (let i = 0; i < 81; i++)
    for (let j = 0; j < 4; j++) {
      const p = tree(0, 0, 0.7 + rand() * 0.78, rand(), true);
      p.slot = i;
      p.index = j;
    }
  function flush(target, staticOnly = false) {
    for (const [g, list] of batches) {
      const mesh = new T.InstancedMesh(g, mat, list.length);
      mesh.frustumCulled = staticOnly;
      list.forEach(([m, c, p, lot, layer], i) => {
        if (lot && !p) buildings?.get(lot).push({ mesh, i, layer });
        if (p)
          p.parts.push({
            mesh,
            i,
            m: m
              .clone()
              .setPosition(
                m.elements[12] - p.x,
                m.elements[13] - p.h / 2,
                m.elements[14] - p.z,
              ),
          });
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, c);
      });
      mesh.castShadow = mesh.receiveShadow = true;
      target.add(mesh);
    }
    batches.clear();
  }
  flush(scene);
  buildCircuit(scene, { box, cyl, wall, pond, rand });
  flush(scene.userData.circuit, true);
  for (const [x, z, c] of [
    [-4, 2, 0x2184ed],
    [6, 3, gold],
    [7.8, 3.48, red],
    [-9, 1, red],
    [4, 0.3, gold],
    [22, -3, 0x2184ed],
    [-19, 0.5, gold],
    [4, 25, 0x2184ed],
    [-7, 26, red],
    [19, 19, 0x35b554],
    [-29, 7, 0x2184ed],
  ])
    toy(x, z, c);
  for (let [x, z] of [
    [-13, -2],
    [-14, -2],
    [11, -1.5],
    [29, -10],
    [30, -10],
    [37, -11],
    [3, 9],
    [-18, 25],
    [12, 31],
  ])
    toy(x, z, 0, true);
  for (const p of props) if (p.mesh) scene.add(p.mesh);
  // Reposition distant patches of grass and flowers only when a tile is reused.
  const grass = new T.InstancedMesh(cube, mat, 81 * 4 * 8);
  grass.frustumCulled = false;
  scene.add(grass);
  const blade = new T.Matrix4();
  for (const p of props) {
    if (p.slot === undefined) continue;
    const base = (p.slot * 4 + p.index) * 8;
    for (let i = 0; i < 8; i++)
      grass.setColorAt(
        base + i,
        new T.Color(
          i % 4 === 0 ? [white, gold, 0xff7559, 0x68b93e][p.index] : 0x70ba41,
        ),
      );
    p.decorate = (x, z, random, hide) => {
      for (let j = 0; j < 2; j++) {
        const dx = x + random() * 8 - 4,
          dz = z + random() * 8 - 4;
        for (let i = 0; i < 4; i++)
          grass.setMatrixAt(
            base + j * 4 + i,
            blade
              .makeScale(0.18, 0.18 + random() * 0.36, 0.16)
              .setPosition(
                dx + i * 0.23,
                hide ? -30 : 0.11,
                dz + random() * 0.4,
              ),
          );
      }
      grass.instanceMatrix.needsUpdate = true;
    };
  }
  return groundShadows(scene, buildings);
}
export function makeCar(paint = red) {
  group = new T.Group();
  box(ink, 0, 0.49, 0, 1.92, 0.48, 3.55);
  box(paint, 0, 0.86, 0, 2.04, 0.69, 3.67);
  box(paint, 0, 1.18, 0.19, 1.94, 0.26, 2.19);
  box(0x20344a, 0, 1.49, 0.18, 1.79, 0.74, 2.07);
  box(paint, 0, 1.91, 0.22, 1.89, 0.2, 1.99);
  for (let a of [-1, 1]) {
    for (let b of [-1, 1]) {
      cyl(0x172034, a * 1, 0.5, b * 1.14, 0.94, 0.4, 0.94, 0, Math.PI / 2);
      cyl(0xd3dce2, a * 1.21, 0.5, b * 1.14, 0.51, 0.04, 0.51, 0, Math.PI / 2);
      cyl(ink, a * 1.24, 0.5, b * 1.14, 0.21, 0.04, 0.21, 0, Math.PI / 2);
      box(paint, a * 0.88, 1.55, b * 0.95 + 0.18, 0.13, 0.69, 0.15);
    }
    box(paint, a * 0.89, 1.53, 0.39, 0.1, 0.7, 0.1);
    box(paint, a * 1.04, 1.33, -0.77, 0.35, 0.21, 0.27);
    box(white, a * 0.73, 0.92, -1.85, 0.45, 0.32, 0.11);
    box(ink, a * 0.72, 0.87, 1.85, 0.54, 0.35, 0.08);
    box(0xff4821, a * 0.72, 0.9, 1.9, 0.42, 0.21, 0.07);
    box(white, a * 0.22, 2.019, 0.22, 0.28, 0.036, 2);
    box(white, a * 0.22, 1.22, -1.38, 0.28, 0.04, 0.9);
    box(white, a * 0.22, 1.22, 1.57, 0.28, 0.04, 0.51);
  }
  box(ink, 0, 0.57, 1.87, 2, 0.19, 0.16);
  box(ink, 0, 0.66, -1.87, 1.13, 0.37, 0.11);
  box(gold, 0, 0.85, 1.88, 0.64, 0.26, 0.06);
  const car = group;
  group = null;
  return car;
}

function reserved(x, z) {
  return (
    (Math.abs(x) < 12.7 && z > -18 && z < -1) ||
    (Math.abs(x) < 27 && z > 32 && z < 90)
  );
}
// Each glyph has one rigid body, with its pixels batched alongside the town.
const glyphs = {
  B: [30, 17, 17, 30, 17, 17, 30],
  A: [14, 17, 17, 31, 17, 17, 17],
  K: [17, 18, 20, 24, 20, 18, 17],
  D: [30, 17, 17, 17, 17, 17, 30],
  V: [17, 17, 17, 17, 17, 10, 4],
  I: [31, 4, 4, 4, 4, 4, 31],
  P: [30, 17, 17, 30, 16, 16, 16],
  O: [14, 17, 17, 17, 17, 17, 14],
  R: [30, 17, 17, 30, 20, 18, 17],
  T: [31, 4, 4, 4, 4, 4, 4],
  F: [31, 16, 16, 30, 16, 16, 16],
  L: [16, 16, 16, 16, 16, 16, 31],
};
function signage() {
  for (const [text, z, s, color] of [
    ["BAK DAVID", -10.5, 0.288, white],
    ["PORTFOLIO", -5.7, 0.25, 0xffd139],
  ]) {
    const yaw = -0.208;
    for (let i = 0; i < text.length; i++) {
      const rows = glyphs[text[i]];
      if (!rows) continue;
      const offset = (i - 4) * 6.36 * s;
      const x = offset * Math.cos(yaw) - 0.05,
        depth = z - offset * Math.sin(yaw);
      prop(x, depth, 5 * s, s * 8, 0.56, 1.3, "letter").angle = yaw;
      rows.forEach((bits, j) => {
        for (let k = 0; k < 5; k++)
          if (bits & (16 >> k)) {
            const a = (k - 2) * s,
              b = (6.55 - j) * s * 1.2;
            const px = x + a,
              pz = depth;
            box(ink, px, b, pz, 1.22 * s, 1.39 * s, 0.46);
            box(color, px, b + 0.017, pz + 0.26, s * 1.025, s * 1.21, 0.11);
          }
      });
      owner = null;
    }
  }
}
export const tracks = [
  { x: 0, z: 62, dir: -1, rise: 3.3 },
  { x: -13, z: 49, dir: 1, rise: 2.55 },
];
function playground(scene) {
  for (const { x, z, dir, rise } of tracks) {
    const blue = dir < 0 ? 0x247de0 : 0x9b54ef;
    box(0x536183, x, 0.013, 56, 8, 0.07, 48);
    for (let a of [-1, 1]) {
      for (let j = 0; j < 24; j++)
        box(
          j % 2 ? white : red,
          x + 3.84 * a,
          0.095,
          33 + 2 * j,
          0.37,
          0.11,
          2,
        );
      for (let j = 0; j < 4; j++)
        box(
          white,
          x + a * 0.88,
          0.09,
          z - dir * (3 + j * 1.34),
          2.27,
          0.05,
          0.52,
          dir * a * 0.64,
        );
    }
    for (let j = 0; j < 2; j++)
      for (let k = 0; k < 10; k++)
        box(
          (j + k) % 2 ? white : ink,
          x - 3.15 + k * 0.7,
          0.067,
          z - dir * (10 + j * 0.7),
          0.7,
          0.03,
          0.69,
        );
    // A solid wedge ending at a vertical lip.
    const wedge = new T.BoxGeometry(7, 1, 8);
    const pos = wedge.attributes.position;
    for (let i = 0; i < pos.count; i++)
      pos.setY(
        i,
        pos.getY(i) > 0 ? 0.07 + rise * (0.5 + (dir * pos.getZ(i)) / 8) : 0,
      );
    wedge.computeVertexNormals();
    const ramp = new T.Mesh(
      wedge,
      new T.MeshStandardMaterial({ color: blue, flatShading: true }),
    );
    ramp.position.set(x, 0, z + 4 * dir);
    ramp.castShadow = ramp.receiveShadow = true;
    scene.add(ramp);
    for (let a of [-1, 1]) {
      const rail = boxRail(
        x + a * 3.3,
        rise / 2 + 0.11,
        z + 4 * dir,
        0.26,
        0.12,
        Math.hypot(8, rise),
        gold,
      );
      rail.rotation.x = -dir * Math.atan(rise / 8);
    }
    const ringZ = z + dir * 16;
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      box(
        i % 3 ? gold : white,
        x + 3.5 * Math.cos(a),
        rise + 2.6 + 3.5 * Math.sin(a),
        ringZ,
        0.5,
        0.98,
        0.53,
        0,
        a,
      );
    }
    for (let a of [-1, 1]) cyl(ink, x + a * 2, 1.6, ringZ, 0.15, 3.2, 0.15);
  }
  function boxRail(x, y, z, w, h, d, c) {
    const mesh = new T.Mesh(cube, new T.MeshStandardMaterial({ color: c }));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    scene.add(mesh);
    return mesh;
  }
  // Bowling lane and a loose rack of pins.
  box(0xefa65c, 14, 0.01, 57, 12, 0.06, 40);
  // A low bumper keeps the bowling run clear of the career route.
  box(ink, 14, 0.061, 38.5, 11.8, 0.02, 3);
  wall(14, 36.8, 12, 0.62);
  box(ink, 14, 1.05, 36.8, 12, 2.1, 0.62);
  for (let i = 0; i < 12; i++) {
    box(i % 2 ? white : red, 8.5 + i, 1.2, 37.14, 1, 0.48, 0.12);
    box(i % 2 ? red : white, 8.5 + i, 1.7, 37.14, 1, 0.48, 0.12);
  }
  for (let k = -5; k <= 5; k++)
    box(0xffcb82, 14 + k, 0.05, 57, 0.09, 0.025, 40);
  for (let a of [-1, 1]) {
    box(white, 14 + 5.9 * a, 0.1, 57, 0.24, 0.14, 40);
    box(white, 14 + a, 0.08, 64, 2.4, 0.05, 0.42, -a * 0.5);
  }
  for (let j = 0; j < 4; j++)
    for (let k = 0; k <= j; k++) {
      const x = 14 + (k - j * 0.5) * 1.65,
        z = 48 - j * 2;
      prop(x, z, 1.02, 2.45, 1.02, 0.72, "pin");
      shape(leaf, white, x, 0.82, z, 1.13, 1.74, 1.13);
      cyl(white, x, 1.66, z, 0.56, 1.05, 0.56);
      cyl(red, x, 1.75, z, 0.59, 0.28, 0.59);
      shape(leaf, white, x, 2.17, z, 0.79, 0.78, 0.79);
      owner = null;
    }
  for (let x of [11, 14, 17]) {
    prop(x, 58, 2, 2, 2, 7, "ball");
    shape(leaf, x === 14 ? 0x733be3 : 0x20b2ec, x, 1, 58, 2, 2, 2);
    owner = null;
  }
  for (let x of [-21, 23])
    for (let z = 36; z <= 82; z += 6) tree(x, z, 0.9 + rand() * 0.45);
}
