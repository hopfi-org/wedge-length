import { swingLengths } from './shot.js';

export function distanceMatrix(clubs, shots) {
  return {
    rows: clubs.map((club) => ({
      club,
      cells: swingLengths.map((swingLength) => {
        const own = shots.filter((shot) => shot.clubId === club.id && shot.swingLength === swingLength);
        return {
          swingLength,
          shotCount: own.length,
          carry: spread(own.map((shot) => shot.carry)),
          total: spread(own.map((shot) => shot.total)),
        };
      }),
    })),
  };
}

export function startedBetween({ startedAt }, from, to) {
  const day = localDay(new Date(startedAt));
  return (!from || day >= from) && (!to || day <= to);
}

function localDay(date) {
  const twoDigits = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
}

function spread(distances) {
  const sorted = distances.filter((distance) => distance !== null).toSorted((a, b) => a - b);
  if (sorted.length === 0) return null;
  const middle = (sorted.length - 1) / 2;
  const median = (sorted[Math.floor(middle)] + sorted[Math.ceil(middle)]) / 2;
  return { median, min: sorted[0], max: sorted.at(-1) };
}
