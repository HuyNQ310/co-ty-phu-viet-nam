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
  decisionWindow,
  type GameConfig,
  type GameState,
  getPlayer,
  getProperty,
  landPrice,
  legalActions,
  MARKET_CARDS,
  netWorth,
  propertyRent,
  skillBonus,
  skillRent,
  skillRentRelief,
  toPublic,
  WORLD_EVENTS,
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
  it("pays independent skill cards with capped growth", () => {
    const state = game();
    const player = state.players[0];
    for (const character of [0, 1, 2, 3]) {
      expect(
        [0, 1, 2, 3].map((skill) =>
          skillBonus(state, { ...player, character, skill }),
        ),
      ).toEqual([40000, 28000, 34000, 30000]);
    }
    const properties = state.properties.map((p) => ({
      ...p,
      level: 1 as const,
    }));
    for (const skill of [1, 2, 3])
      expect(
        skillBonus(
          { ...state, properties },
          {
            ...player,
            skill,
            laps: 10,
            properties: properties.map((p) => p.tile),
          },
        ),
      ).toBe(48000);
  });
  it.each(["six", "eight"] as const)(
    "handles extended movement, rent and duplicate skills on %s",
    (boardRule) => {
      const capacity = boardRule === "six" ? 6 : 8;
      const start = createGame(
        { ...DEFAULT_GAME_CONFIG, boardRule, roundPowerCut: true },
        Array.from({ length: capacity }, (_, i) => ({
          name: `P${i}`,
          playerId: `p${i}`,
          control: "human" as const,
          character: 4,
        })),
        7,
        { now: 0 },
      ).state;
      const size = 16 + capacity * 4;
      const board = getBoard(start.config);
      expect(board.length).toBe(size);
      expect(board[size / 4].kind).toBe("island");
      expect(board[size / 2].kind).toBe("championship");
      expect(board[(3 * size) / 4].kind).toBe("world-tour");
      for (const p of start.properties)
        expect(propertyRent(start, p.tile)).toBeGreaterThanOrEqual(0);
      const next = act(position(start, size - 2), roll);
      expect(getPlayer(next, start.activeSeat)).toMatchObject({
        position: 1,
        laps: 1,
        cash: start.config.startingCash + start.config.startSalary + 40000,
      });
      const cut = {
        ...start,
        championshipHost: { tile: 1, multiplier: 2 },
        properties: start.properties.map((p) =>
          p.tile === 1
            ? {
                ...p,
                owner: start.activeSeat,
                powerCutUntilRound: 4,
                powerCutUntilLap: 3,
              }
            : p,
        ),
      };
      expect(propertyRent({ ...cut, round: 3 }, 1)).toBe(0);
      expect(propertyRent({ ...cut, round: 4 }, 1)).toBeGreaterThan(0);
    },
  );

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

