import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

function collect(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const fullPath = path.join(directory, entry);
    if (statSync(fullPath).isDirectory()) {
      return collect(fullPath);
    }

    return /\.(ts|tsx)$/.test(entry) ? [fullPath] : [];
  });
}

describe('database-free source tree', () => {
  it('does not introduce a database client or server-side file persistence', () => {
    const files = collect(path.join(process.cwd(), 'src')).filter(
      (file) => !file.endsWith('.test.ts') && !file.endsWith('.test.tsx'),
    );
    const forbidden = [
      'DATABASE_URL',
      'prisma',
      'drizzle-orm',
      'mongoose',
      'better-sqlite3',
      'pg.Pool',
      'fs.writeFile',
      'fs.promises.writeFile',
    ];

    for (const file of files) {
      const source = readFileSync(file, 'utf8');

      for (const token of forbidden) {
        expect(source, file).not.toContain(token);
      }
    }
  });

  it('keeps provider credentials out of client components', () => {
    const files = collect(path.join(process.cwd(), 'src')).filter((file) => {
      if (file.endsWith('.test.ts') || file.endsWith('.test.tsx')) {
        return false;
      }

      const source = readFileSync(file, 'utf8');
      return source.startsWith("'use client'") || source.startsWith('"use client"');
    });

    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      expect(source).not.toContain('GEMINI_API_KEY');
      expect(source).not.toContain('GITHUB_TOKEN');
      expect(source).not.toContain('SESSION_SECRET');
      expect(source).not.toContain('env.server');
    }
  });
});
