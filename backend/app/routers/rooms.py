from __future__ import annotations

import asyncio
import json
import logging
import re
import time
import uuid
from collections import defaultdict
from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.config import settings
from app.db import SessionLocal
from app.models import User
from app.security import decode_session_token

router = APIRouter(tags=["study rooms"])
logger = logging.getLogger(__name__)
ROOM_ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]{1,39}$")
LANGUAGES = {"C", "CPP", "JAVA", "PYTHON", "JAVASCRIPT", "CSHARP"}
MAX_MESSAGE_LENGTH = 2_000
MAX_SHARED_CODE_LENGTH = 12_000
MAX_SIGNAL_BYTES = 48_000


class RoomHub:
    def __init__(self) -> None:
        self._clients: dict[str, dict[WebSocket, dict[str, str]]] = defaultdict(dict)
        self._room_data: dict[str, dict[str, Any]] = defaultdict(
            lambda: {"sourceCode": "", "language": "PYTHON", "editorId": None}
        )
        self._lock = asyncio.Lock()

    async def join(self, room_id: str, socket: WebSocket, user: dict[str, str]) -> None:
        await socket.accept()
        async with self._lock:
            self._clients[room_id][socket] = user
            participants = list(self._clients[room_id].values())
            room_data = dict(self._room_data[room_id])
        await socket.send_json({"type": "room_state", "participants": participants, "self": user, **room_data})
        await self.broadcast(
            room_id,
            {"type": "participant_joined", "participant": user, "at": int(time.time() * 1000)},
            exclude=socket,
        )

    async def leave(self, room_id: str, socket: WebSocket) -> None:
        user = None
        async with self._lock:
            user = self._clients.get(room_id, {}).pop(socket, None)
            if user and self._room_data[room_id].get("editorId") == user["id"]:
                self._room_data[room_id]["editorId"] = None
            if not self._clients.get(room_id):
                self._clients.pop(room_id, None)
                self._room_data.pop(room_id, None)
        if user:
            await self.broadcast(room_id, {"type": "participant_left", "userId": user["id"]})
            await self.broadcast(room_id, {"type": "editor_state", "editorId": self._room_data.get(room_id, {}).get("editorId")})

    async def broadcast(
        self,
        room_id: str,
        payload: dict[str, Any],
        *,
        exclude: WebSocket | None = None,
    ) -> None:
        async with self._lock:
            sockets = [socket for socket in self._clients.get(room_id, {}) if socket is not exclude]
        if not sockets:
            return
        results = await asyncio.gather(
            *(socket.send_json(payload) for socket in sockets), return_exceptions=True
        )
        for socket, result in zip(sockets, results):
            if isinstance(result, Exception):
                logger.debug("Room send failed: %s", result)

    async def send_user(self, room_id: str, user_id: str, payload: dict[str, Any]) -> bool:
        async with self._lock:
            socket = next(
                (sock for sock, user in self._clients.get(room_id, {}).items() if user["id"] == user_id),
                None,
            )
        if not socket:
            return False
        await socket.send_json(payload)
        return True

    async def handle(self, room_id: str, socket: WebSocket, user: dict[str, str], payload: Any) -> None:
        if not isinstance(payload, dict) or not isinstance(payload.get("type"), str):
            return
        kind = payload["type"]

        if kind == "chat":
            text = payload.get("message")
            if not isinstance(text, str):
                return
            text = text.strip()[:MAX_MESSAGE_LENGTH]
            if text:
                await self.broadcast(room_id, {
                    "type": "chat",
                    "message": {"id": uuid.uuid4().hex, "userId": user["id"], "name": user["name"], "text": text, "createdAt": int(time.time() * 1000)},
                })
            return

        if kind == "claim_editor":
            async with self._lock:
                data = self._room_data[room_id]
                if data.get("editorId") in (None, user["id"]):
                    data["editorId"] = user["id"]
                    response = {"type": "editor_state", "editorId": user["id"]}
                else:
                    response = {"type": "editor_busy", "editorId": data["editorId"]}
            await socket.send_json(response)
            if response["type"] == "editor_state":
                await self.broadcast(room_id, response, exclude=socket)
            return

        if kind == "release_editor":
            async with self._lock:
                data = self._room_data[room_id]
                if data.get("editorId") == user["id"]:
                    data["editorId"] = None
                response = {"type": "editor_state", "editorId": data.get("editorId")}
            await self.broadcast(room_id, response)
            return

        if kind == "shared_code":
            code = payload.get("sourceCode")
            language = payload.get("language")
            async with self._lock:
                data = self._room_data[room_id]
                allowed = data.get("editorId") == user["id"]
                if allowed and isinstance(code, str) and language in LANGUAGES:
                    data["sourceCode"] = code[:MAX_SHARED_CODE_LENGTH]
                    data["language"] = language
                    shared = {"type": "shared_code", "sourceCode": data["sourceCode"], "language": language, "editorId": user["id"]}
                else:
                    shared = None
            if shared:
                await self.broadcast(room_id, shared, exclude=socket)
            else:
                await socket.send_json({"type": "room_notice", "message": "Take edit access before changing the shared snippet."})
            return

        if kind == "run_shared":
            await self.broadcast(room_id, {"type": "shared_run", "userId": user["id"], "name": user["name"], "at": int(time.time() * 1000)})
            return

        if kind == "media_state":
            state = {
                "type": "media_state",
                "userId": user["id"],
                "audio": bool(payload.get("audio")),
                "video": bool(payload.get("video")),
                "screen": bool(payload.get("screen")),
            }
            await self.broadcast(room_id, state)
            return

        if kind == "speaker_state":
            await self.broadcast(room_id, {"type": "speaker_state", "userId": user["id"], "speaking": bool(payload.get("speaking"))})
            return

        if kind == "signal":
            target_id = payload.get("targetId")
            signal = payload.get("signal")
            if not isinstance(target_id, str) or not isinstance(signal, dict):
                return
            try:
                if len(json.dumps(signal)) > MAX_SIGNAL_BYTES:
                    return
            except (TypeError, ValueError):
                return
            await self.send_user(room_id, target_id, {
                "type": "signal", "fromId": user["id"], "fromName": user["name"], "signal": signal
            })


