import { createStandardDeck } from "./cards.js";
import { RELIC_POOL } from "./content/relics.js";
import { createRng } from "./rng.js";
import { cloneRun } from "./run-utils.js";
import type { Card, EventEffect, EventOption, EventOutcome, GameEvent, RunState } from "./types.js";

export const EVENTS: Record<string, GameEvent> = {
  "recruiter-offer": {
    id: "recruiter-offer",
    title: "La oferta del reclutador",
    body: "Un reclutador con demasiado entusiasmo te ofrece un contrato temporal. El sueldo es bueno, las condiciones no tanto.",
    options: [
      {
        id: "accept",
        label: "Aceptar el contrato",
        description: "Ganás 30 fichas y una carta nueva.",
        effects: [
          { type: "chips", amount: 30 },
          { type: "add-card", count: 1 },
        ],
      },
      {
        id: "negotiate",
        label: "Negociar",
        description: "Ganás 45 fichas, pero perdés una carta del mazo.",
        effects: [
          { type: "chips", amount: 45 },
          { type: "remove-card", count: 1 },
        ],
      },
      {
        id: "decline",
        label: "Rechazar",
        description: "No pasa nada. Seguís con tu mazo intacto.",
        effects: [{ type: "nothing" }],
      },
    ],
  },
  "office-coffee": {
    id: "office-coffee",
    title: "Café de la oficina",
    body: "La máquina de café todavía funciona. Hay una jarra entera y nadie mirando.",
    options: [
      {
        id: "drink",
        label: "Servirte un poco",
        description: "Curás 3 cartas.",
        effects: [{ type: "heal", amount: 3 }],
      },
      {
        id: "sell",
        label: "Vender la jarra",
        description: "Ganás 15 fichas.",
        effects: [{ type: "chips", amount: 15 }],
      },
    ],
  },
  "the-audit": {
    id: "the-audit",
    title: "La auditoría",
    body: "Un auditor aparece con una planilla y muchas preguntas. Quiere revisar tu mazo.",
    options: [
      {
        id: "cooperate",
        label: "Cooperar",
        description: "Perdés una carta, pero te dejan seguir.",
        effects: [{ type: "remove-card", count: 1 }],
      },
      {
        id: "bribe",
        label: "Coimear",
        description: "Pagás 20 fichas y no revisan nada.",
        requiresChips: 20,
        effects: [{ type: "chips", amount: -20 }],
      },
      {
        id: "refuse",
        label: "Negarte",
        description: "Te multan con 10 fichas.",
        effects: [{ type: "chips", amount: -10 }],
      },
    ],
  },
  "lost-drawer": {
    id: "lost-drawer",
    title: "El cajón olvidado",
    body: "Encontrás un cajón con cosas de alguien que se fue hace años. Hay una reliquia y varias cartas.",
    options: [
      {
        id: "take-relic",
        label: "Quedarte la reliquia",
        description: "Ganás una reliquia.",
        effects: [{ type: "relic" }],
      },
      {
        id: "take-cards",
        label: "Quedarte las cartas",
        description: "Agregás una carta, pero perdés dos.",
        effects: [
          { type: "add-card", count: 1 },
          { type: "remove-card", count: 2 },
        ],
      },
    ],
  },
  overtime: {
    id: "overtime",
    title: "Horas extra",
    body: "El jefe necesita que te quedes hasta tarde. Otra vez. Promete compensarlo.",
    options: [
      {
        id: "stay",
        label: "Quedarte",
        description: "Ganás 40 fichas, pero perdés dos cartas.",
        effects: [
          { type: "chips", amount: 40 },
          { type: "remove-card", count: 2 },
        ],
      },
      {
        id: "leave",
        label: "Irte",
        description: "No ganás nada, pero el mazo queda intacto.",
        effects: [{ type: "nothing" }],
      },
    ],
  },
  "vending-machine": {
    id: "vending-machine",
    title: "La máquina expendedora",
    body: "La máquina tiene una carta pegada detrás del vidrio. También tiene un cartel que dice que no devuelve el cambio.",
    options: [
      {
        id: "buy",
        label: "Pagar 10 fichas",
        description: "Ganás una carta nueva.",
        requiresChips: 10,
        effects: [
          { type: "chips", amount: -10 },
          { type: "add-card", count: 1 },
        ],
      },
      {
        id: "shake",
        label: "Sacudirla",
        description: "Ganás 8 fichas, pero perdés una carta.",
        effects: [
          { type: "chips", amount: 8 },
          { type: "remove-card", count: 1 },
        ],
      },
      {
        id: "walk",
        label: "Seguir caminando",
        description: "No pasa nada.",
        effects: [{ type: "nothing" }],
      },
    ],
  },
  "server-closet": {
    id: "server-closet",
    title: "El armario del servidor",
    body: "Un armario lleno de cables y una caja de cartas de repuesto. También hay una nota que dice 'no tocar'.",
    options: [
      {
        id: "restock",
        label: "Reponer cartas",
        description: "Curás 2 cartas y ganás 1 de armadura.",
        effects: [
          { type: "heal", amount: 2 },
          { type: "armor", amount: 1 },
        ],
      },
      {
        id: "scrap",
        label: "Vender repuestos",
        description: "Ganás 20 fichas.",
        effects: [{ type: "chips", amount: 20 }],
      },
    ],
  },
  "exit-interview": {
    id: "exit-interview",
    title: "Entrevista de salida",
    body: "Alguien de recursos humanos quiere saber qué opinás de la empresa. Toma notas con mucho cuidado.",
    options: [
      {
        id: "honest",
        label: "Ser honesto",
        description: "Ganás una carta y 10 fichas.",
        effects: [
          { type: "add-card", count: 1 },
          { type: "chips", amount: 10 },
        ],
      },
      {
        id: "diplomatic",
        label: "Ser diplomático",
        description: "Ganás 25 fichas.",
        effects: [{ type: "chips", amount: 25 }],
      },
    ],
  },
};

