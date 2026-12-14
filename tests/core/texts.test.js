import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogues, textsFor } from '../../app/i18n/texts.js';

test('German and English translate the same texts', () => {
  const keys = (texts) => Object.keys(texts).sort();

  assert.deepEqual(keys(catalogues.de), keys(catalogues.en));
  for (const group of ['errors', 'swingNames', 'units', 'views']) {
    assert.deepEqual(keys(catalogues.de[group]), keys(catalogues.en[group]));
  }
});

test('English is used until a language is chosen', () => {
  assert.equal(textsFor(undefined).language, 'en');
  assert.equal(textsFor('de').language, 'de');
});
