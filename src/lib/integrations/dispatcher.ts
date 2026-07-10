import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
import { webhookAdapter } from './webhook';
import { emailAdapter } from './email';
import type { Adapter, Integration, IntegrationDelivery, LeadPayload } from './types';

const ADAPTERS: Record<string, Adapter> = {
  webhook: webhookAdapter,
  email: emailAdapter,
};

const MAX_ATTEMPTS = 5;
// Exponential backoff per attempt number (1-indexed), capped.
const BACKOFF_MS = [0, 60_000, 5 * 60_000, 30 * 60_000, 2 * 60 * 60_000];

function nextRetry(attempts: number): string | null {
  if (attempts >= MAX_ATTEMPTS) return null; // give up: leave as 'failed'
  const delay = BACKOFF_MS[Math.min(attempts, BACKOFF_MS.length - 1)];
  return new Date(Date.now() + delay).toISOString();
}

/** A form matches an integration when the integration lists it, or lists nothing (= all). */
function matches(integration: Integration, formName: string): boolean {
  return integration.form_names.length === 0 || integration.form_names.includes(formName);
}

/**
 * Runs one delivery: calls the adapter, then records the outcome on the
 * delivery row (sent / failed + next_retry_at). Never throws — a thrown adapter
 * is caught and treated as a retryable failure so one bad integration can't sink
 * a whole batch.
 */
async function runDelivery(
  supabase: SupabaseClient,
  integration: Integration,
  delivery: Pick<IntegrationDelivery, 'id' | 'attempts' | 'form_name'>,
  payload: LeadPayload
): Promise<boolean> {
  const adapter = ADAPTERS[integration.provider];
  const attempts = delivery.attempts + 1;

  let result;
  if (!adapter) {
    result = { ok: false, error: `unknown provider: ${integration.provider}`, retryable: false };
  } else {
    try {
      result = await adapter.send(integration, payload);
    } catch (err) {
      result = { ok: false, error: err instanceof Error ? err.message : String(err), retryable: true };
    }
  }

  if (result.ok) {
    await supabase
      .from('integration_deliveries')
      .update({ status: 'sent', attempts, last_error: null, next_retry_at: null, delivered_at: new Date().toISOString() })
      .eq('id', delivery.id);
    return true;
  }

  const retryable = result.retryable !== false; // default to retryable
  await supabase
    .from('integration_deliveries')
    .update({
      status: 'failed',
      attempts,
      last_error: result.error ?? 'unknown error',
      next_retry_at: retryable ? nextRetry(attempts) : null,
    })
    .eq('id', delivery.id);
  return false;
}

/**
 * Called right after a contact is inserted. Creates one delivery row per active,
 * matching integration and attempts each once. Safe to call from `after()` — it
 * owns its own admin client and swallows its own errors.
 *
 * Returns a small summary for logging/tests.
 */
export async function dispatchLead(
  payload: LeadPayload
): Promise<{ attempted: number; sent: number }> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('integrations')
    .select('*')
    .eq('is_active', true);
  if (error || !data) return { attempted: 0, sent: 0 };

  const targets = (data as Integration[]).filter((i) => matches(i, payload.form));
  if (targets.length === 0) return { attempted: 0, sent: 0 };

  let sent = 0;
  for (const integration of targets) {
    // Record the intent first (outbox): even if the process dies mid-send, the
    // retry sweep will pick this row up.
    const { data: created } = await supabase
      .from('integration_deliveries')
      .insert({
        integration_id: integration.id,
        contact_id: payload.contact.id,
        form_name: payload.form,
        status: 'pending',
        attempts: 0,
        payload: payload as unknown as import('@/types/database').Json,
      })
      .select('id, attempts, form_name')
      .single();
    if (!created) continue;

    const ok = await runDelivery(supabase, integration, created, payload);
    if (ok) sent += 1;
  }

  return { attempted: targets.length, sent };
}

/**
 * Retry sweep for the cron job. Picks up deliveries whose next_retry_at is due
 * and replays them through their integration. Bounded per run so a backlog
 * can't blow the function's time budget.
 */
export async function retryPendingDeliveries(limit = 25): Promise<{ retried: number; sent: number }> {
  const supabase = createAdminClient();
  const nowIso = new Date().toISOString();

  const { data: due } = await supabase
    .from('integration_deliveries')
    .select('*')
    .neq('status', 'sent')
    .not('next_retry_at', 'is', null)
    .lte('next_retry_at', nowIso)
    .order('next_retry_at', { ascending: true })
    .limit(limit);
  if (!due || due.length === 0) return { retried: 0, sent: 0 };

  const rows = due as IntegrationDelivery[];
  const ids = [...new Set(rows.map((r) => r.integration_id))];
  const { data: integrationsData } = await supabase.from('integrations').select('*').in('id', ids);
  const byId = new Map((integrationsData as Integration[] | null ?? []).map((i) => [i.id, i]));

  let sent = 0;
  for (const row of rows) {
    const integration = byId.get(row.integration_id);
    if (!integration || !integration.is_active) {
      // Integration gone or disabled: stop retrying, park the row.
      await supabase.from('integration_deliveries').update({ next_retry_at: null }).eq('id', row.id);
      continue;
    }
    const ok = await runDelivery(supabase, integration, row, row.payload as unknown as LeadPayload);
    if (ok) sent += 1;
  }
  return { retried: rows.length, sent };
}

/** Adapter access for the admin "send test" action. */
export function getAdapter(provider: string): Adapter | undefined {
  return ADAPTERS[provider];
}
