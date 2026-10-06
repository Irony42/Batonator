// PostToolUse hook: formats the file an agent just edited, so diffs stay clean.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const FORMATTED = /\.(ts|tsx|js|mjs|json|css|md|html|yaml|yml)$/;

let input = '';
for await (const chunk of process.stdin) input += chunk;

try {
  const file = JSON.parse(input)?.tool_input?.file_path;
  const root = process.cwd();
  // Run Prettier's own script with this Node: no shell, so the path is never interpreted.
  const prettier = join(root, 'node_modules', 'prettier', 'bin', 'prettier.cjs');
  if (
    file &&
    FORMATTED.test(file) &&
    !relative(root, resolve(file)).startsWith('..') &&
    existsSync(prettier)
  ) {
    execFileSync(
      process.execPath,
      [prettier, '--write', '--ignore-unknown', '--log-level', 'warn', file],
      {
        stdio: 'inherit',
      },
    );
  }
} catch {
  // Never block an edit because formatting failed; `npm run format:check` catches it later.
}
