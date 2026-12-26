import { opening } from "./opening.js";
import { createRace } from "./race.js";
import { bowling } from "./bowling.js";
import * as T from "three";
import { dynamics } from "./physics.js";
import { town, makeCar, walls, pads, tracks, ponds, props } from "./town.js";
import { $, setup, details, stops, number } from "./ui.js";

const world = $("#world"),
  modal = $("dialog"),
  prompt = $("#interact");
let resetWorld = () => {},
  park = () => {};
let location = { x: 0, z: 2 };
setup(
  (i) => park(i),
  () => resetWorld(),
  () => location,
);
const sound = $("#sound");
let ctx,
  engine,
  volume,
  enabled = true,
  lastHit = -1;
function updateSound() {
  sound.innerHTML =
    '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3Z ' +
    (enabled ? "M16 9q3 3 0 6m3-9q6 6 0 12" : "M16 9l5 6m0-6-5 6") +
    '"/></svg>';
  sound.setAttribute("aria-label", enabled ? "Mute sound" : "Turn sound on");
}
function unlock() {
  if (!enabled || !window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    engine = ctx.createOscillator();
    volume = ctx.createGain();
    engine.type = "triangle";
    volume.gain.value = 0;
    engine.connect(volume).connect(ctx.destination);
    engine.start();
  }
  if (ctx.state === "suspended") ctx.resume();
}
function effect(freq, duration = 0.17) {
  if (!enabled || !ctx) return;
  const o = ctx.createOscillator(),
    v = ctx.createGain(),
    now = ctx.currentTime;
  o.type = "triangle";
  o.frequency.setValueAtTime(freq, now);
  o.frequency.exponentialRampToValueAtTime(freq * 0.34, now + duration);
  v.gain.setValueAtTime(0.115, now);
  v.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  o.connect(v).connect(ctx.destination);
  o.start();
  o.stop(now + duration);
}
// Short, filtered crowd roar with overlapping applause bursts.
function crowdCheer() {
  if (!enabled || !ctx) return;
  const buffer = ctx.createBuffer(
    1,
    Math.floor(ctx.sampleRate * 3.8),
    ctx.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = i / ctx.sampleRate;
    samples[i] =
      (Math.random() * 2 - 1) *
      (0.5 + 0.18 * Math.sin(t * 7) + 0.25 * Math.pow(Math.sin(t * 37), 12));
  }
  const noise = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain(),
    now = ctx.currentTime;
  noise.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.value = 1050;
  filter.Q.value = 0.72;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.42, now + 0.25);
  gain.gain.linearRampToValueAtTime(0.28, now + 2.25);
  gain.gain.linearRampToValueAtTime(0, now + 3.8);
  noise.connect(filter).connect(gain).connect(ctx.destination);
  noise.start();
  return () => noise.stop();
}
function hit(speed) {
  if (ctx && ctx.currentTime - lastHit > 0.09) {
    effect(120 + speed * 5);
    lastHit = ctx.currentTime;
  }
}
updateSound();
window.addEventListener("keydown", unlock);
window.addEventListener("pointerdown", unlock);
sound.onclick = () => {
  enabled = !enabled;
  updateSound();
  if (enabled) {
    unlock();
    effect(650);
  } else if (ctx) ctx.suspend();
};

