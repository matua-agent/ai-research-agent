'use client';

import ReactMarkdown from 'react-markdown';

interface ResearchReportProps {
  report: string;
}

export default function ResearchReport({ report }: ResearchReportProps) {
  if (!report) return null;

  return (
    <div className="rounded-xl border border-zinc-700/50 bg-zinc-900/60 backdrop-blur-sm overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-zinc-700/50 bg-zinc-800/50">
        <div className="w-2 h-2 rounded-full bg-green-400" />
        <span className="text-sm font-semibold text-zinc-300">Research Report</span>
      </div>
      <div className="p-5 prose prose-invert prose-sm max-w-none
        prose-headings:text-zinc-100 prose-headings:font-semibold
        prose-h1:text-xl prose-h1:mb-4
        prose-h2:text-base prose-h2:mt-5 prose-h2:mb-2 prose-h2:text-zinc-200
        prose-p:text-zinc-300 prose-p:leading-relaxed prose-p:text-sm
        prose-li:text-zinc-300 prose-li:text-sm
        prose-ul:my-2 prose-ol:my-2
        prose-strong:text-zinc-100
        prose-hr:border-zinc-700
        overflow-y-auto max-h-[70vh]
      ">
        <ReactMarkdown>{report}</ReactMarkdown>
      </div>
    </div>
  );
}
