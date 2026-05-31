# Global Class Offering Booking System

Backend implementation for a simplified live-learning platform where teachers create course offerings with multiple sessions and parents book entire offerings.

## Stack

- Next.js App Router route handlers
- TypeScript
- PostgreSQL
- `pg` for database access
- `date-fns-tz` for IANA timezone conversion and display

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create `.env.local`:

```bash
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?sslmode=require"
```

3. Create or update the database schema:

```bash
npm run migrate
```

4. Run checks:

```bash
npm run lint
npm test
npm run build
```

5. Start locally:

```bash
npm run dev
```

## Data Model

- `Course`: reusable course/class metadata such as Python Coding or Public Speaking.
- `Offering`: a schedulable section of a course.
- `Session`: one concrete meeting interval for an offering. Times are stored as `timestamptz`.
- `Booking`: parent-level booking for a full offering.

Important constraints:

- `Booking(parentId, offeringId)` is unique to prevent duplicate offering bookings.
- `Session` enforces `endTime > startTime`.
- Foreign keys protect course/offering/session/booking relationships.
- Session and booking indexes support conflict checks.

## Timezone Handling

Teacher APIs accept `teacherTimezone` as an IANA timezone such as `Asia/Kolkata` or `America/New_York`.

Sessions may be sent as:

- `localStartTime` and `localEndTime`: interpreted in `teacherTimezone` and converted to UTC for storage.
- `startTime` and `endTime`: parsed as ISO instants, useful for tests and seed data.

Parent and teacher read APIs accept `timezone` and return localized display fields while also returning raw UTC instants.

## Concurrency Strategy

Bookings happen at the offering level. Inside a `SERIALIZABLE` transaction, the booking service:

1. Takes a transaction-scoped advisory lock on `parentId`.
2. Rejects duplicate `(parentId, offeringId)` bookings.
3. Ensures the offering has sessions.
4. Performs an interval-overlap query between incoming offering sessions and all sessions already booked by that parent.
5. Inserts the booking only after validation succeeds.

This allows many parents to book the same offering concurrently while serializing competing booking attempts for the same parent.

## API Reference

### Create Offering

`POST /api/teacher/offerings`

```json
{
  "name": "Saturday Batch",
  "courseTitle": "Python Coding",
  "description": "Introductory Python course",
  "teacherId": "teacher-1",
  "teacherTimezone": "Asia/Kolkata",
  "sessions": [
    {
      "localStartTime": "2026-06-06T18:00:00",
      "localEndTime": "2026-06-06T19:00:00"
    }
  ]
}
```

### Add Sessions To Offering

`POST /api/teacher/offerings/:offeringId/sessions`

```json
{
  "teacherId": "teacher-1",
  "teacherTimezone": "Asia/Kolkata",
  "sessions": [
    {
      "localStartTime": "2026-06-13T18:00:00",
      "localEndTime": "2026-06-13T19:00:00"
    }
  ]
}
```

### Get Teacher Offerings

`GET /api/teacher/offerings?teacherId=teacher-1&timezone=Asia/Kolkata`

By default, only upcoming sessions are returned. Add `includePast=true` to include old sessions.

### Get Available Offerings

`GET /api/parent/offerings?timezone=America/New_York`

Returns available offerings with upcoming sessions localized to the requested timezone.

### Book Offering

`POST /api/parent/book`

```json
{
  "parentId": "parent-1",
  "offeringId": "offering-1"
}
```

Returns `409` when the parent already booked the offering or any session overlaps with an existing booking.

### Get Parent Bookings

`GET /api/parent/bookings?parentId=parent-1&timezone=America/New_York`

Returns booked offerings and all sessions localized to the parent timezone.
