import type { AiProvider, ReviewPromptInput } from '@/lib/ai/types';

export function createMockAiProvider(): AiProvider {
  return {
    name: 'mock',
    async review(input) {
      const findings = [];
      const mentionsEval = input.context.includes('eval(');
      const firstFile = firstFilePath(input.context);

      if (mentionsEval) {
        findings.push({
          severity: 'high' as const,
          title: 'Dynamic evaluation in the changed code',
          body: 'The supplied context includes an eval call. That executes untrusted text as code and is unsafe in a reviewable change.',
          evidence: input.context.includes('eval(userInput)') ? 'eval(userInput)' : 'eval(',
          filePath: firstFile,
        });
      }

      findings.push({
        severity: 'low' as const,
        title: 'Demonstration finding from the submitted context',
        body: `Mock review for “${input.pullRequestTitle}”. The finding cites a file from the constructed context so the result depends on the pull request input.`,
        evidence: firstFile
          ? `Included file: ${firstFile}`
          : 'No file path was present in the context.',
        filePath: firstFile,
      });

      return {
        summary: `Mock review of ${input.pullRequestUrl}. This summary is derived from the prepared context and does not call Gemini.`,
        recommendation: mentionsEval ? 'request_changes' : 'comment',
        findings,
        limitations: [
          'Mock AI demonstration mode did not call Gemini.',
          ...(input.truncated
            ? ['The code context was truncated before it reached the provider.']
            : []),
        ],
      };
    },
  };
}

function firstFilePath(context: ReviewPromptInput['context']): string | undefined {
  const match = /^File: (.+)$/m.exec(context);
  return match?.[1];
}
