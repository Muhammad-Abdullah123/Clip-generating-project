import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFileDownloadName,
  clampClipRange,
  formatTimecode,
  getActiveCaptionAtTime,
  normalizeAiClipsResponse,
  splitWordsWithHighlight,
  validateVideoFile,
} from './clips';

test('formatTimecode formats minutes, seconds, and tenths in tabular form', () => {
  assert.equal(formatTimecode(0), '00:00.0');
  assert.equal(formatTimecode(14.26), '00:14.2');
  assert.equal(formatTimecode(65.5), '01:05.5');
  assert.equal(formatTimecode(-4), '00:00.0');
});

test('clampClipRange enforces bounds and minimum clip length', () => {
  assert.deepEqual(clampClipRange(-2, 8, 20, 2), { startTime: 0, endTime: 8 });
  assert.deepEqual(clampClipRange(19, 25, 20, 2), { startTime: 18, endTime: 20 });
  assert.deepEqual(clampClipRange(5, 5.4, 20, 2), { startTime: 5, endTime: 7 });
});

test('getActiveCaptionAtTime returns matching caption for current playhead', () => {
  const captions = [
    { id: '1', start: 0, end: 2.4, text: 'Wait until the flames hit' },
    { id: '2', start: 2.5, end: 5.0, text: 'Midnight ramen in Shinjuku' },
  ];
  assert.equal(getActiveCaptionAtTime(captions, 1.2)?.id, '1');
  assert.equal(getActiveCaptionAtTime(captions, 2.45), null);
  assert.equal(getActiveCaptionAtTime(captions, 3.0)?.id, '2');
});

test('splitWordsWithHighlight marks single and multi-word target phrases accurately', () => {
  const tokens = splitWordsWithHighlight('Midnight ramen hits different', 'ramen');
  assert.equal(tokens.length, 4);
  assert.equal(tokens[1].isHighlight, true);
  assert.equal(tokens[0].isHighlight, false);

  const multi = splitWordsWithHighlight('Shinjuku at 1 AM', '1 AM');
  assert.equal(multi[2].isHighlight, true);
  assert.equal(multi[3].isHighlight, true);
  assert.equal(multi[0].isHighlight, false);
});

test('validateVideoFile accepts standard mobile video formats and rejects invalid files', () => {
  assert.equal(validateVideoFile({ name: 'clip.mp4', type: 'video/mp4', size: 1024 * 1024 }).valid, true);
  assert.equal(validateVideoFile({ name: 'gallery.MOV', type: '', size: 5000 }).valid, true);
  assert.equal(validateVideoFile({ name: 'notes.pdf', type: 'application/pdf', size: 5000 }).valid, false);
  assert.equal(validateVideoFile({ name: 'empty.mp4', type: 'video/mp4', size: 0 }).valid, false);
});

test('normalizeAiClipsResponse sanitizes AI response fields safely', () => {
  const result = normalizeAiClipsResponse(
    {
      summary: 'Chef cooking late-night ramen.',
      clips: [
        {
          title: 'Wok Flame Drop',
          hookReason: 'Instant fire hook in first second.',
          startTime: 1,
          endTime: 10,
          musicId: 'tokyo-phonk',
          effectId: 'invalid-effect',
          captionStyle: 'neon-kinetic',
          captions: [{ start: 0, end: 2, text: 'Watch the wok ignite', highlightWord: 'ignite' }],
        },
      ],
    },
    18
  );
  assert.equal(result.clips.length, 1);
  assert.equal(result.clips[0].musicId, 'tokyo-phonk');
  assert.equal(result.clips[0].effectId, 'dynamic-zoom');
  assert.equal(result.clips[0].captionStyle, 'neon-kinetic');
  assert.equal(result.clips[0].captions[0].highlightWord, 'ignite');
});

test('buildFileDownloadName produces clean slugged filenames', () => {
  assert.equal(buildFileDownloadName('Wok Flame Drop!', 'video/mp4'), 'wok-flame-drop.mp4');
  assert.equal(buildFileDownloadName('Urban Skate', 'video/webm;codecs=vp9'), 'urban-skate.webm');
});
