const STORAGE_KEY = "sior_fleet_v2";
const DEFAULT_MULTI_STOP_FEE = 22;
const VISIRUN_BASE_MAIN = "https://app.visirun.com/app2/index.php/desktop/MainPage";
const VISIRUN_BASE_TRACING = "https://app.visirun.com/app2/index.php/desktop/DetailTracing/";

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
  { id: "rt_conad", type: "both", name: "Conad Montopoli", zone: "Valdera", price: 639, driverPay: 45, extraFee: 22 }
];

const defaultData = {
  tractors: [{ id: "t1", plate: "FV963FJ", brand: "DAF", model: "XF 106", year: 2021, lastRevDate: "", bookedRevDate: "", revYM: "2026-09", tachoYM: "2027-06", status: "attivo", rentalTo: "", visirunCode: "", trailerId: "r1", pdfName: "", revisionHistory: [], invoices: [] }],
  trailers: [{ id: "r1", plate: "XA202BB", brand: "Schmitz", model: "Frigo", year: 2020, lastRevDate: "", bookedRevDate: "", revYM: "2026-07", atpYM: "2027-05", status: "attivo", rentalTo: "", pdfName: "", revisionHistory: [], invoices: [] }],
  drivers: [],
  rates: structuredClone(defaultRates),
  dailySheets: {},
  attendanceByDate: {},
  monthlyNotes: {},
  lockedMonths: {},
  restByDriver: {}
};

let state = loadState();
let currentMacro = "op"; // "op" | "db"
let currentOpSub = "trips"; // "trips" | "comp" | "rates"
let compGranularity = "month"; // "day" | "week" | "month"
let activeDbTab = "drivers"; // "drivers" | "tractors" | "trailers"
let editingId = null;
let editingRateId = null;
let detailVehicle = null;
let pendingPdfName = "";
let selectedDate = getTodayISO();
let selectedMonth = selectedDate.slice(0, 7);
let detailMonth = selectedMonth;

const $ = (id) => document.getElementById(id);

function getTodayISO() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}
function shiftISO(iso, d) {
  const [y, m, day] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, day + d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}
function formatEuro(n) {
  return (Number(n) || 0).toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}
function formatDateIT(iso) {
  if (!iso || !iso.includes("-")) return "—";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}
function formatYM(ym) {
  if (!ym || !ym.includes("-")) return "—";
  const [y, m] = ym.split("-");
  return `${m}/${y}`;
}
function esc(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function driverLabel(d) {
  return d.nickname || d.fullName.split(/\s+/)[0] || d.fullName;
}
function getVisirunUrl(v) {
  const code = String(v?.visirunCode || "").trim();
  return code ? `${VISIRUN_BASE_TRACING}${encodeURIComponent(code)}` : VISIRUN_BASE_MAIN;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultData);
    const p = JSON.parse(raw);
    return {
      tractors: (p.tractors || []).map((t) => ({
        ...t,
        revYM: t.revYM || (t.revisionMonth || "").slice(0, 7),
        visirunCode: t.visirunCode || "",
        revisionHistory: t.revisionHistory || [],
        invoices: t.invoices || []
      })),
      trailers: (p.trailers || []).map((r) => ({
        ...r,
        revYM: r.revYM || (r.revisionMonth || "").slice(0, 7),
        revisionHistory: r.revisionHistory || [],
        invoices: r.invoices || []
      })),
      drivers: (p.drivers || []).map((d) => ({ ...d, excludeFromTrips: Boolean(d.excludeFromTrips) })),
      rates: Array.isArray(p.rates) && p.rates.length ? p.rates : structuredClone(defaultRates),
      dailySheets: p.dailySheets || {},
      attendanceByDate: p.attendanceByDate || {},
      monthlyNotes: p.monthlyNotes || {},
      lockedMonths: p.lockedMonths || {},
      restByDriver: p.restByDriver || {}
    };
  } catch {
    return structuredClone(defaultData);
  }
}
function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch { alert("Memoria browser piena: esporta un JSON di backup."); }
  updateCounters();
}
function updateCounters() {
  $("countDrivers").textContent = state.drivers.length;
  $("countTractors").textContent = state.tractors.length;
  $("countTrailers").textContent = state.trailers.length;
}

/* ==================== NAVIGAZIONE MACRO ==================== */
function switchMacro(macro) {
  currentMacro = macro;
  $("btnMacroOp").classList.toggle("active", macro === "op");
  $("btnMacroDb").classList.toggle("active", macro === "db");
  $("opSubNav").classList.toggle("hidden", macro !== "op");
  $("btnOpenPrintModal").classList.toggle("hidden", macro !== "op");
  $("macroTitle").textContent = macro === "op" ? "Operativo & Compensi" : "Database Flotta";
  $("macroOpSection").classList.toggle("hidden", macro !== "op");
  $("macroDbSection").classList.toggle("hidden", macro !== "db");
  if (macro === "op") renderOp();
  else {
    closeAllModals();
    updateDbToolbar();
    renderDb();
  }
}

function switchOpSub(sub) {
  currentOpSub = sub;
  document.querySelectorAll(".sub-pill").forEach((b) => b.classList.toggle("active", b.dataset.op === sub));
  $("opTripsView").classList.toggle("hidden", sub !== "trips");
  $("opCompView").classList.toggle("hidden", sub !== "comp");
  $("opRatesView").classList.toggle("hidden", sub !== "rates");
  renderOp();
}

function renderOp() {
  syncDatalists();
  if (currentOpSub === "trips") renderTrips();
  else if (currentOpSub === "comp") renderComp();
  else renderRates();
}

function syncDatalists() {
  $("rateSuggestionsList").innerHTML = state.rates.map((r) => `<option value="${esc(r.name)}"></option>`).join("");
  const models = [...new Set([...state.tractors, ...state.trailers].map((v) => v.model).filter(Boolean))];
  $("modelSuggestionsList").innerHTML = models.map((m) => `<option value="${esc(m)}"></option>`).join("");
}

/* ==================== OPERATIVO: VIAGGI & RITIRI ==================== */
function getDaySheet(iso) {
  if (!state.dailySheets[iso]) state.dailySheets[iso] = { ritiri: [], viaggi: [] };
  return state.dailySheets[iso];
}
function findRate(name) {
  const c = String(name || "").trim().toLowerCase();
  if (!c) return null;
  return state.rates.find((r) => r.name.toLowerCase() === c) || state.rates.find((r) => r.name.toLowerCase().includes(c)) || null;
}
function ensureRowStops(row) {
  if (!Array.isArray(row.stopsList) || !row.stopsList.length) {
    row.stopsList = [{ name: row.route || "", price: Number(row.tripPrice) || 0, driverPay: Number(row.driverPay) || 0 }];
  }
  if (row.nearbyMulti === undefined) row.nearbyMulti = true;
  if (row.extraFee === undefined) row.extraFee = DEFAULT_MULTI_STOP_FEE;
}
function calcRowTotals(row) {
  ensureRowStops(row);
  const valid = row.stopsList.filter((s) => String(s.name || "").trim());
  if (!valid.length) return { trip: Number(row.tripPrice) || 0, pay: Number(row.driverPay) || 0 };
  const prices = valid.map((s) => Number(s.price) || 0);
  const maxP = Math.max(...prices);
  const trip = valid.length > 1 ? (row.nearbyMulti ? maxP + (Number(row.extraFee) || 0) : prices.reduce((a, b) => a + b, 0)) : maxP;
  const pay = Math.max(...valid.map((s) => Number(s.driverPay) || 0));
  return { trip, pay };
}
function effectiveTrip(row) { return row.manualPrice ? (Number(row.tripPrice) || 0) : calcRowTotals(row).trip; }
function effectivePay(row) { return row.manualPay ? (Number(row.driverPay) || 0) : calcRowTotals(row).pay; }

