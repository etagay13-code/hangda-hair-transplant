import { BarChart3, Search, Flame, Settings, Webhook } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { PageHeader } from '@/components/admin/Toolbar';
import { AdminTopbar } from '@/components/admin/AdminTopbar';
import { DeleteButton } from '@/components/admin/DeleteButton';
import {
  saveIntegrations,
  createIntegration,
  updateIntegration,
  deleteIntegration,
  testIntegration,
  retryDelivery,
} from './actions';
import type { Integration, IntegrationDelivery } from '@/lib/integrations/types';
import type { SiteSetting } from '@/types';

export const dynamic = 'force-dynamic';

interface Field {
  key: string;
  label: string;
  description: string;
  placeholder: string;
  helpLink?: { href: string; label: string };
  multiline?: boolean;
}

const FIELDS: Field[] = [
  {
    key: 'gtm_id',
    label: 'Google Tag Manager',
    description:
      'GTM container ID — diğer tüm üçüncü-taraf etiketlerini buradan yönetebilirsiniz.',
    placeholder: 'GTM-XXXXXXX',
    helpLink: {
      href: 'https://tagmanager.google.com',
      label: 'tagmanager.google.com',
    },
  },
  {
    key: 'ga_measurement_id',
    label: 'Google Analytics 4',
    description:
      'GA4 Measurement ID — sayfa görüntülemeleri ve form gönderimleri otomatik tetiklenir.',
    placeholder: 'G-XXXXXXXXXX',
    helpLink: {
      href: 'https://analytics.google.com',
      label: 'analytics.google.com',
    },
  },
  {
    key: 'meta_pixel_id',
    label: 'Meta (Facebook) Pixel',
    description:
      'Facebook / Instagram reklamlarının dönüşümlerini takip etmek için Pixel ID.',
    placeholder: '1234567890123456',
    helpLink: {
      href: 'https://business.facebook.com/events_manager',
      label: 'business.facebook.com',
    },
  },
  {
    key: 'search_console_verification',
    label: 'Google Search Console',
    description:
      'Site doğrulama meta tag içeriği. Sadece content="..." kısmındaki kodu yapıştırın.',
    placeholder: 'XXXXXXXXXXXXXXXXX',
    helpLink: {
      href: 'https://search.google.com/search-console',
      label: 'search.google.com/search-console',
    },
  },
  {
    key: 'bing_site_verification',
    label: 'Bing Webmaster Tools',
    description: 'Bing site doğrulama kodu.',
    placeholder: 'XXXXXXXXXX',
    helpLink: {
      href: 'https://www.bing.com/webmasters',
      label: 'bing.com/webmasters',
    },
  },
  {
    key: 'yandex_verification',
    label: 'Yandex Webmaster',
    description: 'Yandex site doğrulama kodu (gerekirse).',
    placeholder: 'XXXXXXXXXX',
  },
  {
    key: 'hotjar_id',
    label: 'Hotjar',
    description: 'Hotjar Site ID — ısı haritaları ve oturum kayıtları için.',
    placeholder: '1234567',
    helpLink: { href: 'https://hotjar.com', label: 'hotjar.com' },
  },
  {
    key: 'clarity_id',
    label: 'Microsoft Clarity',
    description: 'Clarity Project ID — ücretsiz oturum kayıt + ısı haritası.',
    placeholder: 'abcdefghij',
    helpLink: {
      href: 'https://clarity.microsoft.com',
      label: 'clarity.microsoft.com',
    },
  },
];

const HTML_FIELDS: Field[] = [
  {
    key: 'custom_head_html',
    label: 'Özel HTML — <head> içine',
    description:
      'Sayfanın <head> bölümüne her sayfada eklenir. Buraya doğrulama meta tag\'leri, üçüncü-taraf script\'ler veya analytics snippet\'i yapıştırabilirsiniz.',
    placeholder: '<script src="..."></script>\n<meta name="..." content="..." />',
    multiline: true,
  },
  {
    key: 'custom_body_html',
    label: 'Özel HTML — </body> öncesi',
    description:
      'Sayfanın sonuna her sayfada eklenir. Buraya canlı sohbet widget\'ı, retargeting pixel\'leri veya sayfa sonu script\'leri ekleyebilirsiniz.',
    placeholder: '<script src="..."></script>',
    multiline: true,
  },
];