describe("quick auctions", () => {
  function quick(extra: Partial<GameConfig> = {}) {
    return createGame(
      {
        ...DEFAULT_GAME_CONFIG,
        marketEvents: true,
        auctionRule: "quick",
        festivalCount: 0,
        timeLimitMinutes: null,
        ...extra,
      },
      Array.from({ length: 4 }, (_, i) => ({
        playerId: `p${i}`,
        name: `P${i}`,
        control: "human" as const,
      })),
      7,
      { now: 0 },
    ).state;
  }
  it("keeps the player who declined out of the sale", () => {
    const start = quick();
    let state = act(act(start, roll), pass);
    const [a, b, c, d] = start.turnOrder;
    expect(state.pending).toMatchObject({ kind: "auction", seat: b });
    if (state.pending?.kind !== "auction") throw new Error("Missing sale");
    expect(state.pending.queue).toEqual([b, c, d]);
    for (let i = 0; i < 3; i++) state = act(state, pass);
    expect(getProperty(state, 3)?.owner).toBeNull();
    expect(state.pending?.kind).not.toBe("auction");
    expect(a).toBe(start.activeSeat);
  });
  it("stops bidding at 110% of the land price", () => {
    const start = quick();
    let state = act(act(start, roll), pass);
    const base = landPrice(state, 3);
    let bids = 0;
    while (state.pending?.kind === "auction") {
      state = act(state, { type: "Bid" });
      bids++;
      if (bids > 10) throw new Error("Auction never closed");
    }
    expect(bids).toBe(4);
    expect(getProperty(state, 3)?.owner).not.toBeNull();
    const owner = getProperty(state, 3)?.owner as GameState["activeSeat"];
    expect(start.config.startingCash - getPlayer(state, owner).cash).toBe(
      Math.round(base * 1.1),
    );
  });
  it("gives an auction 10 seconds and leaves other decisions alone", () => {
    const config = { ...quick().config, decisionSeconds: 30 };
    expect(decisionWindow(config, "auction")).toBe(10_000);
    expect(decisionWindow(config, "buy")).toBe(30_000);
    expect(
      decisionWindow({ ...config, auctionRule: "classic" }, "auction"),
    ).toBe(30_000);
    expect(decisionWindow({ ...config, decisionSeconds: 10 }, "auction")).toBe(
      10_000,
    );
  });
  it("skips the sale when nobody else can pay the opening price", () => {
    const start = quick();
    const poor = {
      ...start,
      players: start.players.map((p) =>
        p.seat === start.activeSeat ? p : { ...p, cash: 0 },
      ),
    };
    const state = act(act(poor, roll), pass);
    expect(state.pending?.kind).not.toBe("auction");
    expect(getProperty(state, 3)?.owner).toBeNull();
  });
  it("opens no sale when the room turned auctions off", () => {
    const state = act(act(quick({ auctions: false }), roll), pass);
    expect(state.pending?.kind).not.toBe("auction");
    expect(getProperty(state, 3)?.owner).toBeNull();
  });
  it("keeps the original sale for rooms without the quick rule", () => {
    const start = game();
    const state = act(act(start, roll), pass);
    if (state.pending?.kind !== "auction") throw new Error("Missing sale");
    expect(state.pending.queue).toContain(start.activeSeat);
  });
});

describe("skill cards", () => {
  function cards(skills: number[], cash = 1_000_000) {
    const state = createGame(
      { ...DEFAULT_GAME_CONFIG, skillCards: true, timeLimitMinutes: null },
      skills.map((skill, i) => ({
        playerId: `p${i}`,
        name: `P${i}`,
        control: "human" as const,
        skill,
      })),
      7,
      { now: 0 },
    ).state;
    return {
      ...state,
      players: state.players.map((p) => ({ ...p, cash })),
    };
  }
  it("pays the soup seller 7% of cash on passing Start, capped", () => {
    const rich = cards([4, 0], 500_000);
    expect(skillBonus(rich, rich.players[0])).toBe(35_000);
    const very = cards([4, 0], 5_000_000);
    expect(skillBonus(very, very.players[0])).toBe(70_000);
    const poor = cards([4, 0], 100_000);
    expect(skillBonus(poor, poor.players[0])).toBe(7_000);
  });
  it("gives the spender a bigger Start bonus and the warden a small one", () => {
    const s = cards([6, 7]);
    expect(skillBonus(s, s.players[0])).toBe(55_000);
    expect(skillBonus(s, s.players[1])).toBe(15_000);
  });
  it("ignores the new cards in rooms without the card rule", () => {
    const old = { ...cards([4, 6]), config: { ...DEFAULT_GAME_CONFIG } };
    expect(skillBonus(old, old.players[0])).toBe(0);
    expect(skillRent(old, 0, 1, 100_000)).toBe(100_000);
  });
  it("adjusts rent between payer and owner", () => {
    const s = cards([0, 5, 6, 7]);
    // Plain payer, creditor owner: owner collects 8% extra.
    expect(skillRent(s, 0, 1, 100_000)).toBe(108_000);
    // Creditor pays 8% extra to a plain owner.
    expect(skillRent(s, 1, 0, 100_000)).toBe(108_000);
    // Spender pays 5% extra.
    expect(skillRent(s, 2, 0, 100_000)).toBe(105_000);
    // Warden pays 12% less, at most 30k less.
    expect(skillRent(s, 3, 0, 100_000)).toBe(88_000);
    expect(skillRent(s, 3, 0, 400_000)).toBe(370_000);
    // The effects stack: a warden paying a creditor.
    expect(skillRent(s, 3, 1, 100_000)).toBe(96_000);
  });
  it("rounds charges up and discounts down to whole units", () => {
    const s = cards([0, 5, 6, 7]);
    expect(skillRent(s, 2, 0, 1_005)).toBe(1_056);
    expect(skillRent(s, 3, 0, 1_005)).toBe(885);
  });
});

