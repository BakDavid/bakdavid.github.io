import { t, onLanguage } from "./i18n.js";
import { props } from "./town.js";

// Keep credit for fallen or displaced pins across passes until the rack is reset.
export function bowling(chime) {
  const pins = props.filter((p) => p.kind === "pin");
  const panel = document.querySelector("#bowling");
  const label = panel.querySelector("span");
  const score = panel.querySelector("strong");
  const burst = document.querySelector("#strike");
  const down = new Set();
  let hideTimer;
  function reset() {
    clearTimeout(hideTimer);
    down.clear();
    label.textContent = "Bowling";
    score.textContent = "0 / 10";
    burst.hidden = true;
    burst.replaceChildren();
  }
  function celebrate() {
    burst.hidden = false;
    hideTimer = setTimeout(() => (burst.hidden = true), 2300);
    burst.textContent = t("STRIKE!");
    for (let i = 0; i < 42; i++) {
      const piece = document.createElement("i");
      piece.style.setProperty(
        "--dx",
        (Math.random() - 0.5) * Math.min(800, innerWidth) + "px",
      );
      piece.style.setProperty("--dy", Math.random() * -170 - 30 + "px");
      piece.style.background = [
        "#ffda46",
        "#ee4868",
        "#33ccff",
        "#6ae49f",
        "#8354ff",
      ][i % 5];
      piece.style.animationDelay = Math.random() * 0.15 + "s";
      burst.append(piece);
    }
    for (const [i, note] of [523, 659, 784, 1047].entries())
      setTimeout(() => {
        if (!burst.hidden) chime(note, 0.35);
      }, i * 85);
  }
  function update() {
    if (down.size === pins.length) return;
    const before = down.size;
    for (const p of pins) {
      if (down.has(p)) continue;
      const { quaternion: q, position: v } = p.body;
      const up = 1 - 2 * (q.x * q.x + q.z * q.z);
      if (up < Math.SQRT1_2 || Math.hypot(v.x - p.x, v.z - p.z) >= p.w)
        down.add(p);
    }
    if (down.size === before) return;
    score.textContent = down.size + " / " + pins.length;
    updateLabel();
    if (down.size === pins.length) celebrate();
  }
  function updateLabel() {
    label.textContent = down.size
      ? t(down.size === pins.length ? "Strike!" : "Pins down")
      : "Bowling";
    if (!burst.hidden) burst.firstChild.data = t("STRIKE!");
  }
  reset();
  onLanguage(updateLabel);
  return {
    reset,
    update,

    display(p) {
      panel.hidden = Math.abs(p.x - 14) > 9 || p.z < 26 || p.z > 82;
    },
  };
}
