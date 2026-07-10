'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

// Whitelist the keys the integrations form can touch — guards against a
// stray FormData entry overwriting unrelated settings.
const ALLOWED_KEYS = new Set([
  'ga_measurement_id',
  'gtm_id',
  'meta_pixel_id',
  'search_console_verification',
  'bing_site_verification',
  'yandex_verification',
  'hotjar_id',
  'clarity_id',
  'custom_head_html',
  'custom_body_html',
]);

/**
 * Upserts every integrations setting in one round-trip. Locale is always
 * 'all' for tracking codes (the same GA/GTM ID applies to every language).
 */
export async function saveIntegrations(formData: FormData) {
  const supabase = await createClient();
  const updates: Array<{ key: string; value: string }> = [];
  for (const [key, raw] of formData.entries()) {
    if (!ALLOWED_KEYS.has(key)) continue;
    const value = ((raw as string | null) ?? '').trim();
    updates.push({ key, value });
  }

  for (const u of updates) {
    const { error } = await supabase
      .from('site_settings')
      .upsert(
        {
          key: u.key,
          value: u.value || null,
          category: 'tracking',
          locale: 'all',
        },
        { onConflict: 'key,locale' }
      );
    if (error) throw new Error(error.message);
  }

  revalidatePath('/admin/integrations');
  // Tracking is read in the root layout, so flush every cached page.
  revalidatePath('/', 'layout');
}

// ── CRM / e-posta entegrasyonları ────────────────────────────────────────────

import { createAdminClient } from '@/lib/supabase/admin';
import { dispatchLead, getAdapter } from '@/lib/integrations/dispatcher';
import type { Integration, LeadPayload } from '@/lib/integrations/types';
import type { Json } from '@/types/database';

function parseFormNames(raw: FormDataEntryValue | null): string[] {
  return String(raw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Turns the flat form fields into the provider-specific `config` jsonb. */
function buildConfig(provider: string, form: FormData): Json {
  if (provider === 'webhook') {
    const cfg: Record<string, string> = { url: String(form.get('url') ?? '').trim() };
    const secret = String(form.get('secret') ?? '').trim();
    if (secret) cfg.secret = secret;
    return cfg as Json;
  }
  if (provider === 'email') {
    const cfg: Record<string, string> = { to: String(form.get('to') ?? '').trim() };
    const cc = String(form.get('cc') ?? '').trim();
    const from = String(form.get('from') ?? '').trim();
    if (cc) cfg.cc = cc;
    if (from) cfg.from = from;
    return cfg as Json;
  }
  return {} as Json;
}

export async function createIntegration(form: FormData) {
  const provider = String(form.get('provider') ?? '');
  if (provider !== 'webhook' && provider !== 'email') throw new Error('Invalid provider');

  const supabase = createAdminClient();
  const { error } = await supabase.from('integrations').insert({
    name: String(form.get('name') ?? '').trim() || `${provider} integration`,
    provider,
    config: buildConfig(provider, form),
    form_names: parseFormNames(form.get('form_names')),
    is_active: form.get('is_active') === 'on',
  });
  if (error) throw new Error(error.message);
  revalidatePath('/admin/integrations');
}

export async function updateIntegration(form: FormData) {
  const id = String(form.get('id') ?? '');
  const provider = String(form.get('provider') ?? '');
  if (!id) throw new Error('Missing id');
  if (provider !== 'webhook' && provider !== 'email') throw new Error('Invalid provider');

  const supabase = createAdminClient();
  const { error } = await supabase
    .from('integrations')
    .update({
      name: String(form.get('name') ?? '').trim() || `${provider} integration`,
      provider,
      config: buildConfig(provider, form),
      form_names: parseFormNames(form.get('form_names')),
      is_active: form.get('is_active') === 'on',
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/integrations');
}

export async function deleteIntegration(id: string) {
  const supabase = createAdminClient();
  const { error } = await supabase.from('integrations').delete().eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/integrations');
}

/**
 * Sends a synthetic lead through one integration so the admin can confirm the
 * wiring without waiting for a real form submission. Returns nothing on success
 * and throws (surfaced by the form) on failure.
 */
export async function testIntegration(id: string) {
  const supabase = createAdminClient();
  const { data } = await supabase.from('integrations').select('*').eq('id', id).single();
  if (!data) throw new Error('Integration not found');
  const integration = data as Integration;
  const adapter = getAdapter(integration.provider);
  if (!adapter) throw new Error(`No adapter for ${integration.provider}`);

  const sample: LeadPayload = {
    form: integration.form_names[0] ?? 'contact',
    submittedAt: new Date().toISOString(),
    contact: {
      id: '00000000-0000-0000-0000-000000000000',
      name: 'MyHaar test lead',
      email: 'test@myhaar.com',
      phone: '+31 6 12 34 56 78',
      country: 'Netherlands',
      message: 'Bu bir test gönderimidir — göz ardı edilebilir.',
      service_interest: 'dhi-hair-transplant',
      hair_loss_type: 'norwood-3',
      locale: 'nl',
      source_page: '/admin/integrations',
      utm_source: 'admin-test',
      utm_medium: null,
      utm_campaign: null,
    },
  };
  const result = await adapter.send(integration, sample);
  if (!result.ok) throw new Error(result.error ?? 'Test failed');
  revalidatePath('/admin/integrations');
}

/** Re-attempts one failed delivery immediately from the admin table. */
export async function retryDelivery(id: string) {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from('integration_deliveries')
    .select('*')
    .eq('id', id)
    .single();
  if (!data) throw new Error('Delivery not found');

  const { data: integrationData } = await supabase
    .from('integrations')
    .select('*')
    .eq('id', data.integration_id)
    .single();
  if (!integrationData) throw new Error('Integration gone');

  const integration = integrationData as Integration;
  const adapter = getAdapter(integration.provider);
  if (!adapter) throw new Error(`No adapter for ${integration.provider}`);

  const result = await adapter.send(integration, data.payload as unknown as LeadPayload);
  await supabase
    .from('integration_deliveries')
    .update(
      result.ok
        ? { status: 'sent', attempts: data.attempts + 1, last_error: null, next_retry_at: null, delivered_at: new Date().toISOString() }
        : { status: 'failed', attempts: data.attempts + 1, last_error: result.error ?? 'unknown', next_retry_at: null }
    )
    .eq('id', id);
  revalidatePath('/admin/integrations');
}

// dispatchLead is re-exported so a future "resend all" admin action can reach it.
export { dispatchLead };
