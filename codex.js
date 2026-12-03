"use strict";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const main = $("#main");
const searchDialog = $("#search-dialog");
const lockedDialog = $("#locked-dialog");
const mobileDialog = $("#mobile-menu");
const searchInput = $("#global-search");
$("#dialog-seal").innerHTML = seal();
const pendingData = new Map();
const dataCache = new Map();
const base = "#/nexara";
const worlds = [
  ["nexara", "Nexara"], ["terra", "Terra"], ["xeon", "Xeon"], ["vigil", "Vigil"],
  ["aethrys", "Aethrys"], ["chorus", "The Chorus System"],
];
const worldNav = [
  ["Overview", ""], ["Lore", "/lore"], ["Houses", "/houses"], ["Places", "/places"],
  ["People", "/people"], ["Map", "/map"], ["Guide", "/guide"], ["Builder", "/builder"],
];
const guideRoutes = [
  ["Game Modes", "/game-modes", "gamemodes"], ["Story Starts", "/story-starts", "storystarts"],
  ["Character Options", "/character-options", "traits"], ["Compendium", "/compendium"],
];
const tables = [
  ["Skills", "skills", "skills"], ["Abilities", "abilities", "abilities"], ["Items", "items", "items"],
  ["NPC Types", "npc-types", "npctypes"],
];
const releaseMessage = "This article is still being prepared.";
const historySlugs = ["nexara-chronicle", "history", "relstaris-core-eras", "nexaran-time"];
const historyTimelines = {
  history: { start: "before-the-wars-the-assault-era", current: "the-republic-and-the-unsettled-peace" },
  "known-space-history": { current: "the-present-era" },
  "nexara-chronicle": { start: "before-the-wars-the-assault-era", current: "the-present-standing-pressure-and-open-questions" },
  "relstaris-core-eras": { start: "from-utility-settlement-to-capitol", current: "the-castro-republic-era" },
  "nexaran-time": {},
};
let catalog;
let activePage = 0;
let disposePage = () => {};

function esc(value = "") {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[ch]);
}

