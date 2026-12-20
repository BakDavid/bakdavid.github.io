import { translate, t, hungarian } from "./i18n.js";
export const $ = (s) => document.querySelector(s);
export const stops = [
  [
    "WebGurus",
    "Mar 2020 – Nov 2026",
    "Web Developer",
    -19.5,
    -16,
    "#1875d9",
    "I built and maintained web apps, from Vue interfaces to NetSuite integrations.",
    "I learned to trace bugs across the browser, API and database.",
    "Vue · ColdFusion · REST APIs",
  ],
  [
    "Astrocade",
    "Jan 2026 – Present",
    "AI-Assisted Game Developer",
    19.5,
    -12,
    "#8244de",
    "237 games · ~40M plays · 2,500+ followers",
    "Rapid prototyping taught me to test the controls before adding more levels.",
    "Game design · AI prototyping",
  ],
  [
    "Anitya",
    "Oct 2024 – Jan 2025",
    "Game Developer",
    -40.8,
    -7.4,
    "#d73c66",
    "My dream simulator won the Anitya competition.",
    "Building it alongside a space quiz taught me when to let curiosity guide the player.",
    "Interaction design · Prototyping",
  ],
  [
    "YAHAHA",
    "Nov 2022 – Jul 2023",
    "UGC Game Developer",
    -17,
    14,
    "#dc6514",
    "16 games · 18,000+ plays · Global Game Jam placement",
    "Feedback from other creators helped me balance difficulty across levels.",
    "Level design · Game balance",
  ],
  [
    "Lynx Solutions",
    "Jul – Aug 2017",
    "Web Development Intern",
    14,
    19,
    "#008875",
    "I built my first database-backed features in a professional team.",
    "I learned to connect forms to MySQL and collaborate with Git.",
    "Laravel · PHP · MySQL",
  ],
  [
    "Your company",
    "Under construction",
    "My next role",
    33,
    -19,
    "#d78008",
    "Let’s build it together.",
    "Hiring a web or game developer? I’d love to hear what you’re working on.",
    "",
  ],
  ["University", "2015 – 2019", "Computer Science", -1, 15.8, "#3d5699"],
];
export const order = [1, 0, 2, 3, 4, 5];
export const number = (i) =>
  i === 6 ? "★" : i === 5 ? "+" : order.indexOf(i) + 1;
export const route = [
  [19.5, -2],
  [1, 2],
  [-19.5, -6],
  [-29, 0],
  [-34, 8],
  [-31, 18],
  [-17, 24],
  [-1, 25.8],
  [14, 29],
  [30, 22],
  [40, 6],
  [35, -9],
  [28, -6],
];
const modal = $("dialog"),
  article = $("article");
const links =
  '<section class="contacts"><a class="primary" href="https://www.linkedin.com/in/david-bak-24a286197/" target="_blank" rel="noopener">LinkedIn ↗</a><a href="mailto:bak.david96@gmail.com" title="bak.david96@gmail.com">Email ↗</a><a href="https://github.com/BakDavid" target="_blank" rel="noopener">GitHub ↗</a></section>';
