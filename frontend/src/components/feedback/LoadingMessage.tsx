import { Spinner } from './Spinner';

type LoadingMessageProps = {
  message?: string;
};

export function LoadingMessage({
  message = 'Carregando…',
}: LoadingMessageProps) {
  return (
    <p className="muted inline-spinner" role="status">
      <Spinner size="sm" label="" />
      <span>{message}</span>
    </p>
  );
}
