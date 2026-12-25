import { motion } from "motion/react";
import {
  type CSSProperties,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import {
  type BuildLevel,
  CHANCE_AMOUNTS,
  getBoard,
  getTileBaseRent,
  getTileBuildCost,
  ruleEconomy,
} from "../../shared/board/index.js";
import {
  boardRule,
  buyoutPrice,
  economyRule,
  getProperty,
  type PublicState,
  powerCutActive,
  previewPropertyRent,
  propertyRent,
  propertyRentAt,
  rentBoost,
  resortCount,
  resortFestivals,
  type Seat,
} from "../../shared/engine/index.js";
import { useDirector } from "../director/director.js";
import { isVietnamBoard, translate as t, useLocale } from "../i18n.js";
import { soundUi } from "../sound.js";
import {
  displayedPowerCutRemaining,
  levelName,
  money,
  PLAYER_COLORS,
  tileColor,
  tileName,
  tilePrice,
} from "./board-display.js";
import CityIllustration from "./CityIllustration.js";
import Icon from "./Icon.js";
import ModelGallery from "./ModelGallery.js";
import PlayerAvatar from "./PlayerAvatar.js";
import RentEffects from "./RentEffects.js";
import { rentEffects } from "./rent-effects.js";
import SpaceArt, { spaceAccent } from "./SpaceArt.js";
import SpaceCard from "./SpaceCard.js";
import { useModal } from "./useLeaving.js";
import { sites } from "./vietnam-sites.js";
import "./Tray.css";
import "./CityCard.css";

const LEVELS: readonly BuildLevel[] = [0, 1, 2, 3, 4, 5];
const RESORT_COUNTS = [1, 2, 3, 4] as const;

function restoreCityCardFocus(
  restored: RefObject<boolean>,
  previousFocus: RefObject<HTMLElement | null>,
) {
  if (restored.current) return;
  restored.current = true;
  if (document.querySelector("dialog[open]")) return;
  const activeDecision = document.querySelector<HTMLElement>(
    ".decision-strip:not([data-leaving]) h2",
  );
  if (activeDecision) {
    activeDecision.focus();
    return;
  }
  const previous = previousFocus.current;
  if (
    previous &&
    previous !== document.body &&
    previous.isConnected &&
    !previous.matches(":disabled, [aria-disabled='true']")
  )
    previous.focus();
}

/**
 * Inspecting a space answers what it costs to land there. The space itself is a
 * card to hold, with its owner and the figure that matters now; the sheet
 * beside it lists every rent, or says the rule of a special space.
 * Preserves Vietnam landmarks, 3D model gallery, disasters, and power-cut info.
 * Adapted from Polytour (Apache-2.0); see NOTICE.
 */
export default function CityCard({
  state,
  seat,
  selected,
  onClose,
}: {
  state: PublicState;
  /** Null for someone watching the match without a seat. */
  seat: Seat | null;
  selected: number | null;
  onClose: () => void;
}) {
  useLocale();
  const { reducedMotion } = useDirector();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const restored = useRef(false);
  useLayoutEffect(() => {
    previousFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
  }, []);
  const leaving = useModal(dialogRef);

  useLayoutEffect(() => {
    if (leaving) restoreCityCardFocus(restored, previousFocus);
  }, [leaving]);

  useLayoutEffect(
    () => () => restoreCityCardFocus(restored, previousFocus),
    [],
  );

  useEffect(() => {
    soundUi("card-open");
  }, []);

  const index =
    selected ??
    state.players.find((player) => player.seat === state.activeSeat)
      ?.position ??
    0;
  const tile = getBoard(state.config)[index];
  const landmark = sites[tileName(index, state.config)];
  const property = getProperty(state, index);
  const owner =
    property?.owner != null
      ? state.players.find((player) => player.seat === property.owner)
      : null;
  const accent =
    tile.kind === "city" || tile.kind === "resort"
      ? tileColor(index, state.config)
      : spaceAccent(tile.kind);
  const headline = property ? rentHeadline(state, seat, index) : null;

  return createPortal(
    // biome-ignore lint/a11y/useKeyWithClickEvents: clicking the backdrop is a pointer shortcut; Escape and the close button cover keyboard navigation.
    <dialog
      ref={dialogRef}
      className="city-card-dialog"
      aria-labelledby="city-card-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.stopPropagation();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <motion.section
        className="city-card"
        data-space={index}
        data-kind={tile.kind}
        style={{ "--accent": accent } as CSSProperties}
        initial={reducedMotion ? false : { opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: reducedMotion ? 0 : 0.3,
          ease: [0.2, 0.9, 0.3, 1.1],
        }}
      >
        <div className="city-portrait" data-plain={property ? undefined : ""}>
          <div className="portrait-frame">
            <div className="portrait-window bay" data-side="top">
              {tile.kind === "city" || tile.kind === "resort" ? (
                <CityIllustration
                  tile={index}
                  boardRule={boardRule(state.config)}
                  level={property?.level ?? 0}
                  color={PLAYER_COLORS[owner?.seat ?? seat ?? state.activeSeat]}
                  free={!owner}
                />
              ) : (
                <SpaceArt kind={tile.kind} />
              )}
            </div>
            <div className="portrait-name tray-ribbon">
              <h2 id="city-card-title">{tileName(index, state.config)}</h2>
            </div>
            {(property || landmark) && (
              <div className="portrait-body">
                {landmark && (
                  <div className="portrait-landmark">
                    <strong>{landmark}</strong>
                    <ModelGallery
                      key={index}
                      place={tileName(index, state.config)}
                    />
                  </div>
                )}
                {property && headline && (
                  <>
                    <dl className="portrait-figure" data-tone={headline.tone}>
                      <dt>{headline.label}</dt>
                      <dd>{headline.figure}</dd>
                    </dl>
                    <div className="portrait-owner">
                      {owner ? (
                        <>
                          <PlayerAvatar seat={owner.seat} />
                          <span>
                            <strong>
                              {owner.seat === seat
                                ? t(
                                    `${owner.name} (vous)`,
                                    `${owner.name} (you)`,
                                    `${owner.name} (bạn)`,
                                  )
                                : owner.name}
                            </strong>
                            {tile.kind === "resort"
                              ? resortTotal(resortCount(state, owner.seat))
                              : levelName(property.level)}
                          </span>
                        </>
                      ) : (
                        <span>
                          <strong>
                            {t(
                              "Sans propriétaire",
                              "No owner yet",
                              "Chưa có chủ",
                            )}
                          </strong>
                          {t(
                            "Disponible à l’achat",
                            "Available to buy",
                            "Có thể mua",
                          )}
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="tray-piece city-sheet">
          <button
            type="button"
            className="icon-button city-card-close"
            aria-label={t(
              "Fermer l’inspection",
              "Close inspection",
              "Đóng chi tiết",
            )}
            onClick={onClose}
          >
            <Icon name="close" size={20} />
          </button>
          {tile.kind === "city" ? (
            <CityDeed state={state} seat={seat} index={index} />
          ) : tile.kind === "resort" ? (
            <ResortDeed state={state} seat={seat} index={index} />
          ) : (
            <SpaceCard state={state} seat={seat} index={index} />
          )}
        </div>
      </motion.section>
    </dialog>,
    document.body,
  );
}

function resortTotal(count: number) {
  return count === 1
    ? t("1 plage en tout", "1 beach in all", "Tổng cộng 1 bãi biển")
    : t(
        `${count} plages en tout`,
        `${count} beaches in all`,
        `Tổng cộng ${count} bãi biển`,
      );
}

function rentHeadline(
  state: PublicState,
  seat: Seat | null,
  index: number,
): { label: string; figure: string; tone?: "gain" | "loss" } {
  const owner = getProperty(state, index)?.owner ?? null;
  if (owner === null)
    return {
      label:
        getBoard(state.config)[index].kind === "city"
          ? t("Prix d’achat du terrain", "Land price", "Giá đất")
          : t("Prix d’achat", "Price", "Giá"),
      figure: money(tilePrice(index, state) ?? 0),
    };
  const figure = money(propertyRent(state, index));
  return owner === seat
    ? {
        label: t(
          "Loyer que vous touchez",
          "Rent you collect",
          "Tiền thuê bạn thu",
        ),
        figure,
        tone: "gain",
      }
    : {
        label: t("Loyer à payer ici", "Rent due here", "Tiền thuê phải trả"),
        figure,
        tone: "loss",
      };
}

function TileNotices({ state, index }: { state: PublicState; index: number }) {
  const property = getProperty(state, index);
  const powerCut = property
    ? displayedPowerCutRemaining(state, property)
    : null;
  const event = state.worldEvent?.tiles.includes(index)
    ? state.worldEvent
    : null;
  if (!event && !powerCut) return null;
  return (
    <div className="city-card-notices">
      {event?.kind === "quake" && (
        <p className="city-card-alert">
          <span aria-hidden="true">🫨</span>{" "}
          {t(
            "Séisme -75 % ce tour",
            "Earthquake -75% this round",
            "Động đất · Giảm 75% tiền thuê hết vòng",
          )}
        </p>
      )}
      {event?.kind === "hail" && (
        <p className="city-card-alert">
          <span aria-hidden="true">🧊</span>{" "}
          {t(
            "Grêle -50 % ce tour",
            "Hail -50% this round",
            "Mưa đá · Giảm 50% tiền thuê hết vòng",
          )}
        </p>
      )}
      {event?.kind === "lightning" && (
        <p className="city-card-alert">
          <span aria-hidden="true">⚡</span>{" "}
          {t(
            "Foudre · Sans loyer ce tour",
            "Lightning · No rent this round",
            "Sét đánh · Miễn tiền thuê hết vòng",
          )}
        </p>
      )}
      {powerCut && (
        <div className="city-card-power-cut" role="status">
          <strong className="city-card-power-cut-title">
            <span aria-hidden="true">
              {powerCut.reason === "silenced" ? "🔇" : "⚡"}
            </span>
            {powerCut.reason === "silenced"
              ? t("Loyer bloqué", "Rent locked", "Khóa thuê")
              : t("Coupure", "Power cut", "Cúp điện")}{" "}
            ·{" "}
            {powerCut.unit === "round"
              ? powerCut.reason === "power-cut" &&
                powerCut.lapRemaining !== undefined
                ? t(
                    `encore ${powerCut.remaining} ${powerCut.remaining === 1 ? "manche" : "manches"} ou ${powerCut.lapRemaining} ${powerCut.lapRemaining === 1 ? "passage" : "passages"}`,
                    `${powerCut.remaining} ${powerCut.remaining === 1 ? "round" : "rounds"} or ${powerCut.lapRemaining} ${powerCut.lapRemaining === 1 ? "lap" : "laps"} left`,
                    `còn ${powerCut.remaining} vòng hoặc ${powerCut.lapRemaining} lượt qua Xuất phát`,
                  )
                : t(
                    `encore ${powerCut.remaining} ${powerCut.remaining === 1 ? "manche" : "manches"}`,
                    `${powerCut.remaining} ${powerCut.remaining === 1 ? "round" : "rounds"} left`,
                    `còn ${powerCut.remaining} vòng`,
                  )
              : t(
                  `encore ${powerCut.remaining} ${powerCut.remaining === 1 ? "passage" : "passages"}`,
                  `${powerCut.remaining} ${powerCut.remaining === 1 ? "lap" : "laps"} left`,
                  `còn ${powerCut.remaining} lượt qua Xuất phát`,
                )}
          </strong>
          <small className="city-card-power-cut-note">
            {powerCut.unit === "round"
              ? powerCut.reason === "silenced"
                ? t(
                    `Loyer = 0 pendant encore ${powerCut.remaining} ${powerCut.remaining === 1 ? "manche" : "manches"}.`,
                    `Rent = 0 for ${powerCut.remaining} more ${powerCut.remaining === 1 ? "round" : "rounds"}.`,
                    `Tiền thuê = 0 trong ${powerCut.remaining} vòng nữa.`,
                  )
                : powerCut.lapRemaining !== undefined
                  ? t(
                      `Loyer = 0 pendant encore ${powerCut.remaining} ${powerCut.remaining === 1 ? "manche" : "manches"} ou jusqu’à ${powerCut.lapRemaining} ${powerCut.lapRemaining === 1 ? "passage" : "passages"} du propriétaire par le Départ (selon la première échéance), ou jusqu’au changement de propriétaire.`,
                      `Rent = 0 for ${powerCut.remaining} more ${powerCut.remaining === 1 ? "round" : "rounds"} or until the owner passes Start ${powerCut.lapRemaining} ${powerCut.lapRemaining === 1 ? "time" : "times"} (whichever comes first), or until ownership changes.`,
                      `Tiền thuê = 0 trong ${powerCut.remaining} vòng nữa hoặc đến khi chủ qua Xuất phát ${powerCut.lapRemaining} lần (tùy điều kiện nào đến trước), hoặc đến khi đổi chủ.`,
                    )
                  : t(
                      `Loyer = 0 pendant encore ${powerCut.remaining} ${powerCut.remaining === 1 ? "manche" : "manches"} ou jusqu’au changement de propriétaire.`,
                      `Rent = 0 for ${powerCut.remaining} more ${powerCut.remaining === 1 ? "round" : "rounds"} or until ownership changes.`,
                      `Tiền thuê = 0 trong ${powerCut.remaining} vòng nữa hoặc đến khi đổi chủ.`,
                    )
              : t(
                  `Loyer = 0 jusqu’à ${powerCut.remaining} ${powerCut.remaining === 1 ? "passage" : "passages"} du propriétaire par le Départ ou au changement de propriétaire.`,
                  `Rent = 0 until the owner passes Start ${powerCut.remaining} more ${powerCut.remaining === 1 ? "time" : "times"} or until ownership changes.`,
                  `Tiền thuê = 0 cho đến khi chủ sở hữu qua Xuất phát thêm ${powerCut.remaining} lần hoặc đổi chủ.`,
                )}
          </small>
        </div>
      )}
    </div>
  );
}

function CityDeed({
  state,
  seat,
  index,
}: {
  state: PublicState;
  seat: Seat | null;
  index: number;
}) {
  const property = getProperty(state, index);
  const owner = property?.owner ?? null;
  const buyer = owner ?? seat ?? state.activeSeat;
  const buyout = buyoutPrice(state, index);
  const rule = economyRule(state.config);
  const board = boardRule(state.config);
  const rules = ruleEconomy(rule);
  const rows = LEVELS.filter((level) => level <= rules.topLevel).map(
    (level) => ({
      level,
      cost: getTileBuildCost(index, level, rule, board),
      base: getTileBaseRent(index, level, rule, board),
      rent:
        owner === null
          ? previewPropertyRent(state, index, buyer, level)
          : propertyRentAt(state, index, level),
    }),
  );
  const boosted = rows.some((row) => row.rent !== row.base);
  const cut = property !== undefined && powerCutActive(state, property);

  return (
    <>
      <TileNotices state={state} index={index} />
      <RentEffects effects={rentEffects(state, index, buyer)} />
      <table className="city-card-table" data-boosted={boosted}>
        <caption>
          {t(
            "Loyer selon les constructions",
            "Rent by building level",
            "Tiền thuê theo cấp nhà",
          )}
        </caption>
        <thead>
          <tr>
            <th scope="col">{t("Construction", "Building", "Công trình")}</th>
            <th scope="col">{t("Coût", "Cost", "Chi phí")}</th>
            {boosted && (
              <th scope="col" className="city-card-base">
                {t("Loyer de base", "Base rent", "Tiền thuê gốc")}
              </th>
            )}
            <th scope="col">
              {boosted
                ? owner === null
                  ? t("Après achat", "After buying", "Sau khi mua")
                  : cut
                    ? t("Loyer actuel", "Current rent", "Tiền thuê hiện tại")
                    : t("Avec bonus", "With bonus", "Có thưởng")
                : t("Loyer", "Rent", "Tiền thuê")}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ level, cost, base, rent }) => {
            const current = owner !== null && property?.level === level;
            return (
              <tr
                key={level}
                data-current={current}
                aria-current={current ? "true" : undefined}
              >
                <th scope="row">
                  <CityIllustration
                    tile={index}
                    boardRule={board}
                    level={level}
                    color={PLAYER_COLORS[buyer]}
                  />
                  {levelName(level)}
                </th>
                <td>{level === 0 ? money(cost) : `+${money(cost)}`}</td>
                {boosted && (
                  <td className="city-card-base" data-muted={rent !== base}>
                    {money(base)}
                  </td>
                )}
                <td className="city-card-rent">{money(rent)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="city-card-foot">
        {owner !== null && (
          <p className="city-card-buyout">
            {owner === seat
              ? t(
                  "Rachat par un adversaire",
                  "Buyout by a rival",
                  "Đối thủ mua lại",
                )
              : t("Prix de rachat", "Buyout price", "Giá mua lại")}
            <b>
              {buyout === null
                ? t("Impossible", "Not allowed", "Không cho phép")
                : money(buyout)}
            </b>
          </p>
        )}
        <p className="city-card-note">
          <strong>
            {t(
              `Un monopole (toutes les villes du pays au même propriétaire) donne un loyer ×${CHANCE_AMOUNTS.countryMultiplier}.`,
              `A monopoly (one owner for every city of the country) makes the rent ×${CHANCE_AMOUNTS.countryMultiplier}.`,
              `Độc quyền (sở hữu cả cụm thành phố) tăng tiền thuê ×${CHANCE_AMOUNTS.countryMultiplier}.`,
            )}
          </strong>{" "}
          {rules.rentModifiers === "additive"
            ? t(
                `Rachat : deux fois l’investissement, sauf les hôtels protégés. Festival, monopole et championnat additionnent leurs bonus, jusqu’à ×${rules.maxRentMultiplier}.`,
                `Buyout: twice the investment, except protected Hotels. Festival, monopoly and Championship bonuses add together, up to ×${rules.maxRentMultiplier}.`,
                isVietnamBoard()
                  ? `Mua lại gấp đôi tiền đã đầu tư, trừ khách sạn được bảo vệ. Lễ hội, độc quyền và Concert cộng dồn tối đa ×${rules.maxRentMultiplier}.`
                  : `Mua lại gấp đôi tiền đã đầu tư, trừ khách sạn được bảo vệ. Lễ hội, độc quyền và giải đấu cộng dồn tối đa ×${rules.maxRentMultiplier}.`,
              )
            : t(
                "Rachat : deux fois l’investissement. Seul le plus grand bonus de festival, de monopole ou de championnat s’applique. Les monuments sont protégés et ne reçoivent aucun bonus.",
                "Buyout: twice the investment. Only the largest Festival, monopoly or Championship bonus applies. Landmarks are protected and receive no bonus.",
                isVietnamBoard()
                  ? "Giá mua lại gấp đôi vốn. Chỉ áp dụng thưởng cao nhất giữa lễ hội, độc quyền và Concert. Công trình biểu tượng được bảo vệ và không nhận thưởng."
                  : "Giá mua lại gấp đôi vốn. Chỉ áp dụng thưởng cao nhất giữa lễ hội, độc quyền và giải đấu. Công trình biểu tượng được bảo vệ và không nhận thưởng.",
              )}
        </p>
      </div>
    </>
  );
}

function ResortDeed({
  state,
  seat,
  index,
}: {
  state: PublicState;
  seat: Seat | null;
  index: number;
}) {
  const owner = getProperty(state, index)?.owner ?? null;
  const rules = ruleEconomy(economyRule(state.config));
  const boost = rentBoost(state, index);
  const top = state.config.fourResortRent === true ? 4 : 3;
  const count =
    owner === null
      ? null
      : Math.min(top, Math.max(1, resortCount(state, owner)));

  return (
    <>
      <TileNotices state={state} index={index} />
      <RentEffects effects={rentEffects(state, index, owner)} />
      <table className="city-card-table" data-boosted={boost !== null}>
        <caption>
          {t(
            "Loyer selon les plages du propriétaire",
            "Rent by beaches the owner holds",
            "Tiền thuê theo số bãi biển",
          )}
        </caption>
        <thead>
          <tr>
            <th scope="col">
              {t("Plages possédées", "Beaches owned", "Bãi biển sở hữu")}
            </th>
            <th scope="col">
              {boost
                ? t("Loyer de base", "Base rent", "Tiền thuê gốc")
                : t("Loyer", "Rent", "Tiền thuê")}
            </th>
            {boost && (
              <th scope="col">{t("Avec bonus", "With bonus", "Có thưởng")}</th>
            )}
          </tr>
        </thead>
        <tbody>
          {RESORT_COUNTS.filter((resorts) => resorts <= top).map((resorts) => {
            const current = count === resorts;
            const rent = rules.resortRents[resorts];
            return (
              <tr
                key={resorts}
                data-current={current}
                aria-current={current ? "true" : undefined}
              >
                <th scope="row">
                  <span className="city-card-beaches">
                    {RESORT_COUNTS.slice(0, resorts).map((each) => (
                      <CityIllustration
                        key={each}
                        tile={index}
                        boardRule={boardRule(state.config)}
                        level={0}
                        color={PLAYER_COLORS[owner ?? seat ?? state.activeSeat]}
                      />
                    ))}
                  </span>
                  {resorts === 1
                    ? t("1 plage", "1 beach", "1 bãi biển")
                    : resorts === 3 && top === 3
                      ? t(
                          "3 plages ou plus",
                          "3 beaches or more",
                          "Từ 3 bãi biển",
                        )
                      : t(
                          `${resorts} plages`,
                          `${resorts} beaches`,
                          `${resorts} bãi biển`,
                        )}
                </th>
                <td
                  data-muted={boost !== null}
                  className={boost ? undefined : "city-card-rent"}
                >
                  {money(rent)}
                </td>
                {boost && (
                  <td className="city-card-rent">
                    {money(rent * boost.multiplier)}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="city-card-foot">
        <p className="city-card-note">
          {resortFestivals(state.config)
            ? t(
                "Les plages n’ont ni constructions ni rachat. Leur loyer dépend du nombre de plages du propriétaire ; un festival peut le multiplier.",
                "Beaches have no buildings or buyout. Rent depends on the owner’s beach count; a Festival can multiply it.",
                "Bãi biển không thể xây dựng hay mua lại.",
              )
            : t(
                "Les plages n’ont ni constructions, ni festival, ni rachat. Leur loyer dépend du nombre de plages du propriétaire.",
                "Beaches have no buildings, Festival or buyout. Rent depends on the owner’s beach count.",
                "Bãi biển không thể xây dựng, tổ chức lễ hội hay mua lại.",
              )}
        </p>
      </div>
    </>
  );
}
