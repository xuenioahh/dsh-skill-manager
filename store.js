import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const helper = fileURLToPath(new URL('./store_fs.py', import.meta.url));

/** Run a single transaction. The helper's arguments are fixed; input is JSON on stdin. */
export function store(root, action, payload = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn('python3', ['-I', '-B', helper], { stdio: ['pipe', 'pipe', 'pipe'] });
    let output = '';
    let diagnostic = '';
    child.stdout.setEncoding('utf8').on('data', chunk => { output += chunk; });
    child.stderr.setEncoding('utf8').on('data', chunk => { diagnostic = (diagnostic + chunk).slice(-512); });
    child.on('error', reject);
    child.stdin.on('error', () => {}); // Spawn/close reports an unavailable or exited helper.
    child.on('close', code => {
      try {
        if (code !== 0) throw new Error(diagnostic || 'Skill storage helper exited.');
        const response = JSON.parse(output);
        if (response.error) {
          const error = Object.assign(new Error(response.error.message), { code: response.error.code });
          reject(error);
        } else {
          resolve(response.value);
        }
      } catch (error) {
        reject(error);
      }
    });
    child.stdin.end(JSON.stringify({ root, action, payload }));
  });
}
