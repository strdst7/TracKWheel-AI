from __future__ import annotations

import asyncio
import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.deps import get_engine
from app.services.broadcast import hub

router = APIRouter(tags=["realtime"])


@router.websocket("/ws")
async def realtime(websocket: WebSocket) -> None:
    engine = get_engine()
    await hub.connect(websocket)
    try:
        await websocket.send_json(
            {"type": "state", "notice": "connected", "data": engine.state().model_dump(mode="json")}
        )
        while True:
            try:
                message = await asyncio.wait_for(websocket.receive_text(), timeout=30)
            except asyncio.TimeoutError:
                await websocket.send_json({"type": "heartbeat", "clients": hub.client_count})
                continue
            if message == "ping":
                await websocket.send_json({"type": "pong"})
            elif message == "state":
                await websocket.send_json(
                    {"type": "state", "data": engine.state().model_dump(mode="json")}
                )
    except WebSocketDisconnect:
        pass
    except Exception as exc:  # pragma: no cover - transport level
        logging.getLogger("trackwise.ws").info("ws closed: %s", exc)
    finally:
        await hub.disconnect(websocket)
