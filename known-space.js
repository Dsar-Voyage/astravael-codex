"use strict";

const speciesKeys = ["starians", "humans", "kharai", "rivani", "olyth", "zencadians", "elyri"];
const universeOrder = ["astravael", "species", ...speciesKeys.slice(1), "worlds", "known-space-history",
  "magic", "chorus", "known-space"];
const chartRoute = "#/universe/chart";
const chartStatuses = { open: "Open", sealed: "Sealed", quarantined: "Quarantined" };
const chartWorldAngles = { nexara: [19], terra: [150], xeon: [-23], vigil: [24, 206], aethrys: [-24], chorus: [-35, 165, 36] };

function speciesRecords() {
  return speciesKeys.map(key => catalog.articles.find(row => row.slug === key)).filter(Boolean);
}

function speciesLinks(names) {
  return names.map(name => {
    const record = catalog.articles.find(row => row.slug === slug(name));
    return record ? link(name, record.route) : esc(name);
  }).join(", ");
}

function universeRecords() {
  return universeOrder.map(key => catalog.articles.find(row => row.slug === key)).filter(Boolean);
}

function nativeWorlds(species) {
  return catalog.knownSpace.systems.flatMap(system => system.worlds)
    .filter(world => world.natives.some(name => slug(name) === species));
}

function universeSpeciesPlate(row, index) {
  const worlds = nativeWorlds(row.slug).map(world => world.name).join(", ");
  const term = worlds.includes(",") ? "Native worlds" : "Native world";
  return '<div class="species-plate" style="--engrave-delay:' + index * 65 + 'ms">' +
    plate(row, { href: row.route, portrait: true, caption: row.title, showId: true,
      visualNote: worlds ? term + ' · ' + worlds : "" }) + '</div>';
}

function speciesDossier(row, facts = []) {
  const natives = nativeWorlds(row.slug);
  const current = articleFacts(facts).filter(([key]) =>
    /presence|where they live|current|distribution|diaspora|population|settlement|major politi|nexaran status|xeon higher power|major terran voice/i.test(key));
  return '<section class="species-dossier" aria-labelledby="species-dossier-title">' +
    plate(row, { eager: true, portrait: true, caption: row.title, showId: true }) +
    '<div><h2 id="species-dossier-title">Species dossier</h2>' +
    factLedger([["Native worlds", natives.map(world => link(world.name + " · " + world.systemName, world.route)).join("<br>")], ...current]) +
    '</div></section>';
}

function universeHub() {
  const chart = catalog.knownSpace;
  const records = universeRecords();
  return page("The Astravael Codex", '<div class="shell archive">' +
    folio("The Astravael Codex", {
      path: ["AST", "UNIVERSE"], trail: [["Home", "#/"]], id: catalog.universeId,
    }) +
    '<div class="stack"><section aria-labelledby="species-heading">' +
    listTitle("The Seven Species", { id: "species-heading" }) +
    '<div class="species-gallery">' + speciesRecords().map(universeSpeciesPlate).join("") +
    '</div></section>' + sigilDivider("ring") + '<section aria-labelledby="known-space-heading">' +
    listTitle(chart.name, { id: "known-space-heading", extra: link("Open the chart", chartRoute) }) +
    knownSpaceChart() + '</section><section aria-labelledby="universe-history">' +
    listTitle("A History of Known Space", { id: "universe-history" }) +
    renderLedger(records.filter(row => row.slug === "known-space-history"), "ledger", () => "", "star") +
    '</section><section aria-labelledby="universe-worlds">' +
    listTitle("The Worlds of Known Space", { id: "universe-worlds" }) +
    renderLedger(records.filter(row => row.slug === "worlds"), "ledger", () => "", "star") +
    '</section><section aria-labelledby="universe-ledger">' +
    listTitle("Universe ledger", { id: "universe-ledger" }) +
    renderLedger(records, "ledger", () => "", "star") + '</section></div></div>', () => mountKnownSpace());
}

function chartPoint(rx, ry, degrees) {
  const angle = degrees * Math.PI / 180;
  return [Math.cos(angle) * rx, Math.sin(angle) * ry];
}