function getAtt(iso, dId) { return state.attendanceByDate[iso]?.[dId] || ""; }
function setAtt(iso, dId, code) {
  const ym = iso.slice(0, 7);
  if (state.lockedMonths[ym]) { alert("Mese bloccato: sbloccalo in Compensi per modificare."); return; }
  if (!state.attendanceByDate[iso]) state.attendanceByDate[iso] = {};
  if (!code) delete state.attendanceByDate[iso][dId];
  else state.attendanceByDate[iso][dId] = code;
  saveState();
}

function addRow(type) {
  const sheet = getDaySheet(selectedDate);
  const eligible = state.drivers.filter((d) => !d.excludeFromTrips && getAtt(selectedDate, d.id) !== "F" && getAtt(selectedDate, d.id) !== "M");
  const used = new Set(sheet[type].map((r) => r.driverId));
  const drv = eligible.find((d) => !used.has(d.id)) || eligible[0] || null;
  sheet[type].push({
    id: `${type}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    driverId: drv ? drv.id : "",
    vehicleId: drv ? (drv.vehicleId || "") : "",
    stopsList: [{ name: "", price: 0, driverPay: 0 }],
    nearbyMulti: true,
    extraFee: DEFAULT_MULTI_STOP_FEE,
    manualPrice: false,
    manualPay: false,
    note: "",
    stops: "1",
    confirmed: false
  });
  saveState();
  renderTrips();
}

function renderAbsenceChips() {
  const ferieWrap = $("dayFerieChips");
  const malWrap = $("dayMalattiaChips");
  if (!ferieWrap || !malWrap) return;
  ferieWrap.innerHTML = "";
  malWrap.innerHTML = "";

  state.drivers.forEach((d) => {
    const code = getAtt(selectedDate, d.id);

    const fBtn = document.createElement("button");
    fBtn.type = "button";
    fBtn.className = `leave-chip chip-f ${code === "F" ? "active" : ""}`;
    fBtn.textContent = driverLabel(d);
    fBtn.addEventListener("click", () => {
      setAtt(selectedDate, d.id, code === "F" ? "" : "F");
      renderTrips();
    });
    ferieWrap.appendChild(fBtn);

    const mBtn = document.createElement("button");
    mBtn.type = "button";
    mBtn.className = `leave-chip chip-m ${code === "M" ? "active" : ""}`;
    mBtn.textContent = driverLabel(d);
    mBtn.addEventListener("click", () => {
      setAtt(selectedDate, d.id, code === "M" ? "" : "M");
      renderTrips();
    });
    malWrap.appendChild(mBtn);
  });
}

function renderRestDrawer() {
  $("restCalculatorsList").innerHTML = "";
  state.drivers.forEach((d) => {
    const r = state.restByDriver[d.id] || { endTurn: "", startTurn: "", prevReduced: false };
    const [ed, et] = (r.endTurn || "T18:00").split("T");
    const [sd, st] = (r.startTurn || "T06:00").split("T");
    const diffMin = r.endTurn && r.startTurn ? Math.round((new Date(r.startTurn) - new Date(r.endTurn)) / 60000) : NaN;
    let status = "Inserisci orari";
    if (!Number.isNaN(diffMin) && diffMin > 0) {
      const h = Math.floor(diffMin / 60), m = diffMin % 60;
      status = diffMin >= 2700 ? `${h}h ${m}m OK` : diffMin >= 1440 ? `${h}h ${m}m Ridotto (rec. ${Math.floor((2700 - diffMin) / 60)}h ${(2700 - diffMin) % 60}m)` : `${h}h ${m}m < 24h`;
    }
    const div = document.createElement("div");
    div.className = "rest-driver-row";
    div.innerHTML = `<strong>${esc(driverLabel(d))}</strong>
      <input type="date" class="input input-sm" data-ed value="${esc(ed || "")}" />
      <input type="time" step="900" class="input input-sm" data-et value="${esc((et || "18:00").slice(0, 5))}" />
      <input type="date" class="input input-sm" data-sd value="${esc(sd || "")}" />
      <input type="time" step="900" class="input input-sm" data-st value="${esc((st || "06:00").slice(0, 5))}" />
      <span class="rest-badge rest-neutral">${esc(status)}</span>`;
    const upd = () => {
      state.restByDriver[d.id] = {
        endTurn: div.querySelector("[data-ed]").value ? `${div.querySelector("[data-ed]").value}T${div.querySelector("[data-et]").value}` : "",
        startTurn: div.querySelector("[data-sd]").value ? `${div.querySelector("[data-sd]").value}T${div.querySelector("[data-st]").value}` : "",
        prevReduced: false
      };
      saveState();
      renderRestDrawer();
    };
    div.querySelectorAll("input").forEach((i) => i.addEventListener("change", upd));
    $("restCalculatorsList").appendChild(div);
  });
}

function renderRows(type, tbody) {
  const sheet = getDaySheet(selectedDate);
  const rows = sheet[type];
  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="9" class="empty-row-cell">Nessuna riga. Usa <strong>+ Riga</strong>.</td></tr>`;
    return;
  }
  tbody.innerHTML = "";
  rows.forEach((row) => {
    ensureRowStops(row);
    const tr = document.createElement("tr");
    if (type === "ritiri") tr.classList.add("row-ritiro");
    if (row.confirmed) tr.classList.add("row-confirmed");

    const drvOpts = `<option value="">—</option>` + state.drivers
      .filter((d) => !d.excludeFromTrips || d.id === row.driverId)
      .map((d) => `<option value="${d.id}" ${d.id === row.driverId ? "selected" : ""}>${esc(driverLabel(d))}</option>`).join("");
    const vehOpts = `<option value="">—</option>` + state.tractors
      .map((t) => `<option value="${t.id}" ${t.id === row.vehicleId ? "selected" : ""}>${esc(t.plate)} · ${esc(t.brand)}</option>`).join("");

    const stopsHtml = row.stopsList.map((s, idx) => `
      <div class="multi-stop-item">
        <input list="rateSuggestionsList" class="cell-input stop-name-input ${type === "ritiri" ? "text-ritiro" : ""}" data-sn="${idx}" value="${esc(s.name)}" placeholder="Scrivi o scegli..." />
        <input type="number" step="0.01" class="cell-input stop-price-input" data-sp="${idx}" value="${s.price || ""}" placeholder="€" />
        ${row.stopsList.length > 1 ? `<button type="button" class="stop-rm-btn" data-rm="${idx}">−</button>` : ""}
      </div>`).join("");

    tr.innerHTML = `
      <td><select class="cell-select" data-drv>${drvOpts}</select></td>
      <td><select class="cell-select cell-plate" data-veh>${vehOpts}</select></td>
      <td>
        <div class="multi-stops-stack">${stopsHtml}</div>
        <div class="multi-stops-footer">
          <button type="button" class="mini-link-btn" data-add-stop>+ Tappa</button>
          <button type="button" class="mini-link-btn mini-save-btn" data-save-rate>Salva in listino</button>
          <label class="mini-check"><input type="checkbox" data-near ${row.nearbyMulti ? "checked" : ""} />Vicini +<input type="number" step="0.01" class="mini-fee-input" data-fee value="${row.extraFee}" />€</label>
        </div>
      </td>
      <td><input class="cell-input cell-note-red" data-note value="${esc(row.note)}" placeholder="Note..." /></td>
      <td><input class="cell-input cell-center" data-stops value="${esc(row.stops || row.stopsList.length)}" /></td>
      <td><input type="number" step="0.01" class="cell-input cell-num ${row.manualPrice ? "is-manual" : ""}" data-tp value="${effectiveTrip(row) || ""}" /></td>
      <td><input type="number" step="0.01" class="cell-input cell-num ${row.manualPay ? "is-manual" : ""}" data-dp value="${effectivePay(row) || ""}" /></td>
      <td style="text-align:center;"><button type="button" class="ok-toggle-btn ${row.confirmed ? "is-ok" : ""}" data-ok>${row.confirmed ? "OK" : "—"}</button></td>
      <td style="text-align:center;"><button type="button" class="row-del-btn" data-del>✕</button></td>`;

    tr.querySelector("[data-drv]").addEventListener("change", (e) => {
      row.driverId = e.target.value;
      const d = state.drivers.find((x) => x.id === row.driverId);
      if (d?.vehicleId) row.vehicleId = d.vehicleId;
      saveState(); renderTrips();
    });
    tr.querySelector("[data-veh]").addEventListener("change", (e) => { row.vehicleId = e.target.value; saveState(); });
    tr.querySelectorAll("[data-sn]").forEach((inp) => {
      const i = Number(inp.dataset.sn);
      inp.addEventListener("change", () => {
        row.stopsList[i].name = inp.value;
        const m = findRate(inp.value);
        if (m && m.name.toLowerCase() === inp.value.trim().toLowerCase()) {
          row.stopsList[i].price = Number(m.price) || 0;
          row.stopsList[i].driverPay = Number(m.driverPay) || 0;
          row.extraFee = Number(m.extraFee) ?? DEFAULT_MULTI_STOP_FEE;
          row.manualPrice = false; row.manualPay = false;
        }
        saveState(); renderTrips();
      });
    });
    tr.querySelectorAll("[data-sp]").forEach((inp) => {
      const i = Number(inp.dataset.sp);
      inp.addEventListener("input", () => { row.stopsList[i].price = parseFloat(inp.value) || 0; row.manualPrice = false; saveState(); updateTotals(); });
    });
    tr.querySelector("[data-add-stop]").addEventListener("click", () => { row.stopsList.push({ name: "", price: 0, driverPay: 0 }); saveState(); renderTrips(); });
    tr.querySelectorAll("[data-rm]").forEach((b) => b.addEventListener("click", () => { row.stopsList.splice(Number(b.dataset.rm), 1); saveState(); renderTrips(); }));
    tr.querySelector("[data-save-rate]").addEventListener("click", () => {
      const name = row.stopsList.map((s) => s.name.trim()).filter(Boolean).join(" + ");
      if (!name) return alert("Inserisci prima una voce.");
      const idx = state.rates.findIndex((r) => r.name.toLowerCase() === name.toLowerCase());
      const rec = { id: idx >= 0 ? state.rates[idx].id : `rt_${Date.now()}`, type, name, zone: "", price: effectiveTrip(row), driverPay: effectivePay(row), extraFee: row.extraFee };
      if (idx >= 0) state.rates[idx] = rec; else state.rates.unshift(rec);
      saveState(); syncDatalists(); alert(`Salvato in listino: ${name}`);
    });
    tr.querySelector("[data-near]").addEventListener("change", (e) => { row.nearbyMulti = e.target.checked; row.manualPrice = false; saveState(); renderTrips(); });
    tr.querySelector("[data-fee]").addEventListener("change", (e) => { row.extraFee = parseFloat(e.target.value) || 0; row.manualPrice = false; saveState(); renderTrips(); });
    tr.querySelector("[data-note]").addEventListener("input", (e) => { row.note = e.target.value; saveState(); });
    tr.querySelector("[data-stops]").addEventListener("input", (e) => { row.stops = e.target.value; saveState(); });
    tr.querySelector("[data-tp]").addEventListener("input", (e) => { row.tripPrice = e.target.value; row.manualPrice = true; saveState(); updateTotals(); });
    tr.querySelector("[data-dp]").addEventListener("input", (e) => { row.driverPay = e.target.value; row.manualPay = true; saveState(); updateTotals(); });
    tr.querySelector("[data-ok]").addEventListener("click", () => { row.confirmed = !row.confirmed; saveState(); renderTrips(); });
    tr.querySelector("[data-del]").addEventListener("click", () => { sheet[type] = sheet[type].filter((r) => r.id !== row.id); saveState(); renderTrips(); });
    tbody.appendChild(tr);
  });
}

function updateTotals() {
  const sh = getDaySheet(selectedDate);
  const rT = sh.ritiri.reduce((a, r) => a + effectiveTrip(r), 0);
  const vT = sh.viaggi.reduce((a, r) => a + effectiveTrip(r), 0);
  const dT = [...sh.ritiri, ...sh.viaggi].reduce((a, r) => a + effectivePay(r), 0);
  $("totalRitiriAmount").textContent = formatEuro(rT);
  $("totalViaggiAmount").textContent = formatEuro(vT);
  $("grandTotalViaggi").textContent = formatEuro(rT + vT);
  $("grandTotalAutisti").textContent = formatEuro(dT);
}

function renderTrips() {
  $("tripDateInput").value = selectedDate;
  $("selectedDateLabel").textContent = new Date(`${selectedDate}T00:00:00`).toLocaleDateString("it-IT", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
  const badge = formatDateIT(selectedDate);
  $("ritiriDateBadge").textContent = badge;
  $("viaggiDateBadge").textContent = badge;
  renderAbsenceChips();
  renderRestDrawer();
  renderRows("ritiri", $("ritiriTableBody"));
  renderRows("viaggi", $("viaggiTableBody"));
  updateTotals();
}

/* ==================== COMPENSI (GIORNALIERO / SETTIMANALE / MENSILE) ==================== */
function getWeekBounds(iso) {
  const cur = new Date(`${iso}T00:00:00`);
  const mon = new Date(cur);
  mon.setDate(cur.getDate() - ((cur.getDay() + 6) % 7));
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  const toISO = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  return { monISO: toISO(mon), sunISO: toISO(sun) };
}

function inCompPeriod(iso) {
  if (compGranularity === "day") return iso === selectedDate;
  if (compGranularity === "week") {
    const { monISO, sunISO } = getWeekBounds(selectedDate);
    return iso >= monISO && iso <= sunISO;
  }
  return iso.startsWith(selectedMonth);
}

function updateCompGranularityUI() {
  document.querySelectorAll(".comp-gran").forEach((b) => {
    const isActive = b.dataset.gran === compGranularity;
    b.classList.toggle("btn-primary", isActive);
    b.classList.toggle("btn-ghost", !isActive);
  });
  $("compDayControls")?.classList.toggle("hidden", compGranularity !== "day");
  $("compWeekControls")?.classList.toggle("hidden", compGranularity !== "week");
  $("compMonthControls")?.classList.toggle("hidden", compGranularity !== "month");
}

function renderComp() {
  updateCompGranularityUI();
  $("monthPickerInput").value = selectedMonth;
  if ($("compDayInput")) $("compDayInput").value = selectedDate;
  if ($("compWeekInput")) $("compWeekInput").value = selectedDate;

  const { monISO, sunISO } = getWeekBounds(selectedDate);
  if ($("compWeekRangeLabel")) {
    $("compWeekRangeLabel").textContent = `${formatDateIT(monISO)} – ${formatDateIT(sunISO)}`;
  }

  const granLabels = {
    day: `Giornaliero (${formatDateIT(selectedDate)})`,
    week: `Settimanale (${formatDateIT(monISO)} – ${formatDateIT(sunISO)})`,
    month: `Mensile (${formatYM(selectedMonth)})`
  };
  $("compPeriodTitle").textContent = `Riepilogo compensi — ${granLabels[compGranularity]}`;

  const locked = Boolean(state.lockedMonths[selectedMonth]);
  $("btnToggleLockMonth").textContent = locked ? "Mese BLOCCATO (clicca per sbloccare)" : "Blocca mese";

  const stats = {};
  state.drivers.forEach((d) => (stats[d.id] = { n: 0, trip: 0, pay: 0, F: 0, M: 0, c104: 0 }));
  Object.entries(state.dailySheets).forEach(([iso, sh]) => {
    if (!inCompPeriod(iso)) return;
    [...(sh.ritiri || []), ...(sh.viaggi || [])].forEach((r) => {
      if (r.driverId && stats[r.driverId]) {
        stats[r.driverId].n++;
        stats[r.driverId].trip += effectiveTrip(r);
        stats[r.driverId].pay += effectivePay(r);
      }
    });
  });

  const [y, m] = selectedMonth.split("-").map(Number);
  const days = new Date(y, m, 0).getDate();
  for (let day = 1; day <= days; day++) {
    const iso = `${selectedMonth}-${String(day).padStart(2, "0")}`;
    state.drivers.forEach((d) => {
      const c = getAtt(iso, d.id);
      if (c === "F") stats[d.id].F++;
      if (c === "M") stats[d.id].M++;
      if (c === "104") stats[d.id].c104++;
    });
  }

  $("compSummaryBody").innerHTML = state.drivers.map((d) => {
    const s = stats[d.id];
    const note = state.monthlyNotes[selectedMonth]?.[d.id] || "";
    return `<tr>
      <td><strong>${esc(d.fullName)}</strong></td>
      <td style="text-align:right;">${s.n}</td>
      <td style="text-align:right;font-weight:700;">${formatEuro(s.trip)}</td>
      <td style="text-align:right;font-weight:700;color:#15803d;">${formatEuro(s.pay)}</td>
      <td style="text-align:center;">104:${s.c104} · F:${s.F} · M:${s.M}</td>
      <td><input class="cell-input" data-mn="${d.id}" value="${esc(note)}" /></td>
    </tr>`;
  }).join("");
  $("compSummaryBody").querySelectorAll("[data-mn]").forEach((inp) => inp.addEventListener("input", () => {
    if (!state.monthlyNotes[selectedMonth]) state.monthlyNotes[selectedMonth] = {};
    state.monthlyNotes[selectedMonth][inp.dataset.mn] = inp.value;
    saveState();
  }));

  const cycle = ["", "104", "F", "M"];
  let head = `<tr><th class="sticky-col">Autista</th>`;
  for (let day = 1; day <= days; day++) {
    const isSun = new Date(y, m - 1, day).getDay() === 0;
    head += `<th class="day-th ${isSun ? "is-sunday" : ""}">${day}</th>`;
  }
  head += `</tr>`;
  const body = state.drivers.map((d) => {
    let cells = `<td class="sticky-col"><strong>${esc(driverLabel(d))}</strong></td>`;
    for (let day = 1; day <= days; day++) {
      const iso = `${selectedMonth}-${String(day).padStart(2, "0")}`;
      const c = getAtt(iso, d.id);
      cells += `<td class="matrix-cell ${c ? `cell-${c.toLowerCase()}` : ""}" data-d="${iso}" data-id="${d.id}">${c}</td>`;
    }
    return `<tr>${cells}</tr>`;
  }).join("");
  $("attendanceMatrixTable").innerHTML = `<thead>${head}</thead><tbody>${body}</tbody>`;
  $("attendanceMatrixTable").querySelectorAll(".matrix-cell").forEach((td) => td.addEventListener("click", () => {
    setAtt(td.dataset.d, td.dataset.id, cycle[(cycle.indexOf(getAtt(td.dataset.d, td.dataset.id)) + 1) % cycle.length]);
    renderComp();
  }));
}

  const stats = {};
  state.drivers.forEach((d) => (stats[d.id] = { n: 0, trip: 0, pay: 0, F: 0, M: 0, c104: 0 }));
  Object.entries(state.dailySheets).forEach(([iso, sh]) => {
    if (!inCompPeriod(iso)) return;
    [...(sh.ritiri || []), ...(sh.viaggi || [])].forEach((r) => {
      if (r.driverId && stats[r.driverId]) {
        stats[r.driverId].n++;
        stats[r.driverId].trip += effectiveTrip(r);
        stats[r.driverId].pay += effectivePay(r);
      }
    });
  });

  const [y, m] = selectedMonth.split("-").map(Number);
  const days = new Date(y, m, 0).getDate();
  for (let day = 1; day <= days; day++) {
    const iso = `${selectedMonth}-${String(day).padStart(2, "0")}`;
    state.drivers.forEach((d) => {
      const c = getAtt(iso, d.id);
      if (c === "F") stats[d.id].F++;
      if (c === "M") stats[d.id].M++;
      if (c === "104") stats[d.id].c104++;
    });
  }

  $("compSummaryBody").innerHTML = state.drivers.map((d) => {
    const s = stats[d.id];
    const note = state.monthlyNotes[selectedMonth]?.[d.id] || "";
    return `<tr>
      <td><strong>${esc(d.fullName)}</strong></td>
      <td style="text-align:right;">${s.n}</td>
      <td style="text-align:right;font-weight:700;">${formatEuro(s.trip)}</td>
      <td style="text-align:right;font-weight:700;color:#15803d;">${formatEuro(s.pay)}</td>
      <td style="text-align:center;">F:${s.F} · M:${s.M} · 104:${s.c104}</td>
      <td><input class="cell-input" data-mn="${d.id}" value="${esc(note)}" /></td>
    </tr>`;
  }).join("");
  $("compSummaryBody").querySelectorAll("[data-mn]").forEach((inp) => inp.addEventListener("input", () => {
    if (!state.monthlyNotes[selectedMonth]) state.monthlyNotes[selectedMonth] = {};
    state.monthlyNotes[selectedMonth][inp.dataset.mn] = inp.value;
    saveState();
  }));

  // 104 come prima voce nel ciclo presenze
  const cycle = ["", "104", "F", "M"];
  let head = `<tr><th class="sticky-col">Autista</th>`;
  for (let day = 1; day <= days; day++) {
    const isSun = new Date(y, m - 1, day).getDay() === 0;
    head += `<th class="day-th ${isSun ? "is-sunday" : ""}">${day}</th>`;
  }
  head += `</tr>`;
  const body = state.drivers.map((d) => {
    let cells = `<td class="sticky-col"><strong>${esc(driverLabel(d))}</strong></td>`;
    for (let day = 1; day <= days; day++) {
      const iso = `${selectedMonth}-${String(day).padStart(2, "0")}`;
      const c = getAtt(iso, d.id);
      cells += `<td class="matrix-cell ${c ? `cell-${c.toLowerCase()}` : ""}" data-d="${iso}" data-id="${d.id}">${c}</td>`;
    }
    return `<tr>${cells}</tr>`;
  }).join("");
  $("attendanceMatrixTable").innerHTML = `<thead>${head}</thead><tbody>${body}</tbody>`;
  $("attendanceMatrixTable").querySelectorAll(".matrix-cell").forEach((td) => td.addEventListener("click", () => {
    setAtt(td.dataset.d, td.dataset.id, cycle[(cycle.indexOf(getAtt(td.dataset.d, td.dataset.id)) + 1) % cycle.length]);
    renderComp();
  }));
}

/* ==================== TARIFFE ==================== */
function renderRates() {
  syncDatalists();
  const q = ($("rateSearchInput").value || "").toLowerCase();
  const list = state.rates.filter((r) => `${r.name} ${r.zone}`.toLowerCase().includes(q));
  $("ratesTableBody").innerHTML = list.map((r) => `<tr>
    <td>${esc(r.type)}</td><td><strong>${esc(r.name)}</strong></td><td>${esc(r.zone)}</td>
    <td style="text-align:right;">${formatEuro(r.price)}</td><td style="text-align:right;">${formatEuro(r.driverPay)}</td><td style="text-align:right;">${formatEuro(r.extraFee)}</td>
    <td><button class="btn btn-sm btn-ghost" data-er="${r.id}">Mod</button><button class="row-del-btn" data-dr="${r.id}">✕</button></td>
  </tr>`).join("");
  $("ratesTableBody").querySelectorAll("[data-er]").forEach((b) => b.addEventListener("click", () => {
    const r = state.rates.find((x) => x.id === b.dataset.er);
    if (!r) return;
    editingRateId = r.id; $("rateTypeInput").value = r.type; $("rateNameInput").value = r.name;
    $("rateZoneInput").value = r.zone; $("ratePriceInput").value = r.price; $("rateDriverPayInput").value = r.driverPay; $("rateExtraStopInput").value = r.extraFee;
  }));
  $("ratesTableBody").querySelectorAll("[data-dr]").forEach((b) => b.addEventListener("click", () => {
    state.rates = state.rates.filter((x) => x.id !== b.dataset.dr); saveState(); renderRates();
  }));
}

/* ==================== DATABASE FLOTTA (MODALI + ORDINAMENTI COMPLETI) ==================== */
function fillYMSelects() {
  const curY = new Date().getFullYear();
  const mOpts = `<option value="">MM</option>` + Array.from({ length: 12 }, (_, i) => {
    const v = String(i + 1).padStart(2, "0"); return `<option value="${v}">${v}</option>`;
  }).join("");
  const yOpts = `<option value="">AAAA</option>` + Array.from({ length: 10 }, (_, i) => `<option value="${curY - 1 + i}">${curY - 1 + i}</option>`).join("");
  ["revMonthSel", "tachoMonthSel", "atpMonthSel"].forEach((id) => ($(id).innerHTML = mOpts));
  ["revYearSel", "tachoYearSel", "atpYearSel"].forEach((id) => ($(id).innerHTML = yOpts));
}
function setYM(mId, yId, ym) {
  const [y, m] = (ym || "").split("-");
  $(mId).value = m || ""; $(yId).value = y || "";
}
function getYM(mId, yId) {
  return ($(mId).value && $(yId).value) ? `${$(yId).value}-${$(mId).value}` : "";
}

function toggleRentalField() {
  const isRental = $("statusInput").value === "noleggio";
  const rentalLabel = $("rentalToInput").closest(".field");
  if (rentalLabel) rentalLabel.classList.toggle("hidden", !isRental);
}

function closeAllModals() {
  $("driverForm").classList.add("hidden");
  $("driverForm").classList.remove("floating-modal");
  $("fleetForm").classList.add("hidden");
  $("fleetForm").classList.remove("floating-modal");
  $("vehicleDetailDrawer").classList.add("hidden");
  $("vehicleDetailDrawer").classList.remove("floating-modal");
}

function updateDbToolbar() {
  const isDrv = activeDbTab === "drivers";
  const isTr = activeDbTab === "tractors";
  $("statusFilterSelect").classList.toggle("hidden", isDrv);

  if (isDrv) {
    $("sortSelect").innerHTML = `
      <option value="name_asc">Nome (A-Z)</option>
      <option value="name_desc">Nome (Z-A)</option>
      <option value="lic_asc">Patente (scadenza più vicina)</option>
      <option value="tacho_card_asc">Tessera tachigrafica (scadenza più vicina)</option>
    `;
  } else if (isTr) {
    $("sortSelect").innerHTML = `
      <option value="plate_asc">Targa (A-Z)</option>
      <option value="plate_desc">Targa (Z-A)</option>
      <option value="year_desc">Anno (più recenti prima)</option>
      <option value="year_asc">Anno (meno recenti prima)</option>
      <option value="rev_asc">Revisione (scadenza più vicina)</option>
      <option value="tacho_asc">Cronotachigrafo (scadenza più vicina)</option>
    `;
  } else {
    $("sortSelect").innerHTML = `
      <option value="plate_asc">Targa (A-Z)</option>
      <option value="plate_desc">Targa (Z-A)</option>
      <option value="year_desc">Anno (più recenti prima)</option>
      <option value="year_asc">Anno (meno recenti prima)</option>
      <option value="rev_asc">Revisione (scadenza più vicina)</option>
      <option value="atp_asc">ATP (scadenza più vicina)</option>
    `;
  }
}

function findSimilarPlates(plate) {
  const c = plate.trim().toUpperCase();
  if (c.length < 3) return [];
  return [...state.tractors, ...state.trailers]
    .map((v) => v.plate.toUpperCase())
    .filter((p) => p !== c && (p.includes(c.slice(0, 4)) || p.slice(-3) === c.slice(-3)));
}

function revColorClass(ym) {
  if (!ym) return "";
  const [y, m] = ym.split("-").map(Number);
  const now = new Date();
  const diff = (y * 12 + (m - 1)) - (now.getFullYear() * 12 + now.getMonth());
  if (diff < 0) return "deadline-expired";
  if (diff <= 1) return "deadline-soon";
  return "deadline-ok";
}

function getVehicleFinanceForMonth(v, ym) {
  const invoices = (v.invoices || []).filter((i) => i.month === ym);
  const incomes = (v.rentalIncomes || []).filter((i) => i.month === ym);
  const expenseTotal = invoices.reduce((a, i) => a + (Number(i.amount) || 0), 0);
  const incomeTotal = incomes.reduce((a, i) => a + (Number(i.amount) || 0), 0);
  return {
    invoices,
    incomes,
    expenseTotal,
    incomeTotal,
    netTotal: incomeTotal - expenseTotal
  };
}

function renderDb() {
  updateCounters();
  const q = ($("searchInput").value || "").toLowerCase();
  const sort = $("sortSelect").value;
  $("cardsList").innerHTML = "";

  if (activeDbTab === "drivers") {
    const list = [...state.drivers].filter((d) => `${d.fullName} ${d.nickname} ${d.phone || ""}`.toLowerCase().includes(q));
    list.sort((a, b) => {
      if (sort === "name_desc") return driverLabel(b).localeCompare(driverLabel(a), "it");
      if (sort === "lic_asc") return (a.licenseExpiry || "9999-12-31").localeCompare(b.licenseExpiry || "9999-12-31");
      if (sort === "tacho_card_asc") return (a.cqcExpiry || "9999-12-31").localeCompare(b.cqcExpiry || "9999-12-31");
      return driverLabel(a).localeCompare(driverLabel(b), "it");
    });

    list.forEach((d) => {
      const veh = state.tractors.find((t) => t.id === d.vehicleId);
      const art = document.createElement("article");
      art.className = "vehicle-card";
      art.innerHTML = `<div class="vehicle-top">
        <div><div class="brand-name">${esc(driverLabel(d))}</div><div class="model-name">${esc(d.fullName)}${d.excludeFromTrips ? " · Escluso viaggi" : ""}</div></div>
        ${veh ? `<button type="button" class="license-plate plate-link" data-jump="${esc(veh.plate)}" title="Cerca subito ${esc(veh.plate)} nei trattori"><span class="plate-eu">I</span><span class="plate-number">${esc(veh.plate)}</span></button>` : `<span class="status-pill status-fermo">Nessun mezzo</span>`}
      </div>
      <div class="vehicle-details-grid">
        <div class="meta-line">Tel: <strong>${esc(d.phone || "—")}</strong></div>
        <div class="meta-line">Patente: <strong>${formatDateIT(d.licenseExpiry)}</strong></div>
        <div class="meta-line">Tessera tachigrafica: <strong>${formatDateIT(d.cqcExpiry)}</strong></div>
      </div>
      <div class="card-actions"><button class="btn btn-ghost" data-e="${d.id}">Modifica</button><button class="btn btn-danger" data-d="${d.id}">Elimina</button></div>`;
      art.querySelector("[data-jump]")?.addEventListener("click", (e) => {
        const plate = e.currentTarget.dataset.jump;
        activeDbTab = "tractors";
        document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === "tractors"));
        $("searchInput").value = plate;
        updateDbToolbar();
        renderDb();
      });
      art.querySelector("[data-e]").addEventListener("click", () => openDriverForm(d));
      art.querySelector("[data-d]").addEventListener("click", () => { state.drivers = state.drivers.filter((x) => x.id !== d.id); saveState(); renderDb(); });
      $("cardsList").appendChild(art);
    });
    return;
  }

  const kind = activeDbTab;
  const stFilter = $("statusFilterSelect").value;
  const list = [...state[kind]].filter((v) => (stFilter === "all" || v.status === stFilter) && `${v.plate} ${v.brand} ${v.model}`.toLowerCase().includes(q));
  list.sort((a, b) => {
    if (sort === "plate_desc") return b.plate.localeCompare(a.plate, "it");
    if (sort === "year_desc") return (b.year ?? -1) - (a.year ?? -1);
    if (sort === "year_asc") return (a.year ?? 9999) - (b.year ?? 9999);
    if (sort === "rev_asc") return (a.revYM || "9999-12").localeCompare(b.revYM || "9999-12");
    if (sort === "tacho_asc") return (a.tachoYM || "9999-12").localeCompare(b.tachoYM || "9999-12");
    if (sort === "atp_asc") return (a.atpYM || "9999-12").localeCompare(b.atpYM || "9999-12");
    return a.plate.localeCompare(b.plate, "it");
  });

  list.forEach((v) => {
    const attachedTractor = kind === "trailers" ? state.tractors.find((t) => t.trailerId === v.id) : null;
    const fin = getVehicleFinanceForMonth(v, selectedMonth);
    const visirunUrl = getVisirunUrl(v);
    const art = document.createElement("article");
    art.className = "vehicle-card";
    art.innerHTML = `<div class="vehicle-top">
      <div class="brand-box"><img src="${BRAND_LOGOS[v.brand] || BRAND_LOGOS.Altro}" class="brand-logo" alt="" /><div><div class="brand-name">${esc(v.brand)}</div><div class="model-name">${esc(v.model || "—")}</div></div></div>
      <div class="vehicle-right">
        <div class="license-plate"><span class="plate-eu">I</span><span class="plate-number">${esc(v.plate)}</span></div>
        <span class="status-pill status-${v.status}">${esc(v.status)}</span>
      </div>
    </div>
    <div class="vehicle-details-grid">
      <div class="meta-line ${revColorClass(v.revYM)}">Rev. scad.: <strong>${formatYM(v.revYM)}</strong></div>
      <div class="meta-line">Ultima rev.: <strong>${formatDateIT(v.lastRevDate)}</strong> · Pren.: <strong>${formatDateIT(v.bookedRevDate)}</strong></div>
      ${kind === "tractors" ? `<div class="meta-line ${revColorClass(v.tachoYM)}">Cronotachigrafo: <strong>${formatYM(v.tachoYM)}</strong></div>` : `<div class="meta-line ${revColorClass(v.atpYM)}">ATP: <strong>${formatYM(v.atpYM)}</strong> · Trattore: <strong>${attachedTractor ? esc(attachedTractor.plate) : "—"}</strong></div>`}
      ${v.status === "noleggio"
        ? `<div class="meta-line">Noleggiato a: <strong>${esc(v.rentalTo || "—")}</strong> · Entrate: <strong>${formatEuro(fin.incomeTotal)}</strong> · Uscite: <strong>${formatEuro(fin.expenseTotal)}</strong> · Saldo: <strong>${formatEuro(fin.netTotal)}</strong></div>`
        : `<div class="meta-line">Costo mese: <strong>${formatEuro(fin.expenseTotal)}</strong></div>`
      }
    </div>
    <div class="card-actions">
      <button class="btn btn-ghost" data-e="${v.id}">Modifica</button>
      <button class="btn btn-ghost" data-det="${v.id}">Storico &amp; Fatture</button>
      ${kind === "tractors" ? `<a class="btn btn-ghost" href="${visirunUrl}" target="_blank" rel="noopener">VisiRun${v.visirunCode ? ` (${esc(v.visirunCode)})` : ""}</a>` : ""}
      <button class="btn btn-danger" data-d="${v.id}">Elimina</button>
    </div>`;
    art.querySelector("[data-e]").addEventListener("click", () => openVehicleForm(v));
    art.querySelector("[data-det]").addEventListener("click", () => openDetail(kind, v.id));
    art.querySelector("[data-d]").addEventListener("click", () => { state[kind] = state[kind].filter((x) => x.id !== v.id); saveState(); renderDb(); });
    $("cardsList").appendChild(art);
  });
}

