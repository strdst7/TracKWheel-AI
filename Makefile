.PHONY: up down logs reset backend frontend train test seed demo

up:
	docker compose up --build

down:
	docker compose down

logs:
	docker compose logs -f backend frontend

# Zero-dependency local run: no Postgres, no Redis, no Docker.
backend:
	cd backend && TRACKWISE_STORE=memory TRACKWISE_AI_ARTIFACTS=../ai/artifacts \
		uvicorn app.main:app --reload --port 8000

frontend:
	cd frontend && npm run dev

train:
	cd ai && python -m trackwise_ai.train --out ./artifacts

test:
	cd backend && .venv/bin/python -m pytest -q

reset:
	curl -s -X POST http://localhost:8000/api/demo/reset | head -c 400; echo

demo:
	python demo/surge.py
