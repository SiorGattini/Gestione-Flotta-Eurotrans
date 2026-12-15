const STORAGE_KEY = "sior_fleet_v2";
const MAX_PDF_BYTES = 1.5 * 1024 * 1024; // ~1.5 MB per file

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
  // V4: righe giornaliere stile Excel { "2026-12-15": { ritiri: [...], viaggi: [...] } }
  dailySheets: {},
  // Presenze mensili { "2026-12-15": { "d_123": "F" | "104" | "M" } }
  attendanceByDate: {},
  // Note mensili per autista { "2026-12": { "d_123": "Aggiungi TFR..." } }
  monthlyNotes: {},
  // Calcolo pausa settimanale CE 561/2006
  restByDriver: {}
};

let state = loadState();
let currentView = "trips"; // "trips" | "monthly" | "database"
let activeTab = "tractors";
let editingId = null;
let pendingPdf = { name: "", data: "" };
let selectedDate = getTodayISO();
let selectedMonth = selectedDate.slice(0, 7);

const el = {
  // Navigazione viste
  tripsView: document.getElementById("tripsView"),
  monthlyView: document.getElementById("monthlyView"),
  databaseView: document.getElementById("databaseView"),
  // Sezione Viaggi & Ritiri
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
  // Sezione Compensi & Presenze Mensili
  monthPickerInput: document.getElementById("monthPickerInput"),
  monthlySummaryBody: document.getElementById("monthlySummaryBody"),
  attendanceMatrixTable: document.getElementById("attendanceMatrixTable"),
  // Sezione Database
  cardsList: document.getElementById("cardsList"),
  searchInput: document.getElementById("searchInput"),
  statusFilterSelect: document.getElementById("statusFilterSelect"),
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
  revisionMonthInput: document.getElementById("revisionMonthInput"),
  revisionBookedInput: document.getElementById("revisionBookedInput"),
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
  const dayNum = String(d).padStart(2, "0");
  const monthShort = dt.toLocaleDateString("it-IT", { month: "short" });
  const weekday = dt.toLocaleDateString("it-IT", { weekday: "long" });
  return `${dayNum}-${monthShort} · ${weekday.charAt(0).toUpperCase() + weekday.slice(1)}`;
}

function formatEuro(num) {
  const n = Number(num) || 0;
  return n.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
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

function switchView(view) {
  currentView = view;
  document.querySelectorAll(".nav-pill").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === view);
  });

  el.tripsView.classList.toggle("hidden", view !== "trips");
  el.monthlyView.classList.toggle("hidden", view !== "monthly");
  el.databaseView.classList.toggle("hidden", view !== "database");

  if (view === "trips") {
    renderTripsSheet();
  } else if (view === "monthly") {
    selectedMonth = selectedDate.slice(0, 7);
    renderMonthlyView();
  } else {
    closeForms();
    updateToolbarForTab();
    renderDatabase();
  }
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

/* ==================== SEZIONE 1: VIAGGI & RITIRI STILE EXCEL ==================== */

function getDaySheet(dateISO) {
  if (!state.dailySheets[dateISO]) {
    state.dailySheets[dateISO] = { ritiri: [], viaggi: [] };
  }
  if (!Array.isArray(state.dailySheets[dateISO].ritiri)) state.dailySheets[dateISO].ritiri = [];
  if (!Array.isArray(state.dailySheets[dateISO].viaggi)) state.dailySheets[dateISO].viaggi = [];
  return state.dailySheets[dateISO];
}

function getAttendanceCode(dateISO, driverId) {
  return state.attendanceByDate[dateISO]?.[driverId] || "";
}

function setAttendanceCode(dateISO, driverId, code) {
  if (!state.attendanceByDate[dateISO]) state.attendanceByDate[dateISO] = {};
  if (!code) {
    delete state.attendanceByDate[dateISO][driverId];
  } else {
    state.attendanceByDate[dateISO][driverId] = code;
  }
  saveState(false);
}

