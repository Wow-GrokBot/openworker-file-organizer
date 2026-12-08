import test from 'node:test';
import assert from 'node:assert/strict';
import { confidentialReasonForName, inspectText, isBlockedReadName } from '../security.mjs';

test('blocks dotenv and private-key filenames from read access', () => {
  assert.equal(isBlockedReadName('.env'), true);
  assert.equal(isBlockedReadName('config/.env.production'), false);
  assert.equal(isBlockedReadName('signing.key'), true);
  assert.equal(isBlockedReadName('notes.txt'), false);
  assert.ok(confidentialReasonForName('.env'));
  assert.equal(confidentialReasonForName('Website mockup invoice.pdf'), undefined);
  assert.equal(confidentialReasonForName('budget vs actual.csv'), undefined);
  assert.equal(confidentialReasonForName('budget-chart.png'), undefined);
});

test('redacts provider API keys in otherwise readable file contents', () => {
  const key = 'sk-proj-abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const result = inspectText('settings.txt', `{"OPENAI_API_KEY": "${key}"}\nKeep this note.`);
  assert.equal(result.confidential, true);
  assert.equal(result.redacted, true);
  assert.equal(result.text.includes(key), false);
  assert.match(result.text, /\[REDACTED API KEY\]/);
  assert.match(result.text, /"\[REDACTED API KEY\]"/);
});

test('redacts common service tokens and bearer credentials', () => {
  const github = `ghp_${'a'.repeat(30)}`;
  const bearer = `Bearer ${'b'.repeat(28)}`;
  const result = inspectText('integration-notes.txt', `token=${github}\n${bearer}`);
  assert.equal(result.confidential, true);
  assert.equal(result.text.includes(github), false);
  assert.equal(result.text.includes(bearer), false);
});

test('ordinary finance and confidentiality keywords do not trigger approval', () => {
  const content = 'CONFIDENTIAL employee salary report: invoice, budget and payment details.';
  const result = inspectText('budget vs actual.csv', content);
  assert.equal(result.confidential, false);
  assert.equal(result.text, content);
});

test('keeps ordinary text readable and unchanged', () => {
  const text = 'Project notes: move the draft review to Thursday.';
  const result = inspectText('project-notes.txt', text);
  assert.equal(result.confidential, false);
  assert.equal(result.text, text);
});
