import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { getErrorMessage, getString, jsonError, readJsonRecord } from '@/lib/api';
import { assertValidTimeZone, formatSessionForTimeZone, normalizeSessions } from '@/lib/time';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const client = await pool.connect();
  try {
    const body = await readJsonRecord(request);
    const name = getString(body.name);
    const courseTitle = getString(body.courseTitle);
    const description = getString(body.description);
    const teacherId = getString(body.teacherId);
    const teacherTimeZone = getString(body.teacherTimezone) ?? getString(body.teacherTimeZone);

    if (!name || !courseTitle || !teacherId || !teacherTimeZone) {
      return jsonError('name, courseTitle, teacherId, and teacherTimezone are required.', 400);
    }

    assertValidTimeZone(teacherTimeZone);
    const sessions = normalizeSessions(body.sessions, teacherId, teacherTimeZone);

    await client.query('BEGIN');

    const courseRes = await client.query('SELECT id FROM "Course" WHERE "title" = $1', [courseTitle]);
    let courseId = courseRes.rows[0]?.id;

    if (!courseId) {
      const newCourse = await client.query(
        'INSERT INTO "Course" ("title", "description") VALUES ($1, $2) RETURNING id',
        [courseTitle, description]
      );
      courseId = newCourse.rows[0].id;
    }

    const offeringRes = await client.query(
      'INSERT INTO "Offering" ("name", "courseId") VALUES ($1, $2) RETURNING *',
      [name, courseId]
    );
    const offering = offeringRes.rows[0];

    for (const s of sessions) {
      await client.query(
        'INSERT INTO "Session" ("offeringId", "teacherId", "startTime", "endTime") VALUES ($1, $2, $3, $4)',
        [offering.id, s.teacherId, s.startTime, s.endTime]
      );
    }

    await client.query('COMMIT');
    return NextResponse.json({ success: true, offering }, { status: 201 });
  } catch (err: unknown) {
    await client.query('ROLLBACK');
    return jsonError(getErrorMessage(err), 400);
  } finally {
    client.release();
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const teacherId = searchParams.get('teacherId')?.trim();
    const timeZone = searchParams.get('timezone')?.trim() || 'UTC';
    const includePast = searchParams.get('includePast') === 'true';

    if (!teacherId) {
      return jsonError('teacherId query parameter is required.', 400);
    }

    assertValidTimeZone(timeZone);

    const result = await pool.query(
      `SELECT o.id, o.name, c.title AS course,
              coalesce(json_agg(json_build_object(
                'id', s.id,
                'teacherId', s."teacherId",
                'startTime', s."startTime",
                'endTime', s."endTime"
              ) ORDER BY s."startTime") FILTER (WHERE s.id IS NOT NULL), '[]') AS sessions
       FROM "Offering" o
       JOIN "Course" c ON o."courseId" = c.id
       JOIN "Session" s ON s."offeringId" = o.id
       WHERE s."teacherId" = $1
         AND ($2::boolean OR s."endTime" >= now())
       GROUP BY o.id, c.title
       ORDER BY min(s."startTime")`,
      [teacherId, includePast]
    );

    const offerings = result.rows.map((offering) => ({
      id: String(offering.id),
      name: String(offering.name),
      course: String(offering.course),
      sessions: (offering.sessions as unknown[]).map((session) =>
        formatSessionForTimeZone(session as Parameters<typeof formatSessionForTimeZone>[0], timeZone)
      ),
    }));

    return NextResponse.json(offerings);
  } catch (err: unknown) {
    return jsonError(getErrorMessage(err), 400);
  }
}
