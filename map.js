"use strict";

function mountMap(regions, cities, initial) {
  const container = $("#map-viewport");
  const paper = $("#map-paper");
  const overview = $(".map-overview", paper);
  const fragments = $(".map-fragments", paper);
  const highlight = $(".map-active", paper);
  const tooltip = $(".map-tooltip", container);
  const markerLayer = $(".map-cities", container);
  const scaleLabel = $(".map-scale", container);
  const keyboardStatus = $("#map-keyboard-status");
  const selection = $("#map-selection");
  const find = $("#map-region-search");
  const matches = $("#map-region-matches");
  const compact = matchMedia("(max-width: 770px)");
  const byCell = new Map(regions.map(region => [region.x + "_" + region.y, region]));
  const byName = new Map(regions.map(region => [region.name, region]));
  const pointerPositions = new Map();
  const tiles = new Map();
  const controller = new AbortController();
  const listener = { signal: controller.signal };
  const worldSize = 1024;
  const step = worldSize / 20;
  const startRegion = byCell.get("7_-10");
  let width, height, fit, zoom = 1, offsetX = 0, offsetY = 0;
  let chosen = initial ? byName.get(initial) : null;
  let cursor = chosen || startRegion;
  let dragged = false;
  let suppressClick = false;
  let overviewDetail = false;
  let frame = 0;

  const markers = Object.values(cities).filter(city => city.x).map(city => {
    const marker = document.createElement("button");
    marker.type = "button";
    marker.className = "map-city";
    marker.title = "Select " + city.name + "'s region";
    marker.innerHTML = starGlyph() + "<span>" + esc(city.name) + "</span>";
    marker.addEventListener("click", event => {
      if (!suppressClick || event.detail === 0) openRegion(byCell.get(city.x + "_" + city.y), false, compact.matches);
    }, listener);
    markerLayer.append(marker);
    return [city, marker];
  });

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function hideTooltip() {
    tooltip.hidden = true;
  }

  function position(event) {
    const bounds = container.getBoundingClientRect();
    return { x: event.clientX - bounds.left - container.clientLeft, y: event.clientY - bounds.top - container.clientTop };
  }

  function regionAt(point) {
    const size = step * fit * zoom;
    const col = Math.floor((point.x - offsetX) / size) + 1;
    const row = Math.floor((point.y - offsetY) / size) + 1;
    return byCell.get(col + "_" + (-row));
  }

  function setLimits() {
    const drawn = worldSize * fit * zoom;
    offsetX = drawn > width ? clamp(offsetX, width - drawn, 0) : (width - drawn) / 2;
    offsetY = drawn > height ? clamp(offsetY, height - drawn, 0) : (height - drawn) / 2;
  }

  function showTiles() {
    const scale = fit * zoom;
    const required = new Set();
    if (scale >= 1.65) {
      const size = step * scale;
      const minCol = clamp(Math.floor(-offsetX / size), 0, 19);
      const maxCol = clamp(Math.ceil((width - offsetX) / size), 0, 20);
      const minRow = clamp(Math.floor(-offsetY / size), 0, 19);
      const maxRow = clamp(Math.ceil((height - offsetY) / size), 0, 20);
      for (let col = minCol; col < maxCol; col++) {
        for (let row = minRow; row < maxRow; row++) {
          const key = (col + 1) + "_" + (-row - 1);
          required.add(key);
          if (tiles.has(key)) continue;
          const tile = new Image();
          tile.alt = "";
          tile.decoding = "async";
          tile.draggable = false;
          tile.style.left = col * step + "px";
          tile.style.top = row * step + "px";
          tile.width = tile.height = 512;
          tile.src = "assets/img/map/tiles/" + key + ".webp";
          tiles.set(key, tile);
          fragments.append(tile);
        }
      }
    }
    for (const [key, tile] of tiles) {
      if (!required.has(key)) {
        tile.remove();
        tiles.delete(key);
      }
    }
  }

  function redraw() {
    frame = 0;
    setLimits();
    const scale = fit * zoom;
    paper.style.transform = "translate(" + offsetX + "px," + offsetY + "px) scale(" + scale + ")";
    paper.style.setProperty("--map-hairline", 1 / scale + "px");
    scaleLabel.textContent = "Zoom · " + Math.round(zoom * 100) + "%";
    $('[data-zoom="out"]', container).disabled = zoom <= 1;
    $('[data-zoom="in"]', container).disabled = zoom >= 12;
    for (const [city, marker] of markers) {
      const x = offsetX + (city.x - .5) * step * scale;
      const y = offsetY + (-city.y - .5) * step * scale;
      marker.hidden = x < 0 || y < 0 || x > width || y > height;
      marker.classList.toggle("map-city-label-left", x > width / 2 && x + marker.offsetWidth - 8 > width);
      marker.style.transform = "translate(" + x + "px," + y + "px)";
    }
    const selected = cursor || chosen;
    highlight.toggleAttribute("hidden", !selected);
    if (selected) {
      highlight.setAttribute("x", (selected.x - 1) * step);
      highlight.setAttribute("y", (-selected.y - 1) * step);
    }
    if (scale > .91 && !overviewDetail) {
      overviewDetail = true;
      const large = new Image();
      large.onload = () => { overview.src = large.src; };
      large.src = "assets/img/map/nexara_map_2560.webp";
    }
    showTiles();
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(redraw);
  }

  function resize() {
    if (!container.clientWidth || !container.clientHeight) return;
    const mapX = width ? (width / 2 - offsetX) / (fit * zoom) : worldSize / 2;
    const mapY = height ? (height / 2 - offsetY) / (fit * zoom) : worldSize / 2;
    width = container.clientWidth;
    height = container.clientHeight;
    fit = Math.min(width, height) / worldSize;
    offsetX = width / 2 - mapX * fit * zoom;
    offsetY = height / 2 - mapY * fit * zoom;
    schedule();
  }

  function zoomAt(next, point, previous = point) {
    next = clamp(next, 1, 12);
    const ratio = next / zoom;
    offsetX = point.x - (previous.x - offsetX) * ratio;
    offsetY = point.y - (previous.y - offsetY) * ratio;
    zoom = next;
    hideTooltip();
    schedule();
  }

  function centerRegion(region, force = false) {
    const x = (region.x - .5) * step * fit * zoom;
    const y = (-region.y - .5) * step * fit * zoom;
    if (force || offsetX + x < 15 || offsetX + x > width - 15 || offsetY + y < 15 || offsetY + y > height - 15) {
      offsetX = width / 2 - x;
      offsetY = height / 2 - y;
    }
  }

  function drawPanel() {
    if (!chosen) {
      selection.innerHTML = '<h2 id="region-title">Regions</h2><p class="muted">Select a region on the map, choose a city marker, or look up a region by name.</p>';
      return;
    }
    const city = Object.entries(cities).find(([, value]) => value.x === chosen.x && value.y === chosen.y);
    selection.innerHTML = '<h2 id="region-title" tabindex="-1">' + esc(chosen.name) +
      '</h2><div class="readout"><span>Coordinates</span><strong>' + esc(coordinates(chosen)) + "</strong>" +
      catalogTag(chosen.catalogId) + "</div>" +
      (city ? '<p class="map-city-link">' + link(city[1].name, base + "/places/" + city[0]) + "</p>" : "") +
      prose(chosen.basicInfo) + (chosen.locations.length ? '<h3 class="map-locations-title">Locations</h3><ul class="map-location-list">' +
        chosen.locations.map(location => "<li>" + catalogTag(location.catalogId) + " " + link(location.name, location.route) + "</li>").join("") + "</ul>" : "");
  }

  function openRegion(region, recenter = false, focus = false) {
    if (!region) return;
    chosen = cursor = region;
    centerRegion(region, recenter);
    hideTooltip();
    drawPanel();
    if (focus) $("#region-title", selection)?.focus();
    schedule();
  }

  function pointPair() {
    const [a, b] = pointerPositions.values();
    return {
      center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      distance: Math.hypot(a.x - b.x, a.y - b.y),
    };
  }

  function drawHover(region, point) {
    if (!region) {
      hideTooltip();
      return;
    }
    tooltip.textContent = coordinates(region) + " · " + region.name;
    tooltip.hidden = false;
    const x = clamp(point.x + 12, 4, Math.max(4, width - tooltip.offsetWidth - 6));
    const y = clamp(point.y + 12, 4, Math.max(4, height - tooltip.offsetHeight - 6));
    tooltip.style.transform = "translate(" + x + "px," + y + "px)";
  }

  container.addEventListener("wheel", event => {
    if (event.target.closest(".map-controls")) return;
    event.preventDefault();
    const delta = event.deltaY * (event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? height : 1);
    zoomAt(zoom * Math.exp(-delta * .0018), position(event));
  }, { ...listener, passive: false });
  container.addEventListener("pointerdown", event => {
    if (event.target.closest(".map-controls") || event.button !== 0) return;
    if (!pointerPositions.size) {
      dragged = false;
      suppressClick = false;
    }
    if (pointerPositions.size >= 2) return;
    if (!event.target.closest(".map-city")) container.setPointerCapture(event.pointerId);
    const point = position(event);
    pointerPositions.set(event.pointerId, { ...point, origin: point });
    hideTooltip();
  }, listener);
  container.addEventListener("pointermove", event => {
    const current = position(event);
    const previous = pointerPositions.get(event.pointerId);
    if (!previous) {
      if (!pointerPositions.size && event.pointerType === "mouse" && !event.target.closest("button")) {
        drawHover(regionAt(current), current);
      } else {
        hideTooltip();
      }
      return;
    }
    const before = pointerPositions.size === 2 ? pointPair() : null;
    pointerPositions.set(event.pointerId, { ...current, origin: previous.origin });
    if (before) {
      const after = pointPair();
      if (before.distance > 0) zoomAt(zoom * after.distance / before.distance, after.center, before.center);
      dragged = true;
    } else if (dragged || Math.hypot(current.x - previous.origin.x, current.y - previous.origin.y) > 4) {
      if (!dragged) {
        container.setPointerCapture(event.pointerId);
        container.classList.add("dragging");
      }
      dragged = true;
      offsetX += current.x - previous.x;
      offsetY += current.y - previous.y;
      schedule();
    }
  }, listener);
  function finishPointer(event) {
    if (!pointerPositions.delete(event.pointerId)) return;
    if (!pointerPositions.size) {
      suppressClick = dragged || event.type === "pointercancel";
      container.classList.remove("dragging");
    }
  }
  container.addEventListener("pointerup", finishPointer, listener);
  container.addEventListener("pointercancel", finishPointer, listener);
  container.addEventListener("pointerleave", hideTooltip, listener);
  container.addEventListener("click", event => {
    const control = event.target.closest("[data-zoom]");
    if (control) {
      const action = control.dataset.zoom;
      if (action === "reset") {
        zoom = 1;
        offsetX = (width - worldSize * fit) / 2;
        offsetY = (height - worldSize * fit) / 2;
        schedule();
      } else {
        zoomAt(zoom * (action === "in" ? 1.55 : 1 / 1.55), { x: width / 2, y: height / 2 });
      }
      return;
    }
    if (!suppressClick && !event.target.closest("button")) openRegion(regionAt(position(event)), false, compact.matches);
  }, listener);
  container.addEventListener("keydown", event => {
    if (event.target !== container) return;
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    if (directions[event.key]) {
      event.preventDefault();
      const [dx, dy] = directions[event.key];
      const x = clamp(cursor.x + dx, 1, 20);
      const y = clamp(cursor.y + dy, -20, -1);
      cursor = byCell.get(x + "_" + y);
      keyboardStatus.textContent = cursor.name + ", " + cursor.x + ", " + cursor.y;
      centerRegion(cursor);
      schedule();
      const size = step * fit * zoom;
      drawHover(cursor, { x: offsetX + (cursor.x - .5) * size, y: offsetY + (-cursor.y - .5) * size });
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openRegion(cursor, false, true);
    } else if (["+", "=", "-"].includes(event.key)) {
      event.preventDefault();
      zoomAt(zoom * (event.key === "-" ? 1 / 1.55 : 1.55), { x: width / 2, y: height / 2 });
    }
  }, listener);
  find.addEventListener("input", () => {
    const text = normal(find.value);
    const results = text ? regions.filter(row => normal(row.name).includes(text)).slice(0, 12) : [];
    matches.innerHTML = results.map(row => '<button type="button" class="button" data-region="' + esc(row.name) + '">' +
      esc(row.name) + "</button>").join("") || (text ? '<p class="muted" role="status">No matching regions.</p>' : "");
  }, listener);
  matches.addEventListener("click", event => {
    const button = event.target.closest("[data-region]");
    if (button) {
      openRegion(byName.get(button.dataset.region), true, true);
      find.value = "";
      matches.innerHTML = "";
    }
  }, listener);

  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();
  drawPanel();
  return () => {
    controller.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}
