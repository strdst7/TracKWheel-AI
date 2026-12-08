.PHONY: up down logs reset backend frontend train test test-all setup seed demo

# Local developer environment: backend venv with runtime + test requirements.
setup:
	cd backend && uv venv .venv && uv pip install --python .venv/bin/python -r requirements.txt -r requirements-dev.txt

up:
	docker compose up --build

down:
	docker compose down

logs:
	docker compose logs -f backend frontend

# Zero-dependency local run: no Postgres, no Redis, no Docker.
backend:
	cd backend && PYTHONPATH=../ai:. TRACKWISE_STORE=memory TRACKWISE_AI_ARTIFACTS=../ai/artifacts \
		.venv/bin/uvicorn app.main:app --reload --port 8000

frontend:
	cd frontend && npm run dev

train:
	cd ai && python -m trackwise_ai.train --out ./artifacts

test:
	cd backend && .venv/bin/python -m pytest -q

# Backend suite plus the frontend type contract.
test-all: test
	cd frontend && npm run typecheck

reset:
	curl -s -X POST http://localhost:8000/api/demo/reset | head -c 400; echo

demo:
	python demo/surge.py
