import { AlertTriangle, CheckCircle2, Info, Lock, MinusCircle, XCircle } from 'lucide-react';

export type StatusTone = 'ok' | 'warn' | 'error' | 'info' | 'locked' | 'neutral';

interface StatusLabelProps {
  tone: StatusTone;
  label: string;
  className?: string;
}

const TONE_MAP: Record<StatusTone, { color: string; Icon: typeof CheckCircle2 }> = {
  ok: { color: 'text-[#7fd6c2]', Icon: CheckCircle2 },
  warn: { color: 'text-[#ffc65c]', Icon: AlertTriangle },
  error: { color: 'text-[#f08080]', Icon: XCircle },
  info: { color: 'text-[#e8eef2]', Icon: Info },
  locked: { color: 'text-[#ffc65c]', Icon: Lock },
  neutral: { color: 'text-[#9eb1bf]', Icon: MinusCircle },
};

/**
 * Accessible inline status label that pairs an explicit icon and text
 * with semantic color so status is never communicated by color alone.
 */
export function StatusLabel({ tone, label, className = '' }: StatusLabelProps) {
  const { color, Icon } = TONE_MAP[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${color} ${className}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
