export type IntegrationProvider = 'webhook' | 'email';
export type DeliveryStatus = 'pending' | 'sent' | 'failed';

export interface Integration {
  id: string;
  name: string;
  provider: IntegrationProvider;
  config: Record<string, unknown>;
  /** Empty array means "every form". */
  form_names: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface IntegrationDelivery {
  id: string;
  integration_id: string;
  contact_id: string | null;
  form_name: string | null;
  status: DeliveryStatus;
  attempts: number;
  last_error: string | null;
  payload: Record<string, unknown>;
  next_retry_at: string | null;
  delivered_at: string | null;
  created_at: string;
}

/** What every adapter receives. Shape is stable — it is also the webhook body. */
export interface LeadPayload {
  form: string;
  submittedAt: string;
  contact: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    country: string | null;
    message: string | null;
    service_interest: string | null;
    hair_loss_type: string | null;
    locale: string;
    source_page: string | null;
    utm_source: string | null;
    utm_medium: string | null;
    utm_campaign: string | null;
  };
}

/**
 * Adapters never throw for an expected failure — they return `ok: false` with a
 * reason so the dispatcher can record it and decide whether to retry. They may
 * throw for programmer errors (bad config shape), which the dispatcher catches.
 */
export interface AdapterResult {
  ok: boolean;
  error?: string;
  /** false = do not burn retries on this (bad credentials, malformed config). */
  retryable?: boolean;
}

export interface Adapter {
  readonly provider: IntegrationProvider;
  send(integration: Integration, payload: LeadPayload): Promise<AdapterResult>;
}
