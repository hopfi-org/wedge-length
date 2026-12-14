import { catalogue, inCatalogueOrder } from './catalogue.js';
import { DomainError } from './domain-error.js';

export const languages = Object.freeze(['de', 'en']);
export const distanceUnits = Object.freeze(['metres', 'yards']);

export function createPracticeLog({ storage, clock }) {
  return {
    async currentState() {
      const { settings, clubs } = await storage.load();
      return { setupDone: settings !== null, settings, bag: inCatalogueOrder(clubs) };
    },

    async completeSetup({ language, distanceUnit, clubs }) {
      requireLanguage(language);
      if (!distanceUnits.includes(distanceUnit)) throw new DomainError('invalid-unit');
      if (clubs.length === 0) throw new DomainError('bag-empty');
      const bag = clubs.map(newClub);
      const { settings } = await storage.load();
      if (settings !== null) throw new DomainError('setup-done');
      await storage.save({ settings: { language, distanceUnit }, clubs: bag });
    },

    async changeLanguage(language) {
      requireLanguage(language);
      const { settings } = await storage.load();
      if (settings === null) throw new DomainError('setup-not-done');
      await storage.save({ settings: { ...settings, language } });
    },
  };
}

function requireLanguage(language) {
  if (!languages.includes(language)) throw new DomainError('invalid-language');
}

function newClub({ catalogueKey, name }) {
  if (!catalogue.includes(catalogueKey)) throw new DomainError('unknown-club');
  return { id: crypto.randomUUID(), catalogueKey, name: name?.trim() || null, retired: false };
}
