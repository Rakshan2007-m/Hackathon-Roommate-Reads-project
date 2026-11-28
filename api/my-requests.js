import { db } from "hatchable";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const userId = String(req.user.id);
  const result = await db.query(
    "SELECT q.id, q.book_id, b.title, b.registration AS owner_registration, b.block AS owner_block, b.room AS owner_room, b.owner_contact, q.desired_days, q.offer_book, q.offer_days, q.fee_quote, q.free_exchange, q.status, q.created_at FROM hostel_book_requests q JOIN hostel_books b ON b.id=q.book_id WHERE q.borrower_user_id=$1 ORDER BY q.created_at DESC LIMIT 100",
    [userId]
  );
  return res.json({ requests: result.rows });
}