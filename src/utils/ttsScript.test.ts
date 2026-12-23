import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVoiceSummaryLabel,
  cleanMarkdownForSpeech,
  countWords,
  detectInputCategory,
  estimateSpeechDurationSec,
  formatDuration,
  parseDialogueScript,
  serializeScriptToMarkdown,
  validateSourceInput,
} from './ttsScript';

test('cleanMarkdownForSpeech strips markdown syntax while preserving speakable prose', () => {
  const md = [
    '# Quarterly Update',
    '',
    'Revenue rose by **42%** in [Q4 Report](https://example.com).',
    '',
    '- Grid uptime hit `99.4%`',
    '- Storage capacity reached 46 GWh',
    '',
    '| Quarter | Capacity |',
    '| --- | --- |',
    '| Q4 | 46 GWh |',
  ].join('\n');

  const cleaned = cleanMarkdownForSpeech(md);
  assert.ok(cleaned.includes('Quarterly Update.'));
  assert.ok(cleaned.includes('Revenue rose by 42% in Q4 Report.'));
  assert.ok(cleaned.includes('Grid uptime hit 99.4%'));
  assert.ok(cleaned.includes('Q4, 46 GWh'));
  assert.ok(!cleaned.includes('**'));
  assert.ok(!cleaned.includes('https://example.com'));
  assert.ok(!cleaned.includes('---'));
});

test('parseDialogueScript respects explicit Woman and Man speaker labels in dual mode', () => {
  const script = [
    'Woman: Welcome to the Q4 storage briefing.',
    'Man: Capacity jumped from 18 gigawatt-hours to 46 across the year.',
    'Woman: Let us walk through the reliability numbers next.',
  ].join('\n');

  const segments = parseDialogueScript(script, 'dual', 'Executive Briefing');
  assert.equal(segments.length, 3);
  assert.equal(segments[0].speaker, 'Woman');
  assert.equal(segments[1].speaker, 'Man');
  assert.equal(segments[2].speaker, 'Woman');
  assert.equal(segments[1].text, 'Capacity jumped from 18 gigawatt-hours to 46 across the year.');
});

test('parseDialogueScript alternates speakers for unlabeled paragraphs in dual mode', () => {
  const script = 'First paragraph introduces the slide.\n\nSecond paragraph explains the chart.';
  const segments = parseDialogueScript(script, 'dual');
  assert.equal(segments.length, 2);
  assert.equal(segments[0].speaker, 'Woman');
  assert.equal(segments[1].speaker, 'Man');
});

test('parseDialogueScript forces single speaker role in single-voice modes', () => {
  const script = 'Woman: Hello everyone.\nMan: Good to be here.';
  const manOnly = parseDialogueScript(script, 'man');
  assert.equal(manOnly.length, 2);
  assert.equal(manOnly[0].speaker, 'Man');
  assert.equal(manOnly[1].speaker, 'Man');
  assert.equal(manOnly[0].text, 'Hello everyone.');
});

test('detectInputCategory classifies text, markdown, pdf, and slide images accurately', () => {
  assert.equal(detectInputCategory('notes.md', 'text/markdown'), 'text');
  assert.equal(detectInputCategory('script.txt', 'text/plain'), 'text');
  assert.equal(detectInputCategory('deck.pdf', 'application/pdf'), 'pdf');
  assert.equal(detectInputCategory('slide-01.png', 'image/png'), 'visual');
  assert.equal(detectInputCategory('chart.webp', ''), 'visual');
  assert.equal(detectInputCategory('archive.zip', 'application/zip'), null);
});

test('duration and word counting math stay consistent', () => {
  assert.equal(countWords('One two three four'), 4);
  assert.equal(countWords('   '), 0);
  assert.equal(estimateSpeechDurationSec(0), 0);
  assert.equal(estimateSpeechDurationSec(148, 148), 60);
  assert.equal(formatDuration(65), '01:05');
  assert.equal(formatDuration(0), '00:00');
});

test('validateSourceInput enforces required fields per input tab', () => {
  assert.ok(
    validateSourceInput({
      inputTab: 'text',
      textContent: ' ',
      hasPdf: false,
      slideCount: 0,
      draftSegmentsCount: 0,
    }),
  );
  assert.equal(
    validateSourceInput({
      inputTab: 'text',
      textContent: 'Hello world',
      hasPdf: false,
      slideCount: 0,
      draftSegmentsCount: 0,
    }),
    null,
  );
  assert.ok(
    validateSourceInput({
      inputTab: 'pdf',
      textContent: '',
      hasPdf: false,
      slideCount: 0,
      draftSegmentsCount: 0,
    }),
  );
  assert.equal(
    validateSourceInput({
      inputTab: 'visual',
      textContent: '',
      hasPdf: false,
      slideCount: 2,
      draftSegmentsCount: 0,
    }),
    null,
  );
});

test('buildVoiceSummaryLabel and serializeScriptToMarkdown format cleanly', () => {
  assert.equal(buildVoiceSummaryLabel('woman', 'Kore', 'Charon'), 'Woman · Kore');
  assert.equal(buildVoiceSummaryLabel('man', 'Kore', 'Charon'), 'Man · Charon');
  assert.equal(buildVoiceSummaryLabel('dual', 'Zephyr', 'Puck'), 'Dual · Zephyr & Puck');

  const md = serializeScriptToMarkdown('Grid Brief', [
    { id: '1', speaker: 'Woman', text: 'Opening summary.', visualCue: 'Bar chart rising to 46 GWh' },
  ]);
  assert.ok(md.includes('# Grid Brief'));
  assert.ok(md.includes('> Visual cue: Bar chart rising to 46 GWh'));
  assert.ok(md.includes('**Woman:** Opening summary.'));
});
