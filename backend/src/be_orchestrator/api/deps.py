from __future__ import annotations

from fastapi import Header, HTTPException, Query, WebSocketException

from be_orchestrator.config import get_settings
from be_orchestrator.db.supabase_client import (
    BusinessRepository,
    SupabaseConfigError,
    get_supabase_client,
)


def get_service_repo() -> BusinessRepository:
    """Service-role repository for server-to-server webhooks (ignores user Authorization header)."""
    try:
        client = get_supabase_client(user_jwt=None)
        return BusinessRepository(client, authenticated_user_id=None)
    except SupabaseConfigError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


def _extract_bearer_token(authorization: str | None) -> str | None:
    if authorization and authorization.lower().startswith("bearer "):
        tok = authorization.split(" ", 1)[1].strip()
        return tok or None
    return None


def _build_authenticated_repo(user_jwt: str | None) -> BusinessRepository:
    settings = get_settings()
    if not user_jwt:
        is_dev_bypass = (
            settings.allow_unauthenticated_dev
            and settings.app_env.strip().lower() != "production"
        )
        if not is_dev_bypass:
            raise PermissionError("Header Authorization Bearer diperlukan.")

    client = get_supabase_client(user_jwt=user_jwt)
    authenticated_user_id: str | None = None

    if user_jwt:
        try:
            user_res = client.auth.get_user(user_jwt)
            if user_res and getattr(user_res, "user", None):
                authenticated_user_id = user_res.user.id
        except Exception as exc:
            raise PermissionError("Token autentikasi tidak valid atau sudah kedaluwarsa.") from exc
        if not authenticated_user_id:
            raise PermissionError("Token autentikasi tidak valid.")

    return BusinessRepository(client, authenticated_user_id=authenticated_user_id)


def get_repo(authorization: str | None = Header(default=None)) -> BusinessRepository:
    user_jwt = _extract_bearer_token(authorization)
    try:
        return _build_authenticated_repo(user_jwt)
    except PermissionError as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc
    except SupabaseConfigError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


def get_ws_repo(
    token: str | None = Query(default=None),
    authorization: str | None = Header(default=None),
) -> BusinessRepository:
    user_jwt = (token or "").strip() or _extract_bearer_token(authorization)
    try:
        return _build_authenticated_repo(user_jwt)
    except PermissionError as exc:
        raise WebSocketException(code=4401, reason=str(exc)) from exc
    except SupabaseConfigError as exc:
        raise WebSocketException(code=4503, reason=str(exc)) from exc
