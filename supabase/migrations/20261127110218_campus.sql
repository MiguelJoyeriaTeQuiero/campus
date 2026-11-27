-- Run with the database owner in the dedicated campus project.
BEGIN;
CREATE SCHEMA IF NOT EXISTS tq_campus;
REVOKE ALL ON SCHEMA tq_campus FROM PUBLIC;
CREATE TABLE IF NOT EXISTS tq_campus.state (
  name text PRIMARY KEY,
  value jsonb NOT NULL
);
REVOKE ALL ON TABLE tq_campus.state FROM PUBLIC;
ALTER TABLE tq_campus.state ENABLE ROW LEVEL SECURITY;
-- Only the owner/server connection operates on this private schema.
COMMIT;