function chartTicks(rx, ry, count, depth) {
  return Array.from({ length: count }, (_, i) => {
    const angle = 360 * i / count;
    const length = depth * (i % 5 === 0 ? 1 : .48);
    const start = chartPoint(rx, ry, angle);
    const end = chartPoint(rx - length, ry - length, angle);
    return "M" + start.map(Math.round).join(" ") + "L" + end.map(Math.round).join(" ");
  }).join("");
}

function chartGraticule() {
  const stars = Array.from({ length: 184 }, (_, i) => {
    const x = (i * 389 + i * i * 67) % 1201;
    const y = (i * 197 + i * i * 43) % 541;
    return '<circle cx="' + x + '" cy="' + y + '" r="' + (i % 7 === 0 ? 1.05 : .55) +
      '" opacity="' + (.24 + (i % 5) * .1) + '"/>';
  }).join("");
  return '<svg class="chart-graticule" viewBox="0 0 1200 540" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
    '<g class="chart-distant-stars">' + stars + '</g><g transform="translate(600 270)">' +
    '<g class="chart-coordinate"><path d="M-600 0h1200M0-270v540"/>' +
    [142, 235, 325, 429, 544].map(radius => '<circle r="' + radius + '"/>').join("") +
    '<ellipse rx="598" ry="218"/><ellipse rx="598" ry="109"/>' +
    '<path d="' + chartTicks(429, 429, 120, 13) + '"/></g>' +
    '<g class="chart-degree"><circle r="577"/><circle r="571"/><path d="' + chartTicks(570, 570, 180, 19) + '"/>' +
    [0, 45, 90, 135, 180, 225, 270, 315].map(angle => {
      const [x, y] = chartPoint(541, 541, angle);
      return '<text x="' + Math.round(x) + '" y="' + Math.round(y) + '">' + angle + '°</text>';
    }).join("") + '</g></g></svg>';
}

function chartEngraving(prefix, radius) {
  return '<defs><radialGradient id="' + prefix + '-star">' +
    '<stop class="chart-star-core"/><stop class="chart-star-middle" offset=".33"/><stop class="chart-star-edge" offset="1"/>' +
    '</radialGradient><radialGradient id="' + prefix + '-disc" cx=".33" cy=".29" r=".73">' +
    '<stop class="chart-disc-light"/><stop class="chart-disc-mid" offset=".62"/><stop class="chart-disc-edge" offset="1"/>' +
    '</radialGradient><filter id="' + prefix + '-diffraction" x="-50%" y="-50%" width="200%" height="200%">' +
    '<feGaussianBlur stdDeviation="' + radius / 24 + '"/></filter></defs>';
}

function chartStar(prefix, radius) {
  return '<circle r="' + radius + '" fill="url(#' + prefix + '-star)"/>' +
    '<g transform="scale(' + radius / 50 + ')">' +
    '<path class="chart-diffraction" d="M-44 0-3-2 0-44 3-2 44 0 3 2 0 44-3 2Z" filter="url(#' + prefix + '-diffraction)"/>' +
    '<path class="chart-star" d="M-17 0Q-2-1 0-17 2-1 17 0 2 1 0 17-2 1-17 0Z"/><circle class="chart-star" r="4"/></g>';
}

function chartOrbit(rx, ry, { outer = false, quarantine = false } = {}) {
  return '<g class="chart-orbit' + (outer ? ' chart-orbit-outer' : '') + (quarantine ? ' chart-quarantine' : '') + '">' +
    '<ellipse rx="' + rx + '" ry="' + ry + '"/><path d="' + chartTicks(rx, ry, outer ? 100 : 60, outer ? 7 : 5) + '"/></g>';
}

function chartDebris(rx, ry, angle, large) {
  const count = large ? 71 : 43;
  return '<g class="chart-debris">' + Array.from({ length: count }, (_, i) => {
    const spread = (i * 13 % 19 - 9) * (large ? 2 : .8);
    const [x, y] = chartPoint(rx + spread, ry + spread, angle + i * 2.1);
    const size = (i % 5 + 1) * (large ? .84 : .42);
    return '<path transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + (i * 37 % 360) +
      ')" opacity="' + (.27 + (i % 7) * .107) + '" d="M0 ' + -size + ' ' + size + ' 0 ' + size * .45 + ' ' +
      size * .73 + ' ' + -size + ' ' + size * .42 + 'Z"/>';
  }).join("") + '</g>';
}

