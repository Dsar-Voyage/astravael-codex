"use strict";

function catalogTag(id) {
  return id ? '<span class="catalog-tag">' + esc(id) + "</span>" : "";
}

function recordName(record) {
  return record.title || record.name;
}

function sigilDivider(variant = "star") {
  const glyphs = {
    star: '<path d="M60 1q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9Z"/>',
    ring: '<circle cx="60" cy="10" r="7"/><ellipse cx="60" cy="10" rx="10" ry="3" transform="rotate(-35 60 10)"/>',
    crest: '<path d="m60 2 8 4v5l-8 7-8-7V6Zm0 4v8m-4-4h8"/>',
    orbit: '<circle cx="60" cy="10" r="6"/><path d="M60 1v18m-9-9h18m-15-6 12 12m-12 0L66 4"/>',
  };
  return '<span class="sigil-divider" aria-hidden="true"><span></span><svg viewBox="46 0 28 20">' +
    glyphs[variant] + "</svg><span></span></span>";
}

function starGlyph(extra = "") {
  return '<svg class="engraved-star ' + extra + '" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M12 0c.8 8.1 2.9 10.3 12 12-9.1 1.7-11.2 3.9-12 12-.8-8.1-2.9-10.3-12-12C9.1 10.3 11.2 8.1 12 0Z"/></svg>';
}

function seal() {
  return '<svg class="seal" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22"/>' +
    '<circle cx="24" cy="24" r="17"/><path d="M24 2v5m0 34v5M2 24h5m34 0h5M24 12l12 12-12 12-12-12Z"/>' +
    '<path class="seal-key" d="M22 23a2 2 0 1 1 4 0c0 .9-.5 1.5-1 1.8l1 4.2h-4l1-4.2a2 2 0 0 1-1-1.8Z"/></svg>';
}

function sigilPlate(id) {
  const [scope = "", type = "", serial = "0"] = (id || "").split("-");
  const number = Number(serial);
  const rotation = Array.from(scope + type).reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 45;
  const ticks = Array.from({ length: 20 }, (_, i) =>
    '<path d="M0 -66v' + (i % 5 === 0 ? 6 : 3) + '" transform="rotate(' + i * 18 + ')"/>').join("");
  const points = Array.from({ length: 14 }, (_, i) => number & (1 << i) ?
    '<path d="M0 -51v' + (i % 2 === 0 ? 8 : 5) + '" transform="rotate(' + (rotation + i * 360 / 14) + ')"/>' : "").join("");
  const orbit = (number * 37) % 180;
  return '<svg class="sigil-art" viewBox="0 0 300 200" aria-hidden="true" focusable="false">' +
    '<g transform="translate(150 100)"><path class="sigil-axis" d="M-113 0h226M0 -83v166"/>' +
    '<circle r="72"/><circle class="sigil-axis" r="54"/><circle r="27"/><g class="sigil-axis">' + ticks + "</g>" +
    '<g class="sigil-ink">' + points + '<ellipse rx="73" ry="25" transform="rotate(' + orbit + ')"/>' +
    '<path d="M0-20Q2-2 20 0 2 2 0 20-2 2-20 0-2-2 0-20Z"/></g><circle r="3"/></g></svg>';
}

function plate(record, { contact = false, eager = false, portrait = false, href = "", caption = "",
  showId = false, visualNote = "" } = {}) {
  const title = recordName(record);
  const path = record.portrait || record.image;
  const format = record.slug === "nexara" && path?.includes("-top.webp") ? " panoramic-plate" :
    speciesKeys.includes(record.slug) ? " species-art-plate" : portrait || record.portrait ? " portrait-plate" :
      record.plateTitle ? " place-art-plate" : "";
  const visual = '<span class="plate-visual' + format + '">' +
    (path ? media(path, contact || href ? "" : record.plateTitle || title, "", eager) : sigilPlate(record.catalogId)) +
    '<span class="plate-corners" aria-hidden="true"></span>' +
    (visualNote ? '<span class="plate-visual-note mono">' + esc(visualNote) + '</span>' : '') + '</span>';
  if (contact) return visual;
  const interior = visual + '<figcaption class="plate-caption">' + esc(caption || "Plate I · " + title) +
    (showId ? '<span class="plate-caption-id">' + esc(record.catalogId) + '</span>' : "") + "</figcaption>";
  const figure = '<figure class="plate">' + interior + "</figure>";
  return href ? '<a class="plate-link" href="' + esc(href) + '">' + figure + "</a>" : figure;
}