function openDriverForm(d = null) {
  closeAllModals();
  editingId = d ? d.id : null;
  $("driverForm").classList.remove("hidden");
  $("driverForm").classList.add("floating-modal");
  $("driverFormTitle").textContent = d ? "Modifica autista" : "Nuovo autista";
  $("driverFullNameInput").value = d?.fullName || "";
  $("driverNicknameInput").value = d?.nickname || "";
  $("driverPhoneInput").value = d?.phone || "";
  $("driverLicenseExpiryInput").value = d?.licenseExpiry || "";
  $("driverCqcExpiryInput").value = d?.cqcExpiry || "";
  $("driverExcludeTripsInput").checked = Boolean(d?.excludeFromTrips);
  $("driverVehicleSelect").innerHTML = `<option value="">—</option>` + state.tractors.map((t) => `<option value="${t.id}" ${t.id === d?.vehicleId ? "selected" : ""}>${esc(t.plate)}</option>`).join("");
}

function openVehicleForm(v = null) {
  closeAllModals();
  editingId = v ? v.id : null;
  const isTr = activeDbTab === "tractors";
  $("fleetForm").classList.remove("hidden");
  $("fleetForm").classList.add("floating-modal");
  $("formTitle").textContent = v ? `Modifica ${isTr ? "trattore" : "rimorchio"}` : `Nuovo ${isTr ? "trattore" : "rimorchio"}`;
  $("brandSelectField").classList.toggle("hidden", !isTr);
  $("brandTextField").classList.toggle("hidden", isTr);
  $("tachoField").classList.toggle("hidden", !isTr);
  $("atpField").classList.toggle("hidden", isTr);
  $("linkedTrailerField").classList.toggle("hidden", !isTr);
  if ($("visirunCodeField")) $("visirunCodeField").classList.toggle("hidden", !isTr);

  $("plateInput").value = v?.plate || "";
  $("brandSelect").value = v?.brand || "DAF";
  $("brandTextInput").value = v?.brand || "";
  $("modelInput").value = v?.model || "";
  $("yearInput").value = v?.year || "";
  $("lastRevDateInput").value = v?.lastRevDate || "";
  $("bookedRevDateInput").value = v?.bookedRevDate || "";
  setYM("revMonthSel", "revYearSel", v?.revYM);
  setYM("tachoMonthSel", "tachoYearSel", v?.tachoYM);
  setYM("atpMonthSel", "atpYearSel", v?.atpYM);
  $("statusInput").value = v?.status || "attivo";
  $("rentalToInput").value = v?.rentalTo || "";
  toggleRentalField();
  if ($("visirunCodeInput")) $("visirunCodeInput").value = v?.visirunCode || "";
  pendingPdfName = v?.pdfName || "";
  $("currentPdfLabel").textContent = pendingPdfName ? `Riferimento: ${pendingPdfName} (viewer in V7)` : "Nessun riferimento PDF";
  $("linkedTrailerSelect").innerHTML = `<option value="">—</option>` + state.trailers.map((r) => `<option value="${r.id}" ${r.id === v?.trailerId ? "selected" : ""}>${esc(r.plate)}</option>`).join("");
}

