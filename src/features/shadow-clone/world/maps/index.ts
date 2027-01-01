import type { MapDefinition, MapId } from "../MapBuilder";
import { FACTORY } from "./factory";
import { FOREST } from "./forest";
import { ISLAND } from "./island";
import { NEON_CITY } from "./neon";
import { PARK } from "./park";
import { VILLAGE } from "./village";

export { LOBBY, LOBBY_SPOTS } from "./lobby";

/** Sáu bản đồ thi đấu, xếp theo độ khó tăng dần. */
export const MAPS: readonly MapDefinition[] = [VILLAGE, PARK, FOREST, FACTORY, ISLAND, NEON_CITY];

export function getMap(id: MapId): MapDefinition {
  return MAPS.find((m) => m.id === id) ?? VILLAGE;
}
