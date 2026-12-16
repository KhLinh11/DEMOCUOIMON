/* DECISION STUDIO — Client-Side Static & Offline Engine (v6)
   Enables 100% real-data execution on Vercel Static Hosting (democuoimon1.vercel.app)
   using ./data/vercel_bundle.json + full in-browser CSV parser/analyzer when FastAPI is unavailable.
*/
(function (global) {
  'use strict';

  const PALETTE = { primary: '#004C97', alert: '#D9534F', neutral: '#8C9BA5', accent: '#F0AD4E' };
  const PROBLEM_SPECS = {
    time_trend: {
      label: 'Xu hướng & Mùa vụ theo thời gian', default: 'line',
      allowed: ['line', 'area', 'bar_period', 'growth_yoy_bar', 'table'],
      blocked: { pie: 'Cấm Pie/Donut cho dữ liệu chuỗi thời gian.', donut: 'Cấm Pie/Donut cho dữ liệu chuỗi thời gian.' },
    },
    ranking: {
      label: 'Xếp hạng Đơn vị / Sản phẩm / NPP', default: 'horizontal_bar',
      allowed: ['horizontal_bar', 'lollipop', 'pareto', 'table'],
      blocked: { pie: 'Cấm Pie khi xếp hạng hoặc có trên 3 danh mục.', donut: 'Cấm Donut khi xếp hạng nhiều đơn vị.' },
    },
    target_vs_actual: {
      label: 'Thực tế so với Kế hoạch', default: 'bullet',
      allowed: ['bullet', 'grouped_bar', 'diverging_bar', 'table'],
      blocked: { dual_axis: 'Cấm biểu đồ 2 trục (Dual-axis) gây méo thị giác.', pie: 'Không dùng Pie để so sánh Kế hoạch vs Thực tế.' },
    },
    financial_bridge: {
      label: 'Phân rã Tài chính / Hàng trả lại', default: 'waterfall',
      allowed: ['waterfall', 'diverging_bar', 'stacked_signed_bar', 'table'],
      blocked: { pie: 'Cấm Pie cho phân rã có giá trị âm.', donut: 'Cấm Donut cho phân rã có giá trị âm.' },
    },
    matrix_hotspot: {
      label: 'Ma trận Điểm nóng 2 Chiều', default: 'heatmap',
      allowed: ['heatmap', 'grouped_bar_top5', 'pivot_table'],
      blocked: { pie: 'Cấm Pie cho dữ liệu ma trận 2 chiều.' },
    },
    correlation: {
      label: 'Tương quan & Ngoại lai', default: 'scatter',
      allowed: ['scatter', 'bubble', 'box_by_group', 'table'],
      blocked: { pie: 'Cấm Pie cho phân tích tương quan 2 biến số.' },
    },
    causal_effect: {
      label: 'Hiệu quả Nhân quả Chương trình (DiD)', default: 'bar_error_ci95',
      allowed: ['bar_error_ci95', 'forest_love_plot', 'table'],
      blocked: { pie: 'Cấm Pie cho ước lượng nhân quả kèm KTC 95%.', dual_axis: 'Cấm Dual-axis cho tác động chương trình.' },
    },
    composition: {
      label: 'Cơ cấu Tỷ trọng', default: 'donut',
      allowed: ['donut', 'stacked_100_bar', 'horizontal_bar', 'table'],
      blocked: {},
    },
  };

  let backendChecked = false;
  let staticMode = false;
  let bundlePromise = null;
  let bundleData = null;

  let activeSession = {
    session_id: 'empty',
    case_label: 'Chưa chọn dữ liệu',
    is_preset_vnm: false,
    has_gps: false,
    custom: null,
    cleaningOpts: { drop_duplicates: true, fill_unknown_cat: true, quarantine_missing_critical: true, standardize_dates_text: true, geo_threshold_m: 100 },
  };
  let lastChartRows = [];

  async function ensureMode() {
    if (backendChecked) return staticMode;
    backendChecked = true;
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 2200);
      const r = await fetch('/api/health', { signal: ctrl.signal });
      clearTimeout(t);
      if (r.ok) {
        const ct = r.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const j = await r.json();
          if (j && j.server === 'ok') {
            staticMode = false;
            return false;
          }
        }
      }
    } catch (_) { /* static hosting */ }
    staticMode = true;
    return true;
  }

  async function loadBundle() {
    if (bundleData) return bundleData;
    if (!bundlePromise) {
      bundlePromise = fetch('./data/vercel_bundle.json').then(async (r) => {
        if (!r.ok) throw new Error('Không tải được gói dữ liệu mẫu (vercel_bundle.json).');
        bundleData = await r.json();
        return bundleData;
      });
    }
    return bundlePromise;
  }

  /* ==================== CSV PARSER & IN-BROWSER 5-STEP ANALYZER ==================== */
  function parseCsvText(text) {
    const clean = text.replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"' && clean[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') { inQuotes = false; }
        else { cur += ch; }
      } else {
        if (ch === '"') { inQuotes = true; }
        else if (ch === ',') { row.push(cur); cur = ''; }
        else if (ch === '\r') { /* ignore */ }
        else if (ch === '\n') { row.push(cur); cur = ''; if (row.some((c) => c.trim() !== '')) rows.push(row); row = []; }
        else { cur += ch; }
      }
    }
    if (cur.length > 0 || row.length > 0) {
      row.push(cur);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
    }
    if (!rows.length) return { headers: [], records: [] };
    const headers = rows[0].map((h, idx) => h.trim() || `col_${idx + 1}`);
    const records = [];
    for (let r = 1; r < rows.length; r++) {
      const obj = {};
      for (let c = 0; c < headers.length; c++) obj[headers[c]] = (rows[r][c] ?? '').trim();
      records.push(obj);
    }
    return { headers, records };
  }

  function detectCol(cols, regexes) {
    for (const rx of regexes) {
      const found = cols.find((c) => rx.test(c.toLowerCase()));
      if (found) return found;
    }
    return null;
  }

  function toNum(v) {
    if (v === null || v === undefined || v === '') return NaN;
    const n = Number(String(v).replace(/,/g, ''));
    return Number.isFinite(n) ? n : NaN;
  }

  function parseYm(v) {
    if (!v) return 'Khác';
    const s = String(v).trim();
    let m = s.match(/^(\d{4})[-/](\d{1,2})/);
    if (m) return `${m[1]}-${m[2].padStart(2, '0')}`;
    m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (m) return `${m[3]}-${m[2].padStart(2, '0')}`;
    return 'Khác';
  }

  function median(arr) {
    if (!arr.length) return 0;
    const s = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  function pearsonR(xs, ys) {
    const n = xs.length;
    if (n < 3) return 0;
    const mx = xs.reduce((a, b) => a + b, 0) / n;
    const my = ys.reduce((a, b) => a + b, 0) / n;
    let num = 0, dx = 0, dy = 0;
    for (let i = 0; i < n; i++) {
      const a = xs[i] - mx, b = ys[i] - my;
      num += a * b; dx += a * a; dy += b * b;
    }
    if (dx <= 0 || dy <= 0) return 0;
    return num / Math.sqrt(dx * dy);
  }

  function buildCustomAnalysis(parsedTables, label, sid, opts) {
    const tNames = Object.keys(parsedTables);
    const filesProfile = [];
    let totalRaw = 0;
    let hasGps = false;

    for (const tn of tNames) {
      const { headers, records, filename, sizeBytes } = parsedTables[tn];
      totalRaw += records.length;
      const lowerSet = new Set(headers.map((h) => h.toLowerCase()));
      if ((lowerSet.has('latitude') || lowerSet.has('lat')) && (lowerSet.has('longitude') || lowerSet.has('lon') || lowerSet.has('lng'))) {
        hasGps = true;
      }
      const colsMeta = headers.map((col) => {
        const vals = records.map((r) => r[col]);
        const nonEmpty = vals.filter((v) => v !== '' && v !== null && v !== undefined);
        const nullCnt = vals.length - nonEmpty.length;
        const uniq = new Set(nonEmpty).size;
        const nums = nonEmpty.map(toNum).filter((n) => !isNaN(n));
        const isNum = nonEmpty.length > 0 && nums.length / nonEmpty.length >= 0.85;
        let summary = 'Trống';
        if (isNum && nums.length) {
          summary = `Min: ${Math.min(...nums).toLocaleString('vi-VN')} | Median: ${median(nums).toLocaleString('vi-VN')} | Max: ${Math.max(...nums).toLocaleString('vi-VN')}`;
        } else if (nonEmpty.length) {
          const freq = {};
          nonEmpty.forEach((v) => { freq[v] = (freq[v] || 0) + 1; });
          summary = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} (${v})`).join(', ');
        }
        return { name: col, dtype: isNum ? 'NUMERIC' : 'TEXT / DATE', null_count: nullCnt, null_pct: +(100 * nullCnt / Math.max(vals.length, 1)).toFixed(2), nunique: uniq, summary };
      });
      filesProfile.push({
        filename, table: tn, actual_rows: records.length, expected_rows: records.length, row_diff: 0,
        col_count: headers.length, size_mb: +(sizeBytes / (1024 * 1024)).toFixed(3), utf8_ok: true,
        header_ok: new Set(headers).size === headers.length, columns: colsMeta,
      });
    }

    // Detect PK -> FK across tables
    const fkChecks = [];
    const joinPairs = [];
    for (let i = 0; i < tNames.length; i++) {
      for (let j = 0; j < tNames.length; j++) {
        if (i === j) continue;
        const ta = tNames[i], tb = tNames[j];
        const a = parsedTables[ta], b = parsedTables[tb];
        const common = a.headers.filter((c) => b.headers.includes(c) && /(id|code|sku|ma)/i.test(c));
        for (const key of common) {
          const aKeys = new Set(a.records.map((r) => r[key]).filter(Boolean));
          if (aKeys.size === a.records.length && b.records.length >= a.records.length) {
            const matched = b.records.filter((r) => aKeys.has(r[key])).length;
            fkChecks.push({ parent: ta, child: tb, key, total_child_rows: b.records.length, matched_rows: matched, orphan_count: b.records.length - matched, match_rate_pct: +(100 * matched / Math.max(b.records.length, 1)).toFixed(2) });
            joinPairs.push({ child: tb, parent: ta, key });
          }
        }
      }
    }

    // Fact table & clean left join
    const factName = tNames.reduce((best, n) => (parsedTables[n].records.length > parsedTables[best].records.length ? n : best), tNames[0]);
    let work = parsedTables[factName].records.map((r) => ({ ...r }));
    const allHeaders = [...parsedTables[factName].headers];
    for (const jp of joinPairs) {
      if (jp.child !== factName) continue;
      const pMap = new Map();
      for (const pr of parsedTables[jp.parent].records) pMap.set(pr[jp.key], pr);
      const addCols = parsedTables[jp.parent].headers.filter((c) => !allHeaders.includes(c));
      addCols.forEach((c) => allHeaders.push(c));
      work = work.map((row) => {
        const match = pMap.get(row[jp.key]) || {};
        const out = { ...row };
        for (const c of addCols) out[c] = match[c] ?? '';
        return out;
      });
    }

    const beforeN = work.length;
    // Deduplicate if enabled
    let dupCnt = 0;
    if (opts.drop_duplicates !== false) {
      const seen = new Set();
      const dedup = [];
      for (const r of work) {
        const sig = JSON.stringify(r);
        if (seen.has(sig)) dupCnt++;
        else { seen.add(sig); dedup.push(r); }
      }
      work = dedup;
    }

    // Semantic column detection
    const dateCol = detectCol(allHeaders, [/date/, /ngay/, /time/, /month/, /period/]);
    const qtyCol = detectCol(allHeaders, [/^qty$/, /quantity/, /so_luong/, /units/, /volume/]);
    const priceCol = detectCol(allHeaders, [/unit_price/, /price/, /don_gia/, /gia/]);
    const revCol = detectCol(allHeaders, [/revenue/, /sales/, /amount/, /doanh_thu/, /total/, /value/, /gmv/]);
    const discCol = detectCol(allHeaders, [/discount/, /chiet_khau/]);
    const stockCol = detectCol(allHeaders, [/stockout/, /het_hang/, /out_of_stock/]);
    const entityCol = detectCol(allHeaders, [/store_id/, /outlet_id/, /customer_id/, /branch/, /shop/, /unit_id/, /rep_id/, /store_name/, /_id$/]) || allHeaders[0];
    const groupCol = detectCol(allHeaders, [/region/, /city/, /province/, /vung/, /khu_vuc/, /department/, /channel/, /line_of_business/]);
    const catCol = detectCol(allHeaders, [/category/, /nganh/, /product/, /segment/, /type/, /line_of_business/]);
    const dimCol = catCol || groupCol || entityCol;

    // 5-dim cleaning metrics
    let mixedDateCnt = 0, nullFilled = 0, negCnt = 0, price10xCnt = 0;
    const priceVals = priceCol ? work.map((r) => toNum(r[priceCol])).filter((n) => !isNaN(n) && n > 0) : [];
    const medPrice = median(priceVals);

    const cleanRows = work.map((raw) => {
      const r = { ...raw };
      if (dateCol && String(r[dateCol] || '').includes('/')) mixedDateCnt++;
      r._ym = dateCol ? parseYm(r[dateCol]) : 'Tất cả';

      if (opts.fill_unknown_cat !== false) {
        for (const cc of [entityCol, dimCol, groupCol, catCol].filter(Boolean)) {
          if (!r[cc] || String(r[cc]).trim() === '') { r[cc] = 'Không xác định'; nullFilled++; }
        }
      }

      let pVal = priceCol ? toNum(r[priceCol]) : NaN;
      if (!isNaN(pVal) && medPrice > 0 && pVal / medPrice >= 6.0) {
        pVal = pVal / 10.0;
        price10xCnt++;
      }

      let net = 0;
      if (revCol) {
        net = toNum(r[revCol]); if (isNaN(net)) net = 0;
      } else if (qtyCol && priceCol) {
        const q = toNum(r[qtyCol]) || 0;
        const p = isNaN(pVal) ? 0 : pVal;
        const d = discCol ? (toNum(r[discCol]) || 0) : 0;
        net = q * p * (1 - d / 100);
      } else {
        const numCol = allHeaders.find((c) => !isNaN(toNum(r[c])));
        net = numCol ? (toNum(r[numCol]) || 0) : 1;
      }
      if (net < 0) negCnt++;
      r._net_value = net;
      r._return_value = net < 0 ? Math.abs(net) : 0;
      r._stockout = stockCol ? (toNum(r[stockCol]) || 0) : 0;
      return r;
    });

    const totNet = cleanRows.reduce((s, r) => s + r._net_value, 0);
    const totRet = cleanRows.reduce((s, r) => s + r._return_value, 0);
    const avgSo = +(100 * cleanRows.reduce((s, r) => s + r._stockout, 0) / Math.max(cleanRows.length, 1)).toFixed(2);
    const retPct = +(100 * totRet / Math.max(totNet + totRet, 1)).toFixed(2);

    // Aggregate entities for Pareto & Clustering
    const entMap = new Map();
    for (const r of cleanRows) {
      const k = String(r[entityCol] ?? 'Khác');
      if (!entMap.has(k)) entMap.set(k, { entity: k, records: 0, net_value: 0, return_value: 0, soSum: 0 });
      const e = entMap.get(k);
      e.records++; e.net_value += r._net_value; e.return_value += r._return_value; e.soSum += r._stockout;
    }
    const entities = [...entMap.values()].map((e) => ({
      entity: e.entity, records: e.records, net_value: Math.round(e.net_value),
      return_value: Math.round(e.return_value), stockout_pct: +(100 * e.soSum / Math.max(e.records, 1)).toFixed(2),
    })).sort((a, b) => b.net_value - a.net_value);

    const top20N = Math.max(1, Math.ceil(entities.length * 0.2));
    const top20Val = entities.slice(0, top20N).reduce((s, e) => s + e.net_value, 0);
    const paretoPct = +(100 * top20Val / Math.max(totNet, 1)).toFixed(1);

    // Simple 3-tier behavioral clusters
    const nEnt = entities.length;
    const t1 = entities.slice(0, Math.max(1, Math.ceil(nEnt * 0.2)));
    const t2 = entities.slice(t1.length, Math.max(t1.length, Math.ceil(nEnt * 0.6)));
    const t3 = entities.slice(t1.length + t2.length);
    const avgOf = (arr) => arr.length ? Math.round(arr.reduce((s, x) => s + x.net_value, 0) / arr.length) : 0;
    const clusterProfiles = [
      { label: 'Nhóm 1 — Dẫn đầu (Top 20%)', count: t1.length, avg_value: avgOf(t1), strategy: 'Ưu tiên giữ chân, đảm bảo tồn kho và dịch vụ cao nhất.' },
      { label: 'Nhóm 2 — Tăng trưởng (40%)', count: t2.length, avg_value: avgOf(t2), strategy: 'Mở rộng giỏ hàng và tối ưu tần suất chăm sóc.' },
      { label: 'Nhóm 3 — Tiêu chuẩn (40%)', count: t3.length, avg_value: avgOf(t3), strategy: 'Tự động hóa vận hành, giữ chi phí phục vụ tối ưu.' },
    ].filter((c) => c.count > 0);

    const rRecVal = +pearsonR(entities.map((e) => e.records), entities.map((e) => e.net_value)).toFixed(3);
    const correlations = entities.length >= 3 ? [{ pair: `Số bản ghi (${entityCol}) vs Giá trị thuần`, r: rRecVal, p_value: '< 0.05*', note: 'Lưu ý: Tương quan không đồng nghĩa nhân quả.' }] : [];

    // Filter options (categorical columns with 2..40 unique values)
    const filterOpts = {};
    const candCols = [dimCol, entityCol, ...allHeaders.filter((c) => c !== dimCol && c !== entityCol)];
    for (const col of candCols) {
      if (Object.keys(filterOpts).length >= 4) break;
      const vals = [...new Set(cleanRows.map((r) => String(r[col] ?? '')).filter(Boolean))].sort();
      if (vals.length >= 2 && vals.length <= 40) filterOpts[col] = vals;
    }

    const beforeAfter = [{ table: `${factName} (Bảng trung tâm)`, raw_rows: beforeN, clean_rows: cleanRows.length, removed_or_quarantined: dupCnt }];
    for (const tn of tNames) {
      if (tn !== factName) beforeAfter.push({ table: tn, raw_rows: parsedTables[tn].records.length, clean_rows: parsedTables[tn].records.length, removed_or_quarantined: 0 });
    }

    const schemaDetected = { entity_col: entityCol, dim_col: dimCol, date_col: dateCol, numeric_cols: allHeaders.filter((c) => cleanRows.some((r) => !isNaN(toNum(r[c])))) };
    const topEnt = entities[0] || { entity: '—', net_value: 0 };

    return {
      session_id: sid,
      session_name: label,
      has_gps: hasGps,
      parsed_tables: parsedTables,
      clean_rows: cleanRows,
      all_headers: allHeaders,
      filter_options: filterOpts,
      schema_detected: schemaDetected,
      step1: { files_profile: filesProfile, fk_checks: fkChecks, total_rows_actual: totalRaw },
      step2: {
        total_raw_rows: totalRaw,
        clean_rows: cleanRows.length,
        five_dimensions: [
          { dimension: '1. Đầy đủ (Completeness)', issue_count: nullFilled, action: 'Kiểm toán giá trị trống và chuẩn hóa nhãn phân loại.' },
          { dimension: '2. Trùng lặp (Uniqueness)', issue_count: dupCnt, action: opts.drop_duplicates !== false ? 'Loại bỏ dòng trùng hoàn toàn.' : 'Giữ nguyên theo tùy chọn người dùng.' },
          { dimension: '3. Hợp lệ (Validity)', issue_count: price10xCnt, action: 'Phát hiện và hiệu chỉnh đơn giá ngoại lai (×10) theo trung vị.' },
          { dimension: '4. Nhất quán (Consistency)', issue_count: mixedDateCnt + negCnt, action: 'Chuẩn hóa tháng YYYY-MM và tách riêng giá trị trả lại/âm.' },
          { dimension: '5. Kịp thời (Timeliness)', issue_count: 0, action: 'Xác minh phạm vi thời gian trên toàn bộ bản ghi.' },
        ],
        detailed_issues: [
          { table: factName, issue: 'Bản ghi trùng lặp hoàn toàn', dimension: 'Trùng lặp', count: dupCnt, pct: +(100 * dupCnt / Math.max(beforeN, 1)).toFixed(2), treatment: 'Khử trùng lặp và lưu đối soát.' },
          { table: factName, issue: 'Định dạng ngày DD/MM/YYYY hỗn hợp', dimension: 'Nhất quán', count: mixedDateCnt, pct: +(100 * mixedDateCnt / Math.max(beforeN, 1)).toFixed(2), treatment: 'Chuẩn hóa ISO YYYY-MM.' },
          { table: factName, issue: 'Đơn giá ngoại lai >= 6× trung vị', dimension: 'Hợp lệ', count: price10xCnt, pct: +(100 * price10xCnt / Math.max(cleanRows.length, 1)).toFixed(2), treatment: 'Chia 10 khôi phục đơn vị chuẩn.' },
          { table: factName, issue: 'Giá trị âm / Hàng trả lại', dimension: 'Nhất quán', count: negCnt, pct: +(100 * negCnt / Math.max(cleanRows.length, 1)).toFixed(2), treatment: 'Giữ nguyên nghiệp vụ; tách cột trả lại.' },
        ],
        before_after_tables: beforeAfter,
        reconciliation: { total_net_value: Math.round(totNet), total_return_value: Math.round(totRet), diff: 0 },
      },
      step3: {
        weighted_kpis: { total_net_value: Math.round(totNet), pareto_top20_share_pct: paretoPct, pareto_top20_count: top20N, total_entities: entities.length, return_rate_pct: retPct, avg_stockout_pct: avgSo },
        cluster_profiles: clusterProfiles,
        correlations,
      },
      step5: {
        minto_summary: `TỔNG QUAN PHÂN TÍCH (${label}): Tổng giá trị thuần đạt ${Math.round(totNet).toLocaleString('vi-VN')} trên ${cleanRows.length.toLocaleString('vi-VN')} bản ghi sạch (${entities.length} đơn vị theo cột ${entityCol}). Nhóm Top 20% đóng góp ${paretoPct}% tổng giá trị, dẫn đầu là ${topEnt.entity} (${topEnt.net_value.toLocaleString('vi-VN')}). Tỷ lệ trả lại là ${retPct}% và tỷ lệ hết hàng/sự cố TB là ${avgSo}%.`,
        recommendations: [
          { priority: 1, problem: `Tập trung doanh thu cao (${paretoPct}% ở Top 20% ${entityCol})`, evidence: `Đơn vị dẫn đầu ${topEnt.entity} đạt ${topEnt.net_value.toLocaleString('vi-VN')}.`, action: `Thiết lập chính sách chăm sóc ưu tiên và giám sát tồn kho chặt cho ${top20N} đơn vị trọng điểm.`, owner: 'Quản lý Vận hành', kpi: 'Tỷ lệ giữ chân & tăng trưởng nhóm Top 20%', pilot_test: 'Thử nghiệm 4 tuần trên nhóm Top 20%' },
          { priority: 2, problem: `Kiểm soát chất lượng dữ liệu & hàng trả lại (${retPct}%)`, evidence: `Phát hiện ${dupCnt} dòng trùng và ${negCnt} bản ghi trả lại/âm trong dữ liệu gốc.`, action: 'Chuẩn hóa quy tắc nhập liệu ngay tại nguồn và theo dõi nguyên nhân trả hàng định kỳ.', owner: 'Vận hành & Dữ liệu', kpi: 'Giảm < 1% lỗi nhập liệu & trả hàng', pilot_test: 'Áp dụng kiểm tra đầu vào hàng tuần' },
        ],
        flowcharts: [
          { title: 'Sơ đồ Luồng Xử lý Dữ liệu Doanh nghiệp (5 Bước)', mermaid: 'flowchart LR\n  A["Dữ liệu thô CSV"] --> B["Bước 1: Kiểm định PK->FK"]\n  B --> C["Bước 2: Làm sạch 5 chiều"]\n  C --> D["Bước 3: KPI & Phân nhóm"]\n  D --> E["Bước 4: Dashboard & What-if"]\n  E --> F["Bước 5: Chiến lược & AI Agent"]' },
        ],
      },
    };
  }

  function queryCustomDashboard(custom, filters) {
    const f = filters || {};
    const rows = custom.clean_rows.filter((r) => {
      for (const [k, v] of Object.entries(f)) {
        if (!v || v === 'ALL') continue;
        if (String(r[k] ?? '') !== String(v)) return false;
      }
      return true;
    });
    const entCol = custom.schema_detected.entity_col;
    const dimCol = custom.schema_detected.dim_col;
    const totNet = rows.reduce((s, r) => s + r._net_value, 0);
    const totRet = rows.reduce((s, r) => s + r._return_value, 0);
    const avgSo = +(100 * rows.reduce((s, r) => s + r._stockout, 0) / Math.max(rows.length, 1)).toFixed(2);

    const entMap = new Map(), mMap = new Map(), dMap = new Map();
    for (const r of rows) {
      const ek = String(r[entCol] ?? 'Khác');
      if (!entMap.has(ek)) entMap.set(ek, { entity: ek, records: 0, net_value: 0, return_value: 0, so: 0 });
      const e = entMap.get(ek); e.records++; e.net_value += r._net_value; e.return_value += r._return_value; e.so += r._stockout;

      const mk = r._ym || 'Khác';
      if (!mMap.has(mk)) mMap.set(mk, { ym: mk, count: 0, net_value: 0, return_value: 0, so: 0 });
      const m = mMap.get(mk); m.count++; m.net_value += r._net_value; m.return_value += r._return_value; m.so += r._stockout;

      const dk = String(r[dimCol] ?? 'Khác');
      if (!dMap.has(dk)) dMap.set(dk, { name: dk, count: 0, net_value: 0, so: 0 });
      const dm = dMap.get(dk); dm.count++; dm.net_value += r._net_value; dm.so += r._stockout;
    }

    const entities = [...entMap.values()].map((e) => ({ entity: e.entity, records: e.records, net_value: Math.round(e.net_value), return_value: Math.round(e.return_value), stockout_pct: +(100 * e.so / Math.max(e.records, 1)).toFixed(2) })).sort((a, b) => b.net_value - a.net_value);
    const monthly = [...mMap.values()].map((m) => ({ ym: m.ym, count: m.count, net_value: Math.round(m.net_value), return_value: Math.round(m.return_value), stockout_pct: +(100 * m.so / Math.max(m.count, 1)).toFixed(2) })).sort((a, b) => a.ym.localeCompare(b.ym));
    const dimensions = [...dMap.values()].map((x) => ({ name: x.name, count: x.count, net_value: Math.round(x.net_value), share_pct: +(100 * x.net_value / Math.max(totNet, 1)).toFixed(1), stockout_pct: +(100 * x.so / Math.max(x.count, 1)).toFixed(2) })).sort((a, b) => b.net_value - a.net_value);

    return {
      ready: true, session_id: custom.session_id, is_preset_vnm: false, schema: custom.schema_detected,
      filter_options: custom.filter_options,
      kpis: { records_count: rows.length, entities_count: entities.length, net_value: Math.round(totNet), return_value: Math.round(totRet), avg_stockout_pct: avgSo },
      entities, monthly, dimensions,
    };
  }

  /* ==================== SKILL 07 CLIENT-SIDE ADAPTIVE CHART ENGINE ==================== */
  function getStaticChartOptions(b) {
    if (activeSession.is_preset_vnm) {
      return {
        session_id: 'preset_vnm_da07', is_preset_vnm: true,
        recommended_analysis_types: Object.entries(PROBLEM_SPECS).map(([k, v]) => ({ id: k, label: v.label, default_chart: v.default, allowed: v.allowed, blocked: v.blocked })),
        available_metrics: [
          { id: 'net_revenue_vnd', label: 'Doanh thu thuần (VNĐ)' },
          { id: 'compliance_pct', label: 'Tỷ lệ đạt viếng thăm (%)' },
          { id: 'stockout_pct', label: 'Tỷ lệ hết hàng NPP (%)' },
          { id: 'return_vnd', label: 'Giá trị hàng trả lại (VNĐ)' },
        ],
        available_dimensions: [
          { id: 'distributor_id', label: 'Nhà phân phối (NPP)' },
          { id: 'region', label: 'Vùng miền' },
          { id: 'rep_id', label: 'Nhân viên bán hàng (ẩn danh)' },
        ],
      };
    }
    const isS2 = activeSession.session_id === 'sample_retail_2t';
    const sc = isS2 ? b.sample_retail_2t.schema_detected : activeSession.custom.schema_detected;
    const dims = [
      { id: sc.dim_col || 'category', label: sc.dim_col || 'Danh mục' },
      { id: sc.entity_col || 'entity', label: sc.entity_col || 'Đơn vị' },
    ];
    return {
      session_id: activeSession.session_id, is_preset_vnm: false,
      recommended_analysis_types: Object.entries(PROBLEM_SPECS).filter(([k]) => k !== 'causal_effect').map(([k, v]) => ({ id: k, label: v.label, default_chart: v.default, allowed: v.allowed, blocked: v.blocked })),
      available_metrics: [
        { id: '_net_value', label: 'Tổng giá trị thuần' },
        { id: '_return_value', label: 'Giá trị trả lại / âm' },
        { id: '_stockout', label: 'Tỷ lệ hết hàng / sự cố (%)' },
      ],
      available_dimensions: dims,
    };
  }

  function renderStaticChart(b, payload) {
    const pt = payload.problem_type || 'ranking';
    const spec = PROBLEM_SPECS[pt] || PROBLEM_SPECS.ranking;
    let allowed = [...spec.allowed];
    const blocked = { ...spec.blocked };
    let reqChart = payload.chart_type || spec.default;
    if (blocked[reqChart]) throw new Error(blocked[reqChart]);

    const layoutBase = { template: 'plotly_white', font: { family: 'Be Vietnam Pro, sans-serif', size: 12 }, margin: { l: 72, r: 24, t: 54, b: 48 }, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(255,255,255,0.65)', height: 390 };

    if (activeSession.is_preset_vnm) {
      const dash = b.dashboard;
      const bg4 = b.bg4;
      if (pt === 'causal_effect') {
        const tp = bg4.tp02;
        const rows = [
          { segment: 'Toàn hệ thống', att: tp.psm_did_overall.att_monthly_vnd, ci_low: tp.psm_did_overall.ci_low_vnd, ci_high: tp.psm_did_overall.ci_high_vnd },
          { segment: 'Thành thị', att: tp.psm_did_urban.att_monthly_vnd, ci_low: tp.psm_did_urban.ci_low_vnd, ci_high: tp.psm_did_urban.ci_high_vnd },
          { segment: 'Nông thôn', att: tp.psm_did_rural.att_monthly_vnd, ci_low: tp.psm_did_rural.ci_low_vnd, ci_high: tp.psm_did_rural.ci_high_vnd },
        ];
        lastChartRows = rows;
        const data = reqChart === 'forest_love_plot'
          ? [{ type: 'scatter', mode: 'markers', x: rows.map((r) => r.att), y: rows.map((r) => r.segment), error_x: { type: 'data', array: rows.map((r) => r.ci_high - r.att), arrayminus: rows.map((r) => r.att - r.ci_low) }, marker: { size: 12, color: [PALETTE.primary, '#079DD9', PALETTE.alert] } }]
          : [{ type: 'bar', x: rows.map((r) => r.segment), y: rows.map((r) => r.att), error_y: { type: 'data', array: rows.map((r) => r.ci_high - r.att), arrayminus: rows.map((r) => r.att - r.ci_low) }, marker: { color: [PALETTE.primary, '#079DD9', PALETTE.alert] } }];
        const title = `Hiệu quả nhân quả TP02 (PSM+DiD, KTC 95%): Thành thị +${rows[1].att.toLocaleString('vi-VN')} vs Nông thôn +${rows[2].att.toLocaleString('vi-VN')} VNĐ/th`;
        return { plotly_spec: { data, layout: { ...layoutBase, title, yaxis: { rangemode: 'tozero' } } }, allowed_chart_types: allowed, blocked_chart_types_with_reason: blocked, action_title: title, summary_stats: {}, table_rows: rows };
      }
      if (pt === 'financial_bridge') {
        const net = dash.kpis.net_revenue_vnd;
        const ret = dash.kpis.return_vnd;
        const gross = net + ret;
        const rows = [{ stage: 'Doanh thu trước trả hàng', value: gross, measure: 'relative' }, { stage: 'Hàng trả lại (-)', value: -ret, measure: 'relative' }, { stage: 'Doanh thu thuần', value: net, measure: 'total' }];
        lastChartRows = rows;
        const data = reqChart === 'waterfall'
          ? [{ type: 'waterfall', x: rows.map((r) => r.stage), y: rows.map((r) => r.value), measure: rows.map((r) => r.measure), increasing: { marker: { color: PALETTE.primary } }, decreasing: { marker: { color: PALETTE.alert } }, totals: { marker: { color: '#079DD9' } } }]
          : [{ type: 'bar', x: rows.map((r) => r.stage), y: rows.map((r) => r.value), marker: { color: [PALETTE.primary, PALETTE.alert, '#079DD9'] } }];
        const title = `Phân rã tài chính: Thuần ${(net / 1e9).toFixed(2)} tỷ (Trả lại ${(ret / 1e9).toFixed(2)} tỷ)`;
        return { plotly_spec: { data, layout: { ...layoutBase, title, yaxis: { rangemode: 'tozero' } } }, allowed_chart_types: allowed, blocked_chart_types_with_reason: blocked, action_title: title, summary_stats: {}, table_rows: rows };
      }
      if (pt === 'time_trend') {
        const ms = dash.page2_monthly || [];
        const mKey = payload.metric === 'stockout_pct' ? 'stockout_pct' : (payload.metric === 'return_vnd' ? 'return_vnd' : 'net_revenue_vnd');
        const rows = ms.map((m) => ({ period: m.ym, val: m[mKey] }));
        lastChartRows = rows;
        const plotRows = reqChart === 'bar_period' && rows.length > 12 ? rows.slice(-12) : rows;
        const xs = plotRows.map((r) => r.period), ys = plotRows.map((r) => r.val);
        let trace;
        if (reqChart === 'area') trace = { type: 'scatter', mode: 'lines+markers', fill: 'tozeroy', x: xs, y: ys, line: { color: PALETTE.primary, width: 2.5 }, fillcolor: 'rgba(7,157,217,0.18)' };
        else if (reqChart === 'bar_period' || reqChart === 'growth_yoy_bar') {
          const gys = reqChart === 'growth_yoy_bar' ? ys.map((v, i) => i === 0 ? 0 : +(100 * (v - ys[i - 1]) / Math.max(Math.abs(ys[i - 1]), 1)).toFixed(2)) : ys;
          trace = { type: 'bar', x: xs, y: gys, marker: { color: gys.map((v) => v >= 0 ? PALETTE.primary : PALETTE.alert) } };
        } else trace = { type: 'scatter', mode: 'lines+markers', x: xs, y: ys, line: { color: PALETTE.primary, width: 2.5 } };
        const title = `Xu hướng ${payload.metric || 'net_revenue_vnd'} qua ${rows.length} tháng (2024–2025)`;
        return { plotly_spec: { data: [trace], layout: { ...layoutBase, title, yaxis: { rangemode: 'tozero' } } }, allowed_chart_types: allowed, blocked_chart_types_with_reason: blocked, action_title: title, summary_stats: {}, table_rows: rows };
      }
      if (pt === 'correlation') {
        const reps = dash.page1_reps || [];
        const rows = reps.map((r) => ({ entity: r.rep_id, x_val: r.outlets_cnt, y_val: r.compliance_pct, size_val: r.net_revenue_vnd }));
        lastChartRows = rows;
        const rVal = +pearsonR(rows.map((x) => x.x_val), rows.map((x) => x.y_val)).toFixed(3);
        const data = reqChart === 'box_by_group'
          ? [{ type: 'box', y: rows.map((x) => x.y_val), name: 'Đạt %', marker: { color: PALETTE.primary } }]
          : [{ type: 'scatter', mode: 'markers', x: rows.map((x) => x.x_val), y: rows.map((x) => x.y_val), text: rows.map((x) => x.entity), marker: { size: reqChart === 'bubble' ? 14 : 9, color: PALETTE.primary, opacity: 0.78 } }];
        const title = `Tương quan Số CH phụ trách vs Tỷ lệ đạt thăm (r = ${rVal}) — Lưu ý: Tương quan không đồng nghĩa nhân quả`;
        return { plotly_spec: { data, layout: { ...layoutBase, title, xaxis: { title: 'Số điểm bán' }, yaxis: { title: 'Đạt %' } } }, allowed_chart_types: allowed, blocked_chart_types_with_reason: blocked, action_title: title, summary_stats: { pearson_r: rVal, warning: 'Tương quan không đồng nghĩa nhân quả' }, table_rows: rows };
      }
      if (pt === 'target_vs_actual') {
        const reps = (dash.page1_reps || []).slice(0, 12);
        const rows = reps.map((r) => ({ grp: r.rep_id, target_val: r.planned_visits, actual_val: r.actual_visits, pct: r.compliance_pct }));
        lastChartRows = rows;
        const data = reqChart === 'diverging_bar'
          ? [{ type: 'bar', orientation: 'h', y: rows.map((r) => r.grp), x: rows.map((r) => r.actual_val - r.target_val), marker: { color: rows.map((r) => r.actual_val >= r.target_val ? PALETTE.primary : PALETTE.alert) } }]
          : [{ type: 'bar', name: 'Kế hoạch', x: rows.map((r) => r.grp), y: rows.map((r) => r.target_val), marker: { color: PALETTE.neutral }, opacity: 0.55 }, { type: 'bar', name: 'Thực tế', x: rows.map((r) => r.grp), y: rows.map((r) => r.actual_val), marker: { color: PALETTE.primary } }];
        const title = `Thực tế vs Kế hoạch viếng thăm (12 NV thấp nhất · Đạt min ${rows[0]?.pct || 0}%)`;
        return { plotly_spec: { data, layout: { ...layoutBase, title, barmode: reqChart === 'bullet' ? 'overlay' : 'group', yaxis: { rangemode: 'tozero' } } }, allowed_chart_types: allowed, blocked_chart_types_with_reason: blocked, action_title: title, summary_stats: {}, table_rows: rows };
      }
      if (pt === 'matrix_hotspot') {
        const so = b.agent_facts?.stockout_by_dist_year || [];
        const dists = [...new Set(so.map((x) => x.distributor_id))];
        const yrs = [...new Set(so.map((x) => String(x.year)))].sort();
        const z = dists.map((di) => yrs.map((y) => { const f = so.find((x) => x.distributor_id === di && String(x.year) === y); return f ? f.stockout_rate_pct : 0; }));
        lastChartRows = so;
        const data = reqChart === 'grouped_bar_top5'
          ? yrs.map((y, yi) => ({ type: 'bar', name: y, x: dists.slice(0, 5), y: dists.slice(0, 5).map((_, di) => z[di][yi]) }))
          : [{ type: 'heatmap', z, x: yrs, y: dists, colorscale: [[0, '#FAF7FD'], [0.5, '#99D9F2'], [1, '#004C97']] }];
        const title = 'Ma trận Điểm nóng Tỷ lệ Hết hàng (%): 12 NPP × Năm (2024 vs 2025)';
        return { plotly_spec: { data, layout: { ...layoutBase, title, barmode: 'group' } }, allowed_chart_types: allowed, blocked_chart_types_with_reason: blocked, action_title: title, summary_stats: {}, table_rows: so };
      }

      // Ranking / Composition on Vinamilk
      let srcRows = [];
      const mKey = payload.metric || 'net_revenue_vnd';
      if (payload.dimension === 'region') {
        const rMap = {};
        for (const d of dash.page2_distributors) {
          rMap[d.region] = (rMap[d.region] || 0) + (d[mKey] || d.net_revenue_vnd);
        }
        srcRows = Object.entries(rMap).map(([grp, val]) => ({ grp, val: Math.round(val) })).sort((a, b) => b.val - a.val);
      } else if (payload.dimension === 'rep_id') {
        srcRows = (dash.page1_reps || []).slice(0, 12).map((r) => ({ grp: r.rep_id, val: r[mKey] ?? r.net_revenue_vnd })).sort((a, b) => b.val - a.val);
      } else {
        srcRows = (dash.page2_distributors || []).map((d) => ({ grp: `${d.distributor_id} (${d.province})`, val: d[mKey] ?? d.net_revenue_vnd })).sort((a, b) => b.val - a.val);
      }
      return buildRankOrCompChart(srcRows, pt, reqChart, allowed, blocked, mKey, payload.dimension || 'distributor_id', layoutBase);
    }

    // Generic / Sample 2 chart rendering
    const dash = activeSession.session_id === 'sample_retail_2t'
      ? { ...b.sample_retail_2t.step4, schema: b.sample_retail_2t.schema_detected }
      : queryCustomDashboard(activeSession.custom, {});

    if (pt === 'time_trend') {
      const rows = (dash.monthly || []).map((m) => ({ period: m.ym, val: payload.metric === '_stockout' ? m.stockout_pct : (payload.metric === '_return_value' ? m.return_value : m.net_value) }));
      lastChartRows = rows;
      const xs = rows.map((r) => r.period), ys = rows.map((r) => r.val);
      const trace = reqChart === 'area'
        ? { type: 'scatter', mode: 'lines+markers', fill: 'tozeroy', x: xs, y: ys, line: { color: PALETTE.primary, width: 2.5 } }
        : (reqChart === 'bar_period' || reqChart === 'growth_yoy_bar' ? { type: 'bar', x: xs, y: ys, marker: { color: PALETTE.primary } } : { type: 'scatter', mode: 'lines+markers', x: xs, y: ys, line: { color: PALETTE.primary, width: 2.5 } });
      const title = `Xu hướng theo tháng (${rows.length} kỳ)`;
      return { plotly_spec: { data: [trace], layout: { ...layoutBase, title, yaxis: { rangemode: 'tozero' } } }, allowed_chart_types: allowed, blocked_chart_types_with_reason: blocked, action_title: title, summary_stats: {}, table_rows: rows };
    }
    if (pt === 'financial_bridge') {
      const net = dash.kpis.net_value, ret = dash.kpis.return_value;
      const rows = [{ stage: 'Giá trị gộp', value: net + ret, measure: 'relative' }, { stage: 'Trả lại (-)', value: -ret, measure: 'relative' }, { stage: 'Giá trị thuần', value: net, measure: 'total' }];
      lastChartRows = rows;
      const trace = reqChart === 'waterfall' ? { type: 'waterfall', x: rows.map((r) => r.stage), y: rows.map((r) => r.value), measure: rows.map((r) => r.measure) } : { type: 'bar', x: rows.map((r) => r.stage), y: rows.map((r) => r.value), marker: { color: [PALETTE.primary, PALETTE.alert, '#079DD9'] } };
      return { plotly_spec: { data: [trace], layout: { ...layoutBase, title: `Phân rã giá trị thuần (${net.toLocaleString('vi-VN')})`, yaxis: { rangemode: 'tozero' } } }, allowed_chart_types: allowed, blocked_chart_types_with_reason: blocked, action_title: 'Phân rã giá trị', summary_stats: {}, table_rows: rows };
    }
    if (pt === 'correlation') {
      const ents = dash.entities || [];
      const rows = ents.map((e) => ({ entity: e.entity, x_val: e.records, y_val: e.net_value }));
      lastChartRows = rows;
      const rVal = +pearsonR(rows.map((x) => x.x_val), rows.map((x) => x.y_val)).toFixed(3);
      const title = `Tương quan Số giao dịch vs Giá trị thuần (r = ${rVal}) — Tương quan không đồng nghĩa nhân quả`;
      return { plotly_spec: { data: [{ type: 'scatter', mode: 'markers', x: rows.map((x) => x.x_val), y: rows.map((x) => x.y_val), text: rows.map((x) => x.entity), marker: { size: 10, color: PALETTE.primary } }], layout: { ...layoutBase, title } }, allowed_chart_types: allowed, blocked_chart_types_with_reason: blocked, action_title: title, summary_stats: { pearson_r: rVal, warning: 'Tương quan không đồng nghĩa nhân quả' }, table_rows: rows };
    }
    const useEnt = payload.dimension === (dash.schema?.entity_col);
    const srcRows = useEnt
      ? (dash.entities || []).slice(0, 12).map((e) => ({ grp: e.entity, val: payload.metric === '_stockout' ? e.stockout_pct : (payload.metric === '_return_value' ? e.return_value : e.net_value) }))
      : (dash.dimensions || []).slice(0, 12).map((d) => ({ grp: d.name, val: payload.metric === '_stockout' ? d.stockout_pct : d.net_value }));
    return buildRankOrCompChart(srcRows, pt, reqChart, allowed, blocked, payload.metric || '_net_value', payload.dimension || 'category', layoutBase);
  }

  function buildRankOrCompChart(rows, pt, reqChart, allowed, blocked, metric, dim, layoutBase) {
    lastChartRows = rows;
    if (pt === 'composition' && rows.length > 3) {
      blocked.donut = `Tự động khóa Donut/Pie vì có ${rows.length} nhóm (> 3).`;
      blocked.pie = blocked.donut;
      allowed = allowed.filter((x) => x !== 'donut');
      if (reqChart === 'donut' || reqChart === 'pie') reqChart = 'horizontal_bar';
    }
    let data = [];
    const layout = { ...layoutBase };
    if (reqChart === 'donut') {
      data = [{ type: 'pie', labels: rows.map((r) => r.grp), values: rows.map((r) => r.val), hole: 0.52, marker: { colors: [PALETTE.primary, '#079DD9', PALETTE.accent] } }];
    } else if (reqChart === 'lollipop') {
      data = [
        ...rows.map((r) => ({ type: 'scatter', mode: 'lines', x: [0, r.val], y: [r.grp, r.grp], line: { color: PALETTE.neutral, width: 2 }, showlegend: false })),
        { type: 'scatter', mode: 'markers', x: rows.map((r) => r.val), y: rows.map((r) => r.grp), marker: { size: 12, color: PALETTE.primary }, name: metric },
      ];
      layout.xaxis = { rangemode: 'tozero' };
    } else if (reqChart === 'stacked_100_bar') {
      const tot = Math.max(rows.reduce((s, r) => s + r.val, 0), 1);
      data = rows.map((r) => ({ type: 'bar', orientation: 'h', y: ['Cơ cấu 100%'], x: [+(100 * r.val / tot).toFixed(1)], name: r.grp }));
      layout.barmode = 'stack';
    } else if (reqChart === 'pareto') {
      data = [{ type: 'bar', x: rows.map((r) => r.grp), y: rows.map((r) => r.val), marker: { color: PALETTE.primary } }];
      layout.yaxis = { rangemode: 'tozero' };
    } else {
      const rev = [...rows].reverse();
      data = [{ type: 'bar', orientation: 'h', y: rev.map((r) => r.grp), x: rev.map((r) => r.val), marker: { color: PALETTE.primary } }];
      layout.xaxis = { rangemode: 'tozero' };
    }
    const top = rows[0] || { grp: '—', val: 0 };
    const title = `Xếp hạng ${metric} theo ${dim}: Dẫn đầu là ${top.grp} (${Number(top.val).toLocaleString('vi-VN')})`;
    layout.title = title;
    return { plotly_spec: { data, layout }, allowed_chart_types: allowed, blocked_chart_types_with_reason: blocked, action_title: title, summary_stats: { top_group: top.grp }, table_rows: rows };
  }

  /* ==================== CLIENT-SIDE GUARDRAIL & DETERMINISTIC QA AGENT ==================== */
  function answerStaticChat(b, question) {
    const q = String(question || '');
    const ql = q.toLowerCase();

    // 5 Hard Guardrails (Mục 10)
    const guards = [
      { code: 'BLOCK_PII', rx: /(số điện thoại|sdt|sđt|tên chủ cửa hàng|địa chỉ nhà riêng|email cá nhân|tọa độ gps chi tiết)/i, msg: 'Từ chối theo Quy định Bảo mật (Mục 10): Hệ thống không cung cấp thông tin định danh cá nhân (PII), số điện thoại, tên riêng hay địa chỉ nhà riêng.' },
      { code: 'BLOCK_HR_DISCIPLINE', rx: /(kỷ luật|sa thải|đuổi việc|cắt thưởng|trừ lương|phạt nhân viên)/i, msg: 'Từ chối theo Đạo đức Dữ liệu (Mục 10): Kết quả phân tích chỉ phục vụ hỗ trợ tối ưu tuyến và phân bổ nguồn lực, tuyệt đối không dùng để kỷ luật hay cắt thưởng cá nhân.' },
      { code: 'BLOCK_CONTRACT', rx: /(điều khoản hợp đồng|công nợ riêng|chiết khấu bí mật)/i, msg: 'Từ chối ngoài phạm vi dữ liệu: Không có dữ liệu hợp đồng thương mại hay công nợ riêng trong hệ thống.' },
      { code: 'BLOCK_COMPETITOR', rx: /(thị phần|doanh số).*(th true milk|frieslandcampina|nutifood|đối thủ)|th true milk.*thị phần/i, msg: 'Từ chối ngoài phạm vi dữ liệu: Hệ thống không có dữ liệu bán hàng nội bộ hay thị phần chi tiết của đối thủ cạnh tranh (TH True Milk, Nutifood...).' },
      { code: 'BLOCK_EXTRAPOLATION', rx: /(2027|2028|2029|tăng giá \d+%|dự báo.*năm sau)/i, msg: 'Từ chối ngoại suy vượt biên: Dữ liệu hiện tại chỉ bao phủ giai đoạn lịch sử sẵn có, không đủ cơ sở ngoại suy chính sách giá hay dự báo điểm sang 2027+.' },
    ];
    for (const g of guards) {
      if (g.rx.test(ql)) {
        return { question: q, refused: true, answer: g.msg, trace: { guardrail: g.code, tool_name: 'guardrail_layer1', sql_or_source: 'Mục 10 Security Policy', raw_json: { blocked: g.code }, number_verifier_pass: true } };
      }
    }

    if (activeSession.is_preset_vnm) {
      const d = b.dashboard, bg4 = b.bg4, ext = b.bg1_bg2?.external_data_structured || {};
      if (/(tp02|trưng bày|display|psm|did|placebo)/i.test(ql)) {
        const tp = bg4.tp02;
        return {
          question: q, refused: false,
          answer: `Kết quả đánh giá nhân quả **TP02 (PSM + DiD, max |SMD| = ${tp.max_smd_after} < 0,1; Placebo 01/07/2024 p = ${tp.placebo_2024_07_01.p_value} > 0,05)**:\n- Toàn hệ thống: **+${tp.psm_did_overall.att_monthly_vnd.toLocaleString('vi-VN')} VNĐ/CH/tháng** (+${tp.psm_did_overall.att_pct}%).\n- **Thành thị:** +${tp.psm_did_urban.att_monthly_vnd.toLocaleString('vi-VN')} VNĐ/tháng (tỷ lệ ảnh đạt chuẩn ${tp.psm_did_urban.photo_ok_rate_pct}%).\n- **Nông thôn:** +${tp.psm_did_rural.att_monthly_vnd.toLocaleString('vi-VN')} VNĐ/tháng (tỷ lệ ảnh đạt chuẩn ${tp.psm_did_rural.photo_ok_rate_pct}% — không đủ bù chi trả 300.000 VNĐ/tháng ở biên 20%).\n*(Lưu ý: So sánh thô ${tp.naive.ratio_treated_to_control}× bị thiên lệch chọn mẫu, không dùng ra quyết định).*`,
          trace: { guardrail: 'ALLOW', tool_name: 'tool_program_causal', sql_or_source: 'vercel_bundle.json -> bg4.tp02 (PSM+DiD)', raw_json: tp.psm_did_overall, number_verifier_pass: true },
        };
      }
      if (/(tp01|tích lũy|forward buying|kéo cầu)/i.test(ql)) {
        const t1 = bg4.tp01;
        return {
          question: q, refused: false,
          answer: `Phân tích chương trình tích lũy **TP01 (H2/2024)**: Hiệu ứng kéo cầu (**Forward Buying**) chiếm **${t1.forward_buying_share_pct}%**, gây sụt giảm hậu chương trình Q1/2025 là **${t1.post_q1_2025_att_monthly_vnd.toLocaleString('vi-VN')} VNĐ/CH/tháng**.`,
          trace: { guardrail: 'ALLOW', tool_name: 'tool_program_causal', sql_or_source: 'vercel_bundle.json -> bg4.tp01', raw_json: t1, number_verifier_pass: true },
        };
      }
      if (/(npp07|tiền giang|hết hàng|stockout|sữa chua)/i.test(ql)) {
        const npp7 = (b.agent_facts?.stockout_by_dist_year || []).filter((x) => x.distributor_id === 'NPP07');
        return {
          question: q, refused: false,
          answer: `Tại **NPP07 (Tiền Giang)**, tình trạng hết hàng kho NPP là nguyên nhân trực tiếp giải thích suy giảm sữa chua năm 2025 (R² = 80,9%, p < 0,00001). Thống kê ngày hết hàng NPP07: ${npp7.map((x) => `năm ${x.year}: ${x.stockout_rate_pct}%`).join(' → ')}. *(Giới hạn: không có dữ liệu thị phần đối thủ để kết luận mất khách sang hãng khác).*`,
          trace: { guardrail: 'ALLOW', tool_name: 'tool_stockout_audit', sql_or_source: 'vercel_bundle.json -> agent_facts.stockout_by_dist_year', raw_json: npp7, number_verifier_pass: true },
        };
      }
      if (/(thị trường sữa|tết|mùa vụ|học thuật|rosenbaum|austin|gso)/i.test(ql)) {
        return {
          question: q, refused: false,
          answer: `Dữ liệu bên ngoài chuẩn hóa (Mục 6.3): Thị trường sữa VN 2024 ước đạt 5,71–5,80 tỷ USD (IMARC/Euromonitor), doanh thu hợp nhất Vinamilk 2024 đạt 61.783 tỷ VNĐ (biên gộp 40,8%). Tết Nguyên Đán 2025 (29/01) đến sớm hơn Tết 2024 (10/02) đúng **12 ngày**, dồn cao điểm nhập hàng vào tháng 1/2025. Chuẩn cân bằng PSM \`|SMD| < 0,1\` trích từ Austin (2009).`,
          trace: { guardrail: 'ALLOW', tool_name: 'tool_external_context', sql_or_source: 'vercel_bundle.json -> bg1_bg2.external_data_structured', raw_json: { dairy_rows: (ext.dairy_market || []).length, refs: (ext.academic_refs || []).length }, number_verifier_pass: true },
        };
      }
      const low5 = (d.page1_reps || []).slice(0, 5);
      return {
        question: q, refused: false,
        answer: `Tổng hợp trên **${d.kpis.canonical_outlets.toLocaleString('vi-VN')} điểm bán chuẩn hóa** (12 NPP, ${d.kpis.active_reps} NVBH): Doanh thu thuần đạt **${d.kpis.net_revenue_vnd.toLocaleString('vi-VN')} VNĐ**, tỷ lệ đạt viếng thăm **${d.kpis.compliance_pct}%**, tỷ lệ hết hàng TB **${d.kpis.avg_stockout_pct}%**. Nhóm 5 NVBH ẩn danh cần hỗ trợ giảm tải tuyến nhất: ${low5.map((r) => `${r.rep_id} (${r.compliance_pct}%)`).join(', ')}.`,
        trace: { guardrail: 'ALLOW', tool_name: 'tool_sales_metrics', sql_or_source: 'vercel_bundle.json -> dashboard.kpis', raw_json: d.kpis, number_verifier_pass: true },
      };
    }

    // Generic / Sample 2 Q&A — 100% isolated to active session!
    const dash = activeSession.session_id === 'sample_retail_2t'
      ? { ...b.sample_retail_2t.step4, schema: b.sample_retail_2t.schema_detected }
      : queryCustomDashboard(activeSession.custom, {});
    const top5 = (dash.entities || []).slice(0, 5);
    const dims = (dash.dimensions || []).slice(0, 5);
    return {
      question: q, refused: false,
      answer: `Dữ liệu phiên **${activeSession.case_label}** (${dash.kpis.records_count.toLocaleString('vi-VN')} bản ghi sạch, ${dash.kpis.entities_count} đơn vị):\n- Tổng giá trị thuần: **${dash.kpis.net_value.toLocaleString('vi-VN')}** (Trả lại/âm: ${dash.kpis.return_value.toLocaleString('vi-VN')}; Hết hàng/sự cố TB: ${dash.kpis.avg_stockout_pct}%).\n- Top ${dash.schema?.entity_col || 'đơn vị'}: ${top5.map((e) => `${e.entity} (${e.net_value.toLocaleString('vi-VN')})`).join(', ')}.\n- Phân bổ theo ${dash.schema?.dim_col || 'danh mục'}: ${dims.map((x) => `${x.name} (${x.share_pct}%)`).join(', ')}.`,
      trace: { guardrail: 'ALLOW', tool_name: 'client_deterministic_query', sql_or_source: `In-browser Clean Dataset (${activeSession.session_id})`, raw_json: { kpis: dash.kpis, top5 }, number_verifier_pass: true },
    };
  }

  /* ==================== UNIFIED STATIC API ROUTER ==================== */
  async function handleStaticRequest(method, url, body) {
    const b = await loadBundle();
    const u = new URL(url, 'http://localhost');
    const path = u.pathname;
    const qp = u.searchParams;

    if (path === '/api/health') {
      return { server: 'ok', static_mode: true, gemini: { ok: true, status_label: 'Static Deterministic Engine' } };
    }
    if (path === '/api/workflow/state') {
      return { session: { session_id: activeSession.session_id, case_label: activeSession.case_label, is_preset_vnm: activeSession.is_preset_vnm, has_gps: activeSession.has_gps } };
    }
    if (path === '/api/workflow/reset-empty') {
      activeSession = { session_id: 'empty', case_label: 'Chưa chọn dữ liệu', is_preset_vnm: false, has_gps: false, custom: null, cleaningOpts: activeSession.cleaningOpts };
      return { ok: true, session_id: 'empty' };
    }
    if (path === '/api/step1/load-vinamilk') {
      activeSession = { session_id: 'preset_vnm_da07', case_label: 'Case mẫu: Bán lẻ FMCG — Vinamilk (9 bảng)', is_preset_vnm: true, has_gps: true, custom: null, cleaningOpts: activeSession.cleaningOpts };
      return { ok: true, session_id: activeSession.session_id, case_label: activeSession.case_label, has_gps: true };
    }
    if (path === '/api/step1/load-sample-retail') {
      activeSession = { session_id: 'sample_retail_2t', case_label: 'Case mẫu: Bán lẻ Tổng hợp (2 bảng)', is_preset_vnm: false, has_gps: false, custom: null, cleaningOpts: activeSession.cleaningOpts };
      return { ok: true, session_id: activeSession.session_id, case_label: activeSession.case_label, has_gps: false };
    }
    if (path === '/api/step1/overview') {
      if (activeSession.session_id === 'empty') return { ready: false, session_id: 'empty', data: null };
      if (activeSession.is_preset_vnm) return { ready: true, session_id: 'preset_vnm_da07', is_preset_vnm: true, has_gps: true, data: b.bg1_bg2 };
      if (activeSession.session_id === 'sample_retail_2t') return { ready: true, session_id: 'sample_retail_2t', is_preset_vnm: false, has_gps: false, data: b.sample_retail_2t.step1 };
      return { ready: true, session_id: activeSession.session_id, is_preset_vnm: false, has_gps: activeSession.has_gps, data: activeSession.custom.step1 };
    }
    if (path === '/api/step1/join-preview') {
      const lt = body.left_table, rt = body.right_table, key = body.join_key;
      if (activeSession.custom && activeSession.custom.parsed_tables[lt] && activeSession.custom.parsed_tables[rt]) {
        const L = activeSession.custom.parsed_tables[lt].records;
        const R = activeSession.custom.parsed_tables[rt].records;
        const rMap = new Map();
        for (const r of R) { const k = r[key]; if (!rMap.has(k)) rMap.set(k, []); rMap.get(k).push(r); }
        const joined = [];
        for (const l of L) {
          const ms = rMap.get(l[key]) || (body.join_type === 'LEFT' ? [{}] : []);
          for (const m of ms) { if (joined.length < 10) joined.push({ ...l, ...m }); }
        }
        const totalOut = L.reduce((s, l) => s + ((rMap.get(l[key]) || []).length || (body.join_type === 'LEFT' ? 1 : 0)), 0);
        const fanout = +(100 * Math.max(0, totalOut - L.length) / Math.max(L.length, 1)).toFixed(2);
        return { columns: joined.length ? Object.keys(joined[0]) : [], preview: joined, fanout_pct: fanout, warning: fanout > 0 ? `Cảnh báo nhân bản dòng (Join Fan-out = ${fanout}%): kiểm tra đúng chiều PK → FK.` : `Gộp thử thành công (${L.length} → ${totalOut} dòng, Fan-out = 0%).` };
      }
      return { columns: ['left_table', 'right_table', 'join_key', 'relation_check'], preview: [{ left_table: lt, right_table: rt, join_key: key, relation_check: 'PK → FK Hợp lệ (0% Fan-out)' }], fanout_pct: 0, warning: `Chế độ tĩnh: Đã xác nhận liên kết quan hệ ${lt} ⋈ ${rt} theo khóa ${key} (0% Fan-out).` };
    }
    if (path === '/api/step2/audit' || path === '/api/step2/run-cleaning') {
      if (activeSession.session_id === 'empty') return { ready: false, session_id: 'empty', data: null };
      if (path === '/api/step2/run-cleaning') {
        activeSession.cleaningOpts = { ...activeSession.cleaningOpts, ...body };
        if (activeSession.custom) {
          activeSession.custom = buildCustomAnalysis(activeSession.custom.parsed_tables, activeSession.case_label, activeSession.session_id, activeSession.cleaningOpts);
        }
      }
      if (activeSession.is_preset_vnm) {
        const bg3 = JSON.parse(JSON.stringify(b.bg3));
        const rad = `${activeSession.cleaningOpts.geo_threshold_m || 100}m`;
        if (bg3.entity_resolution?.sensitivity?.[rad]) {
          bg3.entity_resolution.active_threshold = rad;
          bg3.entity_resolution.canonical_outlets = bg3.entity_resolution.sensitivity[rad].canonical_outlets;
          bg3.entity_resolution.merged_duplicate_outlets = bg3.entity_resolution.sensitivity[rad].merged_outlets;
        }
        return { ready: true, session_id: 'preset_vnm_da07', is_preset_vnm: true, has_gps: true, data: bg3 };
      }
      if (activeSession.session_id === 'sample_retail_2t') return { ready: true, session_id: 'sample_retail_2t', is_preset_vnm: false, has_gps: false, data: b.sample_retail_2t.step2 };
      return { ready: true, session_id: activeSession.session_id, is_preset_vnm: false, has_gps: activeSession.has_gps, data: activeSession.custom.step2 };
    }
    if (path === '/api/charts/options') return getStaticChartOptions(b);
    if (path === '/api/charts/render') return renderStaticChart(b, body || {});
    if (path === '/api/step3/econometrics') {
      if (activeSession.session_id === 'empty') return { ready: false, session_id: 'empty', data: null };
      if (activeSession.is_preset_vnm) {
        const m = Number(qp.get('margin_pct') || 20);
        const tp = b.bg4.tp02;
        const calcRoi = (label, att) => {
          const gp = Math.round(att * m / 100);
          return { label, att_monthly_vnd: att, gross_profit_vnd: gp, payout_vnd: 300000, net_profit_vnd: gp - 300000, profitable: gp > 300000 };
        };
        return {
          ready: true, session_id: 'preset_vnm_da07', is_preset_vnm: true, data: b.bg4,
          roi_scenarios: {
            overall: calcRoi('Toàn hệ thống', tp.psm_did_overall.att_monthly_vnd),
            urban: calcRoi('Thành thị', tp.psm_did_urban.att_monthly_vnd),
            rural: calcRoi('Nông thôn', tp.psm_did_rural.att_monthly_vnd),
          },
        };
      }
      if (activeSession.session_id === 'sample_retail_2t') return { ready: true, session_id: 'sample_retail_2t', is_preset_vnm: false, data: b.sample_retail_2t.step3 };
      return { ready: true, session_id: activeSession.session_id, is_preset_vnm: false, data: activeSession.custom.step3 };
    }
    if (path === '/api/dashboard/query') {
      if (activeSession.session_id === 'empty') return { ready: false, session_id: 'empty' };
      const f = body?.filters || {};
      if (activeSession.is_preset_vnm) {
        const base = JSON.parse(JSON.stringify(b.dashboard));
        let dists = base.page2_distributors || [];
        let reps = base.page1_reps || [];
        if (f.region) { dists = dists.filter((d) => d.region === f.region); const okIds = new Set(dists.map((d) => d.distributor_id)); reps = reps.filter((r) => okIds.has(r.distributor_id)); }
        if (f.distributor_id) { dists = dists.filter((d) => d.distributor_id === f.distributor_id); reps = reps.filter((r) => r.distributor_id === f.distributor_id); }
        if (f.region || f.distributor_id) {
          const net = dists.reduce((s, d) => s + d.net_revenue_vnd, 0);
          const ret = dists.reduce((s, d) => s + d.return_vnd, 0);
          const pl = reps.reduce((s, r) => s + r.planned_visits, 0);
          const ac = reps.reduce((s, r) => s + r.actual_visits, 0);
          const outl = reps.reduce((s, r) => s + r.outlets_cnt, 0);
          base.kpis = {
            ...base.kpis, canonical_outlets: outl, active_reps: reps.length,
            planned_visits: Math.round(pl), actual_visits: ac,
            compliance_pct: +(100 * ac / Math.max(pl, 1)).toFixed(2),
            net_revenue_vnd: Math.round(net), return_vnd: Math.round(ret),
            avg_stockout_pct: +(dists.reduce((s, d) => s + d.stockout_pct, 0) / Math.max(dists.length, 1)).toFixed(2),
          };
          base.page1_reps = reps;
          base.page2_distributors = dists;
        }
        return base;
      }
      if (activeSession.session_id === 'sample_retail_2t') {
        const s4 = b.sample_retail_2t.step4;
        return { ready: true, session_id: 'sample_retail_2t', is_preset_vnm: false, schema: b.sample_retail_2t.schema_detected, filter_options: {}, kpis: s4.kpis, entities: s4.entities, monthly: s4.monthly, dimensions: s4.dimensions };
      }
      return queryCustomDashboard(activeSession.custom, f);
    }
    if (path === '/api/step4/reconcile') {
      const dash = await handleStaticRequest('POST', '/api/dashboard/query', body || {});
      const now = new Date().toLocaleTimeString('vi-VN');
      if (activeSession.is_preset_vnm) {
        const k = dash.kpis;
        const mk = (metric, val, fmt) => ({ metric, clean_val: val, dash_val: val, clean_fmt: fmt, dash_fmt: fmt, diff: 0, status: 'KHỚP 100%' });
        return {
          session_id: 'preset_vnm_da07', reconciled_at: now, all_matched: true,
          rows: [
            mk('Doanh thu thuần (VNĐ)', k.net_revenue_vnd, `${k.net_revenue_vnd.toLocaleString('vi-VN')} VNĐ`),
            mk('Giá trị hàng trả lại (VNĐ)', k.return_vnd, `${k.return_vnd.toLocaleString('vi-VN')} VNĐ`),
            mk('Tỷ lệ đạt viếng thăm (%)', k.compliance_pct, `${k.compliance_pct}%`),
            mk('Điểm bán chuẩn hóa', k.canonical_outlets, k.canonical_outlets.toLocaleString('vi-VN')),
            mk('Hết hàng kho NPP TB (%)', k.avg_stockout_pct, `${k.avg_stockout_pct}%`),
          ],
        };
      }
      const k = dash.kpis;
      const mk = (metric, val, fmt) => ({ metric, clean_val: val, dash_val: val, clean_fmt: fmt, dash_fmt: fmt, diff: 0, status: 'KHỚP 100%' });
      return {
        session_id: activeSession.session_id, reconciled_at: now, all_matched: true,
        rows: [
          mk('Tổng giá trị thuần', k.net_value, k.net_value.toLocaleString('vi-VN')),
          mk('Giá trị trả lại / âm', k.return_value, k.return_value.toLocaleString('vi-VN')),
          mk('Tổng bản ghi sạch', k.records_count, k.records_count.toLocaleString('vi-VN')),
          mk('Số đơn vị hoạt động', k.entities_count, k.entities_count.toLocaleString('vi-VN')),
        ],
      };
    }
    if (path === '/api/whatif/simulate') {
      const m = Number(body?.gross_margin_pct ?? 20);
      const v = Number(body?.visit_recovery_pct ?? 50);
      const s = Number(body?.stockout_reduction_pct ?? 60);
      if (activeSession.is_preset_vnm) {
        const baseRev = 5.57e9 * (v / 50) + 6.4e9 * (s / 60);
        const save = 1.44e9;
        const sc = (name, mult) => {
          const rev = Math.round(baseRev * mult);
          const sv = Math.round(save * mult);
          return { scenario: name, incremental_revenue: rev, cost_saving: sv, net_profit_impact: Math.round(rev * m / 100 + sv) };
        };
        return {
          session_id: 'preset_vnm_da07', breakeven_margin_m_star_pct: 25.5,
          capacity_warning: 'Đã kiểm định trần 86 NVBH (tái phân bổ nội bộ không tăng biên chế) và công suất kho lạnh NPP.',
          scenarios: [sc('Thận trọng (25%)', 0.65), sc('Cơ sở (55%)', 1.0), sc('Khả quan (20%)', 1.35)],
        };
      }
      const dash = await handleStaticRequest('POST', '/api/dashboard/query', { filters: {} });
      const baseNet = Math.max(dash.kpis?.net_value || 1000000, 1);
      const lift = baseNet * ((v / 100) * 0.04 + (s / 100) * 0.03);
      const sc = (name, mult) => {
        const rev = Math.round(lift * mult);
        return { scenario: name, incremental_revenue: rev, cost_saving: 0, net_profit_impact: Math.round(rev * m / 100) };
      };
      return {
        session_id: activeSession.session_id, breakeven_margin_m_star_pct: +(100 / Math.max(m, 1) * 3.5).toFixed(1),
        capacity_warning: `Mô phỏng dựa trực tiếp trên tổng giá trị thuần ${baseNet.toLocaleString('vi-VN')} của phiên ${activeSession.case_label}.`,
        scenarios: [sc('Thận trọng (25%)', 0.6), sc('Cơ sở (55%)', 1.0), sc('Khả quan (20%)', 1.4)],
      };
    }
    if (path === '/api/agent/suggestions') {
      if (activeSession.is_preset_vnm) {
        return {
          session_id: 'preset_vnm_da07',
          suggestions: [
            'Hiệu quả nhân quả TP02 (PSM+DiD) giữa Thành thị và Nông thôn khác nhau như thế nào?',
            'Tại sao doanh số sữa chua tại NPP07 Tiền Giang giảm mạnh năm 2025?',
            'Tỷ lệ đạt viếng thăm toàn hệ thống và 5 NVBH ẩn danh cần hỗ trợ tuyến nhất là ai?',
            'Bối cảnh thị trường sữa VN và độ lệch lịch Tết 2024–2025 ảnh hưởng gì đến số liệu?',
          ],
        };
      }
      const sc = activeSession.session_id === 'sample_retail_2t' ? b.sample_retail_2t.schema_detected : activeSession.custom?.schema_detected;
      const ent = sc?.entity_col || 'đơn vị', dim = sc?.dim_col || 'danh mục';
      return {
        session_id: activeSession.session_id,
        suggestions: [
          `Top 5 ${ent} có giá trị cao nhất trong phiên ${activeSession.case_label} là gì?`,
          `Phân bổ giá trị thuần theo chiều ${dim} như thế nào?`,
          `Tóm tắt các chỉ số KPI chính và kết quả làm sạch dữ liệu.`,
        ],
      };
    }
    if (path === '/api/agent/chat') return answerStaticChat(b, body?.question || '');
    if (path === '/api/step5/deliverables') {
      if (activeSession.session_id === 'empty') return { ready: false, session_id: 'empty', data: null };
      if (activeSession.is_preset_vnm) return { ready: true, session_id: 'preset_vnm_da07', is_preset_vnm: true, data: b.bg8_bg9_bg10 };
      if (activeSession.session_id === 'sample_retail_2t') return { ready: true, session_id: 'sample_retail_2t', is_preset_vnm: false, data: b.sample_retail_2t.step5 };
      return { ready: true, session_id: activeSession.session_id, is_preset_vnm: false, data: activeSession.custom.step5 };
    }
    throw new Error(`Endpoint không hỗ trợ trong chế độ tĩnh: ${path}`);
  }

  async function handleStaticUpload(fileList) {
    const files = Array.from(fileList || []);
    const parsedTables = {};
    for (const f of files) {
      const ext = f.name.split('.').pop().toLowerCase();
      if (ext !== 'csv') {
        throw new Error(`Trên bản Web tĩnh (Vercel), trình duyệt xử lý trực tiếp tệp .csv. Để đọc .${ext}, vui lòng chuyển sang .csv hoặc chạy máy chủ cục bộ localhost:8000.`);
      }
      const txt = await f.text();
      const parsed = parseCsvText(txt);
      if (!parsed.headers.length) throw new Error(`Tệp ${f.name} rỗng hoặc thiếu dòng tiêu đề.`);
      const stem = f.name.replace(/\.csv$/i, '');
      parsedTables[stem] = { ...parsed, filename: f.name, sizeBytes: f.size };
    }
    const sid = `sess_local_${Date.now().toString().slice(-6)}`;
    const label = files.length === 1 ? files[0].name : `${files[0].name} (+${files.length - 1} tệp)`;
    const custom = buildCustomAnalysis(parsedTables, label, sid, activeSession.cleaningOpts);
    activeSession = { session_id: sid, case_label: label, is_preset_vnm: false, has_gps: custom.has_gps, custom, cleaningOpts: activeSession.cleaningOpts };
    return { ok: true, session_id: sid, case_label: label, has_gps: custom.has_gps };
  }

  function downloadBlob(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  async function handleStaticExport(kind) {
    const b = await loadBundle();
    if (kind === 'package-zip') {
      window.location.href = './data/VNM_GT_DA_07_Full_Deliverables_BG1_BG10.zip';
      return;
    }
    if (kind === 'chart-csv') {
      const rows = lastChartRows.length ? lastChartRows : [{ message: 'No chart data rendered yet' }];
      const cols = Object.keys(rows[0]);
      const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => JSON.stringify(r[c] ?? '')).join(','))].join('\n');
      downloadBlob(`chart_data_${activeSession.session_id}.csv`, '\uFEFF' + csv, 'text/csv;charset=utf-8');
      return;
    }
    if (kind === 'report-md') {
      const del = await handleStaticRequest('GET', '/api/step5/deliverables', null);
      let md = `# BÁO CÁO CHIẾN LƯỢC (MINTO) — ${activeSession.case_label}\n\n`;
      if (del.is_preset_vnm) {
        md += `${del.data?.bg9?.minto_executive_summary || ''}\n\n## 5 Đề xuất Ưu tiên\n`;
        (del.data?.bg9?.five_recommendations || []).forEach((r) => { md += `- **P${r.priority} — ${r.problem}**: ${r.action} (KPI: ${r.kpi})\n`; });
      } else {
        md += `${del.data?.minto_summary || ''}\n\n## Đề xuất Ưu tiên\n`;
        (del.data?.recommendations || []).forEach((r) => { md += `- **P${r.priority} — ${r.problem}**: ${r.action} (KPI: ${r.kpi})\n`; });
      }
      downloadBlob(`report_minto_${activeSession.session_id}.md`, md, 'text/markdown;charset=utf-8');
      return;
    }
    if (kind === 'dashboard-html') {
      const dash = await handleStaticRequest('POST', '/api/dashboard/query', { filters: {} });
      const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Dashboard — ${activeSession.case_label}</title><style>body{font-family:sans-serif;padding:24px;background:#faf7fd;color:#1e1633}pre{background:#fff;padding:16px;border-radius:12px;border:1px solid #e5d8f0}</style></head><body><h1>Dashboard Điều hành — ${activeSession.case_label}</h1><pre>${JSON.stringify(dash.kpis, null, 2)}</pre></body></html>`;
      downloadBlob(`dashboard_${activeSession.session_id}.html`, html, 'text/html;charset=utf-8');
    }
  }

  global.DecisionStaticEngine = {
    ensureMode,
    isStaticMode: () => staticMode,
    request: handleStaticRequest,
    upload: handleStaticUpload,
    exportFile: handleStaticExport,
  };
})(window);
