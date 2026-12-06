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
  ]
};

let state = loadState();
let activeTab = "tractors";
let editingId = null;
let pendingPdf = { name: "", data: "" };

const el = {
  cardsList: document.getElementById("cardsList"),
  searchInput: document.getElementById("searchInput"),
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
  revisionInput: document.getElementById("revisionInput"),
  atpField: document.getElementById("atpField"),
  atpInput: document.getElementById("atpInput"),
  statusInput: document.getElementById("statusInput"),
  linkedTrailerField: document.getElementById("linkedTrailerField"),
  linkedTrailerSelect: document.getElementById("linkedTrailerSelect"),
  pdfInput: document.getElementById("pdfInput"),
  currentPdfLabel: document.getElementById("currentPdfLabel"),
  countTractors: document.getElementById("countTractors"),
  countTrailers: document.getElementById("countTrailers"),
  btnExport: document.getElementById("btnExport"),
  importFile: document.getElementById("importFile")
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultData);
    const parsed = JSON.parse(raw);
    return {
      tractors: Array.isArray(parsed.tractors) ? parsed.tractors : [],
      trailers: Array.isArray(parsed.trailers) ? parsed.trailers : []
    };
  } catch {
    return structuredClone(defaultData);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    alert("Spazio memoria browser pieno: rimuovi o alleggerisci qualche PDF allegato.");
  }
  updateCounters();
}

function updateCounters() {
  el.countTractors.textContent = state.tractors.length;
  el.countTrailers.textContent = state.trailers.length;
}

function populateTrailerOptions(currentTrailerId = "") {
  if (!el.linkedTrailerSelect) return;

  // ID dei rimorchi già agganciati ad ALTRI trattori (escluso quello che stiamo modificando)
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
function openForm(item = null) {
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

  el.fleetForm.classList.remove("hidden");
  el.plateInput.focus();
}

function closeForm() {
  editingId = null;
  pendingPdf = { name: "", data: "" };
  el.fleetForm.classList.add("hidden");
  el.fleetForm.reset();
  if (el.currentPdfLabel) {
    el.currentPdfLabel.textContent = "Nessun PDF allegato";
  }
}

if (el.pdfInput) {
  el.pdfInput.addEventListener("change", (e) => {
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
      if (el.currentPdfLabel) {
        el.currentPdfLabel.textContent = `Pronto da salvare: ${file.name}`;
      }
    };
    reader.readAsDataURL(file);
  });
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
  closeForm();
  render();
});

function deleteItem(id) {
  const isTractor = activeTab === "tractors";
  if (isTractor) {
    state.tractors = state.tractors.filter((x) => x.id !== id);
  } else {
    state.trailers = state.trailers.filter((x) => x.id !== id);
    state.tractors.forEach((t) => {
      if (t.trailerId === id) t.trailerId = "";
    });
  }
  saveState();
  render();
}

function formatDateIT(isoDate) {
  if (!isoDate) return "—";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getDeadlineStatus(isoDate) {
  if (!isoDate) return "";
  const target = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return "";
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return " (SCADUTA)";
  if (diffDays <= 30) return ` (tra ${diffDays} gg)`;
  return "";
}

function sortItems(items, mode) {
  const copy = [...items];
  copy.sort((a, b) => {
    if (mode === "plate_asc") {
      return a.plate.localeCompare(b.plate, "it");
    }
    if (mode === "year_asc") {
      return (a.year ?? 9999) - (b.year ?? 9999);
    }
    if (mode === "year_desc") {
      return (b.year ?? -1) - (a.year ?? -1);
    }
    if (mode === "rev_asc") {
      const da = a.revisionDate || "9999-12-31";
      const db = b.revisionDate || "9999-12-31";
      return da.localeCompare(db);
    }
    if (mode === "rev_desc") {
      const da = a.revisionDate || "0000-01-01";
      const db = b.revisionDate || "0000-01-01";
      return db.localeCompare(da);
    }
    if (mode === "atp_asc") {
      const da = a.atpDate || "9999-12-31";
      const db = b.atpDate || "9999-12-31";
      return da.localeCompare(db);
    }
    return 0;
  });
  return copy;
}

function render() {
  updateCounters();
  const q = el.searchInput.value.trim().toLowerCase();
  const isTractor = activeTab === "tractors";
  const source = isTractor ? state.tractors : state.trailers;

  const filtered = source.filter((item) => {
    const hay = `${item.plate} ${item.brand} ${item.model} ${item.year || ""} ${item.revisionDate || ""} ${item.atpDate || ""}`.toLowerCase();
    return hay.includes(q);
  });

  const sortMode = el.sortSelect ? el.sortSelect.value : "plate_asc";
  const sorted = sortItems(filtered, sortMode);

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

    const revAlert = getDeadlineStatus(item.revisionDate);
    const atpAlert = !isTractor ? getDeadlineStatus(item.atpDate) : "";

    const STATUS_LABELS = {
  attivo: "Operativo",
  officina: "In officina",
  fermo: "Fermo"
};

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
        <div class="meta-line">Revisione: <strong>${formatDateIT(item.revisionDate)}${revAlert}</strong></div>

        ${!isTractor ? `
          <div class="meta-line">ATP: <strong>${formatDateIT(item.atpDate)}${atpAlert}</strong></div>
        ` : ""}

        ${isTractor ? `
          <div class="meta-line">
            Rimorchio: <strong>${linkedTrailer ? `${linkedTrailer.plate} — ${linkedTrailer.brand}` : "Non agganciato"}</strong>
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

    card.querySelector("[data-edit]").addEventListener("click", () => openForm(item));
    card.querySelector("[data-del]").addEventListener("click", () => deleteItem(item.id));
    el.cardsList.appendChild(card);
  });
}

document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeTab = btn.dataset.tab;
    closeForm();
    render();
  });
});

el.btnToggleForm.addEventListener("click", () => {
  if (el.fleetForm.classList.contains("hidden")) openForm();
  else closeForm();
});

el.btnCancelForm.addEventListener("click", closeForm);
el.searchInput.addEventListener("input", render);
if (el.sortSelect) el.sortSelect.addEventListener("change", render);

el.btnExport.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `flotta-trattori-rimorchi-${new Date().toISOString().slice(0, 10)}.json`;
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
      state = { tractors: parsed.tractors, trailers: parsed.trailers };
      saveState();
      render();
    }
  } catch {
    alert("File JSON non valido.");
  }
  e.target.value = "";
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}

render();