function openDetail(kind, id, ym = detailMonth || selectedMonth) {
  closeAllModals();
  detailVehicle = { kind, id };
  detailMonth = ym || selectedMonth;
  const v = state[kind].find((x) => x.id === id);
  if (!v) return;

  v.revisionHistory = v.revisionHistory || [];
  v.invoices = v.invoices || [];
  v.rentalIncomes = v.rentalIncomes || [];

  $("vehicleDetailDrawer").classList.remove("hidden");
  $("vehicleDetailDrawer").classList.add("floating-modal");
  $("detailTitle").textContent = `${v.plate} — ${v.brand} ${v.model || ""}`;
  $("detailMonthInput").value = detailMonth;
  $("invMonthLabel").textContent = detailMonth;

  const isRental = v.status === "noleggio";
  $("rentalIncomeBlock").classList.toggle("hidden", !isRental);

  $("histList").innerHTML = v.revisionHistory.map((h, i) => `<li><strong>${formatDateIT(h.date)}</strong> — ${esc(h.note)} <button type="button" class="row-del-btn" data-rmh="${i}">✕</button></li>`).join("");
  $("histList").querySelectorAll("[data-rmh]").forEach((btn) => btn.addEventListener("click", () => {
    v.revisionHistory.splice(Number(btn.dataset.rmh), 1);
    saveState(); openDetail(kind, id, detailMonth); renderDb();
  }));

  const fin = getVehicleFinanceForMonth(v, detailMonth);
  $("invList").innerHTML = fin.invoices.map((inv) => `<li>${esc(inv.desc)}: <strong>${formatEuro(inv.amount)}</strong> <button type="button" class="row-del-btn" data-rmi="${inv.id || inv.desc}">✕</button></li>`).join("");
  $("invList").querySelectorAll("[data-rmi]").forEach((btn, idx) => btn.addEventListener("click", () => {
    const target = fin.invoices[idx];
    v.invoices = v.invoices.filter((x) => x !== target);
    saveState(); openDetail(kind, id, detailMonth); renderDb();
  }));

  $("incList").innerHTML = fin.incomes.map((inc, idx) => `<li>${esc(inc.desc)}: <strong>${formatEuro(inc.amount)}</strong> <button type="button" class="row-del-btn" data-rmc="${idx}">✕</button></li>`).join("");
  $("incList").querySelectorAll("[data-rmc]").forEach((btn) => btn.addEventListener("click", () => {
    const target = fin.incomes[Number(btn.dataset.rmc)];
    v.rentalIncomes = v.rentalIncomes.filter((x) => x !== target);
    saveState(); openDetail(kind, id, detailMonth); renderDb();
  }));

  $("detailIncomeTotal").textContent = formatEuro(fin.incomeTotal);
  $("invMonthTotal").textContent = formatEuro(fin.expenseTotal);
  $("detailNetTotal").textContent = formatEuro(fin.netTotal);
}

