const STORAGE_KEY = "sior_fleet_v2";
const MAX_PDF_BYTES = 1.5 * 1024 * 1024; // ~1.5 MB per file per non saturare localStorage

const BRAND_LOGOS = {
  "DAF": "assets/brands/daf.svg",
  "IVECO": "assets/brands/iveco.svg",
  "Volvo": "assets/brands/volvo.svg",
  "Scania": "assets/brands/scania.svg",
  "MAN": "assets/brands/man.svg",
  "Mercedes-Benz": "assets/brands/mercedes.svg",
  "Renault": "assets/brands/renault.svg",
  "Ford": "assets/brands/ford.svg",
  "Altro": "assets/brands/altro.svg",
  "Rimorchio": "assets/brands/rimorchio.svg"
};

const defaultData = {
  tractors: [
    {
      id: "t1",
      plate: "GA101AA",
      brand: "DAF",
      model: "XF 480",
      year: 2021,
      revisionDate: "2026-09-30",
      atpDate: "",
      status: "attivo",
      trailerId: "r1",
      pdfName: "",
      pdfData: ""
    }
  ],
  trailers: [
    {
      id: "r1",
      plate: "XA202BB",
      brand: "Schmitz",
      model: "Semirimorchio frigo",
      year: 2020,
      revisionDate: "2026-07-15",
      atpDate: "2027-05-10",
      status: "attivo",
      pdfName: "",
      pdfData: ""
    }
  ],
  drivers: [],
  tripsByDate: {},
  restByDriver: {}
};

let state = loadState();
let currentView = "trips"; // "trips" | "database"
let activeTab = "tractors";
let editingId = null;
let pendingPdf = { name: "", data: "" };
let selectedDate = getTodayISO();
const openRestPanels = new Set();

const el = {
  // Header e switch vista
  mainHeaderTitle: document.getElementById("mainHeaderTitle"),
  mainHeaderSubtitle: document.getElementById("mainHeaderSubtitle"),
  btnSwitchMode: document.getElementById("btnSwitchMode"),
  tripsView: document.getElementById("tripsView"),
  databaseView: document.getElementById("databaseView"),
  // Sezione Viaggi & Turni
  btnPrevDay: document.getElementById("btnPrevDay"),
  btnToday: document.getElementById("btnToday"),
  btnNextDay: document.getElementById("btnNextDay"),
  selectedDateLabel: document.getElementById("selectedDateLabel"),
  tripDateInput: document.getElementById("tripDateInput"),
  tripSearchInput: document.getElementById("tripSearchInput"),
  tripDayStats: document.getElementById("tripDayStats"),
  tripsList: document.getElementById("tripsList"),
  // Sezione Database
  cardsList: document.getElementById("cardsList"),
  searchInput: document.getElementById("searchInput"),
  sortSelect: document.getElementById("sortSelect"),
  btnToggleForm: document.getElementById("btnToggleForm"),
  // Form Mezzi
  btnCancelForm: document.getElementById("btnCancelForm"),
  fleetForm: document.getElementById("fleetForm"),
  formTitle: document.getElementById("formTitle"),
  plateInput: document.getElementById("plateInput"),
  brandSelectField: document.getElementById("brandSelectField"),
  brandSelect: document.getElementById("brandSelect"),
  brandTextField: document.getElementById("brandTextField"),
  brandTextInput: document.getElementById("brandTextInput"),
  modelInput: document.getElementById("modelInput"),
  yearInput: document.getElementById("yearInput"),
  revisionInput: document.getElementById("revisionInput"),
  atpField: document.getElementById("atpField"),
  atpInput: document.getElementById("atpInput"),
  statusInput: document.getElementById("statusInput"),
  linkedTrailerField: document.getElementById("linkedTrailerField"),
  linkedTrailerSelect: document.getElementById("linkedTrailerSelect"),
  pdfInput: document.getElementById("pdfInput"),
  currentPdfLabel: document.getElementById("currentPdfLabel"),
  // Form Autisti
  driverForm: document.getElementById("driverForm"),
  driverFormTitle: document.getElementById("driverFormTitle"),
  btnCancelDriverForm: document.getElementById("btnCancelDriverForm"),
  driverFullNameInput: document.getElementById("driverFullNameInput"),
  driverNicknameInput: document.getElementById("driverNicknameInput"),
  driverPhoneInput: document.getElementById("driverPhoneInput"),
  driverNationalityInput: document.getElementById("driverNationalityInput"),
  driverLicenseExpiryInput: document.getElementById("driverLicenseExpiryInput"),
  driverCqcExpiryInput: document.getElementById("driverCqcExpiryInput"),
  driverVehicleSelect: document.getElementById("driverVehicleSelect"),
  driverPdfInput: document.getElementById("driverPdfInput"),
  driverCurrentPdfLabel: document.getElementById("driverCurrentPdfLabel"),
  // Contatori e Import/Export
  countTractors: document.getElementById("countTractors"),
  countTrailers: document.getElementById("countTrailers"),
  countDrivers: document.getElementById("countDrivers"),
  btnExport: document.getElementById("btnExport"),
  importFile: document.getElementById("importFile")
};

