ALTER TABLE hostel_books ADD COLUMN owner_pin_salt TEXT NOT NULL DEFAULT '';
CREATE TABLE hostel_pin_attempts (
  registration TEXT PRIMARY KEY,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);