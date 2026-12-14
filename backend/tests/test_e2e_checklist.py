from __future__ import annotations

import asyncio
from datetime import date, timedelta
from types import SimpleNamespace
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from be_orchestrator.api.deps import get_repo
from be_orchestrator.main import app
from be_orchestrator.orchestrator.graph import manager_planner_node
from be_orchestrator.schemas import ExecutionPlan, PlannedStep
from be_orchestrator.validators import (
    validate_stock_mutations,
    validate_transaction_input,
)


def test_keuangan_validation_rejects_empty_negative_and_invalid_dates():
    errs_neg = validate_transaction_input(amount=-5000, description="Tes")
    assert errs_neg, "Nominal negatif harus ditolak"

    errs_zero = validate_transaction_input(amount=0, description="Tes")
    assert errs_zero, "Nominal nol harus ditolak"

    errs_alpha = validate_transaction_input(amount="abc", description="Tes")
    assert errs_alpha, "Nominal huruf harus ditolak"

    ancient_date = "1945-08-17"
    errs_date = validate_transaction_input(
        amount=15000,
        description="Tes",
        transaction_date=ancient_date,
    )
    assert errs_date, "Tanggal di luar batas 1 tahun harus ditolak"

    errs_ok = validate_transaction_input(
        amount=50000,
        description="Penjualan valid",
        transaction_date=date.today().isoformat(),
    )
    assert not errs_ok


def test_stok_validation_prevents_negative_stock_and_allows_service():
    products = [
        {
            "id": "p1",
            "name": "Kopi Susu Gula Aren",
            "unit": "botol",
            "stock_qty": 3,
            "min_stock": 5,
            "price": 18000,
            "item_type": "goods",
        },
        {
            "id": "p2",
            "name": "Jasa Desain Kemasan",
            "unit": "paket",
            "stock_qty": None,
            "min_stock": None,
            "price": 150000,
            "item_type": "service",
        },
    ]

    # Reducing more than available stock must be rejected
    errs_over = validate_stock_mutations(
        [{"action": "reduce_stock", "product_name": "Kopi Susu Gula Aren", "quantity_delta": 10}],
        products,
    )
    assert errs_over, "Pengurangan stok melebihi stok tersedia harus ditolak"
    assert "tersisa 3" in errs_over[0]

    # Service product with stock_qty=None should update price cleanly without error
    errs_service = validate_stock_mutations(
        [{"action": "update_product", "product_name": "Jasa Desain Kemasan", "price": 175000}],
        products,
    )
    assert not errs_service


def test_archive_private_storage_download_and_txt_formatting():
    class _StubStorageBucket:
        def download(self, path: str) -> bytes:
            assert path == "biz_1/poster_promo.png"
            return b"\x89PNG\r\n\x1a\nfake-png"

    class _StubRepo:
        def __init__(self) -> None:
            self.db = SimpleNamespace(
                storage=SimpleNamespace(from_=lambda bucket: _StubStorageBucket())
            )
            self.deleted_ids: list[str] = []

        def resolve_business_id(self, business_id: str) -> str:
            return business_id

        def get_generated_content_item(self, business_id: str, content_id: str) -> dict[str, Any]:
            if content_id == "img_1":
                return {
                    "id": "img_1",
                    "business_id": business_id,
                    "type": "image",
                    "title": "Poster Akhir Pekan",
                    "body": "https://example.supabase.co/storage/v1/object/public/archives/biz_1/poster_promo.png",
                    "file": {"storage_path": "biz_1/poster_promo.png", "mime_type": "image/png"},
                }
            return {
                "id": "rep_1",
                "business_id": business_id,
                "type": "report",
                "title": "Laporan Harian",
                "body": "# Ringkasan\n**Omzet** hari ini > Rp 100.000",
                "file": None,
            }

        def delete_generated_content(
            self, business_id: str, content_id: str, assets_dir: Any = None
        ) -> dict[str, Any]:
            self.deleted_ids.append(content_id)
            return {"deleted": True, "id": content_id}

    repo = _StubRepo()
    app.dependency_overrides[get_repo] = lambda: repo
    try:
        client = TestClient(app)
        resp_img = client.get("/api/v1/businesses/biz_1/archives/img_1/download")
        assert resp_img.status_code == 200
        assert resp_img.content.startswith(b"\x89PNG")

        resp_txt = client.get("/api/v1/businesses/biz_1/archives/rep_1/download")
        assert resp_txt.status_code == 200
        text_body = resp_txt.text
        assert "**" not in text_body
        assert "# " not in text_body
        assert "Omzet" in text_body

        resp_del = client.delete("/api/v1/businesses/biz_1/archives/img_1")
        assert resp_del.status_code == 200
        assert repo.deleted_ids == ["img_1"]
    finally:
        app.dependency_overrides.clear()


