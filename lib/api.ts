import { NextResponse } from 'next/server';

export type JsonRecord = Record<string, unknown>;

export function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function getString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unexpected server error';
}

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function readJsonRecord(request: Request): Promise<JsonRecord> {
  const body = (await request.json()) as unknown;
  if (!isRecord(body)) {
    throw new Error('Request body must be a JSON object.');
  }
  return body;
}