function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function shiftISO(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function formatDateHumanIT(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const formatted = dt.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultData);
    const parsed = JSON.parse(raw);
    return {
      tractors: Array.isArray(parsed.tractors) ? parsed.tractors : [],
      trailers: Array.isArray(parsed.trailers) ? parsed.trailers : [],
      drivers: Array.isArray(parsed.drivers) ? parsed.drivers : [],
      tripsByDate: parsed.tripsByDate && typeof parsed.tripsByDate === "object" ? parsed.tripsByDate : {},
      restByDriver: parsed.restByDriver && typeof parsed.restByDriver === "object" ? parsed.restByDriver : {}
    };
  } catch {
    return structuredClone(defaultData);
  }
}

function saveState(refreshCounters = true) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    alert("Spazio memoria browser pieno: rimuovi o alleggerisci qualche PDF allegato.");
  }
  if (refreshCounters) updateCounters();
}

function updateCounters() {
  el.countTractors.textContent = state.tractors.length;
  el.countTrailers.textContent = state.trailers.length;
  if (el.countDrivers) el.countDrivers.textContent = state.drivers.length;
}

function switchView(view) {
  currentView = view;
  const isTrips = view === "trips";
  el.tripsView.classList.toggle("hidden", !isTrips);
  el.databaseView.classList.toggle("hidden", isTrips);

  if (isTrips) {
    el.mainHeaderTitle.textContent = "Viaggi & Turni";
    el.mainHeaderSubtitle.textContent = "Programmazione giornaliera autisti";
    el.btnSwitchMode.textContent = "Database (Mezzi / Autisti)";
    renderTrips();
  } else {
    el.mainHeaderTitle.textContent = "Database Flotta";
    el.mainHeaderSubtitle.textContent = "Trattori, rimorchi e autisti";
    el.btnSwitchMode.textContent = "← Torna ai Viaggi";
    closeForms();
    updateToolbarForTab();
    renderDatabase();
  }
}

/* ==================== LOGICA VIAGGI & TURNI ==================== */

function getDriverTripRecord(dateISO, driverId) {
  if (!state.tripsByDate[dateISO]) state.tripsByDate[dateISO] = {};
  if (!state.tripsByDate[dateISO][driverId]) {
    state.tripsByDate[dateISO][driverId] = {
      pickupOut: "",
      mainTrip: "",
      pickupBack: "",
      onLeave: false
    };
  }
  return state.tripsByDate[dateISO][driverId];
}

function getDriverRestRecord(driverId) {
  if (!state.restByDriver[driverId]) {
    state.restByDriver[driverId] = {
      endTurn: "",
      startTurn: "",
      prevReduced: false
    };
  }
  return state.restByDriver[driverId];
}

function splitIsoDateTime(isoVal) {
  if (!isoVal || !isoVal.includes("T")) {
    return { date: "", hour: "18", minute: "00" };
  }
  const [datePart, timePart] = isoVal.split("T");
  const [rawH = "18", rawM = "00"] = timePart.split(":");
  const h = String(Math.min(23, Math.max(0, Number(rawH) || 0))).padStart(2, "0");
  const mNum = Number(rawM) || 0;
  const snappedM = ["00", "15", "30", "45"][Math.round(mNum / 15) % 4];
  return { date: datePart, hour: h, minute: snappedM };
}

function buildHourOptions(selectedHour) {
  let html = "";
  for (let i = 0; i < 24; i++) {
    const val = String(i).padStart(2, "0");
    html += `<option value="${val}" ${val === selectedHour ? "selected" : ""}>${val}</option>`;
  }
  return html;
}

function buildQuarterOptions(selectedMin) {
  return ["00", "15", "30", "45"]
    .map((val) => `<option value="${val}" ${val === selectedMin ? "selected" : ""}>${val}</option>`)
    .join("");
}

function calculateWeeklyRest(restRec) {
  if (!restRec.endTurn || !restRec.startTurn) {
    return {
      statusClass: "rest-neutral",
      title: "Inserisci fine e inizio turno settimanale",
      detail: "Calcola in automatico ore di pausa (45h regolare / 24h ridotta) ed eventuale recupero."
    };
  }

  const endMs = new Date(restRec.endTurn).getTime();
  const startMs = new Date(restRec.startTurn).getTime();
  const diffMin = Math.round((startMs - endMs) / 60000);

  if (Number.isNaN(diffMin) || diffMin <= 0) {
    return {
      statusClass: "rest-bad",
      title: "Orari non validi",
      detail: "La ripartenza deve essere successiva alla fine del turno."
    };
  }

  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  const durationStr = `${hours}h ${String(mins).padStart(2, "0")}m`;

  if (diffMin >= 45 * 60) {
    return {
      statusClass: "rest-ok",
      title: `Pausa: ${durationStr} — Riposo Regolare (OK)`,
      detail: "Nessun recupero necessario."
    };
  }

  if (diffMin >= 24 * 60) {
    const missingMin = 45 * 60 - diffMin;
    const recH = Math.floor(missingMin / 60);
    const recM = missingMin % 60;
    const recStr = `${recH}h ${String(recM).padStart(2, "0")}m`;

    if (restRec.prevReduced) {
      return {
        statusClass: "rest-bad",
        title: `Pausa: ${durationStr} — ATTENZIONE: secondo ridotto consecutivo`,
        detail: `Mancano ${recStr} alle 45h, ma dopo un ridotto serve un riposo regolare da 45h.`
      };
    }

    return {
      statusClass: "rest-warn",
      title: `Pausa: ${durationStr} — Riposo Ridotto`,
      detail: `Recupero da fare: ${recStr} entro la fine della 3ª settimana successiva.`
    };
  }

  return {
    statusClass: "rest-bad",
    title: `Pausa: ${durationStr} — Riposo Insufficiente (< 24h)`,
    detail: "Sotto il minimo consentito di 24 ore per il riposo settimanale ridotto."
  };
}