function catalogPath(path, trail = []) {
  return '<nav class="catalog-path" aria-label="Catalog path"><ol>' + path.map((label, i) =>
    '<li>' + (i ? '<span aria-hidden="true">/</span>' : "") +
    (trail[i] && i < path.length - 1 ? '<a href="' + esc(trail[i][1]) + '" aria-label="' +
      esc(trail[i][0]) + '">' + esc(label) + "</a>" : '<span' +
        (i === path.length - 1 ? ' aria-current="page"' : "") + ">" + esc(label) + "</span>") + "</li>"
  ).join("") + "</ol></nav>";
}

function folio(title, { path, trail, id, abstract, count } = {}) {
  return '<header class="folio">' + catalogPath(path, trail) + '<div class="folio-title"><h1>' + esc(title) + "</h1>" +
    catalogTag(id) + (count == null ? "" : '<div class="readout"><span>Records</span><strong>' +
    count + " " + (count === 1 ? "entry" : "entries") + "</strong></div>") + "</div>" +
    (abstract ? '<p class="folio-abstract">' + esc(abstract) + "</p>" : "") +
    '<div class="folio-rule" aria-hidden="true"></div></header>';
}

function entryPath(record, parent) {
  const [scope, type] = record.catalogId.split("-");
  if (record.section === "minor-houses") {
    return {
      path: ["AST", "NX", "HSE", "MINOR", record.slug.replace(/^house-/, "").toUpperCase()],
      trail: [["The Astravael Codex", "#/universe"], ["Nexara", base],
        ["Houses", base + "/houses"], parent],
    };
  }
  const code = record.route.split("?")[0].split("/").pop().toUpperCase();
  return {
    path: ["AST", ...(scope === "NX" ? ["NX"] : []), type, code],
    trail: [["The Astravael Codex", "#/universe"], ...(scope === "NX" ? [["Nexara", base]] : []), parent],
  };
}

function factLedger(facts) {
  const pairs = facts.filter(([, value]) => value !== "" && value != null);
  if (!pairs.length) return "";
  return '<dl class="facts-ledger">' + pairs.map(([label, value]) =>
    "<div><dt>" + esc(label) + "</dt><dd>" + value + "</dd></div>").join("") + "</dl>";
}

function coordinates(region) {
  return "R" + String(region.x).padStart(2, "0") + " · " + region.y;
}

function regionLink(region, className = "") {
  return link(region.name, base + "/map?region=" + encodeURIComponent(region.name), className);
}

function locator(region) {
  if (!region) return "";
  const x = 20 + (region.x - .5) * 5;
  const y = 12 + (-region.y - .5) * 5;
  const scale = Array.from({ length: 5 }, (_, i) => {
    const offset = i * 25;
    return "M" + (20 + offset) + " 12v100M20 " + (12 + offset) + "h100";
  }).join("");
  return '<section class="locator"><h2>Region locator</h2><div class="locator-chart">' +
    '<svg viewBox="0 0 140 124" aria-hidden="true"><path class="locator-scale" d="' + scale +
    '"/><circle cx="70" cy="62" r="50"/><circle cx="70" cy="62" r="25"/><path class="locator-line" d="M' +
    x + " 12V" + y + "H20" + '"/><path class="locator-mark" d="M' + x + " " + (y - 5) +
    'l5 5-5 5-5-5Z"/></svg></div><div class="locator-caption">' + regionLink(region) +
    "<span>" + esc(coordinates(region)) + "</span></div></section>";
}

function recordLinks(related) {
  const records = related.filter(Boolean);
  return records.length ? '<ul class="related-records">' + records.map(row =>
    '<li><a href="' + esc(row.route) + '">' + catalogTag(row.catalogId) +
    "<span>" + esc(recordName(row)) + "</span></a></li>").join("") + "</ul>" : "";
}

