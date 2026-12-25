import { useSyncExternalStore } from "react";
import { applyLocaleMetadata } from "./seo.js";
import {
  getSettings,
  subscribeSettings,
  updateSettings,
} from "./settings/store.js";

export type Locale = "fr" | "en" | "vi";
let appliedLocale = getSettings().locale;
applyLocaleMetadata(appliedLocale);
subscribeSettings(() => {
  const next = getSettings().locale;
  if (next === appliedLocale) return;
  appliedLocale = next;
  applyLocaleMetadata(next);
});

export function getLocale(): Locale {
  return getSettings().locale;
}

export function setLocale(next: Locale) {
  updateSettings({ locale: next });
}

export function translate(fr: string, en: string, vi?: string): string {
  const lang = getLocale();
  if (isVietnamBoard()) {
    if (en === "Leave the Island")
      return lang === "vi"
        ? "Ra tù"
        : lang === "fr"
          ? "Sortir de prison"
          : "Leave prison";
    if (en === "Championship") return "Concert";
    if (en === "Third double goes to the island" && lang === "vi")
      return "Gieo đôi lần thứ ba phải vào Nhà tù Hỏa Lò";
  }
  return lang === "fr" ? fr : lang === "en" ? en : (vi ?? vietnamese[en] ?? en);
}

/** Language is a local display preference; it never enters the room protocol. */
export function useLocale() {
  const current = useSyncExternalStore(
    subscribeSettings,
    getLocale,
    () => "fr" as Locale,
  );
  return { locale: current, setLocale, t: translate };
}
const vietnamese: Record<string, string> = {
  Start: "Xuất phát",
  Island: "Đảo",
  Chance: "Cơ hội",
  Championship: "Giải đấu",
  "World tour": "Du lịch thế giới",
  Taxes: "Thuế",
  Land: "Đất",
  "1 house": "1 nhà",
  "2 houses": "2 nhà",
  "3 houses": "3 nhà",
  Hotel: "Khách sạn",
  Landmark: "Biểu tượng",
  "Your turn": "Đến lượt bạn",
  "Buy this city": "Mua thành phố này",
  Build: "Xây dựng",
  "Buy out this city": "Mua lại thành phố",
  "Settle your debt": "Trả nợ",
  "Choose a property to sell and raise cash for your debt.":
    "Chọn tài sản cần bán để trả nợ.",
  "Leave the Island": "Rời đảo",
  "Choose a destination": "Chọn điểm đến",
  "Click a highlighted space or use the list.":
    "Chọn ô đang sáng hoặc dùng danh sách.",
  "Click one of your highlighted cities or use the list.":
    "Chọn thành phố đang sáng hoặc dùng danh sách.",
  "Choose a city": "Chọn thành phố",
  "Choose the city to receive your card’s effect.":
    "Chọn thành phố để dùng thẻ.",
  "Pay rent": "Trả tiền thuê",
  "Use a protection card or pay the rent.":
    "Dùng thẻ bảo vệ hoặc trả tiền thuê.",
};

export function isVietnamBoard() {
  return getSettings().boardMap === "vietnam";
}

/** "de" before a French name, shortened before a vowel: d’Atlas, de Milo. */
export const ofName = (name: string) =>
  /^[aeiouyàâéèêëîïôöùûü]/i.test(name) ? `d’${name}` : `de ${name}`;
