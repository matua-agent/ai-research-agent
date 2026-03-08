'use client';

import { useState, useCallback } from 'react';
import AgentFeed from '@/components/AgentFeed';
import ResearchReport from '@/components/ResearchReport';
import { Step } from '@/components/StepCard';

const SAMPLE_QUESTIONS = [
  "What are the tradeoffs between RAG and fine-tuning for LLM applications?",
  "How does transformer attention work and what are its limitations?",
  "What is the current state of AI agent frameworks?",
  "How do vector databases compare to traditional search?",
  "What makes a good system prompt?",
];

export default function Home() {
  const [question, setQuestion] = useState('');
  const [steps, setSteps] = useState<Step[]>([]);
  const [report, setReport] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState('');

  const updateStep = useCallback((id: string, patch: Partial<Step>) => {
    setSteps((prev) => {
      const existing = prev.find((s) => s.id === id);
      if (!existing) {
        return [
          ...prev,
          {
            id,
            label: patch.label ?? id,
            status: patch.status ?? 'running',
            text: patch.text ?? '',
            startedAt: Date.now(),
            ...patch,
          },
        ];
      }
      return prev.map((s) => (s.id === id ? { ...s, ...patch } : s));
    });
  }, []);

  const runAgent = useCallback(
    async (q: string) => {
      if (!q.trim() || isRunning) return;
      setSteps([]);
      setReport('');
      setError('');
      setIsRunning(true);

      try {
        const res = await fetch('/api/research', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: q }),
        });

        if (!res.ok || !res.body) {
          throw new Error(`Request failed: ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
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
            try {
              const event = JSON.parse(raw);

              if (event.type === 'step_start') {
                updateStep(event.step, {
                  label: event.label,
                  status: 'running',
                  text: '',
                  startedAt: Date.now(),
                });
              } else if (event.type === 'step_text') {
                setSteps((prev) =>
                  prev.map((s) =>
                    s.id === event.step ? { ...s, text: s.text + event.text } : s
                  )
                );
              } else if (event.type === 'step_done') {
                setSteps((prev) =>
                  prev.map((s) =>
                    s.id === event.step
                      ? { ...s, status: 'done', duration: event.duration }
                      : s
                  )
                );
              } else if (event.type === 'done') {
                if (event.report) setReport(event.report);
              } else if (event.type === 'error') {
                setError(event.message ?? 'Unknown error');
              }
            } catch {
              // skip
            }
          }
        }
      } catch (err) {
        setError(String(err));
      } finally {
        setIsRunning(false);
      }
    },
    [isRunning, updateStep]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runAgent(question);
  };

  const handleChip = (q: string) => {
    setQuestion(q);
    runAgent(q);
  };

  const hasStarted = steps.length > 0;

  return (
    <div className="min-h-screen flex flex-col bg-zinc-950">
      {/* Header */}
      <header className="border-b border-zinc-800/60 px-6 py-4 flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🤖</span>
          <div>
            <h1 className="text-lg font-bold text-zinc-100 leading-none">AI Research Agent</h1>
            <p className="text-xs text-zinc-500 mt-0.5">Powered by Claude Haiku</p>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {isRunning && (
            <div className="flex items-center gap-2 text-xs text-yellow-400">
              <span className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
              Agent running...
            </div>
          )}
        </div>
      </header>

      {/* Main layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Input + Feed */}
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          {/* Input area */}
          <div className="px-6 py-5 border-b border-zinc-800/60 bg-zinc-950/80 backdrop-blur-sm">
            <form onSubmit={handleSubmit} className="flex gap-3">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a research question..."
                disabled={isRunning}
                className="flex-1 bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-3 text-zinc-100 placeholder-zinc-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 disabled:opacity-50 transition-all"
              />
              <button
                type="submit"
                disabled={isRunning || !question.trim()}
                className="px-5 py-3 bg-blue-600 hover:bg-blue-500 disabled:bg-zinc-700 disabled:cursor-not-allowed text-white rounded-xl text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap"
              >
                {isRunning ? (
                  <>
                    <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Running...
                  </>
                ) : (
                  <>
                    <span>▶</span>
                    Run Agent
                  </>
                )}
              </button>
            </form>

            {/* Sample question chips */}
            {!hasStarted && (
              <div className="mt-3 flex flex-wrap gap-2">
                {SAMPLE_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    onClick={() => handleChip(q)}
                    disabled={isRunning}
                    className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 hover:border-zinc-600 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-left"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Agent feed */}
          <div className="flex-1 overflow-y-auto px-6 py-5">
            {!hasStarted ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <div className="text-6xl mb-4">🧠</div>
                <h2 className="text-xl font-semibold text-zinc-300 mb-2">Ready to research</h2>
                <p className="text-sm text-zinc-500 max-w-md">
                  Ask any research question. The agent will decompose it, research each aspect,
                  analyze findings, and synthesize a comprehensive report — all in real time.
                </p>
              </div>
            ) : (
              <>
                {error && (
                  <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
                    {error}
                  </div>
                )}
                <AgentFeed steps={steps} />
              </>
            )}
          </div>
        </div>

        {/* Right sidebar: Report */}
        {report && (
          <div className="w-[480px] shrink-0 border-l border-zinc-800/60 overflow-y-auto p-5 bg-zinc-950/50">
            <ResearchReport report={report} />
          </div>
        )}
      </div>
    </div>
  );
}
