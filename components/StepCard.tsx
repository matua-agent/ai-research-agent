'use client';

import { useEffect, useRef } from 'react';

export type StepStatus = 'running' | 'done' | 'failed';

export interface Step {
  id: string;
  label: string;
  status: StepStatus;
  text: string;
  duration?: number;
  startedAt: number;
}

const STEP_COLORS: Record<string, string> = {
  decompose: 'border-blue-500 text-blue-400',
  analyze: 'border-orange-500 text-orange-400',
  synthesize: 'border-green-500 text-green-400',
  complete: 'border-zinc-500 text-zinc-400',
};

function getStepColor(id: string): string {
  if (id.startsWith('research_')) return 'border-purple-500 text-purple-400';
  return STEP_COLORS[id] ?? 'border-zinc-500 text-zinc-400';
}

function getStatusBadge(status: StepStatus) {
  if (status === 'running') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono bg-yellow-500/20 text-yellow-300 border border-yellow-500/30">
        <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse" />
        RUNNING
      </span>
    );
  }
  if (status === 'done') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
        DONE
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono bg-red-500/20 text-red-300 border border-red-500/30">
      <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
      FAILED
    </span>
  );
}

export default function StepCard({ step }: { step: Step }) {
  const textRef = useRef<HTMLDivElement>(null);
  const color = getStepColor(step.id);
  const [borderColor, textColor] = color.split(' ');

  useEffect(() => {
    if (textRef.current && step.status === 'running') {
      textRef.current.scrollTop = textRef.current.scrollHeight;
    }
  }, [step.text, step.status]);

  return (
    <div
      className={`rounded-xl border-l-4 ${borderColor} bg-zinc-900/80 backdrop-blur-sm p-4 transition-all duration-300 ${
        step.status === 'running' ? 'shadow-lg shadow-zinc-900/50 ring-1 ring-white/5 animate-pulse-border' : ''
      }`}
      style={{
        animation: 'slideUp 0.3s ease-out forwards',
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className={`font-semibold text-sm ${textColor}`}>{step.label}</span>
        </div>
        <div className="flex items-center gap-2">
          {step.duration !== undefined && (
            <span className="text-xs text-zinc-500 font-mono">{step.duration}ms</span>
          )}
          {step.status === 'running' && step.duration === undefined && (
            <span className="text-xs text-zinc-500 font-mono">
              {Date.now() - step.startedAt}ms
            </span>
          )}
          {getStatusBadge(step.status)}
        </div>
      </div>

      {/* Content */}
      {step.text && (
        <div
          ref={textRef}
          className="font-mono text-xs text-zinc-300 whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-700"
        >
          {step.text}
          {step.status === 'running' && (
            <span className="inline-block w-2 h-3 bg-zinc-400 ml-0.5 animate-blink" />
          )}
        </div>
      )}
    </div>
  );
}