function escapeAttr(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function renderTrips() {
  if (el.tripDateInput) el.tripDateInput.value = selectedDate;
  if (el.selectedDateLabel) el.selectedDateLabel.textContent = formatDateHumanIT(selectedDate);

  const q = (el.tripSearchInput?.value || "").trim().toLowerCase();
  const sortedDrivers = [...state.drivers].sort((a, b) =>
    getAssignedName(a).localeCompare(getAssignedName(b), "it")
  );

  if (sortedDrivers.length === 0) {
    el.tripDayStats.textContent = "0 autisti";
    el.tripsList.innerHTML = `
      <div class="card empty-trips">
        <p>Non hai ancora inserito autisti nel database.</p>
        <button id="btnGoAddDrivers" class="btn btn-primary" type="button">Apri Database e aggiungi autisti</button>
      </div>
    `;
    document.getElementById("btnGoAddDrivers")?.addEventListener("click", () => {
      switchView("database");
      document.querySelector('.tab[data-tab="drivers"]')?.click();
    });
    return;
  }

  let activeCount = 0;
  let leaveCount = 0;

  const visibleDrivers = sortedDrivers.filter((driver) => {
    const trip = getDriverTripRecord(selectedDate, driver.id);
    if (trip.onLeave) leaveCount++;
    else activeCount++;

    if (!q) return true;
    const tractor = driver.vehicleId ? state.tractors.find((t) => t.id === driver.vehicleId) : null;
    const trailer = tractor?.trailerId ? state.trailers.find((r) => r.id === tractor.trailerId) : null;
    const hay = `${getAssignedName(driver)} ${driver.fullName} ${tractor?.plate || ""} ${trailer?.plate || ""} ${trip.pickupOut} ${trip.mainTrip} ${trip.pickupBack}`.toLowerCase();
    return hay.includes(q);
  });

  el.tripDayStats.textContent = `${activeCount} operativi · ${leaveCount} in ferie`;

  if (visibleDrivers.length === 0) {
    el.tripsList.innerHTML = `<div class="card meta-line">Nessun autista o viaggio trovato per questa ricerca.</div>`;
    return;
  }

  el.tripsList.innerHTML = "";
  visibleDrivers.forEach((driver) => {
    const assignedName = getAssignedName(driver);
    const tractor = driver.vehicleId ? state.tractors.find((t) => t.id === driver.vehicleId) : null;
    const trailer = tractor?.trailerId ? state.trailers.find((r) => r.id === tractor.trailerId) : null;
    const trip = getDriverTripRecord(selectedDate, driver.id);
    const restRec = getDriverRestRecord(driver.id);
    const restInfo = calculateWeeklyRest(restRec);
    const isRestOpen = openRestPanels.has(driver.id);

    const endParts = splitIsoDateTime(restRec.endTurn);
    const startParts = splitIsoDateTime(restRec.startTurn);

    const card = document.createElement("article");
    card.className = `trip-driver-card ${trip.onLeave ? "is-leave" : ""}`;
    card.innerHTML = `
      <div class="trip-card-header">
        <div class="trip-driver-info">
          <div class="trip-driver-title-row">
            <span class="trip-driver-name">${escapeAttr(assignedName)}</span>
            ${trip.onLeave ? `<span class="leave-badge">IN FERIE</span>` : ""}
          </div>
          <div class="trip-vehicle-sub">
            ${tractor
              ? `${escapeAttr(tractor.brand || "")} ${escapeAttr(tractor.model || "")} · <strong>${escapeAttr(tractor.plate)}</strong>${trailer ? ` + Rimorchio <strong>${escapeAttr(trailer.plate)}</strong>` : ""}`.trim()
              : "Nessun camion assegnato"
            }
          </div>
        </div>

        <div class="trip-card-controls">
          <button
            type="button"
            class="btn ${isRestOpen ? "btn-primary" : "btn-ghost"}"
            data-toggle-rest="${driver.id}"
          >
            Calcola Pausa
          </button>
          <button
            type="button"
            class="btn ${trip.onLeave ? "btn-leave-active" : "btn-ghost"}"
            data-toggle-leave="${driver.id}"
          >
            ${trip.onLeave ? "Annulla Ferie" : "Metti in Ferie"}
          </button>
        </div>
      </div>

      <div class="rest-drawer ${isRestOpen ? "" : "hidden"}" data-rest-panel="${driver.id}">
        <div class="rest-grid">
          <div class="field">
            <span>Fine turno settimanale (24h)</span>
            <div class="dt-24-row">
              <input
                type="date"
                class="input"
                data-rest-end-date="${driver.id}"
                value="${escapeAttr(endParts.date)}"
              />
              <select class="input time-part-select" data-rest-end-hour="${driver.id}" aria-label="Ora fine turno">
                ${buildHourOptions(endParts.hour)}
              </select>
              <span class="time-sep">:</span>
              <select class="input time-part-select" data-rest-end-min="${driver.id}" aria-label="Minuti fine turno">
                ${buildQuarterOptions(endParts.minute)}
              </select>
            </div>
          </div>

          <div class="field">
            <span>Inizio turno settimanale (24h)</span>
            <div class="dt-24-row">
              <input
                type="date"
                class="input"
                data-rest-start-date="${driver.id}"
                value="${escapeAttr(startParts.date)}"
              />
              <select class="input time-part-select" data-rest-start-hour="${driver.id}" aria-label="Ora inizio turno">
                ${buildHourOptions(startParts.hour)}
              </select>
              <span class="time-sep">:</span>
              <select class="input time-part-select" data-rest-start-min="${driver.id}" aria-label="Minuti inizio turno">
                ${buildQuarterOptions(startParts.minute)}
              </select>
            </div>
          </div>

          <label class="rest-check-label">
            <input
              type="checkbox"
              data-rest-prev="${driver.id}"
              ${restRec.prevReduced ? "checked" : ""}
            />
            <span>Settimana scorsa già ridotta (&lt; 45h)</span>
          </label>
        </div>

        <div class="rest-result ${restInfo.statusClass}" data-rest-result="${driver.id}">
          <strong>${restInfo.title}</strong>
          <span>${restInfo.detail}</span>
        </div>
      </div>

      ${trip.onLeave ? `
        <div class="leave-overlay-msg">
          Autista in ferie per questa giornata — turni e ritiri annullati.
        </div>
      ` : `
        <div class="trip-phases-grid">
          <div class="phase-box">
            <div class="phase-title">1. Ritiro Andata</div>
            <input
              type="text"
              class="input"
              data-field="pickupOut"
              placeholder="Es. Lusia / Azienda agricola..."
              value="${escapeAttr(trip.pickupOut)}"
            />
          </div>

          <div class="phase-box phase-main">
            <div class="phase-title">2. Viaggio</div>
            <input
              type="text"
              class="input"
              data-field="mainTrip"
              placeholder="Es. Verona → Mercato Milano..."
              value="${escapeAttr(trip.mainTrip)}"
            />
          </div>

          <div class="phase-box">
            <div class="phase-title">3. Ritiro Ritorno</div>
            <input
              type="text"
              class="input"
              data-field="pickupBack"
              placeholder="Es. Rientro o ritiro giorno dopo..."
              value="${escapeAttr(trip.pickupBack)}"
            />
          </div>
        </div>
      `}
    `;

    card.querySelectorAll("[data-field]").forEach((input) => {
      input.addEventListener("input", (e) => {
        const fieldName = e.target.dataset.field;
        const rec = getDriverTripRecord(selectedDate, driver.id);
        rec[fieldName] = e.target.value;
        saveState(false);
      });
    });

    card.querySelector("[data-toggle-leave]").addEventListener("click", () => {
      const rec = getDriverTripRecord(selectedDate, driver.id);
      rec.onLeave = !rec.onLeave;
      saveState(false);
      renderTrips();
    });

    card.querySelector("[data-toggle-rest]").addEventListener("click", () => {
      if (openRestPanels.has(driver.id)) openRestPanels.delete(driver.id);
      else openRestPanels.add(driver.id);
      renderTrips();
    });

    const endDateIn = card.querySelector(`[data-rest-end-date="${driver.id}"]`);
    const endHourIn = card.querySelector(`[data-rest-end-hour="${driver.id}"]`);
    const endMinIn = card.querySelector(`[data-rest-end-min="${driver.id}"]`);
    const startDateIn = card.querySelector(`[data-rest-start-date="${driver.id}"]`);
    const startHourIn = card.querySelector(`[data-rest-start-hour="${driver.id}"]`);
    const startMinIn = card.querySelector(`[data-rest-start-min="${driver.id}"]`);
    const prevCheck = card.querySelector(`[data-rest-prev="${driver.id}"]`);
    const resultBox = card.querySelector(`[data-rest-result="${driver.id}"]`);

    const updateRestLive = () => {
      const r = getDriverRestRecord(driver.id);
      r.endTurn = endDateIn.value ? `${endDateIn.value}T${endHourIn.value}:${endMinIn.value}` : "";
      r.startTurn = startDateIn.value ? `${startDateIn.value}T${startHourIn.value}:${startMinIn.value}` : "";
      r.prevReduced = prevCheck.checked;
      saveState(false);
      const info = calculateWeeklyRest(r);
      resultBox.className = `rest-result ${info.statusClass}`;
      resultBox.innerHTML = `<strong>${info.title}</strong><span>${info.detail}</span>`;
    };

    [endDateIn, endHourIn, endMinIn, startDateIn, startHourIn, startMinIn, prevCheck].forEach((node) => {
      node?.addEventListener("change", updateRestLive);
    });

    el.tripsList.appendChild(card);
  });
}

/* ==================== LOGICA DATABASE (TRATTORI / RIMORCHI / AUTISTI) ==================== */

function populateTrailerOptions(currentTrailerId = "") {
  if (!el.linkedTrailerSelect) return;

  const usedTrailerIds = new Set(
    state.tractors
      .filter((t) => t.id !== editingId && t.trailerId)
      .map((t) => t.trailerId)
  );

  el.linkedTrailerSelect.innerHTML = `<option value="">— Nessun rimorchio —</option>`;

  state.trailers.forEach((tr) => {
    const isUsedElsewhere = usedTrailerIds.has(tr.id);
    if (isUsedElsewhere && tr.id !== currentTrailerId) return;

    const opt = document.createElement("option");
    opt.value = tr.id;
    opt.textContent = `${tr.plate} — ${tr.brand || "Rimorchio"}${tr.model ? ` (${tr.model})` : ""}`;
    if (tr.id === currentTrailerId) opt.selected = true;
    el.linkedTrailerSelect.appendChild(opt);
  });
}

function populateDriverVehicleOptions(currentVehicleId = "") {
  if (!el.driverVehicleSelect) return;

  const assignedVehicleIds = new Set(
    state.drivers
      .filter((d) => d.id !== editingId && d.vehicleId)
      .map((d) => d.vehicleId)
  );

  el.driverVehicleSelect.innerHTML = `<option value="">— Nessun camion assegnato —</option>`;

  state.tractors.forEach((tr) => {
    const isTakenByOther = assignedVehicleIds.has(tr.id);
    if (isTakenByOther && tr.id !== currentVehicleId) return;

    const opt = document.createElement("option");
    opt.value = tr.id;
    opt.textContent = `${tr.brand || "Trattore"} ${tr.model || ""} · ${tr.plate}`.replace(/\s+/g, " ").trim();
    if (tr.id === currentVehicleId) opt.selected = true;
    el.driverVehicleSelect.appendChild(opt);
  });
}

function openVehicleForm(item = null) {
  editingId = item ? item.id : null;
  const isTractor = activeTab === "tractors";

  el.formTitle.textContent = item
    ? `Modifica ${isTractor ? "trattore" : "rimorchio"}`
    : `Nuovo ${isTractor ? "trattore" : "rimorchio"}`;

  if (el.brandSelectField) el.brandSelectField.classList.toggle("hidden", !isTractor);
  if (el.brandTextField) el.brandTextField.classList.toggle("hidden", isTractor);
  if (el.linkedTrailerField) el.linkedTrailerField.classList.toggle("hidden", !isTractor);
  if (el.atpField) el.atpField.classList.toggle("hidden", isTractor);

  if (isTractor) {
    populateTrailerOptions(item?.trailerId || "");
    if (el.brandSelect) el.brandSelect.value = item?.brand || "DAF";
    if (el.brandTextInput) el.brandTextInput.value = "";
  } else {
    if (el.brandTextInput) el.brandTextInput.value = item?.brand || "";
    if (el.brandSelect) el.brandSelect.value = "DAF";
  }

  el.plateInput.value = item?.plate || "";
  el.modelInput.value = item?.model || "";
  if (el.yearInput) el.yearInput.value = item?.year || "";
  if (el.revisionInput) el.revisionInput.value = item?.revisionDate || "";
  if (el.atpInput) el.atpInput.value = item?.atpDate || "";
  el.statusInput.value = item?.status || "attivo";

  pendingPdf = {
    name: item?.pdfName || "",
    data: item?.pdfData || ""
  };
  if (el.pdfInput) el.pdfInput.value = "";
  if (el.currentPdfLabel) {
    el.currentPdfLabel.textContent = pendingPdf.name
      ? `Allegato attuale: ${pendingPdf.name}`
      : "Nessun PDF allegato";
  }

  el.driverForm.classList.add("hidden");
  el.fleetForm.classList.remove("hidden");
  el.plateInput.focus();
}

function openDriverForm(driver = null) {
  editingId = driver ? driver.id : null;
  el.driverFormTitle.textContent = driver ? "Modifica autista" : "Nuovo autista";

  el.driverFullNameInput.value = driver?.fullName || "";
  el.driverNicknameInput.value = driver?.nickname || "";
  el.driverPhoneInput.value = driver?.phone || "";
  el.driverNationalityInput.value = driver?.nationality || "";
  el.driverLicenseExpiryInput.value = driver?.licenseExpiry || "";
  el.driverCqcExpiryInput.value = driver?.cqcExpiry || "";

  populateDriverVehicleOptions(driver?.vehicleId || "");

  pendingPdf = {
    name: driver?.pdfName || "",
    data: driver?.pdfData || ""
  };
  if (el.driverPdfInput) el.driverPdfInput.value = "";
  if (el.driverCurrentPdfLabel) {
    el.driverCurrentPdfLabel.textContent = pendingPdf.name
      ? `Allegato attuale: ${pendingPdf.name}`
      : "Nessun PDF allegato";
  }

  el.fleetForm.classList.add("hidden");
  el.driverForm.classList.remove("hidden");
  el.driverFullNameInput.focus();
}

function closeForms() {
  editingId = null;
  pendingPdf = { name: "", data: "" };
  el.fleetForm.classList.add("hidden");
  el.driverForm.classList.add("hidden");
  el.fleetForm.reset();
  el.driverForm.reset();
  if (el.currentPdfLabel) el.currentPdfLabel.textContent = "Nessun PDF allegato";
  if (el.driverCurrentPdfLabel) el.driverCurrentPdfLabel.textContent = "Nessun PDF allegato";
}

function handlePdfChange(e, labelEl) {
  const file = e.target.files?.[0];
  if (!file) return;

  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    alert("Seleziona un file in formato PDF.");
    e.target.value = "";
    return;
  }

  if (file.size > MAX_PDF_BYTES) {
    alert("PDF troppo grande (consigliato sotto 1,5 MB per non riempire la memoria del browser).");
    e.target.value = "";
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    pendingPdf = {
      name: file.name,
      data: String(reader.result || "")
    };
    if (labelEl) {
      labelEl.textContent = `Pronto da salvare: ${file.name}`;
    }
  };
  reader.readAsDataURL(file);
}