function slug(value) {
  return String(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function normal(value) {
  return slug(value).replace(/-/g, " ");
}

function icon(name, extra = "") {
  return '<svg class="icon ' + extra + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
}

function link(label, route, className = "") {
  return route ? '<a class="' + className + '" href="' + esc(route) + '">' + esc(label) + "</a>" : esc(label);
}

function button(label, route, primary = false) {
  return link(label, route, primary ? "button primary" : "button");
}

const artworkFocus = {
  "assets/img/cover/lantern-night-top.webp": ["50% 25%", "50% 25%"],
  "assets/img/plates/nexara.webp": ["50% 0%", "50% 0%"],
  "assets/img/plates/starians.webp": ["50% 24%", "50% 24%"],
  "assets/img/plates/humans.webp": ["50% 22%", "50% 22%"],
  "assets/img/plates/kharai.webp": ["48% 28%", "48% 25%"],
  "assets/img/plates/rivani.webp": ["47% 24%", "47% 24%"],
  "assets/img/plates/olyth.webp": ["50% 20%", "50% 20%"],
  "assets/img/plates/zencadians.webp": ["42% 24%", "42% 24%"],
  "assets/img/plates/elyri.webp": ["50% 27%", "50% 25%"],
  "assets/img/plates/fighting.webp": ["50% 30%", "50% 25%"],
  "assets/img/plates/daily-life.webp": ["50% 30%", "50% 25%"],
  "assets/img/plates/work-and-wilds.webp": ["50% 30%", "50% 25%"],
  "assets/img/loc/relstaris-city.webp": ["50% 68%", "50% 68%"],
};

function media(path, name, cls = "", eager = false) {
  const placeholder = !path && name ? ' role="img" aria-label="' + esc(name) + '"' : "";
  const framing = artworkFocus[path];
  const focus = framing ? ' style="--art-focus:' + framing[0] + ';--art-focus-phone:' + framing[1] + '"' : "";
  const kind = /^assets\/img\/(npc|premade)\//.test(path) ? " portrait-media" :
    path?.startsWith("assets/img/cover/") ? " cover-media" : "";
  const image = path ? '<img src="' + esc(path) + '" alt="' + esc(name) + '" loading="' + (eager ? "eager" : "lazy") +
    '" decoding="async"' + (eager ? ' fetchpriority="high"' : "") + ">" : "";
  return '<span class="media ' + cls + kind + '"' + focus + placeholder + ">" + image + "</span>";
}

function badge(name, style = "") {
  return name ? '<span class="pill ' + esc(style) + '">' + esc(name) + "</span>" : "";
}

function listTitle(title, options = {}) {
  const { id = "", description = "", extra = "" } = options;
  return '<div class="heading-row"><div>' +
    '<h2' + (id ? ' id="' + esc(id) + '"' : "") + ">" + esc(title) + "</h2></div>" +
    (description ? '<p class="muted">' + esc(description) + "</p>" : extra) + "</div>";
}

function prose(value) {
  const blocks = String(value ?? "").trim().split(/\r?\n\s*\r?\n/).filter(Boolean);
  const markup = blocks.map(block => {
    const lines = block.split(/\r?\n/);
    if (lines.every(line => /^\s*[-•]\s/.test(line))) {
      return "<ul>" + lines.map(line => "<li>" + esc(line.replace(/^\s*[-•]\s+/, "")) + "</li>").join("") + "</ul>";
    }
    return "<p>" + lines.map(line => esc(line)).join("<br>") + "</p>";
  });
  return '<div class="prose">' + markup.join("") + "</div>";
}

function labeledProse(value) {
  const labelLine = /^([A-Z][\w’' /-]{1,41}):\s+(.+)$/;
  const groups = [];
  let block = { label: "", lines: [] };
  for (const line of String(value ?? "").split(/\r?\n/)) {
    const match = line.match(labelLine);
    if (match) {
      groups.push(block);
      block = { label: match[1], lines: [match[2]] };
    } else {
      block.lines.push(line);
    }
  }
  groups.push(block);
  const intro = groups.shift();
  return prose(intro.lines.join("\n")) + (groups.length ? '<dl class="label-list">' + groups.map(group =>
    "<div><dt>" + esc(group.label) + "</dt><dd>" + prose(group.lines.join("\n")) + "</dd></div>"
  ).join("") + "</dl>" : "");
}

function crumbs(items = []) {
  const trail = [["Home", "#/"], ...items];
  return '<nav class="breadcrumbs" aria-label="Breadcrumb"><ol>' + trail.map(([label, route], i) =>
    "<li>" + (i ? icon("next") : "") + (i === trail.length - 1 ? '<span aria-current="page">' + esc(label) + "</span>" : link(label, route)) + "</li>"
  ).join("") + "</ol></nav>";
}

function banner(title, trail) {
  return '<header class="page-banner"><div class="shell">' + crumbs(trail) +
    "<h1>" + esc(title) + "</h1></div></header>";
}

function stats(pairs) {
  return '<dl class="stats">' + pairs.map(([label, value]) =>
    '<div class="readout"><dt>' + esc(label) + "</dt><dd>" + esc(value) + "</dd></div>").join("") + "</dl>";
}

function page(title, html, init = () => {}) {
  return { title, html, init };
}

window.codexData = (name, data) => pendingData.get(name)?.resolve(data);

function readData(name) {
  if (dataCache.has(name)) return dataCache.get(name);
  const request = location.protocol === "file:" ? new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "data/" + name + ".js";
    script.onload = () => {
      cleanup();
      reject(new Error("Invalid Codex data: " + name));
    };
    script.onerror = () => {
      cleanup();
      reject(new Error("Could not load " + name));
    };
    function cleanup() {
      script.remove();
      pendingData.delete(name);
    }
    pendingData.set(name, { resolve(value) { cleanup(); resolve(value); } });
    document.head.append(script);
  }) : fetch("data/" + name + ".json").then(response => {
    if (!response.ok) throw new Error("Could not load " + name);
    return response.json();
  });
  dataCache.set(name, request);
  request.catch(() => dataCache.delete(name));
  return request;
}

document.addEventListener("error", event => {
  const image = event.target;
  if (image instanceof HTMLImageElement && !image.closest(".map-paper")) {
    const frame = image.closest(".media");
    if (frame && image.alt) {
      frame.setAttribute("role", "img");
      frame.setAttribute("aria-label", image.alt);
    }
    image.remove();
  }
}, true);

const nexaraTrail = [["Nexara", base]];
const guideTrail = [...nexaraTrail, ["Play Guide", base + "/guide"]];
const placesTrail = [...nexaraTrail, ["Places", base + "/places"]];
const houseTrail = [...nexaraTrail, ["Houses", base + "/houses"]];
const minorHouseTrail = [...houseTrail, ["The Minor Houses", base + "/houses?section=minor-houses"]];
const institutionTrail = [...houseTrail, ["Institutions", base + "/houses?section=institutions"]];
const loreTrail = [...nexaraTrail, ["Lore", base + "/lore"]];
const peopleTrail = [...nexaraTrail, ["People", base + "/people"]];

function home() {
  const known = catalog.articles.find(row => row.slug === "known-space");
  const chart = catalog.knownSpace;
  return page("Astravael Codex", '<div class="shell archive home">' +
    folio("Astravael", { path: ["AST"], abstract: "An original science-fiction and science-fantasy universe." }) +
    '<div class="home-sections">' + astrolabe() + sigilDivider("ring") +
    '<section class="known-space-plate" aria-labelledby="chart-preview">' +
    listTitle(chart.name, { id: "chart-preview" }) +
    plate({ ...chart, image: catalog.world.knownSpace ? worldImage("known-space") : known.image },
      { href: chartRoute, caption: "Open chart · " + chart.catalogId }) +
    '</section><section aria-labelledby="universe-heading">' + listTitle("The Astravael Codex", {
      id: "universe-heading", extra: link("Open the universe codex", "#/universe"),
    }) + renderLedger(universeRecords(), "ledger", () => "", "star", () => "") +
    "</section></div></div>", mountAstrolabe);
}

function worldStrip() {
  return '<ul class="world-strip">' + worlds.map(([key, name], index) => {
    const art = media(!index || catalog.world.worldArt.includes(key) ? worldImage(key) : "", "");
    if (!index) return '<li class="world-strip-current">' + art +
      '<strong>' + esc(name) + '</strong><small>Current world</small></li>';
    return '<li><button type="button" data-lock="' + key + '">' +
      '<span class="world-strip-art">' + art + seal() + "</span><strong>" + esc(name) +
      "</strong><small>Sealed · Coming soon</small></button></li>";
  }).join("") + "</ul>";
}

async function overview() {
  const world = catalog.world;
  const counts = world.counts;
  const features = [
    catalog.articles.find(row => row.slug === "relstaris"),
    (await readData("people")).find(row => row.id === "nina-castro"),
    catalog.articles.find(row => row.slug === "fauna"),
  ];
  const start = [
    catalog.articles.find(row => row.slug === "nexara"),
    catalog.articles.find(row => row.slug === "nexara-chronicle" && row.available),
    catalog.articles.find(row => row.slug === "guide-start"),
    { title: "Character Builder", route: base + "/builder", catalogId: catalog.builderId,
      summary: "Plan a character with Nexara's character options." },
    { title: "Explore the Map", route: base + "/map", catalogPath: "NX / MAP",
      summary: "Select a region on the map, choose a city marker, or look up a region by name." },
  ].filter(Boolean);
  return page("The Nexara Codex", '<div class="nexara-frontispiece">' +
    '<div class="frontispiece-art" aria-hidden="true"><div data-parallax>' +
    media("assets/img/cover/lantern-night-top.webp", "", "", true) + '</div></div>' +
    '<div class="shell frontispiece-copy">' +
    folio("The Nexara Codex", { path: ["AST", "NX"], trail: [["The Astravael Codex", "#/universe"]], abstract: world.card }) +
    '</div></div><div class="shell archive stack"><section aria-labelledby="at-glance">' +
    listTitle("Nexara at a glance", { id: "at-glance" }) +
    stats([["Cities", counts.cities], ["Great Houses", counts.houses], ["People", counts.people], ["Regions", counts.regions],
      ["Character level cap", world.progression.maxCharacterLevel]]) +
    '</section><section aria-labelledby="start-here">' + listTitle("Start here", { id: "start-here" }) +
    renderLedger(start, "ledger", () => "", "star") +
    '</section><section aria-labelledby="featured">' + listTitle("Featured entries", { id: "featured" }) +
    '<div class="featured-plates">' + features.map(record => plate(record, { href: record.route,
      caption: recordName(record) + " · " + record.catalogId })).join("") +
    '</div></section><section aria-labelledby="overview-worlds">' + listTitle("Worlds of Astravael", { id: "overview-worlds" }) +
    worldStrip() + "</section></div></div>");
}

function loreDirectory() {
  const rows = catalog.articles.filter(row => row.section === "nexara");
  const order = row => historySlugs.includes(row.slug) ? historySlugs.indexOf(row.slug) : historySlugs.length;
  const group = row => historySlugs.includes(row.slug) ? "History" : alphabeticalBand(row);
  return ledgerIndex("Lore", rows, {
    path: ["AST", "NX", "LOR"], trail: [["The Astravael Codex", "#/universe"], ...loreTrail], group,
    compare: (a, b) => order(a) - order(b) || group(a).localeCompare(group(b)) || recordName(a).localeCompare(recordName(b)),
  });
}

function guide() {
  const world = catalog.world;
  const shortcuts = '<nav class="archive-links" aria-label="Player reference">' + guideRoutes.map(([title, route, count]) =>
    link(title + (count ? " · " + world.counts[count] : ""), base + "/guide" + route)).join("") +
    link("Character Builder", base + "/builder") + "</nav>";
  const extra = shortcuts + '<section class="guide-telemetry" aria-labelledby="game-mechanics">' +
    listTitle("Game mechanics at a glance", { id: "game-mechanics" }) +
    stats([["Starting level-up XP", world.progression.startingCharacterLevelUpRequirement],
      ["Combat tiers", Object.keys(world.combat.tierXPRewards).length], ["Attributes", world.attributes.attributeNames.length],
      ["Relationship stages", world.relationshipStages.length], ["Resources", world.resources.length]]) + "</section>";
  return ledgerIndex("Play Guide", catalog.articles.filter(row => row.section === "guide"), {
    path: ["AST", "NX", "GDE"], trail: [["The Astravael Codex", "#/universe"], ...guideTrail],
    variant: "orbit", extra, group: alphabeticalBand,
  });
}

function filterForm(label, fields = [], toggle = false) {
  return '<form class="filter-bar" role="search" aria-label="' + esc(label) + '">' +
    '<label class="field search-field"><span>Query</span><input type="search" name="query" autocomplete="off" placeholder="Search by name or keyword"></label>' +
    fields.map(([key, title, choices]) => '<label class="field"><span>' + esc(title) + '</span><select name="' + esc(key) + '">' +
      '<option value="">All</option>' + choices.map(option => '<option value="' + esc(option) + '">' + esc(option) + "</option>").join("") +
      "</select></label>").join("") + (toggle ? '<div class="view-toggle" role="group" aria-label="Catalog view">' +
        '<button class="button" type="button" data-view="ledger" aria-pressed="true">Ledger</button>' +
        '<button class="button" type="button" data-view="plates" aria-pressed="false">Contact sheet</button></div>' : "") + "</form>";
}

function options(rows, get) {
  return [...new Set(rows.flatMap(row => get(row) || []))].sort((a, b) => String(a).localeCompare(b));
}

function filterList(records, config) {
  const { render: show, text, fields = {}, size = 0, label = "entries", viewToggle = false } = config;
  const form = $(".filter-bar", main);
  const list = $("#listing", main);
  if (!form || !list) return;
  const controller = new AbortController();
  const listener = { signal: controller.signal };
  const keyed = records.map(row => [row, normal(text(row))]);
  const count = document.createElement("p");
  count.className = "filter-count";
  count.setAttribute("role", "status");
  list.before(count);
  let current = 0;
  let view = "ledger";
  const toggles = $$("[data-view]", form);
  const storageKey = "codex.catalogView";
  if (viewToggle) {
    try {
      if (localStorage.getItem(storageKey) === "plates") view = "plates";
    } catch {
      // The directory also works when browser storage is disabled.
    }
  }
  function draw() {
    const values = new FormData(form);
    const tokens = normal(values.get("query")).split(" ").filter(Boolean);
    const filtered = keyed.filter(([row, value]) => tokens.every(word => value.includes(word)) &&
      Object.entries(fields).every(([key, get]) => {
        const selection = values.get(key);
        return !selection || [get(row)].flat().includes(selection);
      })).map(([row]) => row);
    const max = size ? Math.max(1, Math.ceil(filtered.length / size)) : 1;
    current = Math.max(0, Math.min(current, max - 1));
    const start = size * current;
    const selected = size ? filtered.slice(start, start + size) : filtered;
    count.textContent = filtered.length ? (size && filtered.length > size ? (start + 1) + "–" + (start + selected.length) + " of " : "") +
      filtered.length + " " + (filtered.length === 1 && label === "entries" ? "entry" : label) : "No matching entries";
    count.classList.toggle("is-live", viewToggle);
    for (const toggle of toggles) toggle.setAttribute("aria-pressed", String(toggle.dataset.view === view));
    list.innerHTML = filtered.length ? show(selected, view) + (max > 1 ? '<nav class="pagination" aria-label="Result pages">' +
      '<button type="button" class="button" data-page="-1"' + (current === 0 ? " disabled" : "") + '>Previous</button>' +
      "<span>Page " + (current + 1) + " of " + max + "</span>" +
      '<button type="button" class="button" data-page="1"' + (current === max - 1 ? " disabled" : "") + '>Next</button></nav>' : "") :
      '<div class="panel muted">Try a different search or change the filters.</div>';
  }
  form.addEventListener("submit", event => event.preventDefault(), listener);
  form.addEventListener("input", () => { current = 0; draw(); }, listener);
  form.addEventListener("click", event => {
    const button = event.target.closest("[data-view]");
    if (!button || view === button.dataset.view) return;
    view = button.dataset.view;
    try {
      localStorage.setItem(storageKey, view);
    } catch {
      // Keep the active view for this visit.
    }
    draw();
  }, listener);
  list.addEventListener("click", event => {
    const step = event.target.closest("[data-page]");
    if (!step) return;
    current += Number(step.dataset.page);
    draw();
    const next = $('[data-page="' + step.dataset.page + '"]:not(:disabled)', list) ||
      $("[data-page]:not(:disabled)", list);
    count.scrollIntoView({ block: "nearest" });
    next?.focus({ preventScroll: true });
  }, listener);
  draw();
  return () => controller.abort();
}

function articleTrail(row) {
  const paths = {
    universe: [["Universe", "#/universe"]],
    nexara: loreTrail, "minor-houses": minorHouseTrail, institutions: institutionTrail,
    places: placesTrail, houses: houseTrail, guide: guideTrail,
  };
  return [...paths[row.section], [row.title, row.route]];
}

function articleFacts(facts = [], linked = []) {
  const labels = new Map(linked.map(([label, destination, aliases]) => [label, { destination, aliases }]));
  return facts.map(fact => {
    const colon = fact.indexOf(":");
    const label = colon < 0 ? fact : fact.slice(0, colon);
    const value = colon < 0 ? "" : fact.slice(colon + 1).trim();
    const match = [...labels].find(([name, { aliases }]) => name === label || aliases.includes(label));
    if (!match) return [label, esc(value)];
    const [name, { destination }] = match;
    labels.delete(name);
    return [name, link(value, destination.route)];
  }).concat([...labels].map(([label, { destination }]) => [label, link(destination.title, destination.route)]));
}

function nestedLedger(title, rows, group) {
  return {
    section: { id: slug(title), title, html: filterForm("Filter " + title.toLowerCase(), [], true) + '<div id="listing"></div>' },
    mount: () => filterList([...rows].sort((a, b) => group(a).localeCompare(group(b)) || recordName(a).localeCompare(recordName(b))), {
      text: row => [row.catalogId, recordName(row), row.summary, row.description, group(row)].filter(Boolean).join(" "),
      render: (records, view) => renderLedger(records, view, group, "ring", null, "h3"),
      viewToggle: true, size: 24,
    }),
  };
}

async function articlePage(row) {
  const isPlace = row.section === "places";
  const isMinor = row.section === "minor-houses";
  const isHouse = row.section === "houses" || isMinor;
  const [data, locations, source] = await Promise.all([
    row.available ? readData("articles/" + row.slug) : row,
    isPlace ? readData("places/" + row.slug) : [],
    !row.available && isPlace ? readData("locations/" + row.location) :
      !row.available && isHouse ? readData("factions").then(rows => rows.find(item => item.id === row.slug)) : null,
  ]);
  const trail = articleTrail(row);
  const related = (data.related || []).map(key => key === "houses" ? { title: "Houses", route: houseTrail.at(-1)[1] } :
    catalog.articles.find(item => item.slug === key && item.available));
  const city = catalog.articles.find(item => item.section === "places" && item.slug === row.city);
  const house = catalog.articles.find(item => item.section === "houses" && item.slug === "house-" + row.ink);
  const isSpecies = speciesKeys.includes(row.slug);
  const peers = isMinor ? minorHouseRecords() : isSpecies ? speciesRecords() : catalog.articles.filter(item => item.section === row.section &&
    (item.available || ["places", "houses"].includes(item.section)));
  const listing = locations.length ? nestedLedger(row.slug === "the-handoff" ? "Explore The Handoff" :
    "Locations in " + catalog.cities[row.slug].name, locations, item => item.kind || "Locations") : null;
  const fallback = source?.basicInfo ? prose(source.basicInfo) : '<p class="muted">' + releaseMessage + "</p>";
  const facts = isMinor ? articleFacts(data.quickfacts, [
    [row.slug === "dustfall-houses" ? "Location" : "Seat", city, []],
    ["Great House", house, ["Great House Above", "Major House", "Closest Major House"]],
  ].filter(([, destination]) => destination)) : [
    ...articleFacts(data.quickfacts), ...(city ? [["Seat", link(city.title, city.route)]] : []),
  ];
  const chronicle = row.slug === "history" && catalog.articles.find(item => item.slug === "nexara-chronicle" && item.available);
  const entry = chronicle && data.html ? { ...data, html: data.html.replace("</p>",
    "</p><p>" + link("Read the full chronicle", chronicle.route) + "</p>") } : data;
  return dossier(entry, {
    parent: trail.at(-2), peers, related: [...new Set([...related, city, house === row ? null : house])],
    locate: isPlace, variant: isPlace ? "ring" : isHouse ? "crest" : row.section === "guide" ? "orbit" : "star",
    before: isSpecies ? speciesDossier(row, data.quickfacts) : "",
    houseInk: isHouse ? row.ink : "",
    timeline: historyTimelines[row.slug], facts,
    intro: fallback + (row.section === "guide" && !row.available ? guideReference(row.slug) : ""),
    sections: listing ? [listing.section] : [], init: listing?.mount,
  });
}

function guideReference(key) {
  const world = catalog.world;
  if (key === "guide-modes") return "<div>" + button("Game Modes", base + "/guide/game-modes") + "</div>";
  if (key === "guide-start") return "<div>" + button("Story Starts", base + "/guide/story-starts") + "</div>";
  if (key === "guide-character") return "<div>" + button("Character Options", base + "/guide/character-options") + "</div>";
  if (key === "guide-world") return "<div>" + button("Map", base + "/map") + "</div>";
  if (key === "guide-progression") {
    const p = world.progression;
    return stats([["Starting level-up XP", p.startingCharacterLevelUpRequirement], ["Extra XP per level", p.extraRequiredXPPerCharacterLevel],
      ["Character level cap", p.maxCharacterLevel], ["Attribute cap", p.maxAttributeValue], ["Location discovery XP", p.locationDiscoveryXP]]);
  }
  if (key === "guide-people") return stats(world.relationshipStages.map(row => [row.name, row.minScore + " to " + row.maxScore]));
  if (key === "guide-combat") return stats(Object.entries(world.combat.tierXPRewards).map(([tier, value]) => [tier + " XP", value]));
  return "";
}

function houseDirectory() {
  const overview = catalog.articles.find(row => row.slug === "minor-houses" && row.available);
  const minor = '<section class="house-index-section" aria-labelledby="minor-houses">' +
    listTitle("The Minor Houses", { id: "minor-houses", extra: overview ? link(overview.title, overview.route) : "" }) +
    renderLedger(minorHouseRecords(), "ledger", row => {
      const city = catalog.cities[row.city];
      const house = catalog.articles.find(item => item.section === "houses" && item.slug === "house-" + row.ink);
      return city && house ? city.name + " · " + house.title : "Across Nexara";
    }, "crest", () => "", "h3") + "</section>";
  const institutions = '<section class="house-index-section" aria-labelledby="institutions">' +
    listTitle("Institutions", { id: "institutions" }) +
    renderLedger(catalog.articles.filter(row => row.section === "institutions" && row.available),
      "ledger", () => "", "crest", () => "") + "</section>";
  return ledgerIndex("Houses", catalog.articles.filter(row => row.section === "houses"), {
    path: ["AST", "NX", "HSE"], trail: [["The Astravael Codex", "#/universe"], ...houseTrail],
    extra: '<nav class="archive-links" aria-label="House reference">' + link("Factions directory", base + "/houses/factions") +
      link("The Minor Houses", minorHouseTrail.at(-1)[1]) + link("Institutions", institutionTrail.at(-1)[1]) + "</nav>",
    after: minor + institutions, filterLabel: "Filter great Houses", group: alphabeticalBand, variant: "crest",
    text: row => catalog.cities[row.city].name,
  });
}

function minorHouseRecords() {
  return catalog.articles.filter(row => row.section === "minor-houses" && row.available)
    .sort((a, b) => a.minorOrder - b.minorOrder);
}

async function factionsPage(id) {
  const records = await readData("factions");
  const title = "Factions";
  const parent = [title, base + "/houses/factions"];
  if (id) {
    const row = records.find(item => item.id === id);
    if (!row) return notFound();
    const house = catalog.articles.find(item => item.route === row.articleRoute || (item.section === "houses" && item.slug === row.id));
    return dossier({ ...row, ink: house?.ink, image: house?.image, house: house?.title }, {
      parent, peers: records, related: [house], variant: "crest",
      intro: prose(row.basicInfo), facts: [["Type", esc(row.type)]],
    });
  }
  const entries = records.map(row => {
    const article = catalog.articles.find(item => item.route === row.articleRoute && item.available);
    return article ? { ...row, ...article } : row;
  });
  return ledgerIndex(title, entries, {
    path: ["AST", "NX", "HSE", "FAC"], trail: [["Home", "#/"], ...houseTrail, parent],
    group: row => row.type === "major" ? "Major factions" : "Minor factions", variant: "crest",
    fields: [["type", "Faction type", ["major", "minor"]]], selectors: { type: row => row.type },
  });
}

function placesDirectory() {
  const records = catalog.articles.filter(row => row.section === "places");
  records.push({ title: "The Wilds", route: base + "/places/wilds", catalogId: catalog.wildsId,
    image: "assets/img/loc/deepcanopy-hunting-ground.webp" });
  return ledgerIndex("Places", records, {
    path: ["AST", "NX", "PLACES"], trail: [["Home", "#/"], ...placesTrail], variant: "ring",
    group: row => row.classification === "City" ? "Cities" : "Other places",
  });
}

async function wildsPage() {
  const rows = await readData("places/wilds");
  const near = options(rows, row => row.near);
  return ledgerIndex("The Wilds", rows, {
    path: ["AST", "NX", "PLACES", "WILDS"], trail: [["Home", "#/"], ...placesTrail], variant: "ring",
    group: row => row.near ? "Near " + row.near : "Wild locations", fields: [["near", "Nearest city", near]],
    selectors: { near: row => row.near }, text: row => row.near, size: 24,
  });
}

async function locationPage(id, areaId) {
  const row = await readData("locations/" + id);
  const cityId = slug(row.city);
  const city = catalog.cities[cityId];
  const cityRoute = base + "/places/" + cityId;
  const house = catalog.articles.find(item => item.section === "houses" && item.slug === "house-" + row.ink);
  const peers = areaId ? row.areas : await readData("places/" + cityId);
  if (areaId) {
    const area = row.areas.find(item => item.id === areaId);
    if (!area) return notFound();
    return dossier({ ...area, regionInfo: row.regionInfo, ink: row.ink, house: house?.title }, {
      parent: [row.name, row.route], peers, locate: true, variant: "ring",
      intro: prose(area.description), related: [row, house],
      facts: [["Location", link(row.name, row.route)]],
    });
  }
  const listing = row.areas.length ? nestedLedger("Areas", row.areas, () => "") : null;
  return dossier({ ...row, house: house?.title }, {
    parent: [city?.name || "The Wilds", cityRoute], locate: true, variant: "ring",
    intro: prose(row.basicInfo), sections: listing ? [listing.section] : [], init: listing?.mount,
    related: [...row.related, house], peers,
    facts: [["Kind", esc(row.kind)], ["Nearest city", link(row.near, row.near ? base + "/places/" + slug(row.near) : "")]],
  });
}

async function peoplePage() {
  const records = await readData("people");
  return ledgerIndex("People", records, {
    path: ["AST", "NX", "PPL"], trail: [["Home", "#/"], ...peopleTrail],
    extra: '<nav class="archive-links" aria-label="Character reference">' +
      link("Premade characters", base + "/people/premades") + "</nav>",
    fields: [["city", "City", options(records, row => row.city)], ["type", "Type", options(records, row => row.type)],
      ["house", "House", options(records, row => row.house)], ["tier", "Tier", options(records, row => row.tier)]],
    selectors: { city: row => row.city, type: row => row.type, house: row => row.house, tier: row => row.tier },
    group: row => row.city, text: row => [row.name, row.house, row.location, row.city].filter(Boolean).join(" "),
    metadata: row => [row.type, row.tier, "LVL " + row.level].filter(Boolean).join(" · "), size: 30,
  });
}

async function personPage(id) {
  const [row, peers] = await Promise.all([readData("people/" + id), readData("people")]);
  const facts = [
    ["Type", link(row.type, base + "/guide/compendium/npc-types/" + slug(row.type))],
    ["Level", '<span class="mono">' + esc(row.level) + "</span>"],
    ["Tier", badge(row.tier, "tier-" + slug(row.tier))],
    ["Location", link(row.location, row.locationRoute)], ["Area", link(row.area, row.areaRoute)],
  ];
  return dossier(row, { parent: peopleTrail.at(-1), intro: labeledProse(row.basicInfo), facts, related: row.related, peers });
}

async function premadesPage(id) {
  const records = await readData("premades");
  const title = "Premade characters";
  const route = base + "/people/premades";
  if (id) {
    const row = records.find(item => item.id === id);
    if (!row) return notFound();
    return dossier(row, { parent: [title, route], intro: prose(row.description), peers: records, sections: [
      { id: "backstory", title: "Backstory", html: prose(row.backstory) },
      { id: "traits", title: "Traits", html: '<ul>' + row.traits.map(trait => "<li>" + esc(trait) + "</li>").join("") + "</ul>" },
    ] });
  }
  return ledgerIndex(title, records, { path: ["AST", "NX", "PPL", "PREMADES"],
    trail: [["Home", "#/"], ...peopleTrail], text: row => row.traits.join(" ") });
}

async function guideList(which, id) {
  const [title, suffix, dataset] = guideRoutes.find(row => row[1] === "/" + which);
  const records = await readData(dataset);
  const route = base + "/guide" + suffix;
  const modes = dataset === "gamemodes";
  const filter = modes ? ["difficulty", "Difficulty", options(records, row => row.difficulty)] :
    ["city", "City", options(records, row => row.places.map(place => place.city).filter(Boolean))];
  if (id) {
    const row = records.find(item => item.id === id);
    if (!row) return notFound();
    const places = (row.places || []).filter(place => !place.route);
    return dossier(row, {
      parent: [title, route], intro: prose(row.description), peers: records, variant: "orbit",
      facts: [["Difficulty", badge(row.difficulty, "tone-" + slug(row.difficulty))],
        ["Places", places.map(place => esc(place.name)).join(" · ")]],
      related: (row.places || []).filter(place => place.route),
    });
  }
  return ledgerIndex(title, records, {
    path: ["AST", "NX", "GDE", modes ? "MOD" : "STR"], trail: [["Home", "#/"], ...guideTrail],
    group: modes ? row => row.difficulty || "Game modes" : alphabetical,
    fields: [filter], selectors: modes ? { difficulty: row => row.difficulty } :
      { city: row => row.places.map(item => item.city) },
    metadata: row => row.difficulty, variant: "orbit", size: modes ? 0 : 24,
    text: row => (row.places || []).map(item => item.name + " " + (item.city || "")).join(" "),
  });
}

async function characterOptions() {
  const rows = await readData("traits");
  const title = "Character Options";
  return page(title, banner(title, [...guideTrail, [title, base + "/guide/character-options"]]) +
    '<div class="shell page-body">' + filterForm("Filter categories and options") + '<div class="stack-small" id="listing"></div></div>', () => {
    const input = $('[name="query"]', main);
    return filterList(rows, {
      text: row => [row.name, row.description, ...traitGroups(row).flatMap(group =>
        [group.name, ...group.options.map(option => option.name + " " + option.description)])].join(" "),
      render: records => records.map(row => {
        const tokens = normal(input.value).split(" ").filter(Boolean);
        const show = record => tokens.every(token => normal(record).includes(token));
        const groups = traitGroups(row).map(group => ({
          ...group, options: show(row.name + " " + row.description + " " + group.name) ? group.options :
            group.options.filter(option => show(row.name + " " + group.name + " " + option.name + " " + option.description)),
        }));
        const count = groups.reduce((total, group) => total + group.options.length, 0);
        return '<details class="panel"' + (tokens.length ? " open" : "") + "><summary>" + esc(row.name) + " " + catalogTag(row.catalogId) +
          (count ? ' <span class="muted">· ' + count + "</span>" : "") + '</summary><div class="details-body">' +
          prose(row.description) + (row.maxSelections != null && row.maxSelections !== "" ?
            '<p class="muted">Maximum selections · ' + esc(row.maxSelections) + "</p>" : "") +
          groups.filter(group => group.options.length).map(group =>
            (group.name ? '<h2>' + esc(group.name.replace("Colour", "Color")) + '</h2>' : "") +
            '<dl class="label-list">' + group.options.map(option => "<div><dt>" + esc(option.name) +
              "</dt><dd>" + optionDescription(option.description) + "</dd></div>").join("") + "</dl>").join("") +
          "</div></details>";
      }).join(""),
    });
  });
}

async function compendium(which, id) {
  const root = base + "/guide/compendium";
  const trail = [...guideTrail, ["Compendium", root]];
  if (!which) {
    return page("Compendium", '<div class="shell archive">' + folio("Compendium", {
      path: ["AST", "NX", "GDE", "COMPENDIUM"], trail: [["Home", "#/"], ...trail],
    }) + '<ul class="ledger">' + tables.map(([title, key]) => '<li><a class="ledger-row table-link" href="' + root + "/" + key +
      '"><strong class="record-title">' + esc(title) + '</strong><span class="record-meta">' +
      catalog.world.counts[key] + " entries</span></a></li>").join("") + "</ul></div>");
  }
  const menu = tables.find(([, key]) => key === which);
  if (!menu) return notFound();
  const [title, , dataset] = menu;
  const records = await readData(dataset);
  const tableRoute = root + "/" + which;
  const code = records[0]?.catalogId.split("-")[1] || which.toUpperCase();
  const nav = '<nav class="archive-links" aria-label="Compendium tables">' + tables.map(([name, key]) =>
    '<a href="' + root + "/" + key + '"' + (key === which ? ' aria-current="page"' : "") +
    ">" + esc(name) + "</a>").join("") + "</nav>";
  const tier = row => row.tier || "Unspecified";
  if (id) {
    const row = records.find(item => item.id === id);
    if (!row) return notFound();
    return dossier(row, {
      parent: [title, tableRoute], intro: prose(row.description), peers: records, variant: "orbit",
      facts: [["Type", esc(row.type)], ["Attribute", esc(row.attribute)],
        ["Tier", which === "items" ? badge(tier(row), "tier-" + slug(tier(row))) : ""]],
    });
  }
  const fields = which === "skills" ? [["type", "Type", options(records, row => row.type)],
    ["attribute", "Attribute", options(records, row => row.attribute)]] :
    which === "items" ? [["tier", "Tier", options(records, tier)]] :
      [["initial", "Starts with", options(records, alphabetical)]];
  return ledgerIndex(title, records, {
    path: ["AST", "NX", "GDE", "COMPENDIUM", code], trail: [["Home", "#/"], ...trail],
    group: which === "skills" ? row => row.type || "Skills" : which === "items" ? tier : alphabetical,
    metadata: row => which === "skills" ? [row.type, row.attribute].filter(Boolean).join(" · ") :
      which === "items" ? tier(row) : "",
    variant: "orbit", extra: nav, fields, size: 24,
    selectors: { type: row => row.type, attribute: row => row.attribute, tier, initial: alphabetical },
  });
}

async function mapPage(query) {
  const regions = await readData("regions");
  const title = "Map of Nexara";
  const initial = query.get("region");
  return page(title, '<div class="shell archive">' +
    folio(title, { path: ["AST", "NX", "MAP"], trail: [["Home", "#/"], ...nexaraTrail] }) +
    '<div class="map-layout"><section class="map-feature" aria-label="Atlas">' +
    '<div id="map-viewport" class="map-viewport" tabindex="0" role="region" aria-label="Interactive Nexara map" aria-describedby="map-help">' +
    '<div id="map-paper" class="map-paper"><img class="map-overview" src="assets/img/map/nexara_map_1024.webp" alt="" draggable="false">' +
    '<div class="map-fragments" aria-hidden="true"></div><svg class="map-registration" viewBox="0 0 1024 1024" aria-hidden="true">' +
    '<defs><pattern id="atlas-grid" x="-5" y="-5" width="51.2" height="51.2" patternUnits="userSpaceOnUse"><path d="M0 5h10M5 0v10"/></pattern></defs>' +
    '<rect width="1024" height="1024" fill="url(#atlas-grid)"/><rect class="map-active" width="51.2" height="51.2" hidden/></svg></div>' +
    '<div class="map-cities"></div><div class="map-tooltip" hidden aria-hidden="true"></div>' +
    '<span class="visually-hidden" id="map-keyboard-status" role="status"></span>' +
    '<div class="map-controls"><button class="icon-button" type="button" data-zoom="in" aria-label="Zoom in">' + icon("plus") +
    '</button><button class="icon-button" type="button" data-zoom="out" aria-label="Zoom out">' + icon("minus") +
    '</button><button class="icon-button" type="button" data-zoom="reset" aria-label="Reset view">' + icon("reset") +
    '</button></div><span class="map-scale" aria-hidden="true"></span></div>' +
    '<p id="map-help" class="muted">Drag to pan, use the wheel or pinch to zoom. With the map focused, use the arrow keys to move between regions and Enter to open the selected region.</p>' +
    '</section><aside class="panel map-panel" aria-labelledby="region-title"><div id="map-selection"></div>' +
    '<label class="field map-region-filter"><span>Find a region</span><input type="search" id="map-region-search" placeholder="Search 400 regions" autocomplete="off"></label>' +
    '<div id="map-region-matches" class="map-region-matches"></div></aside></div></div>', () =>
    mountMap(regions, catalog.cities, initial));
}

function notFound() {
  return page("Page not found", banner("Page not found", [["Page not found", ""]]) +
    '<div class="shell page-body"><p class="section-intro">This address does not match a Codex page.</p><p>' +
    button("Back to the Codex", "#/", true) + "</p></div>");
}

function resolvePage(parts, query) {
  const [world, section, id, sub, detail] = parts;
  const route = "#/" + parts.join("/");
  const article = catalog.articles.find(item => item.route === route);
  if (article) return articlePage(article);
  if (!world) return home();
  if (world === "universe" && !section) return universeHub();
  if (world === "universe" && section === "chart" && !id) return chartPage(query);
  if (world !== "nexara") return notFound();
  if (!section) return overview();
  if (section === "builder" && !id) return builderPage(query);
  if (section === "lore" && !id) return loreDirectory();
  if (section === "houses" && !id) return houseDirectory();
  if (section === "houses" && id === "factions" && !detail) return factionsPage(sub);
  if (section === "places" && !id) return placesDirectory();
  if (section === "places" && id === "wilds" && !sub) return wildsPage();
  if (section === "places" && id === "location" && sub && (!detail || (detail === "area" && parts[5] && !parts[6]))) {
    return locationPage(sub, parts[5]);
  }
  if (section === "people" && !id) return peoplePage();
  if (section === "people" && id === "premades" && !detail) return premadesPage(sub);
  if (section === "people" && !sub) return personPage(id);
  if (section === "map" && !id) return mapPage(query);
  if (section === "guide" && !id) return guide();
  if (section === "guide" && ["game-modes", "story-starts"].includes(id) && !detail) return guideList(id, sub);
  if (section === "guide" && id === "character-options" && !sub) return characterOptions();
  if (section === "guide" && id === "compendium" && !parts[5]) return compendium(sub, detail);
  return notFound();
}

function renderNavigation(parts) {
  const [world, section] = parts;
  const nexara = world === "nexara";
  document.body.dataset.codex = nexara ? "nexara" : "astravael";
  $(".astravael-brand").hidden = nexara;
  $(".nexara-brand").hidden = !nexara;
  $(".primary-nav").hidden = nexara;
  $(".nexara-primary").hidden = !nexara;
  const current = world === "nexara" && section === "guide" ? "guide" : (world || "home");
  for (const el of $$("[data-nav]")) {
    if (el.dataset.nav === current) el.setAttribute("aria-current", "page");
    else el.removeAttribute("aria-current");
  }
  const nexaraNav = nexara ? worldNav.map(([title, route]) =>
      '<a href="' + base + route + '"' + (route === (section ? "/" + section : "") ? ' aria-current="location"' : "") + ">" +
      esc(title) + "</a>").join("") : "";
  $(".nexara-primary").innerHTML = nexaraNav;
  $("#world-nav").innerHTML = nexara ? '<nav class="world-subnav" aria-label="Nexara navigation"><div class="shell">' +
    nexaraNav + "</div></nav>" : "";
  const nav = $(".world-subnav .shell");
  const active = nav && $('[aria-current="location"]', nav);
  if (active) {
    nav.scrollLeft = Math.max(0, active.offsetLeft - nav.offsetLeft + active.offsetWidth / 2 - nav.clientWidth / 2);
  }
}

let displayedRoute = "";
let displayedQuery = new URLSearchParams();
const railPath = $(".rail-path");
const railText = $("span", railPath);
function fitRailPath() {
  railText.style.visibility = railText.offsetWidth <= railPath.clientWidth ? "" : "hidden";
}
const railObserver = new ResizeObserver(fitRailPath);
railObserver.observe(railPath);
railObserver.observe(railText);

function focusHeading(query, focusMain) {
  const id = query.get("section");
  const heading = id ? document.getElementById(id) : null;
  if (heading && main.contains(heading)) {
    heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "start" });
  } else {
    if (focusMain) main.focus({ preventScroll: true });
    scrollTo(0, 0);
  }
}

