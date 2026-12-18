import Link from "next/link";
import { Button, buttonClass } from "@/components/ui/button";

/** A full-page problem, with a way forward. */
export function Problem({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="stagger space-y-4 pt-10 text-center">
      <p aria-hidden className="text-4xl">
        📷
      </p>
      <h1 role="alert" className="text-base font-bold text-balance">
        {message}
      </h1>
      {onRetry && (
        <Button onClick={onRetry} className="w-full">
          Try again
        </Button>
      )}
      <Link href="/c" className={`${buttonClass("secondary")} w-full`}>
        See my cards
      </Link>
    </div>
  );
}
