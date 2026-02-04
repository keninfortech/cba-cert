/* global PDFLib, JSZip */

const state = {
  templateBytes: null,
  participants: [],
  usedIds: new Set(),
};

const el = (id) => document.getElementById(id);

function sanitizeCounty(county) {
  const v = (county || "").trim();
  if (!v) return "Unknown_County";
  return v
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "_")
    .trim() || "Unknown_County";
}

function sanitizeNameForFile(name) {
  const v = (name || "").trim().toUpperCase();
  const safe = v.replace(/[^\w\s-]/g, "").replace(/\s+/g, "_").slice(0, 50);
  return safe || "NAME_NOT_PROVIDED";
}

function formatName(name) {
  const v = (name || "").trim();
  return v ? v.toUpperCase() : "NAME NOT PROVIDED";
}

function padSerial(num, digits) {
  const s = String(num);
  return s.length >= digits ? s : "0".repeat(digits - s.length) + s;
}

function getSettings() {
  return {
    serialPrefix: el("serialPrefix").value.trim() || "CBA",
    startSerial: parseInt(el("startSerial").value, 10) || 0,
    serialDigits: parseInt(el("serialDigits").value, 10) || 4,
    zipNamePrefix: el("zipNamePrefix").value.trim() || "KNCCI_Certificates",

    serialX: parseFloat(el("serialX").value) || 678,
    serialY: parseFloat(el("serialY").value) || 558,
    nameX: parseFloat(el("nameX").value) || 421,
    nameY: parseFloat(el("nameY").value) || 340,

    nameSize: parseFloat(el("nameSize").value) || 20,
    serialSize: parseFloat(el("serialSize").value) || 14,
  };
}

function setStatus(msg) {
  el("genStatus").textContent = msg;
}

function setTemplateStatus(msg) {
  el("templateStatus").textContent = msg;
}

async function loadDefaultTemplate() {
  try {
    const res = await fetch("assets/template.pdf");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.templateBytes = await res.arrayBuffer();
    setTemplateStatus("Template loaded: assets/template.pdf");
  } catch (e) {
    setTemplateStatus(`Failed to load default template: ${e.message}`);
  }
}

async function handleTemplateUpload(file) {
  if (!file) return;
  const buf = await file.arrayBuffer();
  state.templateBytes = buf;
  setTemplateStatus(`Template loaded: ${file.name}`);
}

function clearForm() {
  el("pName").value = "";
  el("pId").value = "";
  el("pCounty").value = "";
  el("pCourses").value = "";
  el("pDate").value = "";
}

function addParticipant() {
  const name = el("pName").value.trim();
  const natId = el("pId").value.trim();
  const county = el("pCounty").value.trim();
  const courses = el("pCourses").value.trim();
  const dates = el("pDate").value.trim();

  if (!name || !natId || !county) {
    setStatus("Name, National ID, and County are required.");
    return;
  }

  const idKey = natId.replace(/\s+/g, "");
  if (state.usedIds.has(idKey)) {
    setStatus(`Duplicate blocked: National ID ${natId} is already in the list.`);
    return;
  }

  state.usedIds.add(idKey);
  state.participants.push({ name, natId: idKey, county, courses, dates });

  setStatus(`Added: ${name} (${county})`);
  persist();
  renderTable();
  clearForm();
}

function removeParticipant(index) {
  const p = state.participants[index];
  if (!p) return;
  state.usedIds.delete(p.natId);
  state.participants.splice(index, 1);
  persist();
  renderTable();
}

function resetList() {
  state.participants = [];
  state.usedIds = new Set();
  persist();
  renderTable();
  setStatus("List cleared.");
}

function renderTable() {
  const tbody = el("tbl").querySelector("tbody");
  tbody.innerHTML = "";

  const settings = getSettings();

  state.participants.forEach((p, idx) => {
    const serialNum = settings.startSerial + idx;
    const serial = `${settings.serialPrefix}${padSerial(serialNum, settings.serialDigits)}`;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${idx + 1}</td>
      <td>${serial}</td>
      <td>${escapeHtml(formatName(p.name))}</td>
      <td>${escapeHtml(p.natId)}</td>
      <td>${escapeHtml(sanitizeCounty(p.county))}</td>
      <td>${escapeHtml(p.courses || "")}</td>
      <td>${escapeHtml(p.dates || "")}</td>
      <td><button class="btn danger" data-remove="${idx}">Remove</button></td>
    `;
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll("button[data-remove]").forEach((btn) => {
    btn.addEventListener("click", () => removeParticipant(parseInt(btn.dataset.remove, 10)));
  });
}

function escapeHtml(str) {
  return (str || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// Local persistence (so refreshing the page doesn’t lose your queue)
function persist() {
  try {
    localStorage.setItem("kncci_participants", JSON.stringify(state.participants));
  } catch (_) {}
}
function restore() {
  try {
    const raw = localStorage.getItem("kncci_participants");
    if (!raw) return;
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return;
    state.participants = arr;
    state.usedIds = new Set(arr.map(x => (x.natId || "").replace(/\s+/g, "")));
  } catch (_) {}
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function exportCsv() {
  if (state.participants.length === 0) {
    setStatus("Nothing to export.");
    return;
  }
  const settings = getSettings();
  const headers = ["Serial", "Participant Name", "National ID", "County", "Courses", "Dates"];
  const rows = state.participants.map((p, idx) => {
    const serialNum = settings.startSerial + idx;
    const serial = `${settings.serialPrefix}${padSerial(serialNum, settings.serialDigits)}`;
    return [
      serial,
      formatName(p.name),
      p.natId,
      sanitizeCounty(p.county),
      p.courses || "",
      p.dates || ""
    ];
  });

  const csv = [headers, ...rows]
    .map(r => r.map(v => `"${String(v).replaceAll('"', '""')}"`).join(","))
    .join("\n");

  downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), "participants_export.csv");
  setStatus("Exported CSV.");
}

