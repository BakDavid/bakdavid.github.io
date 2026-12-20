import { t, decimal } from "./i18n.js";
import * as T from "three";
import { sample, project, length } from "./circuit.js";
import { makeCar } from "./town.js";
import { $ } from "./ui.js";

export function createRace(scene, car, effect, visit, cheerSound) {
  const rival = makeCar(0x1287ff);
  scene.add(rival);
  const hud = $("#race"),
    message = $("#raceMessage"),
    status = $("#raceStatus");
  const map = $("#lapMap");
  const route = Array.from({ length: 240 }, (_, i) => {
    const p = sample((i * length) / 240);
    return p.x.toFixed(1) + "," + p.z.toFixed(1);
  });
  map.innerHTML = `<polygon points="${route.join(" ")}" fill="none" stroke="#f8f6df" stroke-width="8" stroke-linejoin="round"/><circle id="opponent" fill="#1482ff" r="13"/><circle id="driver" fill="#ff4939" r="13"/>`;
  const dot = (id, p) => {
    const node = $(id);
    node.setAttribute("cx", p.x);
    node.setAttribute("cy", p.z);
  };
  let laneOffset = 2.85;
  let active = false,
    clock = 0,
    progress = 0,
    opponent = 0,
    rivalSpeed = 0,
    rivalFinish,
    finished = false,
    after = 0,
    stopCheer = null,
    count = 0,
    best = Infinity;
  function lights(color) {
    for (let light of scene.userData.lights) light.material.color.setHex(color);
  }
  function moveRival() {
    const p = sample(opponent, laneOffset);
    rival.position.set(p.x, 0.12, p.z);
    rival.rotation.y = p.yaw;
  }
  function start() {
    laneOffset = 2.85;
    active = true;
    finished = false;
    hud.hidden = false;
    clock = -3;
    count = 4;
    progress = opponent = -6;
    rivalSpeed = 0;
    rivalFinish = Infinity;
    document.body.classList.add("racing");
    moveRival();
    lights(0xff3f29);
    message.hidden = false;
    message.textContent = "3";
  }
  function exit() {
    if (finished) scene.userData.cheer(0);
    stopCheer?.();
    stopCheer = null;
    after = 0;
    active = false;
    finished = false;
    hud.hidden = message.hidden = true;
    document.body.classList.remove("racing");
    lights(0xff3f29);
  }
  $("#restartRace").onclick = () => visit(-3);
  $("#leaveRace").onclick = () => visit(-4);
  function tick(dt) {
    if (!active) return true;
    if (finished) {
      after += dt;
      const won = clock <= rivalFinish;
      if (won) lights(Math.floor(after * 6) % 2 ? 0xffdb29 : 0x24f274);
      if (after > (won ? 4 : 2.5)) exit();
      return true;
    }
    clock += dt;
    const current = Math.max(0, Math.ceil(-clock));
    if (current !== count) {
      count = current;
      message.textContent = count ? String(count) : t("GO!");
      effect(count ? 440 : 980, 0.28);
      if (!count) lights(0x24f274);
    }
    if (clock < 0) return false;
    if (clock > 1) message.hidden = true;
    if (opponent < length) {
      const heading = sample(opponent).yaw,
        next = sample(opponent + 17).yaw;
      const turn = Math.abs(
        Math.atan2(Math.sin(next - heading), Math.cos(next - heading)),
      );
      // Move to the open side before overtaking a slower player.
      const road = sample(progress);
      const playerSide =
        (car.position.x - road.x) * Math.cos(road.yaw) -
        (car.position.z - road.z) * Math.sin(road.yaw);
      if (Math.abs(opponent - progress) > 6) {
        const lane =
          Math.abs(opponent - progress) < 22 && playerSide > 0 ? -2.85 : 2.85;
        laneOffset += T.MathUtils.clamp(lane - laneOffset, -7 * dt, 7 * dt);
      }
      const target = 20 - 8 * Math.min(turn, 1);
      rivalSpeed += T.MathUtils.clamp(target - rivalSpeed, -dt * 12, dt * 10);
      opponent += rivalSpeed * dt;
      if (opponent >= length) {
        opponent = length;
        rivalFinish = clock;
      }
      moveRival();
    }
    return true;
  }
  function advance(speed) {
    const p = car.position;
    // Local projection prevents a cut across the infield from skipping a bend.
    progress = Math.max(-11, project(p, progress));
    const center = sample(progress);
    const dx = p.x - center.x,
      dz = p.z - center.z;
    const r = Math.hypot(dx, dz);
    if (r > 6.45) {
      p.x = center.x + (dx * 6.45) / r;
      p.z = center.z + (dz * 6.45) / r;
      speed = Math.min(speed, 12);
    }
    if (Math.abs(opponent - progress) < 3.8) {
      const lateral = dx * Math.cos(center.yaw) - dz * Math.sin(center.yaw);
      const gap = lateral - laneOffset;
      if (Math.abs(gap) < 2.35) {
        const side = laneOffset + (gap > 0 ? 2.36 : -2.36);
        p.x = center.x + Math.cos(center.yaw) * side;
        p.z = center.z - Math.sin(center.yaw) * side;
      }
    }
    if (progress >= length) {
      finished = true;
      best = Math.min(best, clock);
      message.hidden = false;
      message.textContent = t(clock <= rivalFinish ? "You win!" : "2nd place");
      effect(clock <= rivalFinish ? 1180 : 420, 0.7);
      if (clock <= rivalFinish) stopCheer = cheerSound();
      speed = Math.min(speed, 10);
    }
    return speed;
  }
  function draw() {
    rival.visible = active && !finished;
    if (finished && clock <= rivalFinish) scene.userData.cheer(after);
    if (!active) return;
    if (finished)
      message.textContent = t(clock <= rivalFinish ? "You win!" : "2nd place");
    else if (!count) message.textContent = t("GO!");
    dot("#opponent", rival.position);
    dot("#driver", car.position);
    const rank = progress >= opponent && clock <= rivalFinish ? "1st" : "2nd";
    status.textContent = finished
      ? `${decimal(clock, 2)} s · ${t("Best")} ${decimal(best, 2)} s`
      : clock < 0
        ? `${t("1 lap")} · ${Math.round(length)} m`
        : `${t(rank)} · ${Math.min(99, Math.floor((100 * Math.max(0, progress)) / length))}% · ${decimal(clock, 1)} s`;
  }
  return {
    get active() {
      return active;
    },
    get finishing() {
      return finished;
    },
    get running() {
      return active && !finished;
    },
    start,
    exit,
    tick,
    advance,
    draw,
    atGrid: (p) =>
      !active && Math.abs(p.x - 110) < 7.6 && Math.abs(p.z - 29) < 13,
    focus() {
      const here = sample(progress),
        ahead = sample(progress + 11);
      return [ahead.x - here.x, ahead.z - here.z];
    },
  };
}
