import de from './de.js';
import en from './en.js';

export const catalogues = { de, en };

export function textsFor(requested) {
  const language = Object.hasOwn(catalogues, requested) ? requested : 'en';
  return { language, texts: catalogues[language] };
}