describe("skill actions", () => {
  function active(skills: number[], extra: Partial<GameConfig> = {}) {
    const state = createGame(
      {
        ...DEFAULT_GAME_CONFIG,
        skillCards: true,
        activeSkills: true,
        timeLimitMinutes: null,
        ...extra,
      },
      skills.map((skill, i) => ({
        playerId: `p${i}`,
        name: `P${i}`,
        control: "human" as const,
        skill,
      })),
      7,
      { now: 0 },
    ).state;
    // The first card goes to whoever rolls first, the rest follow in turn order.
    const order = [
      state.activeSeat,
      ...state.players.map((p) => p.seat).filter((x) => x !== state.activeSeat),
    ];
    return {
      ...state,
      players: state.players.map((p) => ({
        ...p,
        skill: skills[order.indexOf(p.seat)],
      })),
    };
  }
  const use = { type: "UseSkill" } as const;
  const cashOf = (state: GameState, seat: number) =>
    state.players.find((p) => p.seat === seat)?.cash ?? 0;
  function asSeat(state: GameState, seat: number) {
    // Make `seat` the one to roll without playing the turns before it.
    return {
      ...state,
      activeSeat: seat as GameState["activeSeat"],
      pending: state.pending
        ? { ...state.pending, seat: seat as GameState["activeSeat"] }
        : state.pending,
    } as GameState;
  }
  it("offers the skill only to its owner, in rooms with the rule", () => {
    const state = active([8, 0]);
    const first = state.activeSeat;
    expect(legalActions(state, first)).toContainEqual(use);
    const plain = active([0, 8]);
    expect(legalActions(plain, plain.activeSeat)).not.toContainEqual(use);
    const off = active([8, 0], { activeSkills: false });
    expect(legalActions(off, off.activeSeat)).not.toContainEqual(use);
  });
  it("lets the motorbike driver pay 20k for 2 extra steps, then rest", () => {
    const start = active([8, 0]);
    const seat = start.activeSeat;
    const before = getPlayer(start, seat);
    let state = act(start, use);
    expect(getPlayer(state, seat).cash).toBe(before.cash - 20_000);
    expect(getPlayer(state, seat).skillArmed).toBe(true);
    expect(getPlayer(state, seat).skillReadyRound).toBe(state.round + 4);
    expect(state.pending).toMatchObject({ kind: "roll", seat });
    expect(legalActions(state, seat)).not.toContainEqual(use);
    state = act(state, roll);
    const moved = getPlayer(state, seat).position;
    expect(moved).toBe(
      (before.position + 1 + 2 + 2) % getBoard(state.config).length,
    );
    expect(getPlayer(state, seat).skillArmed).toBeFalsy();
  });
  it("lets the drinker take 30k from the richest richer player", () => {
    const base = active([9, 0, 0]);
    const seat = base.activeSeat;
    const rich = base.players.find((p) => p.seat !== seat)?.seat ?? 0;
    const state = {
      ...base,
      players: base.players.map((p) =>
        p.seat === rich ? { ...p, cash: p.cash + 500_000 } : p,
      ),
    };
    const next = act(state, use);
    expect(cashOf(next, seat)).toBe(cashOf(state, seat) + 30_000);
    expect(cashOf(next, rich)).toBe(cashOf(state, rich) - 30_000);
    const poor = {
      ...state,
      players: state.players.map((p) =>
        p.seat === seat ? { ...p, cash: p.cash + 2_000_000 } : p,
      ),
    };
    expect(legalActions(poor, seat)).not.toContainEqual(use);
  });
  it("lets the gossip arm a half-rent shield, capped at 40k", () => {
    const state = act(active([10, 0]), use);
    const seat = state.pending?.seat as GameState["activeSeat"];
    expect(getPlayer(state, seat).skillArmed).toBe(true);
    expect(skillRentRelief(state, seat, 100_000)).toBe(60_000);
    expect(skillRentRelief(state, seat, 400_000)).toBe(360_000);
    expect(skillRentRelief(active([10, 0]), seat, 100_000)).toBe(100_000);
  });
  it("lets the matchmaker pay both herself and the next player 20k", () => {
    const start = active([11, 0, 0]);
    const seat = start.activeSeat;
    const next = start.turnOrder[(start.turnOrder.indexOf(seat) + 1) % 3];
    const state = act(start, use);
    expect(cashOf(state, seat)).toBe(cashOf(start, seat) + 20_000);
    expect(cashOf(state, next)).toBe(cashOf(start, next) + 20_000);
  });
  it("makes a card ready again after its rest rounds", () => {
    const used = act(active([8, 0]), use);
    const seat = used.pending?.seat as GameState["activeSeat"];
    const ready = getPlayer(used, seat).skillReadyRound ?? 0;
    const later = {
      ...used,
      round: ready,
      players: used.players.map((p) => ({ ...p, skillArmed: false })),
    };
    expect(legalActions(later, seat)).toContainEqual(use);
    expect(asSeat(later, seat).activeSeat).toBe(seat);
  });
});