/* ==================== STAMPA FOGLI CARTACEI ==================== */
function renderPrintSheets(startIso, count) {
  const ROWS_PER_DAY = 16;
  let html = "";
  for (let i = 0; i < count; i++) {
    const iso = shiftISO(startIso, i);
    const dayTitle = new Date(`${iso}T00:00:00`).toLocaleDateString("it-IT", {
      weekday: "long",
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    }).toUpperCase();

    const emptyRows = Array.from({ length: ROWS_PER_DAY }, () =>
      `<tr><td class="col-driver"></td><td class="col-plate"></td><td class="col-notes"></td></tr>`
    ).join("");

    html += `<div class="print-page">
      <div class="print-day-header">${esc(dayTitle)}</div>
      <table class="print-table print-booklet">
        <thead>
          <tr>
            <th class="col-driver">Autista</th>
            <th class="col-plate">Targa</th>
            <th class="col-notes">Ritiri / Viaggi / Note</th>
          </tr>
        </thead>
        <tbody>${emptyRows}</tbody>
      </table>
    </div>`;
  }
  $("printSheetArea").innerHTML = html;
  window.print();
}

/* ==================== EVENTI ==================== */
$("btnMacroOp").addEventListener("click", () => switchMacro("op"));
$("btnMacroDb").addEventListener("click", () => switchMacro("db"));
document.querySelectorAll(".sub-pill").forEach((b) => b.addEventListener("click", () => switchOpSub(b.dataset.op)));
document.querySelectorAll(".comp-gran").forEach((b) => b.addEventListener("click", () => {
  compGranularity = b.dataset.gran;
  document.querySelectorAll(".comp-gran").forEach((x) => x.classList.toggle("btn-primary", x === b));
  renderComp();
}));

