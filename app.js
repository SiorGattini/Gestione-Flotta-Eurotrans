const STORAGE_KEY = "sior_fleet_v2";
const MAX_PDF_BYTES = 1.5 * 1024 * 1024;
const DEFAULT_MULTI_STOP_FEE = 22;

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

const defaultRates = [
  { id: "rt_pam", type: "both", name: "Pam Pontedera", zone: "Valdera", price: 639, driverPay: 45, extraFee: 22 },
  { id: "rt_conad_m", type: "both", name: "Conad Montopoli", zone: "Valdera", price: 639, driverPay: 45, extraFee: 22 },
  { id: "rt_coop_r", type: "both", name: "Coop Reggio", zone: "Emilia", price: 414, driverPay: 30, extraFee: 22 },
  { id: "rt_coferasta", type: "ritiro", name: "Coferasta + Salvi", zone: "Veneto", price: 142, driverPay: 15, extraFee: 22 }
];

const defaultData = {
  tractors: [
    {
      id: "t1",
      plate: "FV963FJ",
      brand: "DAF",
      model: "XF 480",
      year: 2021,
      revisionMonth: "2026-09",
      revisionBooked: false,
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
      revisionMonth: "2026-07",
      revisionBooked: true,
      atpDate: "2027-05-10",
      status: "attivo",
      pdfName: "",
      pdfData: ""
    }
  ],
  drivers: [],
  rates: structuredClone(defaultRates),
  dailySheets: {},
  attendanceByDate: {},
  monthlyNotes: {},
  restByDriver: {}
};

let state = loadState();
let currentView = "trips"; // "trips" | "rates" | "monthly" | "database"
let activeTab = "tractors";
let editingId = null;
let editingRateId = null;
let pendingPdf = { name: "", data: "" };
let selectedDate = getTodayISO();
let selectedMonth = selectedDate.slice(0, 7);

const el = {
  tripsView: document.getElementById("tripsView"),
  ratesView: document.getElementById("ratesView"),
  monthlyView: document.getElementById("monthlyView"),
  databaseView: document.getElementById("databaseView"),
  rateSuggestionsList: document.getElementById("rateSuggestionsList"),
  // Viaggi & Ritiri
  btnPrevDay: document.getElementById("btnPrevDay"),
  btnToday: document.getElementById("btnToday"),
  btnNextDay: document.getElementById("btnNextDay"),
  selectedDateLabel: document.getElementById("selectedDateLabel"),
  tripDateInput: document.getElementById("tripDateInput"),
  btnToggleRestDrawer: document.getElementById("btnToggleRestDrawer"),
  btnToggleLeaveBar: document.getElementById("btnToggleLeaveBar"),
  dayLeavePanel: document.getElementById("dayLeavePanel"),
  dayLeaveChips: document.getElementById("dayLeaveChips"),
  weeklyRestPanel: document.getElementById("weeklyRestPanel"),
  restCalculatorsList: document.getElementById("restCalculatorsList"),
  ritiriDateBadge: document.getElementById("ritiriDateBadge"),
  viaggiDateBadge: document.getElementById("viaggiDateBadge"),
  totalRitiriAmount: document.getElementById("totalRitiriAmount"),
  totalViaggiAmount: document.getElementById("totalViaggiAmount"),
  grandTotalViaggi: document.getElementById("grandTotalViaggi"),
  grandTotalAutisti: document.getElementById("grandTotalAutisti"),
  btnAddRitiro: document.getElementById("btnAddRitiro"),
  btnAddViaggio: document.getElementById("btnAddViaggio"),
  ritiriTableBody: document.getElementById("ritiriTableBody"),
  viaggiTableBody: document.getElementById("viaggiTableBody"),
  // Tariffe
  rateForm: document.getElementById("rateForm"),
  rateTypeInput: document.getElementById("rateTypeInput"),
  rateNameInput: document.getElementById("rateNameInput"),
  rateZoneInput: document.getElementById("rateZoneInput"),
  ratePriceInput: document.getElementById("ratePriceInput"),
  rateDriverPayInput: document.getElementById("rateDriverPayInput"),
  rateExtraStopInput: document.getElementById("rateExtraStopInput"),
  btnResetRateForm: document.getElementById("btnResetRateForm"),
  rateSearchInput: document.getElementById("rateSearchInput"),
  ratesTableBody: document.getElementById("ratesTableBody"),
  // Mensile
  monthPickerInput: document.getElementById("monthPickerInput"),
  monthlySummaryBody: document.getElementById("monthlySummaryBody"),
  attendanceMatrixTable: document.getElementById("attendanceMatrixTable"),
  // Database
  cardsList: document.getElementById("cardsList"),
  searchInput: document.getElementById("searchInput"),
  statusFilterSelect: document.getElementById("statusFilterSelect"),
  sortSelect: document.getElementById("sortSelect"),
  btnToggleForm: document.getElementById("btnToggleForm"),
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
  revisionMonthInput: document.getElementById("revisionMonthInput"),
  revisionBookedInput: document.getElementById("revisionBookedInput"),
  atpField: document.getElementById("atpField"),
  atpInput: document.getElementById("atpInput"),
  statusInput: document.getElementById("statusInput"),
  linkedTrailerField: document.getElementById("linkedTrailerField"),
  linkedTrailerSelect: document.getElementById("linkedTrailerSelect"),
  pdfInput: document.getElementById("pdfInput"),
  currentPdfLabel: document.getElementById("currentPdfLabel"),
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
  countTractors: document.getElementById("countTractors"),
  countTrailers: document.getElementById("countTrailers"),
  countDrivers: document.getElementById("countDrivers"),
  btnExport: document.getElementById("btnExport"),
  importFile: document.getElementById("importFile")
};

function getTodayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function shiftISO(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function formatDateHumanIT(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const formatted = dt.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function formatShortBadgeIT(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday = dt.toLocaleDateString("it-IT", { weekday: "long" });
  return `${String(d).padStart(2, "0")}-${dt.toLocaleDateString("it-IT", { month: "short" })} · ${weekday.charAt(0).toUpperCase() + weekday.slice(1)}`;
}

function formatEuro(num) {
  return (Number(num) || 0).toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

function normalizeMonthValue(item) {
  if (item.revisionMonth) return item.revisionMonth;
  if (item.revisionDate && item.revisionDate.length >= 7) return item.revisionDate.slice(0, 7);
  return "";
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultData);
    const parsed = JSON.parse(raw);

    const tractors = (Array.isArray(parsed.tractors) ? parsed.tractors : []).map((t) => ({
      ...t,
      revisionMonth: normalizeMonthValue(t),
      revisionBooked: Boolean(t.revisionBooked)
    }));
    const trailers = (Array.isArray(parsed.trailers) ? parsed.trailers : []).map((r) => ({
      ...r,
      revisionMonth: normalizeMonthValue(r),
      revisionBooked: Boolean(r.revisionBooked)
    }));

    return {
      tractors,
      trailers,
      drivers: Array.isArray(parsed.drivers) ? parsed.drivers : [],
      rates: Array.isArray(parsed.rates) && parsed.rates.length ? parsed.rates : structuredClone(defaultRates),
      dailySheets: parsed.dailySheets && typeof parsed.dailySheets === "object" ? parsed.dailySheets : {},
      attendanceByDate: parsed.attendanceByDate && typeof parsed.attendanceByDate === "object" ? parsed.attendanceByDate : {},
      monthlyNotes: parsed.monthlyNotes && typeof parsed.monthlyNotes === "object" ? parsed.monthlyNotes : {},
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
  if (el.countTractors) el.countTractors.textContent = state.tractors.length;
  if (el.countTrailers) el.countTrailers.textContent = state.trailers.length;
  if (el.countDrivers) el.countDrivers.textContent = state.drivers.length;
}

function escapeAttr(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function getAssignedName(driver) {
  if (driver.nickname) return driver.nickname;
  return driver.fullName.split(/\s+/)[0] || driver.fullName;
}

function syncRateSuggestionsDatalist() {
  if (!el.rateSuggestionsList) return;
  el.rateSuggestionsList.innerHTML = state.rates
    .map((r) => `<option value="${escapeAttr(r.name)}"></option>`)
    .join("");
}

function findRateByName(name) {
  const clean = String(name || "").trim().toLowerCase();
  if (!clean) return null;
  return (
    state.rates.find((r) => r.name.toLowerCase() === clean) ||
    state.rates.find((r) => r.name.toLowerCase().includes(clean)) ||
    null
  );
}

function switchView(view) {
  currentView = view;
  document.querySelectorAll(".nav-pill").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === view);
  });

  el.tripsView.classList.toggle("hidden", view !== "trips");
  el.ratesView.classList.toggle("hidden", view !== "rates");
  el.monthlyView.classList.toggle("hidden", view !== "monthly");
  el.databaseView.classList.toggle("hidden", view !== "database");

  syncRateSuggestionsDatalist();

  if (view === "trips") renderTripsSheet();
  else if (view === "rates") renderRatesView();
  else if (view === "monthly") {
    selectedMonth = selectedDate.slice(0, 7);
    renderMonthlyView();
  } else {
    closeForms();
    updateToolbarForTab();
    renderDatabase();
  }
}

/* ==================== VIAGGI & RITIRI MULTIPLI SU UNA RIGA ==================== */

function getDaySheet(dateISO) {
  if (!state.dailySheets[dateISO]) state.dailySheets[dateISO] = { ritiri: [], viaggi: [] };
  if (!Array.isArray(state.dailySheets[dateISO].ritiri)) state.dailySheets[dateISO].ritiri = [];
  if (!Array.isArray(state.dailySheets[dateISO].viaggi)) state.dailySheets[dateISO].viaggi = [];
  return state.dailySheets[dateISO];
}

function normalizeRowStops(row) {
  if (!Array.isArray(row.stopsList) || row.stopsList.length === 0) {
    const legacyName = row.route || "";
    const matched = findRateByName(legacyName);
    row.stopsList = [
      {
        name: legacyName,
        price: matched ? Number(matched.price) || 0 : (parseFloat(row.tripPrice) || 0),
        driverPay: matched ? Number(matched.driverPay) || 0 : (parseFloat(row.driverPay) || 0),
        zone: matched?.zone || "",
        extraFee: matched ? (Number(matched.extraFee) || DEFAULT_MULTI_STOP_FEE) : DEFAULT_MULTI_STOP_FEE
      }
    ];
  }
  if (typeof row.manualPriceOverride !== "boolean") row.manualPriceOverride = false;
  if (typeof row.manualPayOverride !== "boolean") row.manualPayOverride = false;
  if (typeof row.nearbyMulti !== "boolean") row.nearbyMulti = true;
  if (row.extraFee === undefined || row.extraFee === null || row.extraFee === "") {
    row.extraFee = DEFAULT_MULTI_STOP_FEE;
  }
}

function computeRowAutoTotals(row) {
  normalizeRowStops(row);
  const validStops = row.stopsList.filter((s) => String(s.name || "").trim() !== "");
  if (validStops.length === 0) {
    return {
      autoTripPrice: parseFloat(row.tripPrice) || 0,
      autoDriverPay: parseFloat(row.driverPay) || 0,
      ruleLabel: "Inserisci voce o prezzo"
    };
  }

  const prices = validStops.map((s) => Number(s.price) || 0);
  const maxPrice = Math.max(...prices);
  const sumPrices = prices.reduce((a, b) => a + b, 0);
  const extraFee = Number(row.extraFee) || DEFAULT_MULTI_STOP_FEE;

  let autoTripPrice = maxPrice;
  let ruleLabel = `Base ${formatEuro(maxPrice)}`;

  if (validStops.length > 1) {
    if (row.nearbyMulti) {
      autoTripPrice = maxPrice + extraFee;
      ruleLabel = `Multi vicini: max ${formatEuro(maxPrice)} + ${formatEuro(extraFee)}`;
    } else {
      autoTripPrice = sumPrices;
      ruleLabel = `Somma tratte: ${formatEuro(sumPrices)}`;
    }
  }

  const autoDriverPay = Math.max(...validStops.map((s) => Number(s.driverPay) || 0));
  return { autoTripPrice, autoDriverPay, ruleLabel };
}

function getEffectiveTripPrice(row) {
  normalizeRowStops(row);
  if (row.manualPriceOverride) return parseFloat(row.tripPrice) || 0;
  return computeRowAutoTotals(row).autoTripPrice;
}

function getEffectiveDriverPay(row) {
  normalizeRowStops(row);
  if (row.manualPayOverride) return parseFloat(row.driverPay) || 0;
  return computeRowAutoTotals(row).autoDriverPay;
}

function getAttendanceCode(dateISO, driverId) {
  return state.attendanceByDate[dateISO]?.[driverId] || "";
}

function setAttendanceCode(dateISO, driverId, code) {
  if (!state.attendanceByDate[dateISO]) state.attendanceByDate[dateISO] = {};
  if (!code) delete state.attendanceByDate[dateISO][driverId];
  else state.attendanceByDate[dateISO][driverId] = code;
  saveState(false);
}

function addSheetRow(type) {
  const sheet = getDaySheet(selectedDate);
  const sortedDrivers = [...state.drivers].sort((a, b) =>
    getAssignedName(a).localeCompare(getAssignedName(b), "it")
  );
  const usedIds = new Set(sheet[type].map((r) => r.driverId));
  const candidate =
    sortedDrivers.find((d) => getAttendanceCode(selectedDate, d.id) !== "F" && !usedIds.has(d.id)) ||
    sortedDrivers.find((d) => getAttendanceCode(selectedDate, d.id) !== "F") ||
    null;

  sheet[type].push({
    id: `${type === "ritiri" ? "rit" : "via"}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    driverId: candidate ? candidate.id : "",
    vehicleId: candidate ? (candidate.vehicleId || "") : "",
    stopsList: [{ name: "", price: 0, driverPay: 0, zone: "", extraFee: DEFAULT_MULTI_STOP_FEE }],
    nearbyMulti: true,
    extraFee: DEFAULT_MULTI_STOP_FEE,
    manualPriceOverride: false,
    manualPayOverride: false,
    note: "",
    stops: "1",
    tripPrice: "",
    driverPay: "",
    confirmed: false
  });
  saveState(false);
  renderTripsSheet();
}

function renderLeaveChips() {
  const sortedDrivers = [...state.drivers].sort((a, b) =>
    getAssignedName(a).localeCompare(getAssignedName(b), "it")
  );
  if (sortedDrivers.length === 0) {
    el.dayLeaveChips.innerHTML = `<span class="hint-text">Nessun autista nel database.</span>`;
    return;
  }
  el.dayLeaveChips.innerHTML = "";
  sortedDrivers.forEach((d) => {
    const isLeave = getAttendanceCode(selectedDate, d.id) === "F";
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `leave-chip ${isLeave ? "active" : ""}`;
    chip.textContent = isLeave ? `${getAssignedName(d)} — FERIE (F)` : getAssignedName(d);
    chip.addEventListener("click", () => {
      setAttendanceCode(selectedDate, d.id, isLeave ? "" : "F");
      renderTripsSheet();
    });
    el.dayLeaveChips.appendChild(chip);
  });
}

function buildMapsUrlForStops(stopsList) {
  const names = (stopsList || []).map((s) => String(s.name || "").trim()).filter(Boolean);
  if (names.length === 0) return "";
  const query = names.join(" to ");
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(names[names.length - 1])}&waypoints=${encodeURIComponent(names.slice(0, -1).join("|"))}`;
}

function renderRowsTable(type, tbodyEl) {
  const sheet = getDaySheet(selectedDate);
  const rows = sheet[type];
  const sortedDrivers = [...state.drivers].sort((a, b) =>
    getAssignedName(a).localeCompare(getAssignedName(b), "it")
  );

  if (rows.length === 0) {
    tbodyEl.innerHTML = `
      <tr>
        <td colspan="9" class="empty-row-cell">
          Nessuna riga inserita per oggi. Clicca <strong>+ Riga ${type === "ritiri" ? "Ritiro" : "Viaggio"}</strong> per iniziare.
        </td>
      </tr>
    `;
    return;
  }

  tbodyEl.innerHTML = "";
  rows.forEach((row) => {
    normalizeRowStops(row);
    const calc = computeRowAutoTotals(row);
    const shownTripPrice = getEffectiveTripPrice(row);
    const shownDriverPay = getEffectiveDriverPay(row);
    const mapsUrl = buildMapsUrlForStops(row.stopsList);

    const tr = document.createElement("tr");
    if (type === "ritiri") tr.classList.add("row-ritiro");
    if (row.confirmed) tr.classList.add("row-confirmed");

    let driverOpts = `<option value="">— Autista —</option>`;
    sortedDrivers.forEach((d) => {
      const isLeave = getAttendanceCode(selectedDate, d.id) === "F";
      if (isLeave && d.id !== row.driverId) return;
      driverOpts += `<option value="${d.id}" ${d.id === row.driverId ? "selected" : ""}>${escapeAttr(getAssignedName(d))}</option>`;
    });

    let vehicleOpts = `<option value="">— Mezzo —</option>`;
    state.tractors.forEach((t) => {
      const statusTag = t.status !== "attivo" ? ` [${t.status.toUpperCase()}]` : "";
      vehicleOpts += `<option value="${t.id}" ${t.id === row.vehicleId ? "selected" : ""}>${escapeAttr(t.plate)} · ${escapeAttr(t.brand || "")}${statusTag}</option>`;
    });

    const stopsHtml = row.stopsList
      .map(
        (stop, idx) => `
        <div class="multi-stop-item">
          <input
            type="text"
            list="rateSuggestionsList"
            class="cell-input stop-name-input ${type === "ritiri" ? "text-ritiro" : ""}"
            data-stop-name="${idx}"
            placeholder="${idx === 0 ? "Scrivi o scegli (es. Pam Pontedera)..." : "Aggiungi tappa (es. Conad Montopoli)..."}"
            value="${escapeAttr(stop.name)}"
          />
          <input
            type="number"
            step="0.01"
            class="cell-input stop-price-input"
            data-stop-price="${idx}"
            title="Tariffa singola voce (€)"
            placeholder="€"
            value="${stop.price ? escapeAttr(stop.price) : ""}"
          />
          ${row.stopsList.length > 1
            ? `<button type="button" class="stop-rm-btn" data-rm-stop="${idx}" title="Rimuovi tappa">−</button>`
            : ""
          }
        </div>
      `
      )
      .join("");

    tr.innerHTML = `
      <td><select class="cell-select" data-col="driverId">${driverOpts}</select></td>
      <td><select class="cell-select cell-plate" data-col="vehicleId">${vehicleOpts}</select></td>
      <td>
        <div class="multi-stops-stack">${stopsHtml}</div>
        <div class="multi-stops-footer">
          <button type="button" class="mini-link-btn" data-add-stop>+ Tappa</button>
          <button type="button" class="mini-link-btn mini-save-btn" data-save-rate title="Salva questa combinazione e prezzo nel listino tariffe">Salva in listino</button>
          <label class="mini-check" title="Se attivo calcola base max + supplemento (es. 22 €) per tappe vicine">
            <input type="checkbox" data-nearby-multi ${row.nearbyMulti ? "checked" : ""} />
            <span>Vicini (+</span>
            <input type="number" step="0.01" class="mini-fee-input" data-extra-fee value="${escapeAttr(row.extraFee)}" />
            <span>€)</span>
          </label>
          ${mapsUrl ? `<a class="mini-maps-link" href="${mapsUrl}" target="_blank" rel="noopener">Maps</a>` : ""}
        </div>
        <div class="rule-hint">${escapeAttr(calc.ruleLabel)}</div>
      </td>
      <td>
        <input type="text" class="cell-input cell-note-red" data-col="note" placeholder="Note extra..." value="${escapeAttr(row.note)}" />
      </td>
      <td>
        <input type="text" class="cell-input cell-center" data-col="stops" value="${escapeAttr(row.stops || String(row.stopsList.length))}" />
      </td>
      <td>
        <input type="number" step="0.01" class="cell-input cell-num ${row.manualPriceOverride ? "is-manual" : ""}" data-col="tripPrice" value="${shownTripPrice ? shownTripPrice : ""}" placeholder="0,00" />
        ${row.manualPriceOverride ? `<button type="button" class="mini-reset-btn" data-reset-price title="Torna a calcolo automatico">Auto</button>` : ""}
      </td>
      <td>
        <input type="number" step="0.01" class="cell-input cell-num ${row.manualPayOverride ? "is-manual" : ""}" data-col="driverPay" value="${shownDriverPay ? shownDriverPay : ""}" placeholder="0,00" />
        ${row.manualPayOverride ? `<button type="button" class="mini-reset-btn" data-reset-pay title="Torna a calcolo automatico">Auto</button>` : ""}
      </td>
      <td style="text-align:center;">
        <button type="button" class="ok-toggle-btn ${row.confirmed ? "is-ok" : ""}" data-action="toggle-ok">
          ${row.confirmed ? "OK" : "—"}
        </button>
      </td>
      <td style="text-align:center;">
        <button type="button" class="row-del-btn" data-action="delete" title="Elimina riga">✕</button>
      </td>
    `;
    tr.querySelector("[data-save-rate]").addEventListener("click", () => {
      const combinedName = row.stopsList
        .map((s) => String(s.name || "").trim())
        .filter(Boolean)
        .join(" + ");

      if (!combinedName) {
        alert("Scrivi prima almeno una tappa (es. Conad + Pam).");
        return;
      }

      const finalPrice = getEffectiveTripPrice(row);
      const finalPay = getEffectiveDriverPay(row);
      const firstZone = row.stopsList.find((s) => s.zone)?.zone || "";
      const rateType = type === "ritiri" ? "ritiro" : "viaggio";

      quickSaveRateFromRow(
        combinedName,
        finalPrice,
        finalPay,
        firstZone,
        row.extraFee ?? DEFAULT_MULTI_STOP_FEE,
        rateType
      );

      alert(`Salvato in listino: "${combinedName}" — Viaggio ${formatEuro(finalPrice)} · Autista ${formatEuro(finalPay)}`);
    });

    tr.querySelector('[data-col="driverId"]').addEventListener("change", (e) => {
      row.driverId = e.target.value;
      const drv = state.drivers.find((d) => d.id === row.driverId);
      if (drv && drv.vehicleId) row.vehicleId = drv.vehicleId;
      saveState(false);
      renderTripsSheet();
    });

    tr.querySelector('[data-col="vehicleId"]').addEventListener("change", (e) => {
      row.vehicleId = e.target.value;
      saveState(false);
    });

    // Autocompletamento / lookup tariffe su ogni tappa
    tr.querySelectorAll("[data-stop-name]").forEach((inp) => {
      const idx = Number(inp.dataset.stopName);
      const applyMatch = () => {
        const val = inp.value;
        row.stopsList[idx].name = val;
        const matched = findRateByName(val);
        if (matched && matched.name.toLowerCase() === val.trim().toLowerCase()) {
          row.stopsList[idx].price = Number(matched.price) || 0;
          row.stopsList[idx].driverPay = Number(matched.driverPay) || 0;
          row.stopsList[idx].zone = matched.zone || "";
          row.extraFee = Number(matched.extraFee) || DEFAULT_MULTI_STOP_FEE;
          row.manualPriceOverride = false;
          row.manualPayOverride = false;
          saveState(false);
          renderTripsSheet();
        } else {
          saveState(false);
        }
      };
      inp.addEventListener("change", applyMatch);
      inp.addEventListener("input", () => {
        row.stopsList[idx].name = inp.value;
        saveState(false);
      });
    });

    tr.querySelectorAll("[data-stop-price]").forEach((inp) => {
      const idx = Number(inp.dataset.stopPrice);
      inp.addEventListener("input", () => {
        row.stopsList[idx].price = parseFloat(inp.value) || 0;
        row.manualPriceOverride = false;
        saveState(false);
        renderTripsSheet();
      });
    });

    tr.querySelector("[data-add-stop]").addEventListener("click", () => {
      row.stopsList.push({ name: "", price: 0, driverPay: 0, zone: "", extraFee: row.extraFee || DEFAULT_MULTI_STOP_FEE });
      row.stops = String(row.stopsList.length);
      saveState(false);
      renderTripsSheet();
    });

    tr.querySelectorAll("[data-rm-stop]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.rmStop);
        row.stopsList.splice(idx, 1);
        row.stops = String(row.stopsList.length);
        saveState(false);
        renderTripsSheet();
      });
    });

    tr.querySelector("[data-nearby-multi]").addEventListener("change", (e) => {
      row.nearbyMulti = e.target.checked;
      row.manualPriceOverride = false;
      saveState(false);
      renderTripsSheet();
    });

    tr.querySelector("[data-extra-fee]").addEventListener("change", (e) => {
      row.extraFee = parseFloat(e.target.value) || 0;
      row.manualPriceOverride = false;
      saveState(false);
      renderTripsSheet();
    });

    tr.querySelector('[data-col="note"]').addEventListener("input", (e) => {
      row.note = e.target.value;
      saveState(false);
    });

    tr.querySelector('[data-col="stops"]').addEventListener("input", (e) => {
      row.stops = e.target.value;
      saveState(false);
    });

    // Sovrascrittura manuale prezzo viaggio / compenso autista
    tr.querySelector('[data-col="tripPrice"]').addEventListener("input", (e) => {
      row.tripPrice = e.target.value;
      row.manualPriceOverride = true;
      saveState(false);
      updateDailyTotals();
    });

    tr.querySelector('[data-col="driverPay"]').addEventListener("input", (e) => {
      row.driverPay = e.target.value;
      row.manualPayOverride = true;
      saveState(false);
      updateDailyTotals();
    });

    tr.querySelector("[data-reset-price]")?.addEventListener("click", () => {
      row.manualPriceOverride = false;
      row.tripPrice = "";
      saveState(false);
      renderTripsSheet();
    });

    tr.querySelector("[data-reset-pay]")?.addEventListener("click", () => {
      row.manualPayOverride = false;
      row.driverPay = "";
      saveState(false);
      renderTripsSheet();
    });

    tr.querySelector('[data-action="toggle-ok"]').addEventListener("click", () => {
      row.confirmed = !row.confirmed;
      saveState(false);
      renderTripsSheet();
    });

    tr.querySelector('[data-action="delete"]').addEventListener("click", () => {
      sheet[type] = sheet[type].filter((r) => r.id !== row.id);
      saveState(false);
      renderTripsSheet();
    });

    tbodyEl.appendChild(tr);
  });
}

