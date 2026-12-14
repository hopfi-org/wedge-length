const irons = [2, 3, 4, 5, 6, 7, 8, 9].map((number) => `${number}-iron`);
const wedges = [46, 48, 50, 52, 54, 56, 58, 60, 62, 64].map((loft) => `${loft}-wedge`);

export const catalogue = Object.freeze([...irons, 'pw', ...wedges]);

export function inCatalogueOrder(clubs) {
  return clubs.toSorted(
    (a, b) => catalogue.indexOf(a.catalogueKey) - catalogue.indexOf(b.catalogueKey) || byName(a.name, b.name),
  );
}

function byName(a, b) {
  if (a && b) return a.localeCompare(b);
  return Boolean(b) - Boolean(a);
}