/**
 * Draws serial + centered name on first page of template.
 * This matches your Python behavior. Courses/Dates are stored but NOT printed by default.
 * If you want them printed, tell me the exact x/y coordinates and font sizes, and we’ll add them.
 */
async function buildCertificatePdfBytes(templateBytes, participant, serialText, settings) {
  const { PDFDocument, StandardFonts, rgb } = PDFLib;

  const pdfDoc = await PDFDocument.load(templateBytes);
  const page = pdfDoc.getPage(0);

  // Standard fonts (no extra files required)
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // SERIAL
  page.drawText(serialText, {
    x: settings.serialX,
    y: settings.serialY,
    size: settings.serialSize,
    font: fontRegular,
    color: rgb(0, 0, 0),
  });

  // NAME (centered)
  const nameText = formatName(participant.name);
  const nameWidth = fontBold.widthOfTextAtSize(nameText, settings.nameSize);
  const nameX = settings.nameX - (nameWidth / 2);

  page.drawText(nameText, {
    x: nameX,
    y: settings.nameY,
    size: settings.nameSize,
    font: fontBold,
    color: rgb(0, 0, 0),
  });

  return await pdfDoc.save();
}

async function generateZip() {
  if (!state.templateBytes) {
    setStatus("Load a template PDF first (button) or upload one.");
    return;
  }
  if (state.participants.length === 0) {
    setStatus("Add at least one participant.");
    return;
  }

  const settings = getSettings();
  setStatus(`Generating ${state.participants.length} certificates...`);

  const zip = new JSZip();

  for (let i = 0; i < state.participants.length; i++) {
    const p = state.participants[i];
    const serialNum = settings.startSerial + i;
    const serial = `${settings.serialPrefix}${padSerial(serialNum, settings.serialDigits)}`;

    const countyFolder = sanitizeCounty(p.county);
    const safeName = sanitizeNameForFile(p.name);
    const filename = `${serial}_${safeName}.pdf`;

    try {
      const pdfBytes = await buildCertificatePdfBytes(state.templateBytes, p, serial, settings);
      zip.folder(countyFolder).file(filename, pdfBytes);
      if ((i + 1) % 50 === 0) setStatus(`Progress: ${i + 1}/${state.participants.length}`);
    } catch (e) {
      console.error(e);
      zip.file(`ERROR_${serial}_${sanitizeNameForFile(p.name)}.txt`, String(e));
    }
  }

  setStatus("Packaging ZIP...");
  const zipBlob = await zip.generateAsync({ type: "blob" });

  const ts = new Date();
  const stamp = `${ts.getFullYear()}${String(ts.getMonth() + 1).padStart(2, "0")}${String(ts.getDate()).padStart(2, "0")}_${String(ts.getHours()).padStart(2, "0")}${String(ts.getMinutes()).padStart(2, "0")}`;
  const outName = `${settings.zipNamePrefix}_${stamp}.zip`;

  downloadBlob(zipBlob, outName);
  setStatus(`Done. Downloaded: ${outName}`);
}

function wireEvents() {
  el("btnLoadDefault").addEventListener("click", loadDefaultTemplate);
  el("templateFile").addEventListener("change", (e) => handleTemplateUpload(e.target.files[0]));

  el("btnAdd").addEventListener("click", addParticipant);
  el("btnClear").addEventListener("click", clearForm);
  el("btnResetList").addEventListener("click", resetList);
  el("btnGenerateZip").addEventListener("click", generateZip);
  el("btnExportCsv").addEventListener("click", exportCsv);

  ["serialPrefix", "startSerial", "serialDigits"].forEach((id) => {
    el(id).addEventListener("input", renderTable);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  restore();
  wireEvents();
  renderTable();
});