export default async function IntegrationsPage() {
  const supabase = await createClient();
  const [{ data }, { data: integrationsData }, { data: deliveriesData }] = await Promise.all([
    supabase.from('site_settings').select('*').eq('category', 'tracking').eq('locale', 'all'),
    supabase.from('integrations').select('*').order('created_at', { ascending: false }),
    supabase
      .from('integration_deliveries')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20),
  ]);
  const rows = (data ?? []) as SiteSetting[];
  const valueOf = (key: string) =>
    rows.find((r) => r.key === key)?.value ?? '';
  const integrations = (integrationsData ?? []) as Integration[];
  const deliveries = (deliveriesData ?? []) as IntegrationDelivery[];

  return (
    <>
      <AdminTopbar crumb="Entegrasyonlar" hideLocale />
      <div className="px-8 py-8">
        <PageHeader
          title="Entegrasyonlar"
          description="Google Tag Manager, Analytics, Pixel, arama motoru doğrulamaları ve özel HTML kodları. Buradaki değişiklikler tüm sayfalarda her dil için anında yayınlanır."
        />

        <form action={saveIntegrations} className="mt-8 space-y-6">
          <section className="admin-card overflow-hidden">
            <header className="border-b border-slate-800 bg-slate-900/40 px-6 py-4">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                <BarChart3 size={20} strokeWidth={1.8} className="text-[var(--color-primary)]" />
                <span>Analytics & Pazarlama Tag&apos;leri</span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                ID girip kaydedin — script otomatik enjekte edilir.
              </p>
            </header>
            <div className="grid gap-5 p-6 sm:grid-cols-2">
              {FIELDS.slice(0, 3).map((f) => (
                <IntegrationField key={f.key} field={f} value={valueOf(f.key)} />
              ))}
            </div>
          </section>

          <section className="admin-card overflow-hidden">
            <header className="border-b border-slate-800 bg-slate-900/40 px-6 py-4">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                <Search size={20} strokeWidth={1.8} className="text-[var(--color-primary)]" />
                <span>Arama Motoru Doğrulamaları</span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Search Console / Bing / Yandex için meta tag içerikleri.
              </p>
            </header>
            <div className="grid gap-5 p-6 sm:grid-cols-3">
              {FIELDS.slice(3, 6).map((f) => (
                <IntegrationField key={f.key} field={f} value={valueOf(f.key)} />
              ))}
            </div>
          </section>

          <section className="admin-card overflow-hidden">
            <header className="border-b border-slate-800 bg-slate-900/40 px-6 py-4">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                <Flame size={20} strokeWidth={1.8} className="text-[var(--color-primary)]" />
                <span>Davranış Analizi</span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Ziyaretçi davranışını izleyen araçlar.
              </p>
            </header>
            <div className="grid gap-5 p-6 sm:grid-cols-2">
              {FIELDS.slice(6).map((f) => (
                <IntegrationField key={f.key} field={f} value={valueOf(f.key)} />
              ))}
            </div>
          </section>

          <section className="admin-card overflow-hidden">
            <header className="border-b border-slate-800 bg-slate-900/40 px-6 py-4">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                <Settings size={20} strokeWidth={1.8} className="text-[var(--color-primary)]" />
                <span>Özel HTML / Script Enjeksiyonu</span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Yukarıdaki seçenekler ihtiyacınızı karşılamıyorsa, buraya
                doğrudan HTML/JavaScript yapıştırabilirsiniz. Dikkat:
                eklenen kod tüm sayfalarda çalışır.
              </p>
            </header>
            <div className="space-y-5 p-6">
              {HTML_FIELDS.map((f) => (
                <IntegrationField key={f.key} field={f} value={valueOf(f.key)} />
              ))}
            </div>
          </section>

          <div className="sticky bottom-4 z-10 flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900/95 px-5 py-3 shadow-lg backdrop-blur">
            <p className="text-xs text-slate-400">
              Değişiklikler tüm sayfalara anında uygulanır.
            </p>
            <button type="submit" className="admin-btn admin-btn-primary">
              Tüm Entegrasyonları Kaydet
            </button>
          </div>
        </form>

        {/* ── CRM / E-posta çıkış entegrasyonları ── */}
        <section className="admin-card mt-10 overflow-hidden">
          <header className="border-b border-slate-800 bg-slate-900/40 px-6 py-4">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
              <Webhook size={20} strokeWidth={1.8} className="text-[var(--color-primary)]" />
              <span>CRM & E-posta Bildirimleri</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Yeni form gönderimleri otomatik olarak buradaki hedeflere iletilir.
              Webhook&apos;u Zapier / Make / n8n&apos;e bağlayarak HubSpot, Pipedrive,
              Salesforce gibi tüm CRM&apos;lere ulaşabilirsiniz. Her gönderim kaydedilir;
              başarısızlar 10 dakikada bir otomatik yeniden denenir.
            </p>
          </header>

          <div className="space-y-4 p-6">
            {integrations.length === 0 && (
              <p className="text-sm text-slate-400">Henüz entegrasyon eklenmemiş.</p>
            )}
            {integrations.map((it) => (
              <IntegrationRow key={it.id} integration={it} />
            ))}
          </div>

          <div className="border-t border-slate-800 bg-slate-900/40 p-6">
            <h3 className="mb-3 text-sm font-semibold text-slate-200">Yeni entegrasyon ekle</h3>
            <div className="grid gap-4 lg:grid-cols-2">
              <NewIntegrationForm provider="webhook" />
              <NewIntegrationForm provider="email" />
            </div>
          </div>
        </section>

        {/* ── Teslimat kayıtları ── */}
        <section className="admin-card mt-6 overflow-hidden">
          <header className="border-b border-slate-800 bg-slate-900/40 px-6 py-4">
            <h2 className="text-lg font-semibold text-white">Son Teslimatlar</h2>
            <p className="mt-0.5 text-xs text-slate-400">Son 20 gönderim denemesi.</p>
          </header>
          <div className="overflow-x-auto p-6">
            {deliveries.length === 0 ? (
              <p className="text-sm text-slate-400">Henüz teslimat yok.</p>
            ) : (
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                    <th className="pb-2 pr-4">Durum</th>
                    <th className="pb-2 pr-4">Form</th>
                    <th className="pb-2 pr-4">Deneme</th>
                    <th className="pb-2 pr-4">Hata</th>
                    <th className="pb-2 pr-4">Zaman</th>
                    <th className="pb-2" />
                  </tr>
                </thead>
                <tbody className="text-slate-300">
                  {deliveries.map((d) => (
                    <tr key={d.id} className="border-t border-slate-800">
                      <td className="py-2 pr-4">
                        <StatusBadge status={d.status} />
                      </td>
                      <td className="py-2 pr-4 font-mono text-xs">{d.form_name ?? '—'}</td>
                      <td className="py-2 pr-4">{d.attempts}</td>
                      <td className="max-w-[220px] truncate py-2 pr-4 text-xs text-slate-400" title={d.last_error ?? ''}>
                        {d.last_error ?? '—'}
                      </td>
                      <td className="py-2 pr-4 text-xs text-slate-500">
                        {new Date(d.created_at).toLocaleString('tr-TR')}
                      </td>
                      <td className="py-2">
                        {d.status !== 'sent' && (
                          <form
                            action={async () => {
                              'use server';
                              await retryDelivery(d.id);
                            }}
                          >
                            <button type="submit" className="text-xs text-[var(--color-primary)] hover:underline">
                              Tekrar dene
                            </button>
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>
    </>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    sent: 'bg-emerald-500/15 text-emerald-300',
    failed: 'bg-red-500/15 text-red-300',
    pending: 'bg-amber-500/15 text-amber-300',
  };
  const label: Record<string, string> = { sent: 'Gönderildi', failed: 'Başarısız', pending: 'Bekliyor' };
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest ${map[status] ?? 'bg-slate-700 text-slate-300'}`}>
      {label[status] ?? status}
    </span>
  );
}

function IntegrationRow({ integration: it }: { integration: Integration }) {
  const cfg = it.config as Record<string, unknown>;
  const target = it.provider === 'webhook' ? String(cfg.url ?? '') : String(cfg.to ?? '');
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/30 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[var(--color-primary)]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-[var(--color-primary)]">
            {it.provider}
          </span>
          <span className="font-semibold text-slate-100">{it.name}</span>
          {!it.is_active && (
            <span className="rounded-full bg-slate-700 px-2 py-0.5 text-[10px] uppercase tracking-widest text-slate-400">
              pasif
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <form
            action={async () => {
              'use server';
              await testIntegration(it.id);
            }}
          >
            <button type="submit" className="text-xs font-semibold text-[var(--color-primary)] hover:underline">
              Test gönder
            </button>
          </form>
          <DeleteButton
            action={async () => {
              'use server';
              await deleteIntegration(it.id);
            }}
          />
        </div>
      </div>

      <form action={updateIntegration} className="mt-4 grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="id" value={it.id} />
        <input type="hidden" name="provider" value={it.provider} />
        <label className="block text-xs text-slate-400">
          Ad
          <input name="name" defaultValue={it.name} className="admin-input mt-1 w-full text-sm" />
        </label>
        <label className="block text-xs text-slate-400">
          Formlar (virgülle; boş = hepsi)
          <input
            name="form_names"
            defaultValue={it.form_names.join(', ')}
            placeholder="contact, quote"
            className="admin-input mt-1 w-full text-sm"
          />
        </label>
        {it.provider === 'webhook' ? (
          <>
            <label className="block text-xs text-slate-400 sm:col-span-2">
              Webhook URL (https)
              <input name="url" defaultValue={target} className="admin-input mt-1 w-full font-mono text-xs" />
            </label>
            <label className="block text-xs text-slate-400 sm:col-span-2">
              Gizli anahtar (opsiyonel — imza için)
              <input name="secret" defaultValue={String(cfg.secret ?? '')} className="admin-input mt-1 w-full font-mono text-xs" />
            </label>
          </>
        ) : (
          <>
            <label className="block text-xs text-slate-400">
              Alıcı(lar) (virgülle)
              <input name="to" defaultValue={target} className="admin-input mt-1 w-full text-sm" />
            </label>
            <label className="block text-xs text-slate-400">
              CC (opsiyonel)
              <input name="cc" defaultValue={String(cfg.cc ?? '')} className="admin-input mt-1 w-full text-sm" />
            </label>
            <label className="block text-xs text-slate-400 sm:col-span-2">
              Gönderen (opsiyonel — RESEND_FROM&apos;a düşer)
              <input name="from" defaultValue={String(cfg.from ?? '')} className="admin-input mt-1 w-full text-sm" />
            </label>
          </>
        )}
        <label className="flex items-center gap-2 text-xs text-slate-300">
          <input type="checkbox" name="is_active" defaultChecked={it.is_active} /> Aktif
        </label>
        <div className="sm:col-span-2">
          <button type="submit" className="admin-btn admin-btn-primary text-sm">
            Kaydet
          </button>
        </div>
      </form>
    </div>
  );
}

function NewIntegrationForm({ provider }: { provider: 'webhook' | 'email' }) {
  return (
    <form action={createIntegration} className="rounded-xl border border-slate-800 bg-slate-900/30 p-5">
      <input type="hidden" name="provider" value={provider} />
      <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-100">
        <span className="rounded-full bg-[var(--color-primary)]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-[var(--color-primary)]">
          {provider}
        </span>
        {provider === 'webhook' ? 'Yeni CRM webhook' : 'Yeni e-posta bildirimi'}
      </h4>
      <div className="space-y-3">
        <input name="name" placeholder="Ad (ör. HubSpot via Zapier)" className="admin-input w-full text-sm" />
        {provider === 'webhook' ? (
          <>
            <input name="url" placeholder="https://hooks.zapier.com/..." className="admin-input w-full font-mono text-xs" />
            <input name="secret" placeholder="Gizli anahtar (opsiyonel)" className="admin-input w-full font-mono text-xs" />
          </>
        ) : (
          <>
            <input name="to" placeholder="info@myhaar.com" className="admin-input w-full text-sm" />
            <input name="cc" placeholder="CC (opsiyonel)" className="admin-input w-full text-sm" />
          </>
        )}
        <input name="form_names" placeholder="Formlar: contact, quote (boş = hepsi)" className="admin-input w-full text-sm" />
        <label className="flex items-center gap-2 text-xs text-slate-300">
          <input type="checkbox" name="is_active" defaultChecked /> Aktif
        </label>
        <button type="submit" className="admin-btn admin-btn-primary w-full text-sm">
          Ekle
        </button>
      </div>
    </form>
  );
}

function IntegrationField({ field, value }: { field: Field; value: string }) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-sm font-semibold text-slate-200">
        <span>{field.label}</span>
        {value && (
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-emerald-300">
            ● aktif
          </span>
        )}
      </span>
      <p className="mt-1 text-xs text-slate-400">{field.description}</p>
      {field.helpLink && (
        <a
          href={field.helpLink.href}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-block text-[11px] text-[var(--color-primary)] hover:underline"
        >
          ↗ {field.helpLink.label}
        </a>
      )}
      {field.multiline ? (
        <textarea
          name={field.key}
          defaultValue={value}
          rows={6}
          placeholder={field.placeholder}
          className="admin-input mt-2 w-full font-mono text-xs"
          spellCheck={false}
        />
      ) : (
        <input
          name={field.key}
          defaultValue={value}
          placeholder={field.placeholder}
          className="admin-input mt-2 w-full font-mono text-sm"
          spellCheck={false}
        />
      )}
    </label>
  );
}
