const data = window.APPLE_HIRING_DATA || { metadata: {}, summary: {}, records: [] };
let currentRows = [...data.records];

const fmt = new Intl.NumberFormat("en-US");
const pct = (num, den) => (den ? `${((num / den) * 100).toFixed(1)}%` : "n/a");
const els = {
  subtitle: document.getElementById("subtitle"),
  sourceBadge: document.getElementById("sourceBadge"),
  qualityBadge: document.getElementById("qualityBadge"),
  summaryBox: document.getElementById("summaryBox"),
  takeawaysList: document.getElementById("takeawaysList"),
  kpis: document.getElementById("kpis"),
  searchInput: document.getElementById("searchInput"),
  themeFilter: document.getElementById("themeFilter"),
  functionFilter: document.getElementById("functionFilter"),
  locationFilter: document.getElementById("locationFilter"),
  seniorityFilter: document.getElementById("seniorityFilter"),
  retailToggle: document.getElementById("retailToggle"),
  exportCsv: document.getElementById("exportCsv"),
  themeChart: document.getElementById("themeChart"),
  functionChart: document.getElementById("functionChart"),
  geoChart: document.getElementById("geoChart"),
  stateChart: document.getElementById("stateChart"),
  seniorityChart: document.getElementById("seniorityChart"),
  strategicBoard: document.getElementById("strategicBoard"),
  themeDossiers: document.getElementById("themeDossiers"),
  watchlistGrid: document.getElementById("watchlistGrid"),
  watchlistCount: document.getElementById("watchlistCount"),
  qualityPanel: document.getElementById("qualityPanel"),
  rowCount: document.getElementById("rowCount"),
  body: document.getElementById("postingsBody"),
};