export const EVENT_IDS = Object.keys(EVENTS);

export function getEvent(id: string): GameEvent {
  const event = EVENTS[id];
  if (!event) {
    throw new Error(`Unknown event: ${id}`);
  }
  return event;
}

function randomCard(run: RunState, source: string): Card {
  const rng = createRng(`${run.seed}:event:${source}`);
  const base = createStandardDeck()[rng.int(52)]!;
  const bonusChips = rng.int(4);
  return {
    ...base,
    id: `${base.id}-${source}`,
    ...(bonusChips > 0 ? { bonusChips } : {}),
  };
}

function addCards(run: RunState, count: number, source: string): Card[] {
  return Array.from({ length: count }, (_, index) =>
    randomCard(run, `${run.rooms[run.roomIndex]?.id ?? run.roomIndex}-${source}-${index}`),
  );
}

function removeCards(run: RunState, count: number, source: string): Card[] {
  if (run.deck.length <= 1) {
    return [];
  }
  const rng = createRng(
    `${run.seed}:event:${run.rooms[run.roomIndex]?.id ?? run.roomIndex}:${source}:remove`,
  );
  const pool = [...run.deck];
  const removed: Card[] = [];
  const max = Math.min(count, run.deck.length - 1);

  for (let index = 0; index < max; index += 1) {
    const pick = rng.int(pool.length);
    const [card] = pool.splice(pick, 1);
    if (card) {
      removed.push(card);
    }
  }

  run.deck = run.deck.filter((card) => !removed.some((item) => item.id === card.id));
  return removed;
}

function addRelic(run: RunState): string | null {
  const available = RELIC_POOL.filter(
    (relic) => !run.relics.some((owned) => owned.id === relic.id),
  );
  if (available.length === 0) {
    return null;
  }
  const rng = createRng(`${run.seed}:event:${run.rooms[run.roomIndex]?.id ?? run.roomIndex}:relic`);
  const relic = available[rng.int(available.length)]!;
  run.relics.push(relic);
  return relic.name;
}

function applyEffect(run: RunState, effect: EventEffect): string {
  switch (effect.type) {
    case "chips": {
      const before = run.chips;
      run.chips = Math.max(0, run.chips + effect.amount);
      if (effect.amount >= 0) {
        return `+${run.chips - before} fichas`;
      }
      return `-${before - run.chips} fichas`;
    }
    case "heal": {
      const cards = addCards(run, effect.amount, "heal");
      run.deck.push(...cards);
      return `+${cards.length} cartas al mazo`;
    }
    case "add-card": {
      const cards = addCards(run, effect.count, "add");
      run.deck.push(...cards);
      return `+${cards.length} carta${cards.length === 1 ? "" : "s"}`;
    }
    case "remove-card": {
      const removed = removeCards(run, effect.count, "remove");
      if (removed.length === 0) {
        return "no se removió ninguna carta";
      }
      return `-${removed.length} carta${removed.length === 1 ? "" : "s"}`;
    }
    case "relic": {
      const name = addRelic(run);
      return name ? `reliquia: ${name}` : "no quedaban reliquias";
    }
    case "armor": {
      const before = run.armor;
      run.armor = Math.min(5, run.armor + effect.amount);
      return `+${run.armor - before} armadura`;
    }
    case "nothing":
      return "sin cambios";
  }
}

export function chooseEventOption(run: RunState, optionId: string): RunState {
  if (run.status !== "active") {
    throw new Error(`Run is already ${run.status}`);
  }
  if (!run.currentEvent) {
    throw new Error("No event is open");
  }
  if (run.currentEvent.resolved) {
    throw new Error("This event was already resolved");
  }

  const event = getEvent(run.currentEvent.eventId);
  const option = event.options.find((entry) => entry.id === optionId);
  if (!option) {
    throw new Error(`Unknown event option: ${optionId}`);
  }
  if (option.requiresChips !== undefined && run.chips < option.requiresChips) {
    throw new Error(`You need ${option.requiresChips} chips`);
  }

  const next = cloneRun(run);
  const effects = option.effects
    .map((effect) => applyEffect(next, effect))
    .filter((item) => item !== "sin cambios");
  const outcome: EventOutcome = {
    message: `${option.label}: ${effects.join(", ") || "sin cambios"}.`,
    effects,
  };

  next.currentEvent = {
    eventId: run.currentEvent.eventId,
    resolved: true,
    outcome,
  };
  next.events.push({
    type: "event-resolved",
    eventId: run.currentEvent.eventId,
    optionId,
  });

  return next;
}

export function getEventOptions(event: GameEvent): readonly EventOption[] {
  return event.options;
}
