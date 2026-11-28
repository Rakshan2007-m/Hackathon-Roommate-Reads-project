import { db } from "hatchable";

export const access = "user";
export const methods = ["GET", "POST", "DELETE"];

const subjects = ["Engineering", "Science", "Fiction", "Business", "Other"];
function clean(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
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
    account_linked: true
  };
}

export default async function (req, res) {
  const userId = String(req.user.id);

  if (req.method === "GET") {
    const result = await db.query(
      "SELECT id, title, author, subject, registration, block, room, kind, days, price, note, owner_contact FROM hostel_books WHERE owner_user_id=$1 ORDER BY created_at DESC",
      [userId]
    );
    return res.json({ listings: result.rows.map(bookRow) });
  }

  if (req.method === "DELETE") {
    const id = Number((req.body || {}).id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Choose a valid listing." });
    const result = await db.query(
      "DELETE FROM hostel_books WHERE id=$1 AND owner_user_id=$2 RETURNING id",
      [id, userId]
    );
    if (!result.rows.length) return res.status(404).json({ error: "That listing is not in your account." });
    return res.json({ ok: true });
  }

  const profileResult = await db.query(
    "SELECT display_name, registration, block, room, contact FROM hostel_student_profiles WHERE user_id=$1",
    [userId]
  );
  const profile = profileResult.rows[0];
  if (!profile) return res.status(409).json({ error: "Complete your student profile before listing a book." });

  const body = req.body || {};
  const title = clean(body.title, 120);
  const author = clean(body.author, 80);
  const subject = subjects.includes(body.subject) ? body.subject : "Other";
  const kind = body.kind === "free" ? "free" : "rental";
  const days = Number(body.days);
  const price = kind === "free" ? 0 : Number(body.price);
  const note = clean(body.note, 180);

  if (!title) return res.status(400).json({ error: "Add a title for the book." });
  if (!Number.isInteger(days) || days < 1 || days > 365 ||
      !Number.isInteger(price) || price < 0 || price > 5000) {
    return res.status(400).json({ error: "Choose a duration of 1–365 days and a fee from ₹0 to ₹5,000." });
  }

  const result = await db.query(
    "INSERT INTO hostel_books (title, author, subject, registration, block, room, kind, days, price, note, owner_contact, owner_user_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id, title, author, subject, registration, block, room, kind, days, price, note, owner_contact",
    [title, author, subject, profile.registration, profile.block, profile.room, kind, days, price, note, profile.contact, userId]
  );
  return res.status(201).json({ book: bookRow(result.rows[0]) });
}