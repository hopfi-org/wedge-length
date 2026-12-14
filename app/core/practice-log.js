export function createPracticeLog({ storage, clock }) {
  return {
    async currentState() {
      const { settings } = await storage.load();
      return { setupDone: settings !== null, settings };
    },
  };
}
