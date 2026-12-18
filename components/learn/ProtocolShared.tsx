import React, { useEffect, useRef } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

export const LatexInline: React.FC<{ tex: string; className?: string }> = ({ tex, className = '' }) => {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (ref.current) {
      try {
        katex.render(tex, ref.current, { throwOnError: false, displayMode: false });
      } catch {
        ref.current.textContent = tex;
      }
    }
  }, [tex]);
  return <span ref={ref} className={className} />;
};

export const LatexBlock: React.FC<{ tex: string; className?: string }> = ({ tex, className = '' }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) {
      try {
        katex.render(tex, ref.current, { throwOnError: false, displayMode: true });
      } catch {
        ref.current.textContent = tex;
      }
    }
  }, [tex]);
  return (
    <div className="relative overflow-hidden my-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#050914]">
      <div
        className="absolute inset-0 pointer-events-none opacity-35 dark:opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(rgba(99,102,241,0.32) 0.75px, transparent 0.75px)',
          backgroundSize: '16px 16px',
        }}
      />
      <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent pointer-events-none" />
      <div
        ref={ref}
        className={`relative z-10 overflow-x-auto px-4 py-3 text-slate-900 dark:text-slate-100 ${className}`}
      />
    </div>
  );
};

export interface StatusIndicatorProps {
  tone: 'nominal' | 'warning' | 'critical' | 'neutral';
  label: string;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({ tone, label }) => {
  const styles = {
    nominal: {
      glyph: '◆',
      cls: 'text-emerald-700 dark:text-emerald-400',
    },
    warning: {
      glyph: '▲',
      cls: 'text-amber-700 dark:text-amber-400',
    },
    critical: {
      glyph: '✖',
      cls: 'text-rose-700 dark:text-rose-400',
    },
    neutral: {
      glyph: '◇',
      cls: 'text-slate-600 dark:text-slate-400',
    },
  }[tone];

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider whitespace-nowrap shrink-0 ${styles.cls}`}
    >
      <span aria-hidden="true" className="text-[10px] leading-none">
        {styles.glyph}
      </span>
      <span>{label}</span>
    </span>
  );
};

export const ProtocolHeader: React.FC<{
  badge: string;
  badgeTone?: 'indigo' | 'cyan' | 'emerald' | 'amber' | 'rose' | 'violet';
  title: string;
  subtitle: string;
  rightSlot?: React.ReactNode;
}> = ({ badge, badgeTone = 'indigo', title, subtitle, rightSlot }) => {
  const toneStyles = {
    indigo: {
      text: 'text-indigo-700 dark:text-indigo-300',
      dot: 'bg-indigo-500',
      line: 'from-indigo-500/60 via-cyan-400/35 to-transparent',
    },
    cyan: {
      text: 'text-cyan-700 dark:text-cyan-300',
      dot: 'bg-cyan-500',
      line: 'from-cyan-500/60 via-sky-400/35 to-transparent',
    },
    emerald: {
      text: 'text-emerald-700 dark:text-emerald-300',
      dot: 'bg-emerald-500',
      line: 'from-emerald-500/60 via-teal-400/35 to-transparent',
    },
    amber: {
      text: 'text-amber-700 dark:text-amber-300',
      dot: 'bg-amber-500',
      line: 'from-amber-500/60 via-orange-400/35 to-transparent',
    },
    rose: {
      text: 'text-rose-700 dark:text-rose-300',
      dot: 'bg-rose-500',
      line: 'from-rose-500/60 via-pink-400/35 to-transparent',
    },
    violet: {
      text: 'text-violet-700 dark:text-violet-300',
      dot: 'bg-violet-500',
      line: 'from-violet-500/60 via-indigo-400/35 to-transparent',
    },
  }[badgeTone];

  return (
    <div className="space-y-2.5 pb-5 border-b border-slate-200 dark:border-slate-800 relative">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`w-2 h-2 rotate-45 shrink-0 ${toneStyles.dot}`}
          />
          <span className={`text-[11px] font-mono font-bold uppercase tracking-widest ${toneStyles.text}`}>
            {badge}
          </span>
        </div>
        {rightSlot}
      </div>
      <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
        {title}
      </h2>
      <p className="text-sm text-slate-600 dark:text-slate-400 font-medium max-w-3xl leading-relaxed">
        {subtitle}
      </p>
      <div
        className={`absolute left-0 right-0 bottom-0 h-px bg-gradient-to-r ${toneStyles.line} pointer-events-none`}
      />
    </div>
  );
};