function updateDailyTotals() {
  const sheet = getDaySheet(selectedDate);
  const sumTrip = (arr) => arr.reduce((acc, r) => acc + getEffectiveTripPrice(r), 0);
  const sumPay = (arr) => arr.reduce((acc, r) => acc + getEffectiveDriverPay(r), 0);

  const ritiriTotal = sumTrip(sheet.ritiri);
  const viaggiTotal = sumTrip(sheet.viaggi);
  const autistiTotal = sumPay(sheet.ritiri) + sumPay(sheet.viaggi);

  el.totalRitiriAmount.textContent = formatEuro(ritiriTotal);
  el.totalViaggiAmount.textContent = formatEuro(viaggiTotal);
  el.grandTotalViaggi.textContent = formatEuro(ritiriTotal + viaggiTotal);
  el.grandTotalAutisti.textContent = formatEuro(autistiTotal);
}

/* ==================== DATABASE TARIFFE (AGGiornato con aggiunta rapida) ==================== */

function quickSaveRateFromRow(name, price = 0, driverPay = 0, zone = "", extraFee = DEFAULT_MULTI_STOP_FEE, type = "both") {
  const cleanName = String(name || "").trim();
  if (!cleanName) return null;

  const existingIdx = state.rates.findIndex((r) => r.name.toLowerCase() === cleanName.toLowerCase());
  const record = {
    id: existingIdx !== -1 ? state.rates[existingIdx].id : `rt_${Date.now()}`,
    type,
    name: cleanName,
    zone: String(zone || "").trim(),
    price: parseFloat(price) || 0,
    driverPay: parseFloat(driverPay) || 0,
    extraFee: parseFloat(extraFee) || 0
  };

  if (existingIdx !== -1) state.rates[existingIdx] = record;
  else state.rates.unshift(record);

  saveState(false);
  syncRateSuggestionsDatalist();
  return record;
}

