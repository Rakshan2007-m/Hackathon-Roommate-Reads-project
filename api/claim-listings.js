import { db } from "hatchable";

export const access = "user";
export const methods = ["POST"];

function clean(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

async function hash(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

function makeSalt() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
}

export default async function (req, res) {
  const userId = String(req.user.id);
  const pin = clean((req.body || {}).pin, 64);
  if (!/^[0-9]{4}$/.test(pin) && pin.length < 12) {
    return res.status(400).json({ error: "Enter the four-digit PIN or the original PIN from an older listing." });
  }

  const profileResult = await db.query(
    "SELECT registration FROM hostel_student_profiles WHERE user_id=$1",
    [userId]
  );
  if (!profileResult.rows.length) return res.status(409).json({ error: "Complete your student profile before claiming a listing." });
  const registration = profileResult.rows[0].registration;

  const attempt = await db.query(
    "SELECT failed_attempts, locked_until FROM hostel_pin_attempts WHERE registration=$1",
    [registration]
  );
  if (attempt.rows.length && attempt.rows[0].locked_until && new Date(attempt.rows[0].locked_until) > new Date()) {
    return res.status(429).json({ error: "Too many incorrect PINs. Try again in 15 minutes." });
  }

  const found = await db.query(
    "SELECT id, owner_pin_hash, owner_pin_salt FROM hostel_books WHERE registration=$1 AND owner_user_id IS NULL",
    [registration]
  );
  const plainHash = await hash(pin);
  const matched = [];
  for (const book of found.rows) {
    const expected = book.owner_pin_salt ? await hash(book.owner_pin_salt + ":" + pin) : plainHash;
    if (expected === book.owner_pin_hash) matched.push(book);
  }

  if (!matched.length) {
    await db.query(
      "INSERT INTO hostel_pin_attempts (registration, failed_attempts, locked_until) VALUES ($1,1,NULL) ON CONFLICT (registration) DO UPDATE SET failed_attempts=CASE WHEN hostel_pin_attempts.locked_until IS NOT NULL AND hostel_pin_attempts.locked_until <= now() THEN 1 ELSE hostel_pin_attempts.failed_attempts+1 END, locked_until=CASE WHEN hostel_pin_attempts.locked_until IS NOT NULL AND hostel_pin_attempts.locked_until > now() THEN hostel_pin_attempts.locked_until WHEN hostel_pin_attempts.failed_attempts >= 4 THEN now()+interval '15 minutes' ELSE NULL END, updated_at=now()",
      [registration]
    );
    return res.status(403).json({ error: "No unclaimed listing matched that PIN and your registration number." });
  }

  const ids = matched.map(book => Number(book.id));
  const salt = makeSalt();
  const pinHash = await hash(salt + ":" + pin);
  const claimed = await db.query(
    "UPDATE hostel_books SET owner_user_id=$1, owner_pin_hash=$2, owner_pin_salt=$3 WHERE id=ANY($4::bigint[]) AND owner_user_id IS NULL RETURNING id",
    [userId, pinHash, salt, ids]
  );
  const claimedIds = claimed.rows.map(book => Number(book.id));
  if (!claimedIds.length) return res.status(409).json({ error: "Those listings were already claimed. Refresh your account and try again." });

  await db.query(
    "UPDATE hostel_book_requests SET owner_user_id=$1 WHERE book_id=ANY($2::bigint[])",
    [userId, claimedIds]
  );
  await db.query(
    "UPDATE hostel_pin_attempts SET failed_attempts=0, locked_until=NULL, updated_at=now() WHERE registration=$1",
    [registration]
  );

  return res.json({ claimed: claimedIds.length });
}