function addSheetRow(type) {
  const sheet = getDaySheet(selectedDate);
  const sortedDrivers = [...state.drivers].sort((a, b) =>
    getAssignedName(a).localeCompare(getAssignedName(b), "it")
  );
  // Prende il primo autista non in ferie oggi che non ha ancora una riga in questa sezione
  const usedIds = new Set(sheet[type].map((r) => r.driverId));
  const candidate = sortedDrivers.find(
    (d) => getAttendanceCode(selectedDate, d.id) !== "F" && !usedIds.has(d.id)
  ) || sortedDrivers.find((d) => getAttendanceCode(selectedDate, d.id) !== "F") || null;

  sheet[type].push({
    id: `${type === "ritiri" ? "rit" : "via"}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    driverId: candidate ? candidate.id : "",
    vehicleId: candidate ? (candidate.vehicleId || "") : "",
    route: "",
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
    const code = getAttendanceCode(selectedDate, d.id);
    const isLeave = code === "F";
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
    const tr = document.createElement("tr");
    if (type === "ritiri") tr.classList.add("row-ritiro");
    if (row.confirmed) tr.classList.add("row-confirmed");

    // Opzioni autisti (esclude chi è in ferie oggi, a meno che non sia già selezionato su questa riga)
    let driverOpts = `<option value="">— Autista —</option>`;
    sortedDrivers.forEach((d) => {
      const isLeave = getAttendanceCode(selectedDate, d.id) === "F";
      if (isLeave && d.id !== row.driverId) return;
      driverOpts += `<option value="${d.id}" ${d.id === row.driverId ? "selected" : ""}>${escapeAttr(getAssignedName(d))}${isLeave ? " (FERIE)" : ""}</option>`;
    });

    // Opzioni trattori (mostra tutti i trattori così si può cambiare camion al volo in caso di sostituzione)
    let vehicleOpts = `<option value="">— Mezzo —</option>`;
    state.tractors.forEach((t) => {
      const statusTag = t.status !== "attivo" ? ` [${t.status.toUpperCase()}]` : "";
      vehicleOpts += `<option value="${t.id}" ${t.id === row.vehicleId ? "selected" : ""}>${escapeAttr(t.plate)} · ${escapeAttr(t.brand || "")}${statusTag}</option>`;
    });

    tr.innerHTML = `
      <td>
        <select class="cell-select" data-col="driverId">${driverOpts}</select>
      </td>
      <td>
        <select class="cell-select cell-plate" data-col="vehicleId">${vehicleOpts}</select>
      </td>
      <td>
        <input
          type="text"
          class="cell-input ${type === "ritiri" ? "text-ritiro" : ""}"
          data-col="route"
          placeholder="${type === "ritiri" ? "Es. Coferasta + Salvi..." : "Es. Pam Pontedera + Conad..."}"
          value="${escapeAttr(row.route)}"
        />
      </td>
      <td>
        <input
          type="text"
          class="cell-input cell-note-red"
          data-col="note"
          placeholder="Note extra..."
          value="${escapeAttr(row.note)}"
        />
      </td>
      <td>
        <input
          type="text"
          class="cell-input cell-center"
          data-col="stops"
          placeholder="1"
          value="${escapeAttr(row.stops)}"
        />
      </td>
      <td>
        <input
          type="number"
          step="0.01"
          class="cell-input cell-num"
          data-col="tripPrice"
          placeholder="0,00"
          value="${escapeAttr(row.tripPrice)}"
        />
      </td>
      <td>
        <input
          type="number"
          step="0.01"
          class="cell-input cell-num"
          data-col="driverPay"
          placeholder="0,00"
          value="${escapeAttr(row.driverPay)}"
        />
      </td>
      <td style="text-align:center;">
        <button
          type="button"
          class="ok-toggle-btn ${row.confirmed ? "is-ok" : ""}"
          data-action="toggle-ok"
          title="Segna se confermato con l'autista"
        >
          ${row.confirmed ? "OK" : "—"}
        </button>
      </td>
      <td style="text-align:center;">
        <button type="button" class="row-del-btn" data-action="delete" title="Elimina riga">✕</button>
      </td>
    `;

    // Cambio autista -> aggiorna in automatico anche il suo camion di default
    tr.querySelector('[data-col="driverId"]').addEventListener("change", (e) => {
      row.driverId = e.target.value;
      const drv = state.drivers.find((d) => d.id === row.driverId);
      if (drv && drv.vehicleId) {
        row.vehicleId = drv.vehicleId;
      }
      saveState(false);
      renderTripsSheet();
    });

    // Cambio mezzo manuale
    tr.querySelector('[data-col="vehicleId"]').addEventListener("change", (e) => {
      row.vehicleId = e.target.value;
      saveState(false);
    });

    // Campi testo e numeri
    ["route", "note", "stops", "tripPrice", "driverPay"].forEach((col) => {
      tr.querySelector(`[data-col="${col}"]`).addEventListener("input", (e) => {
        row[col] = e.target.value;
        saveState(false);
        updateDailyTotals();
      });
    });

    // Toggle OK
    tr.querySelector('[data-action="toggle-ok"]').addEventListener("click", () => {
      row.confirmed = !row.confirmed;
      saveState(false);
      renderTripsSheet();
    });

    // Elimina riga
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
  const sumTrip = (arr) => arr.reduce((acc, r) => acc + (parseFloat(r.tripPrice) || 0), 0);
  const sumPay = (arr) => arr.reduce((acc, r) => acc + (parseFloat(r.driverPay) || 0), 0);

  const ritiriTotal = sumTrip(sheet.ritiri);
  const viaggiTotal = sumTrip(sheet.viaggi);
  const autistiTotal = sumPay(sheet.ritiri) + sumPay(sheet.viaggi);

  el.totalRitiriAmount.textContent = formatEuro(ritiriTotal);
  el.totalViaggiAmount.textContent = formatEuro(viaggiTotal);
  el.grandTotalViaggi.textContent = formatEuro(ritiriTotal + viaggiTotal);
  el.grandTotalAutisti.textContent = formatEuro(autistiTotal);
}

/* ==================== CALCOLO PAUSA SETTIMANALE (24H + 15 MIN) ==================== */

function getDriverRestRecord(driverId) {
  if (!state.restByDriver[driverId]) {
    state.restByDriver[driverId] = { endTurn: "", startTurn: "", prevReduced: false };
  }
  return state.restByDriver[driverId];
}

function splitIsoDateTime(isoVal) {
  if (!isoVal || !isoVal.includes("T")) return { date: "", hour: "18", minute: "00" };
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
    return { statusClass: "rest-neutral", text: "Inserisci fine e inizio turno settimanale" };
  }
  const endMs = new Date(restRec.endTurn).getTime();
  const startMs = new Date(restRec.startTurn).getTime();
  const diffMin = Math.round((startMs - endMs) / 60000);
  if (Number.isNaN(diffMin) || diffMin <= 0) {
    return { statusClass: "rest-bad", text: "Orari non validi (ripartenza prima della fine)" };
  }
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  const dur = `${hours}h ${String(mins).padStart(2, "0")}m`;

  if (diffMin >= 45 * 60) {
    return { statusClass: "rest-ok", text: `${dur} — Riposo Regolare OK (nessun recupero)` };
  }
  if (diffMin >= 24 * 60) {
    const missing = 45 * 60 - diffMin;
    const recStr = `${Math.floor(missing / 60)}h ${String(missing % 60).padStart(2, "0")}m`;
    if (restRec.prevReduced) {
      return { statusClass: "rest-bad", text: `${dur} — ERRORE: 2° ridotto di fila! (Mancano ${recStr})` };
    }
    return { statusClass: "rest-warn", text: `${dur} — Riposo Ridotto · Recupero da fare: ${recStr}` };
  }
  return { statusClass: "rest-bad", text: `${dur} — Riposo Insufficiente (< 24h)` };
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

/* ==================== SEZIONE 2: COMPENSI & PRESENZE DEL MESE ==================== */

function renderMonthlyView() {
  el.monthPickerInput.value = selectedMonth;
  const [yearNum, monthNum] = selectedMonth.split("-").map(Number);
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate();

  const sortedDrivers = [...state.drivers].sort((a, b) =>
    getAssignedName(a).localeCompare(getAssignedName(b), "it")
  );

  // Calcola totali mensili dalle schede giornaliere
  const statsByDriver = {};
  sortedDrivers.forEach((d) => {
    statsByDriver[d.id] = { count: 0, tripSum: 0, paySum: 0, fCount: 0, c104Count: 0, mCount: 0 };
  });

  Object.entries(state.dailySheets).forEach(([dateISO, sheet]) => {
    if (!dateISO.startsWith(selectedMonth)) return;
    [...(sheet.ritiri || []), ...(sheet.viaggi || [])].forEach((row) => {
      if (row.driverId && statsByDriver[row.driverId]) {
        statsByDriver[row.driverId].count += 1;
        statsByDriver[row.driverId].tripSum += parseFloat(row.tripPrice) || 0;
        statsByDriver[row.driverId].paySum += parseFloat(row.driverPay) || 0;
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

  // 1) Tabella Riepilogo Compensi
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
        <td>
          <input type="text" class="cell-input" data-mnote="${d.id}" placeholder="Es. Aggiungi TFR, note busta..." value="${escapeAttr(noteVal)}" />
        </td>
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

  // 2) Griglia Presenze 1..31 stile Excel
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

  // Ciclo clic cella: "" -> "F" -> "104" -> "M" -> ""
  const cycle = ["", "F", "104", "M"];
  el.attendanceMatrixTable.querySelectorAll(".matrix-cell").forEach((cell) => {
    cell.addEventListener("click", () => {
      const dISO = cell.dataset.mdate;
      const dId = cell.dataset.mdriver;
      const cur = getAttendanceCode(dISO, dId);
      const next = cycle[(cycle.indexOf(cur) + 1) % cycle.length];
      setAttendanceCode(dISO, dId, next);
      renderMonthlyView();
    });
  });
}

/* ==================== SEZIONE 3: DATABASE (TRATTORI / RIMORCHI / AUTISTI) ==================== */

function populateTrailerOptions(currentTrailerId = "") {
  if (!el.linkedTrailerSelect) return;
  const usedTrailerIds = new Set(
    state.tractors.filter((t) => t.id !== editingId && t.trailerId).map((t) => t.trailerId)
  );
  el.linkedTrailerSelect.innerHTML = `<option value="">— Nessun rimorchio —</option>`;
  state.trailers.forEach((tr) => {
    if (usedTrailerIds.has(tr.id) && tr.id !== currentTrailerId) return;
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
    state.drivers.filter((d) => d.id !== editingId && d.vehicleId).map((d) => d.vehicleId)
  );
  el.driverVehicleSelect.innerHTML = `<option value="">— Nessun camion assegnato —</option>`;
  state.tractors.forEach((tr) => {
    if (assignedVehicleIds.has(tr.id) && tr.id !== currentVehicleId) return;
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
  el.currentPdfLabel.textContent = pendingPdf.name
    ? `Allegato attuale: ${pendingPdf.name}`
    : "Nessun PDF allegato";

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
  el.driverCurrentPdfLabel.textContent = pendingPdf.name
    ? `Allegato attuale: ${pendingPdf.name}`
    : "Nessun PDF allegato";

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
  el.currentPdfLabel.textContent = "Nessun PDF allegato";
  el.driverCurrentPdfLabel.textContent = "Nessun PDF allegato";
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

  if (isTractor) {
    record.trailerId = el.linkedTrailerSelect.value || "";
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
    vehicleId: el.driverVehicleSelect.value || "",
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
  const curYM = now.getFullYear() * 12 + now.getMonth();
  const targetYM = y * 12 + (m - 1);
  const diffMonths = targetYM - curYM;

  if (diffMonths < 0) return { text: " (SCADUTA)", level: "expired" };
  if (diffMonths <= 1) return { text: " (IN SCADENZA)", level: "soon" };
  return { text: "", level: "" };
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
  el.statusFilterSelect.classList.toggle("hidden", isDriver);
  el.searchInput.placeholder = isDriver
    ? "Cerca per nome assegnato, nome completo, telefono, nazionalità o targa..."
    : "Cerca per targa, marca, modello o anno...";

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
      <option value="rev_asc">Revisione: mese più vicino</option>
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
    if (mode === "rev_asc") return (normalizeMonthValue(a) || "9999-12").localeCompare(normalizeMonthValue(b) || "9999-12");
    if (mode === "atp_asc") return (a.atpDate || "9999-12-31").localeCompare(b.atpDate || "9999-12-31");
    return 0;
  });
  return copy;
}

function sortDrivers(items, mode) {
  const copy = [...items];
  copy.sort((a, b) => {
    if (mode === "license_asc") return (a.licenseExpiry || "9999-12-31").localeCompare(b.licenseExpiry || "9999-12-31");
    if (mode === "cqc_asc") return (a.cqcExpiry || "9999-12-31").localeCompare(b.cqcExpiry || "9999-12-31");
    return getAssignedName(a).localeCompare(getAssignedName(b), "it");
  });
  return copy;
}

function renderDrivers(q) {
  const filtered = state.drivers.filter((d) => {
    const vehicle = d.vehicleId ? state.tractors.find((t) => t.id === d.vehicleId) : null;
    const vText = vehicle ? `${vehicle.plate} ${vehicle.brand} ${vehicle.model}` : "";
    const hay = `${getAssignedName(d)} ${d.fullName} ${d.phone || ""} ${d.nationality || ""} ${vText}`.toLowerCase();
    return hay.includes(q);
  });

  const sorted = sortDrivers(filtered, el.sortSelect.value || "name_asc");
  if (sorted.length === 0) {
    el.cardsList.innerHTML = `<div class="card meta-line">Nessun autista trovato.</div>`;
    return;
  }

  el.cardsList.innerHTML = "";
  sorted.forEach((driver) => {
    const assignedName = getAssignedName(driver);
    const vehicle = driver.vehicleId ? state.tractors.find((t) => t.id === driver.vehicleId) : null;
    const licMeta = getDeadlineMeta(driver.licenseExpiry);
    const cqcMeta = getDeadlineMeta(driver.cqcExpiry);
    const telHref = driver.phone ? `tel:${driver.phone.replace(/\s+/g, "")}` : "";

    const card = document.createElement("article");
    card.className = "vehicle-card";
    card.innerHTML = `
      <div class="vehicle-top">
        <div>
          <div class="brand-name">${escapeAttr(assignedName)}</div>
          <div class="model-name">${escapeAttr(driver.fullName)}${driver.nationality ? ` · ${escapeAttr(driver.nationality)}` : ""}</div>
        </div>
        <div class="vehicle-right">
          ${vehicle ? `
            <div class="license-plate">
              <span class="plate-eu">I</span>
              <span class="plate-number">${escapeAttr(vehicle.plate)}</span>
            </div>
          ` : `<span class="status-pill status-fermo">Nessun camion</span>`}
        </div>
      </div>

      <div class="vehicle-details-grid">
        <div class="meta-line">Telefono: ${driver.phone ? `<a href="${telHref}"><strong>${escapeAttr(driver.phone)}</strong></a>` : `<strong>—</strong>`}</div>
        <div class="meta-line">Camion: <strong>${vehicle ? `${escapeAttr(vehicle.brand || "")} ${escapeAttr(vehicle.model || "")}`.trim() : "Non assegnato"}</strong></div>
        <div class="meta-line deadline-${licMeta.level}">Patente: <strong>${formatDateIT(driver.licenseExpiry)}${licMeta.text}</strong></div>
        <div class="meta-line deadline-${cqcMeta.level}">CQC: <strong>${formatDateIT(driver.cqcExpiry)}${cqcMeta.text}</strong></div>
        <div class="meta-line">Documento PDF: ${driver.pdfData ? `<a href="${driver.pdfData}" download="${escapeAttr(driver.pdfName || "documento.pdf")}" target="_blank"><strong>${escapeAttr(driver.pdfName || "Apri PDF")}</strong></a>` : `<strong>Non caricato</strong>`}</div>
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
  const statusFilter = el.statusFilterSelect.value || "all";

  const filtered = source.filter((item) => {
    if (statusFilter !== "all" && item.status !== statusFilter) return false;
    const revStr = normalizeMonthValue(item);
    const hay = `${item.plate} ${item.brand} ${item.model} ${item.year || ""} ${revStr} ${item.atpDate || ""}`.toLowerCase();
    return hay.includes(q);
  });

  const sorted = sortVehicles(filtered, el.sortSelect.value || "plate_asc");
  if (sorted.length === 0) {
    el.cardsList.innerHTML = `<div class="card meta-line">Nessun ${isTractor ? "trattore" : "rimorchio"} trovato.</div>`;
    return;
  }

  const STATUS_LABELS = {
    attivo: "Operativo",
    officina: "In officina",
    fermo: "Fermo",
    noleggio: "A noleggio"
  };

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

    const revYM = normalizeMonthValue(item);
    const revMeta = getMonthDeadlineMeta(revYM);
    const atpMeta = !isTractor ? getDeadlineMeta(item.atpDate) : { text: "", level: "" };

    const card = document.createElement("article");
    card.className = "vehicle-card";
    card.innerHTML = `
      <div class="vehicle-top">
        <div class="brand-box">
          <img src="${logoSrc}" alt="${escapeAttr(item.brand)}" class="brand-logo" />
          <div>
            <div class="brand-name">${escapeAttr(item.brand || "—")}</div>
            <div class="model-name">${escapeAttr(item.model || "—")}</div>
          </div>
        </div>

        <div class="vehicle-right">
          <div class="license-plate">
            <span class="plate-eu">I</span>
            <span class="plate-number">${escapeAttr(item.plate)}</span>
          </div>
          <span class="status-pill status-${item.status}">
            ${STATUS_LABELS[item.status] || "Operativo"}
          </span>
        </div>
      </div>

      <div class="vehicle-details-grid">
        <div class="meta-line">Anno: <strong>${item.year || "—"}</strong></div>
        <div class="meta-line deadline-${revMeta.level}">
          Revisione: <strong>${formatMonthIT(revYM)}${revMeta.text}</strong>
          ${item.revisionBooked ? `<span class="booked-badge">PRENOTATA</span>` : ""}
        </div>

        ${!isTractor ? `
          <div class="meta-line deadline-${atpMeta.level}">
            ATP: <strong>${formatDateIT(item.atpDate)}${atpMeta.text}</strong>
          </div>
        ` : ""}

        ${isTractor ? `
          <div class="meta-line">Rimorchio: <strong>${linkedTrailer ? `${escapeAttr(linkedTrailer.plate)} — ${escapeAttr(linkedTrailer.brand)}` : "Non agganciato"}</strong></div>
          <div class="meta-line">Autista abituale: <strong>${assignedDriver ? escapeAttr(getAssignedName(assignedDriver)) : "Non assegnato"}</strong></div>
        ` : ""}

        <div class="meta-line">
          Libretto PDF: ${item.pdfData
            ? `<a href="${item.pdfData}" download="${escapeAttr(item.pdfName || "libretto.pdf")}" target="_blank"><strong>${escapeAttr(item.pdfName || "Apri PDF")}</strong></a>`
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
  if (activeTab === "drivers") renderDrivers(q);
  else renderVehicles(q);
}

/* ==================== EVENTI GLOBALI ==================== */

document.querySelectorAll(".nav-pill").forEach((btn) => {
  btn.addEventListener("click", () => switchView(btn.dataset.view));
});

el.btnPrevDay.addEventListener("click", () => {
  selectedDate = shiftISO(selectedDate, -1);
  renderTripsSheet();
});

el.btnToday.addEventListener("click", () => {
  selectedDate = getTodayISO();
  renderTripsSheet();
});

el.btnNextDay.addEventListener("click", () => {
  selectedDate = shiftISO(selectedDate, 1);
  renderTripsSheet();
});

el.tripDateInput.addEventListener("change", (e) => {
  if (e.target.value) {
    selectedDate = e.target.value;
    renderTripsSheet();
  }
});

el.btnToggleLeaveBar.addEventListener("click", () => {
  el.dayLeavePanel.classList.toggle("hidden");
  el.btnToggleLeaveBar.classList.toggle("active-toggle", !el.dayLeavePanel.classList.contains("hidden"));
});

el.btnToggleRestDrawer.addEventListener("click", () => {
  el.weeklyRestPanel.classList.toggle("hidden");
  el.btnToggleRestDrawer.classList.toggle("active-toggle", !el.weeklyRestPanel.classList.contains("hidden"));
});

el.btnAddRitiro.addEventListener("click", () => addSheetRow("ritiri"));
el.btnAddViaggio.addEventListener("click", () => addSheetRow("viaggi"));

el.monthPickerInput.addEventListener("change", (e) => {
  if (e.target.value) {
    selectedMonth = e.target.value;
    renderMonthlyView();
  }
});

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
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed.tractors) && Array.isArray(parsed.trailers)) {
      state = {
        tractors: parsed.tractors,
        trailers: parsed.trailers,
        drivers: Array.isArray(parsed.drivers) ? parsed.drivers : [],
        dailySheets: parsed.dailySheets && typeof parsed.dailySheets === "object" ? parsed.dailySheets : {},
        attendanceByDate: parsed.attendanceByDate && typeof parsed.attendanceByDate === "object" ? parsed.attendanceByDate : {},
        monthlyNotes: parsed.monthlyNotes && typeof parsed.monthlyNotes === "object" ? parsed.monthlyNotes : {},
        restByDriver: parsed.restByDriver && typeof parsed.restByDriver === "object" ? parsed.restByDriver : {}
      };
      saveState();
      switchView(currentView);
    } else {
      alert("JSON non valido.");
    }
  } catch {
    alert("File JSON non valido.");
  }
  e.target.value = "";
});

updateCounters();
switchView("trips");