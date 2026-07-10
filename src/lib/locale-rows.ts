/**
 * PostgREST `.or('locale.eq.<locale>,locale.eq.en')` returns the localized rows
 * *and* the English fallback rows in a single result set. Rendering that set
 * directly shows every item twice — once translated, once in English.
 *
 * `preferLocale` keeps the localized rows when the table has any for this
 * locale, and falls back to English only when it has none.
 *
 * The whole set switches together rather than row-by-row, because no content
 * table has an identity that survives translation: `faq` questions and
 * `gallery` captions are free text, and a service's `slug` is itself localized
 * (`dhi-hair-transplant` / `dhi-haartransplantatie` / `dhi-sac-ekimi`), so
 * matching per-row would leave both language versions in the list.
 *
 * Apply any `.limit()` *after* this — limiting in the query truncates the mixed
 * set before the English rows can be dropped.
 */
export function preferLocale<T extends { locale: string }>(rows: T[], locale: string): T[] {
  if (locale === 'en') return rows.filter((r) => r.locale === 'en');
  const localized = rows.filter((r) => r.locale === locale);
  return localized.length > 0 ? localized : rows.filter((r) => r.locale === 'en');
}
