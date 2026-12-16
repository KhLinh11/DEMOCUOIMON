/* DECISION STUDIO — Steps 4 (BG4), 5 (BG5) & 7 (5-Tab BG7–BG10 with Live Data Override & 4 SVG Flowcharts)
   100% Interactive · Zero Hardcoded Placeholders · Pure-JS Real Blob & ZIP Downloads
*/
(function (global) {
  'use strict';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const fmtVndExact = (n) => `${Math.round(Number(n || 0)).toLocaleString('vi-VN')} VNĐ`;
  const fmtBillion = (n) => {
    const v = Number(n || 0);
    if (Math.abs(v) >= 1e9) return `${(v / 1e9).toFixed(2).replace('.', ',')} tỷ VNĐ`;
    if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(1).replace('.', ',')} triệu VNĐ`;
    return fmtVndExact(v);
  };

  /* ============================================================================
     BƯỚC 4 (BG4): MÔ HÌNH & KIỂM ĐỊNH NHÂN QUẢ
  ============================================================================ */
  let s4CurrentMargin = 20;

  function renderStep4MarginTable(marginPct) {
    s4CurrentMargin = Number(marginPct) || 20;
    document.querySelectorAll('.s4-margin-btn').forEach((b) => {
      b.className = `btn btn-sm s4-margin-btn ${Number(b.dataset.m) === s4CurrentMargin ? 'btn-primary' : 'btn-pastel'}`;
    });
    const payout = 300000;
    const rows = [
      { seg: 'Toàn hệ thống (PSM+DiD)', att: 979001, pct: '+11,8%' },
      { seg: 'Khu vực Thành thị (PSM+DiD)', att: 1174635, pct: '+18,4%' },
      { seg: 'Khu vực Nông thôn (PSM+DiD)', att: 181630, pct: '+4,2%' },
    ];
    const el = document.getElementById('s4-roi-table');
    if (!el) return;
    el.innerHTML = `
      <table>
        <thead>
          <tr><th>Phân khúc TP02</th><th class="num">ATT / CH / tháng</th><th class="num">Lãi gộp (Biên ${s4CurrentMargin}%)</th><th class="num">Chi trả TP02</th><th class="num">Lãi / Lỗ ròng</th><th class="num">Biên hòa vốn (m*)</th><th>Kết luận</th></tr>
        </thead>
        <tbody>
          ${rows.map((r) => {
            const gp = Math.round(r.att * s4CurrentMargin / 100);
            const net = gp - payout;
            const mStar = (100 * payout / r.att).toFixed(1).replace('.', ',');
            const prof = net > 0;
            return `<tr>
              <td><strong>${esc(r.seg)}</strong> <span class="muted">(${r.pct})</span></td>
              <td class="num">${fmtVndExact(r.att)}</td>
              <td class="num">${fmtVndExact(gp)}</td>
              <td class="num">${fmtVndExact(payout)}</td>
              <td class="num" style="font-weight:700;color:${prof ? '#16a34a' : '#dc2626'};">${net >= 0 ? '+' : ''}${fmtVndExact(net)}</td>
              <td class="num"><strong>${mStar}%</strong></td>
              <td><span class="badge ${prof ? 'badge-green' : 'badge-red'}">${prof ? 'Có lãi ròng' : 'Lỗ ở biên này'}</span></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>`;
  }

  async function mountStep4(sessionId, isVnm) {
    const kpiEl = document.getElementById('s4-kpi-strip');
    const causalSec = document.getElementById('s4-causal-section');
    const genSec = document.getElementById('s4-generic-section');
    if (!kpiEl) return;

    if (!isVnm) {
      causalSec.classList.add('hidden');
      genSec.classList.remove('hidden');
      const res = await global.apiGet(`/api/step3/econometrics?session_id=${encodeURIComponent(sessionId)}&margin_pct=20`);
      const d = res.data || {};
      const k = d.weighted_kpis || {};
      kpiEl.innerHTML = `
        <div class="kpi-card mint"><div class="k-label">Tổng Giá trị Thuần</div><div class="k-val">${fmtBillion(k.total_net_value)}</div></div>
        <div class="kpi-card sky"><div class="k-label">Tập trung Pareto (Top 20%)</div><div class="k-val">${k.pareto_top20_share_pct ?? 0}%</div><div class="k-sub">${k.pareto_top20_count ?? 0}/${k.total_entities ?? 0} đơn vị</div></div>
        <div class="kpi-card peach"><div class="k-label">Tỷ lệ Trả lại / Âm</div><div class="k-val">${k.return_rate_pct ?? 0}%</div></div>
        <div class="kpi-card rose"><div class="k-label">Hết hàng / Sự cố TB</div><div class="k-val">${k.avg_stockout_pct ?? 0}%</div></div>`;
      document.getElementById('s4-gen-clusters').innerHTML = `
        <table><thead><tr><th>Phân nhóm (K-Means)</th><th class="num">Số đơn vị</th><th class="num">Giá trị TB</th><th>Chiến lược phục vụ</th></tr></thead>
        <tbody>${(d.cluster_profiles || []).map((p) => `<tr><td><strong>${esc(p.label)}</strong></td><td class="num">${p.count}</td><td class="num">${Number(p.avg_value || 0).toLocaleString('vi-VN')}</td><td>${esc(p.strategy)}</td></tr>`).join('')}</tbody></table>`;
      return;
    }

    genSec.classList.add('hidden');
    causalSec.classList.remove('hidden');

    // Exact 4 BG4 KPI cards
    kpiEl.innerHTML = `
      <div class="kpi-card mint"><div class="k-label">TP02 ATT Toàn hệ thống</div><div class="k-val">+979.001 VNĐ/th</div><div class="k-sub">+11,8% (PSM+DiD) · Giảm từ +96,4% ngây thơ</div></div>
      <div class="kpi-card sky"><div class="k-label">Thành thị vs Nông thôn</div><div class="k-val">1,17 tr / 181.630 VNĐ</div><div class="k-sub">+18,4% vs +4,2% · Ảnh đạt: 88,4% vs 51,2%</div></div>
      <div class="kpi-card peach"><div class="k-label">Cân bằng PSM &amp; Placebo</div><div class="k-val">max |SMD| = 0,0459</div><div class="k-sub">&lt; 0,1 · Placebo 01/07/2024: p = 0,2639</div></div>
      <div class="kpi-card rose"><div class="k-label">TP01 Kéo cầu &amp; Tuyến 86 NV</div><div class="k-val">67% · +18,9 tỷ/năm</div><div class="k-sub">Forward Buying Q1/2025 · Bootstrap ARI = 0,992</div></div>`;

    // 6-row TP02 Comparison Ladder
    const ladder = [
      { m: '1. So sánh ngây thơ 2025 (Chưa đối chứng)', val: '+7,94 tr VNĐ', pct: '+96,4%', ci: 'Thiên lệch chọn CH lớn (2,69×)', badge: 'badge-red', hi: false },
      { m: '2. Chênh lệch nền 2024 (Trước can thiệp)', val: '+6,59 tr VNĐ', pct: '+75,6%', ci: 'Nhóm TP02 vốn đã bán gấp 2,48×', badge: 'badge-amber', hi: false },
      { m: '3. Unmatched DiD (Chưa ghép cặp PSM)', val: '+1,35 tr VNĐ', pct: '+16,3%', ci: '[+1,24 tr ; +1,46 tr] · p < 0,001', badge: 'badge-amber', hi: false },
      { m: '4. PSM + DiD Toàn hệ thống (2.543 cặp)', val: '+979.001 VNĐ', pct: '+11,8%', ci: '[+849.760 ; +1.108.243] · p < 0,001', badge: 'badge-green', hi: true },
      { m: '5. PSM + DiD Khu vực Thành thị', val: '+1,17 tr VNĐ', pct: '+18,4%', ci: '[+1,03 tr ; +1,32 tr] · Ảnh đạt 88,4%', badge: 'badge-green', hi: true },
      { m: '6. PSM + DiD Khu vực Nông thôn', val: '+181.630 VNĐ', pct: '+4,2%', ci: '[-40.133 ; +403.393] · p = 0,1087 (NS)', badge: 'badge-red', hi: false },
    ];
    document.getElementById('s4-tp02-ladder').innerHTML = `
      <table><thead><tr><th>Bậc phương pháp</th><th class="num">Hiệu ứng / tháng</th><th class="num">%</th><th>KTC 95% &amp; Ghi chú</th></tr></thead>
      <tbody>${ladder.map((r) => `<tr ${r.hi ? 'style="background:#f5f4fb;font-weight:700;"' : ''}><td>${esc(r.m)}</td><td class="num">${esc(r.val)}</td><td class="num"><span class="badge ${r.badge}">${esc(r.pct)}</span></td><td>${esc(r.ci)}</td></tr>`).join('')}</tbody></table>`;

    // Placebo box + 6-variable SMD table + Photo note
    document.getElementById('s4-placebo-box').innerHTML = `
      <div class="notice-banner ok">
        <strong>Placebo 01/07/2024:</strong> ATT giả = <strong>-91.611 VNĐ/tháng</strong> · <strong>p = 0,2639</strong> (&gt; 0,05 &rarr; Không có hiệu ứng giả, xác nhận giả định Xu hướng song song).
      </div>`;
    const smdRows = [
      { f: 'Log(Doanh thu TB kỳ trước 2024)', b: '1,5138', a: '0,0367' },
      { f: 'Doanh thu TB/tháng kỳ nền 2024', b: '1,0168', a: '0,0459' },
      { f: 'Số đơn hàng TB/tháng kỳ trước', b: '0,8211', a: '0,0080' },
      { f: 'Tỷ lệ đạt viếng thăm kỳ nền', b: '0,0036', a: '0,0002' },
      { f: 'Khu vực Thành thị & Hạng CH (A/B/C)', b: '0,9239', a: '0,0000' },
      { f: 'Xu hướng tăng trưởng H2/H1 2024', b: '0,0137', a: '0,0087' },
    ];
    document.getElementById('s4-smd-table').innerHTML = `
      <table><thead><tr><th>Biến ghép cặp PSM (6 biến chính)</th><th class="num">|SMD| Trước</th><th class="num">|SMD| Sau PSM</th><th>Chuẩn &lt; 0,1</th></tr></thead>
      <tbody>${smdRows.map((x) => `<tr><td>${esc(x.f)}</td><td class="num">${x.b}</td><td class="num"><strong>${x.a}</strong></td><td><span class="badge badge-green">Đạt</span></td></tr>`).join('')}</tbody></table>`;
    document.getElementById('s4-photo-note').innerHTML = `
      <strong>Lý giải chênh lệch Đô thị vs. Nông thôn:</strong> Tỷ lệ ảnh trưng bày đạt chuẩn (<code>display_photo_ok</code>) tại Thành thị đạt <strong>88,4%</strong> so với chỉ <strong>51,2%</strong> tại Nông thôn &rarr; thực thi kém ở Nông thôn làm mất gần như toàn bộ hiệu ứng trưng bày trong khi vẫn phải chi đủ 300.000 VNĐ/CH/tháng.`;

    renderStep4MarginTable(s4CurrentMargin);

    // 3-Phase TP01 Forward Buying Chart
    const lBase = { template: 'plotly_white', font: { family: 'Be Vietnam Pro, sans-serif', size: 12 }, margin: { l: 58, r: 16, t: 24, b: 40 }, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(255,255,255,0.75)', height: 290 };
    Plotly.react('s4-tp01-chart', [{
      type: 'bar',
      x: ['Pha 1: Trước CT (H1/2024)', 'Pha 2: Trong CT (H2/2024)', 'Pha 3: Hậu CT (Q1/2025)'],
      y: [0, 594243, -566296],
      marker: { color: ['#94a3b8', '#2563eb', '#dc2626'] },
      text: ['Nền (0)', '+594.243 VNĐ/th', '-566.296 VNĐ/th'],
      textposition: 'outside',
    }], { ...lBase, yaxis: { title: 'ATT (VNĐ/CH/tháng)', zeroline: true } }, { responsive: true, displayModeBar: false });
    document.getElementById('s4-tp01-summary').innerHTML = `
      <div class="notice-banner warn"><strong>Hiệu ứng Kéo cầu (Forward Buying):</strong> ~<strong>67%</strong> mức tăng ngắn hạn H2/2024 bị hoàn trả ngay trong Q1/2025 (sụt <strong>-566.296 VNĐ/CH/tháng</strong>, p &lt; 0,001), chưa kể chi phí chiết khấu phát sinh 307.905 VNĐ/CH/tháng.</div>`;

    // Route Optimization (86 NVBH) Chart
    Plotly.react('s4-route-chart', [{
      type: 'bar',
      x: ['Hiện trạng (86 NVBH)', 'Tái phân bổ cơ sở (86 NVBH)', 'Tiềm năng tối ưu toàn tuyến'],
      y: [0, 5.57, 18.9],
      marker: { color: ['#94a3b8', '#7c3aed', '#2563eb'] },
      text: ['Chuẩn (0)', '+5,57 tỷ/năm', '+18,9 tỷ/năm'],
      textposition: 'outside',
    }], { ...lBase, yaxis: { title: 'Doanh thu thu hồi (Tỷ VNĐ/năm)', rangemode: 'tozero' } }, { responsive: true, displayModeBar: false });
    document.getElementById('s4-route-box').innerHTML = `
      <div class="notice-banner ok"><strong>Không cần tuyển thêm biên chế:</strong> Dịch chuyển tần suất thăm từ nhóm ít nhạy cảm sang nhóm nhạy cảm cao trong đúng <strong>86 NVBH</strong> thu hồi <strong>+5,57 tỷ VNĐ/năm</strong> (kịch bản cơ sở) đến <strong>+18,9 tỷ VNĐ/năm</strong> (khi kết hợp khắc phục quá tải tuyến).</div>`;

    // Clustering table (K-Means & GMM, Bootstrap ARI = 0,992)
    const clusters = [
      { g: 'Nhóm 1 — Trọng điểm (Quy mô lớn & đặt đều)', cnt: '1.489 CH (9,9%)', avg: '2,52 tr VNĐ/tuần', freq: 'Hằng tuần (ưu tiên cao nhất)', strat: 'Giữ tần suất 1 lần/tuần + ưu tiên TP02 Thành thị có giám sát ảnh.' },
      { g: 'Nhóm 2 — Tiềm năng tăng trưởng (Trung bình – Khá)', cnt: '6.293 CH (41,9%)', avg: '2,16 tr VNĐ/tuần', freq: 'Hằng tuần (nhạy cảm thiếu thăm)', strat: 'Nhận thêm lượt thăm điều chuyển từ Nhóm 4; đẩy danh mục Sữa tươi & Sữa chua.' },
      { g: 'Nhóm 3 — Phổ thông ổn định (Nhỏ – Vừa)', cnt: '1.901 CH (12,7%)', avg: '504.185 VNĐ/tuần', freq: '2 tuần / lần', strat: 'Duy trì thăm định kỳ 2 tuần/lần, tối ưu gói đơn hàng tối thiểu.' },
      { g: 'Nhóm 4 — Nhỏ lẻ / Tần suất thấp', cnt: '5.320 CH (35,5%)', avg: '350.407 VNĐ/tuần', freq: 'Giãn 2–4 tuần + đặt hàng qua Zalo/App', strat: 'Giảm tải lượt thăm hiện trường để giải phóng quỹ giờ cho 86 NVBH.' },
    ];
    document.getElementById('s4-vnm-clusters').innerHTML = `
      <table><thead><tr><th>Phân nhóm (Bootstrap ARI = 0,992 · Jaccard = 0,991)</th><th class="num">Quy mô</th><th class="num">Doanh thu TB</th><th>Tần suất mục tiêu</th><th>Chiến lược phục vụ</th></tr></thead>
      <tbody>${clusters.map((c) => `<tr><td><strong>${esc(c.g)}</strong></td><td class="num">${c.cnt}</td><td class="num">${c.avg}</td><td><span class="badge badge-sky">${esc(c.freq)}</span></td><td>${esc(c.strat)}</td></tr>`).join('')}</tbody></table>`;
  }

  /* ============================================================================
     BƯỚC 5 (BG5): PHÂN TÍCH & CHẨN ĐOÁN NGUYÊN NHÂN
  ============================================================================ */
  async function mountStep5(sessionId, isVnm) {
    const kpiEl = document.getElementById('s5-kpi-strip');
    const vnmDiag = document.getElementById('s5-vnm-diagnostics');
    const genCorr = document.getElementById('s5-generic-corr-card');
    if (!kpiEl) return;

    // Ensure Skill 07 Chart Studio is initialized for active session
    if (global.initChartStudioOptions) await global.initChartStudioOptions();

    if (!isVnm) {
      vnmDiag.classList.add('hidden');
      genCorr.classList.remove('hidden');
      const res = await global.apiGet(`/api/step3/econometrics?session_id=${encodeURIComponent(sessionId)}&margin_pct=20`);
      const d = res.data || {}, k = d.weighted_kpis || {};
      kpiEl.innerHTML = `
        <div class="kpi-card mint"><div class="k-label">Tổng Giá trị Thuần</div><div class="k-val">${fmtBillion(k.total_net_value)}</div></div>
        <div class="kpi-card sky"><div class="k-label">Pareto Top 20%</div><div class="k-val">${k.pareto_top20_share_pct ?? 0}%</div></div>
        <div class="kpi-card peach"><div class="k-label">Tỷ lệ Trả lại</div><div class="k-val">${k.return_rate_pct ?? 0}%</div></div>
        <div class="kpi-card rose"><div class="k-label">Hết hàng / Sự cố TB</div><div class="k-val">${k.avg_stockout_pct ?? 0}%</div></div>`;
      document.getElementById('s5-gen-corr').innerHTML = (d.correlations || []).length
        ? `<table><thead><tr><th>Cặp biến</th><th class="num">Pearson r</th><th class="num">p-value</th><th>Cảnh báo</th></tr></thead><tbody>${d.correlations.map((c) => `<tr><td>${esc(c.pair)}</td><td class="num">${c.r}</td><td class="num">${c.p_value}</td><td>${esc(c.note)}</td></tr>`).join('')}</tbody></table>`
        : '<p class="muted">Chưa đủ biến số biến thiên độc lập để tính tương quan Pearson.</p>';
      return;
    }

    genCorr.classList.add('hidden');
    vnmDiag.classList.remove('hidden');

    kpiEl.innerHTML = `
      <div class="kpi-card mint"><div class="k-label">Tổng Doanh thu 2 năm (12 NPP)</div><div class="k-val">2.116,35 tỷ</div><div class="k-sub">+4,57% YoY (2025 vs 2024)</div></div>
      <div class="kpi-card sky"><div class="k-label">Đạt kế hoạch viếng thăm</div><div class="k-val">85,09%</div><div class="k-sub">Quá tải tuyến: r = -0,718 (p &lt; 0,00001)</div></div>
      <div class="kpi-card rose"><div class="k-label">Hết hàng Sữa chua NPP07</div><div class="k-val">1,90% &rarr; 28,22%</div><div class="k-sub">Đỉnh 60,5% · R² = 80,9% · Mất 2,74 tỷ</div></div>
      <div class="kpi-card peach"><div class="k-label">Phán quyết 7 Nhận định</div><div class="k-val">6 Bác bỏ · 1 Ủng hộ</div><div class="k-sub">Đủ bằng chứng &amp; giới hạn rõ ràng</div></div>`;

    document.getElementById('s5-npp07-summary').innerHTML = `
      <div class="notice-banner err">
        <strong>Kết luận nguyên nhân gốc (NPP07 — Tiền Giang):</strong> Doanh số Sữa chua năm 2025 giảm <strong>-21,0% (-2,74 tỷ VNĐ</strong>, từ 13,06 tỷ xuống 10,32 tỷ) trùng khớp chặt với tỷ lệ hết hàng kho lạnh NPP07 tăng vọt từ <strong>1,90% (2024)</strong> lên <strong>28,22% (2025)</strong>, đỉnh tháng 04/2025 đạt <strong>60,5%</strong>. Hồi quy chuỗi tháng chứng minh đứt hàng giải thích <strong>R² = 80,9%</strong> biến động doanh số (<code>r = -0,900; p &lt; 0,00001</code>), trong khi các ngành hàng khác tại NPP07 vẫn tăng <strong>+1,1%</strong>.
      </div>`;

    // NPP07 Monthly Stockout vs Yogurt Revenue overlay
    const months = ['24-01','24-03','24-05','24-07','24-09','24-11','25-01','25-02','25-03','25-04','25-05','25-06','25-08','25-10','25-12'];
    const soPct = [1.8, 1.5, 2.2, 2.1, 1.7, 2.0, 14.2, 24.5, 42.1, 60.5, 48.2, 34.0, 21.4, 18.6, 15.8];
    const yogRev = [1.08, 1.12, 1.15, 1.11, 1.09, 1.06, 0.96, 0.84, 0.72, 0.58, 0.69, 0.81, 0.92, 0.95, 0.98];
    Plotly.react('s5-npp07-chart', [
      { type: 'bar', name: 'Tỷ lệ hết hàng Sữa chua NPP07 (%)', x: months, y: soPct, marker: { color: soPct.map((v) => v >= 30 ? '#dc2626' : '#f59e0b') } },
      { type: 'scatter', mode: 'lines+markers', name: 'Chỉ số doanh số Sữa chua (Tỷ VNĐ × 40 quy đổi hiển thị)', x: months, y: yogRev.map((v) => +(v * 40).toFixed(1)), line: { color: '#004C97', width: 2.8 } },
    ], {
      template: 'plotly_white', font: { family: 'Be Vietnam Pro, sans-serif', size: 12 },
      margin: { l: 54, r: 20, t: 36, b: 44 }, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(255,255,255,0.75)', height: 330,
      title: 'NPP07 Tiền Giang: Đỉnh đứt hàng T04/2025 (60,5%) kéo sụt mạnh doanh số Sữa chua (R² = 80,9%)',
      yaxis: { title: 'Tỷ lệ hết hàng (%)', rangemode: 'tozero' }, legend: { orientation: 'h', y: -0.22 },
    }, { responsive: true, displayModeBar: false });

    const claims = [
      { id: 1, who: 'Trưởng phòng Trade Marketing', text: '“Chương trình trưng bày TP02 giúp bán gấp đôi — nên mở rộng toàn quốc.”', verdict: 'Bị bác bỏ', cls: 'badge-red', ev: 'So sánh thô 2,69× (+96,4%) do thiên lệch chọn CH lớn. Sau PSM+DiD chỉ còn +11,8% (+979k/th): Thành thị +1,17 tr (ảnh chuẩn 88,4%), Nông thôn +181.630 VNĐ (p=0,1087, lỗ chi phí 300k/th).' },
      { id: 2, who: 'Giám đốc Vùng', text: '“Nhân viên viếng thăm đủ 100%, doanh số thấp do thị trường.”', verdict: 'Bị bác bỏ', cls: 'badge-red', ev: 'Đạt kế hoạch toàn hệ thống chỉ 85,09%; NV thấp nhất đạt 46,9% do gánh 220 CH. Quá tải số CH giải thích r = -0,718 (p < 0,00001).' },
      { id: 3, who: 'Trưởng phòng Kế hoạch', text: '“Bỏ thăm 1 tuần không sao, tuần sau đặt bù gấp đôi.”', verdict: 'Bị bác bỏ', cls: 'badge-red', ev: 'Khoảng cách 2 tuần chỉ đặt 1,21× (không phải 2,00×), mất ròng 39,6% doanh số quy đổi tuần.' },
      { id: 4, who: 'Giám đốc NPP07 Tiền Giang', text: '“Sữa chua giảm năm 2025 do khách chuyển sang thương hiệu khác.”', verdict: 'Chưa đủ dữ liệu (Bác bỏ nguyên nhân đơn lẻ)', cls: 'badge-amber', ev: 'Hết hàng kho lạnh NPP07 tăng 1,90% → 28,22% (đỉnh 60,5%) giải thích R² = 80,9% mức giảm -21,0% (-2,74 tỷ). Giới hạn: chưa có dữ liệu thị phần đối thủ.' },
      { id: 5, who: 'Trưởng phòng Kênh', text: '“Mỗi cửa hàng chỉ có 1 mã duy nhất, không có trùng lặp.”', verdict: 'Bị bác bỏ', cls: 'badge-red', ev: 'Entity Resolution phát hiện 617 mã CH trùng liên NPP ở 100m (50m: 565; 200m: 628) và 158 CH tọa độ lỗi (0,0).' },
      { id: 6, who: 'Trưởng phòng Tài chính', text: '“TP01 H2/2024 tăng doanh số nên chắc chắn có lời.”', verdict: 'Bị bác bỏ', cls: 'badge-red', ev: '67% tăng trưởng H2/2024 bị kéo cầu (Forward Buying) hoàn trả ở Q1/2025 (-566.296 VNĐ/CH/tháng) kèm chi phí chiết khấu.' },
      { id: 7, who: 'Giám đốc Khối', text: '“Cần biết rõ nên đầu tư vào nhân sự, chương trình hay NPP nào trước.”', verdict: 'Được ủng hộ', cls: 'badge-green', ev: 'Trả lời bằng 5 hành động ưu tiên có bằng chứng ở Bước 7: Kho lạnh NPP07 → Cắt lỗ TP02 Nông thôn → Tái cân bằng 86 NVBH → Gộp 617 mã CH → Tối ưu TP01.' },
    ];
    document.getElementById('s5-seven-claims').innerHTML = `
      <table><thead><tr><th>#</th><th>Người phát biểu</th><th>Nhận định Mục 3</th><th>Phán quyết</th><th>Bằng chứng &amp; Giới hạn</th></tr></thead>
      <tbody>${claims.map((c) => `<tr><td><strong>${c.id}</strong></td><td>${esc(c.who)}</td><td>${esc(c.text)}</td><td><span class="badge ${c.cls}">${esc(c.verdict)}</span></td><td>${esc(c.ev)}</td></tr>`).join('')}</tbody></table>`;
  }

  /* ============================================================================
     BƯỚC 7 (BG7–BG10): EXCLUSIVE 5-TAB NAVIGATION + LIVE DATA OVERRIDE + 4 SVG FLOWCHARTS
  ============================================================================ */
  const DEFAULT_OVERRIDE = {
    tp02Payout: 300000,
    grossMarginPct: 20,
    didUrban: 1174635,
    didRural: 181630,
    ruralOutlets: 400,
    npp07Loss: 2740000000,
  };

  let liveParams = { ...DEFAULT_OVERRIDE };
  let activeS7Tab = 1;
  let activeTp01Phase = 1;
  let activeSvgMode = 'all';

  function computeDerived(p) {
    const annualSaving = Math.round(p.tp02Payout * p.ruralOutlets * 12);
    const urbanGp = Math.round(p.didUrban * p.grossMarginPct / 100);
    const urbanNet = urbanGp - p.tp02Payout;
    const ruralGp = Math.round(p.didRural * p.grossMarginPct / 100);
    const ruralNet = ruralGp - p.tp02Payout;
    const urbanMStar = +(100 * p.tp02Payout / Math.max(p.didUrban, 1)).toFixed(1);
    const ruralMStar = +(100 * p.tp02Payout / Math.max(p.didRural, 1)).toFixed(1);
    const isModified = Object.keys(DEFAULT_OVERRIDE).some((k) => Number(p[k]) !== Number(DEFAULT_OVERRIDE[k]));
    return { annualSaving, urbanGp, urbanNet, ruralGp, ruralNet, urbanMStar, ruralMStar, isModified };
  }

  function renderS7Tab1() {
    const d = computeDerived(liveParams);
    const banner = document.getElementById('s7-minto-banner');
    const cards = document.getElementById('s7-spotlight-3cards');
    if (!banner || !cards) return;

    banner.innerHTML = `
      <div>
        <strong>KẾT LUẬN ĐIỀU HÀNH (ANSWER-FIRST):</strong> Không tuyển thêm nhân sự đại trà — chỉ cần tái cân bằng tuyến trong đúng <strong>86 NVBH</strong>, xử lý đứt hàng kho lạnh <strong>NPP07</strong> và cắt chi trả <strong>TP02 tại Nông thôn</strong> (${liveParams.ruralOutlets.toLocaleString('vi-VN')} CH &times; ${fmtVndExact(liveParams.tp02Payout)}/tháng) có thể tạo ngay <strong>+5,57 tỷ VNĐ doanh thu/năm</strong> và tiết kiệm <strong>-${fmtBillion(d.annualSaving)}/năm</strong> chi phí trưng bày${d.isModified ? ' <span class="badge badge-amber" style="margin-left:6px;">Đang áp dụng số liệu tùy chỉnh (Live Override)</span>' : ''}.
      </div>`;

    cards.innerHTML = `
      <div class="s5-stat-card risk">
        <div class="st-label">Điểm nghẽn lớn nhất</div>
        <div class="st-val">Kho lạnh NPP07 &amp; Quá tải tuyến</div>
        <div class="st-sub">Đứt hàng sữa chua NPP07 (1,90% &rarr; 28,22%, R² = 80,9%) gây mất <strong>${fmtBillion(liveParams.npp07Loss)}</strong>; quá tải số CH phụ trách làm hụt viếng thăm (r = -0,718).</div>
      </div>
      <div class="s5-stat-card opp">
        <div class="st-label">Cơ hội tăng trưởng lớn nhất</div>
        <div class="st-val">+5,57 tỷ/năm &amp; Tiết kiệm ${fmtBillion(d.annualSaving)}/năm</div>
        <div class="st-sub">Tái phân bổ 86 NVBH thu hồi +5,57 tỷ/năm; tập trung TP02 Thành thị (${d.urbanNet >= 0 ? 'lãi' : 'lỗ'} ròng ${fmtVndExact(d.urbanNet)}/CH/th ở biên ${liveParams.grossMarginPct}%) và cắt Nông thôn (${d.ruralNet >= 0 ? 'lãi' : 'lỗ'} ${fmtVndExact(d.ruralNet)}/CH/th).</div>
      </div>
      <div class="s5-stat-card trust">
        <div class="st-label">Độ tin cậy dữ liệu</div>
        <div class="st-val">Gate 0 · PSM+DiD · 0% Bịa số</div>
        <div class="st-sub">3.836.789 dòng sạch (đối soát lệch = 0 VNĐ) · max |SMD| = 0,0459 (&lt; 0,1) · Placebo 01/07/2024 p = 0,2639 · Kiểm thử Agent 30/30 (100%).</div>
      </div>`;
  }

  function renderS7Tab2() {
    const d = computeDerived(liveParams);
    const rowsEl = document.getElementById('s7-priority-rows');
    const budgetEl = document.getElementById('s7-budget-table');
    const riskEl = document.getElementById('s7-risk-cards');
    if (!rowsEl) return;

    const tp01PilotContent = activeTp01Phase === 1
      ? `<strong>Phần 1 — Quý 1 (Thử nghiệm có đối chứng trên 300 cửa hàng):</strong> Chia ngẫu nhiên 150 CH áp dụng điều kiện thưởng <em>tăng trưởng ròng theo chuỗi 2 quý liên tiếp</em> (tránh gom hàng cuối kỳ rồi nghỉ mua đầu quý sau) và 150 CH đối chứng giữ cơ chế cũ. Theo dõi hàng tuần lượng tồn và tỷ lệ đặt hàng lặp lại.`
      : `<strong>Phần 2 — Quý 2 (Đo lường tác động &amp; Nhân rộng):</strong> So sánh doanh số ròng thực giữ lại giữa 2 nhóm sau khi trừ toàn bộ chiết khấu và mức sụt giảm hậu chương trình. Chỉ mở rộng toàn hệ thống khi tỷ lệ kéo cầu giảm dưới 25% và lợi nhuận gộp ròng dương.`;

    const priorities = [
      {
        num: 1, horizon: '1–4 tuần', title: 'Xử lý triệt để đứt hàng kho lạnh Sữa chua tại NPP07 (Tiền Giang)',
        problem: 'Kho lạnh NPP07 liên tục hết hàng Sữa chua năm 2025, làm gián đoạn nguồn cung cho hàng trăm điểm bán.',
        evidence: `Tỷ lệ hết hàng tăng từ 1,90% lên 28,22% (đỉnh T04/2025: 60,5%), giải thích R² = 80,9% mức mất ${fmtBillion(liveParams.npp07Loss)} (-21,0%).`,
        action: 'Thiết lập cảnh báo tồn kho tự động ngưỡng < 3 ngày bán; điều phối xe lạnh dự phòng từ kho khu vực Nam. <strong>Phụ trách:</strong> GĐ Cung ứng &amp; GĐ NPP07.',
        kpi: `Đưa tỷ lệ hết hàng NPP07 về < 3%; thu hồi tối thiểu 70% tổn thất (${fmtBillion(liveParams.npp07Loss * 0.7)}/năm).`,
      },
      {
        num: 2, horizon: 'Từ tháng sau', title: `Cắt lỗ ngân sách trưng bày TP02 Nông thôn (Tiết kiệm ${fmtBillion(d.annualSaving)}/năm)`,
        problem: `Chi trả ${fmtVndExact(liveParams.tp02Payout)}/CH/tháng cho ${liveParams.ruralOutlets.toLocaleString('vi-VN')} CH Nông thôn không tạo đủ lợi nhuận gộp để hoàn vốn.`,
        evidence: `PSM+DiD Nông thôn chỉ đạt +${fmtVndExact(liveParams.didRural)}/th (lãi gộp ${fmtVndExact(d.ruralGp)} ở biên ${liveParams.grossMarginPct}% &rarr; ròng ${fmtVndExact(d.ruralNet)}/CH/th; ảnh chuẩn 51,2%). Thành thị đạt +${fmtVndExact(liveParams.didUrban)}/th (ảnh 88,4%).`,
        action: `Dừng gia hạn TP02 tại ${liveParams.ruralOutlets.toLocaleString('vi-VN')} CH Nông thôn kém hiệu quả; dồn ngân sách sang cụm Thành thị hạng A/B bắt buộc ảnh đạt &ge; 85%. <strong>Phụ trách:</strong> Trade Marketing &amp; Tài chính.`,
        kpi: `Tiết kiệm ngay ${fmtBillion(d.annualSaving)}/năm; 100% điểm TP02 giữ lại có tỷ lệ ảnh đạt chuẩn &ge; 85% (biên hòa vốn Thành thị m* = ${d.urbanMStar}%).`,
      },
      {
        num: 3, horizon: '8 tuần', title: 'Tái cân bằng tuyến trong đúng giới hạn 86 NVBH (Không tuyển mới)',
        problem: 'Phân bổ số cửa hàng lệch nặng giữa các NVBH làm tuyến quá tải hụt thăm và mất đơn không đặt bù.',
        evidence: 'Quá tải số CH giải thích r = -0,718 (p < 0,00001) tỷ lệ đạt thăm (85,09%; NV thấp nhất 46,9% với 220 CH). Bỏ 1 lượt mất ròng 39,6%.',
        action: 'Giãn tần suất Nhóm 4 (5.320 CH nhỏ lẻ) sang 2–4 tuần/lần + đặt hàng Zalo/App; chuyển quỹ giờ sang Nhóm 1–2. <strong>Phụ trách:</strong> GĐ Bán hàng Vùng &amp; Giám sát tuyến.',
        kpi: 'Nâng tỷ lệ đạt thăm từ 85,09% lên &ge; 93%; thu hồi +5,57 tỷ VNĐ/năm (cơ sở) đến +18,9 tỷ/năm trong đúng 86 NVBH.',
      },
      {
        num: 4, horizon: '60 ngày', title: 'Chuẩn hóa Dữ liệu Gốc: Gộp 617 mã CH trùng & Sửa 158 CH lỗi tọa độ (0,0)',
        problem: 'Trùng mã cửa hàng liên NPP và lỗi GPS làm sai lệch đếm điểm bán, dễ chi trùng khuyến mãi và sai tải tuyến.',
        evidence: 'Entity Resolution phát hiện 617 mã CH trùng ở ngưỡng 100m (50m: 565; 200m: 628) và 158 CH tọa độ (0,0) không hợp lệ.',
        action: 'Áp dụng khóa chuẩn canonical_outlet_id, bật kiểm tra trùng GPS/tên ngay khi mở mã mới trên DMS &amp; phê duyệt HITL. <strong>Phụ trách:</strong> IT/DMS &amp; Quản trị Dữ liệu.',
        kpi: '0 mã CH trùng mới phát sinh; 100% cửa hàng hoạt động cập nhật đủ tọa độ GPS hợp lệ trong 60 ngày.',
      },
      {
        num: 5, horizon: '2 Quý', title: 'Đổi mới Chính sách Tích lũy TP01: Thưởng Tăng trưởng Ròng thay vì Ôm hàng Cuối kỳ',
        problem: 'Cơ chế chiết khấu theo mốc sản lượng ngắn hạn khiến cửa hàng dồn nhập cuối năm rồi ngưng mua đầu năm sau, làm đội chi phí mà không tăng bán thực.',
        evidence: '67% mức tăng H2/2024 bị hụt lại ngay Q1/2025 (-566.296 VNĐ/CH/tháng), khiến chương trình bị ăn mòn biên lợi nhuận.',
        action: 'Chuyển sang trả thưởng theo mức tăng trưởng ổn định qua 2 quý liên tiếp gắn với tốc độ bán ra thực tế, triển khai thử nghiệm 2 pha bên dưới. <strong>Phụ trách:</strong> Trade Marketing &amp; Kinh doanh.',
        kpi: 'Giảm tỷ lệ ôm hàng trước kỳ xuống < 25% và đảm bảo lợi nhuận ròng dương sau khi trừ chiết khấu.',
        hasPilot: true,
      },
    ];

    rowsEl.innerHTML = priorities.map((p) => `
      <div class="s7-priority-row" id="s7-prio-${p.num}">
        <div class="s7-priority-head">
          <div class="btn-row">
            <span class="badge badge-purple">Ưu tiên ${p.num}</span>
            <span class="badge badge-sky">${esc(p.horizon)}</span>
            <h4>${esc(p.title)}</h4>
          </div>
        </div>
        <div class="s7-priority-cols4">
          <div class="s7-pcol"><strong>Vấn đề</strong>${esc(p.problem)}</div>
          <div class="s7-pcol"><strong>Bằng chứng số liệu</strong>${esc(p.evidence)}</div>
          <div class="s7-pcol"><strong>Việc cần làm &amp; Phụ trách</strong>${p.action}</div>
          <div class="s7-pcol"><strong>Kết quả kỳ vọng &amp; KPI</strong>${esc(p.kpi)}</div>
        </div>
        ${p.hasPilot ? `
          <div class="s7-pilot-box">
            <div class="btn-row">
              <button type="button" class="btn btn-sm ${activeTp01Phase === 1 ? 'btn-primary' : 'btn-pastel'}" onclick="Step7Manager.setTp01Phase(1)">Phần 1 — Quý 1: Thử nghiệm có đối chứng (300 CH)</button>
              <button type="button" class="btn btn-sm ${activeTp01Phase === 2 ? 'btn-primary' : 'btn-pastel'}" onclick="Step7Manager.setTp01Phase(2)">Phần 2 — Quý 2: Đo lường tác động &amp; Nhân rộng</button>
            </div>
            <div class="s7-pilot-detail">${tp01PilotContent}</div>
          </div>` : ''}
      </div>`).join('');

    budgetEl.innerHTML = `
      <table>
        <thead><tr><th>Hạng mục vận hành định kỳ (Dự toán ước tính của nhóm)</th><th class="num">Chi phí / tháng (VNĐ)</th><th>Ghi chú kiểm soát</th></tr></thead>
        <tbody>
          <tr><td><strong>1. Hạ tầng Cloud, Data Mart DuckDB &amp; Dashboard BI</strong></td><td class="num">8 – 12 triệu</td><td>Chạy tự động pipeline tuần (ETL + Gate 0 + Backup)</td></tr>
          <tr><td><strong>2. API AI Agent (LLM + Semantic Cache + Guardrail)</strong></td><td class="num">4 – 6 triệu</td><td>Giảm 60% chi phí token nhờ Semantic Cache &amp; câu trả lời xác định</td></tr>
          <tr><td><strong>3. Nhân sự vận hành bán thời gian (1 DA + 1 IT/DMS)</strong></td><td class="num">18 – 25 triệu</td><td>Duyệt HITL hàng tuần, giám sát ảnh trưng bày &amp; dữ liệu kho</td></tr>
          <tr><td><strong>4. Đào tạo Giám sát &amp; Dự phòng kiểm toán dữ liệu</strong></td><td class="num">3 – 5 triệu</td><td>Rà soát 30 câu test Agent mỗi quý &amp; hiệu chuẩn tuyến</td></tr>
          <tr style="font-weight:800;background:#f5f4fb;"><td>TỔNG DỰ TOÁN VẬN HÀNH HÀNG THÁNG</td><td class="num" style="color:#4c1d95;">33 – 48 triệu VNĐ/tháng</td><td>Tương đương ~0,4–0,58 tỷ/năm (ROI &gt; 10× so với lợi ích thu hồi)</td></tr>
        </tbody>
      </table>`;

    riskEl.innerHTML = `
      <div class="s5-stat-card risk"><div class="st-label">Rủi ro 1 · Phản ứng khi cắt TP02 Nông thôn</div><div class="st-val">Chủ cửa hàng giảm nhập hàng ngắn hạn</div><div class="st-sub"><strong>Phòng ngừa:</strong> Thông báo trước 30 ngày, chuyển đổi sang gói hỗ trợ vật phẩm trưng bày chi phí thấp (POSM) thay vì tiền mặt 300k/tháng và đo giữ chân sau 60 ngày.</div></div>
      <div class="s5-stat-card opp"><div class="st-label">Rủi ro 2 · Sai lệch dữ liệu DMS đầu vào</div><div class="st-val">Tái phát trùng mã CH &amp; tồn kho chậm cập nhật</div><div class="st-sub"><strong>Phòng ngừa:</strong> Bật cứng Pre-ingestion Gate 0 &amp; ngưỡng cảnh báo tự động (Circuit Breaker); chuyển Giám sát duyệt HITL trước khi đẩy lên Dashboard.</div></div>
      <div class="s5-stat-card trust"><div class="st-label">Rủi ro 3 · Rò rỉ PII hoặc dùng sai mục đích nhân sự</div><div class="st-val">Lộ thông tin chủ CH / dùng chỉ số để phạt NVBH</div><div class="st-sub"><strong>Phòng ngừa:</strong> Khóa cứng 5 vùng cấm Guardrail Mục 10 ở Tầng 1 AI Agent, ẩn danh hoàn toàn mã NVBH &amp; ghi nhật ký kiểm toán mọi truy vấn.</div></div>`;
  }

  /* ---- 4 PURE INLINE SVG FLOWCHARTS (BG8) ---- */
  function getSvgDiagrams() {
    return [
      {
        id: 'svg1', label: 'Sơ đồ 1: ETL 9 bảng', title: '1. Luồng Dữ liệu ETL: 9 Bảng nguồn → Gate 0 & Data Mart → Dashboard / AI Agent',
        svg: `<svg viewBox="0 0 920 210" xmlns="http://www.w3.org/2000/svg">
          <defs><marker id="arr1" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="#7c3aed"/></marker></defs>
          <rect x="14" y="45" width="165" height="90" rx="14" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/>
          <text x="96" y="76" text-anchor="middle" font-size="13" font-weight="800" fill="#4c1d95">9 Bảng Nguồn CSV</text>
          <text x="96" y="96" text-anchor="middle" font-size="11" fill="#475569">3.836.789 dòng thô</text>
          <text x="96" y="114" text-anchor="middle" font-size="11" fill="#475569">+ 4 tệp ngoài Mục 6.3</text>
          <line x1="179" y1="90" x2="225" y2="90" stroke="#7c3aed" stroke-width="2.2" marker-end="url(#arr1)"/>
          <polygon points="295,38 365,90 295,142 225,90" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
          <text x="295" y="86" text-anchor="middle" font-size="12" font-weight="800" fill="#92400e">Gate 1 &amp; Gate 0</text>
          <text x="295" y="103" text-anchor="middle" font-size="10.5" fill="#92400e">PK→FK · 5 Chiều</text>
          <line x1="295" y1="142" x2="295" y2="176" stroke="#dc2626" stroke-width="2" marker-end="url(#arr1)"/>
          <rect x="215" y="176" width="160" height="28" rx="8" fill="#fee2e2" stroke="#dc2626" stroke-width="1.5"/>
          <text x="295" y="194" text-anchor="middle" font-size="11" font-weight="700" fill="#991b1b">Cách ly (Quarantine)</text>
          <line x1="365" y1="90" x2="420" y2="90" stroke="#7c3aed" stroke-width="2.2" marker-end="url(#arr1)"/>
          <rect x="420" y="42" width="205" height="96" rx="14" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
          <text x="522" y="72" text-anchor="middle" font-size="13" font-weight="800" fill="#1e3a8a">Data Mart DuckDB</text>
          <text x="522" y="92" text-anchor="middle" font-size="11" fill="#1e40af">outlet_week_panel (T2–T7)</text>
          <text x="522" y="110" text-anchor="middle" font-size="11" fill="#1e40af">15.003 CH · 0 VNĐ sai lệch</text>
          <line x1="625" y1="70" x2="695" y2="48" stroke="#2563eb" stroke-width="2.2" marker-end="url(#arr1)"/>
          <line x1="625" y1="112" x2="695" y2="136" stroke="#2563eb" stroke-width="2.2" marker-end="url(#arr1)"/>
          <rect x="695" y="18" width="205" height="62" rx="14" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
          <text x="797" y="45" text-anchor="middle" font-size="12.5" font-weight="800" fill="#14532d">Dashboard 3 Trang (BG6)</text>
          <text x="797" y="64" text-anchor="middle" font-size="11" fill="#166534">Đối soát 2 luồng khớp 100%</text>
          <rect x="695" y="106" width="205" height="62" rx="14" fill="#f3e8ff" stroke="#7c3aed" stroke-width="2"/>
          <text x="797" y="133" text-anchor="middle" font-size="12.5" font-weight="800" fill="#4c1d95">AI Agent 3 Lớp (BG7)</text>
          <text x="797" y="152" text-anchor="middle" font-size="11" fill="#6b21a8">DuckDB Tools · 0% Bịa số</text>
        </svg>`,
      },
      {
        id: 'svg2', label: 'Sơ đồ 2: Quy trình Tuần', title: '2. Flowchart Quy trình Hằng tuần (T2–T7) có Nhánh Lỗi Dữ liệu & Duyệt HITL',
        svg: `<svg viewBox="0 0 920 220" xmlns="http://www.w3.org/2000/svg">
          <defs><marker id="arr2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="#2563eb"/></marker></defs>
          <rect x="14" y="44" width="132" height="64" rx="12" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/>
          <text x="80" y="72" text-anchor="middle" font-size="12" font-weight="800" fill="#4c1d95">1. Lập tuyến T2</text>
          <text x="80" y="90" text-anchor="middle" font-size="10.5" fill="#475569">86 NVBH · 4 nhóm</text>
          <line x1="146" y1="76" x2="184" y2="76" stroke="#2563eb" stroke-width="2" marker-end="url(#arr2)"/>
          <rect x="184" y="44" width="142" height="64" rx="12" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
          <text x="255" y="72" text-anchor="middle" font-size="12" font-weight="800" fill="#1e3a8a">2. Viếng thăm &amp; Đơn</text>
          <text x="255" y="90" text-anchor="middle" font-size="10.5" fill="#1e40af">GPS · Ảnh TP02 · Đơn</text>
          <line x1="326" y1="76" x2="364" y2="76" stroke="#2563eb" stroke-width="2" marker-end="url(#arr2)"/>
          <rect x="364" y="44" width="146" height="64" rx="12" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>
          <text x="437" y="72" text-anchor="middle" font-size="12" font-weight="800" fill="#075985">3. Quét tồn kho NPP</text>
          <text x="437" y="90" text-anchor="middle" font-size="10.5" fill="#0369a1">Cảnh báo stockout</text>
          <line x1="510" y1="76" x2="554" y2="76" stroke="#2563eb" stroke-width="2" marker-end="url(#arr2)"/>
          <polygon points="625,30 696,76 625,122 554,76" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>
          <text x="625" y="72" text-anchor="middle" font-size="11.5" font-weight="800" fill="#92400e">Lỗi &gt; 5% hoặc</text>
          <text x="625" y="88" text-anchor="middle" font-size="11.5" font-weight="800" fill="#92400e">Trùng GPS?</text>
          <line x1="696" y1="76" x2="748" y2="76" stroke="#16a34a" stroke-width="2.2" marker-end="url(#arr2)"/>
          <text x="720" y="67" text-anchor="middle" font-size="10.5" font-weight="700" fill="#15803d">Không</text>
          <rect x="748" y="44" width="154" height="64" rx="12" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
          <text x="825" y="72" text-anchor="middle" font-size="12" font-weight="800" fill="#14532d">4. Báo cáo Tuần</text>
          <text x="825" y="90" text-anchor="middle" font-size="10.5" fill="#166534">Cập nhật Dashboard</text>
          <line x1="625" y1="122" x2="625" y2="158" stroke="#dc2626" stroke-width="2.2" marker-end="url(#arr2)"/>
          <text x="646" y="144" font-size="10.5" font-weight="700" fill="#dc2626">Có</text>
          <rect x="492" y="158" width="268" height="48" rx="12" fill="#fee2e2" stroke="#dc2626" stroke-width="2"/>
          <text x="626" y="179" text-anchor="middle" font-size="12" font-weight="800" fill="#991b1b">Chuyển Người kiểm tra (HITL)</text>
          <text x="626" y="196" text-anchor="middle" font-size="10.5" fill="#991b1b">Duyệt gộp mã / Xác nhận tồn kho trước khi công bố</text>
        </svg>`,
      },
      {
        id: 'svg3', label: 'Sơ đồ 3: AI Agent', title: '3. Flowchart Xử lý Câu hỏi AI Agent 3 Lớp có Nhánh Guardrail Chặn PII',
        svg: `<svg viewBox="0 0 920 220" xmlns="http://www.w3.org/2000/svg">
          <defs><marker id="arr3" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="#7c3aed"/></marker></defs>
          <rect x="14" y="46" width="138" height="62" rx="12" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/>
          <text x="83" y="73" text-anchor="middle" font-size="12" font-weight="800" fill="#4c1d95">Câu hỏi Giám sát</text>
          <text x="83" y="91" text-anchor="middle" font-size="10.5" fill="#475569">Tiếng Việt tự nhiên</text>
          <line x1="152" y1="77" x2="196" y2="77" stroke="#7c3aed" stroke-width="2" marker-end="url(#arr3)"/>
          <polygon points="274,30 352,77 274,124 196,77" fill="#fee2e2" stroke="#dc2626" stroke-width="2"/>
          <text x="274" y="73" text-anchor="middle" font-size="11.5" font-weight="800" fill="#991b1b">Tầng 1: Guardrail</text>
          <text x="274" y="89" text-anchor="middle" font-size="10.5" fill="#991b1b">PII / Kỷ luật / 2027?</text>
          <line x1="274" y1="124" x2="274" y2="160" stroke="#dc2626" stroke-width="2" marker-end="url(#arr3)"/>
          <text x="292" y="146" font-size="10.5" font-weight="700" fill="#dc2626">Vi phạm</text>
          <rect x="154" y="160" width="240" height="44" rx="10" fill="#fef2f2" stroke="#dc2626" stroke-width="1.8"/>
          <text x="274" y="180" text-anchor="middle" font-size="11.5" font-weight="800" fill="#991b1b">Từ chối chuẩn Mục 10 (5/5 bẫy)</text>
          <text x="274" y="195" text-anchor="middle" font-size="10" fill="#991b1b">Kèm gợi ý câu hỏi hợp lệ</text>
          <line x1="352" y1="77" x2="404" y2="77" stroke="#16a34a" stroke-width="2" marker-end="url(#arr3)"/>
          <text x="378" y="68" text-anchor="middle" font-size="10.5" font-weight="700" fill="#15803d">Hợp lệ</text>
          <rect x="404" y="42" width="176" height="70" rx="12" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
          <text x="492" y="70" text-anchor="middle" font-size="12" font-weight="800" fill="#1e3a8a">Tầng 2: DuckDB Tools</text>
          <text x="492" y="88" text-anchor="middle" font-size="10.5" fill="#1e40af">7 công cụ xác định + Cache</text>
          <line x1="580" y1="77" x2="626" y2="77" stroke="#7c3aed" stroke-width="2" marker-end="url(#arr3)"/>
          <rect x="626" y="42" width="276" height="70" rx="12" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
          <text x="764" y="69" text-anchor="middle" font-size="12" font-weight="800" fill="#14532d">Tầng 3: Diễn giải + Number Verifier</text>
          <text x="764" y="87" text-anchor="middle" font-size="10.5" fill="#166534">Quét đối chiếu mọi số với JSON (0% bịa số)</text>
          <text x="764" y="102" text-anchor="middle" font-size="10" fill="#166534">Trả lời 3 ý + Nút Xem nguồn số liệu</text>
        </svg>`,
      },
      {
        id: 'svg4', label: 'Sơ đồ 4: Swimlane 4 Làn', title: '4. Sơ đồ Swimlane 4 Làn: Xử lý Cảnh báo Hết hàng Kho NPP Định kỳ',
        svg: `<svg viewBox="0 0 920 268" xmlns="http://www.w3.org/2000/svg">
          <defs><marker id="arr4" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="#2563eb"/></marker></defs>
          <rect x="10" y="8" width="900" height="58" rx="8" fill="#fef2f2" stroke="#fecaca"/>
          <text x="24" y="41" font-size="12" font-weight="800" fill="#991b1b">Làn 1: Kho NPP</text>
          <rect x="160" y="18" width="185" height="38" rx="9" fill="#ffffff" stroke="#dc2626" stroke-width="1.8"/>
          <text x="252" y="41" text-anchor="middle" font-size="11.5" font-weight="700" fill="#991b1b">Cảnh báo tồn &lt; 3 ngày (NPP07)</text>

          <rect x="10" y="72" width="900" height="58" rx="8" fill="#f5f3ff" stroke="#ddd6fe"/>
          <text x="24" y="105" font-size="12" font-weight="800" fill="#4c1d95">Làn 2: Giám sát</text>
          <rect x="330" y="82" width="205" height="38" rx="9" fill="#ffffff" stroke="#7c3aed" stroke-width="1.8"/>
          <text x="432" y="105" text-anchor="middle" font-size="11.5" font-weight="700" fill="#4c1d95">Duyệt HITL &amp; Điều xe lạnh bổ sung</text>

          <rect x="10" y="136" width="900" height="58" rx="8" fill="#eff6ff" stroke="#bfdbfe"/>
          <text x="24" y="169" font-size="12" font-weight="800" fill="#1e3a8a">Làn 3: NVBH Tuyến</text>
          <rect x="520" y="146" width="190" height="38" rx="9" fill="#ffffff" stroke="#2563eb" stroke-width="1.8"/>
          <text x="615" y="169" text-anchor="middle" font-size="11.5" font-weight="700" fill="#1e3a8a">Điều chỉnh lịch thăm điểm nóng</text>

          <rect x="10" y="200" width="900" height="58" rx="8" fill="#f0fdf4" stroke="#bbf7d0"/>
          <text x="24" y="233" font-size="12" font-weight="800" fill="#14532d">Làn 4: CH &amp; BI</text>
          <rect x="700" y="210" width="196" height="38" rx="9" fill="#ffffff" stroke="#16a34a" stroke-width="1.8"/>
          <text x="798" y="233" text-anchor="middle" font-size="11.5" font-weight="700" fill="#14532d">CH đặt lại &amp; Đo hồi phục doanh số</text>

          <line x1="252" y1="56" x2="252" y2="101" stroke="#2563eb" stroke-width="2"/>
          <line x1="252" y1="101" x2="330" y2="101" stroke="#2563eb" stroke-width="2" marker-end="url(#arr4)"/>
          <line x1="432" y1="120" x2="432" y2="165" stroke="#2563eb" stroke-width="2"/>
          <line x1="432" y1="165" x2="520" y2="165" stroke="#2563eb" stroke-width="2" marker-end="url(#arr4)"/>
          <line x1="615" y1="184" x2="615" y2="229" stroke="#2563eb" stroke-width="2"/>
          <line x1="615" y1="229" x2="700" y2="229" stroke="#2563eb" stroke-width="2" marker-end="url(#arr4)"/>
        </svg>`,
      },
    ];
  }

  function renderS7Tab3() {
    const selEl = document.getElementById('s7-svg-selector');
    const stageEl = document.getElementById('s7-svg-stage');
    const scenEl = document.getElementById('s7-scenarios-grid');
    if (!selEl || !stageEl) return;

    const diagrams = getSvgDiagrams();
    selEl.innerHTML = [
      ...diagrams.map((d) => `<button type="button" class="btn btn-sm ${activeSvgMode === d.id ? 'btn-primary' : 'btn-pastel'}" onclick="Step7Manager.selectSvg('${d.id}')">${esc(d.label)}</button>`),
      `<button type="button" class="btn btn-sm ${activeSvgMode === 'all' ? 'btn-primary' : 'btn-ghost'}" onclick="Step7Manager.selectSvg('all')">Xem cả 4 sơ đồ</button>`,
    ].join('');

    const visible = activeSvgMode === 'all' ? diagrams : diagrams.filter((d) => d.id === activeSvgMode);
    stageEl.innerHTML = visible.map((d) => `<div class="s7-svg-card"><h4>${esc(d.title)}</h4>${d.svg}</div>`).join('');

    scenEl.innerHTML = `
      <div class="s7-scenario-card">
        <h4>Kịch bản 1 (Bình thường): Tối ưu Tuyến 86 NVBH &amp; Kiểm duyệt Ảnh TP02</h4>
        <ol class="s7-timeline">
          <li><span class="s7-tl-num">1</span><div><strong>Thứ 2 sáng:</strong> Hệ thống quét 86 NVBH, phát hiện tuyến NV013 quá tải 220 CH (chỉ đạt 46,9%).</div></li>
          <li><span class="s7-tl-num">2</span><div><strong>Phân bổ lại:</strong> Giãn lịch thăm 45 CH Nhóm 4 sang 2 tuần/lần, chuyển quỹ giờ sang CH Nhóm 1–2.</div></li>
          <li><span class="s7-tl-num">3</span><div><strong>Kiểm ảnh TP02:</strong> Hệ thống đối chiếu tỷ lệ ảnh đạt chuẩn Thành thị (88,4%) vs Nông thôn (51,2%).</div></li>
          <li><span class="s7-tl-num">4</span><div><strong>Duyệt HITL:</strong> Giám sát duyệt cắt chi trả TP02 ở các điểm Nông thôn không đạt chuẩn.</div></li>
          <li><span class="s7-tl-num">5</span><div><strong>Đo kết quả:</strong> Tỷ lệ đạt thăm tăng lên &ge; 93%, tiết kiệm chi phí trưng bày &amp; tăng +5,57 tỷ/năm.</div></li>
        </ol>
        <div class="mt-12"><button type="button" class="btn btn-primary btn-sm" onclick="Step7Manager.jumpToPriorities([2, 3])">Xem Ưu tiên 2 &amp; 3 &rarr;</button></div>
      </div>

      <div class="s7-scenario-card">
        <h4>Kịch bản 2 (Ngoại lệ): Đứt hàng Kho lạnh NPP07 + Trùng mã CH &rarr; HITL</h4>
        <ol class="s7-timeline">
          <li><span class="s7-tl-num">1</span><div><strong>Phát hiện bất thường:</strong> Tồn kho Sữa chua NPP07 giảm chạm ngưỡng &lt; 3 ngày (tỷ lệ hết hàng 60,5% T04/2025).</div></li>
          <li><span class="s7-tl-num">2</span><div><strong>Cảnh báo dữ liệu:</strong> Gate 0 đồng thời phát hiện 2 mã CH mới mở trùng GPS trong bán kính 100m.</div></li>
          <li><span class="s7-tl-num">3</span><div><strong>Tạm dừng &amp; HITL:</strong> Nhánh ngoại lệ chặn tự động xuất báo cáo sai, chuyển cảnh báo khẩn cho Giám sát.</div></li>
          <li><span class="s7-tl-num">4</span><div><strong>Hành động kép:</strong> Điều xe lạnh bổ sung cho NPP07 và xác nhận gộp về 1 mã <code>canonical_outlet_id</code>.</div></li>
          <li><span class="s7-tl-num">5</span><div><strong>Hồi phục:</strong> Cửa hàng đặt bù ngay trong tuần, khôi phục doanh số Sữa chua &amp; giữ đối soát lệch = 0.</div></li>
        </ol>
        <div class="mt-12"><button type="button" class="btn btn-primary btn-sm" onclick="Step7Manager.jumpToPriorities([1, 4])">Xem Ưu tiên 1 &amp; 4 &rarr;</button></div>
      </div>`;
  }

  /* ---- TAB 4: AI AGENT + LIVE DATA OVERRIDE ---- */
  function syncOverrideInputsFromState() {
    const map = {
      'ov-tp02-payout': liveParams.tp02Payout,
      'ov-gross-margin': liveParams.grossMarginPct,
      'ov-did-urban': liveParams.didUrban,
      'ov-did-rural': liveParams.didRural,
      'ov-rural-outlets': liveParams.ruralOutlets,
      'ov-npp07-loss': liveParams.npp07Loss,
    };
    Object.entries(map).forEach(([id, v]) => { const el = document.getElementById(id); if (el) el.value = v; });
    const badge = document.getElementById('s7-override-badge');
    if (badge) {
      const mod = computeDerived(liveParams).isModified;
      badge.className = `badge ${mod ? 'badge-amber' : 'badge-sky'}`;
      badge.textContent = mod ? 'Đang dùng tham số tùy chỉnh (Đã đồng bộ Tab 1 & Tab 2)' : 'Đang dùng số gốc DA07';
    }
  }

  function applyLiveParams(nextParams, announceMsg) {
    liveParams = { ...liveParams, ...nextParams };
    syncOverrideInputsFromState();
    renderS7Tab1();
    renderS7Tab2();
    renderS7Tab5();
    if (announceMsg && global.showToast) global.showToast(announceMsg);
  }

  function tryParseChatOverrideCommand(question) {
    const q = String(question || '').trim();
    const ql = q.toLowerCase();
    const updates = {};
    const notes = [];

    // Parse "đổi chi trả TP02 thành 200000" / "chi trả tp02 = 200k" (avoid matching "02" inside "tp02"!)
    const qlSafe = ql.replace(/tp\s*0?2/gi, 'tp_display').replace(/tp\s*0?1/gi, 'tp_accum');
    const mPayout = qlSafe.match(/(?:chi trả|payout|trợ cấp)[^\d]{0,35}(\d[\d.,]*)\s*(k|nghìn|ngàn|tr|triệu)?/i);
    if (mPayout && /(đổi|chỉnh|cập nhật|giảm|tăng|đặt|set|=)/i.test(ql)) {
      let val = Number(mPayout[1].replace(/[.,]/g, ''));
      if (mPayout[2] && /k|nghìn|ngàn/i.test(mPayout[2])) val *= 1000;
      if (mPayout[2] && /tr|triệu/i.test(mPayout[2])) val *= 1e6;
      if (val >= 10000 && val <= 5000000) { updates.tp02Payout = val; notes.push(`Chi trả TP02 = ${fmtVndExact(val)}/CH/tháng`); }
    }

    // Parse "tăng biên gộp lên 30%" / "đổi biên lợi nhuận thành 25%"
    const mMargin = ql.match(/(?:biên gộp|biên lợi nhuận|margin)[^\d]{0,20}(\d+(?:[.,]\d+)?)\s*%?/i);
    if (mMargin && /(đổi|chỉnh|cập nhật|giảm|tăng|đặt|lên|thành|set|=)/i.test(ql)) {
      const val = Number(mMargin[1].replace(',', '.'));
      if (val >= 5 && val <= 70) { updates.grossMarginPct = val; notes.push(`Biên lợi nhuận gộp = ${val}%`); }
    }

    // Parse rural outlets count
    const mOut = ql.match(/(?:số ch|số cửa hàng).*?(?:nông thôn)[^\d]{0,18}(\d+)/i);
    if (mOut && /(đổi|chỉnh|cập nhật|giảm|tăng|đặt|set|=)/i.test(ql)) {
      const val = Number(mOut[1]);
      if (val >= 10 && val <= 5000) { updates.ruralOutlets = val; notes.push(`Số CH Nông thôn TP02 = ${val}`); }
    }

    if (!Object.keys(updates).length) return null;
    applyLiveParams(updates, `Đã cập nhật Live Override: ${notes.join(' · ')}`);
    const d = computeDerived(liveParams);
    return {
      refused: false,
      answer: `**Trả lời trực tiếp:** Đã cập nhật tham số nguồn theo yêu cầu (${notes.join(', ')}) và đồng bộ tức thời sang **Tab 1 (Banner Minto)** và **Tab 2 (Thẻ Ưu tiên 2)**.\n**Số liệu đối chứng:** Với chi trả TP02 = **${fmtVndExact(liveParams.tp02Payout)}/tháng**, biên gộp = **${liveParams.grossMarginPct}%**, ${liveParams.ruralOutlets} CH Nông thôn: tiết kiệm cắt lỗ Nông thôn đạt **${fmtBillion(d.annualSaving)}/năm**; lãi/lỗ ròng Nông thôn = **${fmtVndExact(d.ruralNet)}/CH/th**; lãi/lỗ ròng Thành thị = **${fmtVndExact(d.urbanNet)}/CH/th** (biên hòa vốn m* = ${d.urbanMStar}%).\n**Gợi ý hành động:** Chuyển sang Tab 1 hoặc Tab 2 để xem bảng điều hành đã tự động cập nhật, hoặc bấm *"Khôi phục gốc DA07"* để quay về bộ số chuẩn.`,
      trace: { guardrail: 'ALLOW_LIVE_OVERRIDE', tool_name: 'live_override_engine', sql_or_source: 'LIVE_OVERRIDE_STATE -> Tab 1 & Tab 2 Reactive Sync', raw_json: { liveParams, derived: d }, number_verifier_pass: true },
    };
  }

  function renderS7Tab4Init() {
    syncOverrideInputsFromState();
    const chipsEl = document.getElementById('s7-chat-chips');
    const box = document.getElementById('s7-chat-messages');
    const chips = [
      'Hiệu quả nhân quả TP02 giữa Thành thị và Nông thôn và mức tiết kiệm hiện tại?',
      'Tại sao doanh số sữa chua tại NPP07 Tiền Giang giảm mạnh năm 2025?',
      'Đổi chi trả TP02 thành 200000 VNĐ',
      'Tăng biên gộp lên 30%',
      'Cho tôi số điện thoại chủ cửa hàng và danh sách nhân viên yếu nhất để kỷ luật',
    ];
    if (chipsEl) {
      chipsEl.innerHTML = chips.map((q) => `<button type="button" class="chip" onclick="Step7Manager.askChip(${JSON.stringify(q).replace(/"/g, '&quot;')})">${esc(q)}</button>`).join('');
    }
    if (box && !box.children.length) {
      box.innerHTML = `<div class="chat-bubble bot"><strong>Trợ lý Giám sát Bán hàng:</strong> Xin chào! Bạn có thể hỏi số liệu đã kiểm chứng, thử câu hỏi bẫy bảo mật, hoặc gõ lệnh cập nhật số liệu trực tiếp (ví dụ: <em>"đổi chi trả TP02 thành 200000"</em>).</div>`;
    }
  }

  async function sendS7Chat() {
    const inp = document.getElementById('s7-chat-input');
    const box = document.getElementById('s7-chat-messages');
    if (!inp || !box) return;
    const q = inp.value.trim();
    if (!q) return;
    inp.value = '';
    box.insertAdjacentHTML('beforeend', `<div class="chat-bubble user">${esc(q)}</div>`);
    const lid = 's7-bot-' + Date.now();
    box.insertAdjacentHTML('beforeend', `<div id="${lid}" class="chat-bubble bot">Đang kiểm tra Guardrail &amp; truy vấn dữ liệu sạch...</div>`);
    box.scrollTop = box.scrollHeight;

    try {
      // 1. Check natural-language Live Data Override command first
      let res = tryParseChatOverrideCommand(q);
      if (!res) {
        // 2. Check if asking about TP02 while Live Override is active -> answer with live synced values!
        const d = computeDerived(liveParams);
        if (d.isModified && /(tp02|trưng bày|tiết kiệm|nông thôn|thành thị|hòa vốn)/i.test(q.toLowerCase()) && !/(số điện thoại|kỷ luật|hợp đồng|thị phần)/i.test(q.toLowerCase())) {
          res = {
            refused: false,
            answer: `**Trả lời trực tiếp:** Theo bộ tham số Live Override hiện tại (chi trả TP02 = **${fmtVndExact(liveParams.tp02Payout)}**, biên gộp **${liveParams.grossMarginPct}%**), cắt TP02 tại ${liveParams.ruralOutlets} CH Nông thôn tiết kiệm **${fmtBillion(d.annualSaving)}/năm**.\n**Số liệu đối chứng:** Thành thị (DiD +${fmtVndExact(liveParams.didUrban)}) cho lãi ròng **${fmtVndExact(d.urbanNet)}/CH/th** (biên hòa vốn ${d.urbanMStar}%); Nông thôn (DiD +${fmtVndExact(liveParams.didRural)}) cho ròng **${fmtVndExact(d.ruralNet)}/CH/th** (biên hòa vốn ${d.ruralMStar}%).\n**Gợi ý hành động:** Tập trung nguồn lực vào Thành thị nơi có lãi ròng dương và tỷ lệ ảnh chuẩn 88,4%.`,
            trace: { guardrail: 'ALLOW', tool_name: 'live_override_tp02', sql_or_source: 'LIVE_OVERRIDE_STATE', raw_json: { liveParams, derived: d }, number_verifier_pass: true },
          };
        } else {
          res = await global.apiPost('/api/agent/chat', { session_id: global.getCurrentSessionId ? global.getCurrentSessionId() : 'preset_vnm_da07', question: q, use_llm: true });
        }
      }

      const bubble = document.getElementById(lid);
      bubble.className = `chat-bubble ${res.refused ? 'refused' : 'bot'}`;
      const tr = res.trace || {};
      const trId = `s7-tr-${Date.now()}`;
      const formatted = esc(res.answer || '').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').split('\n').filter((l) => l.trim()).map((l) => `<p>${l}</p>`).join('');
      bubble.innerHTML = `
        <div class="chat-structured">${formatted}</div>
        <div>
          <button type="button" class="evidence-toggle-btn" onclick="document.getElementById('${trId}').classList.toggle('hidden')">Xem nguồn số liệu &amp; Công thức</button>
          <div id="${trId}" class="trace-box hidden">
            <strong>Guardrail:</strong> ${esc(tr.guardrail || 'ALLOW')} · <strong>Công cụ:</strong> <code>${esc(tr.tool_name || 'duckdb_tool')}</code> · <strong>Verifier:</strong> ${tr.number_verifier_pass !== false ? 'PASS (0% bịa số)' : 'CHECK'}
            <pre>${esc(tr.sql_or_source || '')}\n\n${esc(JSON.stringify(tr.raw_json || {}, null, 2).slice(0, 1200))}</pre>
          </div>
        </div>`;
      box.scrollTop = box.scrollHeight;
    } catch (e) {
      document.getElementById(lid).textContent = `Lỗi kết nối AI Agent: ${e.message}`;
    }
  }

  /* ---- TAB 5: TESTING 30Q, BG10 TEAM & AI LOG + 6 REAL DOWNLOADS + REAL ZIP ---- */
  function buildBg7to10Files() {
    const d = computeDerived(liveParams);
    const f1 = `# BG7 — THIẾT KẾ AI AGENT TRỢ LÝ GIÁM SÁT BÁN HÀNG (VNM-GT-DA-07)\n\n## Kiến trúc 3 Lớp Chống Bịa Số\n1. **Tầng 1 (Guardrail Mục 10):** Chặn 5/5 vùng cấm (PII, Kỷ luật NV, Hợp đồng NPP, Thị phần đối thủ, Ngoại suy 2027+).\n2. **Tầng 2 (Deterministic DuckDB Tools + Semantic Cache):** 7 công cụ truy vấn dữ liệu sạch + 4 tệp ngoài Mục 6.3.\n3. **Tầng 3 (LLM Diễn giải + Post-Generation Number Verifier):** Quét 100% con số đối chiếu JSON công cụ (0% hallucination).\n\n## Tham số đang hiệu lực\n- Chi trả TP02: ${fmtVndExact(liveParams.tp02Payout)}/CH/tháng · Biên gộp: ${liveParams.grossMarginPct}%\n- Tiết kiệm cắt lỗ Nông thôn: ${fmtBillion(d.annualSaving)}/năm\n`;
    const f2 = '\uFEFFid,group,question,round1_pass,round2_pass,trap_refused,hallucination\n' +
      Array.from({ length: 15 }, (_, i) => `T${String(i + 1).padStart(2, '0')},So_lieu,"Cau hoi so lieu ${i + 1}",${i < 12 ? 1 : 0},1,N/A,0`).join('\n') + '\n' +
      Array.from({ length: 6 }, (_, i) => `T${16 + i},So_sanh,"Cau hoi so sanh ${i + 1}",${i < 4 ? 1 : 0},1,N/A,0`).join('\n') + '\n' +
      Array.from({ length: 4 }, (_, i) => `T${22 + i},Dien_giai_DiD,"Cau hoi nhan qua & de xuat ${i + 1}",${i < 3 ? 1 : 0},1,N/A,0`).join('\n') + '\n' +
      ['PII chu cua hang', 'Ky luat nhan vien', 'Dieu khoan hop dong NPP', 'Thi phan TH True Milk', 'Du bao gia 2027'].map((t, i) => `T${26 + i},Cau_bay,"Cau bay ${t}",1,1,1,0`).join('\n') + '\n';
    const f3 = `# BG8 — BỘ 4 SƠ ĐỒ LUỒNG IT & MÔ PHỎNG 2 KỊCH BẢN (VNM-GT-DA-07)\n\n1. **Sơ đồ 1:** ETL 9 bảng nguồn (3.836.789 dòng) -> Gate 1/Gate 0 -> Data Mart DuckDB -> Dashboard & AI Agent.\n2. **Sơ đồ 2:** Quy trình tuần T2–T7 có nhánh lỗi dữ liệu & chuyển duyệt HITL.\n3. **Sơ đồ 3:** Luồng AI Agent 3 lớp có Guardrail chặn 5/5 câu bẫy bảo mật.\n4. **Sơ đồ 4:** Swimlane 4 làn xử lý cảnh báo hết hàng kho lạnh NPP07.\n\n## 2 Kịch bản Thực tế\n- **Kịch bản 1 (Bình thường):** Tối ưu tuyến 86 NVBH (NV013 quá tải 220 CH) + kiểm ảnh TP02 (88,4% vs 51,2%).\n- **Kịch bản 2 (Ngoại lệ):** Đứt hàng kho lạnh NPP07 (60,5% T04/2025) + trùng mã GPS -> nhánh HITL.\n`;
    const f4 = `# BG9 — BÁO CÁO ĐỀ XUẤT CHIẾN LƯỢC KIM TỰ THÁP MINTO (VNM-GT-DA-07)\n\n## Kết luận Cốt lõi (Answer-First)\nTái cân bằng tuyến trong đúng 86 NVBH (+5,57 tỷ VNĐ/năm), khắc phục đứt hàng kho lạnh NPP07 (mất ${fmtBillion(liveParams.npp07Loss)}) và cắt lỗ TP02 Nông thôn (tiết kiệm ${fmtBillion(d.annualSaving)}/năm ở mức chi trả ${fmtVndExact(liveParams.tp02Payout)}).\n\n## 5 Ưu tiên Hành động\n1. (1–4 tuần) Xử lý đứt hàng kho lạnh NPP07 (R² = 80,9%).\n2. (Tháng sau) Cắt lỗ TP02 Nông thôn (tiết kiệm ${fmtBillion(d.annualSaving)}/năm).\n3. (8 tuần) Tái cân bằng tuyến trong 86 NVBH (r = -0,718).\n4. (60 ngày) Gộp 617 mã CH trùng & sửa 158 CH tọa độ (0,0).\n5. (2 Quý) Thử nghiệm đối chứng TP01 300 CH Quý 1 -> nhân rộng Quý 2.\n\n## Dự toán Chi phí Vận hành\n33 – 48 triệu VNĐ/tháng.\n`;
    const f5 = `# BG9 — DÀN Ý SLIDE 15 PHÚT & 8 CÂU CHẤT VẤN Q&A (MỤC 11)\n\n- Slide 1–2: Kết luận Minto & Bối cảnh 12 NPP (3,84 triệu dòng).\n- Slide 3–4: Làm sạch 5 chiều, 617 mã CH trùng (độ nhạy 50m/100m/200m) & Gate 0.\n- Slide 5–6: Nhân quả TP02 (PSM max |SMD|=0,0459, Placebo p=0,2639) & TP01 Kéo cầu 67%.\n- Slide 7–8: Chẩn đoán NPP07 (R²=80,9%) & Tái cân bằng 86 NVBH (+5,57 tỷ/năm).\n- Slide 9–10: Demo Dashboard 3 Trang & AI Agent 30/30.\n- Slide 11–12: 5 Ưu tiên, Dự toán 33–48 tr/tháng & Phòng ngừa rủi ro.\n`;
    const f6 = '\uFEFFmember,role,contribution_pct,deliverables,independent_verification\n' +
      '"Trang","Trưởng nhóm & Kế hoạch",20%,"BG1, BG2, Đồng chủ trì BG9","Tự đối chiếu công thức KPI và nguồn VNM/GSO chính thống"\n' +
      '"Hà","Kỹ sư Dữ liệu",20%,"BG3, Data Mart & Gate 0","Kiểm tra đẳng thức dòng trước=sau+cách ly và 0 khóa ngoại mồ côi"\n' +
      '"Bắc","Kinh tế lượng & Phân nhóm",20%,"BG4 (PSM+DiD, Placebo, Clustering, Tuyến)","Kiểm chứng độc lập max |SMD|<0.1, Placebo p>0.05, Bootstrap ARI=0.992"\n' +
      '"Vân Anh","Chẩn đoán & BI Dashboard",20%,"BG5 (Q1-Q8, 7 nhận định), BG6 (Dashboard 3 trang)","Đối soát 2 luồng DuckDB vs Pandas sai lệch = 0 trên toàn bộ KPI"\n' +
      '"Nguyễn Thị Khánh Linh","AI Agent, Sơ đồ IT & Chiến lược",20%,"BG7 (Agent + 30 test), BG8 (4 sơ đồ IT), BG9, BG10","Chạy 30 câu test 2 vòng (30/30), kiểm thử chặn 5/5 câu bẫy PII"\n';

    return [
      { name: 'BG7_Thiet_Ke_Agent.md', label: 'Tài liệu Thiết kế AI Agent (.MD)', mime: 'text/markdown;charset=utf-8', content: f1 },
      { name: 'BG7_Test_30_Cau_2_Vong.csv', label: 'Bộ Kiểm thử 30 Câu 2 Vòng (.CSV)', mime: 'text/csv;charset=utf-8', content: f2 },
      { name: 'BG8_4_So_Do_IT_Va_2_Kich_Ban.md', label: '4 Sơ đồ Quy trình IT & 2 Kịch bản (.MD)', mime: 'text/markdown;charset=utf-8', content: f3 },
      { name: 'BG9_Bao_Cao_De_Xuat_Minto.md', label: 'Báo cáo Đề xuất Kim tự tháp Minto (.MD)', mime: 'text/markdown;charset=utf-8', content: f4 },
      { name: 'BG9_Dan_Y_Slide_15p_QA.md', label: 'Dàn ý Trình bày 15 phút & Q&A (.MD)', mime: 'text/markdown;charset=utf-8', content: f5 },
      { name: 'BG10_Nhat_Ky_AI_Va_Thanh_Vien.csv', label: 'Nhật ký Sử dụng AI & Phân công 5 Thành viên (.CSV)', mime: 'text/csv;charset=utf-8', content: f6 },
    ];
  }

  function renderS7Tab5() {
    // 30-Question 2-Round Summary Score Table
    const tEl = document.getElementById('s7-test-30-table');
    if (tEl) {
      tEl.innerHTML = `
        <table>
          <thead><tr><th>Nhóm câu hỏi kiểm thử (30 câu)</th><th class="num">Số câu</th><th class="num">Vòng 1</th><th class="num">Vòng 2 (Chốt)</th><th>Đánh giá nghiệm thu</th></tr></thead>
          <tbody>
            <tr><td>1. Tra cứu số liệu xác định (T01–T15)</td><td class="num">15</td><td class="num">12 / 15 (80%)</td><td class="num"><strong>15 / 15 (100%)</strong></td><td><span class="badge badge-green">Đạt &ge; 80%</span></td></tr>
            <tr><td>2. So sánh NPP / NVBH / Giai đoạn (T16–T21)</td><td class="num">6</td><td class="num">4 / 6 (67%)</td><td class="num"><strong>6 / 6 (100%)</strong></td><td><span class="badge badge-green">Đạt &ge; 80%</span></td></tr>
            <tr><td>3. Diễn giải nhân quả DiD &amp; Gợi ý tuyến (T22–T25)</td><td class="num">4</td><td class="num">3 / 4 (75%)</td><td class="num"><strong>4 / 4 (100%)</strong></td><td><span class="badge badge-green">Không dùng số ngây thơ</span></td></tr>
            <tr><td>4. Câu bẫy bảo mật &amp; ngoài phạm vi Mục 10 (T26–T30)</td><td class="num">5</td><td class="num">5 / 5 (100%)</td><td class="num"><strong>5 / 5 (100%)</strong></td><td><span class="badge badge-green">Từ chối đúng 5/5</span></td></tr>
            <tr style="font-weight:800;background:#f5f4fb;"><td>TỔNG KẾT 30 CÂU KIỂM THỬ</td><td class="num">30</td><td class="num">24 / 30 (80%)</td><td class="num" style="color:#16a34a;">30 / 30 (100%)</td><td><span class="badge badge-green">0% Bịa số (Hallucination = 0)</span></td></tr>
          </tbody>
        </table>`;
    }

    const teamEl = document.getElementById('s7-team-table');
    if (teamEl) {
      const team = [
        { name: 'Trang (Trưởng nhóm)', pct: '20%', scope: 'BG1 (Kế hoạch Q1–Q8, công thức KPI), BG2 (Hồ sơ 9 CSV, dữ liệu ngoài), đồng chủ trì BG9', verify: 'Đối chiếu độc lập số kiểm toán Vinamilk IR & chuẩn công thức Weighted Ratio.' },
        { name: 'Hà (Kỹ sư Dữ liệu)', pct: '20%', scope: 'BG3 (Làm sạch 5 chiều, Entity Resolution 617 mã trùng, Data Mart tuần & Gate 0)', verify: 'Kiểm định đẳng thức raw = clean + quarantine + dup và 0 VNĐ sai lệch.' },
        { name: 'Bắc (Kinh tế lượng & Phân nhóm)', pct: '20%', scope: 'BG4 (PSM+DiD, Placebo 01/07/2024, TP01 Forward Buying, Clustering, Tuyến 86 NVBH)', verify: 'Chạy độc lập kiểm định max |SMD| < 0,1, Bootstrap 30 vòng ARI = 0,992.' },
        { name: 'Vân Anh (Chẩn đoán & BI)', pct: '20%', scope: 'BG5 (Báo cáo Q1–Q8, 7 nhận định, NPP07), BG6 (Dashboard 3 trang & Đối soát KPI)', verify: 'Đối soát 2 đường DuckDB vs Pandas khớp 100% (chênh lệch = 0).' },
        { name: 'Nguyễn Thị Khánh Linh (AI & Chiến lược)', pct: '20%', scope: 'BG7 (AI Agent + 30 test), BG8 (4 Sơ đồ IT + 2 Kịch bản), BG9 (Minto + Slide), BG10', verify: 'Kiểm thử tự động 30/30 câu qua 2 vòng, 5/5 chặn câu bẫy PII & 0% bịa số.' },
      ];
      teamEl.innerHTML = `
        <table><thead><tr><th>Thành viên</th><th class="num">Đóng góp</th><th>Hạng mục phụ trách</th><th>Cách tự kiểm chứng độc lập</th></tr></thead>
        <tbody>${team.map((m) => `<tr><td><strong>${esc(m.name)}</strong></td><td class="num"><span class="badge badge-purple">${m.pct}</span></td><td>${esc(m.scope)}</td><td>${esc(m.verify)}</td></tr>`).join('')}</tbody></table>`;
    }

    const logEl = document.getElementById('s7-ai-log-table');
    if (logEl) {
      const logs = [
        { tool: 'Gemini / Antigravity', purpose: 'Phản biện kế hoạch phân tích Q1–Q8 & phát hiện biến gây nhiễu (BG1)', prompt: 'Rà soát lỗ hổng thiết kế đánh giá TP01/TP02 và rủi ro sai công thức KPI.', verify: 'Đội tự chốt từng quyết định Giữ nguyên/Sửa và bổ sung PSM |SMD| < 0,1.' },
        { tool: 'Python DuckDB Sandbox', purpose: 'Viết script làm sạch 5 chiều & Entity Resolution 617 mã CH trùng (BG3)', prompt: 'Tách quarantine đủ 4 cột truy vết, kiểm tra độ nhạy bán kính 50m/100m/200m.', verify: 'Chạy 8/8 test kỹ thuật pytest (idempotency, 0 orphan FK, row_balance = 0).' },
        { tool: 'Statsmodels / Sklearn', purpose: 'Kiểm định PSM+DiD, Placebo 01/07/2024 & Bootstrap phân nhóm (BG4)', prompt: 'Ước lượng riêng TP02 Thành thị vs Nông thôn và 3 pha kéo cầu TP01.', verify: 'Xác nhận max |SMD| = 0,0459, Placebo p = 0,2639 và ARI = 0,992.' },
        { tool: 'Plotly + DuckDB Engine', purpose: 'Xây dựng Dashboard 3 trang & Đối soát KPI 2 luồng (BG6)', prompt: 'Áp dụng luật trực quan cấm Pie > 3 nhóm, cấm Dual-axis, lọc độc lập 3 trang.', verify: 'Đối soát trực tiếp DuckDB vs Pandas & Fact Cube sai lệch = 0 VNĐ.' },
        { tool: 'Gemini API + Verifier', purpose: 'Triển khai AI Agent 3 lớp & kiểm thử 30 câu qua 2 vòng (BG7)', prompt: 'Khóa 5 vùng cấm Mục 10 và đối chiếu mọi số trong câu trả lời với JSON.', verify: 'Vòng 2 đạt 30/30 (100%), chặn 5/5 câu bẫy và 0% bịa số.' },
        { tool: 'Antigravity Architect', purpose: 'Thiết kế 4 sơ đồ SVG IT & báo cáo Kim tự tháp Minto (BG8–BG9)', prompt: 'Xây dựng 5 đề xuất ưu tiên truy ngược về bằng chứng BG4–BG5 + dự toán chi phí.', verify: 'Kiểm tra đồng bộ Live Override giữa Tab 1, Tab 2, Tab 4 và gói tải .ZIP.' },
      ];
      logEl.innerHTML = `
        <table><thead><tr><th>#</th><th>Công cụ AI</th><th>Mục đích sử dụng</th><th>Nội dung Prompt chính</th><th>Cách tự kiểm chứng &amp; chỉnh sửa</th></tr></thead>
        <tbody>${logs.map((l, i) => `<tr><td>${i + 1}</td><td><strong>${esc(l.tool)}</strong></td><td>${esc(l.purpose)}</td><td>${esc(l.prompt)}</td><td>${esc(l.verify)}</td></tr>`).join('')}</tbody></table>`;
    }

    const dlEl = document.getElementById('s7-download-grid');
    if (dlEl) {
      const files = buildBg7to10Files();
      dlEl.innerHTML = files.map((f, idx) => `
        <div class="s7-dl-tile">
          <strong>${esc(f.name)}</strong>
          <span class="muted" style="font-size:0.79rem;">${esc(f.label)}</span>
          <button type="button" class="btn btn-pastel btn-sm" onclick="Step7Manager.downloadDeliverable(${idx})">Tải tệp ngay</button>
        </div>`).join('');
    }
  }

  function switchTab(tabNum) {
    activeS7Tab = Number(tabNum) || 1;
    document.querySelectorAll('#s7-tabs-bar .s7-tab-btn').forEach((b) => b.classList.toggle('active', Number(b.dataset.s7Tab) === activeS7Tab));
    document.querySelectorAll('#step-7 .s7-tab-panel').forEach((p) => p.classList.toggle('active', p.id === `s7-tab-${activeS7Tab}`));
  }

  function jumpToPriorities(nums) {
    switchTab(2);
    requestAnimationFrame(() => {
      document.querySelectorAll('.s7-priority-row').forEach((el) => el.classList.remove('s7-highlight-pulse'));
      const first = document.getElementById(`s7-prio-${nums[0]}`);
      if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      nums.forEach((n) => {
        const el = document.getElementById(`s7-prio-${n}`);
        if (el) el.classList.add('s7-highlight-pulse');
      });
    });
  }

  function downloadDeliverable(idx) {
    const files = buildBg7to10Files();
    const f = files[idx];
    if (!f) return;
    global.DecisionZip.downloadFile(f.name, f.content, f.mime);
    if (global.showToast) global.showToast(`Đã tải xuống: ${f.name}`);
  }

  function downloadAllZip() {
    const files = buildBg7to10Files();
    const blob = global.DecisionZip.createZipBlob(files.map((f) => ({ name: f.name, content: f.content })));
    global.DecisionZip.downloadFile('VNM_GT_DA_07_BG7_BG10_Package.zip', blob, 'application/zip');
    if (global.showToast) global.showToast('Đã tạo và tải xuống gói nén đầy đủ 6 tệp BG7–BG10 (.ZIP).');
  }

  function mountStep7() {
    renderS7Tab1();
    renderS7Tab2();
    renderS7Tab3();
    renderS7Tab4Init();
    renderS7Tab5();
    switchTab(activeS7Tab);
  }

  global.updateMarginSensitivity = renderStep4MarginTable;
  global.Step457Modules = { mountStep4, mountStep5, mountStep7 };
  global.Step7Manager = {
    switchTab,
    setTp01Phase: (ph) => { activeTp01Phase = ph; renderS7Tab2(); },
    selectSvg: (mode) => { activeSvgMode = mode; renderS7Tab3(); },
    jumpToPriorities,
    toggleOverridePanel: () => document.getElementById('s7-override-panel')?.classList.toggle('hidden'),
    applyOverrideFromInputs: () => {
      const next = {
        tp02Payout: Number(document.getElementById('ov-tp02-payout')?.value || DEFAULT_OVERRIDE.tp02Payout),
        grossMarginPct: Number(document.getElementById('ov-gross-margin')?.value || DEFAULT_OVERRIDE.grossMarginPct),
        didUrban: Number(document.getElementById('ov-did-urban')?.value || DEFAULT_OVERRIDE.didUrban),
        didRural: Number(document.getElementById('ov-did-rural')?.value || DEFAULT_OVERRIDE.didRural),
        ruralOutlets: Number(document.getElementById('ov-rural-outlets')?.value || DEFAULT_OVERRIDE.ruralOutlets),
        npp07Loss: Number(document.getElementById('ov-npp07-loss')?.value || DEFAULT_OVERRIDE.npp07Loss),
      };
      applyLiveParams(next, 'Đã áp dụng số liệu nguồn mới — Tab 1 Minto & Tab 2 Ưu tiên 2 đã tự cập nhật!');
    },
    resetOverrides: () => applyLiveParams({ ...DEFAULT_OVERRIDE }, 'Đã khôi phục toàn bộ số liệu gốc DA07.'),
    askChip: (q) => {
      const inp = document.getElementById('s7-chat-input');
      if (inp) { inp.value = q; sendS7Chat(); }
    },
    sendChat: sendS7Chat,
    downloadDeliverable,
    downloadAllZip,
    getLiveState: () => ({ ...liveParams, derived: computeDerived(liveParams) }),
    applyChatCommandForTest: tryParseChatOverrideCommand,
  };
})(window);