if (el.pdfInput) {
  el.pdfInput.addEventListener("change", (e) => handlePdfChange(e, el.currentPdfLabel));
}
if (el.driverPdfInput) {
  el.driverPdfInput.addEventListener("change", (e) => handlePdfChange(e, el.driverCurrentPdfLabel));
}

el.fleetForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const plate = el.plateInput.value.trim().toUpperCase();
  if (!plate) return;

  const isTractor = activeTab === "tractors";
  const yearVal = el.yearInput && el.yearInput.value ? Number(el.yearInput.value) : null;
  const brandVal = isTractor
    ? (el.brandSelect ? el.brandSelect.value : "DAF")
    : ((el.brandTextInput && el.brandTextInput.value.trim()) || "Rimorchio");

  const record = {
    id: editingId || `${isTractor ? "t" : "r"}_${Date.now()}`,
    plate,
    brand: brandVal,
    model: el.modelInput.value.trim(),
    year: yearVal,
    revisionDate: el.revisionInput ? (el.revisionInput.value || "") : "",
    atpDate: isTractor ? "" : (el.atpInput ? (el.atpInput.value || "") : ""),
    status: el.statusInput.value,
    pdfName: pendingPdf.name || "",
    pdfData: pendingPdf.data || ""
  };

  if (isTractor) {
    record.trailerId = el.linkedTrailerSelect ? (el.linkedTrailerSelect.value || "") : "";
  }

  const list = isTractor ? state.tractors : state.trailers;
  if (editingId) {
    const idx = list.findIndex((x) => x.id === editingId);
    if (idx !== -1) list[idx] = record;
  } else {
    list.unshift(record);
  }

  saveState();
  closeForms();
  renderDatabase();
});

