import * as T from "three";

const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => x * x * (3 - 2 * x);

// Animate the render instances only. Physics starts with every body at rest.
export function opening(renderer, camera, buildings, props, lowPower) {
  const view = new T.Vector3();
  const tracks = [];
  const dirty = new Set();
  const matrix = new T.Matrix4();
  const transform = new T.Matrix4();
  const duration = 3180;
  const interval = 1000 / (lowPower ? 20 : 30);
  let start,
    last = -Infinity,
    lastShadow = -Infinity;

  function inView(x, z) {
    view.set(x, 0, z).project(camera);
    return Math.abs(view.x) < 1.32 && view.y < 1.2 && view.y > -1.65;
  }
  function capture({ mesh, i }) {
    const base = new T.Matrix4();
    mesh.getMatrixAt(i, base);
    return { mesh, i, base };
  }
  function set(part, m) {
    part.mesh.setMatrixAt(part.i, m);
    dirty.add(part.mesh);
  }
  function animate(begin, span, parts, pose) {
    let previous = -1;
    tracks.push((time) => {
      const u = clamp((time - begin) / span);
      if (u === previous) return;
      previous = u;
      if (u === 1) {
        for (const part of parts) set(part, part.base);
      } else pose(u);
    });
  }
  function scaleAt(x, z, width, height) {
    transform
      .makeScale(width, height, width)
      .setPosition(x * (1 - width), 0, z * (1 - width));
  }
  for (const p of props) {
    if (p.kind !== "tree" && p.kind !== "letter") continue;
    const { x, y, z } = p.body.position;
    if (y < 0 || !inView(x, z)) continue;
    const parts = p.parts.map(capture);
    const shade = capture({ mesh: p.shadowMesh, i: p.shadow });
    const all = [...parts, shade];
    if (p.kind === "tree") {
      // A wave of growth moves from the car toward the edge of the view.
      const delay =
        30 +
        Math.min(450, Math.hypot(x, z - 2) * 9) +
        Math.abs(Math.sin(x + z)) * 100;
      animate(delay, 540, all, (u) => {
        const h =
          0.001 +
          smooth(u) +
          0.085 * Math.sin(Math.PI * u * 2.7) * u * (1 - u) * 4;
        const w = 0.001 + smooth(clamp(u * 1.25 - 0.18));
        scaleAt(x, z, w, h);
        for (const part of parts)
          set(part, matrix.multiplyMatrices(transform, part.base));
        scaleAt(x, z, w, 1);
        set(shade, matrix.multiplyMatrices(transform, shade.base));
      });
    } else {
      const delay = 1850 + (z > -8 ? 275 : 0) + (x + 8) * 24;
      const drop = Math.max(26, camera.top * 1.8);
      animate(delay, 650, all, (u) => {
        const fall = clamp(u / 0.67),
          bounce = clamp((u - 0.67) / 0.33);
        const height =
          drop * (1 - fall * fall) +
          Math.sin(Math.PI * bounce) * 0.77 * (1 - bounce);
        for (const part of parts) {
          matrix.copy(part.base);
          matrix.elements[13] = u === 0 ? -100 : matrix.elements[13] + height;
          set(part, matrix);
        }
        scaleAt(x, z, 0.001 + 0.999 * fall * fall, 1);
        set(shade, matrix.multiplyMatrices(transform, shade.base));
      });
    }
  }
  for (const [lot, entries] of buildings) {
    if (!inView(lot.x, lot.z)) continue;

    // Keep the paving and gardens fixed. Each model scales as a single toy.
    const body = [],
      roof = [],
      shades = [];
    let pivot = Infinity;
    for (const entry of entries) {
      const part = capture(entry);
      if (entry.layer === "roof") {
        roof.push(part);
        const e = part.base.elements;
        pivot = Math.min(pivot, e[13] - Math.abs(e[5]) / 2);
      } else if (entry.layer === "body") body.push(part);
      else shades.push(part);
    }
    const delay = 650 + clamp((lot.x + 23) / 46) * 490;
    function pop(u) {
      const t = 1 - u;
      return 0.001 + 0.999 * (1 + t * t * (1.15 - 2.15 * t));
    }
    animate(delay, 520, [...body, ...shades], (u) => {
      const size = pop(u);
      scaleAt(lot.x, lot.z, size, size);
      for (const part of body)
        set(part, matrix.multiplyMatrices(transform, part.base));
      scaleAt(lot.x, lot.z, size, 1);
      for (const part of shades)
        set(part, matrix.multiplyMatrices(transform, part.base));
    });
    if (roof.length)
      animate(delay + 345, 350, roof, (u) => {
        const size = pop(u);
        scaleAt(lot.x, lot.z, size, size);
        transform.elements[13] = pivot * (1 - size);
        for (const part of roof)
          set(
            part,
            u === 0
              ? matrix.makeTranslation(0, -100, 0)
              : matrix.multiplyMatrices(transform, part.base),
          );
      });
  }
  buildings.clear();
  renderer.shadowMap.autoUpdate = false;
  function pose(time) {
    for (const track of tracks) track(time);
    for (const mesh of dirty) mesh.instanceMatrix.needsUpdate = true;
    dirty.clear();
  }
  return {
    render(now, scene) {
      start ??= now;
      const time = now - start;
      if (time >= duration) return false;
      if (now - last < interval - 1) return true;
      last = now;
      pose(time);
      camera.zoom = 1 - 0.105 * (1 - clamp(time / 2700)) ** 3;
      camera.updateProjectionMatrix();
      if (now - lastShadow > (lowPower ? 160 : 85)) {
        renderer.shadowMap.needsUpdate = true;
        lastShadow = now;
      }
      renderer.render(scene, camera);
      return true;
    },
    finish() {
      pose(duration);
      camera.zoom = 1;
      camera.updateProjectionMatrix();
      renderer.shadowMap.autoUpdate = true;
      renderer.shadowMap.needsUpdate = true;
    },
  };
}