function show(html, color = "#1975c4") {
  modal.style.setProperty("--accent", color);
  article.innerHTML = html;
  translate(article);
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  $("#close").focus();
}
const icons = ["&lt;/&gt;", "★", "♥", "◆", "{ }", "+"];
function hero(icon, title, subtitle) {
  return `<div class="hero"><b>${icon}</b><div><h1>${title}</h1><span>${subtitle}</span></div></div>`;
}
const credentials = [
  [
    "Kaggle",
    "2025",
    "Pandas · Python · Intro to Programming · Intro to Machine Learning",
  ],
  [
    "freeCodeCamp",
    "2024",
    "Responsive Web Design · JavaScript Algorithms and Data Structures · Front End Development Libraries",
  ],
  [
    "Udemy",
    "2022",
    "React – The Complete Guide · CSS – The Complete Guide · Create a Complete 2D Platformer in Godot",
  ],
  ["Cambridge English", "2015", "English B2"],
  ["ECDL", "2014", "Core Certificate"],
];
function education(certificates = false) {
  const degree =
    '<small>2015 – 2019</small><h2>Bachelor’s in Computer Science</h2><p>Sapientia Hungarian University of Transylvania (EMTE)</p><div class="chips"><span>Final grade · 8.62</span></div>';
  const list = credentials
    .map(
      ([name, year, topics]) =>
        `<div class="credential"><small>${name} <time>${year}</time></small><p>${topics}</p></div>`,
    )
    .join("");
  show(
    hero("★", "Education", "Bak David") +
      `<div class="body">
 <div class="tabs"><button id="degree" aria-pressed="${!certificates}">University</button><button id="certs" aria-pressed="${certificates}">Certificates</button></div>
 ${certificates ? list : degree}
 <section><button id="back">Map</button><button id="next">My profile →</button></section></div>`,
    stops[6][5],
  );
  $("#degree").onclick = () => education();
  $("#certs").onclick = () => education(true);
  $("#back").onclick = () => $("#map").click();
  $("#next").onclick = () => $("#profile").click();
}
export function details(i) {
  if (i === 6) return education();
  const [name, date, role, , , , intro, lesson, skills] = stops[i];
  const n = number(i);
  show(
    hero(icons[i], name, date) +
      `<div class="body">
 ${skills ? `<small>${role}</small>` : ""}
 <h2>${intro}</h2><p>${lesson}</p>
 ${
   skills
     ? `<div class="chips">${skills
         .split(" · ")
         .map((s) => "<span>" + s + "</span>")
         .join("")}</div>
 <section><button id="back">Map</button><button id="next">${hungarian() ? "Következő" : "Next"} · ${t(stops[order[n]][0])} →</button></section>`
     : links
 }</div>`,
    stops[i][5],
  );
  if (skills) {
    $("#back").onclick = () => $("#map").click();
    $("#next").onclick = () => details(order[n]);
  }
}
export function setup(jump, reset, position) {
  $("#fun").onclick = () => jump(-1);
  function atlas() {
    const { x, z } = position();
    return `<div id="atlas"><svg viewBox="-50 -30 100 70" preserveAspectRatio="none">
 <path stroke="#f8e1ae" stroke-linejoin="round" stroke-width="6" d="M${route.join(" L")}Z"/>
 <ellipse cx="1" cy="-24" rx="8" ry="6" fill="#59c7ee"/>
 <ellipse cx="-9" cy="7" rx="5.6" ry="3.8" fill="#59c7ee"/>
 <ellipse cx="25" cy="8" rx="8" ry="6" fill="#59c7ee"/>
 <circle fill="#ee392a" stroke="white" stroke-width=".6" cx="${x}" cy="${z}" r="1.7"/></svg>
 ${stops.map(([name, , , x, z, color], i) => `<button style="left:${50 + x}%;top:${(30 + z) / 0.7}%;background:${color}" data-go="${i}" aria-label="${hungarian() ? t(name) + " – odaugrás" : "Visit " + name}">${number(i)}</button>`).join("")}</div>`;
  }
  $("#close").onclick = () => modal.close();
  modal.onclick = (e) => {
    if (e.target === modal) modal.close();
  };
  $("#profile").onclick = () =>
    show(
      hero(
        $("#avatar").outerHTML.replace('id="avatar"', 'class="portrait"'),
        "Bak David",
        "Web & Game Developer",
      ) +
        `<div class="body"><h2>6+ years in web development.<br>Nearly 40M game plays.</h2><p>I build full-stack web apps and prototype games across genres, from logic puzzles to survival games.</p><button id="study">University & certificates →</button>${links}</div>`,
    );
  $("#map").onclick = () => {
    show(
      '<div class="body"><h1>Career map</h1><button class="playzone raceLink" data-go="-3">⚑ Race</button>' +
        atlas() +
        [...order.slice(0, 5), 6, 5]
          .map(
            (i) =>
              `<div class="row" style="--pin:${stops[i][5]}"><button data-read="${i}"><b>${number(i)}</b>${stops[i][0]}</button><button data-go="${i}">Visit →</button></div>`,
          )
          .join("") +
        '<section><button class="primary playzone" data-go="-1">⚑ Fun zone</button><button class="playzone" data-go="-2">Bowling</button><button id="reset">Reset drive</button></section></div>',
    );
    article
      .querySelectorAll("[data-read]")
      .forEach((b) => (b.onclick = () => details(+b.dataset.read)));
    article.querySelectorAll("[data-go]").forEach(
      (b) =>
        (b.onclick = () => {
          modal.close();
          jump(+b.dataset.go);
        }),
    );
    $("#reset").onclick = () => {
      modal.close();
      reset();
    };
  };
  $("#help").onclick = () =>
    show(
      hero("?", "How to play", "Follow stops 1–5") +
        '<div class="body"><p>Drive with WASD or the arrows. Release the accelerator to slow down.</p><p>Park on a yellow square and press E or tap the prompt. Knock over trees, bricks and letters.</p><p>Choose Race on the map for a one-lap duel against the blue car. Follow the yellow arrows. Use the flag for ramps. Choose Bowling on the map and knock or push all ten pins out of position for a strike. Take as many passes as you like. Reset everything from the map.</p><button class="primary" id="play">Got it</button></div>',
    );
  modal.addEventListener("click", (e) => {
    if (e.target.id === "study") education();
    if (e.target.id === "play") modal.close();
  });
}
const pixels = [
  "   ssss   ",
  "  ssssss  ",
  " shhsssss ",
  " shssssss ",
  " ssssssss ",
  " skksskkss",
  " swksskwss",
  "ssssssssss",
  " ssksskss ",
  "  sskkss  ",
  "   ssss   ",
  "  rrssrrr ",
  " rrrrrrrrr",
  "rrrrrrrrrr",
];
pixels.forEach((row, y) =>
  [...row].forEach((p, x) => {
    if (p !== " ")
      $("#avatar").innerHTML +=
        `<rect x="${2.5 + x * 1.5}" y="${1.5 + y * 1.45}" width="1.55" height="1.5" fill="${{ k: "#282035", s: "#ffb573", h: "#ffce91", r: "#2972d4", w: "white" }[p]}"/>`;
  }),
);
