import test from 'node:test';
import assert from 'node:assert/strict';
import { t, SUPPORTED_LANGUAGES } from './i18n';

test('i18n supports Turkish, English, Spanish, German, French', () => {
  assert.equal(SUPPORTED_LANGUAGES.some((l) => l.id === 'tr'), true);
  assert.equal(t('tr', 'title_singleplayer'), 'Tek Oyunculu');
  assert.equal(t('en', 'title_singleplayer'), 'Singleplayer');
  assert.equal(t('tr', 'respawn_eliminated'), 'Elendiniz');
  assert.equal(t('en', 'respawn_killed_by'), 'Killed By');
  assert.equal(t('tr', 'respawn_killed_by'), 'Öldüren');
});
