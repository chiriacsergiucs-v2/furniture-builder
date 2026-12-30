// PreToolUse hook for Bash: rejects a single literal foreground `sleep N` longer than
// 60 seconds. Loops of short sleeps pass: this is a reminder, not a sandbox.
// Waiting belongs in a background command or a PR event, which wakes the session.
const LIMIT_SECONDS = 60;
const UNIT = { '': 1, s: 1, m: 60, h: 3600, d: 86400 };

let raw = '';
for await (const chunk of process.stdin) raw += chunk;

let input = {};
try {
  input = JSON.parse(raw).tool_input ?? {};
} catch {
  process.exit(0);
}

// Drop text the shell does not run: heredoc bodies, quoted strings and comments.
const code = String(input.command ?? '')
  .replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g, '$3')
  .replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, 'q')
  .replace(/(^|\s)#[^\n]*/g, '$1');

// A sleep followed by a single `&` is backgrounded by the shell and blocks nothing.
const sleeps = code.matchAll(
  /(?:^|[;&|({\n]|\b(?:do|then|else|while|until)\s)\s*sleep\s+(\d+(?:\.\d+)?)([smhd]?)(?![\w.])(?!\s*&(?!&))/g,
);
const tooLong = [...sleeps].some(([, n, unit]) => Number(n) * UNIT[unit] > LIMIT_SECONDS);

if (tooLong && input.run_in_background !== true) {
  console.error(
    `sleep over ${LIMIT_SECONDS}s blocks the session. Run the wait with run_in_background, ` +
      'or end the turn and let a PR event or task notification wake you.',
  );
  process.exit(2);
}
