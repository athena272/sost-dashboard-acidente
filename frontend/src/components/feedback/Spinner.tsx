import { Loader2 } from 'lucide-react';

type SpinnerSize = 'sm' | 'md';

const SIZE_PX: Record<SpinnerSize, number> = {
  sm: 16,
  md: 20,
};

type SpinnerProps = {
  size?: SpinnerSize;
  className?: string;
  label?: string;
};

export function Spinner({
  size = 'sm',
  className = '',
  label = 'Carregando',
}: SpinnerProps) {
  const named = Boolean(label);
  return (
    <Loader2
      className={`spinner${className ? ` ${className}` : ''}`}
      size={SIZE_PX[size]}
      strokeWidth={2.25}
      aria-hidden={named ? undefined : true}
      aria-label={named ? label : undefined}
      role={named ? 'status' : undefined}
    />
  );
}
