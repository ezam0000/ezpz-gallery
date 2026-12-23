import lotsData from "./lots-data.json";

export interface Lot {
  lot: number;
  lotCode: string;
  id: string;
  title: string;
  strikeWord: string | null;
  image: string;
  width: number;
  height: number;
  aspectRatio: number;
  showcaseBg: string;
}

export const LOTS: Lot[] = lotsData as Lot[];

export function getLotById(id: string): Lot | undefined {
  return LOTS.find((l) => l.id === id);
}
