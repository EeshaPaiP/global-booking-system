import { NextResponse } from 'next/server';
import { executeSecureBooking } from '@/services/bookingService';
import { getErrorMessage, getString, jsonError, readJsonRecord } from '@/lib/api';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const body = await readJsonRecord(request);
    const parentId = getString(body.parentId);
    const offeringId = getString(body.offeringId);

    if (!parentId || !offeringId) {
      return jsonError('parentId and offeringId are required.', 400);
    }

    const summary = await executeSecureBooking(parentId, offeringId);
    return NextResponse.json({ success: true, data: summary }, { status: 201 });
  } catch (err: unknown) {
    return jsonError(getErrorMessage(err), 409);
  }
}