$("btnCompPrevDay")?.addEventListener("click", () => { selectedDate = shiftISO(selectedDate, -1); renderComp(); });
$("btnCompNextDay")?.addEventListener("click", () => { selectedDate = shiftISO(selectedDate, 1); renderComp(); });
$("compDayInput")?.addEventListener("change", (e) => { if (e.target.value) { selectedDate = e.target.value; renderComp(); } });

$("btnCompPrevWeek")?.addEventListener("click", () => { selectedDate = shiftISO(selectedDate, -7); renderComp(); });
$("btnCompNextWeek")?.addEventListener("click", () => { selectedDate = shiftISO(selectedDate, 7); renderComp(); });
$("compWeekInput")?.addEventListener("change", (e) => { if (e.target.value) { selectedDate = e.target.value; renderComp(); } });
$("btnPrevDay").addEventListener("click", () => { selectedDate = shiftISO(selectedDate, -1); renderTrips(); });
$("btnToday").addEventListener("click", () => { selectedDate = getTodayISO(); renderTrips(); });
$("btnNextDay").addEventListener("click", () => { selectedDate = shiftISO(selectedDate, 1); renderTrips(); });
$("tripDateInput").addEventListener("change", (e) => { if (e.target.value) { selectedDate = e.target.value; renderTrips(); } });
$("btnToggleAbsenceBar").addEventListener("click", () => $("dayAbsencePanel").classList.toggle("hidden"));
$("btnToggleRestDrawer").addEventListener("click", () => $("weeklyRestPanel").classList.toggle("hidden"));
$("btnAddRitiro").addEventListener("click", () => addRow("ritiri"));
$("btnAddViaggio").addEventListener("click", () => addRow("viaggi"));