describe("skill rent and rent cards", () => {
  /** The roller stands three tiles before a level-1 city of the other player. */
  function landing(
    skill: number,
    extra: Partial<GameState["players"][number]>,
  ) {
    const base = createGame(
      {
        ...DEFAULT_GAME_CONFIG,
        skillCards: true,
        activeSkills: true,
        timeLimitMinutes: null,
      },
      [skill, 0].map((s, i) => ({
        playerId: `p${i}`,
        name: `P${i}`,
        control: "human" as const,
        skill: s,
      })),
      7,
      { now: 0 },
    ).state;
    const payer = base.activeSeat;
    const owner = base.players.find((p) => p.seat !== payer)?.seat ?? 0;
    const target = getBoard(base.config).findIndex(
      (tile, i) => i >= 3 && tile.kind === "city",
    );
    const state: GameState = {
      ...base,
      players: base.players.map((p) => ({
        ...p,
        skill: p.seat === payer ? skill : 0,
        position: p.seat === payer ? target - 3 : p.position,
        ...(p.seat === payer ? extra : {}),
      })),
      properties: base.properties.map((p) =>
        p.tile === target ? { ...p, owner, level: 1 as const } : p,
      ),
    };
    return { state, payer, owner, target };
  }
  it("shows the rent with the payer's skill card before a Coupon halves it", () => {
    const {
      state: start,
      payer,
      owner,
      target,
    } = landing(5, {
      heldCards: ["Coupon"],
    });
    const plain = propertyRent(start, target);
    const shown = skillRent(start, payer, owner, plain);
    expect(shown).toBeGreaterThan(plain);
    let state = act(start, roll);
    expect(state.pending).toMatchObject({ kind: "rent-card", amount: shown });
    const before = getPlayer(state, payer).cash;
    state = act(state, { type: "UseRentCard", card: "Coupon" });
    expect(before - getPlayer(state, payer).cash).toBe(Math.ceil(shown / 2));
  });
  it("spends the gossip shield on the next rent it lands on", () => {
    const { state: start, payer, target } = landing(10, { skillArmed: true });
    const plain = propertyRent(start, target);
    const before = getPlayer(start, payer).cash;
    const state = act(start, roll);
    const paid = before - getPlayer(state, payer).cash;
    expect(paid).toBe(plain - Math.min(40_000, Math.floor(plain / 2)));
    expect(getPlayer(state, payer).skillArmed).toBe(false);
  });
});

