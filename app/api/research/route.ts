export const runtime = 'edge';

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-haiku-4-5';

function enc(obj: unknown): string {
  return `data: ${JSON.stringify(obj)}\n\n`;
}

async function callClaude(prompt: string, apiKey: string): Promise<ReadableStream<Uint8Array>> {
  const res = await fetch(ANTHROPIC_API_URL, {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1024,
      stream: true,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!res.ok || !res.body) {
    throw new Error(`Anthropic API error: ${res.status}`);
  }

  return res.body;
}

async function streamStep(
  controller: ReadableStreamDefaultController<Uint8Array>,
  textEncoder: TextEncoder,
  stepId: string,
  label: string,
  prompt: string,
  apiKey: string
): Promise<string> {
  const startTs = Date.now();
  controller.enqueue(textEncoder.encode(enc({ type: 'step_start', step: stepId, label })));

  const body = await callClaude(prompt, apiKey);
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let fullText = '';
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const raw = line.slice(6).trim();
      if (raw === '[DONE]') continue;
      try {
        const event = JSON.parse(raw);
        if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
          const text = event.delta.text ?? '';
          fullText += text;
          controller.enqueue(textEncoder.encode(enc({ type: 'step_text', step: stepId, text })));
        }
      } catch {
        // skip malformed lines
      }
    }
  }

  const duration = Date.now() - startTs;
  controller.enqueue(textEncoder.encode(enc({ type: 'step_done', step: stepId, duration })));
  return fullText;
}

export async function POST(req: Request) {
  const { question } = (await req.json()) as { question: string };
  const apiKey = process.env.ANTHROPIC_API_KEY ?? '';

  const startTs = Date.now();
  const textEncoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        // Step 1: Decompose
        const decomposeText = await streamStep(
          controller,
          textEncoder,
          'decompose',
          '🧠 Decomposing question',
          `You are a research planning assistant. Break the following research question into 3-4 specific, focused sub-queries that together will answer the main question comprehensively.

Question: ${question}

Return ONLY a numbered list, one sub-query per line, like:
1. Sub-query one
2. Sub-query two
3. Sub-query three

No preamble, no explanation — just the numbered list.`,
          apiKey
        );

        // Parse sub-queries
        const subQueries = decomposeText
          .split('\n')
          .map((l) => l.replace(/^\d+\.\s*/, '').trim())
          .filter((l) => l.length > 0);

        // Step 2: Research each sub-query
        const researchResults: string[] = [];
        for (let i = 0; i < subQueries.length; i++) {
          const sq = subQueries[i];
          const text = await streamStep(
            controller,
            textEncoder,
            `research_${i + 1}`,
            `🔍 Researching: ${sq}`,
            `You are a knowledgeable research assistant. Provide a thorough, accurate answer to the following research question. Draw on your broad knowledge base and be specific with facts, examples, and nuances.

Research question: ${sq}

Write 2-3 well-structured paragraphs. Be concrete and informative. No preamble needed — start directly with the answer.`,
            apiKey
          );
          researchResults.push(`## ${sq}\n\n${text}`);
        }

        const allResearch = researchResults.join('\n\n---\n\n');

        // Step 3: Analyze
        const analysisText = await streamStep(
          controller,
          textEncoder,
          'analyze',
          '⚡ Analyzing findings',
          `You are an analytical assistant. Review the research findings below and identify the most important insights, patterns, tensions, and themes.

Original question: ${question}

Research findings:
${allResearch}

Identify 3-5 key insights. Format as a bullet list starting each point with "• ". Be concise but substantive. No preamble.`,
          apiKey
        );

        // Step 4: Synthesize
        const reportText = await streamStep(
          controller,
          textEncoder,
          'synthesize',
          '📝 Synthesizing report',
          `You are a professional research report writer. Using the research and analysis below, write a comprehensive, well-structured report.

Original question: ${question}

Research findings:
${allResearch}

Key insights:
${analysisText}

Write a report with these sections using markdown:
# [Report Title]

## Executive Summary
(2-3 sentences capturing the core answer)

## Key Findings
(3-5 bullet points with the most important facts)

## Detailed Analysis
(2-3 sections with ## headers diving deep into the topic)

## Conclusion
(1-2 paragraphs wrapping up)

Use markdown formatting throughout. Be thorough and professional.`,
          apiKey
        );

        // Step 5: Complete
        const wordCount = reportText.split(/\s+/).filter((w) => w.length > 0).length;
        const totalMs = Date.now() - startTs;
        controller.enqueue(
          textEncoder.encode(
            enc({
              type: 'step_start',
              step: 'complete',
              label: '✅ Complete',
            })
          )
        );
        controller.enqueue(
          textEncoder.encode(
            enc({
              type: 'step_text',
              step: 'complete',
              text: `Research complete! ${subQueries.length} sub-queries researched • ~${wordCount} words in final report • ${(totalMs / 1000).toFixed(1)}s total`,
            })
          )
        );
        controller.enqueue(
          textEncoder.encode(enc({ type: 'step_done', step: 'complete', duration: 0 }))
        );

        controller.enqueue(textEncoder.encode(enc({ type: 'done', totalMs, report: reportText })));
      } catch (err) {
        controller.enqueue(
          textEncoder.encode(enc({ type: 'error', message: String(err) }))
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
