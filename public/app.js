const form = document.querySelector('#organize-form');
const directoryInput = document.querySelector('#directory');
const organizeButton = document.querySelector('#organize-button');
const connectionStatus = document.querySelector('#connection-status');
const connectionDot = document.querySelector('.status-dot');
const runState = document.querySelector('#run-state');
const statusMessage = document.querySelector('#status-message');
const toolList = document.querySelector('#tool-list');
const resultCard = document.querySelector('#result-card');
const resultTitle = document.querySelector('#result-title');
const resultText = document.querySelector('#result-text');
const preferencesEmpty = document.querySelector('#preferences-empty');
const preferencesList = document.querySelector('#preferences-list');

function setReady(ready, error) {
  connectionStatus.textContent = ready ? 'Local agent ready' : error ? 'Agent unavailable' : 'Starting local agent';
  connectionDot.classList.toggle('ready', ready);
  connectionDot.classList.toggle('error', Boolean(error));
  if (error) statusMessage.textContent = error;
}

async function checkStatus() {
  try {
    const response = await fetch('/api/status');
    const status = await response.json();
    setReady(status.ready, status.error);
    organizeButton.disabled = !status.ready;
  } catch {
    setReady(false, 'Could not reach the local organizer server.');
    organizeButton.disabled = true;
  }
}

function makeToolItem(tool, args, callId, fallback = false) {
  const item = document.createElement('li');
  item.className = 'tool-item';
  item.dataset.callId = callId || '';
  const icon = document.createElement('span');
  icon.className = 'tool-icon';
  icon.textContent = tool === 'read_file' ? '↳' : tool.includes('directory') ? '+' : '↗';
  icon.setAttribute('aria-hidden', 'true');
  const details = document.createElement('div');
  const name = document.createElement('p');
  name.className = 'tool-name';
  name.textContent = tool;
  const argsText = document.createElement('div');
  argsText.className = 'tool-args';
  argsText.textContent = args === undefined ? 'Arguments unavailable' : JSON.stringify(args);
  const state = document.createElement('div');
  state.className = 'tool-status';
  state.textContent = fallback ? 'Completed · automatic catch-all' : 'Running…';
  if (fallback) state.classList.add('complete');
  details.append(name, argsText, state);
  item.append(icon, details);
  toolList.append(item);
  return item;
}

function makeApprovalCard(event) {
  const card = document.createElement('div');
  card.className = 'approval-card';
  const heading = document.createElement('p');
  heading.className = 'approval-heading';
  heading.textContent = 'Confidential file';
  const description = document.createElement('p');
  description.className = 'approval-description';
  const source = typeof event.arguments?.from === 'string' ? event.arguments.from : 'this file';
  description.textContent = `Allow moving “${source}” into Confidential/? This approval applies to this file only.`;
  const controls = document.createElement('div');
  controls.className = 'approval-controls';
  const approve = document.createElement('button');
  approve.type = 'button';
  approve.className = 'approve-button';
  approve.textContent = 'Approve this move';
  const deny = document.createElement('button');
  deny.type = 'button';
  deny.className = 'deny-button';
  deny.textContent = 'Leave in place';
  const status = document.createElement('span');
  status.className = 'approval-status';
  status.setAttribute('role', 'status');
  const decide = async decision => {
    approve.disabled = true;
    deny.disabled = true;
    status.textContent = 'Saving your decision…';
    try {
      const response = await fetch('/api/approval', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: event.token, approved: decision }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save approval.');
      status.textContent = decision ? 'Approved · moving into Confidential/' : 'Declined · file will stay in place';
      card.classList.add(decision ? 'approval-accepted' : 'approval-denied');
    } catch (error) {
      status.textContent = error.message;
      approve.disabled = false;
      deny.disabled = false;
    }
  };
  approve.addEventListener('click', () => { void decide(true); });
  deny.addEventListener('click', () => { void decide(false); });
  controls.append(approve, deny);
  card.append(heading, description, controls, status);
  statusMessage.insertAdjacentElement('afterend', card);
}

function renderPreferences(preferences) {
  preferencesList.replaceChildren();
  preferencesEmpty.classList.toggle('hidden', preferences.length > 0);
  for (const preference of preferences) {
    const item = document.createElement('li');
    item.className = 'preference-item';
    const question = document.createElement('p');
    question.className = 'preference-question';
    question.textContent = preference.question;
    const answer = document.createElement('p');
    answer.className = 'preference-answer';
    answer.textContent = preference.answer;
    item.append(question, answer);
    preferencesList.append(item);
  }
}

async function refreshPreferences() {
  try {
    const response = await fetch('/api/preferences');
    const result = await response.json();
    if (response.ok && Array.isArray(result.preferences)) renderPreferences(result.preferences);
  } catch { /* Saved choices remain visible if a refresh temporarily fails. */ }
}