$("monthPickerInput").addEventListener("change", (e) => { if (e.target.value) { selectedMonth = e.target.value; renderComp(); } });
$("btnToggleLockMonth").addEventListener("click", () => { state.lockedMonths[selectedMonth] = !state.lockedMonths[selectedMonth]; saveState(); renderComp(); });
$("btnCopyCompSummary").addEventListener("click", () => {
  const txt = [...$("compSummaryBody").querySelectorAll("tr")].map((tr) => [...tr.children].map((td) => td.innerText.trim()).join("\t")).join("\n");
  navigator.clipboard?.writeText(txt);
  alert("Tabella copiata per Excel.");
});

$("rateForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const rec = { id: editingRateId || `rt_${Date.now()}`, type: $("rateTypeInput").value, name: $("rateNameInput").value.trim(), zone: $("rateZoneInput").value.trim(), price: parseFloat($("ratePriceInput").value) || 0, driverPay: parseFloat($("rateDriverPayInput").value) || 0, extraFee: parseFloat($("rateExtraStopInput").value) || 0 };
  if (editingRateId) state.rates = state.rates.map((x) => x.id === editingRateId ? rec : x);
  else state.rates.unshift(rec);
  editingRateId = null; $("rateForm").reset(); saveState(); renderRates();
});
$("btnResetRateForm").addEventListener("click", () => { editingRateId = null; $("rateForm").reset(); });
$("rateSearchInput").addEventListener("input", renderRates);

