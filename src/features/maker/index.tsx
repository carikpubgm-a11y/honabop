import type { ReactNode } from "react";
export function MakerShell({ children }: { children: ReactNode }) {
  return <main id="main">{children}</main>;
}
export const MakerOrders = () => null;
export const MakerOrder = ({ id }: { id: string }) => <p>{id}</p>;
export const MakerPrices = () => null;
export const MakerBatchCutting = () => null;
export const MakerShare = () => null;
