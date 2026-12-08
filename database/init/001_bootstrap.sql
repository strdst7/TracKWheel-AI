-- TrackWise AI uses SQLAlchemy metadata.create_all() on startup, so the six
-- tables are created automatically when the API connects.
--
-- This file is mounted into the PostgreSQL container's init directory to keep
-- the database path explicit and to allow future extensions (pg_stat_statements,
-- read replicas, retention jobs) without changing the application.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
