ALTER TABLE hostel_books ADD COLUMN owner_contact TEXT NOT NULL DEFAULT '';
ALTER TABLE hostel_books ADD COLUMN owner_pin_hash TEXT NOT NULL DEFAULT '';
CREATE TABLE hostel_book_requests (
  id BIGSERIAL PRIMARY KEY,
  book_id BIGINT NOT NULL REFERENCES hostel_books(id) ON DELETE CASCADE,
  borrower_name TEXT NOT NULL,
  borrower_registration TEXT NOT NULL,
  borrower_block TEXT NOT NULL,
  borrower_room TEXT NOT NULL,
  borrower_contact TEXT NOT NULL,
  desired_days INTEGER NOT NULL CHECK (desired_days BETWEEN 1 AND 365),
  offer_book TEXT NOT NULL DEFAULT '',
  offer_days INTEGER,
  message TEXT NOT NULL DEFAULT '',
  fee_quote INTEGER,
  free_exchange BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE INDEX idx_hostel_book_requests_book_id ON hostel_book_requests(book_id, created_at DESC);