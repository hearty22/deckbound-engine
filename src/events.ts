import { createStandardDeck } from "./cards.js";
import { RELIC_POOL } from "./content/relics.js";
import { createRng } from "./rng.js";
import { cloneRun } from "./run-utils.js";
import type { Card, EventEffect, EventOption, EventOutcome, GameEvent, RunState } from "./types.js";

/**
 * Each event trades different resources: chips, deck cards (life), armor or relics.
 * No option should be strictly better than another one.
 */
export const EVENTS: Record<string, GameEvent> = {
  "recruiter-offer": {
    id: "recruiter-offer",
    title: "La oferta del reclutador",
    body: "Un reclutador con demasiado entusiasmo te ofrece un contrato temporal. El sueldo es bueno, las condiciones no tanto.",
    options: [
      {
        id: "accept",
        label: "Aceptar el contrato",
        description: "Ganás 25 fichas y una carta nueva.",
        effects: [
          { type: "chips", amount: 25 },
          { type: "add-card", count: 1 },
        ],
      },
      {
        id: "negotiate",
        label: "Negociar",
        description: "Te quedás con una reliquia, sin fichas.",
        effects: [{ type: "relic" }],
      },
      {
        id: "decline",
        label: "Rechazar",
        description: "Ganás 1 de armadura y seguís con tu mazo intacto.",
        effects: [{ type: "armor", amount: 1 }],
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
      {
        id: "share",
        label: "Compartirla",
        description: "Ganás 1 de armadura.",
        effects: [{ type: "armor", amount: 1 }],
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
        description: "Perdés una carta, pero te dejan una reliquia.",
        effects: [{ type: "remove-card", count: 1 }, { type: "relic" }],
      },
      {
        id: "bribe",
        label: "Coimear",
        description: "Pagás 20 fichas y sumás 2 cartas al mazo.",
        requiresChips: 20,
        effects: [
          { type: "chips", amount: -20 },
          { type: "add-card", count: 2 },
        ],
      },
      {
        id: "refuse",
        label: "Negarte",
        description: "Te multan con 10 fichas, pero ganás 1 de armadura.",
        effects: [
          { type: "chips", amount: -10 },
          { type: "armor", amount: 1 },
        ],
      },
    ],
  },
  "lost-drawer": {
    id: "lost-drawer",
    title: "El cajón olvidado",
    body: "Encontrás un cajón con cosas de alguien que se fue hace años. Hay una reliquia, cartas y algo de efectivo.",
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
        description: "Agregás 2 cartas a tu mazo.",
        effects: [{ type: "add-card", count: 2 }],
      },
      {
        id: "take-chips",
        label: "Quedarte el efectivo",
        description: "Ganás 20 fichas.",
        effects: [{ type: "chips", amount: 20 }],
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
        description: "Ganás 35 fichas, pero perdés una carta.",
        effects: [
          { type: "chips", amount: 35 },
          { type: "remove-card", count: 1 },
        ],
      },
      {
        id: "negotiate",
        label: "Negociar horas",
        description: "Ganás 15 fichas y 1 de armadura.",
        effects: [
          { type: "chips", amount: 15 },
          { type: "armor", amount: 1 },
        ],
      },
      {
        id: "leave",
        label: "Irte",
        description: "Sumás una carta al mazo.",
        effects: [{ type: "add-card", count: 1 }],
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
        description: "Ganás 12 fichas, pero perdés una carta.",
        effects: [
          { type: "chips", amount: 12 },
          { type: "remove-card", count: 1 },
        ],
      },
      {
        id: "walk",
        label: "Seguir caminando",
        description: "Ganás 1 de armadura.",
        effects: [{ type: "armor", amount: 1 }],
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
      {
        id: "rebuild",
        label: "Reconstruir algo",
        description: "Perdés una carta, pero ganás una reliquia.",
        effects: [{ type: "remove-card", count: 1 }, { type: "relic" }],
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
        description: "Ganás una carta y 5 fichas.",
        effects: [
          { type: "add-card", count: 1 },
          { type: "chips", amount: 5 },
        ],
      },
      {
        id: "diplomatic",
        label: "Ser diplomático",
        description: "Ganás 25 fichas.",
        effects: [{ type: "chips", amount: 25 }],
      },
      {
        id: "exaggerate",
        label: "Exagerar el currículum",
        description: "Ganás una reliquia, pero perdés una carta.",
        effects: [{ type: "relic" }, { type: "remove-card", count: 1 }],
      },
    ],
  },
  "card-counter": {
    id: "card-counter",
    title: "El contador",
    body: "Un tipo con visera te ofrece su sistema para contar cartas. No es del todo legal, pero funciona.",
    options: [
      {
        id: "pay",
        label: "Pagarle 15 fichas",
        description: "Te deja una reliquia.",
        requiresChips: 15,
        effects: [{ type: "chips", amount: -15 }, { type: "relic" }],
      },
      {
        id: "learn",
        label: "Aprender gratis",
        description: "Ganás 1 carta, pero perdés 1 de armadura.",
        effects: [
          { type: "add-card", count: 1 },
          { type: "armor", amount: -1 },
        ],
      },
      {
        id: "leave",
        label: "No meterte",
        description: "Ganás 10 fichas de la apuesta que no jugaste.",
        effects: [{ type: "chips", amount: 10 }],
      },
    ],
  },
  "dealer-insurance": {
    id: "dealer-insurance",
    title: "Seguro del dealer",
    body: "El dealer te ofrece un seguro contra la próxima mala mano. La letra chica es minúscula.",
    options: [
      {
        id: "buy",
        label: "Comprar el seguro",
        description: "Pagás 15 fichas y ganás 2 de armadura.",
        requiresChips: 15,
        effects: [
          { type: "chips", amount: -15 },
          { type: "armor", amount: 2 },
        ],
      },
      {
        id: "decline",
        label: "Rechazar",
        description: "Sumás una carta al mazo.",
        effects: [{ type: "add-card", count: 1 }],
      },
      {
        id: "report",
        label: "Reportarlo",
        description: "Ganás 15 fichas, pero perdés 1 de armadura.",
        effects: [
          { type: "chips", amount: 15 },
          { type: "armor", amount: -1 },
        ],
      },
    ],
  },
  "shoe-swap": {
    id: "shoe-swap",
    title: "Cambio de baraja",
    body: "El dealer te deja cambiar cartas antes de la próxima mano. Nada es gratis en esta mesa.",
    options: [
      {
        id: "trade",
        label: "Cambiar dos por una",
        description: "Pagás 10 fichas, sumás 2 cartas y perdés 1.",
        requiresChips: 10,
        effects: [
          { type: "chips", amount: -10 },
          { type: "add-card", count: 2 },
          { type: "remove-card", count: 1 },
        ],
      },
      {
        id: "sell",
        label: "Vender una carta",
        description: "Ganás 15 fichas, pero perdés una carta.",
        effects: [
          { type: "chips", amount: 15 },
          { type: "remove-card", count: 1 },
        ],
      },
      {
        id: "keep",
        label: "Quedarte como estás",
        description: "Ganás 1 de armadura.",
        effects: [{ type: "armor", amount: 1 }],
      },
    ],
  },
  "loan-shark": {
    id: "loan-shark",
    title: "El prestamista",
    body: "Un prestamista con anillo de oro te ofrece fichas por adelantado. No pregunta para qué.",
    options: [
      {
        id: "borrow",
        label: "Pedir 40 fichas",
        description: "Ganás 40 fichas, pero perdés 2 cartas del mazo.",
        effects: [
          { type: "chips", amount: 40 },
          { type: "remove-card", count: 2 },
        ],
      },
      {
        id: "work",
        label: "Trabajar para él",
        description: "Ganás 15 fichas y 1 de armadura.",
        effects: [
          { type: "chips", amount: 15 },
          { type: "armor", amount: 1 },
        ],
      },
      {
        id: "refuse",
        label: "Negarte",
        description: "Sumás una carta al mazo.",
        effects: [{ type: "add-card", count: 1 }],
      },
    ],
  },
  "tip-jar": {
    id: "tip-jar",
    title: "La propina",
    body: "El dealer deja un frasco sobre la mesa. Dice que la propina mejora la suerte, aunque no lo garantiza.",
    options: [
      {
        id: "tip",
        label: "Dejar 10 fichas",
        description: "Pagás 10 fichas y ganás una reliquia.",
        requiresChips: 10,
        effects: [{ type: "chips", amount: -10 }, { type: "relic" }],
      },
      {
        id: "skip",
        label: "No dejar nada",
        description: "Ganás 10 fichas.",
        effects: [{ type: "chips", amount: 10 }],
      },
      {
        id: "share",
        label: "Dejar 5 fichas",
        description: "Pagás 5 fichas y curás 2 cartas.",
        requiresChips: 5,
        effects: [
          { type: "chips", amount: -5 },
          { type: "heal", amount: 2 },
        ],
      },
    ],
  },
  snitch: {
    id: "snitch",
    title: "El soplón",
    body: "Alguien del casino quiere contarte un secreto sobre el dealer. A cambio de algo, claro.",
    options: [
      {
        id: "listen",
        label: "Escucharlo",
        description: "Pagás 5 fichas y sumás una carta.",
        requiresChips: 5,
        effects: [
          { type: "chips", amount: -5 },
          { type: "add-card", count: 1 },
        ],
      },
      {
        id: "pay",
        label: "Pagar por el secreto",
        description: "Pagás 15 fichas y ganás una reliquia.",
        requiresChips: 15,
        effects: [{ type: "chips", amount: -15 }, { type: "relic" }],
      },
      {
        id: "ignore",
        label: "Ignorarlo",
        description: "Ganás 1 de armadura.",
        effects: [{ type: "armor", amount: 1 }],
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
      run.armor = Math.max(0, Math.min(5, run.armor + effect.amount));
      const delta = run.armor - before;
      return `${delta >= 0 ? "+" : ""}${delta} armadura`;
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
