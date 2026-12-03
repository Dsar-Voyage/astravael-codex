"use strict";

const worldImage = key => "assets/img/worlds/" + key + ".webp";
const astrolabeWidth = 600;
const astrolabeHeight = 520;
const astrolabeCenter = [300, 260];
const worldOrbits = [[0, 0], [92, -98], [123, 25], [151, 135], [180, 211], [209, -44]];

function orbitPosition(radius, degrees) {
  const radians = degrees * Math.PI / 180;
  return [radius * Math.cos(radians), radius * Math.sin(radians)];
}

function astrolabeEngraving() {
  const [cx, cy] = astrolabeCenter;
  const rings = worldOrbits.slice(1).map(([radius]) => '<circle r="' + radius + '"/>').join("");
  const constellation = [4, 1, 5, 0, 2, 3].map(index => orbitPosition(...worldOrbits[index]).join(" ")).join("L");
  const ticks = Array.from({ length: 180 }, (_, i) => {
    const length = i % 15 === 0 ? 12 : i % 5 === 0 ? 7 : 3;
    return '<path d="M0 -231v' + length + '" transform="rotate(' + i * 2 + ')"/>';
  }).join("");
  const degrees = '<text x="0" y="-239">000°</text><text x="256" y="5">090°</text>' +
    '<text x="0" y="247">180°</text><text x="-256" y="5">270°</text>';
  return '<svg class="astrolabe-engraving" viewBox="0 0 ' + astrolabeWidth + " " + astrolabeHeight +
    '" aria-hidden="true"><g transform="translate(' + cx + " " + cy + ')">' +
    '<path class="astrolabe-axes" d="M-232 0h464M0 -232v464"/>' + rings + '<circle r="233"/>' +
    '<path class="astrolabe-constellation" pathLength="1" d="M' + constellation + '"/>' +
    '<g class="astrolabe-bezel"><circle r="219"/>' + ticks + "</g>" + degrees + "</g></svg>";
}

function astrolabeBody([key, name], index) {
  const [radius, degrees] = worldOrbits[index];
  const orbit = '--orbit-angle:' + degrees + 'deg;--orbit-radius-x:' + radius / astrolabeWidth * 100 +
    '%;--orbit-radius-y:' + radius / astrolabeHeight * 100 + '%;--orbit-period:' + (68 + index * 17) + 's';
  const sealed = index !== 0;
  const clip = "world-disc-" + key;
  const image = !sealed || catalog.world.worldArt.includes(key) ?
    '<image href="' + worldImage(key) + '" width="100" height="100" preserveAspectRatio="xMidYMid slice" clip-path="url(#' + clip + ')"/>' : "";
  return '<button class="astrolabe-body' + (sealed ? " is-sealed" : "") + '" type="button" data-world="' + key +
    '" style="' + orbit + '" aria-controls="world-dossier" aria-pressed="' + !sealed +
    '" tabindex="' + (sealed ? -1 : 0) + '"' + (sealed ? ' aria-label="' + esc(name + ", sealed") + '"' : "") + '>' +
    '<svg class="world-disc" viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="' + clip +
    '"><circle cx="50" cy="50" r="47"/></clipPath></defs><circle class="disc-ground" cx="50" cy="50" r="47"/>' +
    image + '<circle class="disc-ring" cx="50" cy="50" r="47"/></svg>' +
    (sealed ? seal() : "") + '<span class="astrolabe-name">' + esc(name) + "</span></button>";
}

function astrolabe() {
  return '<div class="astrolabe-layout"><div class="astrolabe-instrument" role="group" aria-label="World selector" aria-describedby="world-selector-help">' +
    '<p id="world-selector-help" class="visually-hidden">Use the arrow keys to cycle through worlds.</p>' +
    '<div class="astrolabe-glass" data-parallax>' + astrolabeEngraving() + worlds.map(astrolabeBody).join("") + '</div></div>' +
    '<section id="world-dossier" class="world-dossier" aria-labelledby="selected-world-name">' +
    worldDossier(0) + '</section><span class="visually-hidden" role="status" id="world-status"></span></div>';
}

function worldDossier(index) {
  const [key, name] = worlds[index];
  const title = '<h2 id="selected-world-name">' + esc(name) + "</h2>";
  const system = catalog.knownSpace.systems.find(entry => entry.key === key);
  const world = system.worlds[0];
  if (index !== 0) return '<div class="world-dossier-sealed">' + seal() + title +
    '<p class="mono gold world-sealed-status">World codex sealed · Coming soon</p>' +
    (system.status === "quarantined" ? '<p class="world-subtitle">' + esc(chartStatuses[system.status]) +
      '</p><p class="world-abstract">' + esc(system.note) + '</p>' :
      '<p class="world-subtitle">' + esc(world.role) + '</p><p class="world-abstract">' + esc(world.note) + '</p>' +
      factLedger([["Natives", speciesLinks(world.natives)]])) +
    link(system.name, system.route) +
    (catalog.world.worldArt.includes(key) ? '<div class="sealed-plate">' +
      plate({ title: name + " · sealed", image: worldImage(key), catalogId: system.catalogId },
        { caption: name + " · " + system.catalogId }) + "</div>" : "") + "</div>";
  const record = catalog.articles.find(row => row.slug === "nexara");
  return '<div class="world-dossier-title">' + title + catalogTag(record.catalogId) + "</div>" +
    '<p class="world-subtitle">Homeworld of the Starians</p><p class="world-abstract">' +
    esc(catalog.world.card) + "</p>" + link(system.name, system.route) + button("Open the archive", base, true) +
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
    panel.innerHTML = '<div class="dossier-change">' + worldDossier(selected) + '</div>';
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
