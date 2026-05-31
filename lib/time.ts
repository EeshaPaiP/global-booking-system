import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { getString, isRecord } from '@/lib/api';

const DISPLAY_FORMAT = 'yyyy-MM-dd hh:mm a (z)';

export type NormalizedSessionInput = {
  teacherId: string;
  startTime: Date;
  endTime: Date;
};

export type SessionRow = {
  id: string;
  teacherId: string;
  startTime: Date | string;
  endTime: Date | string;
};

export function assertValidTimeZone(timeZone: string): void {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date());
  } catch {
    throw new Error(`Invalid IANA timezone: ${timeZone}`);
  }
}

export function formatSessionForTimeZone(session: SessionRow, timeZone: string) {
  const start = new Date(session.startTime);
  const end = new Date(session.endTime);

  return {
    id: session.id,
    teacherId: session.teacherId,
    localDisplayStart: formatInTimeZone(start, timeZone, DISPLAY_FORMAT),
    localDisplayEnd: formatInTimeZone(end, timeZone, DISPLAY_FORMAT),
    rawUtcStart: start.toISOString(),
    rawUtcEnd: end.toISOString(),
  };
}

export function normalizeSessions(
  rawSessions: unknown,
  defaultTeacherId: string,
  teacherTimeZone: string
): NormalizedSessionInput[] {
  if (!Array.isArray(rawSessions) || rawSessions.length === 0) {
    throw new Error('sessions must be a non-empty array.');
  }

  return rawSessions.map((raw, index) => {
    if (!isRecord(raw)) {
      throw new Error(`sessions[${index}] must be an object.`);
    }

    const teacherId = getString(raw.teacherId) ?? defaultTeacherId;
    const localStart = getString(raw.localStartTime);
    const localEnd = getString(raw.localEndTime);
    const startInput = getString(raw.startTime);
    const endInput = getString(raw.endTime);

    const startTime = localStart
      ? fromZonedTime(localStart, teacherTimeZone)
      : parseIsoDate(startInput, `sessions[${index}].startTime`);
    const endTime = localEnd
      ? fromZonedTime(localEnd, teacherTimeZone)
      : parseIsoDate(endInput, `sessions[${index}].endTime`);

    if (Number.isNaN(startTime.getTime()) || Number.isNaN(endTime.getTime())) {
      throw new Error(`sessions[${index}] contains an invalid date.`);
    }

    if (endTime <= startTime) {
      throw new Error(`sessions[${index}].endTime must be after startTime.`);
    }

    return { teacherId, startTime, endTime };
  });
}

function parseIsoDate(value: string | undefined, fieldName: string): Date {
  if (!value) {
    throw new Error(`${fieldName} is required.`);
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`${fieldName} must be a valid ISO date.`);
  }

  return parsed;
}
