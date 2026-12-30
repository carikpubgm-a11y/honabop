import type { RoomStyle } from "@/lib/contracts";

/** Colours and light of one room. Furniture never takes its colour from here. */
export interface RoomLook {
  /** Wall behind the furniture. */
  back: string;
  side: string;
  ceiling: string;
  trim: string;
  frame: string;
  floor: { kind: "planks" | "concrete"; color: string; dark: string; roughness: number };
  rug: string;
  rugLine: string;
  /** Clothes, boxes and books that stand in for the customer's own things. */
  things: readonly string[];
  basket: string;
  pot: string;
  sun: { color: string; intensity: number };
  sky: { color: string; intensity: number };
  /** Light that comes back from walls and floor. */
  fill: { sky: string; ground: string; intensity: number };
  outside: string;
}

export const ROOM_LOOKS: Record<RoomStyle, RoomLook> = {
  light: {
    back: "#e3dccf", side: "#ece7dd", ceiling: "#f6f3ec", trim: "#f7f4ee", frame: "#f7f4ee",
    floor: { kind: "planks", color: "#c2a688", dark: "#87694c", roughness: 0.52 },
    rug: "#e9e2d4", rugLine: "#b9a98f",
    things: ["#5c6b73", "#c9b8a0", "#8c5a44", "#dcd6ca", "#39424a", "#a9b0a2", "#c98a6c"],
    basket: "#b7a68c", pot: "#c06a49",
    sun: { color: "#fff1de", intensity: 3.1 }, sky: { color: "#eef2ff", intensity: 2.0 },
    fill: { sky: "#ffffff", ground: "#d8cbbb", intensity: 1.15 }, outside: "#eaf3fb",
  },
  terracotta: {
    back: "#b98873", side: "#e6d2c2", ceiling: "#f4ebe2", trim: "#f3e8dd", frame: "#f3e8dd",
    floor: { kind: "planks", color: "#ae8e6f", dark: "#775a40", roughness: 0.5 },
    rug: "#ead9c6", rugLine: "#a55c41",
    things: ["#efe5d8", "#7d8a84", "#3d3a3c", "#d9b48d", "#6d3b2c", "#c7bfb2", "#4d5c66"],
    basket: "#b7a68c", pot: "#efe5d8",
    sun: { color: "#fff0de", intensity: 3.1 }, sky: { color: "#f1f2fb", intensity: 2.0 },
    fill: { sky: "#fffaf6", ground: "#d3c0b0", intensity: 1.15 }, outside: "#f2f3f2",
  },
  sage: {
    back: "#a3aa98", side: "#dfe0d3", ceiling: "#f3f2ea", trim: "#efeee4", frame: "#efeee4",
    floor: { kind: "planks", color: "#bfa283", dark: "#846748", roughness: 0.5 },
    rug: "#e6e0d0", rugLine: "#6e7a63",
    things: ["#e8e1d3", "#3f4a44", "#b9835e", "#8593a0", "#c8bda6", "#5b4a3e", "#a7ad97"],
    basket: "#b7a68c", pot: "#e9e2d4",
    sun: { color: "#fff1dc", intensity: 3.1 }, sky: { color: "#eef2ff", intensity: 2.0 },
    fill: { sky: "#ffffff", ground: "#cfc6b6", intensity: 1.15 }, outside: "#e6f0ee",
  },
  night: {
    back: "#33414a", side: "#47545c", ceiling: "#59646b", trim: "#3a464e", frame: "#22292e",
    floor: { kind: "planks", color: "#7a563a", dark: "#432d1d", roughness: 0.42 },
    rug: "#8c8378", rugLine: "#c79a63",
    things: ["#d8cdbd", "#8c5a44", "#b9a88f", "#58707c", "#c98a6c", "#e6dfd2", "#7f8a86"],
    basket: "#8f7f6a", pot: "#c79a63",
    sun: { color: "#ffe2c0", intensity: 3.6 }, sky: { color: "#d6e4f6", intensity: 2.3 },
    fill: { sky: "#dfe8ef", ground: "#8d7a6a", intensity: 1.3 }, outside: "#cfe0ee",
  },
  loft: {
    back: "#a8a39a", side: "#bdb8ae", ceiling: "#d6d2c9", trim: "#8f8a81", frame: "#2a2c2e",
    floor: { kind: "concrete", color: "#908b83", dark: "#6b675f", roughness: 0.44 },
    rug: "#514c46", rugLine: "#b5a58c",
    things: ["#2f3337", "#d8d2c6", "#9a6a48", "#6f7a7d", "#b8ab96", "#454b4a", "#c4a27a"],
    basket: "#5a4c3e", pot: "#3a3c3e",
    sun: { color: "#fff2e2", intensity: 3.0 }, sky: { color: "#eef3fb", intensity: 2.0 },
    fill: { sky: "#f4f2ec", ground: "#b5b0a8", intensity: 1.1 }, outside: "#e9f1f8",
  },
};

export const ROOM_STYLES = Object.keys(ROOM_LOOKS) as RoomStyle[];
