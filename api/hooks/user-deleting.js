import { db } from "hatchable";

export const access = "scheduler";
export const methods = ["POST"];

export default async function (req, res) {
  if (req.headers["x-hatchable-trigger"] !== "user-deleting") {
    return res.status(403).json({ error: "Platform-invoked only." });
  }

  const user = (req.body || {}).user;
  if (!user || typeof user.id !== "string") {
    return res.status(400).json({ error: "Missing account identity." });
  }

  await db.transaction([
    { sql: "DELETE FROM hostel_book_requests WHERE borrower_user_id=$1 OR owner_user_id=$1", params: [user.id] },
    { sql: "DELETE FROM hostel_books WHERE owner_user_id=$1", params: [user.id] },
    { sql: "DELETE FROM hostel_student_profiles WHERE user_id=$1", params: [user.id] }
  ]);

  return res.json({ ok: true });
}