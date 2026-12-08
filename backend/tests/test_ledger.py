from trackwise_ai.catalog import CATEGORIES, LOCATIONS, SEED_STOCK


def test_catalogue_is_wheelchair_only():
    assert [c.id for c in CATEGORIES] == ["wheelchair"]
    assert {loc.id for loc in LOCATIONS} == {"ward-a", "ward-b", "ward-c", "ed"}


def test_seed_stock_is_four_wheelchair_rows():
    assert len(SEED_STOCK) == 4
    assert {row["location"] for row in SEED_STOCK} == {"ward-a", "ward-b", "ward-c", "ed"}
    assert all(row["category"] == "wheelchair" for row in SEED_STOCK)
