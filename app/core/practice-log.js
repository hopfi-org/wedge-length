import { readBackup } from './backup.js';
import { catalogue, inCatalogueOrder } from './catalogue.js';
import { DomainError } from './domain-error.js';
import { distanceMatrix, startedBetween } from './matrix.js';
import { schemaVersion } from './migrations.js';
import { distanceUnits, languages } from './settings.js';
import { editableClubs, shotsFor, shotValues, swingLengths } from './shot.js';

const backupInterval = 30 * 24 * 60 * 60 * 1000;

export function createPracticeLog({ storage, clock }) {
  let previousCommand = Promise.resolve();

  // Each command loads, changes and saves, so overlapping ones would overwrite each other.
  function oneAtATime(command) {
    return (...args) => {
      const result = previousCommand.then(() => command(...args));
      previousCommand = result.catch(() => {});
      return result;
    };
  }

  const now = () => clock().toISOString();

  const commands = {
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
      const { settings } = await loadSetUp();
      await storage.save({ settings: { ...settings, language } });
    },

    async addClub(club) {
      const added = newClub(club);
      await loadSetUp();
      await storage.save({ clubs: [added] });
    },

    async retireClub(clubId) {
      const { clubs } = await storage.load();
      const club = clubIn(clubs, clubId);
      if (club.retired) return;
      if (inBag(clubs).length === 1) throw new DomainError('last-club');
      await storage.save({ clubs: [{ ...club, retired: true }] });
    },

    async putClubBack(clubId) {
      const { clubs } = await storage.load();
      await storage.save({ clubs: [{ ...clubIn(clubs, clubId), retired: false }] });
    },

    async startSession() {
      const { clubs, sessions } = await loadSetUp();
      if (sessions.some(isOpen)) throw new DomainError('session-open');
      if (inBag(clubs).length === 0) throw new DomainError('bag-empty');
      await storage.save({ sessions: [{ id: crypto.randomUUID(), startedAt: now(), endedAt: null, shots: [] }] });
    },

    async closeSession() {
      await end(await loadOpenSession(), now());
    },

    async closeSessionLeftOpen() {
      const session = await loadOpenSession();
      await end(session, session.shots.toSorted(byTimeRecorded).at(-1)?.recordedAt);
    },

    async recordShot(entry) {
      const session = await loadOpenSession();
      const { clubs } = await storage.load();
      const shot = { id: crypto.randomUUID(), ...shotValues(entry, inBag(clubs)), recordedAt: now() };
      await storage.save({ sessions: [{ ...session, shots: [...session.shots, shot] }] });
    },

    async editShot(shotId, entry) {
      const { clubs, sessions } = await storage.load();
      const { session, shot } = findShot(sessions, shotId);
      const edited = { ...shot, ...shotValues(entry, editableClubs(clubs, shot)) };
      const shots = session.shots.map((each) => (each === shot ? edited : each));
      await storage.save({ sessions: [{ ...session, shots }] });
    },

    async deleteSession(sessionId) {
      await findSession(sessionId);
      await storage.save({ deletedSessionIds: [sessionId] });
    },

    async recordExport(exportedAt) {
      const { settings } = await loadSetUp();
      await storage.save({ settings: { ...settings, lastExportedAt: exportedAt } });
    },

    async importData(text) {
      const { settings } = await loadSetUp();
      const backup = readBackup(text);
      if (backup.settings.distanceUnit !== settings.distanceUnit) throw new DomainError('unit-mismatch');
      await storage.save({ replaceAll: true, ...backup });
    },

    async deleteAllData() {
      await storage.save({ replaceAll: true });
    },

    async deleteShot(shotId) {
      const { sessions } = await storage.load();
      const { session, shot } = findShot(sessions, shotId);
      await storage.save({ sessions: [{ ...session, shots: session.shots.filter((each) => each !== shot) }] });
    },
  };

  async function findSession(sessionId) {
    const { clubs, sessions } = await storage.load();
    return { clubs, session: sessionIn(sessions, sessionId) };
  }

  async function end(session, endedAt) {
    if (session.shots.length === 0) {
      await storage.save({ deletedSessionIds: [session.id] });
    } else {
      await storage.save({ sessions: [{ ...session, endedAt }] });
    }
  }

  async function loadSetUp() {
    const data = await storage.load();
    if (data.settings === null) throw new DomainError('setup-not-done');
    return data;
  }

  async function loadOpenSession() {
    const { sessions } = await storage.load();
    const session = sessions.find(isOpen);
    if (!session) throw new DomainError('no-open-session');
    return session;
  }

  return {
    ...Object.fromEntries(Object.entries(commands).map(([name, command]) => [name, oneAtATime(command)])),

    async currentState() {
      const { settings, clubs, sessions } = await storage.load();
      const ordered = inCatalogueOrder(clubs);
      const open = sessions.find(isOpen);
      return {
        setupDone: settings !== null,
        settings,
        clubs: ordered,
        bag: inBag(ordered),
        openSession: open ? { ...open, shots: open.shots.toSorted(byTimeRecorded) } : null,
        sessions: sessions.toSorted(newestFirst).map(({ shots, ...session }) => ({
          ...session,
          durationMinutes: durationMinutes(session),
          shotCount: shots.length,
        })),
      };
    },

    async distanceMatrix({ sessionId = null, from = null, to = null, showRetired = false } = {}) {
      const { clubs, sessions } = await storage.load();
      const counted = sessionId === null
        ? sessions.filter((session) => startedBetween(session, from, to))
        : [sessionIn(sessions, sessionId)];
      const shown = showRetired ? clubs : inBag(clubs);
      return distanceMatrix(inCatalogueOrder(shown), counted.flatMap((session) => session.shots));
    },

    async exportData() {
      const { settings, clubs, sessions } = await loadSetUp();
      const { language, distanceUnit } = settings;
      return {
        schemaVersion,
        distanceUnit,
        settings: { language, lastExportedAt: now() },
        clubs: inCatalogueOrder(clubs),
        sessions: sessions.toSorted(oldestFirst).map((session) => ({
          ...session,
          shots: session.shots.toSorted(byTimeRecorded),
        })),
      };
    },

    async backupDue() {
      const { settings, sessions } = await storage.load();
      const shots = sessions.flatMap((session) => session.shots);
      const lastExportedAt = settings?.lastExportedAt;
      if (!lastExportedAt) return shots.length > 0;
      const exportedTime = Date.parse(lastExportedAt);
      return clock().getTime() - exportedTime > backupInterval
        && shots.some((shot) => Date.parse(shot.recordedAt) > exportedTime);
    },

    async sessionDetail(sessionId) {
      const { clubs, session: { shots, ...session } } = await findSession(sessionId);
      return {
        ...session,
        durationMinutes: durationMinutes(session),
        groups: grouped(shots.toSorted(byTimeRecorded), inCatalogueOrder(clubs)),
      };
    },
  };
}