function makeQuestionCard(event) {
  const card = document.createElement('div');
  card.className = 'question-card';
  const heading = document.createElement('p');
  heading.className = 'question-heading';
  heading.textContent = 'Quick organizing preference';
  const prompt = document.createElement('p');
  prompt.className = 'question-prompt';
  prompt.textContent = event.question;
  const options = document.createElement('div');
  options.className = 'question-options';
  const status = document.createElement('span');
  status.className = 'question-status';
  status.setAttribute('role', 'status');
  for (const option of event.options) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = option;
    button.addEventListener('click', async () => {
      for (const choice of options.querySelectorAll('button')) choice.disabled = true;
      status.textContent = 'Saving this preference…';
      try {
        const response = await fetch('/api/answer', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ token: event.token, answer: option }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not save this preference.');
        status.textContent = 'Saved · I’ll use this on future runs';
        card.classList.add('question-answered');
        await refreshPreferences();
      } catch (error) {
        status.textContent = error.message;
        for (const choice of options.querySelectorAll('button')) choice.disabled = false;
      }
    });
    options.append(button);
  }
  card.append(heading, prompt, options, status);
  statusMessage.insertAdjacentElement('afterend', card);
}

function parseToolEvent(event) {
  if (event.type === 'tool_started') {
    makeToolItem(event.tool || 'unknown_tool', event.arguments, event.callId);
    statusMessage.textContent = `Agent is running ${event.tool || 'a tool'}…`;
  } else if (event.type === 'tool_finished') {
    const item = [...toolList.children].find(entry => entry.dataset.callId === event.callId);
    const state = item?.querySelector('.tool-status');
    if (state) {
      state.textContent = 'Completed';
      state.classList.add('complete');
    }
  } else if (event.type === 'tool') {
    const item = makeToolItem(event.tool, event.arguments, `fallback-${toolList.children.length}`, true);
    const state = item.querySelector('.tool-status');
    if (event.result?.ok === false) {
      state.textContent = `Needs attention · ${event.result.error}`;
      state.classList.remove('complete');
      state.classList.add('error');
    }
  } else if (event.type === 'stage') {
    statusMessage.textContent = event.message;
  } else if (event.type === 'warning') {
    statusMessage.textContent = event.message;
  } else if (event.type === 'approval_required') {
    makeApprovalCard(event);
    statusMessage.textContent = `Waiting for approval to move ${event.arguments?.from || 'a confidential file'} into Confidential/…`;
  } else if (event.type === 'question_required') {
    makeQuestionCard(event);
    statusMessage.textContent = 'Choose an option; I’ll save it for later runs.';
  } else if (event.type === 'text') {
    resultText.textContent = event.text || '';
  } else if (event.type === 'done') {
    const failed = event.status !== 'completed' || Boolean(event.error);
    const hasWarning = Boolean(event.warning);
    runState.textContent = failed ? 'FINISHED WITH NOTES' : hasWarning ? 'FILES LEFT IN PLACE' : 'COMPLETE';
    runState.className = `run-state ${failed || hasWarning ? 'failed' : 'done'}`;
    resultTitle.textContent = failed ? 'Organization finished' : hasWarning ? 'Some files stayed put' : 'All sorted';
    if (event.error) resultText.textContent = `${resultText.textContent}${resultText.textContent ? '\n\n' : ''}${event.error}`;
    if (event.warning) resultText.textContent = `${resultText.textContent}${resultText.textContent ? '\n\n' : ''}${event.warning}`;
    if (!resultText.textContent) resultText.textContent = `Files from ${event.directory} have been placed into subfolders.`;
    resultCard.classList.remove('hidden');
    statusMessage.textContent = failed ? 'The run ended with a note. Review the activity above.' : hasWarning ? 'Confidential files were left in place after approval was declined.' : 'Every root-level file has been placed into a subfolder.';
  }
}

async function consumeStream(response) {
  if (!response.ok) {
    const problem = await response.json().catch(() => ({}));
    throw new Error(problem.error || `Request failed (${response.status})`);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.trim()) continue;
      try { parseToolEvent(JSON.parse(line)); } catch { /* Ignore malformed display events. */ }
    }
    if (done) break;
  }
  if (buffer.trim()) {
    try { parseToolEvent(JSON.parse(buffer)); } catch { /* Ignore malformed display events. */ }
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (organizeButton.disabled) return;
  const runId = window.bahOrganizerRunId?.();
  organizeButton.disabled = true;
  runState.textContent = 'WORKING';
  runState.className = 'run-state active';
  statusMessage.textContent = 'Preparing the selected directory…';
  toolList.replaceChildren();
  document.querySelectorAll('.approval-card, .question-card').forEach(card => card.remove());
  resultCard.classList.add('hidden');
  resultText.textContent = '';
  try {
    const response = await fetch('/api/organize', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ directory: directoryInput.value, runId }),
    });
    await consumeStream(response);
  } catch (error) {
    runState.textContent = 'ERROR';
    runState.className = 'run-state failed';
    statusMessage.textContent = error.message;
    resultTitle.textContent = 'Could not organize this folder';
    resultText.textContent = error.message;
    resultCard.classList.remove('hidden');
  } finally {
    organizeButton.disabled = false;
    window.dispatchEvent(new CustomEvent('organizer:finished', { detail: { runId } }));
  }
});

checkStatus();
refreshPreferences();
const statusTimer = window.setInterval(async () => {
  await checkStatus();
  if (!organizeButton.disabled) window.clearInterval(statusTimer);
}, 1200);
