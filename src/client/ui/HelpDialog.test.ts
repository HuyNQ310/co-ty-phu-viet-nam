import { afterEach, describe, expect, it } from "vitest";
import { BOARD_SIZE, getBoard } from "../../shared/board/board.js";
import { ECONOMY, TROLL_CARDS } from "../../shared/board/economy.js";
import { FINES, HUNT_ROUNDS } from "../../shared/board/wanted.js";
import {
  DEFAULT_GAME_CONFIG,
  DISASTERS,
  VIETNAM_EVENTS,
  WORLD_EVENTS,
} from "../../shared/engine/index.js";
import { setLocale } from "../i18n.js";
import { money, PALETTE } from "./board-display.js";
import { buildHelpSections } from "./help-sections.js";

const INTERNAL_TERMS = [
  "CheerBurst",
  "WorldNotice",
  "FacePhotoHead",
  "ChanceDeckSummary",
  "Signature Moments",
  "legacy",
  "Blackout Hood",
];

afterEach(() => setLocale("fr"));

describe("buildHelpSections", () => {
  it.each(["fr", "en", "vi"] as const)(
    "covers all gameplay sections in %s without internal names",
    (locale) => {
      setLocale(locale);
      const sections = buildHelpSections({
        ...DEFAULT_GAME_CONFIG,
        taiXiuTile: true,
        disasterRules: true,
        vietnamEvents: true,
        skillTargets: true,
        sellBeyondDebt: true,
        wantedMode: true,
        partyThrows: true,
        partyEffects: true,
        trollSkills: true,
      });
      const ids = sections.map((section) => section.id);
      expect(ids).toEqual([
        "boards-dice",
        "buy-build-bank",
        "reserve-selling",
        "winning",
        "skills",
        "events-vietnam",
        "disasters",
        "wanted",
        "taixiu",
        "auctions-settings",
        "pranks-spectators-lobby",
        "wardrobe",
      ]);

      const joined = sections
        .flatMap((s) => [s.title, s.summary ?? "", ...(s.items ?? [])])
        .join("\n");

      // Zero leaked internal identifiers
      for (const term of INTERNAL_TERMS) {
        expect(joined.toLowerCase()).not.toContain(term.toLowerCase());
      }

      // Constant-derived values present in all 3 languages
      expect(joined).toContain(String(BOARD_SIZE));
      expect(joined).toContain(String(getBoard("six").length));
      expect(joined).toContain(String(getBoard("eight").length));
      expect(joined).toContain(String(WORLD_EVENTS.length));
      expect(joined).toContain(String(VIETNAM_EVENTS.length));
      expect(joined).toContain(String(DISASTERS.length));
      expect(joined).toContain(String(TROLL_CARDS.momSafeRounds));
      expect(joined).toContain(String(HUNT_ROUNDS));
      expect(joined).toContain(String(PALETTE.length));
      expect(joined).toContain(money(ECONOMY.resortPrice));
      expect(joined).toContain(money(TROLL_CARDS.scaleBase));
      expect(joined).toContain(money(FINES[0]));
      expect(joined).toContain(money(FINES[FINES.length - 1]));
      // Tai Xiu bets & dice range parity across FR / EN / VI
      expect(joined).toContain(money(100_000));
      expect(joined).toContain(money(200_000));
      expect(joined).toContain("11-17");
      expect(joined).toContain("4-10");
    },
  );

  it("reflects enabled vs disabled room config options", () => {
    setLocale("vi");
    const offSections = buildHelpSections({
      ...DEFAULT_GAME_CONFIG,
      sellBeyondDebt: false,
      vietnamEvents: false,
      wantedMode: false,
      auctions: false,
      partyThrows: false,
      partyEffects: false,
    });
    const byId = new Map(offSections.map((s) => [s.id, s]));
    expect(byId.get("reserve-selling")?.items?.join(" ")).toContain(
      "dừng lại ngay khi đủ tiền trả nợ",
    );
    expect(byId.get("events-vietnam")?.items?.join(" ")).toContain("đang tắt");
    expect(byId.get("wanted")?.summary).toContain("đang tắt");
    expect(byId.get("auctions-settings")?.items?.join(" ")).toContain(
      "đang tắt",
    );
    expect(byId.get("pranks-spectators-lobby")?.items?.join(" ")).toContain(
      "đang tắt",
    );

    const onSections = buildHelpSections({
      ...DEFAULT_GAME_CONFIG,
      sellBeyondDebt: true,
      vietnamEvents: true,
      wantedMode: true,
      disasterRules: true,
      skillTargets: true,
      partyCooldown: 5,
      partyFrequency: 5,
    });
    const onById = new Map(onSections.map((s) => [s.id, s]));
    expect(onById.get("reserve-selling")?.items?.join(" ")).toContain(
      "vẫn có thể bán tiếp",
    );
    expect(onById.get("events-vietnam")?.summary).toContain("5-7");
    expect(onById.get("disasters")?.summary).toContain("đang bật");
    expect(onById.get("skills")?.items?.join(" ")).toContain("đang bật");
    expect(onById.get("pranks-spectators-lobby")?.items?.join(" ")).toContain(
      "5 giây",
    );
  });
});
