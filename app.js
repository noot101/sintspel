"use strict";

const STORAGE_KEY = "sintspel-v1";
const CARD_BANK_STORAGE_KEY = "sintspel-cardbank-v1";
const app = document.getElementById("app");
const resetButton = document.getElementById("reset");
const warning = document.getElementById("storage-warning");
const ICONS = [
  ["amerigo", "Amerigo, het paard"], ["mitre", "Mijter"], ["chocolate-s", "Chocoladeletter S"],
  ["pepernoot", "Pepernoot"], ["ship", "Stoomboot"], ["chimney", "Schoorsteen"], ["toy", "Speelgoed"],
  ["gift", "Cadeau"], ["shoe", "Schoen"], ["bell", "Bel"], ["chocolate", "Chocolade"], ["feather", "Veer"]
];
const COLORS = ["#b54238", "#287a72", "#bc842c", "#48689d", "#617b43", "#875494", "#c45c83", "#327f9b", "#9a6339", "#56606e", "#8b7040", "#755c91"];
const SEAT_AREAS = ["t0", "t1", "t2", "t3", "t4", "l0", "l1", "r0", "r1", "b0", "b1", "b2", "b3", "b4"];
const SPIN_DURATION = 3600;
const FOCUS_DWELL = 1000;
const WHEEL_SHRINK_DURATION = 350;
const CARD_TYPES = ["raadsel", "quiz", "opdracht"];
const LEGACY_ICONS = {
  "🐴": "amerigo", "🎁": "gift", "🧦": "shoe", "🍪": "pepernoot",
  "🎩": "mitre", "🏠": "chimney", "⭐": "chocolate-s", "🔔": "bell",
  "🍫": "chocolate", "🚢": "ship", "🧸": "toy", "🪶": "feather"
};
let state = null;
let storageBlocked = false;
let cardBankError = "";
let cardBank = { version: 1, overrides: {}, deleted: [], custom: [] };
let setupDraft = null;
let spinTimer = null;

function showStorageWarning(message) {
  warning.textContent = message;
  warning.classList.remove("hidden");
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (!storageBlocked && !cardBankError) warning.classList.add("hidden");
  } catch {
    showStorageWarning("Opslaan op dit apparaat lukt niet. Je kunt spelen, maar na vernieuwen kan de spelstand verloren gaan.");
  }
}

function validCardValues(type, values) {
  if (!Array.isArray(values) || typeof values[0] !== "string" || !values[0].trim()) return false;
  if (type === "geluk") return values.length === 3 && values.every(value => typeof value === "string") &&
    ["direct", "help", "swap", "extra"].includes(values[2]);
  return values.length <= 3 && values.slice(1).every(value => value == null || typeof value === "string");
}

function loadCardBank() {
  try {
    const saved = localStorage.getItem(CARD_BANK_STORAGE_KEY);
    if (!saved) return;
    const parsed = JSON.parse(saved);
    const validTypes = [...CARD_TYPES, "geluk"];
    if (!parsed || parsed.version !== 1 || !parsed.overrides || Array.isArray(parsed.overrides) ||
        !Array.isArray(parsed.deleted) || !Array.isArray(parsed.custom) ||
        !parsed.deleted.every(id => typeof id === "string") ||
        !parsed.custom.every(card => card && typeof card.id === "string" &&
          card.id.startsWith("custom-") && validTypes.includes(card.type) &&
          validCardValues(card.type, card.values))) {
      throw new Error("Invalid saved card bank");
    }
    for (const [id, values] of Object.entries(parsed.overrides)) {
      const [type, index] = id.split(":");
      if (!validTypes.includes(type) || !Number.isInteger(Number(index)) ||
          !CARDS[type]?.[Number(index)] || !validCardValues(type, values)) {
        throw new Error("Invalid saved card override");
      }
    }
    cardBank = {
      version: 1,
      overrides: parsed.overrides,
      deleted: [...new Set(parsed.deleted)],
      custom: parsed.custom
    };
  } catch {
    cardBankError = "De opgeslagen kaartbank kon niet worden gelezen. De oorspronkelijke kaarten blijven beschikbaar; wijzigingen kunnen niet veilig worden opgeslagen.";
    showStorageWarning(cardBankError);
  }
}

function saveCardBank() {
  try {
    localStorage.setItem(CARD_BANK_STORAGE_KEY, JSON.stringify(cardBank));
    cardBankError = "";
    if (!storageBlocked) warning.classList.add("hidden");
    return true;
  } catch {
    cardBankError = "De kaartwijziging is alleen tijdelijk beschikbaar; opslaan in deze browser is niet gelukt.";
    showStorageWarning(cardBankError);
    return false;
  }
}