const isOpen = (session) => session.endedAt === null;
const inBag = (clubs) => clubs.filter((club) => !club.retired);
const byTimeRecorded = (a, b) => a.recordedAt.localeCompare(b.recordedAt);

const oldestFirst = (a, b) => a.startedAt.localeCompare(b.startedAt);
const newestFirst = (a, b) => oldestFirst(b, a);

function durationMinutes({ startedAt, endedAt }) {
  return endedAt === null ? null : Math.floor((Date.parse(endedAt) - Date.parse(startedAt)) / 60000);
}

function grouped(shots, clubs) {
  return clubs
    .flatMap((club) => swingLengths.map((swingLength) => ({
      club,
      swingLength,
      shots: shotsFor(shots, club.id, swingLength),
    })))
    .filter((group) => group.shots.length > 0);
}

function sessionIn(sessions, sessionId) {
  const session = sessions.find((each) => each.id === sessionId);
  if (!session) throw new DomainError('unknown-session');
  return session;
}

function clubIn(clubs, clubId) {
  const club = clubs.find((each) => each.id === clubId);
  if (!club) throw new DomainError('unknown-club-id');
  return club;
}

function findShot(sessions, shotId) {
  for (const session of sessions) {
    const shot = session.shots.find((each) => each.id === shotId);
    if (shot) return { session, shot };
  }
  throw new DomainError('unknown-shot');
}

function requireLanguage(language) {
  if (!languages.includes(language)) throw new DomainError('invalid-language');
}

function newClub({ catalogueKey, name }) {
  if (!catalogue.includes(catalogueKey)) throw new DomainError('unknown-club');
  return { id: crypto.randomUUID(), catalogueKey, name: name?.trim() || null, retired: false };
}
