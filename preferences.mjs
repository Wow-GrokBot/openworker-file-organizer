import { randomUUID } from 'node:crypto';
import { lstat, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export function createPreferenceStore(stateDirectory) {
  const filePath = join(stateDirectory, 'organizer-preferences.json');
  let writes = Promise.resolve();

  async function read() {
    let info;
    try { info = await lstat(filePath); }
    catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
    if (!info.isFile() || info.isSymbolicLink()) throw new Error('Organizer preferences must be a regular file in the OpenWorker state directory');
    const stored = JSON.parse(await readFile(filePath, 'utf8'));
    if (stored.version !== 1 || !Array.isArray(stored.preferences)) throw new Error('Organizer preferences file has an unsupported format');
    return stored.preferences.filter(item => item && typeof item.question === 'string' && typeof item.answer === 'string' && Array.isArray(item.options) && item.options.every(option => typeof option === 'string'));
  }

  function save(answer) {
    const operation = writes.then(async () => {
      const preferences = await read();
      preferences.push({
        question: answer.question,
        answer: answer.answer,
        options: answer.options,
        savedAt: new Date().toISOString(),
      });
      const tempPath = join(stateDirectory, `.organizer-preferences-${randomUUID()}.tmp`);
      try {
        await writeFile(tempPath, JSON.stringify({ version: 1, preferences }), { encoding: 'utf8', flag: 'wx', mode: 0o600 });
        await rename(tempPath, filePath);
      } catch (error) {
        await unlink(tempPath).catch(() => {});
        throw error;
      }
      return preferences;
    });
    writes = operation.catch(() => {});
    return operation;
  }

  return { read, save };
}
