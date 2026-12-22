import { describe, expect, it } from "vitest";
import {
  createGame,
  DEFAULT_GAME_CONFIG,
  type GameEvent,
  type GameState,
  type Seat,
} from "../../shared/engine/index.js";
import { money, tileName } from "./board-display.js";
import {
  skillEffect,
  skillPlay,
  skillResult,
  skillVictims,
} from "./skill-cards.js";

const state: GameState = createGame(
  { ...DEFAULT_GAME_CONFIG, trollSkills: true, skillTargets: true },
  ["An", "Binh", "Chi", "Dung"].map((name) => ({
    playerId: name,
    name,
    control: "human" as const,
  })),
  3,
  { now: 0 },
).state;
const pay = (
  from: Seat | null,
  to: Seat | null,
  amount: number,
): GameEvent => ({
  type: "MoneyTransferred",
  from,
  to,
  amount,
  reason: "Skill",
});
const used = (
  skill: number,
  extra: { armed?: boolean; copied?: number } = {},
): GameEvent => ({
  type: "SkillUsed",
  seat: 0,
  skill,
  readyRound: 6,
  ...extra,
});
/** The play found from its first event, as the banner finds it. */
const play = (...events: GameEvent[]) => {
  const found = skillPlay(events[0], events.slice(1));
  if (!found) throw new Error("No card play found");
  return found;
};

describe("skill card announcements", () => {
  it("names everyone a card made pay, with the shared amount once", () => {
    const wedding = play(
      pay(1, 0, 30_000),
      pay(2, 0, 30_000),
      pay(3, 0, 30_000),
      used(1),
    );
    expect(skillVictims(wedding, state)).toEqual([1, 2, 3]);
    const text = skillResult(wedding, state);
    expect(text).toContain("Binh, Chi, Dung");
    expect(text.split(money(30_000))).toHaveLength(2);
  });

  it("lists different amounts one by one", () => {
    const text = skillResult(
      play(pay(1, 0, 30_000), pay(2, 0, 12_000), used(1)),
      state,
    );
    expect(text).toContain(money(30_000));
    expect(text).toContain(money(12_000));
  });

  it("tells a lottery win from a loss and has no victim", () => {
    const win = play(pay(null, 0, 100_000), used(2));
    const loss = play(pay(0, null, 100_000), used(2));
    expect(skillVictims(win, state)).toEqual([]);
    expect(skillVictims(loss, state)).toEqual([]);
    expect(skillResult(win, state)).not.toBe(skillResult(loss, state));
  });

  it("names the player who was slowed, skipped or swapped", () => {
    for (const effect of [
      { type: "PlayerDebuffed", seat: 2, by: 0, rollPenalty: 2 },
      { type: "PlayerDebuffed", seat: 2, by: 0, skipNextTurn: true },
      { type: "PlayerDebuffed", seat: 2, by: 0, buySurcharge: true },
      { type: "PositionsSwapped", a: 0, b: 2 },
    ] satisfies GameEvent[]) {
      const hit = play(effect, used(5));
      expect(skillVictims(hit, state)).toEqual([2]);
      expect(skillResult(hit, state)).toContain("Chi");
    }
  });

  it("names the silenced city and its owner", () => {
    const tile = state.properties[0].tile;
    const owned = {
      ...state,
      properties: state.properties.map((p) =>
        p.tile === tile ? { ...p, owner: 3 as Seat } : p,
      ),
    };
    const hit = play({ type: "TileSilenced", tile, untilRound: 2 }, used(7));
    expect(skillVictims(hit, owned)).toEqual([3]);
    expect(skillResult(hit, owned)).toContain("Dung");
    expect(skillResult(hit, owned)).toContain(tileName(tile, owned.config));
  });

  it("describes a copied shield as the card that was copied", () => {
    expect(
      skillResult(play(used(10, { armed: true, copied: 4 })), state),
    ).toContain("50%");
    expect(
      skillResult(play(used(10, { armed: true, copied: 11 })), state),
    ).toContain("30%");
  });

  it("ignores events that are not part of a card play", () => {
    const rent: GameEvent = {
      ...pay(1, 0, 5_000),
      reason: "Rent",
    } as GameEvent;
    expect(skillPlay(rent, [used(0)])).toBeNull();
    expect(skillPlay(pay(1, 0, 5_000), [rent, used(0)])).toBeNull();
    // Spending an armed shield announces the skill without a new rest.
    expect(
      skillPlay({ type: "SkillUsed", seat: 0, skill: 11, armed: false }, []),
    ).toBeNull();
  });

  it("shows the live amount on the button", () => {
    expect(skillEffect(0, 100)).toBe("+30k");
    expect(skillEffect(0, 150)).toBe("+45k");
  });
});