hub = RoomHub()


def _get_socket_user(socket: WebSocket) -> dict[str, str] | None:
    token = socket.cookies.get(settings.auth_cookie_name)
    if not token:
        authorization = socket.headers.get("authorization", "")
        if authorization.lower().startswith("bearer "):
            token = authorization[7:].strip()
    payload = decode_session_token(token)
    if not payload:
        return None
    with SessionLocal() as db:  # type: Session
        user = db.get(User, payload["sub"])
        if not user:
            return None
        return {"id": user.id, "name": user.name, "avatarColor": user.avatar_color}


@router.websocket("/rooms/{room_id}/ws")
async def room_socket(socket: WebSocket, room_id: str) -> None:
    if not ROOM_ID_RE.fullmatch(room_id):
        await socket.close(code=4400, reason="Invalid room")
        return
    user = _get_socket_user(socket)
    if not user:
        await socket.close(code=4401, reason="Sign in to join this room")
        return

    await hub.join(room_id, socket, user)
    try:
        while True:
            raw = await socket.receive_text()
            if len(raw) > MAX_SIGNAL_BYTES + MAX_MESSAGE_LENGTH + MAX_SHARED_CODE_LENGTH + 1024:
                await socket.send_json({"type": "room_notice", "message": "That room update was too large."})
                continue
            try:
                payload = json.loads(raw)
            except json.JSONDecodeError:
                await socket.send_json({"type": "room_notice", "message": "That room update could not be read."})
                continue
            await hub.handle(room_id, socket, user, payload)
    except WebSocketDisconnect:
        pass
    except Exception:
        logger.exception("Study room socket failed for %s", room_id)
    finally:
        await hub.leave(room_id, socket)
