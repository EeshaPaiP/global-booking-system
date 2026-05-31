import { pool } from '@/lib/db';

export function intervalsOverlap(
  firstStart: Date,
  firstEnd: Date,
  secondStart: Date,
  secondEnd: Date
) {
  return firstStart < secondEnd && firstEnd > secondStart;
}

export async function executeSecureBooking(parentId: string, offeringId: string) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE');

    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [parentId]);

    const duplicateCheck = await client.query(
      'SELECT id FROM "Booking" WHERE "parentId" = $1 AND "offeringId" = $2',
      [parentId, offeringId]
    );
    if (duplicateCheck.rowCount && duplicateCheck.rowCount > 0) {
      throw new Error("You have already booked this specific offering batch.");
    }

    const targetedSessions = await client.query(
      'SELECT "startTime", "endTime" FROM "Session" WHERE "offeringId" = $1',
      [offeringId]
    );
    if (targetedSessions.rowCount === 0) {
      throw new Error("Target offering section contains no scheduled active sessions.");
    }

    const conflict = await client.query(
      `SELECT existing."offeringId", existing."startTime", existing."endTime"
       FROM "Session" incoming
       JOIN "Session" existing
         ON incoming."startTime" < existing."endTime"
        AND incoming."endTime" > existing."startTime"
       JOIN "Booking" b ON b."offeringId" = existing."offeringId"
       WHERE incoming."offeringId" = $1
         AND b."parentId" = $2
       LIMIT 1`,
      [offeringId, parentId]
    );

    if (conflict.rowCount && conflict.rowCount > 0) {
      throw new Error(
        `Schedule conflict with an existing booking for offering '${conflict.rows[0].offeringId}'.`
      );
    }

    const insertResult = await client.query(
      'INSERT INTO "Booking" ("parentId", "offeringId") VALUES ($1, $2) RETURNING *',
      [parentId, offeringId]
    );

    await client.query('COMMIT');
    return insertResult.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
