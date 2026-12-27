"use client";

import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";

const labels = { idle: "Copy", copied: "Copied", failed: "Couldn't copy" };

export function CopyEmail({
  email,
  className,
}: {
  email: string;
  className?: string;
}) {
  const [status, setStatus] = useState<keyof typeof labels>("idle");

  useEffect(() => {
    if (status === "idle") return;
    const timer = setTimeout(() => setStatus("idle"), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  const copy = async () => {
    // So that a second click is announced and shown for its full time too.
    // Right away, or React skips it when the browser answers at once
    flushSync(() => setStatus("idle"));
    try {
      // Missing or refused in some browsers, such as those inside other apps
      await navigator.clipboard.writeText(email);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };

  const Icon = status === "copied" ? Check : Copy;
  return (
    <div
      className={cn("print:hidden noscript:hidden", className)}
      data-pagefind-ignore
    >
      <Button type="button" variant="outline" size="sm" onClick={copy}>
        <Icon className="h-4 w-4" aria-hidden="true" />
        {/* In a tag, or the page crashes here when the browser has translated it */}
        <span>{labels[status]}</span>
        {status === "idle" && <span className="sr-only"> email address</span>}
      </Button>
      <span role="status" className="sr-only">
        {status !== "idle" && labels[status]}
      </span>
    </div>
  );
}
