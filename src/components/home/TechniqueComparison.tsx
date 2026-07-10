import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { blockField, getPageBlock } from '@/lib/page-blocks';

/**
 * Slugs differ per locale because each locale's `services` rows were seeded
 * with a localized slug. Arabic reuses the English slugs (see migration
 * 20260710000000), so it falls through to the `en` entry.
 */
const SLUGS: Record<string, Record<string, string>> = {
  sapphireFue: { en: 'sapphire-fue', nl: 'saffier-fue', tr: 'safir-fue' },
  dhi: { en: 'dhi-hair-transplant', nl: 'dhi-haartransplantatie', tr: 'dhi-sac-ekimi' },
  myhaarFue: { en: 'sapphire-fue', nl: 'saffier-fue', tr: 'safir-fue' },
};

const TECHNIQUES = [
  { key: 'sapphireFue', duration: 'h6to8', sessionGrafts: 'upTo5500', accent: false },
  { key: 'dhi', duration: 'h6to8', sessionGrafts: 'upTo3500', accent: true },
  { key: 'myhaarFue', duration: 'h7to9', sessionGrafts: 'upTo5500', accent: false },
] as const;

export async function TechniqueComparison({ locale }: { locale: string }) {
  const [block, t] = await Promise.all([
    getPageBlock('home', 'techniques', locale),
    getTranslations('Techniques'),
  ]);
  const eyebrow = blockField(block?.eyebrow, t('eyebrow'));
  const title = blockField(block?.title, t('title'));
  const subtitle = blockField(block?.subtitle, t('subtitle'));

  return (
    <section className="section bg-white">
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--color-primary)]">
            {eyebrow}
          </p>
          <h2 className="heading-display mt-3 text-3xl sm:text-4xl">{title}</h2>
          <p className="mt-4 text-base text-slate-600">{subtitle}</p>
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-3">
          {TECHNIQUES.map((tech) => {
            const slugs = SLUGS[tech.key];
            return (
              <article
                key={tech.key}
                className={`flex flex-col rounded-3xl border bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-lg ${
                  tech.accent
                    ? 'border-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/30'
                    : 'border-slate-200 hover:border-[var(--color-primary)]'
                }`}
              >
                {tech.accent && (
                  <span className="mb-4 inline-block w-fit rounded-full bg-[var(--color-primary)] px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white">
                    {t('mostPopular')}
                  </span>
                )}
                <h3 className="text-xl font-bold text-[var(--color-primary-darker)]">
                  {t(`items.${tech.key}.name`)}
                </h3>
                <p className="mt-2 text-sm text-slate-600">{t(`items.${tech.key}.summary`)}</p>

                <dl className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-sm">
                  <Row label={t('bestFor')} value={t(`items.${tech.key}.bestFor`)} />
                  <Row label={t('duration')} value={t(`values.${tech.duration}`)} />
                  <Row label={t('anesthesia')} value={t('values.local')} />
                  <Row label={t('maxGrafts')} value={t(`values.${tech.sessionGrafts}`)} />
                </dl>

                <div className="mt-7 rounded-2xl bg-[var(--color-primary)]/8 px-4 py-3">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-primary)]">
                    {t('quoteLabel')}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[var(--color-primary-darker)]">
                    {t('quoteValue')}
                  </p>
                </div>

                <Link
                  href={`/services/${slugs[locale] ?? slugs.en}`}
                  className={`mt-6 inline-flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold transition ${
                    tech.accent
                      ? 'bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-dark)]'
                      : 'border border-[var(--color-primary)]/40 text-[var(--color-primary-darker)] hover:bg-[var(--color-primary)]/10'
                  }`}
                >
                  {t('learnMore')} →
                </Link>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-medium text-[var(--color-primary-darker)]">{value}</dd>
    </div>
  );
}
