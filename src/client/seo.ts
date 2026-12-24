const LOCALE_METADATA = {
  vi: {
    title: "Cờ Tỷ Phú - Trò chơi cờ tỷ phú 3D trực tuyến",
    description:
      "Chơi Cờ Tỷ Phú cho 2 đến 8 người chơi. Mua đất, xây nhà, nâng cấp công trình, thu tiền thuê và chơi cùng bạn bè hoặc máy ngay trên trình duyệt.",
    imageAlt: "Bàn cờ 3D Cờ Tỷ Phú cùng các thành phố và quân cờ người chơi",
    socialLocale: "vi_VN",
    alternateLocale: "en_GB",
  },
  fr: {
    title: "Cờ Tỷ Phú - Jeu de plateau 3D en ligne",
    description:
      "Jouez à Cờ Tỷ Phú, un jeu de plateau 3D en ligne pour 2 à 8 joueurs. Achetez des terrains, construisez et jouez entre amis ou contre des bots dans votre navigateur.",
    imageAlt: "Plateau de jeu 3D Cờ Tỷ Phú avec ses villes et ses pions",
    socialLocale: "fr_FR",
    alternateLocale: "en_GB",
  },
  en: {
    title: "Cờ Tỷ Phú - Online 3D Board Game",
    description:
      "Play Cờ Tỷ Phú, an online 3D board game for 2 to 8 players. Buy land, build houses, collect rent and play with friends or bots in your browser.",
    imageAlt: "Cờ Tỷ Phú 3D game board with cities and player tokens",
    socialLocale: "en_GB",
    alternateLocale: "vi_VN",
  },
} as const;

function setMeta(attribute: "name" | "property", key: string, value: string) {
  document
    .querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
    ?.setAttribute("content", value);
}

/** Language is a display preference on the same canonical URL. */
export function applyLocaleMetadata(locale: keyof typeof LOCALE_METADATA) {
  if (typeof document === "undefined") return;
  const metadata = LOCALE_METADATA[locale];
  document.documentElement.lang = locale;
  document.title = metadata.title;
  setMeta("name", "description", metadata.description);
  setMeta("property", "og:title", metadata.title);
  setMeta("property", "og:description", metadata.description);
  setMeta("property", "og:image:alt", metadata.imageAlt);
  setMeta("property", "og:locale", metadata.socialLocale);
  setMeta("property", "og:locale:alternate", metadata.alternateLocale);
  setMeta("name", "twitter:title", metadata.title);
  setMeta("name", "twitter:description", metadata.description);
  setMeta("name", "twitter:image:alt", metadata.imageAlt);
}
