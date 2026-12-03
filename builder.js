"use strict";

const builderRoute = "#/nexara/builder";
const builderStorage = "codex.characterDraft";
const genders = ["female", "male", "non-binary"];
const identityFields = ["name", "gender", "description"];
const backgroundFields = ["exactAge", "alternatives", "secondTendency", "backstory"];
const starianAgeNote = "Nexara orbits its sun faster than many worlds, so Starian ages in cycles sound high. A Starian over a thousand cycles may still be a young adult; that is a sense of scale, not a threshold.";
const raceSpecies = {
  Starian: "starians", Human: "humans", Kharai: "kharai", Rivani: "rivani",
  Olyth: "olyth", Zencadian: "zencadians", Elyri: "elyri",
};

function traitGroups(category) {
  return category.subcategories?.length ? category.subcategories.map(group => ({ name: group.name, options: group.traits })) :
    [{ name: "", options: category.options }];
}

const factionGroups = [
  { name: "Starian Houses and minor Houses", through: "Edras", matches: (race, world) => race === "Starian" && world !== "Xeon" },
  { name: "Starian civic backgrounds", names: ["Mixed-house civic", "General Starian", "No House", "Colonist on Pilgrimage"],
    matches: (race, world, name) => race === "Starian" && (!world || (world === "Xeon") === (name === "Colonist on Pilgrimage")) },
  { name: "Terran accords", through: "Farfield Directorate",
    matches: (race, world, name) => (!world || world === "Terra") &&
      (race === "Human" || (["Kharai", "Rivani", "Olyth"].includes(race) && name === "Woven Compact")) },
  { name: "Xeon blocs and communities", through: "Mixed station community",
    matches: (race, world, name) => (world === "Xeon" || world === "orbital/station" || (!world && race === "Human")) &&
      (race === "Human" || (["Kharai", "Rivani", "Olyth"].includes(race) && /community$/.test(name))) },
  { name: "Kharai, Rivani and Olyth institutions", names: ["Clanmoot", "Table of Fellowships", "Pattern Assembly"],
    matches: (race, world, name) => (!world || world === "Xeon") &&
      { Kharai: "Clanmoot", Rivani: "Table of Fellowships", Olyth: "Pattern Assembly" }[race] === name },
  { name: "Zencadian stewardships", through: "The Watch", matches: race => race === "Zencadian" },
  { name: "Elyri attunements", through: "Blaze", matches: race => race === "Elyri" },
];

function groupFactions(category) {
  const explicit = new Set(factionGroups.flatMap(group => group.names || []));
  let cursor = 0;
  const groups = factionGroups.map(group => {
    if (group.names) return { ...group, options: category.options.filter(option => group.names.includes(option.name)) };
    const end = category.options.findIndex(option => option.name === group.through);
    const options = end < cursor ? [] : category.options.slice(cursor, end + 1).filter(option => !explicit.has(option.name));
    if (end >= cursor) cursor = end + 1;
    return { ...group, options };
  });
  const filed = new Set(groups.flatMap(group => group.options));
  const remaining = category.options.filter(option => !filed.has(option));
  if (remaining.length) groups.push({ name: "Other factions", options: remaining });
  return groups;
}

function optionDescription(description) {
  return description.trim().split(/\n\s*\n/).map(block => {
    let plainLines = [];
    let html = "";
    function flush() {
      if (plainLines.length) html += prose(plainLines.join("\n"));
      plainLines = [];
    }
    for (const line of block.split(/\r?\n/)) {
      const readout = /^(Default bonuses|Suggested aptitudes):\s*(.*)$/i.exec(line.trim());
      if (readout) {
        flush();
        html += '<dl class="trait-readout"><dt>' + esc(readout[1]) + '</dt><dd>' + esc(readout[2]) + '</dd></dl>';
      } else plainLines.push(line.replace(/ — /g, " – "));
    }
    flush();
    return html;
  }).join("");
}

function traitChecks(description) {
  return description.split(/\n+|(?<=[.!?])\s+/).map(line => line.trim()).filter(line =>
    /^(?:Requires? |(?:Starian starting access|House traditions) requires? |Available to all species with |Both participants must bring )/i.test(line) ||
    /\b(?:is restricted to|only available to|must have prior)\b/i.test(line));
}

function checkReadout(note) {
  return '<p class="trait-check"><strong>Check</strong> ' + esc(note) + '</p>';
}