function chartBody(world, system, index, prefix, [rx, ry], angle, radius, zoom, compact) {
  if (world.key === "the-husk") return chartDebris(rx, ry, angle, zoom);
  const [x, y] = chartPoint(rx, ry, angle);
  const id = prefix + "-world-" + index;
  const chorus = system.status === "quarantined";
  const motion = zoom ? ' class="chart-drift" style="--orbit-x:' + rx + 'px;--orbit-y:' + ry +
    'px;--body-angle:' + angle + 'deg;--period:' + (112 + index * 32) + 's"' : "";
  const art = world.art ? '<defs><clipPath id="' + id + '"><circle r="' + radius + '"/></clipPath></defs>' +
    '<image class="chart-world-art" href="' + esc(world.art) + '" x="' + -radius + '" y="' + -radius +
    '" width="' + radius * 2 + '" height="' + radius * 2 + '" preserveAspectRatio="xMidYMid slice" clip-path="url(#' + id + ')"/>' : "";
  return '<g' + motion + '><g transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')">' +
    '<circle class="chart-world-limb" r="' + (radius + 3) + '"/>' + art +
    (chorus ? '<circle class="chart-chorus-core" r="' + radius + '"/>' : '') +
    '<circle class="chart-disc' + (chorus ? ' chart-chorus-disc' : '') + '" r="' + radius + '" fill="url(#' + prefix + '-disc)"/>' +
    (chorus ? '<circle class="chart-chorus-pulse" r="' + radius + '"/>' : '') +
    (zoom ? '<text class="chart-body-label" x="' + (compact && chorus && index < 2 ? -24 : 0) + '" y="' +
      (radius + 27) + '">' + esc(world.name) + '</text>' : '') + '</g></g>';
}

function chartOrrery(system, zoom = "", compact = false) {
  const large = Boolean(zoom);
  const chorus = system.status === "quarantined";
  const vigil = system.key === "vigil";
  const prefix = "chart-" + (zoom || "index") + "-" + system.key;
  const bounds = large ? (compact ? [610, 485, 88, 234] : [1200, 486, 178, 248]) : [400, 206, 199, 103];
  const [width, height, cx, cy] = bounds;
  const orbits = large ? (compact ? [[208, 106], [278, 152], [392, 198]] : [[327, 104], [535, 160], [831, 209]]) :
    [[74, 41], [130, 62], [188, 88]];
  const angles = large ? (chorus ? (compact ? [-60, 18, -12] : [-56, 13, -12]) :
    [vigil ? 11 : -7, compact ? 3 : -19]) : chartWorldAngles[system.key];
  const lanes = chorus ? [0, 1, 2] : [1, 2];
  const radii = large ? (chorus ? (compact ? [52, 56, 48] : [69, 74, 66]) : [118]) : (chorus ? [24, 27, 25] : [31]);
  const reserved = large ? [width - 28, compact ? height - 17 : height - 31] : [width - 16, height - 14];
  return '<svg class="chart-orbits' + (system.status !== "open" ? ' chart-sealed' : '') + '" viewBox="0 0 ' +
    width + ' ' + height + '" aria-hidden="true">' + chartEngraving(prefix, large ? 102 : 60) +
    '<g transform="translate(' + cx + ' ' + cy + ')">' +
    orbits.map(([rx, ry], i) => chartOrbit(rx, ry, { outer: i === 2 })).join("") +
    (chorus ? chartOrbit(orbits[2][0] + 7, orbits[2][1] + 8, { outer: true, quarantine: true }) : "") +
    chartStar(prefix, large ? 102 : 60) +
    '<text class="chart-star-label" y="' + (large ? 43 : 35) + '">' + esc(system.star) + '</text>' +
    (!chorus ? '<text class="chart-star-world" y="' + (large ? 65 : 53) + '">' +
      esc(system.worlds[0].name) + '</text>' : '') +
    system.worlds.map((world, i) => chartBody(world, system, i, prefix, orbits[lanes[i]], angles[i], radii[i], large, compact)).join("") + '</g>' +
    (vigil && large ? '<text class="chart-body-label" x="' + (compact ? 502 : 802) + '" y="' + (compact ? 445 : 430) +
      '">' + esc(system.worlds.find(world => world.key === "the-husk").name) + '</text>' : '') +
    (system.reserved ? '<g class="chart-uncharted" transform="translate(' + reserved.join(" ") + ')">' +
      '<path d="M0-8v12m-6-6H6"/><text x="-12" y="2">Further worlds not charted</text></g>' : '') + '</svg>';
}