function neighbors(record, records) {
  const index = records.findIndex(row => row.route === record.route);
  if (index < 0 || records.length < 2) return "";
  return '<nav class="article-neighbors" aria-label="Adjacent entries">' + [-1, 1].map(step => {
    const row = records[index + step];
    if (!row) return "<span></span>";
    const label = step < 0 ? "Preceding entry" : "Following entry";
    return '<a href="' + esc(row.route) + '"><span class="neighbor-label">' + label + "</span><strong>" +
      esc(recordName(row)) + "</strong>" + catalogTag(row.catalogId) + "</a>";
  }).join("") + "</nav>";
}

function headingMarkup(id, title, number) {
  return '<h2 id="' + esc(id) + '" class="dossier-heading"><span class="section-number">§ ' + number +
    "</span> " + title + "</h2>";
}

function dossier(record, { parent, intro = "", before = "", timeline, houseInk = "", sections = [], facts = [], related = [], peers = [],
  locate = false, variant = "star", init = () => {} } = {}) {
  const title = recordName(record);
  const region = record.regionInfo;
  const house = record.house || (record.ink && record.classification === "House" ? title : "");
  const classification = factLedger([
    ["Class", esc(record.classification)],
    ["House", house ? (record.ink ? '<span class="ink-swatch" data-ink="' + esc(record.ink) +
      '" aria-hidden="true"></span>' : "") + link(house, record.houseRoute) : ""],
    ["Region", region ? regionLink(region) + " " + catalogTag(region.catalogId) : ""],
    ["Coordinates", region ? '<span class="mono">' + esc(coordinates(region)) + "</span>" : ""],
  ]);
  const references = recordLinks(related);
  const headings = [...(record.headings || []), ...sections];
  let number = 0;
  const divider = () => number > 1 ? sigilDivider(variant) : "";
  const articleHeadings = record.headings || [];
  const eras = timeline ? articleHeadings.slice(Math.max(0, articleHeadings.findIndex(item => item.id === timeline.start))) : [];
  let eraOpen = false;
  const reading = record.html ? record.html.replace(/<h2 id="([^"]+)">(.+?)<\/h2>/g, (_, id, name) => {
    number++;
    if (eras.some(era => era.id === id)) {
      const previous = eraOpen ? "</section>" : '<div class="history-timeline">' +
        '<svg class="history-ticks" width="16" height="100%" aria-hidden="true"><defs>' +
        '<pattern id="era-ticks" width="16" height="32" patternUnits="userSpaceOnUse">' +
        '<path d="M0 .5h16M0 8.5h9M0 16.5h12M0 24.5h9"/></pattern></defs>' +
        '<rect width="16" height="100%" fill="url(#era-ticks)"/></svg>';
      const live = timeline.current === id;
      eraOpen = true;
      return previous + '<section class="history-era"' + (live ? ' data-era-current' : "") + '>' +
        '<span class="era-node" aria-hidden="true"></span>' + headingMarkup(id, name, number) +
        (live ? '<p class="era-current mono">Current era</p>' : "");
    }
    return divider() + headingMarkup(id, name, number);
  }) : intro;
  const body = reading + (eraOpen ? "</section></div>" : "") + sections.map(section => {
    number++;
    return '<section>' + divider() + headingMarkup(section.id, esc(section.title), number) + section.html + "</section>";
  }).join("");
  const ledger = factLedger(facts);
  const contents = headings.length ? '<nav class="dossier-contents" aria-labelledby="contents-title"><h2 id="contents-title">On this page</h2><ol>' +
    headings.map(({ id, title }, i) => '<li><a data-section="' + esc(id) + '" href="' +
      esc(record.route + "?section=" + id) + '"><span class="section-number">§ ' + (i + 1) +
      "</span><span>" + esc(title) + "</span></a></li>").join("") + "</ol></nav>" : "";
  const header = folio(title, { ...entryPath(record, parent), id: record.catalogId, abstract: record.summary });
  const apparatus = '<details class="dossier-apparatus" aria-label="Entry reference"><summary>Entry reference</summary>' +
    '<div class="apparatus-inner">' + (before ? "" : plate(record, { eager: true,
      caption: record.plateTitle || (record.section === "minor-houses" ? "Catalog sigil" : "") })) + contents +
    (ledger ? "<section><h2>Quick Facts</h2>" + ledger + "</section>" : "") +
    (locate ? locator(region) : "") + "</div></details>";
  const notes = '<aside class="marginalia" aria-labelledby="classification-title"><div><h2 id="classification-title">Classification</h2>' +
    '<p class="marginalia-id">' + catalogTag(record.catalogId) + "</p>" + classification +
    '</div>' + (references ? '<details class="marginalia-related"><summary>Related entries</summary>' +
      '<h2>Related entries</h2>' + references + "</details>" : "") + "</aside>";
  return page(title, '<div class="shell archive dossier"' + (houseInk ? ' data-house-folio data-ink="' + esc(houseInk) + '"' : "") +
    (timeline ? ' data-history' : "") +
    '>' + header + before + '<div class="dossier-grid">' + notes + apparatus +
    '<article class="dossier-reading prose" aria-label="' + esc(title) + '">' + body +
    neighbors(record, peers) + "</article></div></div>", () => {
    const disposeContents = mountDossier();
    const disposeGlossary = mountGlossary(record.glossary || []);
    const disposeExtra = init();
    return () => {
      disposeContents();
      disposeGlossary?.();
      disposeExtra?.();
    };
  });
}

