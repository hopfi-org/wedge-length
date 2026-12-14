export function createMemoryStorage() {
  let settings = null;
  const clubs = new Map();
  return {
    async load() {
      return structuredClone({ settings, clubs: [...clubs.values()], sessions: [] });
    },
    async save(changes) {
      const copy = structuredClone(changes);
      settings = copy.settings ?? settings;
      for (const club of copy.clubs ?? []) clubs.set(club.id, club);
    },
  };
}
