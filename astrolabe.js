"use strict";

const worldImage = key => "assets/img/worlds/" + key + ".webp";
const astrolabeWidth = 600;
const astrolabeHeight = 520;
const astrolabeCenter = [300, 260];
const worldOrbits = [[0, 0], [92, -98], [123, 25], [151, 135], [180, 211], [209, -44]];

function astrolabeEngraving() {
  const [cx, cy] = astrolabeCenter;
  const rings = worldOrbits.slice(1).map(([radius]) => '<circle r="' + radius + '"/>').join("");
  const ticks = Array.from({ length: 180 }, (_, i) => {
    const length = i % 15 === 0 ? 12 : i % 5 === 0 ? 7 : 3;
    return '<path d="M0 -231v' + length + '" transform="rotate(' + i * 2 + ')"/>';
  }).join("");
  const degrees = '<text x="0" y="-239">000°</text><text x="256" y="5">090°</text>' +
    '<text x="0" y="247">180°</text><text x="-256" y="5">270°</text>';
  return '<svg class="astrolabe-engraving" viewBox="0 0 ' + astrolabeWidth + " " + astrolabeHeight +
    '" aria-hidden="true"><g transform="translate(' + cx + " " + cy + ')">' +
    '<path class="astrolabe-axes" d="M-232 0h464M0 -232v464"/>' + rings + '<circle r="233"/>' +
    '<g class="astrolabe-bezel"><circle r="219"/>' + ticks + "</g>" + degrees + "</g></svg>";
}

function astrolabeBody([key, name], index) {
  const [radius, degrees] = worldOrbits[index];
  const radians = degrees * Math.PI / 180;
  const x = (astrolabeCenter[0] + radius * Math.cos(radians)) / astrolabeWidth * 100;
  const y = (astrolabeCenter[1] + radius * Math.sin(radians)) / astrolabeHeight * 100;
  const sealed = index !== 0;
  const clip = "world-disc-" + key;
  const image = !sealed || catalog.world.worldArt.includes(key) ?
    '<image href="' + worldImage(key) + '" width="100" height="100" preserveAspectRatio="xMidYMid slice" clip-path="url(#' + clip + ')"/>' : "";
  return '<button class="astrolabe-body' + (sealed ? " is-sealed" : "") + '" type="button" data-world="' + key +
    '" style="--orbit-x:' + x + "%;--orbit-y:" + y + '%" aria-controls="world-dossier" aria-pressed="' + !sealed +
    '" tabindex="' + (sealed ? -1 : 0) + '"' + (sealed ? ' aria-label="' + esc(name + ", sealed") + '"' : "") + '>' +
    '<svg class="world-disc" viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="' + clip +
    '"><circle cx="50" cy="50" r="47"/></clipPath></defs><circle class="disc-ground" cx="50" cy="50" r="47"/>' +
    image + '<circle class="disc-ring" cx="50" cy="50" r="47"/></svg>' +
    (sealed ? seal() : "") + '<span class="astrolabe-name">' + esc(name) + "</span></button>";
}

function astrolabe() {
  return '<div class="astrolabe-layout"><div class="astrolabe-instrument" role="group" aria-label="World selector" aria-describedby="world-selector-help">' +
    '<p id="world-selector-help" class="visually-hidden">Use the arrow keys to cycle through worlds.</p>' +
    astrolabeEngraving() + worlds.map(astrolabeBody).join("") + '</div>' +
    '<section id="world-dossier" class="world-dossier" aria-labelledby="selected-world-name">' +
    worldDossier(0) + '</section><span class="visually-hidden" role="status" id="world-status"></span></div>';
}

function worldDossier(index) {
  const [key, name] = worlds[index];
  const title = '<h2 id="selected-world-name">' + esc(name) + "</h2>";
  if (index !== 0) return '<div class="world-dossier-sealed">' + seal() + title +
    '<p class="mono gold">Sealed · Coming soon</p><p class="world-abstract">Its archive is sealed until the world opens.</p>' +
    (catalog.world.worldArt.includes(key) ? '<div class="sealed-plate">' + plate({ title: name + " · sealed", image: worldImage(key) }) + "</div>" : "") + "</div>";
  const record = catalog.articles.find(row => row.slug === "nexara");
  return '<div class="world-dossier-title">' + title + catalogTag(record.catalogId) + "</div>" +
    '<p class="world-subtitle">Homeworld of the Starians</p><p class="world-abstract">' +
    esc(catalog.world.card) + "</p>" + button("Open the archive", base, true) +
    plate({ title: name, image: worldImage(key) }, { eager: true });
}

function mountAstrolabe() {
  const instrument = $(".astrolabe-instrument", main);
  const bodies = $$(".astrolabe-body", instrument);
  const panel = $("#world-dossier", main);
  const status = $("#world-status", main);
  let selected = 0;

  function select(index) {
    if (index === selected) return;
    bodies[selected].tabIndex = -1;
    bodies[selected].setAttribute("aria-pressed", "false");
    selected = index;
    bodies[selected].tabIndex = 0;
    bodies[selected].setAttribute("aria-pressed", "true");
    panel.innerHTML = worldDossier(selected);
    status.textContent = worlds[selected][1] + (selected ? " · Sealed · Coming soon" : " · Archive open");
  }

  instrument.addEventListener("click", event => {
    const body = event.target.closest(".astrolabe-body");
    if (body) select(worlds.findIndex(([key]) => key === body.dataset.world));
  });
  instrument.addEventListener("keydown", event => {
    const directions = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
    const step = directions[event.key];
    if (!step || !event.target.closest(".astrolabe-body")) return;
    event.preventDefault();
    select((selected + step + worlds.length) % worlds.length);
    bodies[selected].focus({ preventScroll: true });
  });
}
