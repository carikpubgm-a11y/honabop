"use client";
import type { WardrobeViewerProps } from "@/lib/contracts";
export default function WardrobeViewer({ label, className }: WardrobeViewerProps) {
  return <div role="img" aria-label={label} className={className} />;
}
