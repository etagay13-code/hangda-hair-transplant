import { createHmac } from 'node:crypto';
import type { Adapter, AdapterResult, Integration, LeadPayload } from './types';

const TIMEOUT_MS = 10_000;

/**
 * Generic outbound webhook. This is the CRM integration: point it at a Zapier /
 * Make / n8n hook and that platform forwards the lead into HubSpot, Pipedrive,
 * Salesforce, Zoho — whatever the clinic actually uses. No CRM-specific code
 * lives here, so nothing rots when a vendor changes their API.
 *
 * config:
 *   url     — required, https
 *   secret  — optional; when set we sign the body so the receiver can verify it
 *   headers — optional flat map of extra request headers
 */
export const webhookAdapter: Adapter = {
  provider: 'webhook',

  async send(integration: Integration, payload: LeadPayload): Promise<AdapterResult> {
    const url = typeof integration.config.url === 'string' ? integration.config.url.trim() : '';
    if (!url) return { ok: false, error: 'config.url is empty', retryable: false };

    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return { ok: false, error: `config.url is not a valid URL: ${url}`, retryable: false };
    }
    // Refuse to POST leads over plaintext. `localhost` stays allowed for dev.
    if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost') {
      return { ok: false, error: 'webhook url must use https', retryable: false };
    }

    const body = JSON.stringify(payload);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': 'MyHaar-Integrations/1.0',
    };

    const extra = integration.config.headers;
    if (extra && typeof extra === 'object' && !Array.isArray(extra)) {
      for (const [k, v] of Object.entries(extra as Record<string, unknown>)) {
        if (typeof v === 'string') headers[k] = v;
      }
    }

    const secret = typeof integration.config.secret === 'string' ? integration.config.secret : '';
    if (secret) {
      // Receiver recomputes this over the raw body to prove the call is ours.
      headers['X-MyHaar-Signature'] = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.ok) return { ok: true };

      const text = await res.text().catch(() => '');
      return {
        ok: false,
        error: `HTTP ${res.status} ${text.slice(0, 300)}`.trim(),
        // 4xx means the receiver rejected the request as-is; retrying the same
        // body will fail identically. 429 is the exception — it means "later".
        retryable: res.status >= 500 || res.status === 429,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      // Timeouts and DNS/connection failures are transient by nature.
      return { ok: false, error: message, retryable: true };
    }
  },
};
