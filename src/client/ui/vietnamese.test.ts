import { afterEach, expect, it } from "vitest";
import { setLocale } from "../i18n.js";
import { updateSettings } from "../settings/store.js";
import { fullMoney, levelName, tileName } from "./board-display.js";
import { cardName } from "./chance-display.js";

afterEach(() => setLocale("fr"));
it("localizes Vietnamese board labels, cards and cash", () => {
  setLocale("vi");
  expect(tileName(0)).toBe("Xuất phát");
  expect(levelName(4)).toBe("Khách sạn");
  expect(cardName("Escape")).toBe("Thẻ thoát đảo");
  expect(fullMoney(1250000)).toBe("1.250.000");
});

it("keeps two separate archipelagos on both layouts without changing the world board", () => {
  for (const boardRule of ["country", "legacy"] as const) {
    const names = Array.from({ length: 32 }, (_, i) =>
      tileName(i, { boardRule }, "vietnam"),
    );
    expect(names[boardRule === "country" ? 14 : 12]).toBe("Hoàng Sa");
    expect(names[boardRule === "country" ? 18 : 21]).toBe("Trường Sa");
    expect(names[31]).toBe("TP.HCM");
    expect(names.every(Boolean)).toBe(true);
    expect(tileName(31, { boardRule }, "world")).toBe("Tokyo");
  }
});
it("applies corner and card names only on the Vietnamese board", () => {
  setLocale("vi");
  updateSettings({ boardMap: "vietnam" });
  try {
    expect([8, 16, 24].map((i) => tileName(i))).toEqual([
      "Nhà tù Hỏa Lò",
      "Concert",
      "Sân bay Tân Sơn Nhất",
    ]);
    expect(cardName("Escape")).toBe("Thẻ ra tù");
    expect(cardName("Rescue Boat")).toBe("Lệnh ân xá");
  } finally {
    updateSettings({ boardMap: "world" });
  }
  expect([8, 16, 24].map((i) => tileName(i))).toEqual([
    "Đảo",
    "Giải đấu",
    "Du lịch thế giới",
  ]);
});
