import { catalogue } from './catalogue.js';
import { DomainError } from './domain-error.js';
import { migrate } from './migrations.js';
import { distanceUnits, languages } from './settings.js';
import { shotValues } from './shot.js';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function readBackup(text) {
  const file = migrate(record(parsed(text)));
  requireValid(distanceUnits.includes(file.distanceUnit));
  const newId = uniqueIds();
  const clubs = list(file.clubs).map((club) => readClub(club, newId));
  requireValid(clubs.some((club) => !club.retired));
  const sessions = list(file.sessions).map((session) => readSession(session, clubs, newId));
  requireValid(sessions.filter((session) => session.endedAt === null).length <= 1);
  return { settings: readSettings(file), clubs, sessions };
}

function readSettings({ distanceUnit, settings }) {
  const { language, lastExportedAt } = record(settings);
  requireValid(languages.includes(language));
  return { language, distanceUnit, lastExportedAt: time(lastExportedAt) };
}

function readClub(club, newId) {
  const { id, catalogueKey, name, retired } = record(club);
  requireValid(catalogue.includes(catalogueKey));
  requireValid(name === null || (typeof name === 'string' && name.trim() !== ''));
  requireValid(typeof retired === 'boolean');
  return { id: newId(id), catalogueKey, name, retired };
}

function readSession(session, clubs, newId) {
  const { id, startedAt, endedAt, shots } = record(session);
  return {
    id: newId(id),
    startedAt: time(startedAt),
    endedAt: endedAt === null ? null : time(endedAt),
    shots: list(shots).map((shot) => readShot(shot, clubs, newId)),
  };
}

function readShot(shot, clubs, newId) {
  const { id, recordedAt, ...entry } = record(shot);
  return { id: newId(id), ...validShotValues(entry, clubs), recordedAt: time(recordedAt) };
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

function record(value) {
  requireValid(typeof value === 'object' && value !== null && !Array.isArray(value));
  return value;
}

function list(value) {
  requireValid(Array.isArray(value));
  return value;
}

function time(value) {
  requireValid(typeof value === 'string' && !Number.isNaN(Date.parse(value)));
  // Times are compared as text, which only orders them in the one format the app writes.
  requireValid(new Date(value).toISOString() === value);
  return value;
}

function requireValid(condition) {
  if (!condition) throw new DomainError('invalid-file');
}
