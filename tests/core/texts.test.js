import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogues, textsFor } from '../../app/i18n/texts.js';

test('German and English translate the same texts', () => {
  assert.deepEqual(Object.keys(catalogues.de).sort(), Object.keys(catalogues.en).sort());
});

test('English is used until a language is chosen', () => {
  assert.equal(textsFor(undefined).language, 'en');
  assert.equal(textsFor('de').language, 'de');
});
