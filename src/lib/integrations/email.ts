import type { Adapter, AdapterResult, Integration, LeadPayload } from './types';

const TIMEOUT_MS = 10_000;
const RESEND_ENDPOINT = 'https://api.resend.com/emails';

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!
  );

const splitAddresses = (value: unknown): string[] =>
  typeof value === 'string'
    ? value.split(',').map((s) => s.trim()).filter(Boolean)
    : Array.isArray(value)
      ? value.filter((v): v is string => typeof v === 'string')
      : [];

function renderHtml(payload: LeadPayload): string {
  const c = payload.contact;
  const rows: [string, string | null][] = [
    ['Naam / Name', c.name],
    ['E-mail', c.email],
    ['Telefoon / Phone', c.phone],
    ['Land / Country', c.country],
    ['Behandeling / Service', c.service_interest],
    ['Norwood', c.hair_loss_type],
    ['Taal / Locale', c.locale],
    ['Bron / Source page', c.source_page],
    ['UTM source', c.utm_source],
    ['UTM medium', c.utm_medium],
    ['UTM campaign', c.utm_campaign],
  ];
  const body = rows
    .filter(([, v]) => v && v.length > 0)
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 14px 6px 0;color:#64748b;white-space:nowrap">${escapeHtml(label)}</td>` +
        `<td style="padding:6px 0;color:#0f172a"><strong>${escapeHtml(value!)}</strong></td></tr>`
    )
    .join('');

  const message = c.message
    ? `<p style="margin:20px 0 6px;color:#64748b">Bericht / Message</p>
       <div style="white-space:pre-wrap;padding:12px 14px;background:#f8fafc;border-radius:8px;color:#0f172a">${escapeHtml(c.message)}</div>`
    : '';

  return `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:600px">
  <h2 style="margin:0 0 4px;color:#0f172a">Nieuwe aanvraag — ${escapeHtml(payload.form)}</h2>
  <p style="margin:0 0 18px;color:#64748b;font-size:13px">${escapeHtml(payload.submittedAt)}</p>
  <table style="border-collapse:collapse;font-size:14px">${body}</table>
  ${message}
  <p style="margin:24px 0 0;color:#94a3b8;font-size:12px">MyHaar · contact id ${escapeHtml(c.id)}</p>
</div>`;
}

/**
 * Sends the lead notification through Resend's REST API. Called with fetch
 * rather than the `resend` SDK so the project gains no new dependency.
 *
 * config:
 *   to   — required; comma-separated string or array
 *   cc   — optional
 *   from — optional; falls back to RESEND_FROM
 *
 * env: RESEND_API_KEY (required), RESEND_FROM (optional)
 */
export const emailAdapter: Adapter = {
  provider: 'email',

  async send(integration: Integration, payload: LeadPayload): Promise<AdapterResult> {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      // Misconfiguration, not a transient fault: retrying changes nothing.
      return { ok: false, error: 'RESEND_API_KEY is not set', retryable: false };
    }

    const to = splitAddresses(integration.config.to);
    if (to.length === 0) return { ok: false, error: 'config.to is empty', retryable: false };

    const cc = splitAddresses(integration.config.cc);
    const from =
      (typeof integration.config.from === 'string' && integration.config.from) ||
      process.env.RESEND_FROM ||
      'MyHaar <onboarding@resend.dev>';

    const subject = `Nieuwe aanvraag — ${payload.contact.name} (${payload.contact.locale})`;

    try {
      const res = await fetch(RESEND_ENDPOINT, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from,
          to,
          ...(cc.length ? { cc } : {}),
          ...(payload.contact.email ? { reply_to: payload.contact.email } : {}),
          subject,
          html: renderHtml(payload),
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.ok) return { ok: true };

      const text = await res.text().catch(() => '');
      return {
        ok: false,
        error: `Resend HTTP ${res.status} ${text.slice(0, 300)}`.trim(),
        // 401/403 = bad key, 422 = unverified domain / bad address. Retrying
        // those just burns quota; 429 and 5xx are worth another attempt.
        retryable: res.status >= 500 || res.status === 429,
      };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err), retryable: true };
    }
  },
};
