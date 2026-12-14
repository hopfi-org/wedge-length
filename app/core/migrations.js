import { DomainError } from './domain-error.js';

// The entry at index n upgrades a file of version n to version n + 1. Released entries never change.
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
