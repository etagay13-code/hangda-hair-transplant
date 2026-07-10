import enMessages from '../../messages/en.json';
import nlMessages from '../../messages/nl.json';
import trMessages from '../../messages/tr.json';
import arMessages from '../../messages/ar.json';

type Locale = 'en' | 'nl' | 'tr' | 'ar';

const MESSAGES: Record<Locale, unknown> = {
  en: enMessages,
  nl: nlMessages,
  tr: trMessages,
  ar: arMessages,
};

function lookup(obj: unknown, dotPath: string): string | null {
  const parts = dotPath.split('.');
  let cur: unknown = obj;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return null;
    }
  }
  return typeof cur === 'string' ? cur : null;
}

type Field = 'eyebrow' | 'title' | 'subtitle' | 'body' | 'cta_label' | 'cta_href';
type FieldMap = Partial<Record<Field, string>>;

// Translation keys that the page section components actually read.
const SECTION_TRANSLATIONS: Record<string, FieldMap> = {
  'home/hero': {
    eyebrow: 'Hero.badge',
    title: 'Hero.title',
    subtitle: 'Hero.subtitle',
    cta_label: 'Hero.ctaPrimary',
  },
  'home/why_us': {
    eyebrow: 'WhyUs.title',
    title: 'WhyUs.title',
    subtitle: 'WhyUs.subtitle',
  },
  'home/services': {
    eyebrow: 'Services.title',
    title: 'Services.title',
    subtitle: 'Services.subtitle',
  },
  'home/process': {
    eyebrow: 'Process.title',
    title: 'Process.title',
    subtitle: 'Process.subtitle',
  },
  'home/gallery': {
    eyebrow: 'Gallery.title',
    title: 'Gallery.title',
    subtitle: 'Gallery.subtitle',
  },
  'home/testimonials': {
    eyebrow: 'Testimonials.title',
    title: 'Testimonials.title',
    subtitle: 'Testimonials.subtitle',
  },
  'home/faq': {
    eyebrow: 'FAQ.title',
    title: 'FAQ.title',
    subtitle: 'FAQ.subtitle',
  },
  'home/contact': {
    eyebrow: 'Contact.title',
    title: 'Contact.title',
    subtitle: 'Contact.subtitle',
  },
  'about/hero': {
    eyebrow: 'About.eyebrow',
    title: 'About.title',
    subtitle: 'About.subtitle',
  },
  'about/story': {
    title: 'About.storyTitle',
    body: 'About.story',
  },
  'about/mission': {
    title: 'About.missionTitle',
    body: 'About.mission',
  },
  'home/techniques': {
    eyebrow: 'Techniques.eyebrow',
    title: 'Techniques.title',
    subtitle: 'Techniques.subtitle',
  },
  'home/included': {
    eyebrow: 'Included.eyebrow',
    title: 'Included.title',
    subtitle: 'Included.subtitle',
  },
  'home/recovery': {
    eyebrow: 'Recovery.eyebrow',
    title: 'Recovery.title',
    subtitle: 'Recovery.subtitle',
  },
};

/**
 * Returns the text the public site is currently rendering for a given
 * page/section/locale/field, read from that locale's message catalogue.
 * Used as the form defaultValue so editors see live copy instead of an
 * empty field. Every section now reads from translations, so an unknown
 * page/section/field simply yields ''.
 */
export function getRenderedField(
  pageKey: string,
  sectionKey: string,
  locale: string,
  field: Field
): string {
  const map = SECTION_TRANSLATIONS[`${pageKey}/${sectionKey}`];
  if (!map?.[field]) return '';
  const lang: Locale = locale === 'all' ? 'en' : (locale as Locale);
  return lookup(MESSAGES[lang] ?? MESSAGES.en, map[field]!) ?? '';
}
