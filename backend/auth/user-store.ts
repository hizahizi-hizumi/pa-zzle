const ACCESS_IDENTITY_KIND = "access_sub";

function selectUserId(
  db: D1Database,
  accessSubject: string,
): D1PreparedStatement {
  return db
    .prepare("SELECT user_id FROM identities WHERE kind = ?1 AND subject = ?2")
    .bind(ACCESS_IDENTITY_KIND, accessSubject);
}

async function createUser(
  db: D1Database,
  accessSubject: string,
  now: number,
): Promise<string> {
  const userId = crypto.randomUUID();
  // 同じ人の最初の送信が重なっても、先に作られた利用者だけが残る。
  const results = await db.batch<{ user_id: string }>([
    db
      .prepare(
        `INSERT INTO users (id, created_at, last_seen_at)
         SELECT ?1, ?2, ?2 WHERE NOT EXISTS (
           SELECT 1 FROM identities WHERE kind = ?3 AND subject = ?4)`,
      )
      .bind(userId, now, ACCESS_IDENTITY_KIND, accessSubject),
    db
      .prepare(
        `INSERT INTO identities (kind, subject, user_id, created_at)
         SELECT ?1, ?2, id, ?3 FROM users WHERE id = ?4`,
      )
      .bind(ACCESS_IDENTITY_KIND, accessSubject, now, userId),
    selectUserId(db, accessSubject),
  ]);
  const resolved = results[2]?.results[0];
  if (!resolved) {
    throw new Error("Created user has no identity");
  }
  return resolved.user_id;
}

export async function resolveUserId(
  db: D1Database,
  accessSubject: string,
  now: number,
): Promise<string> {
  const known = await selectUserId(db, accessSubject).first<string>("user_id");
  return known ?? createUser(db, accessSubject, now);
}

export async function isMergedInto(
  db: D1Database,
  previousUserId: string,
  userId: string,
): Promise<boolean> {
  const merged = await db
    .prepare("SELECT 1 FROM users WHERE id = ?1 AND merged_into = ?2")
    .bind(previousUserId, userId)
    .first();
  return merged !== null;
}

export function touchUser(
  db: D1Database,
  userId: string,
  now: number,
): D1PreparedStatement {
  const oneDayMs = 24 * 60 * 60 * 1000;
  return db
    .prepare(
      "UPDATE users SET last_seen_at = ?2 WHERE id = ?1 AND last_seen_at <= ?3",
    )
    .bind(userId, now, now - oneDayMs);
}
