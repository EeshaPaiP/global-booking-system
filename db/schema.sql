CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS "Course" (
  id text PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "Course_title_idx" ON "Course" (title);

CREATE TABLE IF NOT EXISTS "Offering" (
  id text PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  "courseId" text NOT NULL REFERENCES "Course" (id) ON DELETE RESTRICT,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "Offering_courseId_idx" ON "Offering" ("courseId");

CREATE TABLE IF NOT EXISTS "Session" (
  id text PRIMARY KEY DEFAULT gen_random_uuid(),
  "offeringId" text NOT NULL REFERENCES "Offering" (id) ON DELETE CASCADE,
  "teacherId" text NOT NULL,
  "startTime" timestamptz NOT NULL,
  "endTime" timestamptz NOT NULL,
  CONSTRAINT "Session_valid_time_range" CHECK ("endTime" > "startTime")
);

CREATE INDEX IF NOT EXISTS "Session_offeringId_idx" ON "Session" ("offeringId");
CREATE INDEX IF NOT EXISTS "Session_teacher_time_idx" ON "Session" ("teacherId", "startTime", "endTime");
CREATE INDEX IF NOT EXISTS idx_session_time ON "Session" ("startTime", "endTime");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'Session_valid_time_range'
  ) THEN
    ALTER TABLE "Session"
      ADD CONSTRAINT "Session_valid_time_range" CHECK ("endTime" > "startTime");
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "Booking" (
  id text PRIMARY KEY DEFAULT gen_random_uuid(),
  "offeringId" text NOT NULL REFERENCES "Offering" (id) ON DELETE RESTRICT,
  "parentId" text NOT NULL,
  "bookedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS unique_parent_offering ON "Booking" ("parentId", "offeringId");
CREATE INDEX IF NOT EXISTS "Booking_parentId_idx" ON "Booking" ("parentId");
CREATE INDEX IF NOT EXISTS "Booking_offeringId_idx" ON "Booking" ("offeringId");
