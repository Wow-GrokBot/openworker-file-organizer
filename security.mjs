const apiKeyPatterns = [
  /\bsk-(?:proj-)?[A-Za-z0-9_-]{16,}\b/g,
  /\b(?:sk|pk)_(?:live|test)_[A-Za-z0-9]{16,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bglpat-[A-Za-z0-9_-]{20,}\b/g,
  /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
  /\bAIza[0-9A-Za-z_-]{30,}\b/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  /\bBearer\s+[A-Za-z0-9._~+/-]{16,}={0,2}/gi,
  /((?:[A-Za-z0-9_.-]*[_ -])?(?:api[_ -]?key|secret[_ -]?(?:access[_ -]?)?key|access[_ -]?token|client[_ -]?secret|token)\b["']?\s*[:=]\s*["']?)[A-Za-z0-9._~+/-]{12,}={0,2}(["']?)/gi,
];

export function isBlockedReadName(path) {
  const name = path.split('/').at(-1);
  return name === '.env' || name.endsWith('.key');
}

export function confidentialReasonForName(path) {
  if (isBlockedReadName(path)) return 'filename identifies a protected environment or key file';
  return undefined;
}

export function redactApiKeys(text) {
  let redacted = text;
  for (const pattern of apiKeyPatterns) {
    pattern.lastIndex = 0;
    redacted = redacted.replace(pattern, (...args) => {
      const prefix = typeof args[1] === 'string' && pattern.source.startsWith('(') ? args[1] : '';
      const suffix = pattern.source.startsWith('(') && typeof args[2] === 'string' ? args[2] : '';
      return `${prefix}[REDACTED API KEY]${suffix}`;
    });
  }
  return { text: redacted, redacted: redacted !== text };
}

export function inspectText(path, text) {
  const redacted = redactApiKeys(text);
  const nameReason = confidentialReasonForName(path);
  if (nameReason) return { confidential: true, reason: nameReason, ...redacted };
  if (redacted.redacted) return { confidential: true, reason: 'API key or token detected and redacted', ...redacted };
  return { confidential: false, ...redacted };
}
