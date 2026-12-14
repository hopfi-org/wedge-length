export function createMemoryStorage() {
  let settings = null;
  const clubs = new Map();
  const sessions = new Map();
  return {
    async load() {
      return structuredClone({ settings, clubs: [...clubs.values()], sessions: [...sessions.values()] });
    },
    async save(changes) {
      const copy = structuredClone(changes);
      if (copy.replaceAll) {
        settings = null;
        clubs.clear();
        sessions.clear();
      }
      settings = copy.settings ?? settings;
      for (const club of copy.clubs ?? []) clubs.set(club.id, club);
      for (const session of copy.sessions ?? []) sessions.set(session.id, session);
      for (const id of copy.deletedSessionIds ?? []) sessions.delete(id);
    },
  };
}
