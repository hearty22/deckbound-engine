import type { Room } from "../types.js";

/** First act: a linear path with two shops and a rest room. */
export function createActOneRooms(): Room[] {
  return [
    { id: "lobby", type: "combat", name: "Lobby", enemyId: "intern" },
    { id: "open-office", type: "combat", name: "Open Office", enemyId: "legacy" },
    { id: "supply-closet", type: "shop", name: "Supply Closet" },
    { id: "server-room", type: "combat", name: "Server Room", enemyId: "spike" },
    { id: "break-room", type: "rest", name: "Break Room" },
    { id: "audit-floor", type: "elite", name: "Audit Floor", enemyId: "auditor" },
    { id: "vault", type: "shop", name: "Vault" },
    { id: "the-house", type: "boss", name: "The House", enemyId: "the-house" },
  ];
}
