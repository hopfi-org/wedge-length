import { DomainError } from './domain-error.js';

export const swingLengths = Object.freeze(['quarter', 'half', 'three-quarter', 'full']);

export function editableClubs(clubs, shot) {
  return clubs.filter((club) => !club.retired || club.id === shot.clubId);
}

export function shotsFor(shots, clubId, swingLength) {
  return shots.filter((shot) => shot.clubId === clubId && shot.swingLength === swingLength);
}

export function shotValues({ clubId, swingLength, carry = null, total = null }, pickableClubs) {
  if (!pickableClubs.some((club) => club.id === clubId)) throw new DomainError('club-not-in-bag');
  if (!swingLengths.includes(swingLength)) throw new DomainError('invalid-swing-length');
  if (carry === null && total === null) throw new DomainError('distance-missing');
  for (const distance of [carry, total]) {
    if (distance !== null && !(Number.isInteger(distance) && distance > 0)) {
      throw new DomainError('invalid-distance');
    }
  }
  return { clubId, swingLength, carry, total };
}
