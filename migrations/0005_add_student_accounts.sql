CREATE TABLE hostel_student_profiles (
  user_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  registration TEXT NOT NULL,
  block TEXT NOT NULL,
  room TEXT NOT NULL,
  contact TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT now(),
  updated_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_hostel_student_profiles_registration
  ON hostel_student_profiles (lower(registration));

ALTER TABLE hostel_books ADD COLUMN owner_user_id TEXT;
CREATE INDEX idx_hostel_books_owner_user_id ON hostel_books(owner_user_id);

ALTER TABLE hostel_book_requests ADD COLUMN owner_user_id TEXT;
ALTER TABLE hostel_book_requests ADD COLUMN borrower_user_id TEXT;
CREATE INDEX idx_hostel_book_requests_owner_user_id ON hostel_book_requests(owner_user_id, created_at DESC);
CREATE INDEX idx_hostel_book_requests_borrower_user_id ON hostel_book_requests(borrower_user_id, created_at DESC);