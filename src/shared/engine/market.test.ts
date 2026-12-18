import { describe, expect, it } from "vitest";
import { getBoard } from "../board/index.js";
import {
  type Action,
  actionCost,
  applyAction,
  applyEvent,
  applyTimeout,
  botAction,
  createGame,
  DEFAULT_GAME_CONFIG,
  type GameState,
  getPlayer,
  getProperty,
  islandTurnsRemaining,
  landPrice,
  legalActions,
  MARKET_CARDS,
  netWorth,
  type PublicState,
  powerCutRemainingLaps,
  propertyRent,
  toPublic,
  WORLD_EVENTS,
  worldEventTurnsRemaining,
} from "./index.js";

function game(enabled = true, players = 2) {
  return createGame(
    {
      ...DEFAULT_GAME_CONFIG,
      marketEvents: enabled,
      festivalCount: 0,
      timeLimitMinutes: null,
    },
    Array.from({ length: players }, (_, i) => ({
      playerId: `p${i}`,
      name: `P${i}`,
      control: "human" as const,
    })),
    7,
    { now: 0 },
  ).state;
}
function act(state: GameState, action: Action, entropy: number[] = [0, 3]) {
  const seat = state.pending?.seat;
  if (seat === undefined) throw new Error("Missing decision");
  const result = applyAction(state, seat, action, {
    now: 1,
    dice: [1, 2],
    chanceEntropy: entropy,
  });
  if (!result.ok) throw new Error(result.error.message);
  expect(result.events.reduce(applyEvent, toPublic(state))).toEqual(
    toPublic(result.state),
  );
  expect(
    result.state.bankLedger +
      result.state.players.reduce((sum, p) => sum + p.cash, 0),
  ).toBe(state.bankLedger + state.players.reduce((sum, p) => sum + p.cash, 0));
  return result.state;
}
function position(state: GameState, value: number): GameState {
  return {
    ...state,
    players: state.players.map((p) =>
      p.seat === state.activeSeat ? { ...p, position: value } : p,
    ),
  };
}
const roll = { type: "Roll" } as const;
const pass = { type: "Decline" } as const;
describe("market rules", () => {
  it("keeps the old deck and normal turn for older rooms", () => {
    const old = game(false);
    expect(old.deck).toHaveLength(36);
    expect(new Set(old.deck).size).toBe(25);
    expect(game().deck).toHaveLength(48);
    expect(new Set(game().deck).size).toBe(37);
    expect(legalActions(old, old.activeSeat)).toEqual([roll]);
    expect(act(act(old, roll), pass).pending?.kind).toBe("roll");
  });
  it.each(["Deposit", "Borrow"] as const)(
    "settles %s once on passing Start",
    (type) => {
      const base = position(game(), 30),
        seat = base.activeSeat;
      const state = act(base, { type });
      expect(legalActions(state, seat)).toEqual([roll]);
      expect(state.pending).toEqual(base.pending);
      expect(netWorth(state, seat) - netWorth(base, seat)).toBe(
        type === "Deposit" ? 0 : -15000,
      );
      const next = act(state, roll);
      expect(getPlayer(next, seat).account).toBeNull();
      expect(getPlayer(next, seat).cash).toBe(
        base.config.startingCash +
          base.config.startSalary +
          (type === "Deposit" ? 20000 : -15000),
      );
    },
  );
  it("rotates bids, skips passes and charges only the winner", () => {
    const start = game(true, 4);
    let state = act(act(start, roll), pass);
    const original = landPrice(start, 3);
    const [, b, c, d] = start.turnOrder;
    expect(state.pending).toMatchObject({
      kind: "auction",
      seat: b,
      asking: original * 0.8,
    });
    expect(botAction(state, b)).toEqual({ type: "Bid" });
    state = act(state, { type: "Bid" });
    expect(state.pending).toMatchObject({
      seat: c,
      leader: b,
      asking: original * 0.9,
    });
    state = act(state, pass);
    state = act(state, { type: "Bid" });
    state = act(act(state, pass), pass);
    expect(getProperty(state, 3)?.owner).toBe(d);
    expect(getPlayer(state, d).cash).toBe(
      start.config.startingCash - original * 0.9,
    );
    expect(getPlayer(state, b).cash).toBe(start.config.startingCash);
    expect(state.pending).toMatchObject({ kind: "roll", seat: b });
  });
  it("closes an auction without charging anyone when both time out", () => {
    let state = act(act(game(), roll), pass);
    for (let i = 0; i < 2; i++)
      state = applyTimeout(state, { now: state.pending?.deadline ?? 0 }).state;
    expect(state.pending?.kind).toBe("roll");
    expect(getProperty(state, 3)?.owner).toBeNull();
  });
  it.each(MARKET_CARDS)(
    "resolves %s and replays the same public balance",
    (card) => {
      const base = position(game(), 9);
      const next = act({ ...base, deck: [card] }, roll);
      expect(next.lastCard?.card).toBe(card);
      const delta =
        getPlayer(next, base.activeSeat).cash - base.config.startingCash;
      if (card === "City Auction" || card === "Beach Auction") {
        const p = next.pending;
        if (p?.kind !== "auction") throw new Error("Missing sale");
        expect(p.asking).toBe(landPrice(next, p.tile) * 0.6);
        expect(getBoard(next.config)[p.tile].kind).toBe(
          card === "City Auction" ? "city" : "resort",
        );
      } else if (card === "Express Train" || card === "Beach Break") {
        expect(next.pending?.kind).toBe("buy");
      } else
        expect(delta).toBe(
          {
            "Lucky Envelope": 80_000,
            "Night Market": 40_000,
            "Bank Dividend": 60_000,
            "Tourist Season": 50_000,
            "Heritage Fund": 60_000,
            "Street Repairs": -20_000,
            Monsoon: -60_000,
            "Lantern Festival": 100_000,
          }[card],
        );
    },
  );
});
function finish(state: GameState, entropy: number[]) {
  return act(
    {
      ...state,
      roundSeatsRemaining: [state.activeSeat],
      extraRoll: false,
      pending: {
        kind: "build",
        tile: 1,
        seat: state.activeSeat,
        deadline: 1000,
        maxLevel: 2,
      },
      resolutionQueue: [{ kind: "finish" }],
    },
    pass,
    entropy,
  );
}
describe("whole board calendar", () => {
  it.each(WORLD_EVENTS)("applies %s for exactly one round", (kind) => {
    const start = game(true, 4);
    expect(start.nextEventRound).toBeGreaterThanOrEqual(4);
    expect(start.nextEventRound).toBeLessThanOrEqual(6);
    const base = { ...start, round: 3, nextEventRound: 4 };
    const next = finish(base, [WORLD_EVENTS.indexOf(kind), 0, 1, 2, 3, 2]);
    expect(next.worldEvent?.kind).toBe(kind);
    expect(next.round).toBe(4);
    expect(next.nextEventRound).toBeGreaterThanOrEqual(7);
    expect(next.nextEventRound).toBeLessThanOrEqual(9);
    const tiles = next.worldEvent?.tiles ?? [];
    if (kind === "tax")
      expect(getPlayer(next, start.turnOrder[0]).cash).toBe(
        start.config.startingCash * 0.9,
      );
    else if (kind === "tet")
      expect(
        next.turnOrder.map(
          (s) => getPlayer(next, s).cash - start.config.startingCash,
        ),
      ).toEqual([50000, 70000, 90000, 110000]);
    else if (kind === "crisis") {
      const pending = {
        kind: "buy",
        tile: 3,
        seat: next.activeSeat,
        deadline: 1000,
        maxLevel: 2,
      } as const;
      const buy = { type: "Buy", level: 2 } as const;
      expect(landPrice(next, 3)).toBe(landPrice(base, 3) * 0.7);
      expect(actionCost({ ...next, pending }, buy)).toBe(
        actionCost({ ...base, pending }, buy) - landPrice(base, 3) * 0.3,
      );
    } else {
      expect(tiles.length).toBeGreaterThan(0);
      if (kind === "storm") expect(tiles).toHaveLength(3);
      if (kind === "tourism") expect(tiles).toHaveLength(4);
      if (kind === "concert") expect(tiles).toHaveLength(1);
      for (const p of next.properties)
        expect(propertyRent(next, p.tile)).toBe(
          Math.round(
            propertyRent(base, p.tile) *
              (tiles.includes(p.tile)
                ? kind === "storm"
                  ? 0.5
                  : kind === "tourism"
                    ? 1.5
                    : 2
                : 1),
          ),
        );
    }
    const after = finish(next, []);
    expect(after.worldEvent).toBeNull();
    expect(after.nextEventRound).toBe(next.nextEventRound);
  });
});