function characterEffects(picks, attributes, skillNames) {
  const totals = new Map(attributes.map(name => [name, 0]));
  const skills = new Map();
  const aptitudes = new Set();
  const checks = [];
  const attribute = attributes.join("|");
  const inline = new RegExp("\\+(\\d+)\\s+(" + attribute + ")\\b|\\b(" + attribute + ")\\s+\\+(\\d+)\\b", "gi");
  function addSkill(name, amount) {
    const key = name.trim().toLowerCase();
    if (totals.has(key)) return;
    const label = skillNames.get(key) || name.trim();
    skills.set(label, (skills.get(label) || 0) + Number(amount));
  }
  for (const option of picks) {
    const description = option.description;
    for (const [, before, name, afterName, after] of description.matchAll(inline)) {
      const key = (name || afterName).toLowerCase();
      totals.set(key, totals.get(key) + Number(before || after));
    }
    for (const [, list] of description.matchAll(/^\s*Suggested aptitudes:\s*(.+)$/gim)) {
      for (const item of list.replace(/\.$/, "").split(/[,;]/)) aptitudes.add(item.trim());
    }
    for (const [, block] of description.matchAll(/(?:Default bonuses|Starting skills|\bSkills):\s*([^.!?\n]+)/gi)) {
      for (const item of block.split(/[,;]/)) {
        const match = /^\s*(?:\+(\d+)\s+([\w -]+)|([\w -]+?)\s+\+(\d+))\s*$/.exec(item);
        if (match) addSkill(match[2] || match[3], match[1] || match[4]);
      }
    }
    for (const [, name, amount] of description.matchAll(/\bGrants ([\w -]+?)\s+\+(\d+)\s+directly\b/gi)) {
      addSkill(name, amount);
    }
    for (const check of traitChecks(description)) checks.push([option.name, check]);
  }
  return { totals, skills, aptitudes: [...aptitudes], checks };
}

function affix(number) {
  return number > 0 ? "+" + number : String(number);
}

function traitLabel(name) {
  return esc(name.replaceAll(" — ", " – "));
}

function premadeAge(premade, starian) {
  const units = starian ? "(?:Nexaran )?cycles?" : "years?";
  const number = "(\\d[\\d,]*(?:\\.\\d+)?)";
  const text = premade.description + "\n" + premade.backstory;
  const patterns = [
    new RegExp("\\b" + number + "(?:[ -])" + units + "[ -]old\\b", "i"),
    new RegExp("\\b(?:age[ds]?[: ]+|\\bat age )" + number + "(?:[ -])" + units + "\\b", "i"),
  ];
  return patterns.map(pattern => pattern.exec(text)?.[1]).find(Boolean)?.replaceAll(",", "") || "";
}

async function builderPage(query) {
  const [categories, premades, skills] = await Promise.all([readData("traits"), readData("premades"), readData("skills")]);
  const steps = [{ id: "identity", name: "Identity" }, ...categories];
  steps.splice(steps.findIndex(category => category.id === "gear-set"), 0, { id: "background", name: "Background" });
  const required = steps.filter(category => category.id !== "appearance-builder");
  const title = "Character Builder";
  return page(title, '<div class="shell archive builder">' +
    folio(title, { path: ["AST", "NX", "BUILDER"], id: catalog.builderId,
      trail: [["The Astravael Codex", "#/universe"], ["Nexara", base]],
      abstract: "The mock builder checks the main rules only. Voyage's character creator has the final word.",
    }) +
    '<div class="builder-tools"><div class="builder-premade"><label class="mono" for="builder-premade">Start from a premade</label>' +
    '<select id="builder-premade"><option value="">Select a premade</option>' + premades.map(record =>
      '<option value="' + esc(record.id) + '">' + esc(record.name) + '</option>').join("") +
    '</select><button type="button" class="button" data-build-action="premade" disabled>Load premade</button></div>' +
    '<div class="builder-actions"><button type="button" class="button primary" data-build-action="roll">Roll a character</button>' +
    '<button type="button" class="button" data-build-action="copy">Copy as text</button>' +
    '<button type="button" class="button" data-build-action="share">Share link</button>' +
    '<button type="button" class="button" data-build-action="reset">Reset</button></div></div>' +
    '<p class="builder-status mono" role="status"></p><label class="builder-recovery" hidden>Copy manually' +
    '<textarea rows="4" readonly></textarea></label>' +
    '<div class="builder-layout"><nav class="builder-rail" aria-label="Builder steps">' +
    '<p class="builder-progress-label mono" role="status"></p><div class="builder-progress" aria-hidden="true">' +
    required.map(() => "<span></span>").join("") + '</div><div class="builder-step-list"><ol>' +
    steps.map((category, i) => '<li><button type="button" data-build-step="' + i + '">' +
      '<span class="builder-step-num mono">' + i + '</span><span>' + esc(category.id === "appearance-builder" ?
        "Appearance" : i === 0 ? "IDENTITY" : category.name) + '</span><span class="builder-step-mark" aria-hidden="true"></span>' +
      '<span class="builder-step-status" data-step-status></span></button></li>').join("") +
    '</ol></div></nav><section class="builder-options" aria-labelledby="build-step-title">' +
    '<header><h2 id="build-step-title" tabindex="-1"></h2><div data-build-instructions></div>' +
    '<div class="builder-option-controls"><label class="builder-search"><span class="mono">Find an option</span>' +
    '<input type="search" placeholder="Filter options" autocomplete="off"></label>' +
    '<button type="button" class="button" data-build-action="clear">Clear step</button></div>' +
    '<p class="builder-option-count mono" role="status"></p></header><div data-build-options></div>' +
    '<nav class="builder-step-controls" aria-label="Adjacent steps"><button type="button" class="button" data-build-action="previous">Previous step</button>' +
    '<button type="button" class="button" data-build-action="next">Next step</button></nav></section>' +
    '<details class="builder-sheet"><summary>Character sheet <span data-drawer-name></span></summary>' +
    '<div class="builder-sheet-body"><h2>Character dossier</h2>' +
    '<div class="sheet-heading" hidden><h3 data-sheet-name></h3><p class="sheet-identity"></p>' +
    '<div data-sheet-portrait></div><p class="sheet-description"></p></div><div data-sheet-missing></div>' +
    '<section class="sheet-attributes"><h3>Attribute bonuses</h3>' +
    '<dl class="attribute-grid"></dl><p class="sheet-limit mono"></p></section>' +
    '<div data-sheet-ledgers></div></div></details></div></div>', () => mountBuilder(categories, steps, required, premades, skills, query));
}

