-- TrackWise AI — PostgreSQL schema
-- Mirrors backend/app/models.py. The API creates these tables at startup
-- (SQLAlchemy metadata.create_all); this file exists so the data model is
-- readable, reviewable and provisionable independently of the application.

CREATE TABLE IF NOT EXISTS assets (
    code           VARCHAR(32)  PRIMARY KEY,
    type           VARCHAR(64)  NOT NULL,
    category_id    VARCHAR(48)  NOT NULL,
    location_id    VARCHAR(48)  NOT NULL,
    location_name  VARCHAR(96)  NOT NULL,
    status         VARCHAR(24)  NOT NULL,
    last_seen_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_assets_category ON assets (category_id);
CREATE INDEX IF NOT EXISTS ix_assets_location ON assets (location_id);
CREATE INDEX IF NOT EXISTS ix_assets_status   ON assets (status);

CREATE TABLE IF NOT EXISTS inventory (
    location_id            VARCHAR(48) NOT NULL,
    category_id            VARCHAR(48) NOT NULL,
    location_name          VARCHAR(96) NOT NULL,
    category_name          VARCHAR(96) NOT NULL,
    unit                   VARCHAR(24) NOT NULL DEFAULT 'units',
    total                  INTEGER     NOT NULL DEFAULT 0,
    available              INTEGER     NOT NULL DEFAULT 0,
    in_use                 INTEGER     NOT NULL DEFAULT 0,
    maintenance            INTEGER     NOT NULL DEFAULT 0,
    cleaning               INTEGER     NOT NULL DEFAULT 0,
    in_transit             INTEGER     NOT NULL DEFAULT 0,
    baseline_demand        INTEGER     NOT NULL DEFAULT 0,
    last_2h_consumption    INTEGER     NOT NULL DEFAULT 0,
    rolling_6h_mean        DOUBLE PRECISION NOT NULL DEFAULT 0,
    last_scan_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (location_id, category_id)
);
CREATE INDEX IF NOT EXISTS ix_inventory_category ON inventory (category_id);

CREATE TABLE IF NOT EXISTS risk_assessments (
    id                       VARCHAR(64) PRIMARY KEY,
    location_id              VARCHAR(48) NOT NULL,
    location_name            VARCHAR(96) NOT NULL,
    category_id              VARCHAR(48) NOT NULL,
    category_name            VARCHAR(96) NOT NULL,
    score                    DOUBLE PRECISION NOT NULL,
    band                     VARCHAR(16) NOT NULL,
    available                INTEGER NOT NULL DEFAULT 0,
    expected_demand          INTEGER NOT NULL DEFAULT 0,
    coverage                 DOUBLE PRECISION NOT NULL DEFAULT 0,
    shortage                 INTEGER NOT NULL DEFAULT 0,
    confidence               DOUBLE PRECISION NOT NULL DEFAULT 0,
    time_to_stockout_hours   DOUBLE PRECISION,
    velocity_ratio           DOUBLE PRECISION NOT NULL DEFAULT 1,
    demand_source            VARCHAR(24) NOT NULL DEFAULT 'model',
    drivers                  JSONB NOT NULL DEFAULT '[]'::jsonb,
    computed_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_risk_band     ON risk_assessments (band);
CREATE INDEX IF NOT EXISTS ix_risk_location ON risk_assessments (location_id);
CREATE INDEX IF NOT EXISTS ix_risk_score    ON risk_assessments (score DESC);

CREATE TABLE IF NOT EXISTS recommendations (
    id                 VARCHAR(64) PRIMARY KEY,
    category_id        VARCHAR(48) NOT NULL,
    category_name      VARCHAR(96) NOT NULL,
    target_location_id VARCHAR(48) NOT NULL,
    target_location_name VARCHAR(96) NOT NULL,
    donor_location_id  VARCHAR(48) NOT NULL,
    donor_location_name VARCHAR(96) NOT NULL,
    quantity           INTEGER NOT NULL,
    unit               VARCHAR(24) NOT NULL DEFAULT 'units',
    priority           VARCHAR(8) NOT NULL,
    confidence         DOUBLE PRECISION NOT NULL,
    risk_before        DOUBLE PRECISION NOT NULL,
    risk_after         DOUBLE PRECISION NOT NULL,
    coverage_before    DOUBLE PRECISION NOT NULL,
    coverage_after     DOUBLE PRECISION NOT NULL,
    available_before   INTEGER NOT NULL,
    available_after    INTEGER NOT NULL,
    expected_demand    INTEGER NOT NULL,
    donor_risk_before  DOUBLE PRECISION NOT NULL DEFAULT 0,
    donor_risk_after   DOUBLE PRECISION NOT NULL DEFAULT 0,
    donor_available_before INTEGER NOT NULL DEFAULT 0,
    donor_available_after  INTEGER NOT NULL DEFAULT 0,
    donor_expected_demand  INTEGER NOT NULL DEFAULT 0,
    handling_minutes   INTEGER NOT NULL DEFAULT 10,
    rationale          JSONB NOT NULL DEFAULT '[]'::jsonb,
    title              VARCHAR(255) NOT NULL,
    description        TEXT NOT NULL DEFAULT '',
    status             VARCHAR(16) NOT NULL DEFAULT 'open',
    task_id            VARCHAR(64),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_recommendations_status ON recommendations (status);
CREATE INDEX IF NOT EXISTS ix_recommendations_category ON recommendations (category_id);

-- Existing databases (create_all does not alter): add the donor projection once.
-- ALTER TABLE recommendations
--     ADD COLUMN IF NOT EXISTS donor_risk_before DOUBLE PRECISION NOT NULL DEFAULT 0,
--     ADD COLUMN IF NOT EXISTS donor_risk_after DOUBLE PRECISION NOT NULL DEFAULT 0,
--     ADD COLUMN IF NOT EXISTS donor_available_before INTEGER NOT NULL DEFAULT 0,
--     ADD COLUMN IF NOT EXISTS donor_available_after INTEGER NOT NULL DEFAULT 0,
--     ADD COLUMN IF NOT EXISTS donor_expected_demand INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS tasks (
    id                 VARCHAR(64) PRIMARY KEY,
    title              VARCHAR(255) NOT NULL,
    description        TEXT NOT NULL DEFAULT '',
    status             VARCHAR(16) NOT NULL DEFAULT 'created',
    priority           VARCHAR(8) NOT NULL DEFAULT 'P2',
    category_id        VARCHAR(48) NOT NULL,
    quantity           INTEGER NOT NULL DEFAULT 1,
    from_location_id   VARCHAR(48) NOT NULL,
    from_location_name VARCHAR(96) NOT NULL,
    to_location_id     VARCHAR(48) NOT NULL,
    to_location_name   VARCHAR(96) NOT NULL,
    assigned_to        VARCHAR(96),
    assigned_role      VARCHAR(64) NOT NULL DEFAULT 'Logistics Technician',
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    assigned_at        TIMESTAMPTZ,
    accepted_at        TIMESTAMPTZ,
    completed_at       TIMESTAMPTZ,
    eta_minutes        INTEGER NOT NULL DEFAULT 12,
    sla_minutes        INTEGER NOT NULL DEFAULT 20,
    recommendation_id  VARCHAR(64)
);
CREATE INDEX IF NOT EXISTS ix_tasks_status ON tasks (status);
CREATE INDEX IF NOT EXISTS ix_tasks_created ON tasks (created_at DESC);

CREATE TABLE IF NOT EXISTS events (
    id              VARCHAR(64) PRIMARY KEY,
    kind            VARCHAR(16) NOT NULL,
    message         VARCHAR(255) NOT NULL,
    location_id     VARCHAR(48),
    category_id     VARCHAR(48),
    asset_code      VARCHAR(32),
    actor           VARCHAR(96),
    latency_ms      DOUBLE PRECISION NOT NULL DEFAULT 0,
    network_profile VARCHAR(16) NOT NULL DEFAULT '5g',
    payload         JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_events_created ON events (created_at DESC);
CREATE INDEX IF NOT EXISTS ix_events_kind    ON events (kind);
