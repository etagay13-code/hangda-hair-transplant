import { NextRequest, NextResponse } from 'next/server';
import { retryPendingDeliveries } from '@/lib/integrations/dispatcher';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Retries integration deliveries whose backoff has elapsed. Triggered by the
 * Vercel cron in vercel.json (daily on Hobby; the first send already happened
 * inline via after(), so this only mops up transient failures).
 *
 * Auth: Vercel cron sends `Authorization: Bearer $CRON_SECRET`. We reject
 * anything else so the endpoint can't be run by the public. When CRON_SECRET is
 * unset (local dev) the check is skipped.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = request.headers.get('authorization');
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  try {
    const result = await retryPendingDeliveries();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error('Retry sweep error:', err);
    return NextResponse.json({ ok: false, error: 'sweep failed' }, { status: 500 });
  }
}