function chartSystem(system, index) {
  const status = chartStatuses[system.status];
  const natives = [...new Set(system.worlds.flatMap(world => world.natives))].join(", ");
  const bodies = system.worlds.map(world => world.name).join(", ");
  return '<button type="button" class="chart-system" data-system="' + system.key + '" data-status="' + system.status +
    '" tabindex="' + (index ? -1 : 0) + '" aria-expanded="false" aria-controls="chart-dossier"' +
    ' aria-label="' + esc(system.name + " · Star: " + system.star + " · " + status + " · " + bodies +
      (natives ? " · Natives: " + natives : "")) + '">' +
    chartOrrery(system) + '<span class="chart-system-name">' + esc(system.name) + '</span>' +
    '<span class="chart-system-meta mono"><span class="chart-status" data-status="' + system.status + '">' +
    status + '</span> · ' + esc(natives || "Watched perimeter") + '</span>' +
    (system.worlds.length > 1 ? '<span class="chart-system-meta mono" aria-hidden="true">' +
      esc(system.worlds.slice(system.status === "quarantined" ? 0 : 1).map(world => world.name).join(" · ")) + '</span>' : '') +
    '</button>';
}

function knownSpaceChart() {
  const chart = catalog.knownSpace;
  return '<figure class="known-chart" aria-label="Schematic of the six star systems">' +
    '<div class="chart-instrument"><div class="chart-graticule-wrap" data-parallax>' + chartGraticule() + '</div>' +
    '<div class="chart-sky" role="group" aria-label="Star systems. Use the arrow keys to cycle.">' +
    chart.systems.map(chartSystem).join("") + '</div>' +
    '<div class="chart-zoom" hidden><div class="chart-zoom-controls">' +
    '<button type="button" class="button chart-back" data-chart-back>Known Space</button>' +
    '<div class="chart-zoom-heading"><span class="chart-system-name"></span><span class="chart-status mono"></span></div>' +
    '</div><div class="chart-zoom-art"></div></div><span class="plate-corners" aria-hidden="true"></span></div>' +
    '<section id="chart-dossier" class="chart-dossier" aria-label="System dossier" hidden></section>' +
    '<span class="visually-hidden" role="status" id="chart-status"></span>' +
    '<figcaption class="chart-caption"><p>' + esc(chart.chartNote) + '</p>' +
    '<ul class="chart-legend mono" aria-label="Chart legend"><li data-status="open">Open world</li>' +
    '<li data-status="sealed">Sealed world</li><li data-status="quarantined">Watched perimeter</li></ul></figcaption></figure>';
}

function systemDossier(system, focusedWorld, standalone) {
  const titleLevel = standalone ? "h2" : "h3";
  const worldLevel = standalone ? "h3" : "h4";
  return '<div class="chart-dossier-heading">' + catalogTag(system.catalogId) +
    '<' + titleLevel + '>' + esc(system.name) + '</' + titleLevel + '><p class="mono chart-status" data-status="' + system.status + '">' +
    esc(chartStatuses[system.status]) + '</p></div>' +
    '<section class="chart-world chart-star-record"><' + worldLevel + '>' + esc(system.star) + '</' + worldLevel + '>' +
    '<p class="world-abstract">' + esc(system.starNote) + '</p></section>' +
    (system.note ? '<p class="world-abstract">' + esc(system.note) + '</p>' : "") +
    system.worlds.map(world => '<section class="chart-world"' +
      (world.key === focusedWorld ? ' data-world-focus' : "") + '><' + worldLevel + '>' + esc(world.name) + '</' + worldLevel + '>' +
      '<p class="world-subtitle">' + esc(world.role) + '</p><p class="world-abstract">' + esc(world.note) + '</p>' +
      factLedger([["Natives", speciesLinks(world.natives)], ["Orbital gate", esc(world.gate || "")]]) +
      '</section>').join("") +
    (system.reserved ? '<p class="chart-reserved mono muted">' + esc(system.reserved) + '</p>' : "") +
    (system.link ? button("Open the Nexara Codex", system.link, true) : "");
}

