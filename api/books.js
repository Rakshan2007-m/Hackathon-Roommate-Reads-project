import { db } from "hatchable";

export const access = "user";
export const methods = ["GET"];

function bookRow(book) {
  return {
    id: String(book.id),
    title: book.title,
    author: book.author,
    subject: book.subject,
    registration: book.registration,
    block: book.block,
    room: book.room,
    kind: book.kind,
    days: Number(book.days),
    price: Number(book.price),
    note: book.note,
    owner_contact: book.owner_contact,
    account_linked: Boolean(book.owner_user_id)
  };
}

export default async function (req, res) {
  const result = await db.query(
    "SELECT id, title, author, subject, registration, block, room, kind, days, price, note, owner_contact, owner_user_id FROM hostel_books ORDER BY created_at DESC LIMIT 100"
  );
  return res.json(result.rows.map(bookRow));
}