function renderRatesView() {
  syncRateSuggestionsDatalist();
  const q = (el.rateSearchInput?.value || "").trim().toLowerCase();
  const filtered = state.rates.filter((r) =>
    `${r.name} ${r.zone || ""} ${r.type || ""}`.toLowerCase().includes(q)
  );

  if (filtered.length === 0) {
    el.ratesTableBody.innerHTML = `<tr><td colspan="7" class="empty-row-cell">Nessuna tariffa trovata. Compila il modulo qui sopra per aggiungerne una.</td></tr>`;
    return;
  }

  el.ratesTableBody.innerHTML = "";
  filtered.forEach((r) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeAttr(r.type || "both")}</td>
      <td><strong>${escapeAttr(r.name)}</strong></td>
      <td>${escapeAttr(r.zone || "—")}</td>
      <td style="text-align:right; font-weight:700;">${formatEuro(r.price)}</td>
      <td style="text-align:right;">${formatEuro(r.driverPay)}</td>
      <td style="text-align:right;">${formatEuro(r.extraFee ?? DEFAULT_MULTI_STOP_FEE)}</td>
      <td style="text-align:center;">
        <button type="button" class="btn btn-sm btn-ghost" data-edit-rate="${r.id}">Mod.</button>
        <button type="button" class="row-del-btn" data-del-rate="${r.id}">✕</button>
      </td>
    `;
    tr.querySelector("[data-edit-rate]").addEventListener("click", () => {
      editingRateId = r.id;
      el.rateTypeInput.value = r.type || "both";
      el.rateNameInput.value = r.name;
      el.rateZoneInput.value = r.zone || "";
      el.ratePriceInput.value = r.price;
      el.rateDriverPayInput.value = r.driverPay || "";
      el.rateExtraStopInput.value = r.extraFee ?? DEFAULT_MULTI_STOP_FEE;
      el.rateNameInput.focus();
    });
    tr.querySelector("[data-del-rate]").addEventListener("click", () => {
      state.rates = state.rates.filter((x) => x.id !== r.id);
      saveState(false);
      renderRatesView();
    });
    el.ratesTableBody.appendChild(tr);
  });
}

el.rateForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = el.rateNameInput.value.trim();
  if (!name) return;

  quickSaveRateFromRow(
    name,
    el.ratePriceInput.value,
    el.rateDriverPayInput.value,
    el.rateZoneInput.value,
    el.rateExtraStopInput.value,
    el.rateTypeInput.value
  );

  editingRateId = null;
  el.rateForm.reset();
  el.rateExtraStopInput.value = DEFAULT_MULTI_STOP_FEE;
  renderRatesView();
});

/* ==================== CALCOLO PAUSA SETTIMANALE ==================== */

function getDriverRestRecord(driverId) {
  if (!state.restByDriver[driverId]) state.restByDriver[driverId] = { endTurn: "", startTurn: "", prevReduced: false };
  return state.restByDriver[driverId];
}

function splitIsoDateTime(isoVal) {
  if (!isoVal || !isoVal.includes("T")) return { date: "", hour: "18", minute: "00" };
  const [datePart, timePart] = isoVal.split("T");
  const [rawH = "18", rawM = "00"] = timePart.split(":");
  const h = String(Math.min(23, Math.max(0, Number(rawH) || 0))).padStart(2, "0");
  const snappedM = ["00", "15", "30", "45"][Math.round((Number(rawM) || 0) / 15) % 4];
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
    return { statusClass: "rest-neutral", text: "Inserisci fine e inizio turno settimanale" };
  }
  const diffMin = Math.round((new Date(restRec.startTurn).getTime() - new Date(restRec.endTurn).getTime()) / 60000);
  if (Number.isNaN(diffMin) || diffMin <= 0) {
    return { statusClass: "rest-bad", text: "Orari non validi" };
  }
  const dur = `${Math.floor(diffMin / 60)}h ${String(diffMin % 60).padStart(2, "0")}m`;
  if (diffMin >= 45 * 60) return { statusClass: "rest-ok", text: `${dur} — Riposo Regolare OK` };
  if (diffMin >= 24 * 60) {
    const missing = 45 * 60 - diffMin;
    const recStr = `${Math.floor(missing / 60)}h ${String(missing % 60).padStart(2, "0")}m`;
    if (restRec.prevReduced) return { statusClass: "rest-bad", text: `${dur} — 2° ridotto di fila! (${recStr})` };
    return { statusClass: "rest-warn", text: `${dur} — Ridotto · Recupero: ${recStr}` };
  }
  return { statusClass: "rest-bad", text: `${dur} — Insufficiente (< 24h)` };
}

function renderRestCalculators() {
  const sortedDrivers = [...state.drivers].sort((a, b) =>
    getAssignedName(a).localeCompare(getAssignedName(b), "it")
  );
  if (sortedDrivers.length === 0) {
    el.restCalculatorsList.innerHTML = `<span class="hint-text">Aggiungi prima gli autisti nel database.</span>`;
    return;
  }
  el.restCalculatorsList.innerHTML = "";
  sortedDrivers.forEach((driver) => {
    const r = getDriverRestRecord(driver.id);
    const endP = splitIsoDateTime(r.endTurn);
    const startP = splitIsoDateTime(r.startTurn);
    const info = calculateWeeklyRest(r);

    const row = document.createElement("div");
    row.className = "rest-driver-row";
    row.innerHTML = `
      <div class="rest-driver-name">${escapeAttr(getAssignedName(driver))}</div>
      <div class="dt-24-row">
        <span class="mini-lbl">Fine:</span>
        <input type="date" class="input input-sm" data-re-date value="${escapeAttr(endP.date)}" />
        <select class="input input-sm time-sel" data-re-h>${buildHourOptions(endP.hour)}</select>:
        <select class="input input-sm time-sel" data-re-m>${buildQuarterOptions(endP.minute)}</select>
      </div>
      <div class="dt-24-row">
        <span class="mini-lbl">Inizio:</span>
        <input type="date" class="input input-sm" data-rs-date value="${escapeAttr(startP.date)}" />
        <select class="input input-sm time-sel" data-rs-h>${buildHourOptions(startP.hour)}</select>:
        <select class="input input-sm time-sel" data-rs-m>${buildQuarterOptions(startP.minute)}</select>
      </div>
      <label class="rest-prev-chk">
        <input type="checkbox" data-r-prev ${r.prevReduced ? "checked" : ""} />
        <span>Prec. ridotta</span>
      </label>
      <div class="rest-badge ${info.statusClass}" data-r-out>${info.text}</div>
    `;

    const update = () => {
      const ed = row.querySelector("[data-re-date]").value;
      const eh = row.querySelector("[data-re-h]").value;
      const em = row.querySelector("[data-re-m]").value;
      const sd = row.querySelector("[data-rs-date]").value;
      const sh = row.querySelector("[data-rs-h]").value;
      const sm = row.querySelector("[data-rs-m]").value;
      r.endTurn = ed ? `${ed}T${eh}:${em}` : "";
      r.startTurn = sd ? `${sd}T${sh}:${sm}` : "";
      r.prevReduced = row.querySelector("[data-r-prev]").checked;
      saveState(false);
      const res = calculateWeeklyRest(r);
      const out = row.querySelector("[data-r-out]");
      out.className = `rest-badge ${res.statusClass}`;
      out.textContent = res.text;
    };

    row.querySelectorAll("input, select").forEach((node) => node.addEventListener("change", update));
    el.restCalculatorsList.appendChild(row);
  });
}

function renderTripsSheet() {
  syncRateSuggestionsDatalist();
  el.tripDateInput.value = selectedDate;
  el.selectedDateLabel.textContent = formatDateHumanIT(selectedDate);
  const shortBadge = formatShortBadgeIT(selectedDate);
  el.ritiriDateBadge.textContent = shortBadge;
  el.viaggiDateBadge.textContent = shortBadge;

  renderLeaveChips();
  renderRestCalculators();
  renderRowsTable("ritiri", el.ritiriTableBody);
  renderRowsTable("viaggi", el.viaggiTableBody);
  updateDailyTotals();
}

/* ==================== COMPENSI & PRESENZE DEL MESE ==================== */

function renderMonthlyView() {
  el.monthPickerInput.value = selectedMonth;
  const [yearNum, monthNum] = selectedMonth.split("-").map(Number);
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
  const sortedDrivers = [...state.drivers].sort((a, b) =>
    getAssignedName(a).localeCompare(getAssignedName(b), "it")
  );

  const statsByDriver = {};
  sortedDrivers.forEach((d) => {
    statsByDriver[d.id] = { count: 0, tripSum: 0, paySum: 0, fCount: 0, c104Count: 0, mCount: 0 };
  });

  Object.entries(state.dailySheets).forEach(([dateISO, sheet]) => {
    if (!dateISO.startsWith(selectedMonth)) return;
    [...(sheet.ritiri || []), ...(sheet.viaggi || [])].forEach((row) => {
      if (row.driverId && statsByDriver[row.driverId]) {
        statsByDriver[row.driverId].count += 1;
        statsByDriver[row.driverId].tripSum += getEffectiveTripPrice(row);
        statsByDriver[row.driverId].paySum += getEffectiveDriverPay(row);
      }
    });
  });

  for (let day = 1; day <= daysInMonth; day++) {
    const dISO = `${selectedMonth}-${String(day).padStart(2, "0")}`;
    sortedDrivers.forEach((d) => {
      const code = getAttendanceCode(dISO, d.id);
      if (code === "F") statsByDriver[d.id].fCount += 1;
      if (code === "104") statsByDriver[d.id].c104Count += 1;
      if (code === "M") statsByDriver[d.id].mCount += 1;
    });
  }

  if (sortedDrivers.length === 0) {
    el.monthlySummaryBody.innerHTML = `<tr><td colspan="6" class="empty-row-cell">Nessun autista nel database.</td></tr>`;
  } else {
    el.monthlySummaryBody.innerHTML = "";
    let totFatt = 0;
    let totComp = 0;

    sortedDrivers.forEach((d) => {
      const st = statsByDriver[d.id];
      totFatt += st.tripSum;
      totComp += st.paySum;
      const noteVal = state.monthlyNotes[selectedMonth]?.[d.id] || "";

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong>${escapeAttr(d.fullName)}</strong> <span class="hint-text">(${escapeAttr(getAssignedName(d))})</span></td>
        <td style="text-align:right;">${st.count}</td>
        <td style="text-align:right; font-weight:700;">${formatEuro(st.tripSum)}</td>
        <td style="text-align:right; font-weight:700; color:#15803d;">${formatEuro(st.paySum)}</td>
        <td style="text-align:center;">
          <span class="att-pill pill-f">F: ${st.fCount}</span>
          <span class="att-pill pill-104">104: ${st.c104Count}</span>
          <span class="att-pill pill-m">M: ${st.mCount}</span>
        </td>
        <td><input type="text" class="cell-input" data-mnote="${d.id}" placeholder="Note mese..." value="${escapeAttr(noteVal)}" /></td>
      `;
      tr.querySelector(`[data-mnote="${d.id}"]`).addEventListener("input", (e) => {
        if (!state.monthlyNotes[selectedMonth]) state.monthlyNotes[selectedMonth] = {};
        state.monthlyNotes[selectedMonth][d.id] = e.target.value;
        saveState(false);
      });
      el.monthlySummaryBody.appendChild(tr);
    });

    const totRow = document.createElement("tr");
    totRow.className = "summary-total-row";
    totRow.innerHTML = `
      <td><strong>TOTALE MESE</strong></td>
      <td></td>
      <td style="text-align:right;"><strong>${formatEuro(totFatt)}</strong></td>
      <td style="text-align:right;"><strong>${formatEuro(totComp)}</strong></td>
      <td colspan="2"></td>
    `;
    el.monthlySummaryBody.appendChild(totRow);
  }

  const weekdayLetters = ["D", "L", "M", "M", "G", "V", "S"];
  let headTop = `<tr><th rowspan="2" class="sticky-col">Autista</th>`;
  let headBottom = `<tr>`;
  for (let day = 1; day <= daysInMonth; day++) {
    const dt = new Date(yearNum, monthNum - 1, day);
    const isSun = dt.getDay() === 0;
    headTop += `<th class="day-th ${isSun ? "is-sunday" : ""}">${weekdayLetters[dt.getDay()]}</th>`;
    headBottom += `<th class="day-th ${isSun ? "is-sunday" : ""}">${day}</th>`;
  }
  headTop += `</tr>`;
  headBottom += `</tr>`;

  let bodyHtml = "";
  sortedDrivers.forEach((d) => {
    bodyHtml += `<tr><td class="sticky-col"><strong>${escapeAttr(d.fullName)}</strong></td>`;
    for (let day = 1; day <= daysInMonth; day++) {
      const dISO = `${selectedMonth}-${String(day).padStart(2, "0")}`;
      const code = getAttendanceCode(dISO, d.id);
      const cls = code === "F" ? "cell-f" : code === "104" ? "cell-104" : code === "M" ? "cell-m" : "";
      bodyHtml += `<td class="matrix-cell ${cls}" data-mdate="${dISO}" data-mdriver="${d.id}">${code}</td>`;
    }
    bodyHtml += `</tr>`;
  });

  el.attendanceMatrixTable.innerHTML = `<thead>${headTop}${headBottom}</thead><tbody>${bodyHtml}</tbody>`;
  const cycle = ["", "F", "104", "M"];
  el.attendanceMatrixTable.querySelectorAll(".matrix-cell").forEach((cell) => {
    cell.addEventListener("click", () => {
      const dISO = cell.dataset.mdate;
      const dId = cell.dataset.mdriver;
      const next = cycle[(cycle.indexOf(getAttendanceCode(dISO, dId)) + 1) % cycle.length];
      setAttendanceCode(dISO, dId, next);
      renderMonthlyView();
    });
  });
}