async function routePage() {
  const ticket = ++activePage;
  const [path, search = ""] = location.hash.replace(/^#\/?/, "").split("?");
  const parts = path.split("/").filter(Boolean);
  const query = new URLSearchParams(search);
  const route = parts.join("/");
  if (displayedRoute && displayedRoute === route && (query.has("section") || displayedQuery.has("section"))) {
    displayedQuery = query;
    focusHeading(query, false);
    return;
  }
  const focusMain = main.getAttribute("aria-busy") === "false";
  renderNavigation(parts);
  disposePage();
  disposePage = () => {};
  main.setAttribute("aria-busy", "true");
  const loading = setTimeout(() => {
    if (ticket === activePage) main.innerHTML = '<div class="initial-loading" role="status"><span class="spinner"></span> Opening the Codex…</div>';
  }, 160);
  function display(result) {
    main.innerHTML = '<div class="page-enter">' + result.html + "</div>";
    railText.textContent = $$(".catalog-path li", main).map(item => item.lastElementChild.textContent).join(" / ");
    fitRailPath();
    document.title = result.title === "Astravael Codex" ? result.title : result.title + " · Astravael Codex";
    main.setAttribute("aria-busy", "false");
    const disposeView = result.init();
    const disposeMotion = mountPageMotion();
    disposePage = () => {
      disposeView?.();
      disposeMotion();
    };
    displayedRoute = route;
    displayedQuery = query;
    focusHeading(query, focusMain);
  }
  try {
    const result = parts.some(part => !/^[a-z0-9-]+$/.test(part)) ? notFound() : await resolvePage(parts, query);
    if (ticket === activePage) display(result);
  } catch (error) {
    if (ticket === activePage) {
      console.error(error);
      display(notFound());
    }
  } finally {
    clearTimeout(loading);
  }
}

const onMac = /Mac|iPhone|iPad/.test(navigator.userAgent);
$("#shortcut").textContent = onMac ? "⌘ K" : "Ctrl K";

function worldMenu() {
  return worlds.map(([key, name]) => key === "nexara" ? '<a href="' + base + '">' + esc(name) + "</a>" :
    '<button type="button" data-lock="' + key + '">' + seal() + '<span>' + esc(name) +
    ' <small class="mono muted">Sealed</small></span></button>').join("");
}

$("#world-menu").innerHTML = worldMenu();
$("#mobile-links").innerHTML = '<div class="mobile-links"><a href="#/">Home</a><a href="#/universe">' +
  'Universe</a><p class="eyebrow">Nexara</p><div class="mobile-world-nav">' + worldNav.map(([name, route]) =>
    '<a href="' + base + route + '">' + esc(name) + "</a>").join("") +
  '</div><p class="eyebrow">Worlds</p>' + worldMenu() + "</div>";

function switchWorldMenu(open) {
  $("#world-menu").hidden = !open;
  $("#world-switch").setAttribute("aria-expanded", String(open));
}

document.addEventListener("click", event => {
  const target = event.target;
  const lock = target.closest("[data-lock]");
  if (target.closest("#world-switch")) {
    switchWorldMenu($("#world-menu").hidden);
    return;
  }
  const fromWorldMenu = lock && target.closest("#world-menu");
  if (fromWorldMenu) $("#world-switch").focus();
  if (!target.closest(".world-switcher") || target.closest(".world-menu a") || lock) switchWorldMenu(false);
  if (lock) {
    if (mobileDialog.open) {
      mobileDialog.close();
      $("[data-menu]").focus();
    }
    $("#locked-name").textContent = worlds.find(([key]) => key === lock.dataset.lock)[1];
    lockedDialog.showModal();
    return;
  }
  if (target.closest("[data-search]")) openSearch();
  if (target.closest("[data-menu]")) mobileDialog.showModal();
  if (target.closest("#mobile-menu a")) mobileDialog.close();
  if (target.closest("#search-results a")) searchDialog.close();
  if (target.matches("dialog")) {
    const { left, right, top, bottom } = target.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) target.close();
  }
  if (target.closest("[data-focus=main]")) {
    event.preventDefault();
    main.focus();
  }
});

