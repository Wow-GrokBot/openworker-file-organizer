import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPreferenceStore } from '../preferences.mjs';

test('persists selected organizing answers for later runs', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'organizer-preferences-'));
  try {
    const firstRun = createPreferenceStore(directory);
    assert.deepEqual(await firstRun.read(), []);
    const answer = {
      question: 'Group project files by type or project?',
      answer: 'By project',
      options: ['By type', 'By project'],
    };
    await firstRun.save(answer);
    const laterRun = createPreferenceStore(directory);
    const saved = await laterRun.read();
    assert.equal(saved.length, 1);
    assert.equal(saved[0].question, answer.question);
    assert.equal(saved[0].answer, answer.answer);
    assert.deepEqual(saved[0].options, answer.options);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('serializes concurrent answers instead of losing a preference', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'organizer-preferences-'));
  try {
    const store = createPreferenceStore(directory);
    await Promise.all([
      store.save({ question: 'Primary grouping?', answer: 'By project', options: ['By type', 'By project'] }),
      store.save({ question: 'Date folders?', answer: 'No', options: ['Yes', 'No'] }),
    ]);
    assert.equal((await store.read()).length, 2);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