/* ==================== DATABASE (TRATTORI / RIMORCHI / AUTISTI) ==================== */

function populateTrailerOptions(currentTrailerId = "") {
  const used = new Set(state.tractors.filter((t) => t.id !== editingId && t.trailerId).map((t) => t.trailerId));
  el.linkedTrailerSelect.innerHTML = `<option value="">— Nessun rimorchio —</option>`;
  state.trailers.forEach((tr) => {
    if (used.has(tr.id) && tr.id !== currentTrailerId) return;
    const opt = document.createElement("option");
    opt.value = tr.id;
    opt.textContent = `${tr.plate} — ${tr.brand || "Rimorchio"}`;
    if (tr.id === currentTrailerId) opt.selected = true;
    el.linkedTrailerSelect.appendChild(opt);
  });
}

function populateDriverVehicleOptions(currentVehicleId = "") {
  const assigned = new Set(state.drivers.filter((d) => d.id !== editingId && d.vehicleId).map((d) => d.vehicleId));
  el.driverVehicleSelect.innerHTML = `<option value="">— Nessun camion assegnato —</option>`;
  state.tractors.forEach((tr) => {
    if (assigned.has(tr.id) && tr.id !== currentVehicleId) return;
    const opt = document.createElement("option");
    opt.value = tr.id;
    opt.textContent = `${tr.brand || "Trattore"} ${tr.model || ""} · ${tr.plate}`.trim();
    if (tr.id === currentVehicleId) opt.selected = true;
    el.driverVehicleSelect.appendChild(opt);
  });
}

