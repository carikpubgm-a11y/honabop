"use client";
import { Button, type ButtonTone } from "@/components/ui";

export function PrintButton({ children, tone, className }: { children: string; tone?: ButtonTone; className?: string }) {
  return (
    <Button tone={tone} className={className} onClick={() => window.print()}>
      {children}
    </Button>
  );
}
