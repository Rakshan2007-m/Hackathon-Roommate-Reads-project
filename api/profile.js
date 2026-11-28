import { db } from "hatchable";

export const access = "user";
export const methods = ["GET", "POST"];

function clean(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function profileRow(row) {
  if (!row) return null;
  return {
    display_name: row.display_name,
    registration: row.registration,
    block: row.block,
    room: row.room,
    contact: row.contact
  };
}

export default async function (req, res) {
  const userId = String(req.user.id);

  if (req.method === "GET") {
    const result = await db.query(
      "SELECT display_name, registration, block, room, contact FROM hostel_student_profiles WHERE user_id=$1",
      [userId]
    );
    return res.json({ profile: profileRow(result.rows[0]) });
  }

  const body = req.body || {};
  const displayName = clean(body.display_name, 80);
  const registration = clean(body.registration, 30);
  const block = clean(body.block, 30);
  const room = clean(body.room, 12);
  const contact = clean(body.contact, 120);

  if (!displayName || !registration || !block || !room || !contact) {
    return res.status(400).json({ error: "Add your name, registration number, hostel block, room and contact." });
  }
  if (body.contact_consent !== true && body.contact_consent !== "on") {
    return res.status(400).json({ error: "Please confirm how your contact details are shared before saving." });
  }

  try {
    const saved = await db.query(
      "INSERT INTO hostel_student_profiles (user_id, display_name, registration, block, room, contact) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (user_id) DO UPDATE SET display_name=EXCLUDED.display_name, registration=EXCLUDED.registration, block=EXCLUDED.block, room=EXCLUDED.room, contact=EXCLUDED.contact, updated_at=now() RETURNING display_name, registration, block, room, contact",
      [userId, displayName, registration, block, room, contact]
    );

    await db.query(
      "UPDATE hostel_books SET registration=$1, block=$2, room=$3, owner_contact=$4 WHERE owner_user_id=$5",
      [registration, block, room, contact, userId]
    );

    return res.json({ profile: profileRow(saved.rows[0]) });
  } catch (error) {
    if (error && error.code === "23505") {
      return res.status(409).json({ error: "That registration number is already linked to another account." });
    }
    throw error;
  }
}