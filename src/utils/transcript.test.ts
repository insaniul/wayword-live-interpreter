import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterLanguages,
  filterPhrases,
  finalizeDraftUtterance,
  formatDuration,
  formatTranscriptExport,
  mergeTranscriptChunk,
} from './transcript';
import { SUPPORTED_LANGUAGES, TRAVEL_PHRASES } from '../data/languages';

test('mergeTranscriptChunk joins delta chunks with smart spacing', () => {
  assert.equal(mergeTranscriptChunk('', 'Hello'), 'Hello');
  assert.equal(mergeTranscriptChunk('Hello', 'world'), 'Hello world');
  assert.equal(mergeTranscriptChunk('Hello world', '!'), 'Hello world!');
  assert.equal(mergeTranscriptChunk('こんにちは', '世界'), 'こんにちは世界');
});

test('mergeTranscriptChunk handles cumulative updates without duplicating text', () => {
  assert.equal(mergeTranscriptChunk('Where is the', 'Where is the train station?'), 'Where is the train station?');
});

test('finalizeDraftUtterance maps speaker A and speaker B lanes accurately', () => {
  const fromA = finalizeDraftUtterance(
    {
      direction: 'a-to-b',
      inputText: 'One ticket to Kyoto please.',
      outputText: '京都までの切符を一枚ください。',
      startedAt: 1700000000000,
    },
    'en',
    'ja',
    'u-1'
  );
  assert.ok(fromA);
  assert.equal(fromA.textA, 'One ticket to Kyoto please.');
  assert.equal(fromA.textB, '京都までの切符を一枚ください。');
  assert.equal(fromA.sourceCode, 'en');
  assert.equal(fromA.targetCode, 'ja');

  const fromB = finalizeDraftUtterance(
    {
      direction: 'b-to-a',
      inputText: '3番ホームです。',
      outputText: 'It is on platform 3.',
      startedAt: 1700000005000,
    },
    'en',
    'ja',
    'u-2'
  );
  assert.ok(fromB);
  assert.equal(fromB.textA, 'It is on platform 3.');
  assert.equal(fromB.textB, '3番ホームです。');
  assert.equal(fromB.sourceCode, 'ja');
  assert.equal(fromB.targetCode, 'en');
});

test('finalizeDraftUtterance returns null for empty drafts', () => {
  const result = finalizeDraftUtterance(
    { direction: 'a-to-b', inputText: '   ', outputText: '', startedAt: 1000 },
    'en',
    'es',
    'u-empty'
  );
  assert.equal(result, null);
});

test('formatDuration outputs padded MM:SS', () => {
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(65000), '01:05');
  assert.equal(formatDuration(600000), '10:00');
});

test('formatTranscriptExport creates readable bilingual text log', () => {
  const text = formatTranscriptExport(
    [
      {
        id: '1',
        direction: 'a-to-b',
        textA: 'Good morning',
        textB: 'Buenos días',
        sourceCode: 'en',
        targetCode: 'es',
        timestamp: 1700000000000,
      },
    ],
    'English',
    'Spanish'
  );
  assert.ok(text.includes('Wayword Live Conversation (English / Spanish)'));
  assert.ok(text.includes('English: Good morning'));
  assert.ok(text.includes('Spanish: Buenos días'));
});

test('filterLanguages matches English name, native name, and ISO code', () => {
  assert.equal(filterLanguages(SUPPORTED_LANGUAGES, 'Español')[0]?.code, 'es');
  assert.equal(filterLanguages(SUPPORTED_LANGUAGES, 'ja')[0]?.code, 'ja');
  assert.equal(filterLanguages(SUPPORTED_LANGUAGES, 'nonexistent-language-xyz').length, 0);
});

test('filterPhrases filters by category and text query', () => {
  const transit = filterPhrases(TRAVEL_PHRASES, 'Transit', '', 'ja');
  assert.ok(transit.length >= 2);
  assert.ok(transit.every((p) => p.category === 'Transit'));

  const allergy = filterPhrases(TRAVEL_PHRASES, 'All', 'allergy', 'es');
  assert.equal(allergy.length, 1);
  assert.equal(allergy[0]?.category, 'Dining');
});