document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach((x) => x.classList.remove("active"));
  t.classList.add("active");
  activeDbTab = t.dataset.tab;
  $("searchInput").value = "";
  closeAllModals();
  updateDbToolbar();
  renderDb();
}));
$("btnToggleForm").addEventListener("click", () => (activeDbTab === "drivers" ? openDriverForm() : openVehicleForm()));
$("btnCancelDriverForm").addEventListener("click", closeAllModals);
$("btnCancelForm").addEventListener("click", closeAllModals);
$("btnCloseDetail").addEventListener("click", closeAllModals);
$("statusInput").addEventListener("change", toggleRentalField);
$("searchInput").addEventListener("input", renderDb);
$("statusFilterSelect").addEventListener("change", renderDb);
$("sortSelect").addEventListener("change", renderDb);
$("plateInput").addEventListener("input", () => {
  const sim = findSimilarPlates($("plateInput").value);
  $("similarPlateBanner").classList.toggle("hidden", !sim.length);
  $("similarPlateBanner").textContent = sim.length ? `Attenzione: targhe simili già presenti (${sim.join(", ")})` : "";
});
$("pdfInput").addEventListener("change", (e) => { pendingPdfName = e.target.files?.[0]?.name || ""; $("currentPdfLabel").textContent = pendingPdfName ? `Riferimento: ${pendingPdfName}` : ""; });

$("driverForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const rec = { id: editingId || `d_${Date.now()}`, fullName: $("driverFullNameInput").value.trim(), nickname: $("driverNicknameInput").value.trim(), phone: $("driverPhoneInput").value.trim(), licenseExpiry: $("driverLicenseExpiryInput").value, cqcExpiry: $("driverCqcExpiryInput").value, vehicleId: $("driverVehicleSelect").value, excludeFromTrips: $("driverExcludeTripsInput").checked };
  if (editingId) state.drivers = state.drivers.map((x) => x.id === editingId ? rec : x); else state.drivers.unshift(rec);
  saveState(); closeAllModals(); renderDb();
});

$("fleetForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const isTr = activeDbTab === "tractors";
  const old = editingId ? state[activeDbTab].find((x) => x.id === editingId) : null;
  const statusVal = $("statusInput").value;
  const rec = {
    id: editingId || `${isTr ? "t" : "r"}_${Date.now()}`,
    plate: $("plateInput").value.trim().toUpperCase(),
    brand: isTr ? $("brandSelect").value : ($("brandTextInput").value.trim() || "Rimorchio"),
    model: $("modelInput").value.trim(),
    year: Number($("yearInput").value) || null,
    lastRevDate: $("lastRevDateInput").value,
    bookedRevDate: $("bookedRevDateInput").value,
    revYM: getYM("revMonthSel", "revYearSel"),
    tachoYM: isTr ? getYM("tachoMonthSel", "tachoYearSel") : "",
    atpYM: !isTr ? getYM("atpMonthSel", "atpYearSel") : "",
    status: statusVal,
    rentalTo: statusVal === "noleggio" ? $("rentalToInput").value.trim() : "",
    visirunCode: isTr && $("visirunCodeInput") ? $("visirunCodeInput").value.trim() : "",
    trailerId: isTr ? $("linkedTrailerSelect").value : "",
    pdfName: pendingPdfName,
    revisionHistory: old?.revisionHistory || [],
    invoices: old?.invoices || []
  };
  if (editingId) state[activeDbTab] = state[activeDbTab].map((x) => x.id === editingId ? rec : x); else state[activeDbTab].unshift(rec);
  saveState(); closeAllModals(); renderDb();
});

$("btnAddHist").addEventListener("click", () => {
  if (!detailVehicle) return;
  const v = state[detailVehicle.kind].find((x) => x.id === detailVehicle.id);
  v.revisionHistory = v.revisionHistory || [];
  v.revisionHistory.unshift({ date: $("histDateInput").value || getTodayISO(), note: $("histNoteInput").value.trim() });
  $("histNoteInput").value = ""; saveState(); openDetail(detailVehicle.kind, detailVehicle.id); renderDb();
});
$("btnAddInc")?.addEventListener("click", () => {
  if (!detailVehicle) return;
  const v = state[detailVehicle.kind].find((x) => x.id === detailVehicle.id);
  if (!v) return;
  v.rentalIncomes = v.rentalIncomes || [];
  v.rentalIncomes.unshift({
    id: `inc_${Date.now()}`,
    month: $("detailMonthInput").value || detailMonth || selectedMonth,
    desc: $("incDescInput").value.trim() || "Canone noleggio",
    amount: parseFloat($("incAmtInput").value) || 0
  });
  $("incDescInput").value = "";
  $("incAmtInput").value = "";
  saveState();
  openDetail(detailVehicle.kind, detailVehicle.id, detailMonth);
  renderDb();
});

$("btnAddInv").addEventListener("click", () => {
  if (!detailVehicle) return;
  const v = state[detailVehicle.kind].find((x) => x.id === detailVehicle.id);
  if (!v) return;
  v.invoices = v.invoices || [];
  const targetMonth = $("detailMonthInput").value || detailMonth || selectedMonth;
  v.invoices.unshift({
    id: `inv_${Date.now()}`,
    month: targetMonth,
    desc: $("invDescInput").value.trim() || "Fattura",
    amount: parseFloat($("invAmtInput").value) || 0
  });
  $("invDescInput").value = "";
  $("invAmtInput").value = "";
  saveState();
  openDetail(detailVehicle.kind, detailVehicle.id, targetMonth);
  renderDb();
});

$("btnOpenPrintModal").addEventListener("click", () => { $("printStartDate").value = selectedDate; $("printModal").classList.remove("hidden"); });
$("btnClosePrintModal").addEventListener("click", () => $("printModal").classList.add("hidden"));
$("btnConfirmPrint").addEventListener("click", () => {
  const n = Math.min(14, Math.max(1, Number($("printDaysCount").value) || 1));
  $("printModal").classList.add("hidden");
  renderPrintSheets($("printStartDate").value || selectedDate, n);
});

$("btnExport").addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }));
  a.download = `eurotrans-v6-${getTodayISO()}.json`; a.click();
});
$("importFile").addEventListener("change", async (e) => {
  const f = e.target.files?.[0]; if (!f) return;
  state = { ...structuredClone(defaultData), ...JSON.parse(await f.text()) };
  saveState(); switchMacro(currentMacro); e.target.value = "";
});

fillYMSelects();
updateCounters();
switchMacro("op");