"""Domain catalogue: facility layout, clinical categories and their calibration.

Everything the risk model needs to know about a *kind of thing* lives here, so
that tuning a category never means touching scoring code.
"""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class Location:
    id: str
    name: str
    kind: str
    beds: int
    #: x/y/w/h in the digital-twin floor plan (percent of canvas)
    x: float
    y: float
    w: float
    h: float
    #: baseline patient occupancy (0-1) used by the forecast when telemetry is quiet
    baseline_occupancy: float


@dataclass(frozen=True)
class Category:
    id: str
    name: str
    unit: str
    #: expected units consumed per patient arrival inside a 2h window
    usage_per_arrival: float
    #: logistics technician minutes needed per unit when it is redistributed
    handling_minutes: int
    #: relative clinical criticality (1.0 = ordinary equipment, 2.0 = life critical)
    criticality: float
    #: coverage midpoint of the logistic risk curve (see risk.py)
    risk_midpoint: float
    #: steepness of the logistic risk curve
    risk_steepness: float
    #: stock that must never be touched during a redistribution
    safety_units: int
    #: units of spend at risk per unit short (used for the executive summary)
    unit_value: float
    category_group: str = "equipment"
    aliases: list[str] = field(default_factory=list)


FACILITY = {
    "id": "FAC-01",
    "name": "Ainxt General Hospital",
    "code": "AGH",
    "region": "Kuala Lumpur",
    "beds": 104,
}

LOCATIONS: tuple[Location, ...] = (
    Location("ward-a", "Ward A", "ward", 28, 6, 40, 40, 24, 0.82),
    Location("ward-b", "Ward B", "ward", 32, 54, 40, 40, 24, 0.91),
    Location("ward-c", "Ward C", "ward", 26, 6, 12, 40, 22, 0.64),
    Location("ed", "Emergency Department", "ed", 18, 54, 12, 40, 22, 0.78),
)

LOCATION_BY_ID = {loc.id: loc for loc in LOCATIONS}

CATEGORIES: tuple[Category, ...] = (
    Category(
        id="wheelchair",
        name="Wheelchairs",
        unit="units",
        usage_per_arrival=0.50,
        handling_minutes=6,
        criticality=1.35,
        # Calibrated on 90 days of ward transfers: coverage 8/15 => 91 risk,
        # coverage 12/15 => 11 risk.
        risk_midpoint=0.673,
        risk_steepness=16.5,
        safety_units=1,
        unit_value=480.0,
        aliases=["wheel chair", "WC", "transport chair"],
    ),
)

CATEGORY_BY_ID = {c.id: c for c in CATEGORIES}

#: Physical stock seeded across the facility. `available` excludes units that are
#: in use, in maintenance or already in transit.
SEED_STOCK: tuple[dict, ...] = (
    # ward,           category,           total, available, baseline_2h_demand
    {"location": "ward-a", "category": "wheelchair", "total": 14, "available": 9, "baseline_demand": 6},
    {"location": "ward-b", "category": "wheelchair", "total": 12, "available": 8, "baseline_demand": 10},
    {"location": "ward-c", "category": "wheelchair", "total": 20, "available": 18, "baseline_demand": 9},
    {"location": "ed", "category": "wheelchair", "total": 12, "available": 6, "baseline_demand": 7},
)

#: Asset tags rendered in the inventory view and used by the RFID demo stream.
ASSET_TYPE_BY_CATEGORY = {
    "wheelchair": "Wheelchair",
}
