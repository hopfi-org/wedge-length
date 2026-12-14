import { catalogue } from './catalogue.js';
import { DomainError } from './domain-error.js';
import { migrate } from './migrations.js';
import { distanceUnits, languages } from './settings.js';
import { shotValues } from './shot.js';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function readBackup(text) {
  const file = migrate(requireObject(parsed(text)));
  requireValid(distanceUnits.includes(file.distanceUnit));
  const newId = uniqueIds();
  const clubs = requireList(file.clubs).map((club) => readClub(club, newId));
  requireValid(clubs.some((club) => !club.retired));
  const sessions = requireList(file.sessions).map((session) => readSession(session, clubs, newId));
  requireValid(sessions.filter((session) => session.endedAt === null).length <= 1);
  return { settings: readSettings(file), clubs, sessions };
}

function readSettings({ distanceUnit, settings }) {
  const { language, lastExportedAt } = requireObject(settings);
  requireValid(languages.includes(language));
  return { language, distanceUnit, lastExportedAt: requireTime(lastExportedAt) };
}

function readClub(club, newId) {
  const { id, catalogueKey, name, retired } = requireObject(club);
  requireValid(catalogue.includes(catalogueKey));
  requireValid(name === null || (typeof name === 'string' && name.trim() !== ''));
  requireValid(typeof retired === 'boolean');
  return { id: newId(id), catalogueKey, name, retired };
}

function readSession(session, clubs, newId) {
  const { id, startedAt, endedAt, shots } = requireObject(session);
  return {
    id: newId(id),
    startedAt: requireTime(startedAt),
    endedAt: endedAt === null ? null : requireTime(endedAt),
    shots: requireList(shots).map((shot) => readShot(shot, clubs, newId)),
  };
}

function readShot(shot, clubs, newId) {
  const { id, recordedAt, ...entry } = requireObject(shot);
  requireValid('carry' in entry && 'total' in entry);
  return { id: newId(id), ...validShotValues(entry, clubs), recordedAt: requireTime(recordedAt) };
}

function validShotValues(entry, clubs) {
  try {
    return shotValues(entry, clubs);
  } catch (failure) {
    if (failure instanceof DomainError) throw new DomainError('invalid-file');
    throw failure;
  }
}

function uniqueIds() {
  const seen = new Set();
  return (id) => {
    requireValid(typeof id === 'string' && uuid.test(id) && !seen.has(id));
    seen.add(id);
    return id;
  };
}

function parsed(text) {
  try {
    return JSON.parse(text);
  } catch {
    throw new DomainError('invalid-file');
  }
}

function requireObject(value) {
  requireValid(typeof value === 'object' && value !== null && !Array.isArray(value));
  return value;
}

function requireList(value) {
  requireValid(Array.isArray(value));
  return value;
}

function requireTime(value) {
  requireValid(typeof value === 'string' && !Number.isNaN(Date.parse(value)));
  // Times are compared as text, which only orders them in the one format the app writes.
  requireValid(new Date(value).toISOString() === value);
  return value;
}

function requireValid(condition) {
  if (!condition) throw new DomainError('invalid-file');
}