describe("troll skill cards", () => {
  function trollSetup(skills: number[]) {
    return createGame(
      { ...DEFAULT_GAME_CONFIG, trollSkills: true, timeLimitMinutes: null },
      skills.map((skill, i) => ({
        playerId: `p${i}`,
        name: `P${i}`,
        control: "human" as const,
        skill,
      })),
      11,
      { now: 0 },
    ).state;
  }

  it("runs all 12 troll cards and preserves cooldowns and money conservation", () => {
    for (let s = 0; s < 12; s++) {
      let state = trollSetup([s, 1, 2, 3]);
      if (s === 7) {
        const opp = state.turnOrder[1];
        const city = state.properties.find((p) => p.tile === 1);
        if (city) {
          state = {
            ...state,
            properties: state.properties.map((p) =>
              p.tile === 1 ? { ...p, owner: opp, level: 2 } : p,
            ),
          };
        }
      }
      const seat = state.activeSeat;
      const totalBefore =
        state.players.reduce((sum, p) => sum + p.cash, 0) + state.bankLedger;
      const res = applyAction(state, seat, { type: "UseSkill" }, { now: 0 });
      if (!res.ok) throw new Error(`UseSkill ${s} failed: ${res.error}`);
      const totalAfter =
        res.state.players.reduce((sum, p) => sum + p.cash, 0) +
        res.state.bankLedger;
      expect(totalAfter).toBe(totalBefore);
      expect(getPlayer(res.state, seat).skillReadyRound).toBeGreaterThan(
        state.round,
      );
    }
  });

  it("charges 30% rent when Gia ngheo (11) is armed and scales cash cards with table wealth", () => {
    let state = trollSetup([11, 0]);
    const payer = state.activeSeat;
    const owner = state.turnOrder.find((s) => s !== payer) ?? 1;
    state = {
      ...state,
      players: state.players.map((p) =>
        p.seat === payer ? { ...p, position: 0, skillArmed: true } : p,
      ),
      properties: state.properties.map((p) =>
        p.tile === 6 ? { ...p, owner, level: 3 } : p,
      ),
    };
    const plain = propertyRent(state, 6);
    const before = getPlayer(state, payer).cash;
    const res = applyAction(
      state,
      payer,
      { type: "Roll" },
      { now: 0, dice: [3, 3] },
    );
    if (!res.ok) throw new Error(`Roll failed: ${res.error}`);
    expect(before - getPlayer(res.state, payer).cash).toBe(
      Math.ceil((plain * 30) / 100),
    );
    expect(getPlayer(res.state, payer).skillArmed).toBe(false);

    // Rich 6M average table scales salt steal (30k -> 90k).
    const rich = {
      ...trollSetup([0, 1]),
      players: trollSetup([0, 1]).players.map((p) => ({
        ...p,
        cash: 6_000_000,
      })),
    };
    const seat = rich.activeSeat;
    const stolen = applyAction(rich, seat, { type: "UseSkill" }, { now: 0 });
    if (!stolen.ok) throw new Error(`UseSkill failed: ${stolen.error}`);
    expect(getPlayer(stolen.state, seat).cash).toBe(6_090_000);
  });
});
