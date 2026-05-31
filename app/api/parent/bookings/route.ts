import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { getErrorMessage, jsonError } from '@/lib/api';
import { assertValidTimeZone, formatSessionForTimeZone } from '@/lib/time';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const parentId = searchParams.get('parentId')?.trim();
    const timeZone = searchParams.get('timezone')?.trim() || 'UTC';

    if (!parentId) {
      return jsonError('parentId query parameter is required.', 400);
    }

    assertValidTimeZone(timeZone);

    const userBookings = await pool.query(
      `SELECT b.id, b."bookedAt", o.id AS "offeringId", o.name AS "offeringName",
              c.title AS course,
              coalesce(json_agg(json_build_object(
                'id', s.id,
                'teacherId', s."teacherId",
                'startTime', s."startTime",
                'endTime', s."endTime"
              ) ORDER BY s."startTime"), '[]') AS sessions
       FROM "Booking" b
       JOIN "Offering" o ON b."offeringId" = o.id
       JOIN "Course" c ON o."courseId" = c.id
       JOIN "Session" s ON s."offeringId" = o.id
       WHERE b."parentId" = $1
       GROUP BY b.id, b."bookedAt", o.id, o.name, c.title
       ORDER BY b."bookedAt" DESC`,
      [parentId]
    );

    const bookings = userBookings.rows.map((booking) => ({
      id: String(booking.id),
      bookedAt: new Date(booking.bookedAt).toISOString(),
      offeringId: String(booking.offeringId),
      offeringName: String(booking.offeringName),
      course: String(booking.course),
      sessions: (booking.sessions as unknown[]).map((session) =>
        formatSessionForTimeZone(session as Parameters<typeof formatSessionForTimeZone>[0], timeZone)
      ),
    }));

    return NextResponse.json(bookings);
  } catch (err: unknown) {
    return jsonError(getErrorMessage(err), 400);
  }
}
