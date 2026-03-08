'use client';

import { useEffect, useRef } from 'react';
import StepCard, { Step } from './StepCard';

interface AgentFeedProps {
  steps: Step[];
}

export default function AgentFeed({ steps }: AgentFeedProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [steps.length]);

  if (steps.length === 0) return null;

  return (
    <div className="flex flex-col gap-3 w-full">
      {steps.map((step) => (
        <StepCard key={step.id} step={step} />
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