function mountDossier() {
  const controller = new AbortController();
  const listener = { signal: controller.signal };
  const apparatus = $(".dossier-apparatus", main);
  const apparatusInner = $(".apparatus-inner", apparatus);
  const artwork = $(".plate", apparatusInner);
  const marginalia = $(".marginalia", main);
  const related = $(".marginalia-related", main);
  const wide = matchMedia("(min-width: 770px)");
  const updateApparatus = () => {
    apparatus.open = wide.matches;
    if (artwork) {
      if (wide.matches) apparatusInner.prepend(artwork);
      else marginalia.before(artwork);
    }
    if (related) related.open = wide.matches;
  };
  updateApparatus();
  wide.addEventListener("change", updateApparatus, listener);
  const sections = $$("[data-section]", apparatus).map(anchor => [anchor, document.getElementById(anchor.dataset.section)]);
  const eras = $$(".history-era", main);
  let frame = 0;
  function sync() {
    frame = 0;
    const threshold = Math.max($("#world-nav").getBoundingClientRect().bottom, $(".masthead").offsetHeight) + 48;
    let active;
    for (const [anchor, section] of sections) {
      if (section.getBoundingClientRect().top <= threshold) active = anchor;
      else break;
    }
    if (eras.length) {
      const marker = Math.max(threshold, innerHeight * .33);
      let reading = null;
      for (const era of eras) {
        const bounds = era.getBoundingClientRect();
        const passed = bounds.top <= marker;
        era.toggleAttribute("data-era-passed", passed);
        if (passed && bounds.bottom > marker) reading = era;
      }
      for (const era of eras) era.toggleAttribute("data-era-reading", era === reading);
      if (reading) active = sections.find(([, section]) => section.parentElement === reading)?.[0] || active;
    }
    if (!active && sections.length) active = sections[0][0];
    for (const [anchor] of sections) {
      if (anchor === active) anchor.setAttribute("aria-current", "location");
      else anchor.removeAttribute("aria-current");
    }
  }
  function queue() {
    if (!frame) frame = requestAnimationFrame(sync);
  }
  addEventListener("scroll", queue, { passive: true, ...listener });
  addEventListener("resize", queue, listener);
  queue();
  return () => {
    controller.abort();
    cancelAnimationFrame(frame);
  };
}

function alphabetical(record) {
  return (recordName(record)[0] || "").toUpperCase();
}

function alphabeticalBand(record) {
  const initial = recordName(record).replace(/^The /i, "")[0]?.toUpperCase() || "";
  return initial < "G" ? "A–F" : initial < "M" ? "G–L" : initial < "S" ? "M–R" : "S–Z";
}