document.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    openSearch();
  }
  if (event.key === "Escape" && !$("#world-menu").hidden) {
    switchWorldMenu(false);
    $("#world-switch").focus();
  }
});

let searchRows;
let searchGeneration = 0;
let resultLinks = [];
let activeResult = -1;

function wordSet(value) {
  return [...new Set(normal(value).split(" ").filter(Boolean))];
}

function typoPrefix(word, token) {
  if (token.length < 4 || word.length < token.length - 1) return false;
  const prefix = word.slice(0, token.length);
  let index = 0;
  while (index < token.length && prefix[index] === token[index]) index++;
  if (index === token.length) return true;
  return prefix.slice(index + 1) === token.slice(index + 1) ||
    (prefix[index] === token[index + 1] && prefix[index + 1] === token[index] &&
      prefix.slice(index + 2) === token.slice(index + 2)) ||
    word.slice(index + 1, token.length + 1) === token.slice(index) ||
    word.slice(index, token.length - 1) === token.slice(index + 1);
}

function scoreSearch(row, query, tokens) {
  if (row.title === query) return 160;
  if (row.title.startsWith(query)) return 125 - Math.min(27, row.title.length - query.length);
  let score = 0;
  for (const token of tokens) {
    if (row.words.some(word => word === token)) score += 17;
    else if (row.words.some(word => word.startsWith(token))) score += 12;
    else if (row.words.some(word => typoPrefix(word, token))) score += 7;
    else if (row.terms.some(word => word.startsWith(token))) score += 2;
    else return 0;
  }
  return score + (row.title.includes(query) ? 12 : 0);
}