function openVehicleForm(item = null) {
  editingId = item ? item.id : null;
  const isTractor = activeTab === "tractors";
  el.formTitle.textContent = item ? `Modifica ${isTractor ? "trattore" : "rimorchio"}` : `Nuovo ${isTractor ? "trattore" : "rimorchio"}`;
  el.brandSelectField.classList.toggle("hidden", !isTractor);
  el.brandTextField.classList.toggle("hidden", isTractor);
  el.linkedTrailerField.classList.toggle("hidden", !isTractor);
  el.atpField.classList.toggle("hidden", isTractor);

  if (isTractor) {
    populateTrailerOptions(item?.trailerId || "");
    el.brandSelect.value = item?.brand || "DAF";
    el.brandTextInput.value = "";
  } else {
    el.brandTextInput.value = item?.brand || "";
    el.brandSelect.value = "DAF";
  }

  el.plateInput.value = item?.plate || "";
  el.modelInput.value = item?.model || "";
  el.yearInput.value = item?.year || "";
  el.revisionMonthInput.value = item ? normalizeMonthValue(item) : "";
  el.revisionBookedInput.checked = Boolean(item?.revisionBooked);
  el.atpInput.value = item?.atpDate || "";
  el.statusInput.value = item?.status || "attivo";

  pendingPdf = { name: item?.pdfName || "", data: item?.pdfData || "" };
  el.pdfInput.value = "";
  el.currentPdfLabel.textContent = pendingPdf.name ? `Allegato attuale: ${pendingPdf.name}` : "Nessun PDF allegato";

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

  pendingPdf = { name: driver?.pdfName || "", data: driver?.pdfData || "" };
  el.driverPdfInput.value = "";
  el.driverCurrentPdfLabel.textContent = pendingPdf.name ? `Allegato attuale: ${pendingPdf.name}` : "Nessun PDF allegato";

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
}

