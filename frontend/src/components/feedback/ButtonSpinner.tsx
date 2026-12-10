import { Spinner } from './Spinner';

type ButtonSpinnerProps = {
  label: string;
};

/** Pending content for action buttons: spinner + label. */
export function ButtonSpinner({ label }: ButtonSpinnerProps) {
  return (
    <span className="button-spinner">
      <Spinner size="sm" label="" />
      <span>{label}</span>
    </span>
  );
}