def test_profile_context_and_no_double_deduction_in_planner_prompt():
    captured_messages: list[Any] = []

    class _FakePlanner:
        async def ainvoke(self, messages: list[Any]) -> ExecutionPlan:
            captured_messages.extend(messages)
            return ExecutionPlan(
                goal_summary="Catat penjualan 5 Kopi",
                steps=[
                    PlannedStep(
                        step_number=1,
                        agent_code="kasir_agent",
                        task_title="Catat penjualan 5 Kopi",
                        instruction="Catat penjualan 5 Kopi Susu Gula Aren",
                        reason="Penjualan otomatis kurangi stok",
                    )
                ],
                direct_reply_if_no_agent=None,
            )

    state: dict[str, Any] = {
        "run_id": "run_test",
        "business_id": "biz_test",
        "user_message": "Catat penjualan 5 Kopi Susu Gula Aren dan kurangi stoknya 5",
        "receipt_image_b64": None,
        "chat_history": "",
        "preferences": {"tone": "friendly", "autonomy_mode": "ask_first"},
        "business_problems": [],
        "business_info": {
            "name": "Warung Kak Repo",
            "city": "Jakarta Utara",
            "address": "Jalan Cibiru Hilir",
            "phone": "62857979452",
            "timezone": "Asia/Jakarta",
            "description": "Warung kopi dan camilan",
        },
        "active_agents": {
            "kasir_agent": {"name": "Agen Kasir", "room_node": "kasir", "description": "Catat kas"},
            "gudang_agent": {"name": "Agen Gudang", "room_node": "gudang", "description": "Kelola stok"},
        },
    }

    with (
        patch("be_orchestrator.orchestrator.graph.get_structured_chat_model", return_value=_FakePlanner()),
        patch("be_orchestrator.orchestrator.graph.event_bus.emit", new=AsyncMock()),
    ):
        result = asyncio.run(
            manager_planner_node(state, {"configurable": {"repo": MagicMock()}})
        )

    assert len(result["plan_steps"]) == 1
    assert result["plan_steps"][0]["agent_code"] == "kasir_agent"
    sys_msg = captured_messages[0].content
    usr_msg = captured_messages[1].content
    assert "SUDAH otomatis mengurangi stok" in sys_msg
    assert "Jakarta Utara" in usr_msg
    assert "Jalan Cibiru Hilir" in usr_msg
    assert "62857979452" in usr_msg


def test_security_fail_closed_in_production_and_invalid_jwt():
    fake_settings = SimpleNamespace(app_env="production", allow_unauthenticated_dev=False)
    with patch("be_orchestrator.api.deps.get_settings", return_value=fake_settings):
        with pytest.raises(HTTPException) as exc_info:
            get_repo(authorization=None)
        assert exc_info.value.status_code == 401

    fake_client = MagicMock()
    fake_client.auth.get_user.side_effect = RuntimeError("Invalid JWT")
    with patch("be_orchestrator.api.deps.get_supabase_client", return_value=fake_client):
        with pytest.raises(HTTPException) as exc_info_jwt:
            get_repo(authorization="Bearer invalid.token.here")
        assert exc_info_jwt.value.status_code == 401