function handlePdfChange(e, labelEl) {
  const file = e.target.files?.[0];
  if (!file) return;
  if (file.size > MAX_PDF_BYTES) {
    alert("PDF troppo grande (consigliato sotto 1,5 MB).");
    e.target.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    pendingPdf = { name: file.name, data: String(reader.result || "") };
    labelEl.textContent = `Pronto da salvare: ${file.name}`;
  };
  reader.readAsDataURL(file);
}

el.pdfInput?.addEventListener("change", (e) => handlePdfChange(e, el.currentPdfLabel));
el.driverPdfInput?.addEventListener("change", (e) => handlePdfChange(e, el.driverCurrentPdfLabel));

el.fleetForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const plate = el.plateInput.value.trim().toUpperCase();
  if (!plate) return;
  const isTractor = activeTab === "tractors";
  const record = {
    id: editingId || `${isTractor ? "t" : "r"}_${Date.now()}`,
    plate,
    brand: isTractor ? el.brandSelect.value : (el.brandTextInput.value.trim() || "Rimorchio"),
    model: el.modelInput.value.trim(),
    year: el.yearInput.value ? Number(el.yearInput.value) : null,
    revisionMonth: el.revisionMonthInput.value || "",
    revisionBooked: el.revisionBookedInput.checked,
    atpDate: isTractor ? "" : (el.atpInput.value || ""),
    status: el.statusInput.value,
    pdfName: pendingPdf.name || "",
    pdfData: pendingPdf.data || ""
  };
  if (isTractor) record.trailerId = el.linkedTrailerSelect.value || "";

  const list = isTractor ? state.tractors : state.trailers;
  if (editingId) {
    const idx = list.findIndex((x) => x.id === editingId);
    if (idx !== -1) list[idx] = record;
  } else list.unshift(record);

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
    vehicleId: el.driverVehicleSelect.value || "",
    pdfName: pendingPdf.name || "",
    pdfData: pendingPdf.data || ""
  };
  if (editingId) {
    const idx = state.drivers.findIndex((d) => d.id === editingId);
    if (idx !== -1) state.drivers[idx] = record;
  } else state.drivers.unshift(record);

  saveState();
  closeForms();
  renderDatabase();
});