function init() {
  const lowPower =
    navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let buildings = reduced.matches ? null : new Map();
  let intro = null;
  const renderer = new T.WebGLRenderer({
    antialias: !lowPower,
    alpha: false,
    powerPreference: "low-power",
  });
  world.append(renderer.domElement);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 160);
  scene.background = new T.Color(0xa6db80);
  scene.add(new T.HemisphereLight(0xfffaff, 0xe0e0ff, 1.66));
  const sun = new T.DirectionalLight(0xfff6dc, 2.26);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -29,
    right: 29,
    top: 29,
    bottom: -29,
    near: 1,
    far: 110,
  });
  const resolution = lowPower ? 1024 : 2048;
  sun.shadow.mapSize.set(resolution, resolution);
  sun.shadow.normalBias = 0.025;
  sun.shadow.bias = -0.00015;
  sun.shadow.radius = 2;
  scene.add(sun, sun.target);
  const contact = town(scene, buildings);
  if (buildings) document.body.classList.add("opening");
  const car = makeCar();
  location = car.position;
  scene.add(car);
  contact.scale.set(3.9, 1, 5.7);
  scene.add(contact);
  const physics = dynamics(car, hit);
  // Draw a silhouette only where scenery hides the car. The real car renders last.
  car.renderOrder = 2;
  const ghost = new T.Group();
  ghost.renderOrder = 1;
  const obscured = new T.MeshBasicMaterial({
    color: 0xff6244,
    depthFunc: T.GreaterDepth,
    depthWrite: false,
  });
  for (const part of car.children.slice(0, 5)) {
    const copy = part.clone();
    copy.material = obscured;
    copy.castShadow = false;
    ghost.add(copy);
  }
  scene.add(ghost);
  const tags = stops.map(([name, , , , , color], i) => {
    const tag = document.createElement("button");
    tag.className = "tag";
    tag.style.setProperty("--color", color);
    tag.innerHTML = `<b>${number(i)}</b>${name}`;
    tag.onclick = () => details(i);
    world.append(tag);
    return tag;
  });
  const markers = stops.map(([name], i) => {
    const mark = document.createElement("button");
    mark.className = "padMarker";
    mark.setAttribute("aria-label", "Explore " + name);
    mark.innerHTML =
      '<svg viewBox="0 0 24 24"><path d="M12 4v15M5 12l7 7 7-7"/></svg><span>Explore</span>';
    mark.onclick = () => details(i);
    world.append(mark);
    return mark;
  });
  let speed = 0,
    angle = 0,
    near = -1,
    dirty = true;
  const stick = $("#touch"),
    knob = stick.querySelector("div");
  let pointer = null,
    centerX,
    centerY,
    radius,
    throttle = 0,
    steering = 0;
  function releaseStick() {
    if (pointer === null) return;
    const id = pointer;
    pointer = null;
    throttle = steering = 0;
    stick.classList.remove("active");
    knob.style.transform = "";
    if (stick.hasPointerCapture(id)) stick.releasePointerCapture(id);
  }
  function moveStick(e) {
    if (e.pointerId !== pointer) return;
    const x = e.clientX - centerX,
      y = e.clientY - centerY;
    const limit = Math.max(radius, Math.hypot(x, y));
    const dx = x / limit,
      dy = y / limit;
    knob.style.transform = `translate(${dx * radius}px,${dy * radius}px)`;
    // Independent dead zones keep straight driving steady with a thumb.
    steering = -Math.sign(dx) * Math.max(0, (Math.abs(dx) - 0.16) / 0.84);
    throttle = -Math.sign(dy) * Math.max(0, (Math.abs(dy) - 0.14) / 0.86);
  }
  stick.oncontextmenu = (e) => e.preventDefault();
  stick.onpointerdown = (e) => {
    if (pointer !== null || e.button !== 0 || modal.open) return;
    e.preventDefault();
    const rect = stick.getBoundingClientRect();
    centerX = rect.left + rect.width / 2;
    centerY = rect.top + rect.height / 2;
    radius = rect.width * 0.27;
    stick.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    stick.classList.add("active");
    moveStick(e);
  };
  stick.onpointermove = moveStick;
  stick.onpointerup =
    stick.onpointercancel =
    stick.onlostpointercapture =
      (e) => {
        if (e.pointerId === pointer) releaseStick();
      };
  document.addEventListener("visibilitychange", releaseStick);
  const keys = new Set(),
    focus = new T.Vector3(),
    v = new T.Vector3();
  const pixelRatio = Math.min(lowPower ? 1 : 1.5, devicePixelRatio);
  function resize() {
    releaseStick();
    const ratio = innerWidth / innerHeight,
      w = Math.max(44, Math.min(64, ratio * 42), ratio * 35);
    camera.right = w / 2;
    camera.left = -w / 2;
    camera.top = w / ratio / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
      buildings || intro ? Math.min(pixelRatio, 1) : pixelRatio,
    );
    renderer.setSize(innerWidth, innerHeight);
    dirty = true;
  }
  resize();
  window.onresize = resize;
  let vertical = 0,
    air = false,
    pitch = 0,
    ramp = null,
    takeoff = null,
    through = false,
    best = 0;
  const race = createRace(scene, car, effect, (i) => park(i), crowdCheer);
  const lane = bowling(effect);
  $("#rerack").onclick = () => park(-2);
  const previous = new T.Vector3();
  const result = $("#result");
  let timeout;
  function notify(message) {
    result.textContent = message;
    result.hidden = false;
    clearTimeout(timeout);
    timeout = setTimeout(() => (result.hidden = true), 2800);
  }
  function fly(dt) {
    const p = car.position;
    const on = tracks.find(
      (t) =>
        Math.abs(p.x - t.x) < 3.5 &&
        (p.z - t.z) * t.dir >= 0 &&
        (p.z - t.z) * t.dir < 8,
    );
    if (!air && ramp && !on) {
      const forward = -Math.cos(angle) * speed * ramp.dir;
      air = true;
      vertical =
        (p.z - ramp.z) * ramp.dir >= 8
          ? Math.max(0, (forward * ramp.rise) / 8)
          : 0;
      takeoff = vertical > 2 ? { x: p.x, z: p.z, ramp } : null;
      through = false;
      if (takeoff) effect(500, 0.35);
    }
    ramp = on || null;
    const floor = 0.12 + (on ? ((p.z - on.z) * on.dir * on.rise) / 8 : 0);
    if (air) {
      vertical -= 19 * dt;
      p.y += vertical * dt;
      pitch = T.MathUtils.lerp(
        pitch,
        Math.atan2(vertical, Math.max(8, Math.abs(speed))) * 0.68,
        dt * 6,
      );
      if (takeoff && !through) {
        const t = takeoff.ramp;
        if (
          Math.abs(p.z - t.z - t.dir * 16) < 0.42 &&
          Math.hypot(p.x - t.x, p.y + 1 - t.rise - 2.6) < 2.65
        ) {
          through = true;
          effect(1080, 0.4);
        }
      }
      if (p.y <= floor) {
        air = false;
        p.y = floor;
        pitch = 0;
        vertical = 0;
        effect(95);
        if (takeoff) {
          const distance = Math.hypot(p.x - takeoff.x, p.z - takeoff.z);
          best = Math.max(distance, best);
          notify(
            (through ? "★ Ring!  " : "") +
              distance.toFixed(1) +
              " m  ·  Best " +
              best.toFixed(1) +
              " m",
          );
          takeoff = null;
        }
      }
    } else {
      p.y = floor;
      pitch = on ? Math.atan((-Math.cos(angle) * on.dir * on.rise) / 8) : 0;
    }
  }

  function place(x, z, a) {
    car.position.set(x, 0.12, z);
    angle = a;
    air = false;
    takeoff = null;
    vertical = pitch = 0;
    ramp = null;
    result.hidden = true;
    speed = 0;
    dirty = true;
    keys.clear();
    releaseStick();
  }
  park = (i) => {
    finishIntro();
    race.exit();
    if (i === -3) {
      place(107, 26, 0);
      race.start();
      draw();
      return;
    }
    if (i === -4) {
      place(0, 2, -1.207);
      draw();
      return;
    }
    if (i === -1 || i === -2) {
      lane.reset();
      physics.rack();
      if (i === -2) {
        place(14, 77, 0);
        draw();
        return;
      }
      place(0, 77, 0);
      draw();
      notify("Fun zone  ·  Drive straight to jump!");
      return;
    }
    const pad = pads[i];
    place(pad.x, pad.z, pad.yaw);
    draw();
  };
  resetWorld = () => {
    race.exit();
    place(0, 2, -1.207);
    physics.reset();
    lane.reset();
  };
  resetWorld();
  const moving = [
    "KeyW",
    "KeyS",
    "KeyA",
    "KeyD",
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
  ];
  function openStop() {
    if (race.atGrid(car.position)) {
      park(-3);
      return;
    }
    if (near >= 0) {
      speed = 0;
      details(near);
    }
  }
  prompt.onclick = openStop;
  window.onkeydown = (e) => {
    if (modal.open || e.altKey || e.ctrlKey || e.metaKey) return;
    if (moving.includes(e.code)) {
      e.preventDefault();
      keys.add(e.code);
    }
    if (e.code === "KeyE" && !e.repeat) openStop();
  };
  window.onkeyup = (e) => keys.delete(e.code);
  window.onblur = () => {
    releaseStick();
    keys.clear();
    speed = 0;
  };
  const clamp = T.MathUtils.clamp;
  function contain(p, r) {
    for (const [x, z, w, d] of ponds) {
      const len = Math.hypot(
        (p.x - x) / (w + r * 0.65),
        (p.z - z) / (d + r * 0.65),
      );
      if (len < 1 && len > 0) {
        p.x = x + (p.x - x) / len;
        p.z = z + (p.z - z) / len;
      }
    }
    for (let b of walls) {
      const [x, z] = b.local(p.x, p.z);
      const dx = x - clamp(x, -b.w, b.w),
        dz = z - clamp(z, -b.d, b.d);
      const d = dx * dx + dz * dz;
      if (d > 0 && d < r * r) {
        const push = r / Math.sqrt(d) - 1;
        p.x += (dx * b.c + dz * b.s) * push;
        p.z += (dz * b.c - dx * b.s) * push;
      }
    }
  }
  function step(dt) {
    if (!race.tick(dt)) return;
    const held = (a, b) => Number(keys.has(a) || keys.has(b));
    const drive =
        throttle || held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown"),
      steer =
        steering || held("KeyA", "ArrowLeft") - held("KeyD", "ArrowRight");
    previous.copy(car.position);
    if (!air) {
      if (drive)
        speed = clamp(
          speed + drive * dt * (drive * speed < 0 ? 27 : 13),
          -10,
          race.finishing
            ? 10
            : race.active
              ? 26
              : car.position.z > 31
                ? 21
                : 15,
        );
      else
        speed =
          Math.sign(speed) *
          Math.max(0, Math.abs(speed) - dt * (race.finishing ? 3 : 10));
    }
    angle += (air ? 0.3 : 1) * steer * dt * 2.35 * (speed < 0 ? -1 : 1);
    const p = car.position,
      s = Math.sin(angle),
      c = Math.cos(angle);
    p.x -= s * speed * dt;
    p.z -= c * speed * dt;
    if (race.running) speed = race.advance(speed);
    else contain(p, 1.45);
    // Tall sides and the back of a ramp cannot be climbed from ground level.
    if (!air && !ramp)
      for (const t of tracks) {
        const along = (p.z - t.z) * t.dir;
        if (along > 1.3 && along < 8 && Math.abs(p.x - t.x) < 3.5) {
          if ((previous.z - t.z) * t.dir >= 8) p.z = t.z + 8 * t.dir;
          else p.x = t.x + Math.sign(previous.x - t.x) * 3.501;
        }
      }
    fly(dt);
    physics.step(dt, angle, previous);
    lane.update();
  }
  function draw(now) {
    const p = car.position;
    physics.draw();
    lane.display(p);
    race.draw();
    scene.userData.circuit.visible =
      p.x > 55 && p.x < 395 && Math.abs(p.z) < 200;
    scene.userData.ground.position.set(p.x, -0.03, p.z);
    car.rotation.set(pitch, angle, 0, "YXZ");
    contact.position.set(p.x, air ? 0.118 : p.y, p.z);
    contact.rotation.copy(car.rotation);
    if (air) contact.rotation.x = 0;
    ghost.position.copy(p);
    ghost.rotation.copy(car.rotation);
    const shift = Math.min(camera.top * 0.96, innerWidth < 720 ? 6 : 11.5);
    if (race.active) {
      const [dx, dz] = race.focus();
      focus.set(p.x + dx * 0.74, 0, p.z + dz * 0.74);
    } else focus.set(p.x + shift * 0.06, 0, p.z - shift);
    camera.position.copy(focus).add(v.set(-11, 39, 52));
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    sun.target.position.copy(focus);
    sun.position.copy(focus).add(v.set(-26, 45, 19));
    if (buildings) {
      intro = opening(renderer, camera, buildings, props, lowPower);
      buildings = null;
      intro.render(now, scene);
      return;
    }
    near = -1;
    stops.forEach(([name, , , x, z], i) => {
      const tag = tags[i];
      v.set(x, [7.8, 9, 8.2, 8, 7.8, 10.8, 7.9][i], z).project(camera);
      const X = ((1 + v.x) * innerWidth) / 2,
        Y = ((1 - v.y) * innerHeight) / 2 - 12;
      tag.hidden =
        X < (innerWidth < 720 ? -18 : 20) ||
        X > innerWidth + (innerWidth < 720 ? 18 : -25) ||
        Y <
          (innerWidth < 720
            ? 98
            : X < 340 || X > innerWidth - 330
              ? 104
              : 46) ||
        Y > innerHeight * 0.87 ||
        z > p.z + 6 ||
        (Math.abs(X - innerWidth * 0.54) < 116 &&
          Math.abs(Y - innerHeight * (innerWidth < 720 ? 0.55 : 0.75)) < 85);
      tag.style.left = clamp(X, 74, innerWidth - 74) + "px";
      tag.style.top =
        Math.max(
          Y,
          innerWidth >= 720 && (X < 360 || X > innerWidth - 380) ? 147 : 0,
        ) + "px";
      const [dx, dz] = pads[i].local(p.x, p.z);
      const parked = Math.abs(dx) < 2.78 && Math.abs(dz) < 2.73;
      if (parked) near = i;
      const mark = markers[i];
      v.set(pads[i].x, 0.35, pads[i].z).project(camera);
      const left = ((1 + v.x) * innerWidth) / 2,
        top = ((1 - v.y) * innerHeight) / 2;
      const close = Math.hypot(dx, dz) < 8;
      mark.hidden =
        left < 18 ||
        left > innerWidth - 18 ||
        top < 120 ||
        top > innerHeight - 65 ||
        race.active;
      mark.style.left = left + "px";
      mark.style.top =
        top - (parked ? (innerHeight / camera.top) * 1.35 : 0) + "px";
      mark.classList.toggle(
        "approach",
        close && left > 60 && left < innerWidth - 60,
      );
      mark.classList.toggle("parked", parked);
    });
    prompt.hidden = near < 0;
    if (race.atGrid(p)) {
      prompt.hidden = false;
      prompt.dataset.index = "race";
      prompt.innerHTML = "<kbd>E</kbd> Start race";
    }
    if (near >= 0 && prompt.dataset.index !== String(near)) {
      prompt.dataset.index = near;
      prompt.innerHTML = "<kbd>E</kbd> Explore " + stops[near][0];
    }
    renderer.render(scene, camera);
  }
  const skip = new AbortController();
  function finishIntro() {
    if (!buildings && !intro) return;
    buildings = null;
    intro?.finish();
    intro = null;
    skip.abort();
    document.body.classList.remove("opening");
    if (renderer.getPixelRatio() !== pixelRatio)
      renderer.setPixelRatio(pixelRatio);
    dirty = true;
  }
  if (buildings) {
    const options = { capture: true, signal: skip.signal };
    window.addEventListener("pointerdown", finishIntro, options);
    window.addEventListener("keydown", finishIntro, options);
    reduced.addEventListener("change", finishIntro, options);
  }
  let last = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (buildings || intro) {
      if (modal.open) finishIntro();
      else if (buildings) {
        draw(now);
        dirty = false;
        requestAnimationFrame(frame);
        return;
      } else if (intro) {
        if (intro.render(now, scene)) {
          requestAnimationFrame(frame);
          return;
        }
        finishIntro();
      }
    }
    if (modal.open) {
      releaseStick();
      keys.clear();
      if (!air) speed = 0;
    }
    if (ctx && enabled) {
      engine.frequency.value = 50 + Math.abs(speed) * 6;
      volume.gain.setTargetAtTime(
        modal.open ? 0 : Math.abs(speed) * 0.006,
        ctx.currentTime,
        0.05,
      );
    }
    if (
      dirty ||
      (!modal.open &&
        (speed ||
          throttle ||
          steering ||
          keys.size ||
          air ||
          race.active ||
          physics.active()))
    ) {
      if (!modal.open) {
        const n = Math.max(1, Math.ceil(dt * 90));
        for (let i = 0; i < n; i++) step(dt / n);
      }
      draw();
      dirty = false;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
try {
  init();
} catch (error) {
  document.body.classList.remove("opening");
  console.error(error);
  // Keep every portfolio entry accessible when WebGL is unavailable.
  park = (i) => (i >= 0 ? details(i) : $("#map").click());
  document.body.classList.add("directory");
  world.innerHTML = '<button class="primary">Browse my experience</button>';
  world.firstChild.onclick = () => $("#map").click();
  $("#map").click();
}
