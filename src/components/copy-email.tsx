"use client";

import { useEffect, useRef, useState } from "react";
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
  // The count makes each click new, so the same message is timed and announced again
  const [{ status, count }, setResult] = useState<{
    status: keyof typeof labels;
    count: number;
  }>({ status: "idle", count: 0 });
  const show = (status: keyof typeof labels) =>
    setResult(({ count }) => ({ status, count: count + 1 }));

  useEffect(() => {
    if (status === "idle") return;
    const timer = setTimeout(() => show("idle"), 2000);
    return () => clearTimeout(timer);
  }, [status, count]);

  // A slow click can finish after a later one, and must not replace its message
  const latestClick = useRef(0);
  const copy = async () => {
    const click = ++latestClick.current;
    const showLatest = (status: keyof typeof labels) => {
      if (click === latestClick.current) show(status);
    };
    try {
      // Missing or refused in some browsers, such as those inside other apps
      await navigator.clipboard.writeText(email);
      showLatest("copied");
    } catch {
      showLatest("failed");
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
        {status !== "idle" && <span key={count}>{labels[status]}</span>}
      </span>
    </div>
  );
}
