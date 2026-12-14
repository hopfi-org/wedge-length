export function createMemoryStorage() {
  return {
    async load() {
      return { settings: null, clubs: [], sessions: [] };
    },
  };
}
