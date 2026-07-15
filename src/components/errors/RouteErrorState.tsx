import { Link, useRouter } from "@tanstack/react-router";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorReference } from "./ErrorReference";
import { errorReference } from "./error-reference";

interface RouteErrorStateProps {
  error: Error;
  reset: () => void;
  title: string;
  description: string;
  homeLabel: string;
  homeTo: string;
  contact?: boolean;
}

export function RouteErrorState({
  error,
  reset,
  title,
  description,
  homeLabel,
  homeTo,
  contact,
}: RouteErrorStateProps) {
  const router = useRouter();
  const reference = errorReference(error);
  return (
    <div className="grid min-h-[60vh] place-items-center bg-background px-4 py-10">
      <Card role="alert" tabIndex={-1} className="w-full max-w-lg p-6 text-center">
        <div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-destructive/10 text-destructive">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button
            onClick={() => {
              router.invalidate();
              reset();
            }}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Retry
          </Button>
          <Button asChild variant="outline">
            <Link to={homeTo}>{homeLabel}</Link>
          </Button>
          {contact && (
            <Button asChild variant="outline">
              <Link to="/contact">Contact Support</Link>
            </Button>
          )}
        </div>
        <div className="mt-4">
          <ErrorReference reference={reference} />
        </div>
        {import.meta.env.DEV && (
          <details className="mt-4 text-left text-xs text-muted-foreground">
            <summary>Developer details</summary>
            <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3">
              {error.message}
            </pre>
          </details>
        )}
      </Card>
    </div>
  );
}
