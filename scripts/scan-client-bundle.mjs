import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const root = path.join(process.cwd(), '.next', 'static');
const forbidden = ['SESSION_SECRET', 'MOCK_USER_PASSWORD', 'GEMINI_API_KEY', 'GITHUB_TOKEN'];

function collect(directory) {
  return readdirSync(directory).flatMap((entry) => {
    const fullPath = path.join(directory, entry);

    if (statSync(fullPath).isDirectory()) {
      return collect(fullPath);
    }

    return [fullPath];
  });
}

const matches = [];

for (const file of collect(root)) {
  const source = readFileSync(file, 'utf8');

  for (const token of forbidden) {
    if (source.includes(token)) {
      matches.push(`${file}: ${token}`);
    }
  }
}

if (matches.length > 0) {
  console.error(matches.join('\n'));
  process.exit(1);
}

console.log('Client bundle does not contain server secret names.');
