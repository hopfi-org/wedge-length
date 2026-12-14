import { DomainError } from './domain-error.js';

// Each entry upgrades a file to its own position, counted from 1, so the first never runs. Released entries never change.
export const migrations = Object.freeze([
  (file) => file,
]);

export const schemaVersion = migrations.length;

export function migrate(file, steps = migrations) {
  const version = file.schemaVersion;
  if (!Number.isInteger(version) || version < 1) throw new DomainError('invalid-file');
  if (version > steps.length) throw new DomainError('newer-version');
  return steps.slice(version).reduce(
    (upgraded, step, index) => ({ ...step(upgraded), schemaVersion: version + index + 1 }),
    file,
  );
}
