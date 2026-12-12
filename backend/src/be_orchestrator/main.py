from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
import os
from pathlib import Path

from fastapi import Depends, FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from be_orchestrator.api.deps import get_ws_repo
from be_orchestrator.api.routes import router as api_router
from be_orchestrator.config import get_settings
from be_orchestrator.db.supabase_client import BusinessRepository
from be_orchestrator.services.daily_report import run_daily_report_scheduler
from be_orchestrator.ws.event_bus import event_bus

ASSETS_DIR = Path("generated_assets")
ASSETS_DIR.mkdir(parents=True, exist_ok=True)


@asynccontextmanager
async def _app_lifespan(_app: FastAPI):
    stop_event = asyncio.Event()
    scheduler_task: asyncio.Task[None] | None = None
    if "PYTEST_CURRENT_TEST" not in os.environ:
        scheduler_task = asyncio.create_task(run_daily_report_scheduler(stop_event))
    try:
        yield
    finally:
        stop_event.set()
        if scheduler_task is not None:
            await asyncio.gather(scheduler_task, return_exceptions=True)


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title="UMKM 3D AI Agent Orchestrator (be_orchestrator)",
        description=(
            "Backend Orchestrator berbasis LangGraph + FastAPI + Supabase Realtime + WebSocket "
            "untuk mengatur ekosistem 8 AI Agent UMKM dan menyinkronkannya ke dunia 3D."
        ),
        version="0.1.0",
        lifespan=_app_lifespan,
    )

    origins = settings.cors_origin_list
    is_wildcard_cors = origins == ["*"]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=not is_wildcard_cors,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Webhook-Secret"],
    )

    app.mount("/assets", StaticFiles(directory=str(ASSETS_DIR)), name="assets")
    app.include_router(api_router)

    @app.get("/health", tags=["System"])
    async def health_check() -> dict[str, object]:
        s = get_settings()
        has_service_key = bool(s.effective_supabase_secret_key)
        has_gemini_key = bool(
            s.gemini_api_key and s.gemini_api_key != "your_gemini_api_key_here"
        )
        return {
            "status": "ok",
            "supabase_url": s.supabase_url,
            "supabase_service_key_configured": has_service_key,
            "gemini_api_key_configured": has_gemini_key,
            "gemini_model": s.effective_gemini_model,
            "catalog_agents_count": 8,
        }

    @app.websocket("/ws/3d-events/{business_id}")
    async def ws_business_3d_events(
        websocket: WebSocket,
        business_id: str,
        repo: BusinessRepository = Depends(get_ws_repo),
    ) -> None:
        try:
            resolved_id = await asyncio.to_thread(repo.resolve_business_id, business_id)
        except ValueError:
            await websocket.close(code=4403, reason="Akses bisnis tidak diizinkan.")
            return

        if repo.authenticated_user_id and resolved_id != business_id:
            await websocket.close(code=4403, reason="Anda tidak memiliki akses ke bisnis ini.")
            return

        await event_bus.connect(websocket, business_id=resolved_id)
        try:
            while True:
                await websocket.receive_text()
        except WebSocketDisconnect:
            await event_bus.disconnect(websocket, business_id=resolved_id)

    return app


app = create_app()
