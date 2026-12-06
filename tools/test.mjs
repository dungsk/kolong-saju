import { spawn } from 'node:child_process';

const child = spawn(process.execPath, ['--test', '--test-concurrency=1', '--test-reporter=tap', 'tests/*.test.mjs']);
const ascii = chunk => chunk.replace(/[^\x00-\x7f]/g, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
for (const [source, target] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
  source.setEncoding('utf8');
  source.on('data', chunk => target.write(ascii(chunk)));
}
child.on('exit', code => { process.exitCode = code ?? 1; });