function prop(state: PublicState, tile: number) {
  const entry = getProperty(state, tile);
  if (!entry) throw new Error(`Missing property ${tile}`);
  return entry;
}
describe("countdown helpers", () => {
  it("tracks powerCutRemainingLaps from 3 to 0 and resets on owner change, sale, or bankruptcy", () => {
    const base = game(true, 2);
    const bought = applyEvent(base, {
      type: "PropertyBought",
      seat: 0,
      tile: 1,
      level: 1,
      amount: 100_000,
    });
    const cut = applyEvent(bought, {
      type: "PowerCut",
      seat: 1,
      tile: 1,
      untilLap: 3,
    });
    expect(powerCutRemainingLaps(cut, prop(cut, 1))).toBe(3);

    const lap1 = applyEvent(cut, {
      type: "PlayerMoved",
      seat: 0,
      position: 0,
      laps: 1,
    });
    expect(powerCutRemainingLaps(lap1, prop(lap1, 1))).toBe(2);

    const lap2 = applyEvent(lap1, {
      type: "PlayerMoved",
      seat: 0,
      position: 0,
      laps: 2,
    });
    expect(powerCutRemainingLaps(lap2, prop(lap2, 1))).toBe(1);

    const lap3 = applyEvent(lap2, {
      type: "PlayerMoved",
      seat: 0,
      position: 0,
      laps: 3,
    });
    expect(powerCutRemainingLaps(lap3, prop(lap3, 1))).toBe(0);

    const boughtOut = applyEvent(cut, {
      type: "BoughtOut",
      seat: 1,
      previousOwner: 0,
      tile: 1,
      amount: 200_000,
    });
    expect(powerCutRemainingLaps(boughtOut, prop(boughtOut, 1))).toBe(0);

    const sold = applyEvent(cut, {
      type: "PropertySold",
      seat: 0,
      tile: 1,
      amount: 100_000,
    });
    expect(powerCutRemainingLaps(sold, prop(sold, 1))).toBe(0);

    const bankrupt = applyEvent(cut, {
      type: "PlayerBankrupt",
      seat: 0,
      creditor: null,
      writtenOff: 0,
      turnOrder: [1],
      roundSeatsRemaining: [1],
    });
    expect(powerCutRemainingLaps(bankrupt, prop(bankrupt, 1))).toBe(0);
  });

  it("counts down worldEventTurnsRemaining across turns and handles mid-round bankruptcy", () => {
    const start = game(true, 4);
    expect(worldEventTurnsRemaining(start)).toBe(0);

    const eventStart = finish({ ...start, round: 3, nextEventRound: 4 }, [
      WORLD_EVENTS.indexOf("crisis"),
      0,
      1,
      2,
      3,
      2,
    ]);
    expect(eventStart.worldEvent?.kind).toBe("crisis");
    expect(worldEventTurnsRemaining(eventStart)).toBe(4);

    // Seat 1 bankrupts mid-round, leaving seats 0, 2, 3 in the round order.
    const afterBankrupt = applyEvent(eventStart, {
      type: "PlayerBankrupt",
      seat: 1,
      creditor: null,
      writtenOff: 0,
      turnOrder: [0, 2, 3],
      roundSeatsRemaining: [2, 3],
    });
    expect(worldEventTurnsRemaining(afterBankrupt)).toBe(2);

    const oneLeft = applyEvent(afterBankrupt, {
      type: "TurnAdvanced",
      activeSeat: 3,
      round: afterBankrupt.round,
      roundSeatsRemaining: [3],
    });
    expect(worldEventTurnsRemaining(oneLeft)).toBe(1);

    // Even if roundSeatsRemaining contains a bankrupt seat, ignore it (min 1 while active).
    const staleSeats = {
      ...oneLeft,
      roundSeatsRemaining: [1, 3] as const,
    };
    expect(worldEventTurnsRemaining(staleSeats)).toBe(1);

    const finished = { ...oneLeft, status: "finished" as const };
    expect(worldEventTurnsRemaining(finished)).toBe(0);

    const afterRound = finish({ ...eventStart, ...oneLeft }, []);
    expect(afterRound.worldEvent).toBeNull();
    expect(worldEventTurnsRemaining(afterRound)).toBe(0);
  });

  it("computes islandTurnsRemaining for reference and prototype economies", () => {
    const refGame = createGame(
      { ...DEFAULT_GAME_CONFIG, economyRule: "reference" },
      [
        { playerId: "p0", name: "P0", control: "human" },
        { playerId: "p1", name: "P1", control: "human" },
      ],
      11,
      { now: 0 },
    ).state;
    expect(islandTurnsRemaining(refGame, getPlayer(refGame, 0))).toBeNull();

    let refJailed = applyEvent(refGame, {
      type: "SentToIsland",
      seat: 0,
      reason: "tile",
    });
    expect(islandTurnsRemaining(refJailed, getPlayer(refJailed, 0))).toBe(3);

    refJailed = applyEvent(refJailed, {
      type: "IslandEscapeFailed",
      seat: 0,
      islandTurns: 1,
    });
    expect(islandTurnsRemaining(refJailed, getPlayer(refJailed, 0))).toBe(2);

    refJailed = applyEvent(refJailed, {
      type: "IslandEscapeFailed",
      seat: 0,
      islandTurns: 2,
    });
    expect(islandTurnsRemaining(refJailed, getPlayer(refJailed, 0))).toBe(1);

    const refReleased = applyEvent(refJailed, {
      type: "LeftIsland",
      seat: 0,
      method: "released",
    });
    expect(
      islandTurnsRemaining(refReleased, getPlayer(refReleased, 0)),
    ).toBeNull();

    const refBankrupt = applyEvent(refJailed, {
      type: "PlayerBankrupt",
      seat: 0,
      creditor: null,
      writtenOff: 0,
      turnOrder: [1],
      roundSeatsRemaining: [1],
    });
    expect(
      islandTurnsRemaining(refBankrupt, getPlayer(refBankrupt, 0)),
    ).toBeNull();

    const protoGame = createGame(
      { ...DEFAULT_GAME_CONFIG, economyRule: "prototype" },
      [
        { playerId: "p0", name: "P0", control: "human" },
        { playerId: "p1", name: "P1", control: "human" },
      ],
      11,
      { now: 0 },
    ).state;
    let jailed = applyEvent(protoGame, {
      type: "SentToIsland",
      seat: 0,
      reason: "tile",
    });
    expect(islandTurnsRemaining(jailed, getPlayer(jailed, 0))).toBe(2);
    jailed = applyEvent(jailed, {
      type: "IslandEscapeFailed",
      seat: 0,
      islandTurns: 1,
    });
    expect(islandTurnsRemaining(jailed, getPlayer(jailed, 0))).toBe(1);
  });
});
