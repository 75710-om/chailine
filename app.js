const seed = [
  { id: "sukhna", name: "Sukhna Tea Corner", kind: "Adrak chai · Samosa", walk: 3, wait: 4, reportedAt: Date.now() - 4 * 60_000, open: true },
  { id: "library", name: "Library Tapri", kind: "Masala chai · Bun maska", walk: 2, wait: 9, reportedAt: Date.now() - 17 * 60_000, open: true },
  { id: "hostel", name: "Hostel Gate Chai", kind: "Kulhad chai · Paratha", walk: 5, wait: 2, reportedAt: Date.now() - 8 * 60_000, open: true },
];
const STORAGE = "chailine-reports-v1";
const ttl = 45 * 60_000;
const fmtAge = ms => ms < 60_000 ? "just now" : `${Math.floor(ms / 60_000)} min ago`;
const esc = value => String(value).replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
function readLocal() {
  try { const rows = JSON.parse(localStorage.getItem(STORAGE) || "[]"); return Array.isArray(rows) ? rows : []; }
  catch { return []; }
}
function mergeReports(reports) {
  const byStall = new Map(reports.filter(item => Number.isFinite(item.reportedAt)).map(item => [item.stallId, { ...item, wait: item.waitMinutes ?? item.wait }]));
  return seed.map(stall => {
    const report = byStall.get(stall.id);
    const reportedAt = report?.reportedAt ?? stall.reportedAt;
    return { ...stall, ...(report || {}), reportedAt, reportAge: Date.now() - reportedAt };
  });
}
function rank(stalls) {
  return [...stalls].filter(s => s.open && s.reportAge < ttl).sort((a,b) => (a.wait + a.walk * .75) - (b.wait + b.walk * .75));
}
function render(stalls) {
  const best = rank(stalls)[0] || stalls[0];
  const ranked = rank(stalls);
  document.querySelector("#recommendation").innerHTML = best ? `<article class="pick-card"><div><span class="pick-label">${ranked.length ? "Best balance · walk + reported wait" : "No fresh queue reports"}</span><h3>${ranked.length ? esc(best.name) : "Check in at your nearest stall"}</h3><p>${ranked.length ? `${esc(best.kind)} · ${best.walk} min walk · Queue report ${fmtAge(best.reportAge)}` : "Queue updates expire after 45 minutes. Share a quick check-in to help someone nearby."}</p></div><div class="pick-number"><strong>${ranked.length ? `~${best.walk + best.wait} min` : "—"}</strong><span>${ranked.length ? "to your first sip" : "wait estimate"}</span></div></article>` : "";
  const sorted = [...stalls].sort((a,b) => ((a.reportAge < ttl ? a.wait : 999) + a.walk*.75) - ((b.reportAge < ttl ? b.wait : 999) + b.walk*.75));
  document.querySelector("#stall-list").innerHTML = sorted.map(s => {
    const fresh = s.reportAge < ttl;
    return `<article class="stall-card"><div class="stall-top"><div><h3>${esc(s.name)}</h3><span class="stall-kind">${esc(s.kind)}</span></div><span class="open-pill ${s.open ? "" : "closed"}">${s.open ? "OPEN" : "CLOSED"}</span></div><div class="stall-stats"><span class="wait-time">~${fresh ? s.wait : "?"} min wait</span><span class="walk-time">${s.walk} min walk</span></div><div class="freshness ${fresh ? "fresh" : "stale"}">${fresh ? `● &nbsp; Reported ${fmtAge(s.reportAge)}` : "○ &nbsp; No recent report · estimate unavailable"}</div><button class="report-link" data-stall="${esc(s.id)}">Report this queue →</button></article>`;
  }).join("");
  document.querySelector("#stall-select").innerHTML = stalls.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("");
  document.querySelector("#updated-at").textContent = `Updated ${fmtAge(0)}`;
}
async function getStalls() {
  let reports = readLocal();
  if (window.CHAI_CONFIG?.apiBaseUrl) {
    try {
      const response = await fetch(`${window.CHAI_CONFIG.apiBaseUrl}/reports`, { headers: { accept: "application/json" } });
      if (!response.ok) throw new Error("Queue feed unavailable");
      const payload = await response.json();
      if (Array.isArray(payload.reports)) reports = payload.reports;
    } catch { toast("Showing the latest saved demo reports while the live feed reconnects."); }
  }
  return mergeReports(reports);
}
function toast(message) {
  const el = document.querySelector("#toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(window.toastTimer); window.toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}
let current = [];
function openReport(stallId) {
  if (stallId) document.querySelector("#stall-select").value = stallId;
  document.querySelector("#report-dialog").showModal();
}
document.querySelector("#report-cta").addEventListener("click", () => openReport());
document.querySelector("#refresh").addEventListener("click", async () => { current = await getStalls(); render(current); toast("Queue estimates refreshed."); });
document.querySelector("#stall-list").addEventListener("click", e => { const btn = e.target.closest("[data-stall]"); if (btn) openReport(btn.dataset.stall); });
document.querySelectorAll(".wait-option").forEach(btn => btn.addEventListener("click", () => { document.querySelectorAll(".wait-option").forEach(b => b.classList.remove("selected")); btn.classList.add("selected"); }));
document.querySelector("#report-form").addEventListener("submit", async e => {
  e.preventDefault();
  const report = { stallId: document.querySelector("#stall-select").value, waitMinutes: Number(document.querySelector(".wait-option.selected")?.dataset.wait || 7), reportedAt: Date.now() };
  const local = [...readLocal().filter(x => x.stallId !== report.stallId), report];
  localStorage.setItem(STORAGE, JSON.stringify(local));
  let synced = false;
  if (window.CHAI_CONFIG?.apiBaseUrl) {
    try { const response = await fetch(`${window.CHAI_CONFIG.apiBaseUrl}/reports`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(report) }); synced = response.ok; }
    catch { synced = false; }
  }
  document.querySelector("#report-dialog").close(); current = await getStalls(); render(current);
  toast(synced ? "Thanks. Your update is live for the next 45 minutes." : "Thanks. Your demo update is saved on this device.");
});
document.querySelector("#report-dialog").addEventListener("click", e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
(async () => { current = await getStalls(); render(current); })();
