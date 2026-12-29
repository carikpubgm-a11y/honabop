"use client";

import dynamic from "next/dynamic";
import { Component, useState, useSyncExternalStore, type ReactNode } from "react";
import type { WardrobeViewerProps } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { FrontView } from "./FrontView";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

let webgl: boolean | undefined;
function hasWebGL(): boolean {
  if (webgl === undefined) {
    try {
      const context = document.createElement("canvas").getContext("webgl2");
      webgl = context !== null;
      context?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webgl = false;
    }
  }
  return webgl;
}
const never = () => () => {};

class Fallback extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** The shared wardrobe picture: 3D when the device can, a flat drawing otherwise. */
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
  const supported = useSyncExternalStore(never, hasWebGL, () => false);
  const [lost, setLost] = useState(false);
  const view = { build, selection, doorsOpen, selectedSection, onSelectSection, showDimensions, showPerson };
  const flat = <FrontView {...view} />;

  return (
    <div role="group" aria-label={label} className={cx("relative overflow-hidden", className)}>
      {supported && !lost && build.parts.length > 0 ? (
        <Fallback fallback={flat}>
          <Scene key={lite ? "lite" : "full"} {...view} lite={lite} onLost={() => setLost(true)} />
        </Fallback>
      ) : (
        flat
      )}
    </div>
  );
}
