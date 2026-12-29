"use client";

import dynamic from "next/dynamic";
import { Component, useState, type ReactNode } from "react";
import type { WardrobeViewerProps } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { FrontView } from "./FrontView";
import { whenIdle } from "./idle";

/** 3D starts after the page is usable, in two pieces: the code, then the scene. */
const Scene = dynamic(
  async () => {
    await whenIdle();
    const scene = await import("./Scene");
    await whenIdle();
    return scene;
  },
  { ssr: false },
);

/** 3D that fails to load or start must leave the flat drawing, not a broken page. */
class Guard extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** The shared wardrobe picture: a flat drawing at once, 3D as soon as the device can. */
export default function WardrobeViewer({
  build,
  selection,
  doorsOpen = false,
  selectedSection = null,
  onSelectSection,
  showDimensions = false,
  showPerson = false,
  lite = false,
  label,
  className,
}: WardrobeViewerProps) {
  const mode = lite ? "lite" : "full";
  const [drawn, setDrawn] = useState<"lite" | "full" | null>(null);
  const ready = drawn === mode;
  const [lost, setLost] = useState(false);
  const view = { build, selection, doorsOpen, selectedSection, onSelectSection, showDimensions, showPerson };
  const solid = !lost && build.parts.length > 0;

  return (
    <div role="group" aria-label={label} className={cx("relative overflow-hidden", className)}>
      {solid && ready ? null : <FrontView {...view} />}
      {solid ? (
        <Guard onError={() => setLost(true)}>
          <div className={cx("absolute inset-0", !ready && "invisible")}>
            <Scene
              key={mode}
              {...view}
              lite={lite}
              onReady={() => setDrawn(mode)}
              onLost={() => setLost(true)}
            />
          </div>
        </Guard>
      ) : null}
    </div>
  );
}