function selectResult(index) {
  activeResult = index;
  for (const [i, el] of resultLinks.entries()) el.setAttribute("aria-selected", String(i === index));
  const selected = resultLinks[index];
  if (selected) {
    searchInput.setAttribute("aria-activedescendant", selected.id);
    selected.scrollIntoView({ block: "nearest" });
  } else {
    searchInput.removeAttribute("aria-activedescendant");
  }
}

async function showSearch() {
  const stamp = ++searchGeneration;
  const query = normal(searchInput.value);
  const results = $("#search-results");
  const status = $("#search-status");
  results.innerHTML = "";
  resultLinks = [];
  selectResult(-1);
  searchInput.setAttribute("aria-expanded", "false");
  if (!query) {
    status.textContent = "Search articles, people, places, and game reference entries.";
    return;
  }
  if (!searchRows) status.textContent = "Loading search…";
  try {
    if (!searchRows) {
      searchRows = (await readData("search_index")).map(data => ({
        data, title: normal(data[0]), words: wordSet(data[0]), terms: wordSet(data[3] + " " + data[4] + " " + data[5]),
      }));
    }
  } catch (error) {
    if (stamp === searchGeneration) status.textContent = "Search data could not be loaded.";
    console.error(error);
    return;
  }
  if (stamp !== searchGeneration || !searchDialog.open) return;
  const tokens = [...new Set(query.split(" "))];
  const found = searchRows.map(row => [row, scoreSearch(row, query, tokens)]).filter(([, score]) => score > 0)
    .sort(([a, left], [b, right]) => right - left || a.title.localeCompare(b.title));
  const grouped = new Map();
  for (const [row] of found.slice(0, 42)) {
    const type = row.data[1];
    if (!grouped.has(type)) grouped.set(type, []);
    grouped.get(type).push(row.data);
  }
  let count = 0;
  results.innerHTML = [...grouped].map(([type, rows], group) => '<div class="result-group" role="group" aria-labelledby="result-type-' +
    group + '"><div class="result-heading" id="result-type-' + group + '">' + esc(type) + "</div>" +
    rows.map(([name, , route, summary, , id]) => '<a class="result-item" id="result-' + count++ +
      '" role="option" aria-selected="false" tabindex="-1" href="' + esc(route) + '">' + catalogTag(id) +
      "<span><strong>" + esc(name) + "</strong>" + (summary ? "<small>" + esc(summary) + "</small>" : "") + "</span></a>").join("") +
    "</div>").join("");
  status.textContent = found.length ? (found.length > count ? count + " of " : "") + found.length +
    (found.length === 1 ? " result" : " results") : "No matching entries.";
  resultLinks = $$(".result-item", results);
  searchInput.setAttribute("aria-expanded", String(resultLinks.length > 0));
  selectResult(resultLinks.length ? 0 : -1);
}

