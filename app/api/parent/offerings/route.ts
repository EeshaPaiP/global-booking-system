import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { getErrorMessage, jsonError } from '@/lib/api';
import { assertValidTimeZone, formatSessionForTimeZone } from '@/lib/time';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tz = searchParams.get('timezone') || 'UTC';
    const includePast = searchParams.get('includePast') === 'true';

    assertValidTimeZone(tz);

    const aggregatedCatalog = await pool.query(`
      SELECT o.id, o.name, c.title as course,
             coalesce(json_agg(json_build_object(
               'id', s.id,
               'teacherId', s."teacherId",
               'startTime', s."startTime",
               'endTime', s."endTime"
             ) ORDER BY s."startTime") FILTER (WHERE s.id IS NOT NULL), '[]') as sessions
      FROM "Offering" o
      JOIN "Course" c ON o."courseId" = c.id
      LEFT JOIN "Session" s ON s."offeringId" = o.id
        AND ($1::boolean OR s."endTime" >= now())
      GROUP BY o.id, c.title
      HAVING count(s.id) > 0
      ORDER BY min(s."startTime")
    `, [includePast]);

    const formattedPayload = aggregatedCatalog.rows.map(offering => ({
      id: String(offering.id),
      name: String(offering.name),
      course: String(offering.course),
      sessions: (offering.sessions as unknown[]).map((session) =>
        formatSessionForTimeZone(session as Parameters<typeof formatSessionForTimeZone>[0], tz)
      ),
    }));

    return NextResponse.json(formattedPayload);
  } catch (err: unknown) {
    return jsonError(getErrorMessage(err), 400);
  }
}