el.driverForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const fullName = el.driverFullNameInput.value.trim();
  if (!fullName) return;

  const record = {
    id: editingId || `d_${Date.now()}`,
    fullName,
    nickname: el.driverNicknameInput.value.trim(),
    phone: el.driverPhoneInput.value.trim(),
    nationality: el.driverNationalityInput.value.trim(),
    licenseExpiry: el.driverLicenseExpiryInput.value || "",
    cqcExpiry: el.driverCqcExpiryInput.value || "",
    vehicleId: el.driverVehicleSelect ? (el.driverVehicleSelect.value || "") : "",
    pdfName: pendingPdf.name || "",
    pdfData: pendingPdf.data || ""
  };

  if (editingId) {
    const idx = state.drivers.findIndex((d) => d.id === editingId);
    if (idx !== -1) state.drivers[idx] = record;
  } else {
    state.drivers.unshift(record);
  }

  saveState();
  closeForms();
  renderDatabase();
});

function deleteVehicleItem(id) {
  const isTractor = activeTab === "tractors";
  if (isTractor) {
    state.tractors = state.tractors.filter((x) => x.id !== id);
    state.drivers.forEach((d) => {
      if (d.vehicleId === id) d.vehicleId = "";
    });
  } else {
    state.trailers = state.trailers.filter((x) => x.id !== id);
    state.tractors.forEach((t) => {
      if (t.trailerId === id) t.trailerId = "";
    });
  }
  saveState();
  renderDatabase();
}