function openSearch() {
  if (lockedDialog.open) lockedDialog.close();
  if (mobileDialog.open) mobileDialog.close();
  if (!searchDialog.open) searchDialog.showModal();
  searchInput.focus();
  searchInput.select();
  showSearch();
}

searchInput.addEventListener("input", showSearch);
searchInput.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    event.preventDefault();
    searchDialog.close();
    return;
  }
  if (!resultLinks.length) return;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const step = event.key === "ArrowDown" ? 1 : -1;
    selectResult((activeResult + step + resultLinks.length) % resultLinks.length);
  }
  if (event.key === "Enter" && activeResult >= 0) {
    event.preventDefault();
    resultLinks[activeResult].click();
  }
});

history.scrollRestoration = "manual";
readData("catalog").then(data => {
  catalog = data;
  if (catalog.world.nexaraLogo) {
    const fallback = $(".nexara-mark");
    const logo = new Image();
    logo.className = "nexara-logo";
    logo.alt = "";
    logo.addEventListener("load", () => fallback.replaceWith(logo), { once: true });
    logo.src = catalog.world.nexaraLogo;
  }
  addEventListener("hashchange", routePage);
  routePage();
}).catch(error => {
  console.error(error);
  main.setAttribute("aria-busy", "false");
  main.innerHTML = '<div class="shell page-body"><h1>Codex data unavailable</h1><p>Run the build and open the generated index.html.</p></div>';
});