function mountKnownSpace(query = new URLSearchParams(), standalone = false) {
  const chart = $(".known-chart", main);
  const instrument = $(".chart-instrument", chart);
  const sky = $(".chart-sky", chart);
  const zoom = $(".chart-zoom", chart);
  const zoomArt = $(".chart-zoom-art", zoom);
  const back = $("[data-chart-back]", zoom);
  const panel = $("#chart-dossier", chart);
  const status = $("#chart-status", chart);
  const buttons = $$(".chart-system", sky);
  const systems = catalog.knownSpace.systems;
  const compact = matchMedia("(max-width: 680px)");
  let current = -1;

  function drawZoom() {
    zoomArt.innerHTML = chartOrrery(systems[current], "detail", compact.matches);
  }

  function show(index, { update = true, world = "", focus = false } = {}) {
    const previous = current;
    const system = systems[index];
    if (system) {
      if (previous < 0 && update) {
        const bounds = instrument.getBoundingClientRect();
        const tile = buttons[index].getBoundingClientRect();
        zoomArt.style.setProperty("--zoom-from-x", (tile.left + tile.width / 2 - bounds.left - bounds.width / 2) + "px");
        zoomArt.style.setProperty("--zoom-from-y", compact.matches ? "0px" :
          (tile.top + tile.height / 2 - bounds.top - bounds.height / 2) + "px");
        zoomArt.style.setProperty("--zoom-from-scale", String(tile.width / bounds.width));
      } else {
        zoomArt.removeAttribute("style");
      }
      current = index;
      drawZoom();
      $(".chart-system-name", zoom).textContent = system.name;
      const zoomStatus = $(".chart-status", zoom);
      zoomStatus.dataset.status = system.status;
      zoomStatus.textContent = chartStatuses[system.status];
      panel.innerHTML = '<div class="dossier-change">' + systemDossier(system, world, standalone) + '</div>';
    } else {
      current = -1;
      zoomArt.replaceChildren();
      panel.replaceChildren();
    }
    chart.classList.toggle("is-focused", Boolean(system));
    zoom.hidden = !system;
    panel.hidden = !system;
    sky.inert = Boolean(system);
    const target = index < 0 ? Math.max(0, previous) : index;
    buttons.forEach((control, i) => {
      control.setAttribute("aria-expanded", String(i === index));
      control.tabIndex = i === target ? 0 : -1;
    });
    if (focus) {
      const control = system ? back : buttons[target];
      (system ? instrument : control).scrollIntoView({ block: "nearest" });
      control.focus({ preventScroll: true });
    }
    status.textContent = system ? system.name + " · " + chartStatuses[system.status] : "Known Space overview";
    if (standalone && update) history.replaceState(history.state, "", system ? system.route : chartRoute);
  }

  chart.addEventListener("click", event => {
    const control = event.target.closest(".chart-system");
    if (control) show(buttons.indexOf(control), { focus: true });
    if (event.target.closest("[data-chart-back]")) show(-1, { focus: true });
  });
  chart.addEventListener("keydown", event => {
    if (event.key === "Escape" && current >= 0) {
      event.preventDefault();
      show(-1, { focus: true });
      return;
    }
    const index = event.target === back ? current : buttons.indexOf(event.target);
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
    if (!step || index < 0) return;
    event.preventDefault();
    const next = (index + step + buttons.length) % buttons.length;
    if (current >= 0) show(next, { focus: true });
    else {
      buttons[index].tabIndex = -1;
      buttons[next].tabIndex = 0;
      buttons[next].focus();
    }
  });
  function resizeZoom() {
    if (current >= 0) {
      zoomArt.removeAttribute("style");
      drawZoom();
    }
  }
  compact.addEventListener("change", resizeZoom);
  const initial = systems.findIndex(system => system.key === query.get("system"));
  if (initial >= 0) show(initial, { update: false, world: query.get("world") });
  return () => compact.removeEventListener("change", resizeZoom);
}

function chartPage(query) {
  return page(catalog.knownSpace.name, '<div class="shell archive">' +
    folio(catalog.knownSpace.name, {
      path: ["AST", "UNIVERSE", "CHART"], trail: [["Home", "#/"], ["The Astravael Codex", "#/universe"]],
      id: catalog.knownSpace.catalogId,
    }) + knownSpaceChart() + '</div>', () => mountKnownSpace(query, true));
}
