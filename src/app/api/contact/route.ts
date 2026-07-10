import { after, NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { routing } from '@/i18n/routing';
import { dispatchLead } from '@/lib/integrations/dispatcher';
import type { LeadPayload } from '@/lib/integrations/types';
import type { ApiResponse, ContactFormPayload } from '@/types';

/** Maps a persisted contacts row to the stable payload every adapter receives. */
function toLeadPayload(form: string, row: Record<string, unknown>): LeadPayload {
  const s = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
  return {
    form,
    submittedAt: (s(row.created_at) ?? new Date().toISOString()),
    contact: {
      id: String(row.id),
      name: String(row.name ?? ''),
      email: s(row.email),
      phone: s(row.phone),
      country: s(row.country),
      message: s(row.message),
      service_interest: s(row.service_interest),
      hair_loss_type: s(row.hair_loss_type),
      locale: s(row.locale) ?? 'en',
      source_page: s(row.source_page),
      utm_source: s(row.utm_source),
      utm_medium: s(row.utm_medium),
      utm_campaign: s(row.utm_campaign),
    },
  };
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const contactSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().max(40).optional().or(z.literal('')),
  country: z.string().max(80).optional().or(z.literal('')),
  message: z.string().max(4000).optional().or(z.literal('')),
  service_interest: z.string().max(120).optional().or(z.literal('')),
  hair_loss_type: z.string().max(80).optional().or(z.literal('')),
  source_page: z.string().max(500).optional().or(z.literal('')),
  utm_source: z.string().max(120).optional().or(z.literal('')),
  utm_medium: z.string().max(120).optional().or(z.literal('')),
  utm_campaign: z.string().max(120).optional().or(z.literal('')),
  // Derived from the routing config so adding a locale can never again silently
  // reject that locale's submissions. 'ar' was missing here from the day Arabic
  // shipped: every Arabic lead was rejected with a 422.
  locale: z.enum(routing.locales).optional(),
  form_name: z.string().max(60).optional(),
  // honeypot
  website: z.string().max(0).optional(),
});

function nullable(value?: string) {
  return value && value.length > 0 ? value : null;
}

export async function POST(request: NextRequest) {
  try {
    const json = await request.json().catch(() => null);
    if (!json) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: 'Invalid JSON body' },
        { status: 400 }
      );
    }

    const parsed = contactSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json<ApiResponse>(
        { success: false, error: 'Validation failed' },
        { status: 422 }
      );
    }

    const payload = parsed.data as ContactFormPayload & { form_name?: string };
    const formName = (json.form_name as string) || 'contact';

    const supabase = createAdminClient();

    const { data: inserted, error: insertError } = await supabase
      .from('contacts')
      .insert({
        name: payload.name,
        email: nullable(payload.email),
        phone: nullable(payload.phone),
        country: nullable(payload.country),
        message: nullable(payload.message),
        service_interest: nullable(payload.service_interest),
        hair_loss_type: nullable(payload.hair_loss_type),
        source_page: nullable(payload.source_page),
        utm_source: nullable(payload.utm_source),
        utm_medium: nullable(payload.utm_medium),
        utm_campaign: nullable(payload.utm_campaign),
        locale: payload.locale ?? 'en',
        status: 'new',
      })
      .select()
      .single();

    if (insertError) {
      console.error('Contact insert error:', insertError);
      return NextResponse.json<ApiResponse>(
        { success: false, error: 'Could not save submission' },
        { status: 500 }
      );
    }

    // success_url still comes from form_redirects (unchanged behaviour).
    const { data: redirect } = await supabase
      .from('form_redirects')
      .select('success_url')
      .eq('form_name', formName)
      .eq('is_active', true)
      .maybeSingle();

    // Fan the lead out to every active integration (CRM webhooks, email) after
    // the response is sent. `after()` keeps the serverless invocation alive
    // until dispatch settles — a bare `void` promise can be frozen mid-flight.
    // Each delivery is recorded in integration_deliveries, so a transient
    // failure is retried by the cron sweep rather than lost.
    if (inserted) {
      const lead = toLeadPayload(formName, inserted);
      after(async () => {
        try {
          await dispatchLead(lead);
        } catch (err) {
          console.error('Lead dispatch error:', err);
        }
      });
    }

    return NextResponse.json<ApiResponse>({
      success: true,
      data: {
        id: inserted?.id,
        success_url: redirect?.success_url ?? null,
      },
      message: 'Submission received',
    });
  } catch (err) {
    console.error('Contact route error:', err);
    return NextResponse.json<ApiResponse>(
      { success: false, error: 'Server error' },
      { status: 500 }
    );
  }
}
