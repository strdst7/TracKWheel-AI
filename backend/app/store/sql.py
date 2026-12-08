from __future__ import annotations

from sqlalchemy import delete, select

from app import db
from app.models import AssetRow, EventRow, InventoryRow, RecommendationRow, RiskRow, TaskRow
from app.schemas import Asset, Event, InventoryItem, Recommendation, RiskCell, Task
from app.store.base import Snapshot, Store


def _task_row(task: Task) -> TaskRow:
    return TaskRow(**task.model_dump())


def _rec_row(rec: Recommendation) -> RecommendationRow:
    return RecommendationRow(**rec.model_dump())


class SqlStore(Store):
    def init(self) -> None:
        db.init_engine()

    def snapshot(self, event_limit: int = 40) -> Snapshot:
        with db.session() as s:
            inventory = [
                InventoryItem.model_validate(row)
                for row in s.scalars(select(InventoryRow)).all()
            ]
            risks = [RiskCell.model_validate(row) for row in s.scalars(select(RiskRow)).all()]
            recs = [
                Recommendation.model_validate(row)
                for row in s.scalars(
                    select(RecommendationRow).order_by(RecommendationRow.created_at.desc())
                ).all()
            ]
            tasks = [
                Task.model_validate(row)
                for row in s.scalars(select(TaskRow).order_by(TaskRow.created_at.desc())).all()
            ]
            events = [
                Event.model_validate(row)
                for row in s.scalars(
                    select(EventRow).order_by(EventRow.created_at.desc()).limit(event_limit)
                ).all()
            ]
            assets = [Asset.model_validate(row) for row in s.scalars(select(AssetRow)).all()]
        return Snapshot(
            inventory=inventory,
            risks=sorted(risks, key=lambda r: r.score, reverse=True),
            recommendations=recs,
            tasks=tasks,
            events=events,
            assets=assets,
        )

    def save_inventory(self, items: list[InventoryItem]) -> None:
        with db.session() as s:
            for item in items:
                s.merge(InventoryRow(**item.model_dump()))
            s.commit()

    def save_risks(self, cells: list[RiskCell]) -> None:
        with db.session() as s:
            s.execute(delete(RiskRow))
            for cell in cells:
                data = cell.model_dump()
                data["id"] = f"{cell.location_id}:{cell.category_id}"
                s.merge(RiskRow(**data))
            s.commit()

    def save_recommendations(self, recs: list[Recommendation]) -> None:
        with db.session() as s:
            for rec in recs:
                s.merge(_rec_row(rec))
            s.commit()

    def add_task(self, task: Task) -> None:
        with db.session() as s:
            s.merge(_task_row(task))
            s.commit()

    def save_task(self, task: Task) -> None:
        self.add_task(task)

    def add_event(self, event: Event) -> None:
        with db.session() as s:
            s.add(EventRow(**event.model_dump()))
            s.commit()

    def save_assets(self, assets: list[Asset]) -> None:
        with db.session() as s:
            for asset in assets:
                s.merge(AssetRow(**asset.model_dump()))
            s.commit()

    def clear(self) -> None:
        with db.session() as s:
            for table in (EventRow, TaskRow, RecommendationRow, RiskRow, InventoryRow, AssetRow):
                s.execute(delete(table))
            s.commit()