function uniqueSorted(rows, getter) {
  return [...new Set(rows.map(getter).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

function countBy(rows, getter) {
  const counts = new Map();
  rows.forEach((row) => {
    const value = getter(row);
    const values = Array.isArray(value) ? value : [value || "Unknown"];
    values.filter(Boolean).forEach((key) => counts.set(key, (counts.get(key) || 0) + 1));
  });
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

function fillSelect(select, values, label) {
  select.innerHTML = "";
  const all = document.createElement("option");
  all.value = "";
  all.textContent = label;
  select.appendChild(all);
  values.forEach((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    select.appendChild(option);
  });
}

function setup() {
  const meta = data.metadata;
  els.subtitle.textContent = `Snapshot ${meta.snapshot_date || ""} | Generated ${meta.generated_at || ""}`;
  els.sourceBadge.textContent = meta.source || "Apple Careers";
  els.qualityBadge.textContent = `QA: ${meta.qa_status || "unknown"} | ${meta.qa_warning_count || 0} warnings`;

  fillSelect(els.themeFilter, uniqueSorted(data.records, (r) => r.theme), "All themes");
  fillSelect(els.functionFilter, uniqueSorted(data.records, (r) => r.function), "All functions");
  fillSelect(els.locationFilter, uniqueSorted(data.records, (r) => r.location), "All locations");
  fillSelect(els.seniorityFilter, uniqueSorted(data.records, (r) => r.seniority), "All seniority");
  renderSummaryBox();
  renderQuality();
  setupTabs();
  applyFilters();
}

function setupTabs() {
  document.querySelectorAll(".tab").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((tab) => tab.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach((content) => content.classList.remove("active"));
      button.classList.add("active");
      document.getElementById(button.dataset.tab).classList.add("active");
    });
  });
}

function applyFilters() {
  const query = els.searchInput.value.trim().toLowerCase();
  const theme = els.themeFilter.value;
  const fn = els.functionFilter.value;
  const location = els.locationFilter.value;
  const seniority = els.seniorityFilter.value;
  const includeRetail = els.retailToggle.checked;

  currentRows = data.records.filter((row) => {
    const haystack = [
      row.title,
      row.team,
      row.theme,
      row.function,
      row.location,
      row.seniority,
      ...(row.keywords || []),
      ...(row.secondary_themes || []),
      ...(row.signal_tags || []),
      row.why_interesting,
      row.investor_relevance,
    ].join(" ").toLowerCase();
    return (
      (!query || haystack.includes(query)) &&
      (!theme || row.theme === theme) &&
      (!fn || row.function === fn) &&
      (!location || row.location === location) &&
      (!seniority || row.seniority === seniority) &&
      (includeRetail || !row.is_retail)
    );
  });

  renderTakeaways();
  renderKpis();
  renderCharts();
  renderStrategicBoard();
  renderThemeDossiers();
  renderWatchlist();
  renderTable();
}

function renderSummaryBox() {
  const summary = data.summary || {};
  const items = [
    ["Unique Postings", fmt.format(summary.unique_postings || 0), `${fmt.format(summary.search_records_collected || 0)} source rows`],
    ["Corporate / Technical", fmt.format(summary.corporate_postings || 0), `${pct(summary.corporate_postings || 0, summary.unique_postings || 0)} of unique roles`],
    ["Retail / Pipeline", fmt.format(summary.retail_or_pipeline_postings || 0), "Separated from investor default"],
    ["US Exposure", fmt.format(summary.us_postings || 0), `${pct(summary.us_postings || 0, summary.unique_postings || 0)} of roles`],
    ["QA State", data.metadata.qa_status || "unknown", `${data.metadata.qa_warning_count || 0} warnings`],
  ];
  els.summaryBox.innerHTML = items.map(([label, value, note]) => `
    <div class="summary-item">
      <div class="s-label">${label}</div>
      <div class="s-value">${value}</div>
      <div class="s-note">${note}</div>
    </div>
  `).join("");
}

function themeCount(rows, themeNames) {
  const names = Array.isArray(themeNames) ? themeNames : [themeNames];
  return rows.filter((row) => names.includes(row.theme)).length;
}

function notableForCurrentRows(limit = 36) {
  const ids = new Set(currentRows.map((row) => String(row.job_id)));
  const filtered = (data.notable_postings || []).filter((row) => ids.has(String(row.job_id)));
  return (filtered.length ? filtered : data.notable_postings || []).slice(0, limit);
}

function renderTakeaways() {
  const total = currentRows.length;
  const nonRetail = currentRows.filter((r) => !r.is_retail).length;
  const retail = total - nonRetail;
  const us = currentRows.filter((r) => r.is_us).length;
  const siliconHardware = themeCount(currentRows, ["SILICON_CHIP_DESIGN", "HARDWARE_PRODUCTS"]);
  const ai = themeCount(currentRows, ["AI_ML_GENERAL", "APPLE_INTELLIGENCE_SIRI", "CLOUD_DATACENTER_PCC"]);
  const siri = themeCount(currentRows, "APPLE_INTELLIGENCE_SIRI");
  const pcc = themeCount(currentRows, "CLOUD_DATACENTER_PCC");
  const services = themeCount(currentRows, "SERVICES_MONETIZATION");
  const topTheme = countBy(currentRows, (r) => r.theme)[0] || ["n/a", 0];
  const topFunction = countBy(currentRows, (r) => r.function)[0] || ["n/a", 0];
  const notable = notableForCurrentRows(3);
  const notableTitles = notable.map((row) => row.title).join("; ");

  const cards = [
    {
      cls: "signal",
      label: "Signal",
      title: `Hardware and silicon are the largest technical signal`,
      body: `${fmt.format(siliconHardware)} visible roles sit in silicon or hardware product themes (${pct(siliconHardware, nonRetail || total)} of non-retail visible roles). That is the cleanest current read-through to Apple platform control and device differentiation.`,
    },
    {
      cls: "watch",
      label: "Watch",
      title: `AI is meaningful, but split across product and infrastructure`,
      body: `${fmt.format(ai)} visible roles are primarily AI/ML, Siri/Apple Intelligence, or cloud/PCC. The sharper watchlist is ${fmt.format(siri)} Siri/Apple Intelligence roles and ${fmt.format(pcc)} cloud/PCC roles, not the broad AI bucket alone.`,
    },
    {
      cls: "signal",
      label: "Read first",
      title: `Specific postings now anchor the theme read`,
      body: notableTitles ? `Start with: ${notableTitles}. These are high-signal titles, not proof of launch timing.` : `The current filter does not surface a ranked notable posting; broaden filters for the full single-posting watchlist.`,
    },
    {
      cls: "signal",
      label: "Footprint",
      title: `US exposure dominates the current snapshot`,
      body: `${fmt.format(us)} visible roles include at least one US location (${pct(us, total)}). Treat city and state tables as location exposure because multi-location roles are not additive headcount.`,
    },
    {
      cls: "caution",
      label: "Caveat",
      title: `This is composition, not velocity`,
      body: `The first snapshot tells us what Apple is publicly posting now. It does not yet prove acceleration. Velocity starts after repeated snapshots create first-seen, closed, and reopened role events.`,
    },
    {
      cls: "watch",
      label: "Filter read",
      title: `Current filter is concentrated in ${topTheme[0]}`,
      body: `${topTheme[0]} is the largest visible theme at ${fmt.format(topTheme[1])} roles; ${topFunction[0]} is the largest function at ${fmt.format(topFunction[1])}. Use this as the denominator-aware read for the active filter set.`,
    },
    {
      cls: "caution",
      label: "Noise control",
      title: `Retail and pipeline roles need separation`,
      body: `${fmt.format(retail)} visible roles are retail or managed-pipeline-adjacent. They matter for channel demand, but leaving them mixed into corporate hiring can swamp the strategic technical signal.`,
    },
  ];

  els.takeawaysList.innerHTML = cards.map((card) => `
    <article class="takeaway ${card.cls}">
      <span class="takeaway-label">${card.label}</span>
      <strong>${escapeHtml(card.title)}</strong>
      <p>${escapeHtml(card.body)}</p>
    </article>
  `).join("");
}

function renderKpis() {
  const active = currentRows.length;
  const us = currentRows.filter((r) => r.is_us).length;
  const nonRetail = currentRows.filter((r) => !r.is_retail).length;
  const ai = themeCount(currentRows, ["AI_ML_GENERAL", "APPLE_INTELLIGENCE_SIRI", "CLOUD_DATACENTER_PCC"]);
  const siliconHardware = themeCount(currentRows, ["SILICON_CHIP_DESIGN", "HARDWARE_PRODUCTS"]);
  const topTeam = countBy(currentRows, (r) => r.team)[0] || ["n/a", 0];
  const kpis = [
    ["Visible roles", active, "filtered denominator"],
    ["Non-retail", nonRetail, pct(nonRetail, active)],
    ["US-location", us, pct(us, active)],
    ["AI / PCC", ai, pct(ai, nonRetail || active)],
    ["Silicon + HW", siliconHardware, pct(siliconHardware, nonRetail || active)],
    ["Top team", `${topTeam[0]}`, `${fmt.format(topTeam[1])} roles`],
  ];
  els.kpis.innerHTML = kpis.map(([label, value, sub]) => `
    <div class="kpi">
      <div class="label">${label}</div>
      <div class="value">${typeof value === "number" ? fmt.format(value) : escapeHtml(value)}</div>
      <div class="sub">${sub || ""}</div>
    </div>
  `).join("");
}

function renderBarChart(container, rows, limit = 12) {
  const max = rows.length ? rows[0][1] : 1;
  container.innerHTML = rows.slice(0, limit).map(([label, value]) => {
    const width = Math.max(3, Math.round((value / max) * 100));
    return `<div class="barRow" title="${escapeHtml(label)}: ${value}">
      <div class="barLabel">${escapeHtml(label)}</div>
      <div class="barTrack"><div class="barFill" style="width:${width}%"></div></div>
      <div class="barValue">${fmt.format(value)}</div>
    </div>`;
  }).join("") || "<p>No data for current filters.</p>";
}

function renderCharts() {
  renderBarChart(els.themeChart, countBy(currentRows, (r) => r.theme));
  renderBarChart(els.functionChart, countBy(currentRows, (r) => r.function));
  renderBarChart(els.geoChart, countBy(currentRows, (r) => r.location));
  renderBarChart(els.stateChart, countBy(currentRows, (r) => r.us_states || []));
  renderBarChart(els.seniorityChart, countBy(currentRows, (r) => r.seniority));
}

function renderStrategicBoard() {
  const dossiers = data.theme_dossiers || [];
  if (dossiers.length) {
    els.strategicBoard.innerHTML = dossiers.map((dossier) => {
      const archetype = (dossier.archetypes || [])[0];
      return `<div class="signal-card">
        <div class="name">${escapeHtml(dossier.label)}</div>
        <div class="value">${fmt.format(dossier.visible_roles || 0)}</div>
        <div class="note">${fmt.format(dossier.title_signal_roles || 0)} title-level signals | ${fmt.format(dossier.us_roles || 0)} US roles</div>
        <div class="note">${escapeHtml(archetype ? `${archetype.label}: ${fmt.format(archetype.title_hits || 0)} title hits` : dossier.investor_read)}</div>
      </div>`;
    }).join("");
    return;
  }

  const nonRetail = currentRows.filter((r) => !r.is_retail).length || currentRows.length;
  const themes = [
    ["AI / ML", ["AI_ML_GENERAL", "APPLE_INTELLIGENCE_SIRI", "CLOUD_DATACENTER_PCC"], "Broad model, assistant, and infrastructure signal"],
    ["Silicon / Hardware", ["SILICON_CHIP_DESIGN", "HARDWARE_PRODUCTS"], "Platform control and device pipeline signal"],
    ["Services", ["SERVICES_MONETIZATION"], "Ads, payments, subscriptions, App Store, iCloud"],
    ["Supply Chain", ["SUPPLY_CHAIN_MANUFACTURING"], "Manufacturing, sourcing, NPI, logistics"],
    ["Security / Privacy", ["SECURITY_PRIVACY_TRUST"], "Trust, privacy, product security, fraud"],
  ];
  els.strategicBoard.innerHTML = themes.map(([name, keys, note]) => {
    const count = themeCount(currentRows, keys);
    return `<div class="signal-card">
      <div class="name">${name}</div>
      <div class="value">${fmt.format(count)}</div>
      <div class="note">${pct(count, nonRetail)} of non-retail visible roles</div>
      <div class="note">${note}</div>
    </div>`;
  }).join("");
}

function renderThemeDossiers() {
  const dossiers = data.theme_dossiers || [];
  if (!dossiers.length) {
    els.themeDossiers.innerHTML = "<p>No theme dossiers available.</p>";
    return;
  }
  els.themeDossiers.innerHTML = dossiers.map((dossier) => {
    const archetypes = (dossier.archetypes || []).map((item) => {
      const reps = (item.representative_titles || []).slice(0, 3).map((rep) =>
        `<a href="${rep.source_url}" target="_blank" rel="noreferrer">${escapeHtml(rep.title)}</a>`
      ).join("; ");
      return `<tr>
        <td>${escapeHtml(item.label)}</td>
        <td>${fmt.format(item.title_hits || 0)}</td>
        <td>${fmt.format(item.detail_hits || 0)}</td>
        <td>${escapeHtml(item.why || "")}</td>
        <td>${reps || "n/a"}</td>
      </tr>`;
    }).join("");
    const functions = compactList(dossier.top_functions);
    const teams = compactList(dossier.top_teams);
    const countries = compactList(dossier.top_countries);
    const states = compactList(dossier.top_us_states);
    return `<article class="dossier">
      <div class="dossier-head">
        <div>
          <h3>${escapeHtml(dossier.label)}</h3>
          <p>${escapeHtml(dossier.investor_read || "")}</p>
        </div>
        <div class="dossier-metrics">
          <span>${fmt.format(dossier.visible_roles || 0)} roles</span>
          <span>${fmt.format(dossier.title_signal_roles || 0)} title signals</span>
          <span>${fmt.format(dossier.us_roles || 0)} US</span>
        </div>
      </div>
      <div class="dossier-mix">
        <div><strong>Functions</strong>${escapeHtml(functions)}</div>
        <div><strong>Teams</strong>${escapeHtml(teams)}</div>
        <div><strong>Countries</strong>${escapeHtml(countries)}</div>
        <div><strong>US states</strong>${escapeHtml(states)}</div>
      </div>
      <div class="mini-table-wrap">
        <table class="mini-table">
          <thead>
            <tr><th>Role archetype</th><th>Title</th><th>Detail</th><th>Why it matters</th><th>Representative titles</th></tr>
          </thead>
          <tbody>${archetypes}</tbody>
        </table>
      </div>
      <div class="dossier-caveat"><strong>Caveat:</strong> ${escapeHtml(dossier.caveat || "")}</div>
    </article>`;
  }).join("");
}

function renderWatchlist() {
  const rows = notableForCurrentRows(36);
  els.watchlistCount.textContent = `${fmt.format(rows.length)} highlighted roles`;
  els.watchlistGrid.innerHTML = rows.map((row, index) => {
    const tags = (row.signal_tags || []).slice(0, 4).map((tag) => `<span>${escapeHtml(tag)}</span>`).join("");
    return `<article class="watch-card">
      <div class="watch-rank">${String(index + 1).padStart(2, "0")}</div>
      <div class="watch-body">
        <a class="watch-title" href="${row.source_url}" target="_blank" rel="noreferrer">${escapeHtml(row.title)}</a>
        <div class="watch-meta">${escapeHtml(row.team)} | ${escapeHtml(row.location)} | ${escapeHtml(row.seniority || "")}</div>
        <div class="watch-tags">${tags}</div>
        <p><strong>Why interesting:</strong> ${escapeHtml(row.why_interesting || "")}</p>
        <p><strong>Investor relevance:</strong> ${escapeHtml(row.investor_relevance || "")}</p>
      </div>
    </article>`;
  }).join("") || "<p>No watchlist roles match the current filter.</p>";
}

function compactList(items) {
  return (items || []).slice(0, 5).map((item) => `${item.name} (${fmt.format(item.count || 0)})`).join(", ") || "n/a";
}

function renderTable() {
  els.rowCount.textContent = `${fmt.format(currentRows.length)} visible rows`;
  const rows = currentRows.slice(0, 700);
  els.body.innerHTML = rows.map((row) => `<tr>
    <td>${escapeHtml(row.title)}</td>
    <td>${escapeHtml(row.team)}</td>
    <td>${escapeHtml(row.theme)}</td>
    <td>${escapeHtml(row.function)}</td>
    <td>${escapeHtml(row.location)}</td>
    <td>${escapeHtml(row.posted_date || "")}</td>
    <td>${escapeHtml(row.seniority)}</td>
    <td>${escapeHtml(row.confidence)}</td>
    <td><a href="${row.source_url}" target="_blank" rel="noreferrer">Open</a></td>
  </tr>`).join("");
  if (currentRows.length > rows.length) {
    els.body.insertAdjacentHTML("beforeend", `<tr><td colspan="9">Showing first ${rows.length} rows. Export CSV for the full filtered set.</td></tr>`);
  }
}

function renderQuality() {
  const quality = data.metadata.quality || {};
  const summary = data.summary || {};
  const items = [
    ["Source rows", fmt.format(summary.search_records_collected || 0)],
    ["Unique postings", fmt.format(summary.unique_postings || 0)],
    ["Collapsed duplicate observations", fmt.format(quality.duplicate_search_observations_collapsed || 0)],
    ["Missing detail payloads", fmt.format(quality.missing_detail_payloads || 0)],
    ["Invalid posting dates", fmt.format(quality.invalid_posting_dates || 0)],
    ["Low-confidence classifications", fmt.format(quality.low_confidence_classifications || 0)],
  ];
  els.qualityPanel.innerHTML = `
    <div><strong>Generated:</strong> ${escapeHtml(data.metadata.generated_at || "")}</div>
    <div><strong>Source:</strong> ${escapeHtml(data.metadata.source || "")}</div>
    <div><strong>Terms:</strong> <a href="${data.metadata.source_terms_url}" target="_blank" rel="noreferrer">Apple Terms of Use</a></div>
    <div><strong>Interpretation:</strong> Public postings are a signal of hiring intent, not confirmed hires, headcount, budget, or product timing.</div>
    ${items.map(([label, value]) => `<div><strong>${label}:</strong> ${value}</div>`).join("")}
  `;
}

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  }[char]));
}

function exportCsv() {
  const columns = ["job_id", "title", "team", "theme", "function", "location", "posted_date", "status", "seniority", "confidence", "signal_tags", "why_interesting", "investor_relevance", "source_url"];
  const lines = [columns.join(",")];
  currentRows.forEach((row) => {
    lines.push(columns.map((col) => {
      const value = Array.isArray(row[col]) ? row[col].join("|") : row[col];
      return `"${String(value || "").replace(/"/g, '""')}"`;
    }).join(","));
  });
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `apple_hiring_filtered_${data.metadata.snapshot_date || "snapshot"}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

[els.searchInput, els.themeFilter, els.functionFilter, els.locationFilter, els.seniorityFilter, els.retailToggle].forEach((el) => {
  el.addEventListener("input", applyFilters);
  el.addEventListener("change", applyFilters);
});
els.exportCsv.addEventListener("click", exportCsv);

setup();
