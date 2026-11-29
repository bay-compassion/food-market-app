/**
 * The `Intl` locale a language's dates and times are told in. Spanish takes its US form, whose
 * "10:30 a.m." matches the market's copy where plain Spanish would say "10:30".
 */
export function intlLocaleOf(locale: string): string {
	return locale === 'es' ? 'es-US' : locale;
}

/** Farsi copy is written in Persian digits; every other language, Arabic included, in Latin ones. */
export function digitsOf(locale: string): string {
	return locale === 'fa' ? 'arabext' : 'latn';
}
