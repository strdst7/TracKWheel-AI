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
    Category(
        id="emergency-cart",
        name="Emergency Carts",
        unit="carts",
        usage_per_arrival=0.05,
        handling_minutes=9,
        criticality=1.9,
        risk_midpoint=0.80,
        risk_steepness=13.0,
        safety_units=1,
        unit_value=14500.0,
        aliases=["crash cart", "resus cart"],
    ),
    Category(
        id="n95-mask",
        name="N95 Respirators",
        unit="boxes",
        usage_per_arrival=0.42,
        handling_minutes=2,
        criticality=1.5,
        risk_midpoint=0.58,
        risk_steepness=11.0,
        safety_units=3,
        unit_value=32.0,
        category_group="consumable",
        aliases=["n95", "respirator", "mask"],
    ),
    Category(
        id="infusion-pump",
        name="Infusion Pumps",
        unit="pumps",
        usage_per_arrival=0.22,
        handling_minutes=7,
        criticality=1.7,
        risk_midpoint=0.71,
        risk_steepness=14.0,
        safety_units=1,
        unit_value=6200.0,
        aliases=["IV pump", "volumetric pump"],
    ),
    Category(
        id="portable-monitor",
        name="Portable Monitors",
        unit="monitors",
        usage_per_arrival=0.18,
        handling_minutes=8,
        criticality=1.8,
        risk_midpoint=0.74,
        risk_steepness=14.5,
        safety_units=1,
        unit_value=9800.0,
        aliases=["vitals monitor", "transport monitor"],
    ),
    Category(
        id="oxygen-cylinder",
        name="Oxygen Cylinders",
        unit="cylinders",
        usage_per_arrival=0.30,
        handling_minutes=4,
        criticality=2.0,
        risk_midpoint=0.66,
        risk_steepness=15.0,
        safety_units=2,
        unit_value=210.0,
        category_group="consumable",
        aliases=["O2", "oxygen tank"],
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
    {"location": "ward-a", "category": "emergency-cart", "total": 4, "available": 3, "baseline_demand": 1},
    {"location": "ward-b", "category": "emergency-cart", "total": 3, "available": 3, "baseline_demand": 1},
    {"location": "ward-c", "category": "emergency-cart", "total": 4, "available": 4, "baseline_demand": 1},
    {"location": "ed", "category": "emergency-cart", "total": 6, "available": 3, "baseline_demand": 3},
    {"location": "ward-a", "category": "n95-mask", "total": 140, "available": 96, "baseline_demand": 52},
    {"location": "ward-b", "category": "n95-mask", "total": 120, "available": 61, "baseline_demand": 58},
    {"location": "ward-c", "category": "n95-mask", "total": 160, "available": 142, "baseline_demand": 44},
    {"location": "ed", "category": "n95-mask", "total": 180, "available": 74, "baseline_demand": 88},
    {"location": "ward-a", "category": "infusion-pump", "total": 18, "available": 11, "baseline_demand": 6},
    {"location": "ward-b", "category": "infusion-pump", "total": 20, "available": 11, "baseline_demand": 12},
    {"location": "ward-c", "category": "infusion-pump", "total": 16, "available": 13, "baseline_demand": 5},
    {"location": "ed", "category": "infusion-pump", "total": 14, "available": 8, "baseline_demand": 9},
    {"location": "ward-a", "category": "portable-monitor", "total": 10, "available": 7, "baseline_demand": 3},
    {"location": "ward-b", "category": "portable-monitor", "total": 9, "available": 6, "baseline_demand": 6},
    {"location": "ward-c", "category": "portable-monitor", "total": 11, "available": 10, "baseline_demand": 2},
    {"location": "ed", "category": "portable-monitor", "total": 12, "available": 7, "baseline_demand": 7},
    {"location": "ward-a", "category": "oxygen-cylinder", "total": 30, "available": 22, "baseline_demand": 8},
    {"location": "ward-b", "category": "oxygen-cylinder", "total": 28, "available": 19, "baseline_demand": 11},
    {"location": "ward-c", "category": "oxygen-cylinder", "total": 34, "available": 31, "baseline_demand": 6},
    {"location": "ed", "category": "oxygen-cylinder", "total": 40, "available": 20, "baseline_demand": 21},
)

#: Asset tags rendered in the inventory view and used by the RFID demo stream.
ASSET_TYPE_BY_CATEGORY = {
    "wheelchair": "Wheelchair",
    "emergency-cart": "Emergency Cart",
    "n95-mask": "N95 Respirator Box",
    "infusion-pump": "Infusion Pump",
    "portable-monitor": "Portable Monitor",
    "oxygen-cylinder": "Oxygen Cylinder",
}


def zone_of(location_id: str) -> str:
    return "critical-care" if location_id in ("ed", "ward-b") else "general"