function mountBuilder(categories, steps, required, premades, skills, query) {
  const root = $(".builder", main);
  const controls = $$(".builder-rail [data-build-step]", root);
  const options = $("[data-build-options]", root);
  const instructions = $("[data-build-instructions]", root);
  const optionCount = $(".builder-option-count", root);
  const filter = $('.builder-search input', root);
  const progressLabel = $(".builder-progress-label", root);
  const rail = $(".builder-step-list", root);
  const stepHeading = $("#build-step-title", root);
  const drawer = $(".builder-sheet", root);
  const progress = $(".builder-progress", root);
  const status = $(".builder-status", root);
  const select = $("#builder-premade", root);
  const recovery = $(".builder-recovery", root);
  const wide = matchMedia("(min-width: 1080px)");
  const groups = new Map(categories.map(category => [category.id, category.id === "faction" ?
    groupFactions(category) : traitGroups(category)]));
  const all = new Map(categories.map(category => [category.id, groups.get(category.id).flatMap(group => group.options)]));
  const attributes = catalog.world.attributes.attributeNames;
  const limit = catalog.world.attributes.maxStartingAttribute;
  const species = new Map(speciesRecords().map(row => [row.slug, row]));
  const skillNames = new Map(skills.map(skill => [skill.name.toLowerCase(), skill.name]));
  const max = category => Number(category.maxSelections) || 1;
  const first = (draft, category) => draft.picks[category]?.[0] || "";
  const teen = draft => first(draft, "age") === "Teenager";
  const isStarian = record => first(record, "race") === "Starian";
  const ageUnit = record => isStarian(record) ? "Nexaran cycles" : "years";
  const hasAge = value => /^(?:\d+|\d*\.\d+)(?:e[+-]?\d+)?$/i.test(value) &&
    Number.isFinite(Number(value)) && Number(value) > 0;
  const isForm = id => id === "identity" || id === "background";
  const folded = new Map();
  let step = 0;
  let draft = readDraft();
  let visible = new Map();
  let portraitKey = null;
  let rollAnimations = [];
  let stepAnimation;
  const stepAction = action => $('[data-build-action="' + action + '"]', root);

  function isComplete({ id }) {
    if (id === "identity") return identityFields.every(field => draft[field].trim());
    if (id === "background") return hasAge(draft.exactAge) && Boolean(draft.backstory.trim());
    if (id === "skills-studied" && (teen(draft) || draft.noStudies)) return true;
    return Boolean(draft.picks[id]?.length);
  }

  function eligible(category, record) {
    const race = first(record, "race");
    const world = first(record, "origin").split(" — ")[1]?.split(",")[0] || "";
    const found = groups.get(category.id);
    if (category.id === "origin") return [{ ...found[0], options: found[0].options.filter(option => race &&
      option.name.split(" — ")[0] === race) }];
    if (category.id === "affinity") {
      const group = { Starian: "Starian affinity", Elyri: "Elyri embodiment" }[race] || "Other species";
      return race ? found.filter(item => item.name === group) : [];
    }
    if (category.id === "skills-studied" && teen(record)) return [];
    if (category.id === "faction") return found.map(item => {
      const allowed = option => item.matches?.(race, world, option.name);
      return race && world ? { ...item, options: item.options.filter(allowed) } : item;
    });
    if (category.id === "magic" && race === "Starian" && !["Corsair", "Sol"].includes(first(record, "faction"))) {
      return [{ ...found[0], options: found[0].options.filter(option => option.name === "No prior magic study") }];
    }
    if (category.id === "occupation" && teen(record)) return found.filter(group => group.name !== "Practiced professions");
    return found;
  }

  function sanitize(input) {
    const record = { picks: {} };
    for (const field of [...identityFields, ...backgroundFields]) {
      const value = typeof input?.[field] === "string" ? input[field] : "";
      record[field] = field === "backstory" ? value : value.replace(/[\r\n]+/g, " ");
    }
    record.name = record.name.slice(0, 100);
    if (!genders.includes(record.gender)) record.gender = "";
    if (!hasAge(record.exactAge)) record.exactAge = "";
    if (premades.some(item => item.id === input?.premade)) record.premade = input.premade;
    for (const category of categories) {
      const raw = input?.picks?.[category.id];
      if (!Array.isArray(raw)) continue;
      const valid = new Set(eligible(category, record).flatMap(group => group.options.map(option => option.name)));
      const selected = [...new Set(raw)].filter(value => valid.has(value)).slice(0, max(category));
      if (selected.length) record.picks[category.id] = selected;
    }
    if (input?.noStudies === true && !teen(record) && !record.picks["skills-studied"]) record.noStudies = true;
    return record;
  }

  function readDraft() {
    try {
      return sanitize(JSON.parse(query.get("draft") ?? localStorage.getItem(builderStorage)));
    } catch {
      return sanitize(null);
    }
  }

  function persist() {
    try {
      localStorage.setItem(builderStorage, JSON.stringify(draft));
    } catch {
      status.textContent = "Local saving is unavailable. Use Share link to keep this build.";
      return;
    }
    if (new URLSearchParams(location.hash.split("?")[1]).has("draft")) {
      history.replaceState(history.state, "", builderRoute);
    }
  }

  function pickSummary() {
    const entries = categories.map(category => {
      const selected = draft.picks[category.id];
      const skipped = category.id === "skills-studied" &&
        (teen(draft) ? "Skipped for Teenager" : draft.noStudies ? "No prior studies" : "");
      return { category, selected: selected || (skipped ? [skipped] : []) };
    });
    const picks = entries.flatMap(({ category, selected }) => all.get(category.id).filter(option => selected.includes(option.name)));
    const race = first(draft, "race");
    const culture = first(draft, "faction");
    const identity = race && culture ? race + " — " + culture : race || culture;
    const premade = premades.find(item => item.id === draft.premade);
    const unmatched = premade ? premade.traits.filter(value => !categories.some(category =>
      all.get(category.id).some(option => option.name === value))) : [];
    const effects = characterEffects(picks, attributes, skillNames);
    const magic = first(draft, "magic");
    if (race === "Starian" && magic && magic !== "No prior magic study") {
      const notes = traitChecks(categories.find(category => category.id === "magic").description);
      effects.checks.push(...notes.map(note => [magic, note]));
    }
    return { entries, identity, unmatched, ...effects };
  }

  function drawSheet() {
    const race = first(draft, "race");
    const premade = premades.find(item => item.id === draft.premade);
    const portrait = premade?.portrait ? premade : species.get(raceSpecies[race]);
    const key = portrait?.portrait || portrait?.slug;
    if (portraitKey !== key) {
      portraitKey = key;
      const frame = portrait ? plate(portrait, { caption: portrait.name || race, showId: true }) : "";
      $("[data-sheet-portrait]", drawer).innerHTML = frame;
    }
    const { entries, identity, unmatched, totals, skills: skillTotals, aptitudes, checks } = pickSummary();
    $("[data-drawer-name]", root).textContent = draft.name.trim() || identity;
    $(".sheet-heading", drawer).hidden = !(draft.name || identity || draft.gender || draft.description);
    $("[data-sheet-name]", drawer).textContent = draft.name.trim();
    $(".sheet-identity", drawer).textContent = [draft.gender, identity].filter(Boolean).join(" · ");
    $(".sheet-description", drawer).textContent = draft.description;
    drawMissing();
    for (const [label, value] of totals) {
      const gauge = gauges.get(label);
      $("[data-gauge-value]", gauge).textContent = affix(value);
      $$(".attribute-gauge span", gauge).forEach((segment, i) => segment.classList.toggle("is-filled", i < value));
    }
    $("[data-sheet-ledgers]", drawer).innerHTML =
      '<section class="sheet-skills"><h3>Skill bonuses</h3>' + (skillTotals.size ? factLedger(Array.from(skillTotals, ([key, value]) => [key, affix(value)])) :
        '<p class="muted">No skill bonuses selected.</p>') + '</section>' +
      '<section><h3>Selected traits</h3>' + (entries.some(entry => entry.selected.length) ?
        factLedger(entries.map(({ category, selected }) => [category.name, selected.map(value =>
          '<span data-roll-pick="' + category.id + '">' + traitLabel(value) + '</span>').join("; ")])) :
        '<p class="muted">Choose a species to begin.</p>') + '</section>' +
      '<section><h3>Suggested aptitudes</h3><p class="muted">' + esc(aptitudes.join(", ") || "Choose a species.") + '</p></section>' +
      (checks.length || unmatched.length ? '<section class="sheet-checks"><h3>Check notes</h3><ul>' +
        checks.map(([option, note]) => '<li><strong>' + traitLabel(option) + '</strong> ' + esc(note) + '</li>').join("") +
        unmatched.map(value => '<li><strong>Premade detail</strong> ' + esc(value) + ' has no matching builder option.</li>').join("") +
        '</ul></section>' : "");
  }

  function drawMissing() {
    const missing = required.filter(category => !isComplete(category));
    $("[data-sheet-missing]", drawer).innerHTML = missing.length ?
      '<section class="sheet-missing"><h3>Still missing</h3><ul>' +
      missing.map(category => '<li><a href="#build-step-title" data-build-step="' + steps.indexOf(category) + '">' +
        esc(category.name) + '</a></li>').join("") + '</ul></section>' : "";
  }

  function syncControls() {
    controls.forEach((control, i) => {
      const { id } = steps[i];
      const complete = isComplete(steps[i]);
      const skipped = id === "skills-studied" && teen(draft);
      if (i === step) control.setAttribute("aria-current", "step");
      else control.removeAttribute("aria-current");
      control.classList.toggle("is-complete", complete);
      $("[data-step-status]", control).textContent = id === "appearance-builder" ? "Optional" :
        skipped ? "Skipped" : complete ? "Complete" : "Incomplete";
    });
    const category = steps[step];
    const selection = draft.picks[category.id] || [];
    const multi = max(category) > 1;
    const completeCount = required.filter(isComplete).length;
    const label = completeCount + " of " + required.length + " complete";
    if (progressLabel.textContent !== label) progressLabel.textContent = label;
    progress.style.setProperty("--complete", completeCount / required.length);
    optionCount.textContent = visible.size ? selection.length + " of " + max(category) + " selected" : "";
    for (const input of $$("input[data-trait]", options)) {
      input.checked = selection.includes(input.value);
      input.disabled = multi && !input.checked && selection.length >= max(category);
    }
    stepAction("clear").disabled = !selection.length && !(category.id === "skills-studied" && draft.noStudies);
    stepAction("previous").disabled = step === 0;
    stepAction("next").disabled = step === steps.length - 1;
    stepAction("next").textContent = step === steps.length - 2 ? "Optional appearance" : "Next step";
  }

  function characterFields(id) {
    const input = (key, label, type = "text", extra = "") => '<label>' + label + '<input type="' + type +
      '" data-character-field="' + key + '" value="' + esc(draft[key]) + '"' + extra + '></label>';
    if (id === "identity") {
      return '<div class="builder-fields">' +
        input("name", "Name (required)", "text", ' maxlength="100" required autocomplete="off"') +
        '<label>Gender (required)<select data-character-field="gender" required><option value="">Select a gender</option>' +
        genders.map(gender => '<option' + (draft.gender === gender ? ' selected' : '') + '>' + gender + '</option>').join("") +
        '</select></label>' + input("description", "One-line description (required)", "text", ' required') + '</div>';
    }
    const upbringing = first(draft, "upbringing");
    const faction = first(draft, "faction");
    const job = first(draft, "occupation");
    const motivation = first(draft, "motivation");
    const prompt = [
      upbringing && "Raised in a " + upbringing.toLowerCase(),
      faction && "shaped by " + faction,
      job && "now working as " + job.toLowerCase(),
      motivation && "you seek " + motivation.toLowerCase(),
    ].filter(Boolean).join(", ");
    return '<div class="builder-fields">' +
      input("exactAge", "Exact age in " + ageUnit(draft) + " (required)", "number",
        ' step="any" inputmode="decimal" required aria-describedby="builder-age-note"') +
      '<p class="muted" id="builder-age-note">' + (isStarian(draft) ? starianAgeNote + " " : "") +
      'Enter a positive number.</p>' +
      input("alternatives", "Alternative aptitudes (optional)") +
      input("secondTendency", "Second unweighted tendency (optional)") +
      '<label>Backstory (required)<textarea data-character-field="backstory" rows="6" required placeholder="' +
      esc(prompt ? prompt[0].toUpperCase() + prompt.slice(1) + "…" : "What shaped your character, and what do they want now?") +
      '">' + esc(draft.backstory) + '</textarea></label></div>';
  }

  function drawOptions() {
    const category = steps[step];
    visible = new Map();
    $(".builder-option-controls", root).hidden = isForm(category.id);
    if (isForm(category.id)) {
      options.innerHTML = characterFields(category.id);
      syncControls();
      return;
    }
    const raceStep = category.id === "race";
    const groupList = eligible(category, draft);
    const selected = new Set(raceStep ? [] : draft.picks[category.id]);
    const terms = normal(filter.value).split(" ").filter(Boolean);
    const available = groupList.some(group => group.options.length);
    const collapse = ["occupation", "appearance-builder"].includes(category.id) && !terms.length;
    $(".builder-search", root).hidden = !available;
    const chosen = [];
    const markup = groupList.map((group, index) => {
      const items = group.options.filter(option => selected.has(option.name) || terms.every(term =>
        normal(group.name + " " + option.name + " " + option.description).includes(term)));
      if (!items.length) return "";
      const nameParts = group.name.replace("Colour", "Color").split(/ — recommended:\s*/i);
      const groupName = esc(nameParts[0]) +
        (nameParts[1] ? ' <span class="builder-hint mono">Recommended · ' + esc(nameParts[1]) + '</span>' : "");
      const rows = [];
      for (const option of items) {
        const key = visible.size;
        const control = "trait-" + key;
        visible.set(option.name, option);
        const checks = traitChecks(option.description);
        const input = '<input class="visually-hidden" type="' +
          (max(category) > 1 ? "checkbox" : "radio") + '" data-trait id="' + control +
          '" name="builder-trait" value="' + esc(option.name) + '">';
        const description = '<div class="trait-description">' + optionDescription(option.description) +
          checks.map(checkReadout).join("") + '</div>';
        const title = '<span class="trait-name">' + traitLabel(option.name) + '</span>';
        if (raceStep) {
          const record = species.get(raceSpecies[option.name]);
          rows.push('<li class="race-option"><label for="' + control + '">' + input +
            (record ? plate(record, { contact: true, portrait: true, eager: true }) : "") +
            '<span class="race-caption">' + title + '<span class="trait-marker" aria-hidden="true"></span></span></label>' +
            '<details><summary aria-label="' + esc(option.name + " details") + '">Species details</summary>' +
            description + '</details></li>');
        } else {
          const row = '<li class="trait-option"><label for="' + control + '">' + input +
            '<span class="trait-marker" aria-hidden="true"></span>' + title + '</label>' + description + '</li>';
          (selected.has(option.name) ? chosen : rows).push(row);
        }
      }
      if (!rows.length) return "";
      const list = '<ul class="trait-list' + (raceStep ? ' race-plates' : '') + '">' + rows.join("") + '</ul>';
      if (collapse) {
        const key = category.id + "." + index;
        const open = folded.get(key) ?? index === 0;
        return '<details class="trait-group" data-trait-group="' + key + '"' + (open ? " open" : "") +
          '><summary>' + groupName + '</summary>' + list + '</details>';
      }
      return group.name ? '<section class="trait-group"><h3>' + groupName + '</h3>' + list + '</section>' : list;
    }).join("");
    const pinned = chosen.length ? '<section class="trait-chosen"><h3>Chosen</h3><ul class="trait-list">' + chosen.join("") + '</ul></section>' : "";
    const empty = available ? (terms.length ? (chosen.length ? "No other options match this filter." : "No options match this filter.") : "") :
      category.id === "skills-studied" ? "Skills Studied is skipped for Teenager characters." :
        "Choose a species in Race to see your options.";
    const noStudies = category.id === "skills-studied" && !teen(draft) ?
      '<label class="builder-no-studies"><input type="checkbox" data-no-studies' + (draft.noStudies ? ' checked' : '') +
      '> No prior studies</label>' : "";
    const content = noStudies + pinned + (markup || (empty ? '<p class="builder-empty muted">' + empty + '</p>' : ""));
    options.innerHTML = category.id === "appearance-builder" ?
      '<details class="trait-group builder-appearance"' + (folded.get("appearance") ? " open" : "") +
      '><summary>Appearance options</summary>' + content + '</details>' : content;
    syncControls();
  }

  function drawStep({ moveFocus = false } = {}) {
    const category = steps[step];
    stepHeading.textContent = category.id === "appearance-builder" ? "Appearance (optional)" : category.name;
    const notes = traitChecks(category.description || "");
    const description = notes.reduce((copy, note) => copy.replace(note, "").trim(), category.description || "");
    instructions.hidden = !description && !notes.length;
    instructions.innerHTML = prose(description) + notes.map(checkReadout).join("");
    filter.value = "";
    drawOptions();
    if (rail.scrollWidth > rail.clientWidth) {
      const active = controls[step].getBoundingClientRect();
      const bounds = rail.getBoundingClientRect();
      const inset = parseFloat(getComputedStyle(rail).paddingLeft);
      if (active.left < bounds.left + inset - 1 || active.right > bounds.right - inset + 1) {
        rail.scrollLeft += active.left - bounds.left - inset;
      }
    }
    if (moveFocus) {
      stepAnimation?.cancel();
      if (!quietMotion.matches) stepAnimation = options.animate([{ opacity: .5, translate: "0 8px" }, { opacity: 1, translate: "0 0" }],
        { duration: 190, easing: "ease-out" });
      stepHeading.focus({ preventScroll: true });
      stepHeading.scrollIntoView({ block: "start" });
    }
  }

  function readSelection() {
    drawStep();
    drawSheet();
    persist();
  }

  function roll() {
    const random = array => array[Math.floor(Math.random() * array.length)];
    const result = { name: "Unnamed", gender: random(genders), backstory: "Backstory to be written.", picks: {} };
    for (const category of categories) {
      if (category.id === "appearance-builder") continue;
      const groupList = eligible(category, result);
      let options = groupList.flatMap(group => group.options);
      if (!options.length) continue;
      if (category.id === "combat-style") options = options.filter(option => !traitChecks(option.description).length);
      const picks = [];
      while (options.length && picks.length < max(category)) {
        const chosen = random(options);
        picks.push(chosen.name);
        options = options.filter(option => option.name !== chosen.name);
      }
      result.picks[category.id] = picks;
    }
    result.description = [first(result, "race"), first(result, "occupation"), first(result, "motivation")].join(" · ");
    return sanitize(result);
  }

  function stopRollAnimation() {
    for (const animation of rollAnimations) animation.cancel();
    rollAnimations = [];
  }

  function engraveRoll() {
    if (quietMotion.matches) return;
    const landed = new Set();
    const elements = $$("[data-roll-pick]", drawer);
    const animate = (element, delay) => rollAnimations.push(element.animate(
      [{ opacity: .22, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }],
      { duration: 170, delay, easing: "ease-out", fill: "backwards" }));
    elements.forEach((pick, index) => {
      const key = pick.dataset.rollPick;
      if (!draft.picks[key]) return;
      const delay = index * 40;
      animate(pick, delay);
      if (!landed.has(key)) {
        landed.add(key);
        const control = controls[steps.findIndex(category => category.id === key)];
        animate($(".builder-step-mark", control), delay);
      }
    });
    const race = $('.race-option:has(input:checked) .trait-marker', options);
    if (race) animate(race, 0);
  }

  function copyText() {
    const selected = new Map(pickSummary().entries.map(entry => [entry.category.id, entry.selected]));
    const sentence = text => /[.!?]$/.test(text) ? text : text + ".";
    const background = [
      "Age: " + draft.exactAge + " " + ageUnit(draft) + ".",
      draft.alternatives.trim() && sentence("Alternative aptitudes: " + draft.alternatives.trim()),
      draft.secondTendency.trim() && sentence("Second tendency: " + draft.secondTendency.trim()),
      draft.backstory.trim().replace(/\s*\r?\n\s*/g, " "),
    ].filter(Boolean).join(" ");
    return [
      ...identityFields.map((key, i) => ["Name", "Gender", "Description"][i] + ": " + draft[key].trim()),
      ...categories.filter(({ id }) => selected.get(id)?.length).map(({ id, name }) =>
        name + ": " + selected.get(id).join("; ")),
      "", "Background: " + background,
    ].join("\n");
  }

  async function copy(value, message) {
    const area = $("textarea", recovery);
    try {
      await navigator.clipboard.writeText(value);
      status.textContent = message;
    } catch {
      recovery.hidden = false;
      area.value = value;
      area.focus();
      area.select();
      status.textContent = "The text is selected for manual copying.";
    }
  }

  function setDrawerMode() {
    drawer.open = wide.matches;
  }
  wide.addEventListener("change", setDrawerMode);
  setDrawerMode();
  $(".sheet-limit", drawer).textContent = "Max starting attribute · " + limit;
  const grid = $(".attribute-grid", drawer);
  const segments = Array.from({ length: limit }, (_, i) => '<span style="--segment:' + i + '"></span>').join("");
  grid.innerHTML = attributes.map(label => '<div><dt>' + esc(label) + '</dt><dd><span data-gauge-value></span>' +
    '<span class="attribute-gauge" aria-hidden="true">' + segments + '</span></dd></div>').join("");
  const gauges = new Map(attributes.map((label, index) => [label, grid.children[index]]));
  drawStep();
  drawSheet();

  options.addEventListener("toggle", event => {
    if (event.target.matches("[data-trait-group]")) folded.set(event.target.dataset.traitGroup, event.target.open);
    if (event.target.matches(".builder-appearance")) folded.set("appearance", event.target.open);
  }, true);
  filter.addEventListener("input", () => {
    if (steps[step].id === "appearance-builder") folded.set("appearance", true);
    drawOptions();
  });
  options.addEventListener("input", event => {
    const field = event.target.dataset.characterField;
    if (!field) return;
    draft[field] = event.target.value;
    syncControls();
    drawSheet();
    persist();
  });
  select.addEventListener("change", () => { stepAction("premade").disabled = !select.value; });
  options.addEventListener("change", event => {
    if (event.target.matches("[data-no-studies]")) {
      draft.noStudies = event.target.checked;
      if (draft.noStudies) delete draft.picks["skills-studied"];
      drawOptions();
      $("[data-no-studies]", options).focus({ preventScroll: true });
      drawSheet();
      persist();
      return;
    }
    const input = event.target.closest("[data-trait]");
    if (!input || !visible.has(input.value)) return;
    const category = steps[step];
    const previous = draft.picks[category.id] || [];
    if (category.id === "skills-studied") delete draft.noStudies;
    if (category.id === "race" && previous[0] !== input.value) {
      if (isStarian(draft) !== (input.value === "Starian")) draft.exactAge = "";
      delete draft.premade;
    }
    draft.picks[category.id] = max(category) === 1 ? [input.value] : input.checked ?
      [...previous, input.value] : previous.filter(value => value !== input.value);
    draft = sanitize(draft);
    stopRollAnimation();
    if (category.id === "race") syncControls();
    else {
      const keyboard = input.matches(":focus-visible");
      drawOptions();
      const restored = $$("[data-trait]", options).find(control => control.value === input.value);
      if (restored?.getClientRects().length) {
        restored.focus({ preventScroll: true });
        if (keyboard) restored.closest("label").scrollIntoView({ block: "nearest" });
      } else {
        stepHeading.focus({ preventScroll: !keyboard });
      }
    }
    drawSheet();
    persist();
  });
  root.addEventListener("click", event => {
    const target = event.target.closest("[data-build-step], [data-build-action]");
    if (!target) return;
    const action = target.dataset.buildAction;
    recovery.hidden = true;
    if (target.hasAttribute("data-build-step") || action === "previous" || action === "next") {
      if (target.matches("a")) {
        event.preventDefault();
        if (!wide.matches) drawer.open = false;
      }
      step = target.hasAttribute("data-build-step") ? Number(target.dataset.buildStep) : step + (action === "next" ? 1 : -1);
      drawStep({ moveFocus: true });
    } else if (action === "clear") {
      stopRollAnimation();
      const { id } = steps[step];
      delete draft.picks[id];
      if (id === "skills-studied") delete draft.noStudies;
      if (id === "race") {
        draft.exactAge = "";
        delete draft.premade;
      }
      draft = sanitize(draft);
      drawOptions();
      drawSheet();
      persist();
      stepHeading.focus({ preventScroll: true });
    } else if (action === "reset" || action === "roll" || action === "premade") {
      stopRollAnimation();
      if (action === "premade") {
        const premade = premades.find(record => record.id === select.value);
        const picks = Object.fromEntries(categories.map(category => [category.id, premade.traits.filter(value =>
          all.get(category.id).some(option => option.name === value))]));
        draft = sanitize({ name: premade.name, gender: premade.gender, description: premade.description,
          backstory: premade.backstory, exactAge: premadeAge(premade, picks.race?.[0] === "Starian"),
          noStudies: !picks["skills-studied"]?.length, picks, premade: premade.id });
        status.textContent = "Loaded " + premade.name + ".";
      } else if (action === "roll") {
        draft = roll();
        status.textContent = "Character rolled. Enter an exact age in Background to finish.";
      } else {
        draft = sanitize(null);
        status.textContent = "Character reset.";
      }
      step = 0;
      folded.delete("appearance");
      readSelection();
      if (action === "roll") engraveRoll();
    } else if (action === "copy") {
      const missing = required.find(category => !isComplete(category));
      if (missing) {
        status.textContent = "Complete " + missing.name + " to copy this character.";
        step = steps.indexOf(missing);
        drawStep({ moveFocus: true });
        return;
      }
      copy(copyText(), "Character summary copied.");
    } else if (action === "share") {
      const url = new URL(location.href);
      url.hash = builderRoute.slice(1) + "?" + new URLSearchParams({ draft: JSON.stringify(draft) });
      copy(url.href, "Share link copied.");
    }
  });
  function motionChanged() {
    if (!quietMotion.matches) return;
    stopRollAnimation();
    stepAnimation?.cancel();
  }
  quietMotion.addEventListener("change", motionChanged);
  return () => {
    wide.removeEventListener("change", setDrawerMode);
    quietMotion.removeEventListener("change", motionChanged);
    stopRollAnimation();
    stepAnimation?.cancel();
  };
}
