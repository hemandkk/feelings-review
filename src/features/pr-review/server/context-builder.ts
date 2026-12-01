import { APP_CONFIG } from '@/config/app.config';

const SKIPPED_PATH =
  /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.lock)$|\.(png|jpe?g|gif|webp|ico|svg|pdf|zip|gz|woff2?|mp4|min\.js|map)$/i;

export type ContextFile = {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch?: string;
  source?: string | null;
};

export type ReviewContext = {
  text: string;
  included: string[];
  skipped: string[];
  truncated: boolean;
  sourceFiles: string[];
};

export function buildReviewContext(files: ContextFile[]): ReviewContext {
  const included: string[] = [];
  const skipped: string[] = [];
  const sourceFiles: string[] = [];
  const sections: string[] = [];
  let truncated = false;
  let used = 0;

  const ranked = [...files].sort(
    (left, right) => right.additions + right.deletions - (left.additions + left.deletions),
  );

  for (const file of ranked) {
    if (included.length >= APP_CONFIG.limits.maxPullRequestFiles) {
      skipped.push(file.filename);
      truncated = true;
      continue;
    }

    if (SKIPPED_PATH.test(file.filename) || !file.patch) {
      skipped.push(file.filename);
      continue;
    }

    const patch = file.patch.slice(0, APP_CONFIG.limits.maxPatchCharacters);
    const source = file.source
      ? extractSurroundingSource(file.source, file.patch).slice(
          0,
          APP_CONFIG.limits.maxSourceCharacters,
        )
      : '';
    const section = [
      `File: ${file.filename}`,
      `Status: ${file.status}`,
      source ? `Surrounding source:\n${source}` : 'Surrounding source: unavailable',
      `Patch:\n${patch}`,
    ].join('\n');

    if (used + section.length > APP_CONFIG.limits.maxCodeContextLength) {
      skipped.push(file.filename);
      truncated = true;
      continue;
    }

    sections.push(section);
    included.push(file.filename);
    used += section.length;

    if (source) {
      sourceFiles.push(file.filename);
    }

    if (patch.length < (file.patch?.length ?? 0)) {
      truncated = true;
    }
  }

  const notice = truncated
    ? 'Context note: the diff was truncated to stay inside the review size limit.'
    : 'Context note: the supplied diff is complete for the included files.';

  return {
    text: [notice, ...sections].join('\n\n'),
    included,
    skipped,
    truncated,
    sourceFiles,
  };
}

export function extractSurroundingSource(source: string, patch: string | undefined): string {
  const lines = source.split('\n');
  const ranges = parseAddedRanges(patch);

  if (ranges.length === 0) {
    return lines
      .slice(0, 80)
      .map((line, index) => `${index + 1}: ${line}`)
      .join('\n');
  }

  const selected = new Set<number>();

  for (const range of ranges) {
    const start = Math.max(1, range.start - 20);
    const end = Math.min(lines.length, range.end + 20);

    for (let lineNumber = start; lineNumber <= end; lineNumber += 1) {
      selected.add(lineNumber);
    }
  }

  const ordered = [...selected].sort((left, right) => left - right);
  const chunks: string[] = [];
  let previous = 0;

  for (const lineNumber of ordered) {
    if (previous && lineNumber > previous + 1) {
      chunks.push('…');
    }

    const line = lines[lineNumber - 1] ?? '';
    chunks.push(`${lineNumber}: ${line}`);
    previous = lineNumber;
  }

  return chunks.join('\n');
}

function parseAddedRanges(patch: string | undefined): Array<{ start: number; end: number }> {
  if (!patch) {
    return [];
  }

  const ranges: Array<{ start: number; end: number }> = [];

  for (const line of patch.split('\n')) {
    const match = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(line);

    if (!match?.[1]) {
      continue;
    }

    const start = Number(match[1]);
    const length = match[2] ? Number(match[2]) : 1;

    if (length === 0) {
      continue;
    }

    ranges.push({ start, end: start + length - 1 });
  }

  return ranges;
}
