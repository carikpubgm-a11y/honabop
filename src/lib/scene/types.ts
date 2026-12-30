import type { Finish, FurnitureKind, HardwareType, PartName, RoomStyle, Vec3 } from "@/lib/contracts";

/**
 * Everything Blender needs for one picture. Axes and units of the engine:
 * x right, y up, z towards the viewer, mm. scripts/render draws exactly this
 * and holds no furniture size of its own.
 */
export interface Scene {
  id: string;
  /** null: not furniture, a close-up of a material. */
  kind: FurnitureKind | null;
  /** Outer size of the furniture. */
  size: { w: number; h: number; d: number };
  pieces: ScenePiece[];
  fittings: SceneFitting[];
  /** Drilled holes, only where the boards are apart and one can see them. */
  holes: SceneHole[];
  /** Openings in a worktop that lies apart: for the sink and the hob. In a room the sink itself cuts them. */
  cutouts?: Box[];
  things: Thing[];
  stage: RoomStage | EmberStage | SwatchStage;
  camera: Camera;
  image: { width: number; height: number; widths: number[]; samples: number };
  /** Every random choice of the picture comes from here. */
  seed: number;
}

export interface Box {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

export type Face = "x-" | "x+" | "y-" | "y+" | "z-" | "z+";

/** A hinged board turned open around a vertical line. */
export interface Turn {
  x: number;
  z: number;
  /** Degrees, counted from above against the clock. */
  angle: number;
}

/** One board, exactly one per engine part. */
export interface ScenePiece extends Box {
  id: string;
  no: number;
  name: PartName;
  finish: Finish;
  grain: "x" | "y" | "z";
  /** Banded edges. The other narrow sides show the raw core. */
  banded: Face[];
  /** Way from its place in the finished furniture. */
  offset: Vec3;
  turn?: Turn;
}

/** One fastener or fitting, exactly one per engine place. */
export interface SceneFitting {
  id: string;
  type: HardwareType;
  size: string;
  diameter: number;
  length: number;
  finish: Finish;
  at: Vec3;
  axis: Vec3;
  box: Box;
  offset: Vec3;
  turn?: Turn;
  /** Exploded pictures: degrees it has turned while flying past the camera. */
  tumble?: Vec3;
}

export interface SceneHole {
  /** Board it is drilled in: moves with it. */
  piece: string;
  face: Face;
  at: Vec3;
  diameter: number;
}

/** What people keep in and around furniture. Decoration only, always inside a free cell. */
export type ThingKind =
  | "clothes"
  | "folded"
  | "basket"
  | "box"
  | "books"
  | "book-stack"
  | "vase"
  | "branches"
  | "plant"
  | "bowl"
  | "frame"
  | "lamp"
  | "candle"
  | "suitcase"
  | "laptop"
  | "mug"
  | "pencils"
  | "tray"
  | "screen"
  | "soundbar"
  | "sink"
  | "hob"
  | "oven"
  | "dishwasher"
  | "hood"
  | "kettle"
  | "jars"
  | "boards"
  | "plates"
  | "glasses"
  | "fruit";

export interface Thing extends Box {
  kind: ThingKind;
  seed: number;
  /** Set where one picture shows several of a kind, so no two look the same. */
  variant?: number;
  /** Clothes of a child. */
  small?: true;
}

export interface RoomStage {
  type: "room";
  style: RoomStyle;
  /** Built between two walls instead of standing free. */
  niche: boolean;
  /** Side the daylight comes from. */
  window: "left" | "right";
  /** Things standing on the floor next to the furniture. */
  floor: ("rug" | "plant" | "pouf" | "chair" | "lamp" | "basket" | "bench" | "mirror" | "bed" | "toys")[];
}

export interface EmberStage {
  type: "ember";
}

/** Close-up of one material: boards of the real thickness, one with a banded edge, one sawn. */
export interface SwatchStage {
  type: "swatch";
}

export interface Camera {
  at: Vec3;
  /** The lens looks at this point. In a room the camera stays level and the picture is shifted instead. */
  to: Vec3;
  level: boolean;
  /** Focal length for a 36 mm wide sensor. */
  lens: number;
  /** f-number, 0: everything sharp. */
  aperture: number;
  /** Distance that is sharp, mm. */
  focus: number;
}
