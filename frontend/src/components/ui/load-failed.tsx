import { Button } from "./button";

/**
 * Takes the place of content that could not be loaded. Stays on the page, unlike a toast,
 * because the page would be empty without it.
 */
export function LoadFailed({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="animate-rise space-y-3 py-4 text-center">
      <p className="text-stone-600">{message}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