function deleteDriverItem(id) {
  state.drivers = state.drivers.filter((d) => d.id !== id);
  saveState();
  renderDatabase();
}

function getAssignedName(driver) {
  if (driver.nickname) return driver.nickname;
  return driver.fullName.split(/\s+/)[0] || driver.fullName;
}

function formatDateIT(isoDate) {
  if (!isoDate) return "—";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getDeadlineMeta(isoDate) {
  if (!isoDate) return { text: "", level: "" };
  const target = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return { text: "", level: "" };
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return { text: " (SCADUTA)", level: "expired" };
  if (diffDays <= 30) return { text: ` (tra ${diffDays} gg)`, level: "soon" };
  return { text: "", level: "" };
}

function updateToolbarForTab() {
  const isDriver = activeTab === "drivers";
  el.searchInput.placeholder = isDriver
    ? "Cerca per nome assegnato, nome completo, telefono, nazionalità o targa..."
    : "Cerca per targa, marca, modello o anno...";

  if (!el.sortSelect) return;
  if (isDriver) {
    el.sortSelect.innerHTML = `
      <option value="name_asc">Ordina per nome assegnato (A-Z)</option>
      <option value="license_asc">Patente: scadenza più vicina</option>
      <option value="cqc_asc">CQC: scadenza più vicina</option>
    `;
  } else {
    el.sortSelect.innerHTML = `
      <option value="plate_asc">Ordina per targa (A-Z)</option>
      <option value="year_asc">Età: più vecchi prima</option>
      <option value="year_desc">Età: più nuovi prima</option>
      <option value="rev_asc">Revisione: scadenza più vicina</option>
      <option value="atp_asc">ATP: scadenza più vicina</option>
    `;
  }
}

function sortVehicles(items, mode) {
  const copy = [...items];
  copy.sort((a, b) => {
    if (mode === "plate_asc") return a.plate.localeCompare(b.plate, "it");
    if (mode === "year_asc") return (a.year ?? 9999) - (b.year ?? 9999);
    if (mode === "year_desc") return (b.year ?? -1) - (a.year ?? -1);
    if (mode === "rev_asc") return (a.revisionDate || "9999-12-31").localeCompare(b.revisionDate || "9999-12-31");
    if (mode === "rev_desc") return (b.revisionDate || "0000-01-01").localeCompare(a.revisionDate || "0000-01-01");
    if (mode === "atp_asc") return (a.atpDate || "9999-12-31").localeCompare(b.atpDate || "9999-12-31");
    return 0;
  });
  return copy;
}

function sortDrivers(items, mode) {
  const copy = [...items];
  copy.sort((a, b) => {
    if (mode === "license_asc") {
      return (a.licenseExpiry || "9999-12-31").localeCompare(b.licenseExpiry || "9999-12-31");
    }
    if (mode === "cqc_asc") {
      return (a.cqcExpiry || "9999-12-31").localeCompare(b.cqcExpiry || "9999-12-31");
    }
    return getAssignedName(a).localeCompare(getAssignedName(b), "it");
  });
  return copy;
}

function renderDrivers(q) {
  const sortMode = el.sortSelect ? el.sortSelect.value : "name_asc";

  const filtered = state.drivers.filter((d) => {
    const vehicle = d.vehicleId ? state.tractors.find((t) => t.id === d.vehicleId) : null;
    const vText = vehicle ? `${vehicle.plate} ${vehicle.brand} ${vehicle.model}` : "";
    const hay = `${getAssignedName(d)} ${d.fullName} ${d.phone || ""} ${d.nationality || ""} ${vText}`.toLowerCase();
    return hay.includes(q);
  });

  const sorted = sortDrivers(filtered, sortMode);

  if (sorted.length === 0) {
    el.cardsList.innerHTML = `<div class="card meta-line">Nessun autista trovato.</div>`;
    return;
  }

  el.cardsList.innerHTML = "";
  sorted.forEach((driver) => {
    const assignedName = getAssignedName(driver);
    const vehicle = driver.vehicleId
      ? state.tractors.find((t) => t.id === driver.vehicleId)
      : null;

    const licMeta = getDeadlineMeta(driver.licenseExpiry);
    const cqcMeta = getDeadlineMeta(driver.cqcExpiry);
    const telHref = driver.phone ? `tel:${driver.phone.replace(/\s+/g, "")}` : "";

    const card = document.createElement("article");
    card.className = "vehicle-card";
    card.innerHTML = `
      <div class="vehicle-top">
        <div>
          <div class="brand-name">${assignedName}</div>
          <div class="model-name">${driver.fullName}${driver.nationality ? ` · ${driver.nationality}` : ""}</div>
        </div>

        <div class="vehicle-right">
          ${vehicle ? `
            <div class="license-plate" aria-label="Camion assegnato ${vehicle.plate}">
              <span class="plate-eu">I</span>
              <span class="plate-number">${vehicle.plate}</span>
            </div>
          ` : `
            <span class="status-pill status-fermo">Nessun camion</span>
          `}
        </div>
      </div>

      <div class="vehicle-details-grid">
        <div class="meta-line">
          Telefono: ${driver.phone
            ? `<a href="${telHref}"><strong>${driver.phone}</strong></a>`
            : `<strong>—</strong>`
          }
        </div>

        <div class="meta-line">
          Camion: <strong>${vehicle ? `${vehicle.brand || ""} ${vehicle.model || ""}`.trim() : "Non assegnato"}</strong>
        </div>

        <div class="meta-line deadline-${licMeta.level}">
          Patente: <strong>${formatDateIT(driver.licenseExpiry)}${licMeta.text}</strong>
        </div>

        <div class="meta-line deadline-${cqcMeta.level}">
          CQC: <strong>${formatDateIT(driver.cqcExpiry)}${cqcMeta.text}</strong>
        </div>

        <div class="meta-line">
          Documento PDF: ${driver.pdfData
            ? `<a href="${driver.pdfData}" download="${driver.pdfName || "documento-autista.pdf"}" target="_blank" rel="noopener"><strong>${driver.pdfName || "Apri PDF"}</strong></a>`
            : `<strong>Non caricato</strong>`
          }
        </div>
      </div>

      <div class="card-actions">
        <button class="btn btn-ghost" type="button" data-edit="${driver.id}">Modifica</button>
        <button class="btn btn-danger" type="button" data-del="${driver.id}">Elimina</button>
      </div>
    `;

    card.querySelector("[data-edit]").addEventListener("click", () => openDriverForm(driver));
    card.querySelector("[data-del]").addEventListener("click", () => deleteDriverItem(driver.id));
    el.cardsList.appendChild(card);
  });
}

function renderVehicles(q) {
  const isTractor = activeTab === "tractors";
  const source = isTractor ? state.tractors : state.trailers;

  const filtered = source.filter((item) => {
    const hay = `${item.plate} ${item.brand} ${item.model} ${item.year || ""} ${item.revisionDate || ""} ${item.atpDate || ""}`.toLowerCase();
    return hay.includes(q);
  });

  const sortMode = el.sortSelect ? el.sortSelect.value : "plate_asc";
  const sorted = sortVehicles(filtered, sortMode);

  if (sorted.length === 0) {
    el.cardsList.innerHTML = `<div class="card meta-line">Nessun ${isTractor ? "trattore" : "rimorchio"} trovato.</div>`;
    return;
  }

  el.cardsList.innerHTML = "";
  sorted.forEach((item) => {
    const logoSrc = isTractor
      ? (BRAND_LOGOS[item.brand] || BRAND_LOGOS["Altro"])
      : BRAND_LOGOS["Rimorchio"];

    const linkedTrailer = isTractor && item.trailerId
      ? state.trailers.find((t) => t.id === item.trailerId)
      : null;

    const assignedDriver = isTractor
      ? state.drivers.find((d) => d.vehicleId === item.id)
      : null;

    const revMeta = getDeadlineMeta(item.revisionDate);
    const atpMeta = !isTractor ? getDeadlineMeta(item.atpDate) : { text: "", level: "" };

    const card = document.createElement("article");
    card.className = "vehicle-card";
    card.innerHTML = `
      <div class="vehicle-top">
        <div class="brand-box">
          <img src="${logoSrc}" alt="${item.brand}" class="brand-logo" />
          <div>
            <div class="brand-name">${item.brand || "—"}</div>
            <div class="model-name">${item.model || "—"}</div>
          </div>
        </div>

        <div class="vehicle-right">
          <div class="license-plate" aria-label="Targa ${item.plate}">
            <span class="plate-eu">I</span>
            <span class="plate-number">${item.plate}</span>
          </div>
          <span class="status-pill status-${item.status}">
            ${item.status === "attivo" ? "Operativo" : item.status === "fermo" ? "Fermo" : "In officina"}
          </span>
        </div>
      </div>

      <div class="vehicle-details-grid">
        <div class="meta-line">Anno: <strong>${item.year || "—"}</strong></div>
        <div class="meta-line deadline-${revMeta.level}">
          Revisione: <strong>${formatDateIT(item.revisionDate)}${revMeta.text}</strong>
        </div>

        ${!isTractor ? `
          <div class="meta-line deadline-${atpMeta.level}">
            ATP: <strong>${formatDateIT(item.atpDate)}${atpMeta.text}</strong>
          </div>
        ` : ""}

        ${isTractor ? `
          <div class="meta-line">
            Rimorchio: <strong>${linkedTrailer ? `${linkedTrailer.plate} — ${linkedTrailer.brand}` : "Non agganciato"}</strong>
          </div>
          <div class="meta-line">
            Autista: <strong>${assignedDriver ? getAssignedName(assignedDriver) : "Non assegnato"}</strong>
          </div>
        ` : ""}

        <div class="meta-line">
          Libretto PDF: ${item.pdfData
            ? `<a href="${item.pdfData}" download="${item.pdfName || "libretto.pdf"}" target="_blank" rel="noopener"><strong>${item.pdfName || "Apri PDF"}</strong></a>`
            : `<strong>Non caricato</strong>`
          }
        </div>
      </div>

      <div class="card-actions">
        <button class="btn btn-ghost" type="button" data-edit="${item.id}">Modifica</button>
        <button class="btn btn-danger" type="button" data-del="${item.id}">Elimina</button>
      </div>
    `;

    card.querySelector("[data-edit]").addEventListener("click", () => openVehicleForm(item));
    card.querySelector("[data-del]").addEventListener("click", () => deleteVehicleItem(item.id));
    el.cardsList.appendChild(card);
  });
}

function renderDatabase() {
  updateCounters();
  const q = el.searchInput.value.trim().toLowerCase();
  if (activeTab === "drivers") {
    renderDrivers(q);
  } else {
    renderVehicles(q);
  }
}

/* ==================== EVENTI GLOBALI ==================== */

el.btnSwitchMode.addEventListener("click", () => {
  switchView(currentView === "trips" ? "database" : "trips");
});

el.btnPrevDay.addEventListener("click", () => {
  selectedDate = shiftISO(selectedDate, -1);
  renderTrips();
});

el.btnToday.addEventListener("click", () => {
  selectedDate = getTodayISO();
  renderTrips();
});

el.btnNextDay.addEventListener("click", () => {
  selectedDate = shiftISO(selectedDate, 1);
  renderTrips();
});

el.tripDateInput?.addEventListener("change", (e) => {
  if (e.target.value) {
    selectedDate = e.target.value;
    renderTrips();
  }
});

el.tripSearchInput.addEventListener("input", renderTrips);

document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeTab = btn.dataset.tab;
    closeForms();
    updateToolbarForTab();
    renderDatabase();
  });
});

