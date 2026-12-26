import argon2 from "argon2";
import { pool } from "../database/client.js";
import { AppError } from "../utils/errors.js";

function requireDatabase() {
  if (!pool) throw new AppError("Authentication is unavailable while the database is not configured.", 503, "DATABASE_UNAVAILABLE");
}

export async function createStudent({ email, passwordHash, fullName }) {
  requireDatabase();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const userResult = await client.query(
      `INSERT INTO users (email, password_hash, role, status)
       VALUES ($1, $2, 'STUDENT', 'ACTIVE')
       RETURNING id, email, role, status, created_at`,
      [email, passwordHash],
    );
    const user = userResult.rows[0];
    const profileResult = await client.query(
      `INSERT INTO student_profiles (user_id, full_name)
       VALUES ($1, $2)
       RETURNING id, full_name, created_at`,
      [user.id, fullName],
    );
    await client.query("COMMIT");
    return { user, profile: profileResult.rows[0] };
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505") throw new AppError("An account with this email already exists.", 409, "EMAIL_EXISTS");
    throw error;
  } finally {
    client.release();
  }
}

export async function findLoginUser(email) {
  requireDatabase();
  const result = await pool.query(
    `SELECT u.id, u.email, u.password_hash, u.role, u.status, u.last_login_at,
            p.id AS profile_id, p.full_name
       FROM users u
       JOIN student_profiles p ON p.user_id = u.id
      WHERE u.email = $1`,
    [email],
  );
  return result.rows[0] || null;
}

export async function updateLastLogin(userId) {
  requireDatabase();
  await pool.query("UPDATE users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1", [userId]);
}

export async function findUserProfileById(userId) {
  requireDatabase();
  const result = await pool.query(
    `SELECT u.id, u.email, u.role, u.status, u.created_at, u.last_login_at,
            p.id AS profile_id, p.full_name, p.updated_at AS profile_updated_at
       FROM users u
       JOIN student_profiles p ON p.user_id = u.id
      WHERE u.id = $1`,
    [userId],
  );
  return result.rows[0] || null;
}

export async function updateStudentProfileName(userId, fullName) {
  requireDatabase();
  const result = await pool.query(
    `UPDATE student_profiles
        SET full_name = $2, updated_at = NOW()
      WHERE user_id = $1
      RETURNING id, full_name, updated_at`,
    [userId, fullName],
  );
  return result.rows[0] || null;
}

export async function createSession({ sessionIdHash, csrfTokenHash, userId, expiresAt }) {
  requireDatabase();
  await pool.query(
    `INSERT INTO sessions (session_id_hash, csrf_token_hash, user_id, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [sessionIdHash, csrfTokenHash, userId, expiresAt],
  );
}

export async function findSession(sessionIdHash) {
  requireDatabase();
  const result = await pool.query(
    `SELECT s.id, s.user_id, s.csrf_token_hash, s.expires_at,
            u.email, u.role, u.status, p.id AS profile_id, p.full_name
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       JOIN student_profiles p ON p.user_id = u.id
      WHERE s.session_id_hash = $1 AND s.expires_at > NOW()`,
    [sessionIdHash],
  );
  if (!result.rows[0]) return null;
  await pool.query("UPDATE sessions SET last_used_at = NOW() WHERE id = $1", [result.rows[0].id]);
  return result.rows[0];
}

export async function deleteSession(sessionIdHash) {
  requireDatabase();
  await pool.query("DELETE FROM sessions WHERE session_id_hash = $1", [sessionIdHash]);
}

export async function updateSessionCsrfHash(sessionId, csrfTokenHash) {
  requireDatabase();
  await pool.query(
    "UPDATE sessions SET csrf_token_hash = $2, last_used_at = NOW() WHERE id = $1",
    [sessionId, csrfTokenHash],
  );
}

export async function deleteExpiredSessions() {
  requireDatabase();
  await pool.query("DELETE FROM sessions WHERE expires_at <= NOW()");
}

export async function upsertExternalStudent({ provider, externalStudentId, verifiedEmail, displayName, accountStatus = "ACTIVE" }) {
  requireDatabase();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query(
      `SELECT ei.user_id
         FROM external_identities ei
        WHERE ei.provider = $1
          AND (ei.external_student_id = $2 OR ei.verified_email = $3)
        LIMIT 1`,
      [provider, externalStudentId, verifiedEmail],
    );

    let userId;
    let profileId;
    if (existing.rows[0]) {
      userId = existing.rows[0].user_id;
      const profile = await client.query(
        `UPDATE student_profiles SET full_name = $1, updated_at = NOW() WHERE user_id = $2 RETURNING id`,
        [displayName, userId],
      );
      profileId = profile.rows[0]?.id;
      await client.query(
        `UPDATE users SET email = $1, status = $2, updated_at = NOW() WHERE id = $3`,
        [verifiedEmail, accountStatus, userId],
      );
      await client.query(
        `UPDATE external_identities
            SET external_student_id = $1, verified_email = $2, display_name = $3,
                account_status = $4, updated_at = NOW()
          WHERE provider = $5 AND user_id = $6`,
        [externalStudentId, verifiedEmail, displayName, accountStatus, provider, userId],
      );
    } else {
      const user = await client.query(
        `INSERT INTO users (email, role, status)
         VALUES ($1, 'STUDENT', $2)
         RETURNING id, email, role, status`,
        [verifiedEmail, accountStatus],
      );
      userId = user.rows[0].id;
      const profile = await client.query(
        `INSERT INTO student_profiles (user_id, full_name)
         VALUES ($1, $2)
         RETURNING id`,
        [userId, displayName],
      );
      profileId = profile.rows[0].id;
      await client.query(
        `INSERT INTO external_identities
         (user_id, provider, external_student_id, verified_email, display_name, account_status)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [userId, provider, externalStudentId, verifiedEmail, displayName, accountStatus],
      );
    }

    await client.query("COMMIT");
    return {
      id: userId,
      email: verifiedEmail,
      role: "STUDENT",
      status: accountStatus,
      profile: { id: profileId, fullName: displayName },
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function deleteUserSessions(userId) {
  requireDatabase();
  await pool.query("DELETE FROM sessions WHERE user_id = $1", [userId]);
}