function formatMonthIT(ym) {
  if (!ym || !ym.includes("-")) return "—";
  const [y, m] = ym.split("-");
  const dt = new Date(Number(y), Number(m) - 1, 1);
  const name = dt.toLocaleDateString("it-IT", { month: "long", year: "numeric" });
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function getMonthDeadlineMeta(ym) {
  if (!ym || !ym.includes("-")) return { text: "", level: "" };
  const [y, m] = ym.split("-").map(Number);
  const now = new Date();
  const diffMonths = now.getFullYear() * 12 + now.getMonth() - (y * 12 + (m - 1)) * -1;
  if (diffMonths < 0) return { text: " (SCADUTA)", level: "expired" };
  if (diffMonths <= 1) return { text: " (IN SCADENZA)", level: "soon" };
  return { text: "", level: "" };
}

function formatDateIT(isoDate) {
  if (!isoDate) return "—";
  const parts = isoDate.split("-");
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : isoDate;
}

function getDeadlineMeta(isoDate) {
  if (!isoDate) return { text: "", level: "" };
  const target = new Date(`${isoDate}T00:00:00`);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((target - today) / 86400000);
  if (diffDays < 0) return { text: " (SCADUTA)", level: "expired" };
  if (diffDays <= 30) return { text: ` (tra ${diffDays} gg)`, level: "soon" };
  return { text: "", level: "" };
}

function updateToolbarForTab() {
  const isDriver = activeTab === "drivers";
  el.statusFilterSelect.classList.toggle("hidden", isDriver);
  el.sortSelect.innerHTML = isDriver
    ? `<option value="name_asc">Ordina per nome (A-Z)</option><option value="license_asc">Patente</option><option value="cqc_asc">CQC</option>`
    : `<option value="plate_asc">Targa (A-Z)</option><option value="year_asc">Più vecchi</option><option value="year_desc">Più nuovi</option><option value="rev_asc">Revisione</option><option value="atp_asc">ATP</option>`;
}

function renderDrivers(q) {
  const list = state.drivers.filter((d) => `${getAssignedName(d)} ${d.fullName} ${d.phone || ""}`.toLowerCase().includes(q));
  if (!list.length) {
    el.cardsList.innerHTML = `<div class="card meta-line">Nessun autista trovato.</div>`;
    return;
  }
  el.cardsList.innerHTML = "";
  list.forEach((driver) => {
    const vehicle = driver.vehicleId ? state.tractors.find((t) => t.id === driver.vehicleId) : null;
    const card = document.createElement("article");
    card.className = "vehicle-card";
    card.innerHTML = `
      <div class="vehicle-top">
        <div><div class="brand-name">${escapeAttr(getAssignedName(driver))}</div><div class="model-name">${escapeAttr(driver.fullName)}</div></div>
        <div class="vehicle-right">${vehicle ? `<div class="license-plate"><span class="plate-eu">I</span><span class="plate-number">${escapeAttr(vehicle.plate)}</span></div>` : `<span class="status-pill status-fermo">Nessun camion</span>`}</div>
      </div>
      <div class="vehicle-details-grid">
        <div class="meta-line">Telefono: <strong>${escapeAttr(driver.phone || "—")}</strong></div>
        <div class="meta-line">Patente: <strong>${formatDateIT(driver.licenseExpiry)}</strong></div>
        <div class="meta-line">CQC: <strong>${formatDateIT(driver.cqcExpiry)}</strong></div>
      </div>
      <div class="card-actions">
        <button class="btn btn-ghost" type="button" data-edit="${driver.id}">Modifica</button>
        <button class="btn btn-danger" type="button" data-del="${driver.id}">Elimina</button>
      </div>`;
    card.querySelector("[data-edit]").addEventListener("click", () => openDriverForm(driver));
    card.querySelector("[data-del]").addEventListener("click", () => {
      state.drivers = state.drivers.filter((d) => d.id !== driver.id);
      saveState();
      renderDatabase();
    });
    el.cardsList.appendChild(card);
  });
}

function renderVehicles(q) {
  const isTractor = activeTab === "tractors";
  const statusFilter = el.statusFilterSelect.value || "all";
  const STATUS_LABELS = { attivo: "Operativo", officina: "In officina", fermo: "Fermo", noleggio: "A noleggio" };
  const list = (isTractor ? state.tractors : state.trailers).filter((item) => {
    if (statusFilter !== "all" && item.status !== statusFilter) return false;
    return `${item.plate} ${item.brand} ${item.model} ${normalizeMonthValue(item)}`.toLowerCase().includes(q);
  });

  if (!list.length) {
    el.cardsList.innerHTML = `<div class="card meta-line">Nessun mezzo trovato.</div>`;
    return;
  }
  el.cardsList.innerHTML = "";
  list.forEach((item) => {
    const revYM = normalizeMonthValue(item);
    const revMeta = getMonthDeadlineMeta(revYM);
    const atpMeta = !isTractor ? getDeadlineMeta(item.atpDate) : { text: "", level: "" };
    const card = document.createElement("article");
    card.className = "vehicle-card";
    card.innerHTML = `
      <div class="vehicle-top">
        <div class="brand-box">
          <img src="${isTractor ? (BRAND_LOGOS[item.brand] || BRAND_LOGOS["Altro"]) : BRAND_LOGOS["Rimorchio"]}" alt="" class="brand-logo" />
          <div><div class="brand-name">${escapeAttr(item.brand)}</div><div class="model-name">${escapeAttr(item.model || "—")}</div></div>
        </div>
        <div class="vehicle-right">
          <div class="license-plate"><span class="plate-eu">I</span><span class="plate-number">${escapeAttr(item.plate)}</span></div>
          <span class="status-pill status-${item.status}">${STATUS_LABELS[item.status] || "Operativo"}</span>
        </div>
      </div>
      <div class="vehicle-details-grid">
        <div class="meta-line">Anno: <strong>${item.year || "—"}</strong></div>
        <div class="meta-line deadline-${revMeta.level}">Revisione: <strong>${formatMonthIT(revYM)}${revMeta.text}</strong> ${item.revisionBooked ? `<span class="booked-badge">PRENOTATA</span>` : ""}</div>
        ${!isTractor ? `<div class="meta-line deadline-${atpMeta.level}">ATP: <strong>${formatDateIT(item.atpDate)}${atpMeta.text}</strong></div>` : ""}
      </div>
      <div class="card-actions">
        <button class="btn btn-ghost" type="button" data-edit="${item.id}">Modifica</button>
        <button class="btn btn-danger" type="button" data-del="${item.id}">Elimina</button>
      </div>`;
    card.querySelector("[data-edit]").addEventListener("click", () => openVehicleForm(item));
    card.querySelector("[data-del]").addEventListener("click", () => {
      if (isTractor) state.tractors = state.tractors.filter((x) => x.id !== item.id);
      else state.trailers = state.trailers.filter((x) => x.id !== item.id);
      saveState();
      renderDatabase();
    });
    el.cardsList.appendChild(card);
  });
}

function renderDatabase() {
  updateCounters();
  const q = el.searchInput.value.trim().toLowerCase();
  if (activeTab === "drivers") renderDrivers(q);
  else renderVehicles(q);
}

/* ==================== EVENTI GLOBALI ==================== */

document.querySelectorAll(".nav-pill").forEach((btn) => btn.addEventListener("click", () => switchView(btn.dataset.view)));
el.btnPrevDay.addEventListener("click", () => { selectedDate = shiftISO(selectedDate, -1); renderTripsSheet(); });
el.btnToday.addEventListener("click", () => { selectedDate = getTodayISO(); renderTripsSheet(); });
el.btnNextDay.addEventListener("click", () => { selectedDate = shiftISO(selectedDate, 1); renderTripsSheet(); });
el.tripDateInput.addEventListener("change", (e) => { if (e.target.value) { selectedDate = e.target.value; renderTripsSheet(); } });
el.btnToggleLeaveBar.addEventListener("click", () => el.dayLeavePanel.classList.toggle("hidden"));
el.btnToggleRestDrawer.addEventListener("click", () => el.weeklyRestPanel.classList.toggle("hidden"));
el.btnAddRitiro.addEventListener("click", () => addSheetRow("ritiri"));
el.btnAddViaggio.addEventListener("click", () => addSheetRow("viaggi"));
el.monthPickerInput.addEventListener("change", (e) => { if (e.target.value) { selectedMonth = e.target.value; renderMonthlyView(); } });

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
  const form = activeTab === "drivers" ? el.driverForm : el.fleetForm;
  const isOpen = !form.classList.contains("hidden");
  closeForms();
  if (!isOpen) (activeTab === "drivers" ? openDriverForm() : openVehicleForm());
});

el.btnCancelForm.addEventListener("click", closeForms);
el.btnCancelDriverForm.addEventListener("click", closeForms);
el.searchInput.addEventListener("input", renderDatabase);
el.statusFilterSelect.addEventListener("change", renderDatabase);
el.sortSelect.addEventListener("change", renderDatabase);

el.btnExport.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `eurotrans-flotta-v4-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

el.importFile.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (Array.isArray(parsed.tractors) && Array.isArray(parsed.trailers)) {
      state = { ...structuredClone(defaultData), ...parsed };
      saveState();
      switchView(currentView);
    } else alert("JSON non valido.");
  } catch { alert("File JSON non valido."); }
  e.target.value = "";
});

updateCounters();
switchView("trips");