el.btnToggleForm.addEventListener("click", () => {
  const targetForm = activeTab === "drivers" ? el.driverForm : el.fleetForm;
  const isOpen = !targetForm.classList.contains("hidden");
  closeForms();
  if (!isOpen) {
    if (activeTab === "drivers") openDriverForm();
    else openVehicleForm();
  }
});

el.btnCancelForm.addEventListener("click", closeForms);
el.btnCancelDriverForm.addEventListener("click", closeForms);
el.searchInput.addEventListener("input", renderDatabase);
if (el.sortSelect) el.sortSelect.addEventListener("change", renderDatabase);

el.btnExport.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `flotta-v3-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

el.importFile.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed.tractors) && Array.isArray(parsed.trailers)) {
      state = {
        tractors: parsed.tractors,
        trailers: parsed.trailers,
        drivers: Array.isArray(parsed.drivers) ? parsed.drivers : [],
        tripsByDate: parsed.tripsByDate && typeof parsed.tripsByDate === "object" ? parsed.tripsByDate : {},
        restByDriver: parsed.restByDriver && typeof parsed.restByDriver === "object" ? parsed.restByDriver : {}
      };
      saveState();
      if (currentView === "trips") renderTrips();
      else renderDatabase();
    } else {
      alert("JSON non valido: mancano i campi tractors/trailers.");
    }
  } catch {
    alert("File JSON non valido.");
  }
  e.target.value = "";
});

updateCounters();
switchView("trips");