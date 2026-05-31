import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { getErrorMessage, getString, jsonError, readJsonRecord } from '@/lib/api';
import { assertValidTimeZone, normalizeSessions } from '@/lib/time';

export const runtime = 'nodejs';

export async function POST(
  request: Request,
  context: { params: Promise<{ offeringId: string }> }
) {
  const client = await pool.connect();

  try {
    const { offeringId } = await context.params;
    const body = await readJsonRecord(request);
    const teacherId = getString(body.teacherId);
    const teacherTimeZone = getString(body.teacherTimezone) ?? getString(body.teacherTimeZone);

    if (!teacherId || !teacherTimeZone) {
      return jsonError('teacherId and teacherTimezone are required.', 400);
    }

    assertValidTimeZone(teacherTimeZone);
    const sessions = normalizeSessions(body.sessions, teacherId, teacherTimeZone);

    await client.query('BEGIN');

    const offering = await client.query('SELECT id FROM "Offering" WHERE id = $1', [offeringId]);
    if (offering.rowCount === 0) {
      await client.query('ROLLBACK');
      return jsonError('Offering not found.', 404);
    }

    const inserted = [];
    for (const session of sessions) {
      const result = await client.query(
        `INSERT INTO "Session" ("offeringId", "teacherId", "startTime", "endTime")
         VALUES ($1, $2, $3, $4)
         RETURNING id, "offeringId", "teacherId", "startTime", "endTime"`,
        [offeringId, session.teacherId, session.startTime, session.endTime]
      );
      inserted.push(result.rows[0]);
    }

    await client.query('COMMIT');
    return NextResponse.json({ success: true, sessions: inserted }, { status: 201 });
  } catch (err: unknown) {
    await client.query('ROLLBACK');
    return jsonError(getErrorMessage(err), 400);
  } finally {
    client.release();
  }
}
