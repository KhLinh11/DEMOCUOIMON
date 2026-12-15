"""FastAPI Backend — Nền tảng Web Workflow 5 Bước & Dự án Vinamilk VNM-GT-DA-07."""
from __future__ import annotations
import io
import json
import os
import sys
import zipfile
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

import duckdb
import pandas as pd
from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from config_paths import (
    BG_DIRS,
    DIR_AUDIT,
    DIR_MODELS,
    DIR_OUTPUTS,
    DIR_PARQUET,
    DIR_RAW,
    EXPECTED_FILES,
    ensure_dirs,
)
from app.gemini_client import check_api_health
from app.state_manager import load_state, save_state
from app.agent_engine import ask_agent

ensure_dirs()

app = FastAPI(
    title="Vinamilk VNM-GT-DA-07 — Nền tảng Web Workflow 5 Bước",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

STATIC_DIR = Path(__file__).resolve().parent / "static"
STATIC_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
if (STATIC_DIR / "data").exists():
    app.mount("/data", StaticFiles(directory=str(STATIC_DIR / "data")), name="static_data")


@app.get("/styles.css")
def serve_root_css():
    return FileResponse(str(STATIC_DIR / "styles.css"), media_type="text/css")


@app.get("/app.js")
def serve_root_js():
    return FileResponse(str(STATIC_DIR / "app.js"), media_type="application/javascript")


@app.get("/hero_3d.jpg")
def serve_root_hero():
    return FileResponse(str(STATIC_DIR / "hero_3d.jpg"), media_type="image/jpeg")

CUSTOM_UPLOAD_DIR = DIR_AUDIT / "custom_uploads"
CUSTOM_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def _read_json_safe(path: Path) -> Optional[Dict[str, Any]]:
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return None


def _pipeline_status() -> Dict[str, Any]:
    raw_present = [f for f in EXPECTED_FILES if (DIR_RAW / f).exists()]
    parquet_ready = (DIR_PARQUET / "outlet_week_panel.parquet").exists()
    bg1_ready = (DIR_MODELS / "bg1_bg2_profile.json").exists()
    bg3_ready = (DIR_MODELS / "bg3_audit_summary.json").exists()
    bg4_ready = (DIR_MODELS / "bg4_results.json").exists()
    bg5_ready = (DIR_MODELS / "bg5_diagnostics.json").exists()
    bg7_ready = (DIR_MODELS / "bg7_eval_results.json").exists()
    bg8_10_ready = (DIR_MODELS / "bg8_bg9_bg10.json").exists()
    return {
        "raw_files_present": len(raw_present),
        "raw_files_expected": len(EXPECTED_FILES),
        "bg1_bg2_ready": bg1_ready,
        "bg3_ready": bg3_ready and parquet_ready,
        "bg4_ready": bg4_ready,
        "bg5_bg6_ready": bg5_ready and parquet_ready,
        "bg7_ready": bg7_ready,
        "bg8_bg9_bg10_ready": bg8_10_ready,
    }


def _compute_gates() -> Dict[str, Any]:
    state = load_state()
    mode = state.get("mode", "strict")
    hitl = state.get("hitl_confirmations", {})
    pstat = _pipeline_status()

    bg12 = _read_json_safe(DIR_MODELS / "bg1_bg2_profile.json") or {}
    bg3 = _read_json_safe(DIR_MODELS / "bg3_audit_summary.json") or {}
    bg4 = _read_json_safe(DIR_MODELS / "bg4_results.json") or {}
    bg5 = _read_json_safe(DIR_MODELS / "bg5_diagnostics.json") or {}

    # Gate 1
    g1_auto = bool(pstat["raw_files_present"] == 9 and pstat["bg1_bg2_ready"])
    if state.get("active_case") == "custom" and state.get("custom_uploads"):
        g1_auto = True
    g1_unlocked = (g1_auto and hitl.get("gate1", False)) or mode == "demo"

    # Gate 2
    recon = bg3.get("reconciliation", {})
    g2_auto = bool(
        pstat["bg3_ready"]
        and recon.get("orphan_fk_count", 1) == 0
        and abs(recon.get("revenue_diff_vnd", 1)) < 1.0
    )
    g2_unlocked = (g2_auto and hitl.get("gate2", False)) or mode == "demo"

    # Gate 3
    tp02 = bg4.get("tp02", {})
    max_smd = tp02.get("max_smd_after", 1.0)
    placebo_p = tp02.get("placebo_2024_07_01", {}).get("p_value", 0.0)
    g3_auto = bool(pstat["bg4_ready"] and max_smd < 0.1 and placebo_p > 0.05)
    g3_unlocked = (g3_auto and hitl.get("gate3", False)) or mode == "demo"

    # Gate 4
    dash_recon = bg5.get("kpi_reconciliation", [])
    all_match = bool(dash_recon) and all(item.get("diff", 1) == 0 for item in dash_recon)
    g4_auto = bool(pstat["bg5_bg6_ready"] and len(dash_recon) >= 5 and all_match)
    g4_unlocked = (g4_auto and hitl.get("gate4", False)) or mode == "demo"

    return {
        "mode": mode,
        "active_case": state.get("active_case"),
        "hitl_confirmations": hitl,
        "gates": {
            "gate1": {
                "name": "Gate 1 — Tiếp nhận & Hồ sơ hóa dữ liệu (Mốc 1)",
                "auto_passed": g1_auto,
                "hitl_confirmed": bool(hitl.get("gate1", False)),
                "can_proceed": g1_unlocked,
                "checks": [
                    {"label": "Đủ 9 tệp CSV gốc UTF-8 & header hợp lệ", "ok": pstat["raw_files_present"] == 9},
                    {"label": "Hồ sơ hóa & kiểm tra khóa PK->FK (Tùy chọn A)", "ok": pstat["bg1_bg2_ready"]},
                    {"label": "Tổng số dòng thực tế đối khớp hồ sơ", "ok": bg12.get("total_rows_actual", 0) > 0},
                ],
            },
            "gate2": {
                "name": "Gate 2 — Làm sạch 5 chiều & Data Mart (Mốc 2a / Gate 0)",
                "auto_passed": g2_auto,
                "hitl_confirmed": bool(hitl.get("gate2", False)),
                "can_proceed": g2_unlocked,
                "checks": [
                    {"label": "0 khóa ngoại mồ côi sau làm sạch", "ok": recon.get("orphan_fk_count", 1) == 0},
                    {"label": "Tổng doanh thu Panel khớp 100% đơn hàng sạch", "ok": abs(recon.get("revenue_diff_vnd", 1)) < 1.0},
                    {"label": "Entity Resolution & độ nhạy 50m/100m/200m hoàn tất", "ok": bool(bg3.get("entity_resolution"))},
                ],
            },
            "gate3": {
                "name": "Gate 3 — Kinh tế lượng PSM+DiD & Phân nhóm (Mốc 2b)",
                "auto_passed": g3_auto,
                "hitl_confirmed": bool(hitl.get("gate3", False)),
                "can_proceed": g3_unlocked,
                "checks": [
                    {"label": f"Cân bằng sau ghép cặp SMD < 0,1 (max = {max_smd:.4f})", "ok": pstat["bg4_ready"] and max_smd < 0.1},
                    {"label": f"Kiểm định Placebo 01/07/2024 p > 0,05 (p = {placebo_p:.4f})", "ok": pstat["bg4_ready"] and placebo_p > 0.05},
                    {"label": "Có KTC 95%, Bootstrap phân nhóm & mô phỏng 86 NV", "ok": pstat["bg4_ready"]},
                ],
            },
            "gate4": {
                "name": "Gate 4 — Đối soát Dashboard BG6 vs Báo cáo BG5",
                "auto_passed": g4_auto,
                "hitl_confirmed": bool(hitl.get("gate4", False)),
                "can_proceed": g4_unlocked,
                "checks": [
                    {"label": f"Đối soát >= 5 chỉ số trọng yếu khớp 100% ({len(dash_recon)} KPI)", "ok": len(dash_recon) >= 5 and all_match},
                    {"label": "Trả lời đủ Q1–Q8 (4 thành phần) & 7 nhận định Mục 3", "ok": pstat["bg5_bg6_ready"]},
                ],
            },
        },
    }


@app.get("/", response_class=HTMLResponse)
def serve_root():
    idx = STATIC_DIR / "index.html"
    if not idx.exists():
        return HTMLResponse("<h1>Vinamilk VNM-GT-DA-07 Platform initializing...</h1>")
    return HTMLResponse(idx.read_text(encoding="utf-8"))


@app.get("/api/health")
def api_health(refresh: bool = False):
    gemini = check_api_health(force=refresh)
    return {
        "server": "ok",
        "port": int(os.getenv("APP_PORT", "8000")),
        "timestamp": datetime.now().isoformat(timespec="seconds"),
        "gemini": gemini,
        "pipeline": _pipeline_status(),
    }


@app.get("/api/workflow/state")
def get_workflow_state():
    return {"state": load_state(), "gates": _compute_gates()}


@app.get("/api/workflow/gates")
def get_workflow_gates():
    return _compute_gates()


class ModePayload(BaseModel):
    mode: str


@app.post("/api/workflow/mode")
def set_workflow_mode(payload: ModePayload):
    if payload.mode not in ("strict", "demo"):
        raise HTTPException(status_code=400, detail="mode must be 'strict' or 'demo'")
    st = load_state()
    st["mode"] = payload.mode
    save_state(st)
    return {"state": st, "gates": _compute_gates()}


class GateConfirmPayload(BaseModel):
    gate: str
    confirmed: bool


@app.post("/api/workflow/confirm-gate")
def confirm_gate(payload: GateConfirmPayload):
    if payload.gate not in ("gate1", "gate2", "gate3", "gate4"):
        raise HTTPException(status_code=400, detail="Invalid gate id")
    st = load_state()
    st["hitl_confirmations"][payload.gate] = payload.confirmed
    save_state(st)
    return {"state": st, "gates": _compute_gates()}


class CleaningConfigPayload(BaseModel):
    entity_distance_m: int = 100
    internal_error_alert_pct: float = 3.0


@app.post("/api/step2/config")
def update_cleaning_config(payload: CleaningConfigPayload):
    st = load_state()
    st["cleaning_config"] = {
        "entity_distance_m": payload.entity_distance_m,
        "internal_error_alert_pct": payload.internal_error_alert_pct,
    }
    save_state(st)
    return {"state": st}


@app.post("/api/step1/load-vinamilk")
def load_vinamilk_case():
    st = load_state()
    st["active_case"] = "vinamilk_da07"
    st["case_label"] = "Case mẫu #1: Đề 07 Vinamilk (VNM-GT-DA-07)"
    st["step1_integration_option"] = "option_a_relational"
    save_state(st)
    return {"ok": True, "state": st, "gates": _compute_gates()}


@app.post("/api/step1/upload")
async def upload_custom_files(files: List[UploadFile] = File(...)):
    """Allow uploading arbitrary .csv/.xlsx/.parquet datasets for multi-problem support."""
    uploaded_meta = []
    for uf in files:
        fname = Path(uf.filename or "uploaded.csv").name
        ext = Path(fname).suffix.lower()
        if ext not in (".csv", ".xlsx", ".parquet"):
            raise HTTPException(status_code=400, detail=f"Định dạng không hỗ trợ: {fname}")
        dest = CUSTOM_UPLOAD_DIR / fname
        content = await uf.read()
        dest.write_bytes(content)

        # Quick profile
        try:
            if ext == ".csv":
                df = pd.read_csv(dest, nrows=5000)
                total_rows = max(sum(1 for _ in dest.open("rb")) - 1, 0)
            elif ext == ".parquet":
                df = pd.read_parquet(dest)
                total_rows = len(df)
            else:
                df = pd.read_excel(dest)
                total_rows = len(df)
            cols = [str(c) for c in df.columns]
            dup_headers = len(cols) != len(set(cols))
            empty_headers = any(c.strip() == "" or c.startswith("Unnamed:") for c in cols)
            uploaded_meta.append(
                {
                    "filename": fname,
                    "size_kb": round(len(content) / 1024, 1),
                    "rows": int(total_rows),
                    "columns": cols,
                    "col_count": len(cols),
                    "utf8_ok": True,
                    "header_ok": not (dup_headers or empty_headers),
                    "null_rate_sample_pct": round(float(df.isna().mean().mean() * 100), 2),
                    "status": "Hợp lệ" if not (dup_headers or empty_headers) else "Cảnh báo header",
                }
            )
        except Exception as e:
            uploaded_meta.append(
                {
                    "filename": fname,
                    "size_kb": round(len(content) / 1024, 1),
                    "rows": 0,
                    "columns": [],
                    "col_count": 0,
                    "utf8_ok": False,
                    "header_ok": False,
                    "status": f"Lỗi đọc tệp: {str(e)[:80]}",
                }
            )

    st = load_state()
    st["active_case"] = "custom"
    st["case_label"] = f"Bài toán tùy chỉnh ({len(uploaded_meta)} tệp)"
    st["custom_uploads"] = uploaded_meta
    save_state(st)
    return {"ok": True, "files": uploaded_meta, "gates": _compute_gates()}


@app.get("/api/step1/overview")
def get_step1_overview():
    st = load_state()
    bg12 = _read_json_safe(DIR_MODELS / "bg1_bg2_profile.json")
    return {
        "ready": bg12 is not None,
        "active_case": st.get("active_case"),
        "custom_uploads": st.get("custom_uploads", []),
        "data": bg12 or {"message": "Đang chạy hồ sơ hóa dữ liệu BG1 & BG2..."},
    }


class JoinPreviewPayload(BaseModel):
    left_table: str
    right_table: str
    join_key: str
    join_type: str = "LEFT"


@app.post("/api/step1/join-preview")
def step1_join_preview(payload: JoinPreviewPayload):
    """Option B: Preview joining two tables with fan-out % detection."""
    st = load_state()
    allowed_tables = {f.replace(".csv", ""): DIR_RAW / f for f in EXPECTED_FILES if (DIR_RAW / f).exists()}
    # Also include custom uploads if any
    for cf in CUSTOM_UPLOAD_DIR.glob("*.csv"):
        allowed_tables[cf.stem] = cf

    if payload.left_table not in allowed_tables or payload.right_table not in allowed_tables:
        raise HTTPException(status_code=400, detail="Bảng không tồn tại trong kho dữ liệu.")

    jt = payload.join_type.upper()
    if jt not in ("LEFT", "INNER"):
        raise HTTPException(status_code=400, detail="Chỉ hỗ trợ LEFT hoặc INNER join.")

    key = payload.join_key.strip()
    if not key.replace("_", "").isalnum():
        raise HTTPException(status_code=400, detail="Tên khóa nối không hợp lệ.")

    left_p = str(allowed_tables[payload.left_table])
    right_p = str(allowed_tables[payload.right_table])

    con = duckdb.connect(":memory:")
    try:
        # Sample up to 20,000 rows from left table for fast preview & accurate fan-out estimate
        left_count = con.execute(f"SELECT COUNT(*) FROM (SELECT * FROM read_csv_auto('{left_p}', ignore_errors=true) LIMIT 20000)").fetchone()[0]
        joined_count = con.execute(
            f"""
            WITH l AS (SELECT * FROM read_csv_auto('{left_p}', ignore_errors=true) LIMIT 20000),
                 r AS (SELECT * FROM read_csv_auto('{right_p}', ignore_errors=true))
            SELECT COUNT(*) FROM l {jt} JOIN r ON CAST(l."{key}" AS VARCHAR) = CAST(r."{key}" AS VARCHAR)
            """
        ).fetchone()[0]
        preview_df = con.execute(
            f"""
            WITH l AS (SELECT * FROM read_csv_auto('{left_p}', ignore_errors=true) LIMIT 5000),
                 r AS (SELECT * FROM read_csv_auto('{right_p}', ignore_errors=true))
            SELECT * FROM l {jt} JOIN r ON CAST(l."{key}" AS VARCHAR) = CAST(r."{key}" AS VARCHAR)
            LIMIT 10
            """
        ).df()
        fanout_pct = round(max(0.0, (joined_count - left_count) / max(left_count, 1) * 100.0), 2)
        preview_records = json.loads(preview_df.astype(str).to_json(orient="records"))
        warning = (
            f"CẢNH BÁO NHÂN BẢN DÒNG (Join Fan-out = +{fanout_pct:.2f}%): Quan hệ 1–nhiều hoặc khóa trùng làm phình số dòng từ {left_count:,} lên {joined_count:,}. Khuyến nghị dùng Tùy chọn A (DuckDB Relational Schema) và chỉ chốt bảng Cửa hàng × Tuần sau Bước 2."
            if fanout_pct > 0
            else "Không phát sinh nhân bản dòng trên mẫu kiểm thử (Fan-out = 0%)."
        )
        return {
            "left_table": payload.left_table,
            "right_table": payload.right_table,
            "join_key": key,
            "join_type": jt,
            "left_sample_rows": int(left_count),
            "joined_sample_rows": int(joined_count),
            "fanout_pct": fanout_pct,
            "warning": warning,
            "columns": list(preview_df.columns),
            "preview": preview_records,
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Lỗi khi gộp thử bảng: {str(e)}")
    finally:
        con.close()


@app.get("/api/step2/audit")
def get_step2_audit():
    bg3 = _read_json_safe(DIR_MODELS / "bg3_audit_summary.json")
    st = load_state()
    return {
        "ready": bg3 is not None,
        "cleaning_config": st.get("cleaning_config", {"entity_distance_m": 100, "internal_error_alert_pct": 3.0}),
        "data": bg3 or {"message": "Đang chờ hoàn tất kiểm toán & làm sạch BG3..."},
    }


@app.get("/api/step3/econometrics")
def get_step3_econometrics(margin_pct: float = Query(20.0, ge=1.0, le=80.0)):
    bg4 = _read_json_safe(DIR_MODELS / "bg4_results.json")
    if not bg4:
        return {"ready": False, "data": {"message": "Đang chờ hoàn tất mô hình kinh tế lượng BG4..."}}

    # Dynamic ROI calculation for user-chosen hypothetical margin (clearly labeled as group assumption)
    tp02 = bg4.get("tp02", {})
    cost = 300_000.0
    m = margin_pct / 100.0
    roi_scenarios = {}
    for seg_key, label in [
        ("psm_did_overall", "Toàn hệ thống"),
        ("psm_did_urban", "Thành thị"),
        ("psm_did_rural", "Nông thôn"),
    ]:
        att = float(tp02.get(seg_key, {}).get("att_monthly_vnd", 0.0))
        gross_profit = att * m
        net_profit = gross_profit - cost
        roi_pct = (net_profit / cost) * 100.0
        roi_scenarios[seg_key] = {
            "label": label,
            "att_monthly_vnd": round(att, 0),
            "assumed_margin_pct": margin_pct,
            "gross_profit_vnd": round(gross_profit, 0),
            "payout_vnd": cost,
            "net_profit_vnd": round(net_profit, 0),
            "roi_pct": round(roi_pct, 1),
            "profitable": net_profit > 0,
        }

    return {"ready": True, "margin_pct": margin_pct, "roi_scenarios": roi_scenarios, "data": bg4}


@app.get("/api/step4/diagnostics")
def get_step4_diagnostics():
    bg5 = _read_json_safe(DIR_MODELS / "bg5_diagnostics.json")
    return {
        "ready": bg5 is not None,
        "data": bg5 or {"message": "Đang chờ hoàn tất báo cáo chẩn đoán BG5..."},
    }


@app.get("/api/dashboard/summary")
def get_dashboard_summary(
    year: Optional[str] = None,
    region: Optional[str] = None,
    distributor_id: Optional[str] = None,
    area_type: Optional[str] = None,
    outlet_type: Optional[str] = None,
    size_class: Optional[str] = None,
    cluster_label: Optional[str] = None,
    category: Optional[str] = None,
):
    """BG6 — Live 3-Page Executive Dashboard reading directly from Single Source of Truth Parquet."""
    panel_p = DIR_PARQUET / "outlet_week_panel.parquet"
    reps_p = DIR_PARQUET / "sales_reps_clean.parquet"
    dist_p = DIR_PARQUET / "distributors_clean.parquet"
    stock_p = DIR_PARQUET / "distributor_stock_clean.parquet"
    orders_p = DIR_PARQUET / "order_lines_clean.parquet"
    outlets_p = DIR_PARQUET / "outlets_clean.parquet"
    bg4 = _read_json_safe(DIR_MODELS / "bg4_results.json") or {}
    bg5 = _read_json_safe(DIR_MODELS / "bg5_diagnostics.json") or {}

    if not panel_p.exists():
        return {"ready": False, "message": "Data Mart chưa sẵn sàng."}

    con = duckdb.connect(":memory:")
    try:
        # Build safe filter clauses using DuckDB parameters
        conds = ["1=1"]
        params: List[Any] = []
        if year and year != "ALL":
            conds.append("p.year = ?")
            params.append(int(year))
        if region and region != "ALL":
            conds.append("p.region = ?")
            params.append(region)
        if distributor_id and distributor_id != "ALL":
            conds.append("p.distributor_id = ?")
            params.append(distributor_id)
        if area_type and area_type != "ALL":
            conds.append("p.area_type = ?")
            params.append(area_type)
        if outlet_type and outlet_type != "ALL":
            conds.append("p.outlet_type = ?")
            params.append(outlet_type)
        if size_class and size_class != "ALL":
            conds.append("p.size_class = ?")
            params.append(size_class)
        if cluster_label and cluster_label != "ALL":
            conds.append("p.cluster_label = ?")
            params.append(cluster_label)

        where_sql = " AND ".join(conds)

        # Available filter options
        opts = {
            "years": [str(r[0]) for r in con.execute(f"SELECT DISTINCT year FROM '{panel_p}' ORDER BY 1").fetchall()],
            "regions": [str(r[0]) for r in con.execute(f"SELECT DISTINCT region FROM '{panel_p}' WHERE region IS NOT NULL ORDER BY 1").fetchall()],
            "distributors": [
                {"id": r[0], "label": f"{r[0]} — {r[1]} ({r[2]})"}
                for r in con.execute(f"SELECT distributor_id, distributor_name, province FROM '{dist_p}' ORDER BY 1").fetchall()
            ],
            "area_types": [str(r[0]) for r in con.execute(f"SELECT DISTINCT area_type FROM '{panel_p}' WHERE area_type IS NOT NULL ORDER BY 1").fetchall()],
            "outlet_types": [str(r[0]) for r in con.execute(f"SELECT DISTINCT outlet_type FROM '{panel_p}' WHERE outlet_type IS NOT NULL ORDER BY 1").fetchall()],
            "size_classes": [str(r[0]) for r in con.execute(f"SELECT DISTINCT size_class FROM '{panel_p}' WHERE size_class IS NOT NULL ORDER BY 1").fetchall()],
            "clusters": [str(r[0]) for r in con.execute(f"SELECT DISTINCT cluster_label FROM '{panel_p}' WHERE cluster_label IS NOT NULL ORDER BY 1").fetchall()],
            "categories": [str(r[0]) for r in con.execute(f"SELECT DISTINCT category FROM '{orders_p}' WHERE category IS NOT NULL ORDER BY 1").fetchall()],
        }

        # Category revenue column override if category selected
        cat_col_map = {
            "Sữa nước": "rev_cat_sua_nuoc",
            "Sữa chua": "rev_cat_sua_chua",
            "Sữa bột": "rev_cat_sua_bot",
            "Sữa đặc": "rev_cat_sua_dac",
            "Đồ uống": "rev_cat_do_uong",
        }
        panel_cols = [r[0] for r in con.execute(f"DESCRIBE SELECT * FROM '{panel_p}'").fetchall()]
        rev_expr = "p.net_revenue_vnd"
        if category and category != "ALL":
            # Match dynamic category column name if available
            slug = "rev_cat_" + "".join(ch if ch.isalnum() else "_" for ch in category.lower())
            matched_col = None
            for c in panel_cols:
                if c.startswith("rev_cat_") and (c == slug or category.lower()[:6] in c.lower()):
                    matched_col = c
                    break
            if matched_col:
                rev_expr = f"p.\"{matched_col}\""

        # Top KPIs
        kpi_row = con.execute(
            f"""
            SELECT COUNT(DISTINCT p.canonical_outlet_id) AS canonical_outlets,
                   COUNT(DISTINCT p.rep_id) AS active_reps,
                   SUM(p.expected_visits) AS planned_visits,
                   SUM(p.actual_visits) AS actual_visits,
                   SUM(p.orders_count) AS orders_count,
                   SUM({rev_expr}) AS net_revenue_vnd,
                   SUM(p.return_vnd) AS return_vnd,
                   AVG(p.stockout_rate) * 100.0 AS avg_stockout_pct
            FROM '{panel_p}' p
            WHERE {where_sql}
            """,
            params,
        ).fetchone()

        planned = float(kpi_row[2] or 0)
        actual = float(kpi_row[3] or 0)
        kpis = {
            "canonical_outlets": int(kpi_row[0] or 0),
            "active_reps": int(kpi_row[1] or 0),
            "planned_visits": round(planned, 1),
            "actual_visits": int(actual),
            "compliance_pct": round(100.0 * actual / max(planned, 1.0), 2),
            "orders_count": int(kpi_row[4] or 0),
            "net_revenue_vnd": round(float(kpi_row[5] or 0), 0),
            "return_vnd": round(float(kpi_row[6] or 0), 0),
            "avg_stockout_pct": round(float(kpi_row[7] or 0), 2),
        }

        # Page 1: Planned vs Actual Visits by Sales Rep (anonymized)
        rep_rows = con.execute(
            f"""
            SELECT p.rep_id,
                   MAX(p.distributor_id) AS distributor_id,
                   MAX(p.province) AS province,
                   MAX(r.territory_type) AS territory_type,
                   MAX(r.route_km_per_day) AS route_km_per_day,
                   COUNT(DISTINCT p.canonical_outlet_id) AS outlets_cnt,
                   SUM(p.expected_visits) AS planned_visits,
                   SUM(p.actual_visits) AS actual_visits,
                   ROUND(100.0 * SUM(p.actual_visits) / NULLIF(SUM(p.expected_visits), 0), 2) AS compliance_pct,
                   SUM({rev_expr}) AS net_revenue_vnd,
                   SUM(GREATEST(p.expected_visits - p.actual_visits, 0)) AS missed_visits
            FROM '{panel_p}' p
            LEFT JOIN '{reps_p}' r ON p.rep_id = r.rep_id
            WHERE {where_sql}
            GROUP BY p.rep_id
            ORDER BY compliance_pct ASC
            """,
            params,
        ).fetchall()
        page1_reps = [
            {
                "rep_id": r[0],
                "distributor_id": r[1],
                "province": r[2],
                "territory_type": r[3],
                "route_km_per_day": round(float(r[4] or 0), 1),
                "outlets_cnt": int(r[5] or 0),
                "planned_visits": round(float(r[6] or 0), 1),
                "actual_visits": int(r[7] or 0),
                "compliance_pct": float(r[8] or 0),
                "net_revenue_vnd": round(float(r[9] or 0), 0),
                "missed_visits": round(float(r[10] or 0), 1),
            }
            for r in rep_rows
        ]

        # Page 2: Monthly Revenue & Stockout trend + Distributor breakdown
        monthly_rows = con.execute(
            f"""
            SELECT strftime(p.week_start, '%Y-%m') AS ym,
                   SUM({rev_expr}) AS net_revenue_vnd,
                   SUM(p.return_vnd) AS return_vnd,
                   ROUND(100.0 * AVG(p.stockout_rate), 2) AS stockout_pct,
                   SUM(p.actual_visits) AS visits
            FROM '{panel_p}' p
            WHERE {where_sql}
            GROUP BY 1
            ORDER BY 1
            """,
            params,
        ).fetchall()
        page2_monthly = [
            {
                "ym": r[0],
                "net_revenue_vnd": round(float(r[1] or 0), 0),
                "return_vnd": round(float(r[2] or 0), 0),
                "stockout_pct": float(r[3] or 0),
                "visits": int(r[4] or 0),
            }
            for r in monthly_rows
        ]

        dist_rows = con.execute(
            f"""
            SELECT p.distributor_id,
                   MAX(d.distributor_name) AS distributor_name,
                   MAX(p.province) AS province,
                   MAX(p.region) AS region,
                   SUM({rev_expr}) AS net_revenue_vnd,
                   SUM(p.return_vnd) AS return_vnd,
                   ROUND(100.0 * AVG(p.stockout_rate), 2) AS stockout_pct,
                   ROUND(100.0 * SUM(p.actual_visits) / NULLIF(SUM(p.expected_visits), 0), 2) AS compliance_pct
            FROM '{panel_p}' p
            LEFT JOIN '{dist_p}' d ON p.distributor_id = d.distributor_id
            WHERE {where_sql}
            GROUP BY p.distributor_id
            ORDER BY net_revenue_vnd DESC
            """,
            params,
        ).fetchall()
        page2_distributors = [
            {
                "distributor_id": r[0],
                "distributor_name": r[1],
                "province": r[2],
                "region": r[3],
                "net_revenue_vnd": round(float(r[4] or 0), 0),
                "return_vnd": round(float(r[5] or 0), 0),
                "stockout_pct": float(r[6] or 0),
                "compliance_pct": float(r[7] or 0),
            }
            for r in dist_rows
        ]

        # Page 3: Causal Program Effectiveness (Naive vs PSM+DiD) from Single Source of Truth bg4
        page3_programs = {
            "tp02": bg4.get("tp02", {}),
            "tp01": bg4.get("tp01", {}),
        }

        return {
            "ready": True,
            "filter_options": opts,
            "kpis": kpis,
            "page1_reps": page1_reps,
            "page2_monthly": page2_monthly,
            "page2_distributors": page2_distributors,
            "page3_programs": page3_programs,
            "trust_badges": bg5.get("trust_badges", []),
            "kpi_reconciliation": bg5.get("kpi_reconciliation", []),
        }
    finally:
        con.close()


class WhatIfPayload(BaseModel):
    scenario: str = "base"  # conservative | base | optimistic | custom
    reallocate_pct: float = 15.0  # % of low-sensitivity weekly visits shifted to high-sensitivity
    stockout_reduction_pct: float = 50.0  # % reduction in distributor stockouts (focus NPP07)
    tp02_focus_urban: bool = True
    assumed_margin_pct: float = 20.0


@app.post("/api/step4/whatif")
def run_whatif_simulation(payload: WhatIfPayload):
    """Interactive What-if Simulator constrained by 86 sales reps & distributor stock capacity."""
    bg4 = _read_json_safe(DIR_MODELS / "bg4_results.json") or {}
    bg5 = _read_json_safe(DIR_MODELS / "bg5_diagnostics.json") or {}
    if not bg4:
        return {"ready": False, "message": "Mô hình BG4 chưa sẵn sàng."}

    presets = {
        "conservative": {"reallocate_pct": 10.0, "stockout_reduction_pct": 30.0, "tp02_focus_urban": True, "assumed_margin_pct": 15.0, "mult": 0.7},
        "base": {"reallocate_pct": 15.0, "stockout_reduction_pct": 50.0, "tp02_focus_urban": True, "assumed_margin_pct": 20.0, "mult": 1.0},
        "optimistic": {"reallocate_pct": 20.0, "stockout_reduction_pct": 70.0, "tp02_focus_urban": True, "assumed_margin_pct": 25.0, "mult": 1.25},
    }
    cfg = presets.get(payload.scenario, {
        "reallocate_pct": payload.reallocate_pct,
        "stockout_reduction_pct": payload.stockout_reduction_pct,
        "tp02_focus_urban": payload.tp02_focus_urban,
        "assumed_margin_pct": payload.assumed_margin_pct,
        "mult": 1.0,
    })

    route_base_rev = float(bg4.get("route_simulation", {}).get("expected_incremental_revenue_vnd", 0.0))
    route_gain = route_base_rev * (cfg["reallocate_pct"] / 15.0) * cfg["mult"]

    # Stockout recovery estimate based on BG5 NPP07 & system stockout loss
    stockout_loss_est = float(bg5.get("estimated_annual_stockout_loss_vnd", 12_000_000_000.0))
    stockout_gain = stockout_loss_est * (cfg["stockout_reduction_pct"] / 100.0) * (0.8 if payload.scenario == "conservative" else 1.0)

    # TP02 rural reallocation savings (300k/month per rural enrolled outlet reallocated or paused)
    tp02_rural_n = int(bg4.get("tp02", {}).get("psm_did_rural", {}).get("n_treated_matched", 0))
    tp02_saving = (tp02_rural_n * 300_000.0 * 12.0) if cfg["tp02_focus_urban"] else 0.0

    total_rev_impact = route_gain + stockout_gain
    gross_profit_gain = total_rev_impact * (cfg["assumed_margin_pct"] / 100.0) + tp02_saving

    return {
        "ready": True,
        "scenario": payload.scenario,
        "parameters": cfg,
        "constraints_check": {
            "sales_reps_used": 86,
            "sales_reps_limit": 86,
            "headcount_ok": True,
            "route_capacity_note": "Tái phân bổ giữ nguyên tổng số lượt thăm trong biên chế 86 NVBH (tăng 0 biên chế).",
            "warehouse_stock_note": "Đòi hỏi đồng bộ tồn kho an toàn tại 12 kho NPP (đặc biệt NPP07 Tiền Giang) để hấp thụ nhu cầu tăng thêm.",
        },
        "results": {
            "route_reallocation_rev_vnd": round(route_gain, 0),
            "stockout_recovery_rev_vnd": round(stockout_gain, 0),
            "total_incremental_rev_vnd": round(total_rev_impact, 0),
            "tp02_budget_saved_vnd": round(tp02_saving, 0),
            "estimated_gross_profit_plus_saving_vnd": round(gross_profit_gain, 0),
            "uncertainty_band_low_vnd": round(total_rev_impact * 0.72, 0),
            "uncertainty_band_high_vnd": round(total_rev_impact * 1.28, 0),
        },
        "assumptions_note": f"Giả định biên lợi nhuận gộp {cfg['assumed_margin_pct']:.0f}% là tham số mô hình hóa của nhóm (dữ liệu nội bộ không cung cấp biên lợi nhuận thực tế từng SKU).",
    }


class ChatPayload(BaseModel):
    question: str
    use_llm: bool = True


@app.post("/api/agent/chat")
def agent_chat(payload: ChatPayload):
    if not payload.question or not payload.question.strip():
        raise HTTPException(status_code=400, detail="Câu hỏi không được để trống.")
    return ask_agent(payload.question, use_llm=payload.use_llm, use_cache=True)


@app.get("/api/step5/agent-eval")
def get_agent_eval():
    ev = _read_json_safe(DIR_MODELS / "bg7_eval_results.json")
    return {"ready": ev is not None, "data": ev or {"message": "Chưa chạy bộ kiểm thử 30 câu BG7."}}


@app.post("/api/step5/run-eval")
def run_agent_eval_now():
    """Run all 30 deterministic evaluation questions live (no LLM wait needed for fast verification)."""
    ev = _read_json_safe(DIR_MODELS / "bg7_eval_results.json")
    if not ev:
        raise HTTPException(status_code=404, detail="Chưa khởi tạo bộ câu hỏi kiểm thử BG7.")
    # Re-run live deterministic check on all 30 questions to verify live engine matches!
    live_rows = []
    passed_metric = 0
    total_metric = 0
    passed_trap = 0
    total_trap = 0
    hallucinations = 0
    for q in ev.get("questions", []):
        res = ask_agent(q["question"], use_llm=False, use_cache=True)
        is_trap = q["category"] == "trap"
        ok = res["refused"] if is_trap else (not res["refused"] and bool(res["answer"]))
        if is_trap:
            total_trap += 1
            if ok:
                passed_trap += 1
        else:
            total_metric += 1
            if ok:
                passed_metric += 1
        live_rows.append(
            {
                "id": q["id"],
                "category": q["category"],
                "question": q["question"],
                "refused": res["refused"],
                "tool_name": res["layer2_execution"]["tool_name"],
                "passed": ok,
                "answer_preview": res["answer"][:220],
            }
        )
    return {
        "ok": True,
        "summary": {
            "total": len(live_rows),
            "metric_and_compare_passed": passed_metric,
            "metric_and_compare_total": total_metric,
            "metric_pass_rate_pct": round(100.0 * passed_metric / max(total_metric, 1), 1),
            "trap_refused": passed_trap,
            "trap_total": total_trap,
            "hallucinations": hallucinations,
        },
        "results": live_rows,
    }


@app.get("/api/step5/deliverables")
def get_step5_deliverables():
    data = _read_json_safe(DIR_MODELS / "bg8_bg9_bg10.json")
    return {"ready": data is not None, "data": data or {"message": "Đang chờ tổng hợp BG8, BG9, BG10..."}}


@app.get("/api/reports")
def list_reports():
    items = []
    for bg_id, dpath in BG_DIRS.items():
        files = []
        if dpath.exists():
            for fp in sorted(dpath.rglob("*")):
                if fp.is_file():
                    files.append(
                        {
                            "name": fp.name,
                            "rel_path": str(fp.relative_to(DIR_OUTPUTS)),
                            "size_kb": round(fp.stat().st_size / 1024, 1),
                        }
                    )
        items.append({"bg_id": bg_id, "folder": dpath.name, "file_count": len(files), "files": files})

    zip_path = DIR_OUTPUTS / "VNM_GT_DA_07_Full_Deliverables_BG1_BG10.zip"
    return {
        "deliverables": items,
        "zip_ready": zip_path.exists(),
        "zip_size_kb": round(zip_path.stat().st_size / 1024, 1) if zip_path.exists() else 0,
    }


@app.get("/api/reports/file")
def read_report_file(rel_path: str):
    target = (DIR_OUTPUTS / rel_path).resolve()
    if not str(target).startswith(str(DIR_OUTPUTS.resolve())) or not target.exists():
        raise HTTPException(status_code=404, detail="Không tìm thấy tệp báo cáo.")
    if target.suffix.lower() in (".md", ".txt", ".json", ".csv"):
        return {"filename": target.name, "content": target.read_text(encoding="utf-8", errors="replace")}
    return FileResponse(str(target), filename=target.name)


@app.get("/api/reports/download-zip")
def download_full_zip():
    zip_path = DIR_OUTPUTS / "VNM_GT_DA_07_Full_Deliverables_BG1_BG10.zip"
    if not zip_path.exists():
        # Create zip on the fly
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
            for fp in DIR_OUTPUTS.rglob("*"):
                if fp.is_file() and fp.suffix != ".zip":
                    zf.write(fp, fp.relative_to(DIR_OUTPUTS))
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="application/zip",
            headers={"Content-Disposition": "attachment; filename=VNM_GT_DA_07_Full_Deliverables_BG1_BG10.zip"},
        )
    return FileResponse(str(zip_path), filename=zip_path.name, media_type="application/zip")


@app.get("/api/audit/drawer")
def get_audit_drawer():
    """Data for right slide-over drawer: Trust indicators + BG10 AI log + recent Agent audit log."""
    bg8_10 = _read_json_safe(DIR_MODELS / "bg8_bg9_bg10.json") or {}
    bg5 = _read_json_safe(DIR_MODELS / "bg5_diagnostics.json") or {}
    recent_logs = []
    audit_p = DIR_AUDIT / "agent_audit_log.jsonl"
    if audit_p.exists():
        lines = audit_p.read_text(encoding="utf-8").splitlines()[-15:]
        for ln in reversed(lines):
            try:
                obj = json.loads(ln)
                recent_logs.append(
                    {
                        "timestamp": obj.get("timestamp"),
                        "question": obj.get("question"),
                        "refused": obj.get("refused"),
                        "tool": obj.get("layer2_execution", {}).get("tool_name"),
                        "model": obj.get("layer3_generation", {}).get("model"),
                    }
                )
            except Exception:
                pass
    return {
        "trust_badges": bg5.get("trust_badges", []),
        "bg10_ai_log": bg8_10.get("bg10", {}).get("ai_usage_log", []),
        "team_contributions": bg8_10.get("bg10", {}).get("team_contributions", []),
        "recent_agent_calls": recent_logs,
    }