function shuffle(items) {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function renderIcon(id, className = "") {
  const art = {
    amerigo: `<path d="M22 11 12 4l3 17-8 9 5 10 12 5 4 14h17l-3-16 8-10-3-12-11 3-7-13-6 10z" fill="#74412d" stroke="#43251f" stroke-width="2.5" stroke-linejoin="round"/><path d="m15 21 9 4 10-5 8 7-6 8-12-2-9 6-7-9z" fill="#a96c49" stroke="#43251f" stroke-width="2"/><path d="m21 19 9 3 8-5M20 31l-6 5m21 3 6 8" fill="none" stroke="#e0b56d" stroke-width="3" stroke-linecap="round"/><circle cx="34" cy="27" r="2" fill="#fff3d4"/><circle cx="34.5" cy="27" r=".9" fill="#241b18"/><path d="m51 26 6 1-5 3" fill="#4a2d24"/>`,
    gift: `<rect x="10" y="24" width="44" height="31" rx="4" fill="#c94d48" stroke="#71312d" stroke-width="2.5"/><path d="M8 19h48v10H8z" fill="#e4b244" stroke="#815c27" stroke-width="2"/><path d="M28 19c-10-1-15-9-9-13 6-4 12 4 13 13zm4 0c1-10 8-15 13-10 4 6-5 10-13 10z" fill="none" stroke="#f4d276" stroke-width="4"/><path d="M30 20v35" stroke="#f4d276" stroke-width="5"/>`,
    shoe: `<path d="M13 18q5 1 11 7l7 12q5 5 18 7 8 2 7 9H8q-4-9 4-16z" fill="#7e2936" stroke="#4b1823" stroke-width="3" stroke-linejoin="round"/><path d="m22 27 9 5m-6-10 9 5m-7-10 8 5" stroke="#f0c05e" stroke-width="3" stroke-linecap="round"/><path d="M9 49h47" stroke="#eed9ad" stroke-width="4" stroke-linecap="round"/>`,
    pepernoot: `<path d="M31 7q6-2 9 4l5 3q7-1 8 6l4 5q2 6-3 10l-1 8q-3 6-10 5l-6 6q-6 3-11-2l-7-2q-6-4-4-11l-3-7q0-7 6-10l4-8q4-6 9-7z" fill="#ac592d" stroke="#713a23" stroke-width="2.5"/><path d="M22 19q4-4 8-3m10 22q4-3 7-2M20 36l4 2" fill="none" stroke="#d88a4d" stroke-width="3" stroke-linecap="round"/><path d="m30 7 4 5m19 13-5 2m-26 20 3-5" fill="none" stroke="#884322" stroke-width="2" stroke-linecap="round"/>`,
    mitre: `<path d="M12 49 18 24l14-17 14 17 6 25z" fill="#b92e39" stroke="#6c1727" stroke-width="3" stroke-linejoin="round"/><path d="M17 37h30M22 24h20" stroke="#e4ba51" stroke-width="3"/><path d="M32 13v13m-5-7h10" stroke="#ffe59a" stroke-width="3" stroke-linecap="round"/><path d="M9 48h46v8H9z" fill="#e1b34d" stroke="#7e5323" stroke-width="2"/>`,
    chimney: `<path d="M18 18h29v39H18z" fill="#a6483c" stroke="#632d29" stroke-width="2.5"/><path d="M13 13h39v9H13z" fill="#d2a66b" stroke="#74462c" stroke-width="2.5"/><path d="M18 31h29M18 43h29M30 22v9m12 0v12M24 43v14" stroke="#edc08a" stroke-width="2"/><path d="M29 9c-7-5 2-8-1-12m12 13c-5-6 4-8 1-13" fill="none" stroke="#8895a1" stroke-width="4" stroke-linecap="round"/>`,
    "chocolate-s": `<path d="M18 8h28v8H18zM18 48h28v8H18z" fill="#e4b34f" stroke="#815822" stroke-width="2"/><text x="32" y="47" text-anchor="middle" font-family="Georgia,serif" font-size="46" font-weight="bold" fill="#5a3024" stroke="#40221b" stroke-width="1">S</text><circle cx="23" cy="13" r="1.5" fill="#fff0b7"/><circle cx="41" cy="52" r="1.5" fill="#fff0b7"/>`,
    bell: `<path d="M14 43q6-5 7-18 2-15 11-15t11 15q1 13 7 18l4 5H10z" fill="#e5b448" stroke="#7e5a24" stroke-width="3" stroke-linejoin="round"/><path d="M25 51q1 8 7 8t7-8" fill="#a73b37" stroke="#71302b" stroke-width="2"/><path d="M18 36q3-3 4-10m23 10q-3-3-4-10" fill="none" stroke="#fff0b7" stroke-width="3" stroke-linecap="round"/>`,
    chocolate: `<rect x="12" y="8" width="40" height="48" rx="5" fill="#6b3828" stroke="#3c211a" stroke-width="3"/><path d="M32 9v46M13 24h38M13 40h38" stroke="#bb8151" stroke-width="2.5"/><rect x="17" y="13" width="10" height="8" rx="2" fill="#8f533a"/><rect x="37" y="29" width="10" height="8" rx="2" fill="#8f533a"/><rect x="17" y="45" width="10" height="7" rx="2" fill="#8f533a"/>`,
    ship: `<path d="M8 39h48L46 55H19z" fill="#713345" stroke="#431d2b" stroke-width="3" stroke-linejoin="round"/><path d="M20 26h25l5 13H15z" fill="#f3d9ae" stroke="#8b6636" stroke-width="2"/><path d="M24 15h12v11H24z" fill="#bd3739" stroke="#77242c" stroke-width="2"/><path d="M20 15h20v5H20z" fill="#e1b448"/><path d="M13 59q5-4 10 0t10 0 10 0 10 0" fill="none" stroke="#4f8e9b" stroke-width="3" stroke-linecap="round"/><path d="M41 8q-4 4 0 7t0 7" fill="none" stroke="#9097a0" stroke-width="3" stroke-linecap="round"/>`,
    toy: `<circle cx="32" cy="19" r="12" fill="#b87948" stroke="#613b2b" stroke-width="2.5"/><circle cx="20" cy="11" r="6" fill="#b87948" stroke="#613b2b" stroke-width="2"/><circle cx="44" cy="11" r="6" fill="#b87948" stroke="#613b2b" stroke-width="2"/><ellipse cx="32" cy="43" rx="16" ry="15" fill="#c98b55" stroke="#613b2b" stroke-width="2.5"/><ellipse cx="32" cy="23" rx="7" ry="5" fill="#f1d0a6"/><circle cx="28" cy="17" r="1.8" fill="#30201a"/><circle cx="36" cy="17" r="1.8" fill="#30201a"/><circle cx="32" cy="22" r="2" fill="#60372a"/><path d="M23 39v9m18-9v9m-15 5h12" stroke="#f1d0a6" stroke-width="3" stroke-linecap="round"/>`,
    feather: `<path d="M15 50Q17 14 51 8q4 35-31 45" fill="#e0edf0" stroke="#5c7982" stroke-width="2.5"/><path d="m17 53 27-34M25 43l-1-12m8 4 8-12m-5 22 12-1" fill="none" stroke="#7899a1" stroke-width="2" stroke-linecap="round"/>`
  }[id] || "";
  return `<svg class="icon-svg ${className}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${art}</svg>`;
}

function allCards() {
  return allKnownCards().filter(id => !cardBank.deleted.includes(id));
}

function allKnownCards() {
  return Object.keys(CARDS).flatMap(type => CARDS[type].map((_, index) => `${type}:${index}`))
    .concat(cardBank.custom.map(card => card.id));
}

function takeCard() {
  if (!state.deck.length) state.deck = shuffle(allCards());
  return state.deck.pop();
}

function cardData(id) {
  const custom = cardBank.custom.find(card => card.id === id);
  if (custom) return { type: custom.type, values: custom.values };
  const [type, index] = id.split(":");
  return { type, values: cardBank.overrides[id] || CARDS[type]?.[Number(index)] };
}

function cardTypeLabel(type) {
  return ({ raadsel: "Raadsel", quiz: "Quizvraag", opdracht: "Opdracht", geluk: "Gelukskaart" })[type];
}

function cardBankDialog() {
  const sections = [
    ["raadsel", "Raadsels"],
    ["quiz", "Quizvragen"],
    ["opdracht", "Opdrachten"],
    ["geluk", "Gelukskaarten"]
  ].map(([type, heading]) => {
    const cards = allCards().filter(id => cardData(id).type === type);
    return `<section class="review-category"><h3>${heading} <span>(${cards.length})</span></h3><ol>${cards.map(id => {
      const { values } = cardData(id);
      return `<li><div class="review-card"><div><strong>${escapeHtml(values[0])}</strong>
        ${type === "geluk" ? `<span class="review-answer"><b>Effect:</b> ${escapeHtml(values[1])}</span><span class="review-answer"><b>Soort:</b> ${escapeHtml(values[2])}</span>` :
          `${values[1] ? `<details class="review-reveal"><summary><span class="show-label">Toon antwoord</span><span class="hide-label">Verberg antwoord</span></summary><span class="review-answer"><b>Antwoord:</b> ${escapeHtml(values[1])}</span></details>` : ""}
          ${values[2] ? `<details class="review-reveal"><summary><span class="show-label">Toon geheim woord</span><span class="hide-label">Verberg geheim woord</span></summary><span class="review-answer"><b>Geheim woord:</b> ${escapeHtml(values[2])}</span></details>` : ""}`}</div>
        <div class="review-actions"><button class="button secondary" type="button" data-card-edit="${escapeHtml(id)}">Bewerk</button><button class="button danger" type="button" data-card-delete="${escapeHtml(id)}" aria-label="Verwijder kaart: ${escapeHtml(values[0])}">Verwijder</button></div></div></li>`;
    }).join("")}</ol></section>`;
  }).join("");
  return `<dialog id="cardbank-dialog" class="cardbank-dialog" aria-labelledby="cardbank-title">
    <div class="cardbank-heading"><div><span class="label card-kicker">Kaarten beoordelen en beheren</span><h2 id="cardbank-title">Alle spelkaarten</h2><p class="hint">Wijzigingen worden lokaal in deze browser bewaard. Een kaart die al openstaat, kan nog worden afgerond; verwijderde kaarten worden niet opnieuw getrokken.</p></div><button class="button secondary" type="button" data-close-cardbank>Sluiten</button></div>
    <div class="cardbank-toolbar"><button class="button" type="button" data-card-add>Nieuwe kaart toevoegen</button></div>
    <section id="card-editor" class="card-editor hidden" aria-label="Kaart bewerken">
      <h3 data-editor-heading>Nieuwe kaart</h3>
      <form id="card-editor-form">
        <input type="hidden" name="id">
        <label for="editor-type">Categorie</label><select id="editor-type" name="type"><option value="raadsel">Raadsel</option><option value="quiz">Quizvraag</option><option value="opdracht">Opdracht</option><option value="geluk">Gelukskaart</option></select>
        <label for="editor-prompt" data-prompt-label>Vraag of opdracht</label><textarea id="editor-prompt" name="prompt" required maxlength="500"></textarea>
        <div data-editor-field="answer"><label for="editor-answer">Antwoord (optioneel)</label><input id="editor-answer" name="answer" maxlength="300"></div>
        <div data-editor-field="secret"><label for="editor-secret">Geheim woord (optioneel)</label><input id="editor-secret" name="secret" maxlength="200"></div>
        <div data-editor-field="description"><label for="editor-description">Omschrijving / effect</label><textarea id="editor-description" name="description" maxlength="500"></textarea></div>
        <div data-editor-field="effect"><label for="editor-effect">Gelukseffect</label><select id="editor-effect" name="effect"><option value="direct">Direct een nummer</option><option value="help">Hulp bij volgende kaart</option><option value="swap">Kaart omwisselen</option><option value="extra">Extra herkansing</option></select></div>
        <div class="actions"><button class="button" type="submit">Wijziging opslaan</button><button class="button secondary" type="button" data-card-cancel>Annuleren</button></div>
      </form>
    </section>
    <div class="cardbank-content">${sections}</div>
  </dialog>`;
}

function attachCardBankDialog() {
  const button = document.getElementById("cardbank-open");
  const dialog = document.getElementById("cardbank-dialog");
  if (!button || !dialog) return;
  button.onclick = () => {
    dialog.querySelectorAll(".review-reveal[open]").forEach(details => { details.open = false; });
    dialog.showModal();
  };
  dialog.querySelector("[data-close-cardbank]").onclick = () => dialog.close();
  dialog.onclick = event => {
    if (event.target === dialog) dialog.close();
    const edit = event.target.closest("[data-card-edit]");
    if (edit) openCardEditor(edit.dataset.cardEdit);
    if (event.target.closest("[data-card-add]")) openCardEditor();
    if (event.target.closest("[data-card-cancel]")) {
      dialog.querySelector("#card-editor").classList.add("hidden");
      dialog.querySelector(".cardbank-content").classList.remove("hidden");
      dialog.querySelector(".cardbank-toolbar").classList.remove("hidden");
    }
    const remove = event.target.closest("[data-card-delete]");
    if (remove) deleteCard(remove.dataset.cardDelete);
  };
  const form = dialog.querySelector("#card-editor-form");
  form.onsubmit = saveEditedCard;
  dialog.querySelector("#editor-type").onchange = updateEditorFields;
}

function openCardEditor(id = "") {
  const dialog = document.getElementById("cardbank-dialog");
  const editor = dialog.querySelector("#card-editor");
  const form = dialog.querySelector("#card-editor-form");
  const typeSelect = form.elements.type;
  const card = id ? cardData(id) : null;
  form.reset();
  form.elements.id.value = id;
  form.elements.type.value = card?.type || "raadsel";
  form.elements.type.disabled = Boolean(id);
  form.elements.prompt.value = card?.values[0] || "";
  form.elements.answer.value = card?.values[1] || "";
  form.elements.secret.value = card?.values[2] || "";
  form.elements.description.value = card?.type === "geluk" ? card.values[1] : "";
  form.elements.effect.value = card?.type === "geluk" ? card.values[2] : "direct";
  dialog.querySelector("[data-editor-heading]").textContent = id ? `Bewerk ${cardTypeLabel(card.type).toLowerCase()}` : "Nieuwe kaart toevoegen";
  typeSelect.disabled = Boolean(id);
  dialog.querySelector(".cardbank-content").classList.add("hidden");
  dialog.querySelector(".cardbank-toolbar").classList.add("hidden");
  editor.classList.remove("hidden");
  updateEditorFields();
  form.elements.prompt.focus();
}

function updateEditorFields() {
  const dialog = document.getElementById("cardbank-dialog");
  const type = dialog.querySelector("#editor-type").value;
  const fields = dialog.querySelectorAll("[data-editor-field]");
  fields.forEach(field => {
    const name = field.dataset.editorField;
    field.classList.toggle("hidden",
      (name === "answer" && !["raadsel", "quiz"].includes(type)) ||
      (name === "secret" && type !== "opdracht") ||
      (name === "description" && type !== "geluk") ||
      (name === "effect" && type !== "geluk"));
  });
  dialog.querySelector("[data-prompt-label]").textContent = type === "geluk" ? "Naam van de gelukskaart" :
    type === "opdracht" ? "Opdracht" : "Vraag of raadsel";
}

function newCardId() {
  const token = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `custom-${token}`;
}

function syncGameDeck(previousIds) {
  if (!state) return;
  const currentIds = allCards();
  const currentSet = new Set(currentIds);
  const previousSet = new Set(previousIds);
  state.deck = state.deck.filter(id => currentSet.has(id));
  currentIds.filter(id => !previousSet.has(id)).forEach(id => state.deck.push(id));
  state.retryHistory = state.retryHistory.filter(id => currentSet.has(id));
  save();
}

function saveEditedCard(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const id = form.elements.id.value;
  const type = form.elements.type.value;
  const prompt = form.elements.prompt.value.trim();
  let values;
  if (type === "geluk") {
    values = [prompt, form.elements.description.value.trim(), form.elements.effect.value];
  } else {
    values = [prompt];
    if (["raadsel", "quiz"].includes(type)) values.push(form.elements.answer.value.trim());
    else if (type === "opdracht") values.push(null, form.elements.secret.value.trim() || null);
    if (values.length > 1 && values[1] === "") values[1] = null;
  }
  if (!validCardValues(type, values)) {
    showStorageWarning("Vul de kaarttekst en bij gelukskaarten ook de omschrijving in.");
    return;
  }
  const previousIds = allCards();
  if (id) {
    const custom = cardBank.custom.find(card => card.id === id);
    if (custom) custom.values = values;
    else cardBank.overrides[id] = values;
  } else {
    cardBank.custom.push({ id: newCardId(), type, values });
  }
  saveCardBank();
  syncGameDeck(previousIds);
  refreshCardBankDialog(true);
}

function deleteCard(id) {
  const card = cardData(id);
  if (!card || !confirm(`Verwijder deze kaart?\n\n${card.values[0]}\n\nDe kaart wordt niet meer getrokken. Een kaart die nu al openstaat, kan nog worden afgerond.`)) return;
  const previousIds = allCards();
  cardBank.deleted.push(id);
  saveCardBank();
  syncGameDeck(previousIds);
  refreshCardBankDialog(true);
}

function refreshCardBankDialog(reopen) {
  const oldDialog = document.getElementById("cardbank-dialog");
  const wasOpen = Boolean(reopen || oldDialog?.open);
  if (state) {
    render();
    if (wasOpen) document.getElementById("cardbank-dialog")?.showModal();
    return;
  }
  oldDialog?.close();
  if (oldDialog) oldDialog.outerHTML = cardBankDialog();
  attachCardBankDialog();
  if (wasOpen) document.getElementById("cardbank-dialog")?.showModal();
}

function validState(s) {
  const stages = ["ready", "spinning", "miss", "chance", "luck", "card", "skipped", "number", "finished"];
  const cards = new Set(allKnownCards());
  return s && s.version === 1 && Array.isArray(s.players) && s.players.length >= 2 &&
    s.players.every(p => typeof p === "string" && p.length > 0) &&
    Array.isArray(s.order) && s.order.length === s.players.length &&
    new Set(s.order).size === s.players.length && s.order.every(i => Number.isInteger(i) && i >= 0 && i < s.players.length) &&
    Number.isInteger(s.turn) && s.turn >= 0 && s.turn < s.order.length &&
    Number.isInteger(s.round) && s.round > 0 && Number.isInteger(s.odds) && s.odds >= 2 && s.odds <= 12 &&
    Array.isArray(s.remaining) && s.remaining.every(Number.isSafeInteger) && new Set(s.remaining).size === s.remaining.length &&
    Number.isInteger(s.total) && s.total > 0 && s.remaining.length <= s.total &&
    Array.isArray(s.deck) && s.deck.every(id => cards.has(id)) && new Set(s.deck).size === s.deck.length &&
    stages.includes(s.stage) && Number.isFinite(s.angle) &&
    Number.isInteger(s.attempts) && s.attempts >= 0 && s.attempts <= 2 &&
    typeof s.answerVisible === "boolean" && typeof s.secretVisible === "boolean" &&
    Array.isArray(s.bonus) && s.bonus.every(b => ["help", "swap", "extra"].includes(b)) &&
    new Set(s.bonus).size === s.bonus.length && typeof s.swapped === "boolean" &&
    (s.card === null || cards.has(s.card)) &&
    (!["card", "luck"].includes(s.stage) || (s.card !== null && (cardData(s.card).type === "geluk") === (s.stage === "luck"))) &&
    (s.stage !== "number" && s.stage !== "finished" || Number.isSafeInteger(s.number)) &&
    (s.stage !== "skipped" || s.number === null) &&
    (s.stage !== "finished" || s.remaining.length === 0) &&
    (s.focusUntil == null || Number.isFinite(s.focusUntil)) &&
    (s.stage !== "spinning" || (["chance", "miss"].includes(s.spinResult) && Number.isFinite(s.spinStartedAt) && Number.isFinite(s.spinFromAngle) && Number.isFinite(s.spinDuration) && s.spinDuration >= 0 && s.spinDuration <= 5000));
}

function iconOptions(selected) {
  return ICONS.map(([id, name]) =>
    `<option value="${id}"${id === selected ? " selected" : ""}>${name}</option>`).join("");
}

function defaultSeats(playerCount) {
  const seats = Array(SEAT_AREAS.length).fill(null);
  const ring = [2, 5, 7, 11, 8, 6, 0, 9, 13, 1, 12, 10, 3, 4];
  if (playerCount === 2) {
    seats[2] = 0;
    seats[11] = 1;
    return seats;
  }
  ring.slice(0, playerCount).forEach((seat, i) => { seats[seat] = i; });
  return seats;
}

function renderSetup(error = "", values = {}, configured = false) {
  resetButton.classList.add("hidden");
  const names = values.players || "";
  const players = names.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  if (!setupDraft || setupDraft.names !== names) {
    setupDraft = {
      names,
      players,
      icons: players.map((_, i) => ICONS[i % ICONS.length][0]),
      colors: players.map((_, i) => COLORS[i % COLORS.length]),
      seats: defaultSeats(players.length),
      selected: 0,
      goodIcon: LEGACY_ICONS[values.goodIcon] || values.goodIcon || "gift",
      settings: {
        first: values.first ?? 1,
        last: values.last ?? 40,
        exclude: values.exclude ?? "",
        odds: values.odds ?? 7,
        goodIcon: LEGACY_ICONS[values.goodIcon] || values.goodIcon || "gift"
      }
    };
  }
  const setupError = error ? `<p class="error" role="alert">${escapeHtml(error)}</p>` : "";
  app.innerHTML = `
    <section class="panel">
      <span class="label card-kicker">Welkom bij pakjesavond</span>
      <h2>Maak het spel klaar</h2>
      <p class="intro">Draai om de beurt aan het rad. Bij een kanskaart verdien je samen een willekeurig cadeaunummer. Kijk op het echte cadeau voor wie het is.</p>
      <form id="setup" class="setup-grid">
        <div class="field wide"><label for="players">Wie spelen er mee?</label><small>Iedere speler op een nieuwe regel. Maximaal 14 spelers om iedereen een plek aan de tafel te geven.</small><textarea id="players" required ${configured ? "readonly" : ""} placeholder="Naam speler 1&#10;Naam speler 2">${escapeHtml(names)}</textarea>${setupError}<div class="actions"><button id="prepare-seats" class="button secondary" type="button">${configured ? "Namen wijzigen" : "Kies jullie plekken aan tafel →"}</button></div></div>
        ${configured ? `
          <div class="seat-setup wide"><div><span class="label card-kicker">Rond de tafel</span><h3>Kies een icoon en plek voor iedere speler</h3><p class="hint">Tik op een speler en daarna op een plek aan de rand. Een bezette plek wisselt van speler. Gebruik het gekleurde vakje voor ieders eigen achtergrondkleur.</p></div>
            <div class="seat-setup-layout"><div id="seat-players" class="seat-player-list">${players.map((name, i) => `<div class="seat-player${i === setupDraft.selected ? " selected" : ""}" style="--seat-color:${setupDraft.colors[i]}"><button type="button" class="seat-select" data-player="${i}"><span class="avatar">${renderIcon(setupDraft.icons[i])}</span><span class="seat-player-name">${escapeHtml(name)}</span><span class="seat-position">${setupDraft.seats.indexOf(i) < 0 ? "Kies plek" : `Plek ${setupDraft.seats.indexOf(i) + 1}`}</span></button><select class="player-icon" data-icon-player="${i}" aria-label="Icoon voor ${escapeHtml(name)}">${iconOptions(setupDraft.icons[i])}</select><input class="player-color" data-color-player="${i}" type="color" value="${setupDraft.colors[i]}" aria-label="Achtergrondkleur voor ${escapeHtml(name)}"></div>`).join("")}</div>
              <div id="seat-map" class="seat-map" role="group" aria-label="Zitplaatsen rond de tafel">${renderSetupSeats()}</div>
            </div>
          </div>
          <div class="field"><label for="good-icon">Welk icoon is raak op het rad?</label><select id="good-icon">${iconOptions(setupDraft.goodIcon)}</select><small>Dit icoon staat op het enige winnende vak. De overige radiconen zijn versiering.</small></div>
          <div class="field"><label>Cadeaunummers</label><small>Vul het eerste en laatste nummer van de reeks in.</small><div class="range-fields"><div><label for="first">Van</label><input id="first" type="number" step="1" value="${escapeHtml(values.first ?? 1)}" required></div><div><label for="last">Tot en met</label><input id="last" type="number" step="1" value="${escapeHtml(values.last ?? 40)}" required></div></div><label for="exclude">Nummers uitsluiten</label><input id="exclude" value="${escapeHtml(values.exclude || "")}" placeholder="Bijv. 3, 7, 12"><small>Losse nummers, gescheiden door komma's of spaties. De ontvanger hoef je niet in te voeren.</small></div>
          <div class="field wide"><label for="initial-odds">Kans op een kaart</label><select id="initial-odds">${oddsOptions(Number(values.odds || 7))}</select><small>Je kunt deze kans tijdens het spel aanpassen door rechtsboven op de kans te tikken.</small></div>
          <div class="wide"><button class="button" type="submit">Start het spel →</button></div>` : ""}
      </form>
    </section>${cardBankDialog()}`;
  document.getElementById("prepare-seats").addEventListener("click", () => {
    const namesValue = document.getElementById("players").value;
    const currentValues = currentSetupValues();
    if (configured) return renderSetup("", { ...currentValues, players: namesValue }, false);
    const roster = namesValue.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    let issue = roster.length < 2 ? "Vul minstens twee spelers in." :
      roster.length > SEAT_AREAS.length ? "Er zijn maximaal 14 zitplaatsen." :
      new Set(roster.map(x => x.toLocaleLowerCase("nl"))).size !== roster.length ? "Geef elke speler een unieke naam." : "";
    renderSetup(issue, { ...currentValues, players: namesValue }, !issue);
  });
  if (configured) {
    document.getElementById("setup").addEventListener("submit", startGame);
    document.querySelectorAll(".seat-select").forEach(button => button.addEventListener("click", () => {
      setupDraft.selected = Number(button.dataset.player);
      renderSetup("", currentSetupValues(), true);
    }));
    document.querySelectorAll(".player-icon").forEach(select => select.addEventListener("change", () => {
      setupDraft.icons[Number(select.dataset.iconPlayer)] = select.value;
      renderSetup("", currentSetupValues(), true);
    }));
    document.querySelectorAll(".player-color").forEach(input => input.addEventListener("input", () => {
      setupDraft.colors[Number(input.dataset.colorPlayer)] = input.value;
      renderSetup("", currentSetupValues(), true);
    }));
    document.querySelectorAll(".seat-slot").forEach(button => button.addEventListener("click", () => {
      const position = Number(button.dataset.seat);
      const occupant = setupDraft.seats[position];
      const selectedSeat = setupDraft.seats.indexOf(setupDraft.selected);
      if (occupant === setupDraft.selected) return;
      else {
        if (selectedSeat >= 0) setupDraft.seats[selectedSeat] = occupant;
        setupDraft.seats[position] = setupDraft.selected;
      }
      renderSetup("", currentSetupValues(), true);
    }));
    document.getElementById("good-icon").addEventListener("change", event => {
      setupDraft.goodIcon = event.target.value;
      setupDraft.settings.goodIcon = event.target.value;
    });
    ["first", "last", "exclude", "initial-odds"].forEach(id => {
      const input = document.getElementById(id);
      const setting = id === "initial-odds" ? "odds" : id;
      ["input", "change"].forEach(type => input.addEventListener(type, () => {
        setupDraft.settings[setting] = input.value;
      }));
    });
  }
  attachCardBankDialog();
}

function currentSetupValues() {
  const value = id => document.getElementById(id)?.value;
  const settings = setupDraft?.settings || {};
  return {
    players: value("players") ?? "",
    first: value("first") ?? settings.first ?? 1,
    last: value("last") ?? settings.last ?? 40,
    exclude: value("exclude") ?? settings.exclude ?? "",
    odds: value("initial-odds") ?? settings.odds ?? 7,
    goodIcon: value("good-icon") ?? setupDraft?.goodIcon ?? settings.goodIcon ?? "gift"
  };
}

function renderSetupSeats() {
  const slotData = [
    ["t0", 0], ["t1", 1], ["t2", 2], ["t3", 3], ["t4", 4],
    ["l0", 5], ["l1", 6], ["r0", 7], ["r1", 8],
    ["b0", 9], ["b1", 10], ["b2", 11], ["b3", 12], ["b4", 13]
  ];
  return `<div class="table-surface" aria-hidden="true"><span>JULLIE TAFEL</span><span>✦ pakjesavond ✦</span></div>${slotData.map(([area, seat]) => {
    const occupant = setupDraft.seats[seat];
    const occupied = occupant !== null;
    const name = occupied ? setupDraft.players[occupant] : "Vrije plek";
    return `<button type="button" class="seat-slot seat-${area}${occupied ? " occupied" : ""}" style="--seat-color:${occupied ? setupDraft.colors[occupant] : "#c8b99f"};grid-area:${area}" data-seat="${seat}" aria-label="Plek ${seat + 1}: ${escapeHtml(name)}"><span>${occupied ? renderIcon(setupDraft.icons[occupant]) : "＋"}</span><small>${escapeHtml(name)}</small></button>`;
  }).join("")}`;
}
function oddsOptions(selected) {
  return Array.from({ length: 11 }, (_, i) => i + 2).map(n =>
    `<option value="${n}"${n === selected ? " selected" : ""}>1 op ${n}</option>`).join("");
}

function startGame(event) {
  event.preventDefault();
  const values = {
    players: document.getElementById("players").value,
    first: document.getElementById("first").value,
    last: document.getElementById("last").value,
    exclude: document.getElementById("exclude").value,
    odds: document.getElementById("initial-odds").value,
    goodIcon: document.getElementById("good-icon").value
  };
  const players = values.players.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const first = Number(values.first), last = Number(values.last);
  let error = "";
  if (players.length < 2) error = "Vul minstens twee spelers in.";
  else if (players.length > SEAT_AREAS.length) error = "Er zijn maximaal 14 zitplaatsen.";
  else if (new Set(players.map(x => x.toLocaleLowerCase("nl"))).size !== players.length) error = "Geef elke speler een unieke naam.";
  else if (setupDraft.seats.filter(index => index !== null).length !== players.length) error = "Geef iedere speler een zitplaats aan de tafel.";
  else if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first < 0 || last < first || last - first >= 5000) error = "Kies een geldige reeks van maximaal 5.000 niet-negatieve gehele nummers.";
  const tokens = values.exclude.trim() ? values.exclude.trim().split(/[\s,]+/) : [];
  const excluded = tokens.map(Number);
  if (!error && tokens.some((token, i) => !/^\d+$/.test(token) || !Number.isSafeInteger(excluded[i]) || excluded[i] < first || excluded[i] > last)) error = "Vul bij uitsluiten alleen losse nummers uit de reeks in.";
  if (error) return renderSetup(error, values, true);
  const excludedSet = new Set(excluded);
  const remaining = Array.from({ length: last - first + 1 }, (_, i) => first + i).filter(n => !excludedSet.has(n));
  if (!remaining.length) return renderSetup("Er moet minstens één cadeaunummer overblijven.", values, true);
  state = {
    version: 1, players, order: shuffle(players.map((_, i) => i)), turn: 0, round: 1,
    odds: Number(values.odds), remaining, total: remaining.length, deck: shuffle(allCards()),
    stage: "ready", angle: 0, card: null, number: null, attempts: 0,
    answerVisible: false, secretVisible: false, bonus: [], swapped: false,
    playerIcons: setupDraft.icons.slice(), playerColors: setupDraft.colors.slice(),
    seats: setupDraft.seats.slice(), goodIcon: setupDraft.goodIcon,
    spinResult: null, spinStartedAt: null, spinFromAngle: null,
    spinDuration: null, focusUntil: null, retryHistory: []
  };
  storageBlocked = false;
  save();
  render();
}

function nextTurn() {
  if (state.stage === "spinning") return;
  state.turn++;
  if (state.turn === state.order.length) {
    state.turn = 0;
    state.round++;
    state.order = shuffle(state.players.map((_, i) => i));
  }
  state.stage = "ready";
  state.card = null;
  state.retryHistory = [];
  state.focusUntil = null;
  state.number = null;
  state.bonus = [];
  state.swapped = false;
  state.attempts = 0;
  state.answerVisible = false;
  state.secretVisible = false;
}

function spin() {
  const segment = Math.floor(Math.random() * state.odds);
  const step = 360 / state.odds;
  const center = (segment + 0.5) * step;
  const correction = ((-center - state.angle) % 360 + 360) % 360;
  state.spinFromAngle = state.angle;
  state.angle += 1800 + correction;
  state.spinResult = segment === 0 ? "chance" : "miss";
  state.spinStartedAt = Date.now();
  state.spinDuration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : SPIN_DURATION;
  state.focusUntil = null;
  state.stage = "spinning";
}

function finishSpin() {
  if (!state || state.stage !== "spinning") return;
  state.stage = state.spinResult;
  const landedOnGood = state.stage === "chance";
  state.spinResult = null;
  state.spinStartedAt = null;
  state.spinFromAngle = null;
  state.spinDuration = null;
  state.focusUntil = Date.now() + FOCUS_DWELL;
  if (landedOnGood) drawCard();
  save();
  render(landedOnGood);
}

function visualSpinPosition() {
  if (state.stage !== "spinning" || !state.spinDuration) return state.angle;
  const progress = Math.max(0, Math.min(1, (Date.now() - state.spinStartedAt) / state.spinDuration));
  return state.spinFromAngle + (state.angle - state.spinFromAngle) * (1 - Math.pow(1 - progress, 3));
}

function scheduleSpinEnd() {
  if (spinTimer) clearTimeout(spinTimer);
  if (state.stage === "spinning") {
    const remaining = Math.max(0, state.spinStartedAt + state.spinDuration - Date.now());
    spinTimer = setTimeout(finishSpin, remaining);
  } else if (state.focusUntil != null) {
    const remaining = Math.max(0, state.focusUntil - Date.now());
    spinTimer = setTimeout(() => {
      state.focusUntil = null;
      save();
      render();
    }, remaining);
  }
}

function drawCard() {
  state.card = takeCard();
  state.retryHistory = state.card.startsWith("raadsel:") || state.card.startsWith("quiz:") ? [state.card] : [];
  state.attempts = 0;
  state.answerVisible = false;
  state.secretVisible = false;
  state.stage = cardData(state.card).type === "geluk" ? "luck" : "card";
}

function drawRetryCard() {
  const previousCard = state.card;
  const isQuestion = id => ["raadsel", "quiz"].includes(cardData(id)?.type);
  if (!Array.isArray(state.retryHistory)) state.retryHistory = [];
  if (isQuestion(previousCard) && !state.retryHistory.includes(previousCard)) state.retryHistory.push(previousCard);
  const eligible = state.deck.filter(id =>
    isQuestion(id) &&
    id !== previousCard && !state.retryHistory.includes(id));
  if (!eligible.length) {
    const freshCycle = allCards().filter(id =>
      isQuestion(id) &&
      id !== previousCard && !state.retryHistory.includes(id));
    if (!freshCycle.length) state.retryHistory = [previousCard];
    const refill = freshCycle.length ? freshCycle : allCards().filter(id =>
      isQuestion(id) && id !== previousCard);
    state.deck.push(...shuffle(refill));
  }
  const retryChoices = state.deck.filter(id =>
    isQuestion(id) &&
    id !== previousCard && !state.retryHistory.includes(id));
  if (!retryChoices.length) return false;
  const nextCard = retryChoices[Math.floor(Math.random() * retryChoices.length)];
  state.deck.splice(state.deck.indexOf(nextCard), 1);
  state.retryHistory.push(nextCard);
  state.card = nextCard;
  state.attempts++;
  state.answerVisible = false;
  state.secretVisible = false;
  state.stage = "card";
  return true;
}

function revealNumber() {
  const index = Math.floor(Math.random() * state.remaining.length);
  state.number = state.remaining.splice(index, 1)[0];
  state.stage = state.remaining.length ? "number" : "finished";
}

function cardContent() {
  switch (state.stage) {
    case "ready":
      return `<span class="label card-kicker">De beurt is aan</span><h2>${escapeHtml(state.players[state.order[state.turn]])}</h2><p>Draai aan het rad. Landt het gekozen raak-icoon bij de wijzer, dan pakt de groep samen een kaart. Bij pech is de volgende speler aan de beurt.</p><div class="actions"><button class="button" data-action="spin">Draai aan het rad</button></div>`;
    case "miss":
      return `<span class="label card-kicker">Deze keer geen kaart</span><h2>Helaas, pech!</h2><p>Geen cadeaunummer deze beurt. De volgende speler mag draaien.</p><div class="actions"><button class="button" data-action="next">Volgende speler →</button></div>`;
    case "chance":
      return `<span class="label card-kicker">Het rad zegt</span><h2>Een kanskaart!</h2><p>Pak een raadsel, quizvraag, opdracht of gelukskaart.</p><div class="actions"><button class="button" data-action="draw">Bekijk de kaart →</button></div>`;
    case "spinning":
      return `<span class="label card-kicker">✦ Het rad draait</span><h2>Valt het icoon goed?</h2><p>De aanwijzer rolt langzaam uit. Nog even geduld…</p><div class="spin-status" role="status">Zoek het gekozen icoon ${renderIcon(state.goodIcon)}.</div>`;
    case "luck": {
      const [, description, effect] = cardData(state.card).values;
      return `<span class="label card-kicker">✦ Geluk</span><h2>${escapeHtml(cardData(state.card).values[0])}</h2><p>${escapeHtml(description)}</p>${state.bonus.length ? `<p class="hint">Eerder gekregen geluk blijft gelden zolang je deze beurt een kaart speelt. Een direct nummer beëindigt de beurt.</p>` : ""}<div class="actions"><button class="button" data-action="${effect === "direct" ? "number" : "luck"}">${effect === "direct" ? "Trek nummer" : "Pak een kaart →"}</button></div>`;
    }
    case "card": {
      const { type, values } = cardData(state.card);
      const labels = { raadsel: "Raadsel", quiz: "Quiz", opdracht: "Opdracht" };
      const bonusText = { help: "Kies iemand om je te helpen.", swap: state.swapped ? "Je hebt de kaart omgewisseld." : "Je mag deze kaart één keer omwisselen.", extra: "Je hebt een extra herkansing." };
      const bonus = state.bonus.map(item => bonusText[item]).join(" ");
      const retries = (state.bonus.includes("extra") ? 2 : 1) - state.attempts;
      return `<span class="label card-kicker">✦ ${labels[type]}</span><h2>${labels[type]}</h2><p>${escapeHtml(values[0])}</p>
        ${bonus ? `<p class="hint"><strong>Geluk:</strong> ${escapeHtml(bonus)}</p>` : ""}
        ${state.attempts ? `<p class="answer">Herkansing ${state.attempts}: probeer het nog eens of sla deze kaart over.</p>` : ""}
        ${values[1] ? `<div class="actions"><button class="button secondary" data-action="answer">${state.answerVisible ? "Verberg antwoord" : "Toon antwoord"}</button></div>${state.answerVisible ? `<p class="answer"><strong>Antwoord:</strong> ${escapeHtml(values[1])}</p>` : ""}` : ""}
        ${values[2] ? `<p class="hint">Laat alleen de speler die begint het geheime woord bekijken. Verberg het daarna weer.</p><div class="actions"><button class="button secondary" data-action="secret">${state.secretVisible ? "Verberg geheim woord" : "Toon geheim woord"}</button></div>${state.secretVisible ? `<p class="answer"><strong>Geheim woord:</strong> ${escapeHtml(values[2])}</p>` : ""}` : ""}
        <p class="hint">De hele groep beoordeelt het antwoord of de opdracht; de speler aan de beurt beslist niet alleen. ${retries ? "Bij herkansing komt er een nieuwe quizvraag of raadsel (geen opdracht)." : "Lukt het niet? Sla de beurt over; er volgt geen nummer."}</p>
        <div class="actions"><button class="button" data-action="award">De groep: gelukt · trek nummer</button>${retries ? `<button class="button secondary" data-action="retry">De groep: nieuwe vraag</button>` : ""}<button class="button secondary" data-action="skip">Sla over · geen nummer</button>${state.bonus.includes("swap") && !state.swapped ? `<button class="button secondary" data-action="swap">Wissel kaart</button>` : ""}</div>`;
    }
    case "skipped":
      return `<span class="label card-kicker">Deze beurt overgeslagen</span><h2>Geen cadeaunummer</h2><p>Een overgeslagen of niet-gelukte kaart levert geen nummer op. De beurt gaat gewoon verder.</p><div class="actions"><button class="button" data-action="next">Volgende speler →</button></div>`;
    case "number":
    case "finished":
      return `<span class="label card-kicker">✦ Cadeaunummer</span><h2>${state.stage === "finished" ? "Het laatste cadeau!" : "Pak het cadeau met nummer"}</h2><div class="number">${state.number}</div><p>Zoek het fysieke cadeau en kijk voor wie het is. ${state.stage === "finished" ? "Alle nummers zijn op. Fijne pakjesavond!" : ""}</p>${state.stage === "number" ? `<div class="actions"><button class="button" data-action="next">Volgende speler →</button></div>` : `<div class="actions"><button class="button secondary" data-action="reset">Nieuw spel</button></div>`}`;
  }
}

function currentSeatAction() {
  if (state.stage === "ready") return ["spin", "Draai"];
  return null;
}

function renderGameSeats() {
  const active = state.order[state.turn];
  return state.seats.map((playerIndex, seatIndex) => {
    if (!Number.isInteger(playerIndex) || playerIndex < 0 || playerIndex >= state.players.length) return "";
    const isActive = playerIndex === active && state.stage !== "finished";
    const playerIcon = state.playerIcons[playerIndex] || ICONS[playerIndex % ICONS.length][0];
    const playerColor = state.playerColors[playerIndex] || COLORS[playerIndex % COLORS.length];
    const action = isActive ? currentSeatAction() : null;
      const role = action ? "button" : "section";
      return `<${role} class="game-seat seat-${SEAT_AREAS[seatIndex]}${isActive ? " current-seat" : ""}" style="--seat-color:${playerColor};grid-area:${SEAT_AREAS[seatIndex]}" ${action ? `type="button" data-action="${action[0]}"` : ""} aria-label="${isActive ? "Aan de beurt: " : "Speler: "}${escapeHtml(state.players[playerIndex])}${action ? ". Tik om het rad te draaien." : ""}"><span class="avatar">${renderIcon(playerIcon)}</span><span class="seat-name">${escapeHtml(state.players[playerIndex])}</span>${action ? `<span class="seat-hint">${action[1]} · tik om te draaien ↻</span>` : ""}</${role}>`;
  }).join("");
}

function render(focusCard = false) {
  if (!state) return renderSetup();
  resetButton.classList.remove("hidden");
  const player = state.players[state.order[state.turn]];
  const progress = (state.total - state.remaining.length) / state.total * 100;
  const step = 360 / state.odds;
  const startAngle = state.stage === "spinning" ? visualSpinPosition() : state.angle;
  const remainingSpin = state.stage === "spinning" ? Math.max(0, state.spinStartedAt + state.spinDuration - Date.now()) : 0;
  const wheelFocused = state.stage === "spinning" || (state.focusUntil != null && state.focusUntil > Date.now());
  const colors = Array.from({ length: state.odds }, (_, i) =>
    `${i === 0 ? "#e7ae4b" : COLORS[(i + 1) % COLORS.length]} ${i * step}deg ${Math.max(i * step, (i + 1) * step - 1.4)}deg`).join(", ");
  const otherIcons = ICONS.filter(([id]) => id !== state.goodIcon);
  const segments = Array.from({ length: state.odds }, (_, i) => {
    const iconId = i === 0 ? state.goodIcon : otherIcons[(i - 1) % otherIcons.length][0];
    const radians = (i + 0.5) * step * Math.PI / 180;
    const left = 50 + 36 * Math.sin(radians), top = 50 - 36 * Math.cos(radians);
    return `<span class="wheel-icon${i === 0 ? " winning-icon" : ""}" data-icon="${iconId}" style="left:${left}%;top:${top}%;transform:translate(-50%,-50%) rotate(${-startAngle}deg);transition-duration:${Math.max(0, remainingSpin)}ms" aria-hidden="true">${renderIcon(iconId)}</span>`;
  }).join("");
  app.innerHTML = `<div class="game-header"><div><span class="label card-kicker">Ronde ${state.round}</span><h2>${state.stage === "finished" ? "Spel afgelopen" : `${escapeHtml(player)} is aan de beurt`}</h2><p>${state.remaining.length} van ${state.total} cadeaunummers over</p></div><button id="odds-button" class="badge odds-button" type="button" aria-haspopup="dialog" ${state.stage !== "ready" ? "disabled" : ""}>Kans: 1 op ${state.odds} <span aria-hidden="true">✎</span></button></div>
    <div class="table-scene${state.stage === "spinning" ? " is-spinning" : ""}${wheelFocused ? " wheel-focused" : ""}">
      ${renderGameSeats()}
      <section class="table-center" aria-label="Speltafel">
        <div class="game-grid">
          <section class="panel wheel-panel" aria-label="Kansrad"><h3>Het kansrad</h3><div class="wheel-wrap"><div class="wheel-pointer">▼</div><div class="wheel" style="background:conic-gradient(from 0deg, ${colors}, #ead9b9 360deg);transform:rotate(${startAngle}deg);transition-duration:${state.stage === "spinning" ? Math.max(0, remainingSpin) : 0}ms">${segments}<div class="wheel-center" aria-hidden="true">✦</div></div></div><div class="legend"><span>${renderIcon(state.goodIcon)} = raak · kaart</span><span>Andere iconen = pech</span></div><p class="hint wheel-hint">Er is precies één raak icoon op ${state.odds} gelijke vakken.</p></section>
          <section id="challenge-card" class="panel card-panel" tabindex="-1" aria-live="polite">${cardContent()}</section>
        </div>
        <div class="meta"><strong>Voortgang</strong><div class="progress" role="progressbar" aria-label="Uitgedeelde cadeaunummers" aria-valuemin="0" aria-valuemax="${state.total}" aria-valuenow="${state.total - state.remaining.length}"><span style="width:${progress}%"></span></div><p>Iedereen komt één keer per ronde aan de beurt. De volgorde wordt per ronde geloot.</p></div>
      </section>
    </div>
    <dialog id="odds-dialog"><form method="dialog"><h2>Pas de kans aan</h2><label for="odds">Kans op een kaart</label><select id="odds">${oddsOptions(state.odds)}</select><p class="hint">De radverdeling verandert mee: één van de ${state.odds} vakken geeft een kaart.</p><div class="actions"><button id="save-odds" class="button" type="button">Opslaan</button><button class="button secondary" type="submit">Annuleren</button></div></form></dialog>${cardBankDialog()}`;
  attachCardBankDialog();
  document.getElementById("odds-button").addEventListener("click", () => document.getElementById("odds-dialog").showModal());
  document.getElementById("save-odds").addEventListener("click", () => {
    state.odds = Number(document.getElementById("odds").value);
    save();
    render();
  });
  if (state.stage === "spinning") {
    const wheel = document.querySelector(".wheel");
    const angle = state.angle;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      wheel.style.transform = `rotate(${angle}deg)`;
      wheel.querySelectorAll(".wheel-icon").forEach(icon => { icon.style.transform = `translate(-50%,-50%) rotate(${-angle}deg)`; });
    }));
  }
  scheduleSpinEnd();
  if (focusCard) requestAnimationFrame(() => document.getElementById("challenge-card")?.focus({ preventScroll: false }));
}

function reset() {
  if (!confirm("Een nieuw spel starten? De huidige spelstand wordt gewist.")) return;
  state = null;
  setupDraft = null;
  try {
    localStorage.removeItem(STORAGE_KEY);
    storageBlocked = false;
    warning.classList.add("hidden");
  } catch {
    showStorageWarning("De oude spelstand kon niet worden verwijderd. Controleer de opslaginstellingen van je browser.");
  }
  renderSetup();
}

app.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button || !state) return;
  switch (button.dataset.action) {
    case "spin": spin(); break;
    case "next": nextTurn(); break;
    case "draw": drawCard(); break;
    case "luck": {
      const bonus = cardData(state.card).values[2];
      if (!state.bonus.includes(bonus)) state.bonus.push(bonus);
      drawCard();
      break;
    }
    case "answer": state.answerVisible = !state.answerVisible; break;
    case "secret": state.secretVisible = !state.secretVisible; break;
    case "retry": drawRetryCard(); break;
    case "swap": state.swapped = true; drawCard(); break;
    case "award": revealNumber(); break;
    case "skip": state.number = null; state.stage = "skipped"; break;
    case "number": revealNumber(); break;
    case "reset": reset(); return;
    default: return;
  }
  save();
  render();
});
resetButton.addEventListener("click", reset);

try {
  loadCardBank();
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    const parsed = JSON.parse(saved);
    if (!validState(parsed)) throw new Error("Invalid saved game");
    state = migrateState(parsed);
    state.deck = state.deck.filter(id => allCards().includes(id));
    state.retryHistory = state.retryHistory.filter(id => allCards().includes(id));
  }
} catch {
  storageBlocked = true;
  showStorageWarning("De opgeslagen spelstand kon niet worden gelezen. Start alleen een nieuw spel als je deze stand wilt vervangen; controleer anders de browseropslag.");
}
render();

function migrateState(saved) {
  const players = saved.players;
  const playerIcons = players.map((_, i) => ICONS[i % ICONS.length][0]);
  const playerColors = players.map((_, i) => COLORS[i % COLORS.length]);
  if (Array.isArray(saved.playerIcons) && saved.playerIcons.length === players.length) {
    saved.playerIcons.forEach((icon, i) => {
      const migrated = LEGACY_ICONS[icon] || icon;
      if (ICONS.some(([id]) => id === migrated)) playerIcons[i] = migrated;
    });
  }
  if (Array.isArray(saved.playerColors) && saved.playerColors.length === players.length) {
    saved.playerColors.forEach((color, i) => {
      if (/^#[0-9a-f]{6}$/i.test(color)) playerColors[i] = color;
    });
  }
  const seats = Array(SEAT_AREAS.length).fill(null);
  if (Array.isArray(saved.seats) && saved.seats.length === seats.length &&
      saved.seats.every(value => value === null || (Number.isInteger(value) && value >= 0 && value < players.length)) &&
      new Set(saved.seats.filter(value => value !== null)).size === saved.seats.filter(value => value !== null).length) {
    saved.seats.forEach((value, i) => { seats[i] = value; });
  } else {
    const defaults = defaultSeats(Math.min(players.length, seats.length));
    defaults.forEach((value, i) => { seats[i] = value; });
  }
  const savedGoodIcon = LEGACY_ICONS[saved.goodIcon] || saved.goodIcon;
  const icons = new Set(ICONS.map(([id]) => id));
  return {
    ...saved,
    playerIcons,
    playerColors,
    seats,
    goodIcon: icons.has(savedGoodIcon) ? savedGoodIcon : "gift",
    spinDuration: saved.stage === "spinning" ? Math.max(0, Math.min(5000, saved.spinDuration ?? SPIN_DURATION)) : null,
    focusUntil: Number.isFinite(saved.focusUntil) ? saved.focusUntil : null,
    retryHistory: Array.isArray(saved.retryHistory) ? saved.retryHistory.filter(id => cardsForRetry().includes(id)) : []
  };
}

function cardsForRetry() {
  return allKnownCards().filter(id => ["raadsel", "quiz"].includes(cardData(id)?.type));
}
