import { db } from "hatchable";

export const access = "user";
export const methods = ["GET", "POST", "PUT"];

function clean(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export default async function (req, res) {
  const userId = String(req.user.id);

  if (req.method === "GET") {
    const result = await db.query(
      "SELECT q.id, q.book_id, b.title, q.borrower_name, q.borrower_registration, q.borrower_block, q.borrower_room, q.borrower_contact, q.desired_days, q.offer_book, q.offer_days, q.message, q.fee_quote, q.free_exchange, q.status, q.created_at FROM hostel_book_requests q JOIN hostel_books b ON b.id=q.book_id WHERE q.owner_user_id=$1 ORDER BY q.created_at DESC LIMIT 100",
      [userId]
    );
    return res.json({ requests: result.rows });
  }

  if (req.method === "PUT") {
    const body = req.body || {};
    const requestId = Number(body.request_id);
    const status = body.decision === "accept" ? "accepted" : body.decision === "decline" ? "declined" : "";
    if (!Number.isSafeInteger(requestId) || requestId < 1 || !status) {
      return res.status(400).json({ error: "Choose accept or decline for a valid request." });
    }
    const updated = await db.query(
      "UPDATE hostel_book_requests SET status=$1 WHERE id=$2 AND owner_user_id=$3 AND status='pending' RETURNING id",
      [status, requestId, userId]
    );
    if (!updated.rows.length) return res.status(409).json({ error: "That request was already answered or is not yours." });
    return res.json({ ok: true, status });
  }

  const body = req.body || {};
  const bookId = Number(body.book_id);
  const desiredDays = Number(body.desired_days);
  const offerBook = clean(body.offer_book, 120);
  const offerDays = body.offer_days === "" || body.offer_days == null ? null : Number(body.offer_days);
  const message = clean(body.message, 180);

  if (!Number.isSafeInteger(bookId) || bookId < 1 ||
      !Number.isInteger(desiredDays) || desiredDays < 1 || desiredDays > 365 ||
      (offerBook && (!Number.isInteger(offerDays) || offerDays < 1 || offerDays > 365))) {
    return res.status(400).json({ error: "Choose a valid book, borrowing period and optional swap period." });
  }

  const profileResult = await db.query(
    "SELECT display_name, registration, block, room, contact FROM hostel_student_profiles WHERE user_id=$1",
    [userId]
  );
  const borrower = profileResult.rows[0];
  if (!borrower) return res.status(409).json({ error: "Complete your student profile before sending a request." });

  const bookResult = await db.query(
    "SELECT id, days, price, kind, owner_user_id FROM hostel_books WHERE id=$1",
    [bookId]
  );
  if (!bookResult.rows.length) return res.status(404).json({ error: "This listing is no longer available." });
  const book = bookResult.rows[0];
  if (!book.owner_user_id) return res.status(409).json({ error: "The owner needs to sign in and link this older listing before it can receive requests." });
  if (book.owner_user_id === userId) {
    return res.status(400).json({ error: "You cannot request your own listing." });
  }

  const duplicate = await db.query(
    "SELECT id FROM hostel_book_requests WHERE book_id=$1 AND borrower_user_id=$2 AND status='pending' LIMIT 1",
    [bookId, userId]
  );
  if (duplicate.rows.length) return res.status(409).json({ error: "You already have a pending request for this book." });

  const daysMatch = desiredDays === Number(book.days);
  const freeExchange = Boolean(offerBook) && Number(offerDays) === desiredDays && daysMatch;
  const freeBorrow = !offerBook && book.kind === "free" && daysMatch;
  let feeQuote = null;
  if (freeExchange || freeBorrow) feeQuote = 0;
  else if (Number(book.price) > 0) feeQuote = Math.ceil(Number(book.price) * desiredDays / Number(book.days));

  await db.query(
    "INSERT INTO hostel_book_requests (book_id, owner_user_id, borrower_user_id, borrower_name, borrower_registration, borrower_block, borrower_room, borrower_contact, desired_days, offer_book, offer_days, message, fee_quote, free_exchange) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)",
    [bookId, book.owner_user_id, userId, borrower.display_name, borrower.registration, borrower.block, borrower.room, borrower.contact, desiredDays, offerBook, offerDays, message, feeQuote, freeExchange]
  );
  return res.status(201).json({ fee_quote: feeQuote, free_exchange: freeExchange, free_borrow: freeBorrow });
}