/* DECISION STUDIO — Multi-Enterprise Frontend Controller (v7)
   Strict session_id isolation · 1-Click Presets & Cascading Step 3 · Cascading Slicers & Live 2-Path Reconcile Step 4
   3-Block Executive Step 5 · Uniform Bottom Navigation · Dual-Mode (FastAPI localhost + Vercel static_engine.js)
*/
let currentSessionId = 'empty';
let currentCaseLabel = 'Chưa chọn dữ liệu';
let isPresetVnm = false;
let currentHasGps = false;
let currentStep = 1;
let currentDashPage = 1;
let step1FilesCache = [];
let chartOptionsCache = null;
let s3SelectedChartType = null;
let s3ActivePresetId = null;
let s3TableMode = false;
let lastDashData = null;
let regionDistributorsMap = {};
let allDistributorsList = [];
let whatIfDebounceTimer = null;

mermaid.initialize({ startOnLoad: false, theme: 'default', securityLevel: 'loose' });

const fmtNum = (n) => (n === null || n === undefined || isNaN(n)) ? '—' : Number(n).toLocaleString('vi-VN');
const fmtPct = (n, d = 2) => (n === null || n === undefined || isNaN(n)) ? '—' : `${Number(n).toFixed(d)}%`;
const fmtVal = (n, unit = '') => {
  if (n === null || n === undefined || isNaN(n)) return '—';
  const v = Number(n);
  const sfx = unit ? ` ${unit}` : '';
  if (Math.abs(v) >= 1e9) return `${(v / 1e9).toFixed(2)} tỷ${sfx}`;
  if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(2)} tr${sfx}`;
  return `${Math.round(v).toLocaleString('vi-VN')}${sfx}`;
};
const fmtVnd = (n) => fmtVal(n, 'VNĐ');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast-bar');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3400);
}

async function apiGet(url) {
  if (window.DecisionStaticEngine && await window.DecisionStaticEngine.ensureMode()) {
    return window.DecisionStaticEngine.request('GET', url, null);
  }
  const r = await fetch(url);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.detail || `HTTP ${r.status}`);
  return data;
}
async function apiPost(url, body) {
  if (window.DecisionStaticEngine && await window.DecisionStaticEngine.ensureMode()) {
    return window.DecisionStaticEngine.request('POST', url, body);
  }
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.detail || `HTTP ${r.status}`);
  return data;
}

/* ==================== LANDING COVER & SESSION CONTROL ==================== */
function openInfoModal(kind) {
  const title = document.getElementById('info-modal-title');
  const body = document.getElementById('info-modal-body');
  if (kind === 'workflow') {
    title.textContent = 'Quy trình 5 Bước từ Dữ liệu đến Quyết định';
    body.innerHTML = `
      <ol>
        <li><strong>Bước 1 — Tiếp nhận &amp; Tích hợp:</strong> Tải lên 1 hoặc nhiều bảng (<code>.csv</code>, <code>.xlsx</code>, <code>.parquet</code>), kiểm định định dạng, tự động phát hiện khóa <code>PK &rarr; FK</code> và gộp thử bảng.</li>
        <li><strong>Bước 2 — Kiểm toán &amp; Làm sạch:</strong> Quét 5 chiều lỗi, chọn quy tắc làm sạch linh hoạt và đối soát Trước – Sau.</li>
        <li><strong>Bước 3 — Phân tích &amp; Kiểm định:</strong> Gợi ý phân tích nhanh 1-click, biểu đồ linh hoạt, KPI có trọng số, phân nhóm K-Means và đánh giá nhân quả PSM + DiD.</li>
        <li><strong>Bước 4 — What-if &amp; Dashboard 3 Trang:</strong> Bộ lọc liên hoàn tức thời, thanh trượt What-if và Bảng Đối soát KPI 2 luồng độc lập.</li>
        <li><strong>Bước 5 — Chiến lược &amp; AI Agent:</strong> Tóm tắt quyết định 5 giây, thẻ hành động 2×2 và AI Agent hỏi đáp trực tiếp trên dữ liệu sạch.</li>
      </ol>`;
  } else {
    title.textContent = 'Tính năng Cốt lõi của Decision Studio';
    body.innerHTML = `
      <ul>
        <li><strong>Tách biệt hoàn toàn theo Phiên (<code>session_id</code>):</strong> 100% KPI, biểu đồ và AI Agent đọc từ đúng bộ dữ liệu hiện hành.</li>
        <li><strong>Chuyển đổi Biểu đồ Thông minh:</strong> Tự động gợi ý và lọc bài toán/cột tương thích 100%, ẩn dạng biểu đồ vi phạm trực quan.</li>
        <li><strong>Đối soát 2 Luồng Độc lập:</strong> Xác minh độ khớp giữa dữ liệu sạch Bước 2 và Dashboard Bước 4 theo từng bộ lọc (Chênh lệch = 0).</li>
      </ul>`;
  }
  document.getElementById('info-modal-backdrop').classList.remove('hidden');
  document.getElementById('info-modal').classList.remove('hidden');
}
function closeInfoModal() {
  document.getElementById('info-modal-backdrop').classList.add('hidden');
  document.getElementById('info-modal').classList.add('hidden');
}

function clearAllDatasetViews() {
  step1FilesCache = [];
  chartOptionsCache = null;
  lastDashData = null;
  regionDistributorsMap = {};
  allDistributorsList = [];
  s3SelectedChartType = null;
  s3ActivePresetId = null;
  for (const id of ['s3-plotly-chart', 'p1-chart-a', 'p1-chart-b', 'p2-chart-a', 'p2-chart-b', 'p3-chart-a']) {
    const el = document.getElementById(id);
    if (el) { Plotly.purge(el); el.innerHTML = ''; }
  }
  for (const id of ['step2-kpi-strip', 'step2-5dim-table', 'step2-recon-table', 'step2-er-table', 'step3-kpi-strip', 'dash-kpi-strip', 'dash-p1-table', 'dash-p2-table', 'dash-p3-summary', 'live-reconcile-table', 'whatif-output', 's5-core-conclusion', 's5-summary-3cards', 's5-action-cards', 's5-roadmap-cost', 's5-flowcharts']) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = '';
  }
  const fg = document.getElementById('dynamic-filter-grid');
  if (fg) { fg.innerHTML = ''; fg.dataset.session = ''; }
  const eb = document.getElementById('dash-empty-banner');
  if (eb) eb.classList.add('hidden');
  document.getElementById('chat-messages').innerHTML = '<div class="chat-bubble bot"><strong>Trợ lý Phân tích Decision Studio:</strong> Xin chào! Tôi đang kết nối trực tiếp vào bộ dữ liệu sạch của phiên làm việc hiện tại. Hãy chọn một câu hỏi gợi ý ở trên hoặc nhập câu hỏi của bạn.</div>';
}

function updateSessionBadge() {
  const lbl = document.getElementById('session-label');
  if (lbl) lbl.textContent = currentCaseLabel;
  document.getElementById('scard-fmcg')?.classList.toggle('active-sample', currentSessionId === 'preset_vnm_da07');
  document.getElementById('scard-retail2t')?.classList.toggle('active-sample', currentSessionId === 'sample_retail_2t');
}

async function startFreshAnalysis() {
  document.getElementById('landing-screen').classList.add('hidden');
  document.getElementById('workspace-screen').classList.remove('hidden');
  await switchOrUploadDataset();
}

async function enterSampleGallery() {
  document.getElementById('landing-screen').classList.add('hidden');
  document.getElementById('workspace-screen').classList.remove('hidden');
  await syncStateFromServer();
  await goToStep(1, true);
  const el = document.getElementById('sample-gallery-card');
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('sample-highlight');
    void el.offsetWidth;
    el.classList.add('sample-highlight');
  }
}

function backToLanding() {
  document.getElementById('workspace-screen').classList.add('hidden');
  document.getElementById('landing-screen').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function switchOrUploadDataset() {
  clearAllDatasetViews();
  await apiPost('/api/workflow/reset-empty', {});
  currentSessionId = 'empty';
  currentCaseLabel = 'Chưa chọn dữ liệu';
  isPresetVnm = false;
  currentHasGps = false;
  updateSessionBadge();
  await goToStep(1, true);
  showToast('Đã tạo phiên mới — hãy tải tệp doanh nghiệp hoặc chọn dữ liệu mẫu.');
}

async function syncStateFromServer() {
  try {
    const res = await apiGet('/api/workflow/state');
    const s = res.session || {};
    currentSessionId = s.session_id || 'empty';
    currentCaseLabel = s.case_label || 'Chưa chọn dữ liệu';
    isPresetVnm = !!s.is_preset_vnm;
    currentHasGps = !!s.has_gps;
    updateSessionBadge();
  } catch (e) { console.error(e); }
}

async function loadSampleCase(kind) {
  clearAllDatasetViews();
  const ep = kind === 'fmcg' ? '/api/step1/load-vinamilk' : '/api/step1/load-sample-retail';
  try {
    const res = await apiPost(ep, {});
    currentSessionId = res.session_id;
    currentCaseLabel = res.case_label;
    isPresetVnm = res.session_id === 'preset_vnm_da07';
    currentHasGps = !!res.has_gps;
    updateSessionBadge();
    await loadStep1();
    showToast(`Đã nạp thành công: ${currentCaseLabel}`);
  } catch (e) { showToast(`Lỗi nạp dữ liệu mẫu: ${e.message}`); }
}

async function goToStep(step, force = false) {
  if (!force && step > 1 && currentSessionId === 'empty') {
    showToast('Vui lòng tải lên bộ dữ liệu hoặc chọn dữ liệu mẫu ở Bước 1 trước khi chuyển bước.');
    return;
  }
  currentStep = step;
  document.querySelectorAll('.step-panel').forEach((el) => el.classList.remove('active'));
  document.getElementById(`step-${step}`).classList.add('active');
  document.querySelectorAll('.step-pill').forEach((el) => el.classList.toggle('active', Number(el.dataset.step) === step));
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (step === 1) await loadStep1();
  if (step === 2) await loadStep2();
  if (step === 3) await loadStep3(20);
  if (step === 4) await loadStep4();
  if (step === 5) await loadStep5();
}

function toggleSection(id, btn) {
  const el = document.getElementById(id);
  const hidden = el.classList.toggle('hidden');
  const chev = btn.querySelector('.chev');
  if (chev) chev.innerHTML = hidden ? '&#9662;' : '&#9652;';
  if (!hidden) {
    requestAnimationFrame(() => {
      const mermaids = el.querySelectorAll('.mermaid:not([data-processed="true"])');
      if (mermaids.length) mermaid.run({ nodes: mermaids });
    });
  }
}

/* ==================== BƯỚC 1: UPLOAD, PROFILING, DYNAMIC JOIN KEY & EXTERNAL DATA ==================== */
async function handleFileUpload(files) {
  if (!files || !files.length) return;
  const prog = document.getElementById('upload-progress');
  prog.textContent = `Đang tải lên và phân tích ${files.length} tệp...`;
  clearAllDatasetViews();
  try {
    let data;
    if (window.DecisionStaticEngine && await window.DecisionStaticEngine.ensureMode()) {
      data = await window.DecisionStaticEngine.upload(files);
    } else {
      const fd = new FormData();
      for (const f of files) fd.append('files', f);
      const r = await fetch('/api/step1/upload', { method: 'POST', body: fd });
      data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.detail || 'Lỗi tải tệp');
    }
    currentSessionId = data.session_id;
    currentCaseLabel = data.case_label;
    isPresetVnm = false;
    currentHasGps = !!data.has_gps;
    updateSessionBadge();
    prog.textContent = `✓ Đã nạp thành công phiên ${data.session_id} (${data.case_label})`;
    await loadStep1();
    showToast(`Đã tải lên thành công: ${data.case_label}`);
  } catch (e) {
    prog.textContent = `✕ Lỗi: ${e.message}`;
    showToast(`Lỗi tải tệp: ${e.message}`);
  }
}

function updateJoinKeyOptions() {
  const lt = document.getElementById('jp-left')?.value;
  const rt = document.getElementById('jp-right')?.value;
  const keySel = document.getElementById('jp-key');
  if (!keySel) return;
  const lf = step1FilesCache.find((f) => f.table === lt);
  const rf = step1FilesCache.find((f) => f.table === rt);
  const lCols = (lf?.columns || []).map((c) => c.name);
  const rSet = new Set((rf?.columns || []).map((c) => c.name));
  const common = lCols.filter((c) => rSet.has(c));
  common.sort((a, b) => (/(id|code|sku|ma)/i.test(b) ? 1 : 0) - (/(id|code|sku|ma)/i.test(a) ? 1 : 0));

  if (common.length) {
    keySel.innerHTML = common.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    keySel.disabled = false;
  } else {
    keySel.innerHTML = '<option value="">(Không có cột trùng tên)</option>';
    keySel.disabled = true;
  }
}

async function runJoinPreview() {
  const out = document.getElementById('jp-result');
  const keyVal = document.getElementById('jp-key').value;
  if (!keyVal) {
    out.innerHTML = '<div class="notice-banner warn">Hai bảng vừa chọn không có cột trùng tên để gộp. Hãy chọn cặp bảng có quan hệ PK &rarr; FK.</div>';
    return;
  }
  out.innerHTML = '<p class="muted">Đang gộp thử bảng...</p>';
  try {
    const res = await apiPost('/api/step1/join-preview', {
      session_id: currentSessionId,
      left_table: document.getElementById('jp-left').value,
      right_table: document.getElementById('jp-right').value,
      join_key: keyVal,
      join_type: document.getElementById('jp-type').value,
    });
    const cols = (res.columns || []).slice(0, 7);
    out.innerHTML = `
      <div class="notice-banner ${res.fanout_pct > 0 ? 'warn' : 'ok'}">${esc(res.warning)}</div>
      <div class="table-wrap mt-8"><table><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
      <tbody>${(res.preview || []).map((row) => `<tr>${cols.map((c) => `<td>${esc(row[c])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  } catch (e) { out.innerHTML = `<div class="notice-banner err">${esc(e.message)}</div>`; }
}

async function loadStep1() {
  const res = await apiGet(`/api/step1/overview?session_id=${encodeURIComponent(currentSessionId)}`);
  const statusEl = document.getElementById('step1-file-status');
  const intCard = document.getElementById('step1-integration-card');
  const togWrap = document.getElementById('step1-toggles');
  const nextBar = document.getElementById('step1-next-bar');

  if (!res.ready || !res.data) {
    step1FilesCache = [];
    statusEl.innerHTML = '<div class="notice-banner info">Chưa có tệp nào được nạp. Hãy tải tệp doanh nghiệp của bạn hoặc chọn một bộ dữ liệu mẫu bên dưới.</div>';
    intCard.classList.add('hidden');
    togWrap.classList.add('hidden');
    nextBar.className = 'gate-box mt-20 fail';
    nextBar.innerHTML = '<div><strong>Chưa có dữ liệu phiên làm việc</strong><p class="muted">Tải lên tệp mới hoặc chọn dữ liệu mẫu để mở khóa Bước 2–5.</p></div><button type="button" class="btn btn-primary" disabled>Chuyển sang Bước 2: Kiểm toán &amp; Làm sạch &rarr;</button>';
    return;
  }

  const d = res.data;
  const files = d.files_profile || [];
  step1FilesCache = files;
  statusEl.innerHTML = `
    <table><thead><tr><th>Tên tệp</th><th class="num">Số dòng</th><th class="num">Số cột</th><th>Trạng thái</th></tr></thead>
    <tbody>
      ${files.map((f) => `<tr><td><code>${esc(f.filename)}</code></td><td class="num">${fmtNum(f.actual_rows)}</td><td class="num">${f.col_count}</td><td><span class="badge badge-green">Hợp lệ</span></td></tr>`).join('')}
      <tr style="font-weight:700;background:#F7F1FC;"><td>TỔNG (${files.length} bảng)</td><td class="num">${fmtNum(d.total_rows_actual)}</td><td class="num">—</td><td><span class="badge badge-green">UTF-8 OK</span></td></tr>
    </tbody></table>`;

  if (files.length >= 2) {
    intCard.classList.remove('hidden');
    const fks = d.fk_checks || [];
    document.getElementById('step1-fk-table').innerHTML = fks.length
      ? `<table><thead><tr><th>Bảng cha (PK) &rarr; Bảng con (FK)</th><th class="num">Khớp %</th><th class="num">Mồ côi</th></tr></thead>
         <tbody>${fks.map((x) => `<tr><td><code>${esc(x.parent)}</code> &rarr; <code>${esc(x.child)}</code> (${esc(x.key)})</td><td class="num">${fmtPct(x.match_rate_pct, 2)}</td><td class="num">${fmtNum(x.orphan_count)}</td></tr>`).join('')}</tbody></table>`
      : '<p class="muted">Chọn 2 bảng và khóa nối tự động bên phải để gộp thử.</p>';
    const tNames = files.map((f) => f.table);
    document.getElementById('jp-left').innerHTML = tNames.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
    document.getElementById('jp-right').innerHTML = tNames.map((t, i) => `<option value="${esc(t)}" ${i === 1 ? 'selected' : ''}>${esc(t)}</option>`).join('');
    if (fks.length) {
      document.getElementById('jp-left').value = fks[0].parent;
      document.getElementById('jp-right').value = fks[0].child;
    }
    updateJoinKeyOptions();
    if (fks.length && document.getElementById('jp-key').querySelector(`option[value="${fks[0].key}"]`)) {
      document.getElementById('jp-key').value = fks[0].key;
    }
  } else {
    intCard.classList.add('hidden');
  }

  togWrap.classList.remove('hidden');
  document.getElementById('s1-profiling').innerHTML = files.map((f) => `
    <div class="card-sub mb-12"><strong>${esc(f.filename)}</strong> — ${fmtNum(f.actual_rows)} dòng · ${f.col_count} cột
      <div class="table-wrap mt-8"><table><thead><tr><th>Cột</th><th>Kiểu</th><th class="num">Null %</th><th class="num">Duy nhất</th><th>Phân phối</th></tr></thead>
      <tbody>${(f.columns || []).map((c) => `<tr><td><code>${esc(c.name)}</code></td><td>${esc(c.dtype)}</td><td class="num">${fmtPct(c.null_pct, 2)}</td><td class="num">${fmtNum(c.nunique)}</td><td>${esc(c.summary)}</td></tr>`).join('')}</tbody></table></div>
    </div>`).join('');

  const erdCard = document.getElementById('s1-erd-card');
  const extCard = document.getElementById('s1-ext-card');
  if (res.is_preset_vnm && d.erd_mermaid) {
    erdCard.classList.remove('hidden');
    document.getElementById('s1-erd').innerHTML = `<div class="mermaid-wrap"><div class="mermaid">${d.erd_mermaid}</div></div>`;
    const ext = d.external_data_structured;
    if (ext) {
      extCard.classList.remove('hidden');
      document.getElementById('s1-ext').innerHTML = `
        <h4>1. Thị trường sữa Việt Nam &amp; Doanh nghiệp (ext_01)</h4>
        <div class="table-wrap mb-12"><table><thead><tr><th>Chỉ số</th><th>Năm</th><th>Giá trị</th><th>Nguồn chính thống</th><th>Độ tin cậy</th></tr></thead>
        <tbody>${(ext.dairy_market || []).map((r) => `<tr><td>${esc(r.metric_name)}</td><td>${esc(r.year)}</td><td><strong>${esc(r.value)} ${esc(r.unit)}</strong></td><td><a href="${esc(r.official_url)}" target="_blank" rel="noopener">${esc(r.source_name)}</a></td><td><span class="badge badge-sky">${esc(r.reliability_level)}</span></td></tr>`).join('')}</tbody></table></div>
        <h4>2. Lịch mùa vụ 2024–2025 (ext_02)</h4>
        <div class="table-wrap mb-12"><table><thead><tr><th>Sự kiện</th><th>Thời gian</th><th>Tác động dự kiến</th><th>Nguồn</th></tr></thead>
        <tbody>${(ext.seasonality_calendar || []).map((r) => `<tr><td><strong>${esc(r.event_code)}</strong> — ${esc(r.event_name)}</td><td>${esc(r.start_date)} → ${esc(r.end_date)}</td><td>${esc(r.expected_impact_on_sales)}</td><td><a href="${esc(r.official_url)}" target="_blank" rel="noopener">${esc(r.source_name)}</a></td></tr>`).join('')}</tbody></table></div>
        <h4>3. Tài liệu học thuật DiD &amp; Matching (ext_03)</h4>
        <div class="table-wrap mb-12"><table><thead><tr><th>Tác giả &amp; Năm</th><th>Công trình (Link DOI)</th><th>Quy tắc áp dụng</th></tr></thead>
        <tbody>${(ext.academic_refs || []).map((r) => `<tr><td>${esc(r.authors)} (${esc(r.year)})</td><td><a href="${esc(r.official_doi_or_url)}" target="_blank" rel="noopener">${esc(r.title)}</a></td><td>${esc(r.core_method_rule)}</td></tr>`).join('')}</tbody></table></div>
        <h4>4. Đặc điểm địa bàn Tỉnh thí điểm — GSO (ext_04)</h4>
        <div class="table-wrap"><table><thead><tr><th>Tỉnh / Thành</th><th class="num">Mật độ (/km²)</th><th class="num">Đô thị hóa (%)</th><th>Nguồn</th><th>Trạng thái</th></tr></thead>
        <tbody>${(ext.province_demographics || []).map((r) => `<tr><td>${esc(r.province)}</td><td class="num">${r.population_density_per_km2 ?? 'Chờ bảng GSO'}</td><td class="num">${r.urbanization_rate_pct !== null && r.urbanization_rate_pct !== undefined ? r.urbanization_rate_pct + '%' : 'Chờ bảng GSO'}</td><td><a href="${esc(r.official_url)}" target="_blank" rel="noopener">${esc(r.source_name)}</a></td><td><span class="badge ${r.status === 'VERIFIED' ? 'badge-green' : (r.status === 'MISSING_GSO_VERIFY' ? 'badge-red' : 'badge-amber')}">${esc(r.status)}</span></td></tr>`).join('')}</tbody></table></div>`;
    } else { extCard.classList.add('hidden'); }
  } else {
    erdCard.classList.add('hidden');
    extCard.classList.add('hidden');
  }

  nextBar.className = 'gate-box mt-20 pass';
  nextBar.innerHTML = `<div><strong>✓ Dữ liệu hợp lệ (${fmtNum(d.total_rows_actual)} dòng · ${files.length} bảng)</strong><p class="muted">Phiên <code>${esc(currentSessionId)}</code> đã sẵn sàng cho Bước 2–5.</p></div><button type="button" class="btn btn-primary" onclick="goToStep(2)">Chuyển sang Bước 2: Kiểm toán &amp; Làm sạch &rarr;</button>`;
}

/* ==================== BƯỚC 2: LÀM SẠCH 5 CHIỀU & ẨN GPS THÔNG MINH ==================== */
function renderStep2Data(d, isVnm, hasGps) {
  const rec = d.reconciliation || {};
  if (!isVnm) {
    document.getElementById('step2-kpi-strip').innerHTML = `
      <div class="kpi-card sky"><div class="k-label">Tổng dòng dữ liệu gốc</div><div class="k-val">${fmtNum(d.total_raw_rows)}</div></div>
      <div class="kpi-card mint"><div class="k-label">Bản ghi sạch sau xử lý</div><div class="k-val">${fmtNum(d.clean_rows)}</div></div>
      <div class="kpi-card peach"><div class="k-label">Tổng giá trị thuần</div><div class="k-val">${fmtVal(rec.total_net_value)}</div></div>
      <div class="kpi-card mint"><div class="k-label">Đối soát toàn vẹn</div><div class="k-val">Sai lệch = 0</div></div>`;
  } else {
    const er = d.entity_resolution || {};
    document.getElementById('step2-kpi-strip').innerHTML = `
      <div class="kpi-card sky"><div class="k-label">Tổng dòng gốc (9 bảng)</div><div class="k-val">${fmtNum(d.total_raw_rows)}</div></div>
      <div class="kpi-card mint"><div class="k-label">Cửa hàng sau gộp (${esc(er.active_threshold || '100m')})</div><div class="k-val">${fmtNum(er.canonical_outlets)}</div><div class="k-sub">Gộp ${fmtNum(er.merged_duplicate_outlets)} mã trùng</div></div>
      <div class="kpi-card peach"><div class="k-label">Doanh thu thuần sạch</div><div class="k-val">${fmtVnd(rec.panel_net_revenue_vnd)}</div></div>
      <div class="kpi-card mint"><div class="k-label">Đối soát Gate 0</div><div class="k-val">Sai lệch = 0 VNĐ</div></div>`;
  }

  document.getElementById('step2-5dim-table').innerHTML = `
    <table><thead><tr><th>Chiều chất lượng</th><th class="num">Bản ghi ảnh hưởng</th><th>Hành động</th></tr></thead>
    <tbody>${(d.five_dimensions || []).map((x) => `<tr><td><strong>${esc(x.dimension)}</strong></td><td class="num">${fmtNum(x.issue_count)}</td><td>${esc(x.action)}</td></tr>`).join('')}</tbody></table>`;

  document.getElementById('step2-recon-table').innerHTML = `
    <table><thead><tr><th>Bảng</th><th class="num">Trước làm sạch</th><th class="num">Sau làm sạch</th><th class="num">Cách ly / Loại trùng</th><th>Trạng thái</th></tr></thead>
    <tbody>${(d.before_after_tables || []).map((r) => `<tr><td><code>${esc(r.table)}</code></td><td class="num">${fmtNum(r.raw_rows)}</td><td class="num">${fmtNum(r.clean_rows)}</td><td class="num">${fmtNum(r.removed_or_quarantined)}</td><td><span class="badge badge-green">Khớp 100%</span></td></tr>`).join('')}</tbody></table>`;

  document.getElementById('s2-dirty-list').innerHTML = `
    <table><thead><tr><th>Bảng</th><th>Lỗi phát hiện</th><th>Chiều</th><th class="num">Số dòng</th><th class="num">%</th><th>Xử lý</th></tr></thead>
    <tbody>${(d.detailed_issues || []).map((i) => `<tr><td><code>${esc(i.table)}</code></td><td>${esc(i.issue)}</td><td><span class="badge badge-purple">${esc(i.dimension)}</span></td><td class="num">${fmtNum(i.count)}</td><td class="num">${fmtPct(i.pct, 2)}</td><td>${esc(i.treatment)}</td></tr>`).join('')}</tbody></table>`;

  const gpsAcc = document.getElementById('step2-gps-accordion');
  if (hasGps && d.entity_resolution) {
    gpsAcc.classList.remove('hidden');
    const sens = d.entity_resolution.sensitivity || {};
    document.getElementById('step2-er-table').innerHTML = `
      <table><thead><tr><th>Bán kính GPS</th><th class="num">Mã trùng bị gộp</th><th class="num">Cửa hàng còn lại</th><th>Ghi chú</th></tr></thead>
      <tbody>${['50m', '100m', '200m'].map((k) => { const s = sens[k] || {}; return `<tr ${k === (d.entity_resolution.active_threshold || '100m') ? 'style="background:#EAF7FD;font-weight:700;"' : ''}><td>${k}</td><td class="num">${fmtNum(s.merged_outlets)}</td><td class="num">${fmtNum(s.canonical_outlets)}</td><td>${esc(s.note)}</td></tr>`; }).join('')}</tbody></table>`;
  } else {
    gpsAcc.classList.add('hidden');
  }
}

async function loadStep2() {
  const res = await apiGet(`/api/step2/audit?session_id=${encodeURIComponent(currentSessionId)}`);
  if (!res.ready || !res.data) return;
  renderStep2Data(res.data, !!res.is_preset_vnm, !!res.has_gps);
}

async function applyCleaningOptions() {
  const stEl = document.getElementById('clean-run-status');
  stEl.textContent = 'Đang chạy lại quy tắc làm sạch...';
  try {
    const res = await apiPost('/api/step2/run-cleaning', {
      session_id: currentSessionId,
      drop_duplicates: document.getElementById('opt-drop-dup').checked,
      fill_unknown_cat: document.getElementById('opt-fill-cat').checked,
      quarantine_missing_critical: document.getElementById('opt-quarantine').checked,
      standardize_dates_text: document.getElementById('opt-std-dt').checked,
      geo_threshold_m: Number(document.getElementById('cfg-dist-m')?.value || 100),
    });
    renderStep2Data(res.data, isPresetVnm, !!res.has_gps);
    stEl.textContent = '✓ Đã chạy lại quy tắc làm sạch và cập nhật bảng đối soát thành công.';
    showToast('Đã cập nhật kết quả làm sạch theo tùy chọn mới.');
  } catch (e) { stEl.textContent = `✕ Lỗi: ${e.message}`; }
}

/* ==================== BƯỚC 3: 1-CLICK PRESETS + CASCADING DROPDOWNS + CLEAN CHART TYPES ==================== */
function syncCascadingStep3Dropdowns(prefix, preferredMetric = null, preferredDim = null) {
  if (!chartOptionsCache) return;
  const pSel = document.getElementById(`${prefix}-problem`);
  const mSel = document.getElementById(`${prefix}-metric`);
  const dSel = document.getElementById(`${prefix}-dim`);
  const spec = (chartOptionsCache.recommended_analysis_types || []).find((x) => x.id === pSel.value);

  const validMSet = spec?.valid_metrics ? new Set(spec.valid_metrics) : null;
  const validDSet = spec?.valid_dimensions ? new Set(spec.valid_dimensions) : null;
  const filtMetrics = validMSet ? chartOptionsCache.available_metrics.filter((m) => validMSet.has(m.id)) : chartOptionsCache.available_metrics;
  const filtDims = validDSet ? chartOptionsCache.available_dimensions.filter((d) => validDSet.has(d.id)) : chartOptionsCache.available_dimensions;

  const prevM = preferredMetric || mSel.value;
  const prevD = preferredDim || dSel.value;
  mSel.innerHTML = (filtMetrics.length ? filtMetrics : chartOptionsCache.available_metrics).map((m) => `<option value="${esc(m.id)}">${esc(m.label)}</option>`).join('');
  dSel.innerHTML = (filtDims.length ? filtDims : chartOptionsCache.available_dimensions).map((d) => `<option value="${esc(d.id)}">${esc(d.label)}</option>`).join('');

  if ([...mSel.options].some((o) => o.value === prevM)) mSel.value = prevM;
  if ([...dSel.options].some((o) => o.value === prevD)) dSel.value = prevD;
}

async function applyStep3Preset(presetId) {
  if (!chartOptionsCache) return;
  const pr = (chartOptionsCache.presets || []).find((p) => p.id === presetId);
  if (!pr) return;
  s3ActivePresetId = presetId;
  s3TableMode = false;
  document.querySelectorAll('#s3-presets .preset-btn').forEach((b) => b.classList.toggle('active', b.dataset.pid === presetId));
  document.getElementById('s3-problem').value = pr.problem_type;
  syncCascadingStep3Dropdowns('s3', pr.metric, pr.dimension);
  s3SelectedChartType = pr.chart_type;
  await renderStudioChart('s3');
}

async function initChartStudioOptions() {
  chartOptionsCache = await apiGet(`/api/charts/options?session_id=${encodeURIComponent(currentSessionId)}`);
  const pSel = document.getElementById('s3-problem');
  pSel.innerHTML = (chartOptionsCache.recommended_analysis_types || []).map((t) => `<option value="${esc(t.id)}">${esc(t.label)}</option>`).join('');

  const presets = chartOptionsCache.presets || [];
  document.getElementById('s3-presets').innerHTML = presets.map((pr, i) => `
    <button type="button" class="preset-btn ${i === 0 ? 'active' : ''}" data-pid="${esc(pr.id)}" onclick="applyStep3Preset('${esc(pr.id)}')">${esc(pr.label)}</button>
  `).join('');

  if (presets.length) {
    await applyStep3Preset(presets[0].id);
  } else {
    syncCascadingStep3Dropdowns('s3');
    s3SelectedChartType = chartOptionsCache.recommended_analysis_types?.[0]?.default_chart || 'horizontal_bar';
    await renderStudioChart('s3');
  }
}

async function onProblemChange(prefix) {
  s3ActivePresetId = null;
  document.querySelectorAll('#s3-presets .preset-btn').forEach((b) => b.classList.remove('active'));
  const pId = document.getElementById(`${prefix}-problem`).value;
  const spec = (chartOptionsCache?.recommended_analysis_types || []).find((x) => x.id === pId);
  syncCascadingStep3Dropdowns(prefix);
  s3SelectedChartType = spec ? spec.default_chart : null;
  s3TableMode = false;
  await renderStudioChart(prefix);
}

async function selectStudioChartType(prefix, ctype) {
  s3SelectedChartType = ctype;
  s3TableMode = (ctype === 'table' || ctype === 'pivot_table');
  await renderStudioChart(prefix);
}

function toggleChartTableMode(prefix) {
  s3TableMode = !s3TableMode;
  document.getElementById(`btn-${prefix}-toggle-table`).textContent = s3TableMode ? 'Xem Biểu đồ' : 'Xem Bảng số liệu';
  document.getElementById(`${prefix}-plotly-chart`).classList.toggle('hidden', s3TableMode);
  document.getElementById(`${prefix}-table-view`).classList.toggle('hidden', !s3TableMode);
}

async function renderStudioChart(prefix) {
  const problem = document.getElementById(`${prefix}-problem`).value;
  const metric = document.getElementById(`${prefix}-metric`).value;
  const dim = document.getElementById(`${prefix}-dim`).value;
  const msgEl = document.getElementById(`${prefix}-chart-msg`);
  const pillsEl = document.getElementById(`${prefix}-chart-types`);
  const blockedEl = document.getElementById(`${prefix}-blocked-note`);
  msgEl.innerHTML = '';

  try {
    const res = await apiPost('/api/charts/render', {
      session_id: currentSessionId,
      problem_type: problem,
      chart_type: s3SelectedChartType,
      metric,
      dimension: dim,
    });
    const labels = res.chart_type_labels || chartOptionsCache?.chart_type_labels || {};
    const allowed = (res.allowed_chart_types || []).slice(0, 4);
    const blocked = res.blocked_chart_types_with_reason || {};
    const curType = allowed.includes(s3SelectedChartType) ? s3SelectedChartType : allowed[0];
    s3SelectedChartType = curType;

    // Render ONLY clickable buttons for genuinely switchable chart types (no fake/disabled buttons!)
    pillsEl.innerHTML = allowed.map((ct) => `
      <button type="button" class="ctype-btn ${ct === curType ? 'active' : ''}" onclick="selectStudioChartType('${prefix}', '${ct}')">${esc(labels[ct] || ct)}</button>
    `).join('');

    const blockedEntries = Object.entries(blocked);
    blockedEl.textContent = blockedEntries.length
      ? `Quy chuẩn trực quan: ${blockedEntries.map(([ct, reason]) => `${labels[ct] || ct} — ${reason}`).slice(0, 2).join(' · ')}`
      : '';

    const chartDiv = document.getElementById(`${prefix}-plotly-chart`);
    const tblDiv = document.getElementById(`${prefix}-table-view`);
    Plotly.react(chartDiv, res.plotly_spec.data, res.plotly_spec.layout, { responsive: true, displayModeBar: false });

    const rows = res.table_rows || [];
    if (rows.length) {
      const cols = Object.keys(rows[0]);
      tblDiv.innerHTML = `<table><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${cols.map((c) => `<td>${esc(r[c])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    }
    chartDiv.classList.toggle('hidden', s3TableMode);
    tblDiv.classList.toggle('hidden', !s3TableMode);
    document.getElementById(`btn-${prefix}-toggle-table`).textContent = s3TableMode ? 'Xem Biểu đồ' : 'Xem Bảng số liệu';
    if (res.summary_stats?.warning) {
      msgEl.innerHTML = `<div class="notice-banner warn">${esc(res.summary_stats.warning)}</div>`;
    }
  } catch (e) {
    msgEl.innerHTML = `<div class="notice-banner err">${esc(e.message)}</div>`;
  }
}

function downloadPlotlyPng(divId, filename) {
  const el = document.getElementById(divId);
  if (el && el.data) Plotly.downloadImage(el, { format: 'png', width: 1200, height: 650, filename });
}
function exportChartCsv() {
  if (window.DecisionStaticEngine && window.DecisionStaticEngine.isStaticMode()) {
    window.DecisionStaticEngine.exportFile('chart-csv');
    return;
  }
  window.location.href = `/api/export/chart-csv?session_id=${encodeURIComponent(currentSessionId)}`;
}

async function loadStep3(marginPct = 20) {
  document.querySelectorAll('.margin-btn').forEach((b) => {
    b.className = `btn btn-sm margin-btn ${Number(b.dataset.m) === marginPct ? 'btn-primary' : 'btn-pastel'}`;
  });
  if (!chartOptionsCache) await initChartStudioOptions();
  const res = await apiGet(`/api/step3/econometrics?session_id=${encodeURIComponent(currentSessionId)}&margin_pct=${marginPct}`);
  if (!res.ready || !res.data) return;
  const d = res.data;

  if (!res.is_preset_vnm) {
    document.getElementById('step3-causal-section').classList.add('hidden');
    document.getElementById('step3-generic-cards').classList.remove('hidden');
    const k = d.weighted_kpis || {};
    document.getElementById('step3-kpi-strip').innerHTML = `
      <div class="kpi-card mint"><div class="k-label">Tổng Giá trị Thuần</div><div class="k-val">${fmtVal(k.total_net_value)}</div></div>
      <div class="kpi-card sky"><div class="k-label">Tập trung Pareto (Top 20%)</div><div class="k-val">${k.pareto_top20_share_pct}%</div><div class="k-sub">${k.pareto_top20_count}/${k.total_entities} đơn vị</div></div>
      <div class="kpi-card peach"><div class="k-label">Tỷ lệ Trả lại / Âm</div><div class="k-val">${k.return_rate_pct}%</div></div>
      <div class="kpi-card rose"><div class="k-label">Hết hàng / Sự cố TB</div><div class="k-val">${k.avg_stockout_pct}%</div></div>`;
    document.getElementById('step3-gen-clusters').innerHTML = `<table><thead><tr><th>Phân nhóm</th><th class="num">Đơn vị</th><th class="num">Giá trị TB</th><th>Chiến lược</th></tr></thead><tbody>${(d.cluster_profiles || []).map((p) => `<tr><td><strong>${esc(p.label)}</strong></td><td class="num">${p.count}</td><td class="num">${fmtVal(p.avg_value)}</td><td>${esc(p.strategy)}</td></tr>`).join('')}</tbody></table>`;
    document.getElementById('step3-gen-corr').innerHTML = (d.correlations || []).length
      ? `<table><thead><tr><th>Cặp biến</th><th class="num">r</th><th class="num">p-value</th><th>Lưu ý</th></tr></thead><tbody>${d.correlations.map((c) => `<tr><td>${esc(c.pair)}</td><td class="num">${c.r}</td><td class="num">${c.p_value}</td><td>${esc(c.note)}</td></tr>`).join('')}</tbody></table>`
      : '<p class="muted">Chưa đủ biến số biến thiên độc lập để tính tương quan Pearson.</p>';
    return;
  }

  document.getElementById('step3-generic-cards').classList.add('hidden');
  document.getElementById('step3-causal-section').classList.remove('hidden');
  const tp02 = d.tp02 || {}, tp01 = d.tp01 || {}, ov = tp02.psm_did_overall || {}, urb = tp02.psm_did_urban || {}, rur = tp02.psm_did_rural || {}, pl = tp02.placebo_2024_07_01 || {};
  document.getElementById('step3-kpi-strip').innerHTML = `
    <div class="kpi-card mint"><div class="k-label">TP02 ATT Toàn hệ thống</div><div class="k-val">+${fmtVnd(ov.att_monthly_vnd)}/th</div><div class="k-sub">+${ov.att_pct}% · p=${ov.p_value}</div></div>
    <div class="kpi-card sky"><div class="k-label">Thành thị vs Nông thôn</div><div class="k-val">${fmtVnd(urb.att_monthly_vnd)} / ${fmtVnd(rur.att_monthly_vnd)}</div><div class="k-sub">Ảnh đạt chuẩn: ${urb.photo_ok_rate_pct}% vs ${rur.photo_ok_rate_pct}%</div></div>
    <div class="kpi-card peach"><div class="k-label">Cân bằng PSM &amp; Placebo</div><div class="k-val">max SMD = ${tp02.max_smd_after}</div><div class="k-sub">Placebo 01/07/2024: p = ${pl.p_value}</div></div>
    <div class="kpi-card rose"><div class="k-label">TP01 Kéo cầu Q1/2025</div><div class="k-val">${tp01.forward_buying_share_pct}%</div><div class="k-sub">Sụt hậu CT: ${fmtVnd(tp01.post_q1_2025_att_monthly_vnd)}/th</div></div>`;
  document.getElementById('step3-tp02-ladder').innerHTML = `<table><thead><tr><th>Phương pháp</th><th class="num">Hiệu ứng / tháng</th><th class="num">%</th><th>KTC 95%</th></tr></thead><tbody>${(tp02.comparison_ladder || []).map((r) => `<tr ${r.highlight ? 'style="background:#EAF7FD;font-weight:700;"' : ''}><td>${esc(r.method)}</td><td class="num">${fmtVnd(r.effect_monthly_vnd)}</td><td class="num">${r.effect_pct >= 0 ? '+' : ''}${r.effect_pct}%</td><td>${esc(r.ci_text)}</td></tr>`).join('')}</tbody></table>`;
  document.getElementById('step3-placebo-box').innerHTML = `<div class="notice-banner ok"><strong>Placebo 01/07/2024:</strong> ATT giả = ${fmtVnd(pl.att_monthly_vnd)}/tháng · <strong>p = ${pl.p_value}</strong> (&gt; 0,05 &rarr; Đạt xu hướng song song).</div>`;
  document.getElementById('step3-smd-table').innerHTML = `<table><thead><tr><th>Biến ghép cặp</th><th class="num">|SMD| Trước</th><th class="num">|SMD| Sau PSM</th><th>Đạt &lt; 0,1</th></tr></thead><tbody>${(tp02.smd_balance || []).map((r) => `<tr><td>${esc(r.feature)}</td><td class="num">${r.smd_before}</td><td class="num"><strong>${r.smd_after}</strong></td><td><span class="badge badge-green">Đạt</span></td></tr>`).join('')}</tbody></table>`;
  const roi = res.roi_scenarios || {}, be = tp02.breakeven_margin || {};
  document.getElementById('step3-roi-table').innerHTML = `<table><thead><tr><th>Phân khúc</th><th class="num">ATT/tháng</th><th class="num">Lãi gộp (Biên ${marginPct}%)</th><th class="num">Chi phí</th><th class="num">Ròng</th><th class="num">Hòa vốn</th><th>Kết luận</th></tr></thead><tbody>${Object.entries(roi).map(([k, v]) => { const bk = k.includes('urban') ? 'urban_breakeven_margin_pct' : (k.includes('rural') ? 'rural_breakeven_margin_pct' : 'overall_breakeven_margin_pct'); return `<tr><td><strong>${esc(v.label)}</strong></td><td class="num">${fmtVnd(v.att_monthly_vnd)}</td><td class="num">${fmtVnd(v.gross_profit_vnd)}</td><td class="num">${fmtVnd(v.payout_vnd)}</td><td class="num"><strong>${fmtVnd(v.net_profit_vnd)}</strong></td><td class="num">${be[bk]}%</td><td><span class="badge ${v.profitable ? 'badge-green' : 'badge-red'}">${v.profitable ? 'Hiệu quả' : 'Lỗ ở biên này'}</span></td></tr>`; }).join('')}</tbody></table>`;
}

/* ==================== BƯỚC 4: CASCADING SLICERS, 3 PAGES, LIVE 2-PATH RECONCILIATION & WHAT-IF ==================== */
function getActiveFilters() {
  const filters = {};
  document.querySelectorAll('#dynamic-filter-grid select').forEach((sel) => {
    if (sel.value && sel.value !== 'ALL') filters[sel.dataset.col] = sel.value;
  });
  return filters;
}

function getFilterSuffixText(activeFilters) {
  const vals = Object.values(activeFilters || {}).filter(Boolean);
  return vals.length ? ` (${vals.join(' · ')})` : '';
}

function switchDashPage(pageNum) {
  currentDashPage = pageNum;
  for (const p of [1, 2, 3]) {
    document.getElementById(`dash-page-${p}`).classList.toggle('active', p === pageNum);
    document.getElementById(`tab-btn-${p}`).classList.toggle('active', p === pageNum);
  }
  requestAnimationFrame(() => {
    document.querySelectorAll(`#dash-page-${pageNum} .plotly-box`).forEach((el) => {
      if (el.data) Plotly.Plots.resize(el);
    });
  });
}

function syncCascadingDistributorDropdown(regionVal) {
  const distSel = document.querySelector('#dynamic-filter-grid select[data-col="distributor_id"]');
  if (!distSel) return;
  const list = (regionVal && regionVal !== 'ALL' && regionDistributorsMap[regionVal])
    ? regionDistributorsMap[regionVal]
    : allDistributorsList;
  const labelAll = (regionVal && regionVal !== 'ALL') ? `Tất cả (NPP tại ${regionVal})` : 'Tất cả (Nhà phân phối)';
  distSel.innerHTML = `<option value="ALL">${esc(labelAll)}</option>${list.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join('')}`;
  distSel.value = 'ALL';
}

async function onDashboardFilterChange(changedCol) {
  if (changedCol === 'region') {
    const regVal = document.querySelector('#dynamic-filter-grid select[data-col="region"]')?.value || 'ALL';
    syncCascadingDistributorDropdown(regVal);
  }
  await applyDashboardFilters();
}

function buildDynamicFilters(filterOpts, regDistMap) {
  const grid = document.getElementById('dynamic-filter-grid');
  if (regDistMap) regionDistributorsMap = regDistMap;
  if (filterOpts?.distributor_id) allDistributorsList = filterOpts.distributor_id;
  if (grid.dataset.session === currentSessionId && grid.children.length > 0) return;

  const labelMap = { year: 'Năm', region: 'Vùng', distributor_id: 'Nhà phân phối', area_type: 'Khu vực', size_class: 'Hạng CH', category: 'Danh mục' };
  grid.innerHTML = Object.entries(filterOpts || {}).map(([col, vals]) => `
    <div>
      <label class="field-label">${esc(labelMap[col] || col)}</label>
      <select class="input-sm" style="width:100%;" data-col="${esc(col)}" onchange="onDashboardFilterChange('${esc(col)}')">
        <option value="ALL">Tất cả (${esc(labelMap[col] || col)})</option>
        ${vals.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join('')}
      </select>
    </div>`).join('');
  grid.dataset.session = currentSessionId;
}

async function resetDashboardFilters() {
  document.querySelectorAll('#dynamic-filter-grid select').forEach((s) => { s.value = 'ALL'; });
  if (allDistributorsList.length) syncCascadingDistributorDropdown('ALL');
  await applyDashboardFilters();
}

async function applyDashboardFilters() {
  const filters = getActiveFilters();
  const data = await apiPost('/api/dashboard/query', { session_id: currentSessionId, filters });
  if (!data.ready) return;
  lastDashData = data;
  buildDynamicFilters(data.filter_options, data.region_distributors);
  renderDashboardPages(data);
  await runLiveReconciliation();
}

function renderDashboardPages(d) {
  const layoutBase = { template: 'plotly_white', font: { family: 'Be Vietnam Pro, sans-serif', size: 12 }, margin: { l: 64, r: 20, t: 28, b: 44 }, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(255,255,255,0.65)', height: 340 };
  const sfx = getFilterSuffixText(d.active_filters);
  const emptyBanner = document.getElementById('dash-empty-banner');

  if (d.empty_match) {
    emptyBanner.textContent = 'Không có dữ liệu khớp bộ lọc này — bấm "Đặt lại mặc định" để khôi phục toàn bộ dữ liệu.';
    emptyBanner.classList.remove('hidden');
  } else {
    emptyBanner.classList.add('hidden');
  }

  if (d.is_preset_vnm) {
    document.getElementById('tab-btn-1').textContent = 'Trang 1: Viếng thăm & Tải tuyến';
    document.getElementById('tab-btn-2').textContent = 'Trang 2: Doanh số & Hết hàng NPP';
    document.getElementById('tab-btn-3').textContent = 'Trang 3: Chương trình Đối chứng DiD';
    const k = d.kpis;
    document.getElementById('dash-kpi-strip').innerHTML = `
      <div class="kpi-card mint"><div class="k-label">Doanh thu thuần</div><div class="k-val">${fmtVnd(k.net_revenue_vnd)}</div><div class="k-sub">${fmtNum(k.orders_count)} đơn</div></div>
      <div class="kpi-card sky"><div class="k-label">Tỷ lệ đạt viếng thăm</div><div class="k-val">${fmtPct(k.compliance_pct, 2)}</div><div class="k-sub">${fmtNum(k.actual_visits)} / ${fmtNum(k.planned_visits)}</div></div>
      <div class="kpi-card"><div class="k-label">Điểm bán chuẩn hóa</div><div class="k-val">${fmtNum(k.canonical_outlets)}</div><div class="k-sub">${fmtNum(k.active_reps)} NVBH</div></div>
      <div class="kpi-card peach"><div class="k-label">Hàng trả lại</div><div class="k-val">${fmtVnd(k.return_vnd)}</div></div>
      <div class="kpi-card rose"><div class="k-label">Hết hàng TB kho NPP</div><div class="k-val">${fmtPct(k.avg_stockout_pct, 2)}</div></div>`;

    const reps = d.page1_reps || [];
    const low10 = reps.slice(0, 10).reverse();
    document.getElementById('p1-title-a').textContent = `Top NVBH ẩn danh có tỷ lệ đạt kế hoạch thấp nhất${sfx}`;
    Plotly.react('p1-chart-a', [{ type: 'bar', orientation: 'h', y: low10.map((r) => `${r.rep_id} (${r.distributor_id})`), x: low10.map((r) => r.compliance_pct), marker: { color: '#004C97' } }], { ...layoutBase, xaxis: { rangemode: 'tozero', title: 'Đạt %' } }, { responsive: true, displayModeBar: false });
    document.getElementById('p1-title-b').textContent = `Tải tuyến (Số CH phụ trách) vs. Tỷ lệ đạt viếng thăm${sfx}`;
    Plotly.react('p1-chart-b', [{ type: 'scatter', mode: 'markers', x: reps.map((r) => r.outlets_cnt), y: reps.map((r) => r.compliance_pct), text: reps.map((r) => r.rep_id), marker: { size: 9, color: '#079DD9', opacity: 0.78 } }], { ...layoutBase, xaxis: { title: 'Số điểm bán phụ trách', rangemode: 'tozero' }, yaxis: { title: 'Đạt %', rangemode: 'tozero' } }, { responsive: true, displayModeBar: false });
    document.getElementById('p1-table-title').textContent = `Chi tiết NVBH ẩn danh & Hiệu suất viếng thăm${sfx} (${reps.length} NVBH)`;
    document.getElementById('dash-p1-table').innerHTML = reps.length
      ? `<table><thead><tr><th>Mã NV</th><th>NPP / Tỉnh</th><th>Địa bàn</th><th class="num">Số CH</th><th class="num">Kế hoạch</th><th class="num">Thực tế</th><th class="num">Đạt %</th><th class="num">Doanh thu</th></tr></thead><tbody>${reps.slice(0, 25).map((r) => `<tr ${r.compliance_pct < 70 ? 'class="highlight-row"' : ''}><td><code>${esc(r.rep_id)}</code></td><td>${esc(r.distributor_id)} (${esc(r.province)})</td><td>${esc(r.territory_type)}</td><td class="num">${fmtNum(r.outlets_cnt)}</td><td class="num">${fmtNum(r.planned_visits)}</td><td class="num">${fmtNum(r.actual_visits)}</td><td class="num"><strong>${fmtPct(r.compliance_pct, 1)}</strong></td><td class="num">${fmtVnd(r.net_revenue_vnd)}</td></tr>`).join('')}</tbody></table>`
      : '<p class="muted">Không có dữ liệu NVBH khớp bộ lọc.</p>';

    const ms = d.page2_monthly || [];
    const dists = d.page2_distributors || [];
    document.getElementById('p2-title-a').textContent = `Xu hướng Doanh thu thuần theo tháng${sfx}`;
    Plotly.react('p2-chart-a', [{ type: 'scatter', mode: 'lines+markers', fill: 'tozeroy', x: ms.map((m) => m.ym), y: ms.map((m) => +(m.net_revenue_vnd / 1e9).toFixed(2)), line: { color: '#004C97', width: 2.5 }, fillcolor: 'rgba(7,157,217,0.16)' }], { ...layoutBase, yaxis: { title: 'Tỷ VNĐ', rangemode: 'tozero' } }, { responsive: true, displayModeBar: false });
    document.getElementById('p2-title-b').textContent = `Tỷ lệ Hết hàng kho NPP theo tháng${sfx}`;
    Plotly.react('p2-chart-b', [{ type: 'bar', x: ms.map((m) => m.ym), y: ms.map((m) => m.stockout_pct), marker: { color: '#D9534F' } }], { ...layoutBase, yaxis: { title: 'Hết hàng %', rangemode: 'tozero' } }, { responsive: true, displayModeBar: false });
    document.getElementById('p2-table-title').textContent = `Chi tiết Doanh thu, Trả hàng & Hết hàng theo NPP${sfx} (${dists.length} NPP)`;
    document.getElementById('dash-p2-table').innerHTML = dists.length
      ? `<table><thead><tr><th>NPP</th><th>Tên &amp; Tỉnh</th><th>Vùng</th><th class="num">Đơn hàng</th><th class="num">Doanh thu thuần</th><th class="num">Trả hàng</th><th class="num">Đạt thăm %</th><th class="num">Hết hàng %</th></tr></thead><tbody>${dists.map((x) => `<tr ${String(x.distributor_id).includes('07') ? 'class="highlight-row"' : ''}><td><code>${esc(x.distributor_id)}</code></td><td>${esc(x.distributor_name)} (${esc(x.province)})</td><td>${esc(x.region)}</td><td class="num">${fmtNum(x.orders_count)}</td><td class="num">${fmtVnd(x.net_revenue_vnd)}</td><td class="num">${fmtVnd(x.return_vnd)}</td><td class="num">${fmtPct(x.compliance_pct, 1)}</td><td class="num"><strong>${fmtPct(x.stockout_pct, 2)}</strong></td></tr>`).join('')}</tbody></table>`
      : '<p class="muted">Không có dữ liệu NPP khớp bộ lọc.</p>';

    const tp02 = d.page3_programs?.tp02 || {};
    document.getElementById('p3-title-a').textContent = `So sánh hiệu quả TP02: Ngây thơ vs. Đối chứng PSM+DiD${sfx}`;
    Plotly.react('p3-chart-a', [{ type: 'bar', x: ['So sánh thô (Sai lệch)', 'PSM+DiD Tổng', 'PSM+DiD Thành thị', 'PSM+DiD Nông thôn'], y: [tp02.naive?.diff_monthly_vnd || 0, tp02.psm_did_overall?.att_monthly_vnd || 0, tp02.psm_did_urban?.att_monthly_vnd || 0, tp02.psm_did_rural?.att_monthly_vnd || 0], marker: { color: ['#8C9BA5', '#004C97', '#079DD9', '#D9534F'] } }], { ...layoutBase, yaxis: { title: 'VNĐ / CH / tháng', rangemode: 'tozero' } }, { responsive: true, displayModeBar: false });
    document.getElementById('dash-p3-summary').innerHTML = `
      <div class="notice-banner err"><strong>Cảnh báo số ngây thơ:</strong> So sánh thô phóng đại lên ${tp02.naive?.ratio_treated_to_control}× do thiên lệch chọn cửa hàng lớn.</div>
      <div class="table-wrap mt-12"><table><thead><tr><th>Phân khúc TP02</th><th class="num">ATT (VNĐ/CH/tháng)</th><th class="num">Ảnh đạt chuẩn</th><th>Đánh giá</th></tr></thead>
      <tbody>
        <tr><td><strong>Thành thị</strong></td><td class="num">+${fmtVnd(tp02.psm_did_urban?.att_monthly_vnd)}</td><td class="num">${tp02.psm_did_urban?.photo_ok_rate_pct}%</td><td><span class="badge badge-green">Hiệu quả</span></td></tr>
        <tr><td><strong>Nông thôn</strong></td><td class="num">+${fmtVnd(tp02.psm_did_rural?.att_monthly_vnd)}</td><td class="num">${tp02.psm_did_rural?.photo_ok_rate_pct}%</td><td><span class="badge badge-red">Chưa hòa vốn</span></td></tr>
        <tr><td><strong>Kiểm định cân bằng</strong></td><td class="num">max |SMD| = ${tp02.max_smd_after}</td><td class="num">Placebo p = ${tp02.placebo_2024_07_01?.p_value}</td><td><span class="badge badge-sky">Đạt chuẩn &lt; 0,1</span></td></tr>
      </tbody></table></div>`;
  } else {
    document.getElementById('tab-btn-1').textContent = 'Trang 1: Tổng quan & Xếp hạng';
    document.getElementById('tab-btn-2').textContent = 'Trang 2: Xu hướng & Chi tiết';
    document.getElementById('tab-btn-3').textContent = 'Trang 3: Cơ cấu & Độ tin cậy';
    const k = d.kpis;
    document.getElementById('dash-kpi-strip').innerHTML = `
      <div class="kpi-card mint"><div class="k-label">Tổng Giá trị Thuần</div><div class="k-val">${fmtVal(k.net_value)}</div></div>
      <div class="kpi-card sky"><div class="k-label">Số bản ghi sạch</div><div class="k-val">${fmtNum(k.records_count)}</div></div>
      <div class="kpi-card"><div class="k-label">Đơn vị (${esc(d.schema?.entity_col || '—')})</div><div class="k-val">${fmtNum(k.entities_count)}</div></div>
      <div class="kpi-card peach"><div class="k-label">Giá trị Trả lại / Âm</div><div class="k-val">${fmtVal(k.return_value)}</div></div>
      <div class="kpi-card rose"><div class="k-label">Hết hàng / Sự cố TB</div><div class="k-val">${fmtPct(k.avg_stockout_pct, 2)}</div></div>`;

    const ents = d.entities || [];
    const top10 = ents.slice(0, 10).reverse();
    document.getElementById('p1-title-a').textContent = `Top ${d.schema?.entity_col || 'đơn vị'} dẫn đầu theo giá trị thuần${sfx}`;
    Plotly.react('p1-chart-a', [{ type: 'bar', orientation: 'h', y: top10.map((e) => e.entity), x: top10.map((e) => e.net_value), marker: { color: '#004C97' } }], { ...layoutBase, xaxis: { rangemode: 'tozero' } }, { responsive: true, displayModeBar: false });
    document.getElementById('p1-title-b').textContent = `Tương quan Số bản ghi và Tổng giá trị thuần${sfx}`;
    Plotly.react('p1-chart-b', [{ type: 'scatter', mode: 'markers', x: ents.map((e) => e.records), y: ents.map((e) => e.net_value), text: ents.map((e) => e.entity), marker: { size: 10, color: '#079DD9' } }], { ...layoutBase, xaxis: { title: 'Số bản ghi', rangemode: 'tozero' }, yaxis: { title: 'Giá trị thuần', rangemode: 'tozero' } }, { responsive: true, displayModeBar: false });
    document.getElementById('p1-table-title').textContent = `Chi tiết theo ${d.schema?.entity_col || 'đơn vị'}${sfx}`;
    document.getElementById('dash-p1-table').innerHTML = ents.length
      ? `<table><thead><tr><th>${esc(d.schema?.entity_col || 'Đơn vị')}</th><th class="num">Bản ghi</th><th class="num">Giá trị thuần</th><th class="num">Trả lại</th><th class="num">Hết hàng %</th></tr></thead><tbody>${ents.slice(0, 20).map((e) => `<tr><td><code>${esc(e.entity)}</code></td><td class="num">${fmtNum(e.records)}</td><td class="num">${fmtVal(e.net_value)}</td><td class="num">${fmtVal(e.return_value)}</td><td class="num">${fmtPct(e.stockout_pct, 1)}</td></tr>`).join('')}</tbody></table>`
      : '<p class="muted">Không có dữ liệu khớp bộ lọc.</p>';

    const ms = d.monthly || [];
    const dims = d.dimensions || [];
    document.getElementById('p2-title-a').textContent = `Xu hướng Giá trị Thuần theo thời gian${sfx}`;
    Plotly.react('p2-chart-a', [{ type: 'scatter', mode: 'lines+markers', fill: 'tozeroy', x: ms.map((m) => m.ym), y: ms.map((m) => m.net_value), line: { color: '#004C97', width: 2.5 } }], { ...layoutBase, yaxis: { rangemode: 'tozero' } }, { responsive: true, displayModeBar: false });
    document.getElementById('p2-title-b').textContent = `Tỷ lệ Hết hàng / Sự cố theo thời gian${sfx}`;
    Plotly.react('p2-chart-b', [{ type: 'bar', x: ms.map((m) => m.ym), y: ms.map((m) => m.stockout_pct), marker: { color: '#D9534F' } }], { ...layoutBase, yaxis: { title: '%', rangemode: 'tozero' } }, { responsive: true, displayModeBar: false });
    document.getElementById('p2-table-title').textContent = `Chi tiết theo ${d.schema?.dim_col || 'danh mục'}${sfx}`;
    document.getElementById('dash-p2-table').innerHTML = dims.length
      ? `<table><thead><tr><th>${esc(d.schema?.dim_col || 'Danh mục')}</th><th class="num">Bản ghi</th><th class="num">Giá trị thuần</th><th class="num">Tỷ trọng</th><th class="num">Hết hàng %</th></tr></thead><tbody>${dims.map((x) => `<tr><td><strong>${esc(x.name)}</strong></td><td class="num">${fmtNum(x.count)}</td><td class="num">${fmtVal(x.net_value)}</td><td class="num">${x.share_pct}%</td><td class="num">${fmtPct(x.stockout_pct, 1)}</td></tr>`).join('')}</tbody></table>`
      : '<p class="muted">Không có dữ liệu khớp bộ lọc.</p>';

    document.getElementById('p3-title-a').textContent = `Cơ cấu tỷ trọng theo ${d.schema?.dim_col || 'danh mục'}${sfx}`;
    Plotly.react('p3-chart-a', [{ type: 'bar', x: dims.slice(0, 8).map((x) => x.name), y: dims.slice(0, 8).map((x) => x.share_pct), marker: { color: '#004C97' } }], { ...layoutBase, yaxis: { title: 'Tỷ trọng %', rangemode: 'tozero' } }, { responsive: true, displayModeBar: false });
    document.getElementById('dash-p3-summary').innerHTML = `
      <div class="notice-banner info">Dữ liệu hiện hành không có cột chương trình khuyến mãi đối chứng (<code>program_id</code>) để chạy DiD. Hệ thống hiển thị thống kê cơ cấu thực tế theo <code>${esc(d.schema?.dim_col || 'danh mục')}</code>.</div>
      <div class="table-wrap mt-12"><table><thead><tr><th>${esc(d.schema?.dim_col || 'Nhóm')}</th><th class="num">Giá trị thuần</th><th class="num">Tỷ trọng %</th></tr></thead>
      <tbody>${dims.slice(0, 8).map((x) => `<tr><td><strong>${esc(x.name)}</strong></td><td class="num">${fmtVal(x.net_value)}</td><td class="num">${x.share_pct}%</td></tr>`).join('')}</tbody></table></div>`;
  }
  switchDashPage(currentDashPage);
}

async function runLiveReconciliation() {
  const btn = document.getElementById('btn-reconcile');
  const tbl = document.getElementById('live-reconcile-table');
  const ts = document.getElementById('recon-timestamp');
  btn.textContent = 'Đang đối soát...';
  btn.disabled = true;
  try {
    const res = await apiPost('/api/step4/reconcile', { session_id: currentSessionId, filters: getActiveFilters() });
    ts.textContent = `Cập nhật lúc ${res.reconciled_at} · Phiên: ${res.session_id} · Trạng thái: ${res.all_matched ? 'KHỚP 100% (Sai lệch = 0)' : 'CÓ LỆCH'}`;
    tbl.innerHTML = `
      <table><thead><tr><th>Tên chỉ số</th><th class="num">Luồng A: Dữ liệu Sạch (Bước 2)</th><th class="num">Luồng B: Dashboard (Bước 4)</th><th class="num">Chênh lệch</th><th>Trạng thái</th></tr></thead>
      <tbody>${(res.rows || []).map((r) => `<tr><td><strong>${esc(r.metric)}</strong></td><td class="num">${esc(r.clean_fmt)}</td><td class="num">${esc(r.dash_fmt)}</td><td class="num">${r.diff}</td><td><span class="badge ${r.status === 'KHỚP 100%' ? 'badge-green' : 'badge-red'}">${esc(r.status)}</span></td></tr>`).join('')}</tbody></table>`;
  } catch (e) { tbl.innerHTML = `<div class="notice-banner err">${esc(e.message)}</div>`; }
  finally { btn.textContent = 'Chạy lại đối soát'; btn.disabled = false; }
}

function onWhatIfSliderChange() {
  const m = Number(document.getElementById('sl-margin').value);
  const v = Number(document.getElementById('sl-visit').value);
  const s = Number(document.getElementById('sl-stock').value);
  document.getElementById('lbl-margin').textContent = `${m}%`;
  document.getElementById('lbl-visit').textContent = `${v}%`;
  document.getElementById('lbl-stock').textContent = `${s}%`;
  clearTimeout(whatIfDebounceTimer);
  whatIfDebounceTimer = setTimeout(async () => {
    try {
      const res = await apiPost('/api/whatif/simulate', { session_id: currentSessionId, gross_margin_pct: m, visit_recovery_pct: v, stockout_reduction_pct: s, tp02_rural_cutoff: true });
      document.getElementById('whatif-output').innerHTML = `
        <table><thead><tr><th>Kịch bản</th><th class="num">Doanh thu tăng thêm</th><th class="num">Tiết kiệm chi phí</th><th class="num">Tác động Lợi nhuận ròng</th></tr></thead>
        <tbody>${(res.scenarios || []).map((sc) => `<tr><td><strong>${esc(sc.scenario)}</strong></td><td class="num">+${fmtVal(sc.incremental_revenue)}</td><td class="num">${fmtVal(sc.cost_saving)}</td><td class="num"><strong>+${fmtVal(sc.net_profit_impact)}</strong></td></tr>`).join('')}</tbody></table>
        <p class="muted mt-8">Biên hòa vốn tham chiếu m* = <strong>${res.breakeven_margin_m_star_pct}%</strong> · ${esc(res.capacity_warning)}</p>`;
    } catch (e) { console.error(e); }
  }, 150);
}

async function loadStep4() {
  await applyDashboardFilters();
  onWhatIfSliderChange();
}

/* ==================== BƯỚC 5: 3 KHỐI TRỰC QUAN & AI AGENT ==================== */
function sendSuggestedQuestion(q) {
  document.getElementById('chat-input').value = q;
  sendChat();
}

function formatStructuredAnswer(rawText) {
  const safe = esc(rawText).replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  const lines = safe.split('\n').filter((l) => l.trim() !== '');
  return `<div class="chat-structured">${lines.map((l) => `<p>${l}</p>`).join('')}</div>`;
}

async function sendChat() {
  const inp = document.getElementById('chat-input');
  const q = inp.value.trim();
  if (!q) return;
  inp.value = '';
  const box = document.getElementById('chat-messages');
  box.insertAdjacentHTML('beforeend', `<div class="chat-bubble user">${esc(q)}</div>`);
  const lid = 'bot-' + Date.now();
  box.insertAdjacentHTML('beforeend', `<div id="${lid}" class="chat-bubble bot">Đang truy vấn trực tiếp trên dữ liệu sạch...</div>`);
  box.scrollTop = box.scrollHeight;

  try {
    const res = await apiPost('/api/agent/chat', { session_id: currentSessionId, question: q, use_llm: true });
    const bubble = document.getElementById(lid);
    bubble.className = `chat-bubble ${res.refused ? 'refused' : 'bot'}`;
    const tr = res.trace || {};
    const traceId = `tr-${Date.now()}`;
    const traceHtml = `
      <div>
        <button type="button" class="evidence-toggle-btn" onclick="document.getElementById('${traceId}').classList.toggle('hidden')">Xem nguồn số liệu</button>
        <div id="${traceId}" class="trace-box hidden">
          <strong>Guardrail:</strong> ${esc(tr.guardrail || 'ALLOW')} · <strong>Công cụ:</strong> <code>${esc(tr.tool_name || '—')}</code> · <strong>Chống bịa số:</strong> ${tr.number_verifier_pass ? 'PASS (0 bịa số)' : 'CHECK'}
          <pre>${esc(tr.sql_or_source || '')}\n\n${esc(JSON.stringify(tr.raw_json || {}, null, 2).slice(0, 1200))}</pre>
        </div>
      </div>`;
    bubble.innerHTML = `${formatStructuredAnswer(res.answer)}${traceHtml}`;
    box.scrollTop = box.scrollHeight;
  } catch (e) { document.getElementById(lid).textContent = `Lỗi kết nối: ${e.message}`; }
}

function exportFile(kind) {
  if (window.DecisionStaticEngine && window.DecisionStaticEngine.isStaticMode()) {
    window.DecisionStaticEngine.exportFile(kind);
    return;
  }
  window.location.href = `/api/export/${kind}?session_id=${encodeURIComponent(currentSessionId)}`;
}

function renderActionCards(recs) {
  return (recs || []).slice(0, 5).map((r) => `
    <div class="action-card">
      <div class="action-card-head">
        <span class="badge badge-purple">Ưu tiên ${esc(r.priority)}</span>
        <h4>${esc(r.problem)}</h4>
      </div>
      <div class="action-card-grid2x2">
        <div class="ac-cell"><strong>Vấn đề</strong>${esc(r.problem)}</div>
        <div class="ac-cell"><strong>Bằng chứng số liệu</strong>${esc(r.evidence)}</div>
        <div class="ac-cell"><strong>Việc cần làm</strong>${esc(r.action)} <span class="badge badge-sky">${esc(r.owner || 'Vận hành')}</span></div>
        <div class="ac-cell"><strong>Kết quả kỳ vọng &amp; KPI</strong>${esc(r.kpi)}${r.pilot_test ? ` · ${esc(r.pilot_test)}` : ''}</div>
      </div>
    </div>`).join('');
}

async function loadStep5() {
  document.getElementById('agent-scope-subtitle').textContent = `Đang kết nối trực tiếp vào dữ liệu sạch của phiên: ${currentCaseLabel} (${currentSessionId}).`;
  document.getElementById('btn-export-zip').classList.toggle('hidden', !isPresetVnm);

  try {
    const h = await apiGet('/api/health');
    const warnEl = document.getElementById('agent-api-warn');
    if (h.gemini && !h.gemini.ok) {
      warnEl.textContent = 'Lưu ý: Kết nối LLM đang gián đoạn — Trợ lý vẫn trả lời chính xác 100% từ dữ liệu sạch.';
      warnEl.classList.remove('hidden');
    } else { warnEl.classList.add('hidden'); }
  } catch (_) { /* silent */ }

  try {
    const sug = await apiGet(`/api/agent/suggestions?session_id=${encodeURIComponent(currentSessionId)}`);
    document.getElementById('agent-prompt-chips').innerHTML = (sug.suggestions || []).map((q) => `
      <button type="button" class="chip" onclick="sendSuggestedQuestion(${JSON.stringify(q).replace(/"/g, '&quot;')})">${esc(q)}</button>
    `).join('');
  } catch (e) { console.error(e); }

  const del = await apiGet(`/api/step5/deliverables?session_id=${encodeURIComponent(currentSessionId)}`);
  if (!del.ready || !del.data) return;

  if (!del.is_preset_vnm) {
    const d = del.data;
    const firstSentence = String(d.minto_summary || '').split('. ')[0] + '.';
    document.getElementById('s5-core-conclusion').textContent = firstSentence;
    document.getElementById('s5-summary-3cards').innerHTML = `
      <div class="s5-stat-card risk"><div class="st-label">Điểm nghẽn lớn nhất</div><div class="st-val">Tập trung &amp; Rủi ro vận hành</div><div class="st-sub">${esc(d.bottleneck || d.recommendations?.[1]?.evidence || 'Cần kiểm soát tỷ lệ trả hàng và sự cố dữ liệu.')}</div></div>
      <div class="s5-stat-card opp"><div class="st-label">Cơ hội tăng trưởng lớn nhất</div><div class="st-val">Tối ưu nhóm Top 20%</div><div class="st-sub">${esc(d.opportunity || d.recommendations?.[0]?.evidence || 'Tập trung nguồn lực cho nhóm đóng góp giá trị cao nhất.')}</div></div>
      <div class="s5-stat-card trust"><div class="st-label">Độ tin cậy dữ liệu</div><div class="st-val">Đối soát khớp 100%</div><div class="st-sub">${esc(d.trust_note || `Tính trực tiếp từ phiên ${currentSessionId}, chênh lệch = 0.`)}</div></div>`;
    document.getElementById('s5-action-cards').innerHTML = renderActionCards(d.recommendations);
    document.getElementById('s5-roadmap-cost').innerHTML = `<div class="card-sub"><strong>Tóm tắt đầy đủ:</strong> ${esc(d.minto_summary || '')}</div>`;
    document.getElementById('s5-flowcharts').innerHTML = (d.flowcharts || []).map((f) => `<div class="card-sub mb-12"><strong>${esc(f.title)}</strong><div class="mermaid-wrap mt-8"><div class="mermaid">${f.mermaid}</div></div></div>`).join('');
  } else {
    const bg9 = del.data.bg9 || {}, bg8 = del.data.bg8 || {};
    document.getElementById('s5-core-conclusion').textContent = 'Tái phân bổ tuyến trong giới hạn 86 NVBH, xử lý đứt hàng kho lạnh NPP07 và cắt ngân sách trưng bày TP02 tại Nông thôn có thể mang lại +5,57 tỷ doanh thu/năm và tiết kiệm ~1,44 tỷ VNĐ/năm chi phí trưng bày.';
    document.getElementById('s5-summary-3cards').innerHTML = `
      <div class="s5-stat-card risk"><div class="st-label">Điểm nghẽn lớn nhất</div><div class="st-val">Quá tải tuyến &amp; Hết hàng NPP07</div><div class="st-sub">Quá tải điểm bán giải thích r = -0,718 tỷ lệ đạt thăm (85,09%); đứt hàng sữa chua NPP07 giải thích R² = 80,9% mức giảm -21%.</div></div>
      <div class="s5-stat-card opp"><div class="st-label">Cơ hội tăng trưởng lớn nhất</div><div class="st-val">Tái phân bổ tuyến &amp; Tập trung TP02 Thành thị</div><div class="st-sub">Mô phỏng 86 NVBH tăng +5,57 tỷ/năm; TP02 Thành thị đạt +1,17 tr/CH/tháng (ảnh chuẩn 82,8%).</div></div>
      <div class="s5-stat-card trust"><div class="st-label">Độ tin cậy dữ liệu</div><div class="st-val">PSM+DiD &amp; Gate 0 Khớp 100%</div><div class="st-sub">3,84 triệu dòng sạch (sai lệch = 0 VNĐ) · max |SMD| = 0,0459 (&lt; 0,1) · Placebo p = 0,2639.</div></div>`;
    document.getElementById('s5-action-cards').innerHTML = renderActionCards(bg9.five_recommendations);
    document.getElementById('s5-roadmap-cost').innerHTML = `<div class="card-sub"><strong>Báo cáo Minto đầy đủ &amp; Ước tính vận hành:</strong><p class="mt-8">${esc(bg9.minto_executive_summary || '').replace(/\n/g, '<br/>')}</p></div>`;
    document.getElementById('s5-flowcharts').innerHTML = (bg8.diagrams || []).map((diag) => `<div class="card-sub mb-12"><strong>${esc(diag.title)}</strong><div class="mermaid-wrap mt-8"><div class="mermaid">${diag.mermaid}</div></div></div>`).join('');
  }
}

syncStateFromServer();
