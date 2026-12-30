import type { FurnitureBuild } from "./wardrobe";
import type { MaterialId, TierSelection } from "./materials";

/**
 * Props of the shared 3D wardrobe, default export of
 * `@/features/configurator/viewer/WardrobeViewer`. Load it with next/dynamic
 * and ssr: false. Used by the configurator, the maker's order page and the
 * landing page.
 */
export interface WardrobeViewerProps {
  build: FurnitureBuild;
  selection: TierSelection;
  doorsOpen?: boolean;
  selectedSection?: number | null;
  onSelectSection?: (section: number) => void;
  /** Dimension lines with real sizes. */
  showDimensions?: boolean;
  /** 1700 mm silhouette for scale. */
  showPerson?: boolean;
  /** Light mode for weak phones: no shadows, lower resolution. */
  lite?: boolean;
  /** Accessible description of what is drawn. */
  label: string;
  className?: string;
}

/** Finish of a visible surface: a board material or bought metal. */
export type Finish = MaterialId | "metal-dark" | "metal-light" | "zinc" | "glass-frame" | "rubber";