function renderLedger(records, view, group, variant, metadata, heading = "h2") {
  const groups = new Map();
  for (const row of records) {
    const key = group(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return [...groups].map(([label, rows], index) => (index ? sigilDivider(variant) : "") +
    '<section class="ledger-group">' + (label ? '<' + heading + ' class="ledger-group-title">' + esc(label) +
    "</" + heading + ">" : "") + '<ul class="' + (view === "plates" ? "contact-sheet" : "ledger") + '">' +
    rows.map(row => {
      const articleStats = row.readingMinutes ? row.sectionCount + " " + (row.sectionCount === 1 ? "section" : "sections") +
        " · " + row.readingMinutes + " min" : "";
      const info = metadata?.(row) ?? articleStats;
      const sheet = view === "plates";
      return '<li><a class="' + (sheet ? "plate contact-record" : "ledger-row") + '" href="' + esc(row.route) + '">' +
        (sheet ? plate(row, { contact: true }) + '<span class="contact-caption">' : "") +
        (catalogTag(row.catalogId) || (row.catalogPath ? '<span class="mono gold">' + esc(row.catalogPath) + "</span>" : "")) +
        '<strong class="record-title">' + esc(recordName(row)) + "</strong>" +
        (row.summary ? '<span class="record-abstract">' + esc(row.summary) + "</span>" : "") +
        (info ? '<span class="record-meta">' + esc(info) + "</span>" : "") + (sheet ? "</span>" : "") + "</a></li>";
    }).join("") + "</ul></section>").join("");
}

function ledgerIndex(title, records, config) {
  const { path, trail, group = alphabetical, variant = "star", fields = [], selectors = {}, extra = "",
    after = "", filterLabel = "Filter " + title.toLowerCase(), metadata, size = 0, text = () => "",
    compare = (a, b) => group(a).localeCompare(group(b)) || recordName(a).localeCompare(recordName(b)) } = config;
  const sorted = [...records].sort(compare);
  return page(title, '<div class="shell archive archive-index">' + folio(title, { path, trail, count: records.length }) +
    extra + filterForm(filterLabel, fields, true) +
    '<div id="listing"></div>' + after + '</div>', () => filterList(sorted, {
    fields: selectors, size, viewToggle: true,
    text: row => [row.catalogId, recordName(row), row.summary, row.description, row.subtitle, metadata?.(row), text(row)].filter(Boolean).join(" "),
    render: (rows, view) => renderLedger(rows, view, group, variant, metadata),
  }));
}

function mountGlossary(entries) {
  if (!entries.length) return;
  const reader = $(".dossier-reading", main);
  const terms = new Map(entries.map(term => [term.termId, term]));
  const popup = document.createElement("div");
  popup.className = "glossary-popover plate";
  popup.id = "glossary-preview";
  popup.setAttribute("role", "group");
  popup.setAttribute("aria-labelledby", "glossary-title");
  const native = typeof popup.showPopover === "function";
  if (native) popup.setAttribute("popover", "manual");
  popup.hidden = true;
  const controller = new AbortController();
  const listener = { signal: controller.signal };
  let trigger, dismissed, press, pressed, pressPoint;
  let linger = 0;
  let hold = 0;

  function position() {
    if (!trigger) return;
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft || 0;
    const top = viewport?.offsetTop || 0;
    const right = left + (viewport?.width || document.documentElement.clientWidth);
    const bottom = top + (viewport?.height || innerHeight);
    const box = trigger.getBoundingClientRect();
    const gap = 8;
    if (box.bottom < top || box.top > bottom || box.right < left || box.left > right) {
      close();
      return;
    }
    const roomBelow = bottom - box.bottom - 2 * gap;
    const roomAbove = box.top - top - 2 * gap;
    popup.style.maxWidth = Math.max(1, right - left - 2 * gap) + "px";
    popup.style.maxHeight = "none";
    const below = roomBelow >= popup.offsetHeight || roomBelow >= roomAbove;
    popup.style.maxHeight = Math.max(1, below ? roomBelow : roomAbove) + "px";
    popup.style.left = Math.max(left + gap, Math.min(box.left, right - popup.offsetWidth - gap)) + "px";
    popup.style.top = (below ? box.bottom + gap : box.top - popup.offsetHeight - gap) + "px";
  }

  function close(restore = false) {
    const previous = trigger;
    if (!previous) return;
    trigger = null;
    previous.removeAttribute("aria-describedby");
    if (native) popup.hidePopover();
    popup.hidden = true;
    if (restore) {
      dismissed = previous;
      previous.focus({ preventScroll: true });
    }
  }

  function open(anchor) {
    clearTimeout(linger);
    if (anchor === trigger || anchor === dismissed) return;
    close();
    trigger = anchor;
    const term = terms.get(anchor.dataset.term);
    popup.innerHTML = catalogTag(term.catalogId) + '<strong id="glossary-title">' + esc(term.label) +
      '</strong><p id="glossary-description">' + esc(term.summary) + "</p>" +
      link("Open record", term.route, "glossary-open");
    $(".glossary-open", popup).setAttribute("aria-label", "Open record for " + term.label);
    anchor.after(popup);
    anchor.setAttribute("aria-describedby", "glossary-description");
    popup.hidden = false;
    if (native) popup.showPopover();
    position();
  }

  function target(event) {
    return event.target.closest(".glossary-term");
  }

  function deferClose() {
    clearTimeout(linger);
    linger = setTimeout(() => {
      if (trigger && !trigger.matches(":hover, :focus") && !popup.matches(":hover, :focus-within")) close();
    }, 180);
  }

  reader.addEventListener("pointerover", event => {
    const anchor = target(event);
    if (anchor && event.pointerType !== "touch") open(anchor);
  }, listener);
  reader.addEventListener("pointerout", event => {
    if (target(event) === dismissed && !dismissed?.contains(event.relatedTarget)) dismissed = null;
    if (target(event) || popup.contains(event.target)) deferClose();
  }, listener);
  reader.addEventListener("focusin", event => {
    const anchor = target(event);
    if (anchor) open(anchor);
  }, listener);
  reader.addEventListener("focusout", event => {
    const next = event.relatedTarget;
    if (event.target === dismissed && next !== dismissed) dismissed = null;
    if (trigger && next !== trigger && !popup.contains(next) && !trigger.matches(":hover")) close();
  }, listener);
  document.addEventListener("keydown", event => {
    if (trigger && event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    }
  }, { capture: true, ...listener });
  document.addEventListener("pointerdown", event => {
    const anchor = target(event);
    if (event.target !== trigger && !popup.contains(event.target)) close();
    dismissed = null;
    pressed = null;
    if (event.pointerType !== "touch" || !anchor) return;
    press = event.pointerId;
    pressPoint = [event.clientX, event.clientY];
    hold = setTimeout(() => {
      pressed = anchor;
      open(anchor);
    }, 520);
  }, listener);
  function endPress(event) {
    if (event.pointerId !== press) return;
    clearTimeout(hold);
    press = null;
  }
  document.addEventListener("pointerup", endPress, listener);
  document.addEventListener("pointercancel", endPress, listener);
  document.addEventListener("pointermove", event => {
    if (event.pointerId === press && Math.hypot(event.clientX - pressPoint[0], event.clientY - pressPoint[1]) > 10) {
      endPress(event);
    }
  }, listener);
  reader.addEventListener("contextmenu", event => {
    if (pressed === target(event) && pressed) event.preventDefault();
  }, listener);
  reader.addEventListener("click", event => {
    if (pressed === target(event) && pressed) {
      event.preventDefault();
      pressed = null;
    }
  }, listener);
  addEventListener("scroll", position, { capture: true, passive: true, ...listener });
  addEventListener("resize", position, listener);
  window.visualViewport?.addEventListener("resize", position, listener);
  window.visualViewport?.addEventListener("scroll", position, listener);
  return () => {
    close();
    controller.abort();
    clearTimeout(linger);
    clearTimeout(hold);
  };
}
