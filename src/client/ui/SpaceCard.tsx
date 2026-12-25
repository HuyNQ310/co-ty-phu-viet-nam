import type { CSSProperties, ReactNode } from "react";
import {
  CHANCE_AMOUNTS,
  ECONOMY,
  getBoard,
  roundCharge,
  ruleEconomy,
  startLandingSalary,
} from "../../shared/board/index.js";
import {
  economyRule,
  getProperty,
  islandTurnsRemaining,
  type PublicState,
  propertyInvestedValue,
  propertyRent,
  type Seat,
  worldTourRule,
} from "../../shared/engine/index.js";
import { isVietnamBoard, useLocale } from "../i18n.js";
import { money, PLAYER_COLORS, tileName } from "./board-display.js";
import CardArt from "./CardArt.js";
import { chanceDeckSummary } from "./chance-display.js";
import Icon from "./Icon.js";
import "./SpaceCard.css";

type Fact = {
  readonly icon?: Parameters<typeof Icon>[0]["name"];
  readonly escapeCard?: boolean;
  readonly value: string;
  readonly label: string;
};

function Facts({ facts }: { facts: readonly Fact[] }) {
  return (
    <ul className="space-facts">
      {facts.map((fact) => (
        <li key={`${fact.value}-${fact.label}`}>
          <span className="space-fact-icon">
            {fact.escapeCard ? (
              <CardArt card="Escape" />
            ) : (
              fact.icon && <Icon name={fact.icon} size={26} />
            )}
          </span>
          <span>
            <strong>{fact.value}</strong> <span>{fact.label}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Ladder({ current, max }: { current: number | null; max: number }) {
  const { t } = useLocale();
  const first = CHANCE_AMOUNTS.initialHostMultiplier;
  const steps = Array.from(
    { length: max - first + 1 },
    (_, index) => first + index,
  );
  return (
    <ol
      className="space-ladder"
      aria-label={t(
        "Loyer à chaque édition",
        "Rent at each edition",
        "Tiền thuê qua từng kỳ",
      )}
      style={{ "--steps": steps.length } as CSSProperties}
    >
      {steps.map((step) => (
        <li
          key={step}
          data-reached={current !== null && step <= current}
          aria-current={step === current ? "step" : undefined}
        >
          ×{step}
        </li>
      ))}
    </ol>
  );
}

function Now({ color, children }: { color?: string; children: ReactNode }) {
  return (
    <p className="space-now">
      <span
        className="space-now-dot"
        style={color ? { backgroundColor: color } : undefined}
        aria-hidden="true"
      />
      <span>{children}</span>
    </p>
  );
}

/**
 * A space nobody can buy: one line that says what it does, then its figures.
 * Supports Tai Xiu, Vietnam board terms, and island prisoners list.
 * Adapted from Polytour (Apache-2.0); see NOTICE.
 */
export default function SpaceCard({
  state,
  seat,
  index,
}: {
  state: PublicState;
  seat: Seat | null;
  index: number;
}) {
  const { t } = useLocale();
  const { config } = state;
  const rules = ruleEconomy(economyRule(config));
  const kind = getBoard(config)[index].kind;
  const viewer = state.players.find((player) => player.seat === seat);

  const content = (() => {
    switch (kind) {
      case "start": {
        const landing = startLandingSalary(config.startSalary);
        const facts: Fact[] = [
          {
            icon: "arrow",
            value: `+${money(config.startSalary)}`,
            label: t("en passant", "for passing", "khi đi qua"),
          },
        ];
        if (config.startLandingBonus === true)
          facts.push({
            icon: "pin",
            value: `+${money(landing)}`,
            label: t(
              "en vous y arrêtant",
              "for landing on it",
              "khi dừng đúng ô",
            ),
          });
        return {
          rule: t(
            "Votre salaire, à chaque tour.",
            "Your salary, every lap.",
            "Lương mỗi vòng bàn cờ.",
          ),
          body: <Facts facts={facts} />,
        };
      }
      case "island": {
        const facts: Fact[] = [
          {
            icon: "dice",
            value: t("Un double", "Doubles", "Gieo đôi"),
            label: t("aux dés", "on the dice", "hai mặt giống nhau"),
          },
          {
            icon: "bank",
            value: money(rules.islandReleaseFee),
            label: t("à la banque", "to the bank", "nộp ngân hàng"),
          },
        ];
        if (config.escapeCard === true)
          facts.push({
            escapeCard: true,
            value: t("Carte d’évasion", "Escape card", "Thẻ ra tù"),
            label: viewer?.heldCards.includes("Escape")
              ? t("dans votre main", "in your hand", "đang có trên tay")
              : t("si vous en avez une", "if you hold one", "nếu bạn đang giữ"),
          });
        const prisoners = state.players
          .map((player) => ({
            player,
            turnsLeft: islandTurnsRemaining(state, player),
          }))
          .filter(
            (
              entry,
            ): entry is {
              player: (typeof state.players)[number];
              turnsLeft: number;
            } => entry.turnsLeft !== null,
          );
        return {
          rule: t(
            isVietnamBoard()
              ? "Retenu ici ? Pour sortir :"
              : "Coincé ici ? Pour repartir :",
            "Stuck here? To leave:",
            isVietnamBoard()
              ? "Đang bị giữ? Cách ra tù:"
              : "Mắc kẹt? Cách rời đảo:",
          ),
          body: (
            <>
              <Facts facts={facts} />
              <Now>
                {t(
                  `Libre d’office après ${rules.islandMaxFailedEscapes} lancers ratés`,
                  `Free anyway after ${rules.islandMaxFailedEscapes} failed rolls`,
                  `Tự do sau ${rules.islandMaxFailedEscapes} lần gieo hụt`,
                )}
              </Now>
              {prisoners.length > 0 && (
                <div className="city-card-prisoners">
                  <strong className="city-card-prisoners-title">
                    {t(
                      isVietnamBoard()
                        ? "Détenus actuellement :"
                        : "Actuellement sur l’île :",
                      isVietnamBoard()
                        ? "Currently detained:"
                        : "Currently on the Island:",
                      isVietnamBoard()
                        ? "Đang bị giam tại Nhà tù Hỏa Lò:"
                        : "Đang ở đảo:",
                    )}
                  </strong>
                  <ul className="city-card-prisoners-list">
                    {prisoners.map(({ player, turnsLeft }) => (
                      <li key={player.seat} className="city-card-prisoner-row">
                        <span
                          className="city-card-prisoner-dot"
                          style={{
                            backgroundColor: PLAYER_COLORS[player.seat],
                          }}
                          aria-hidden="true"
                        />
                        <span>{player.name}</span>
                        <span className="city-card-prisoner-turns">
                          {t(
                            `${turnsLeft} ${turnsLeft === 1 ? "tour restant" : "tours restants"}`,
                            `${turnsLeft} ${turnsLeft === 1 ? "turn" : "turns"} left`,
                            `còn ${turnsLeft} lượt`,
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ),
        };
      }
      case "championship": {
        const host = state.championshipHost;
        const owner = host
          ? state.players.find(
              (player) => player.seat === getProperty(state, host.tile)?.owner,
            )
          : undefined;
        const facts: Fact[] =
          rules.championshipFee > 0
            ? [
                {
                  icon: "pin",
                  value: money(rules.championshipFee),
                  label: t(
                    "pour changer de ville",
                    "to change city",
                    "để đổi thành phố",
                  ),
                },
                {
                  icon: "reset",
                  value: t("Gratuit", "Free", "Miễn phí"),
                  label: t(
                    "dans la même ville",
                    "in the same city",
                    "nếu giữ cùng thành phố",
                  ),
                },
              ]
            : [
                {
                  icon: "trophy",
                  value: t("Gratuit", "Free", "Miễn phí"),
                  label: t(
                    "à organiser",
                    "to host",
                    isVietnamBoard() ? "tổ chức Concert" : "đăng cai",
                  ),
                },
              ];
        return {
          rule: t(
            "Installez-le dans une de vos villes : le loyer grimpe à chaque édition.",
            "Host it in one of your cities: the rent climbs with every edition.",
            isVietnamBoard()
              ? "Tổ chức Concert tại thành phố của bạn: tiền thuê tăng theo mỗi kỳ."
              : "Đăng cai giải đấu tại thành phố của bạn: tiền thuê tăng mỗi kỳ.",
          ),
          body: (
            <>
              <Ladder
                current={host?.multiplier ?? null}
                max={rules.maxHostMultiplier}
              />
              <Facts facts={facts} />
              {host ? (
                <Now color={owner ? PLAYER_COLORS[owner.seat] : undefined}>
                  {t("En ce moment :", "Now:", "Đang tổ chức:")}{" "}
                  <strong>{tileName(host.tile, config)}</strong>
                  {owner && (
                    <>
                      {" · "}
                      {owner.seat === seat
                        ? t("vous", "you", "bạn")
                        : owner.name}
                    </>
                  )}
                  {" · "}
                  {t("loyer", "rent", "tiền thuê")}{" "}
                  {money(propertyRent(state, host.tile))}
                </Now>
              ) : (
                <Now>
                  {t(
                    "Aucune ville pour l’instant",
                    "No city hosts it yet",
                    "Chưa có thành phố nào tổ chức",
                  )}
                </Now>
              )}
            </>
          ),
        };
      }
      case "world-tour": {
        const targets = !rules.travelToFreeProperties
          ? t(
              "Case libre, propriété à vous ou Départ",
              "Unowned space, your own property or Start",
              "Ô vô chủ, đất của bạn hoặc Xuất phát",
            )
          : worldTourRule(config) === "free-and-own"
            ? t(
                "Vers une propriété libre ou à vous",
                "To an unowned property or one of yours",
                "Đến đất vô chủ hoặc đất của bạn",
              )
            : t(
                "Vers une propriété libre, sinon une à vous",
                "To an unowned property, or else one of yours",
                "Đến đất vô chủ, nếu hết thì chọn đất của bạn",
              );
        return {
          rule: t(
            "Au prochain tour, choisissez votre destination.",
            "Next turn, choose your destination.",
            "Lượt sau, chọn điểm đến trên bản đồ.",
          ),
          body: (
            <>
              <Facts
                facts={[
                  {
                    icon: "globe",
                    value: money(ECONOMY.worldTourFee),
                    label: t("pour vous envoler", "to fly", "phí bay"),
                  },
                  {
                    icon: "dice",
                    value: t("Gratuit", "Free", "Miễn phí"),
                    label: t(
                      "pour lancer les dés",
                      "to roll instead",
                      "nếu chọn gieo xúc xắc",
                    ),
                  },
                ]}
              />
              <Now>{targets}</Now>
            </>
          ),
        };
      }
      case "chance": {
        const summary = chanceDeckSummary(config);
        return {
          rule: t("Piochez une carte.", "Draw a card.", "Rút một thẻ."),
          body: (
            <Facts
              facts={[
                {
                  icon: "check",
                  value: `${summary.total - summary.adverse}`,
                  label: t("bonnes cartes", "good cards", "thẻ lợi"),
                },
                {
                  icon: "close",
                  value: `${summary.adverse}`,
                  label: t("mauvaises cartes", "bad cards", "thẻ phạt"),
                },
              ]}
            />
          ),
        };
      }
      case "tai-xiu":
        return {
          rule: t(
            "Pariez sur 3 dés pour doubler votre mise.",
            "Bet on 3 dice to double your stake.",
            "Cược 3 xúc xắc để nhân đôi tiền cược.",
          ),
          body: (
            <>
              <Facts
                facts={[
                  {
                    icon: "dice",
                    value: t("Petit (4-10)", "Under (4-10)", "Xỉu (4-10)"),
                    label: t("paie ×2", "pays ×2", "thắng ăn ×2"),
                  },
                  {
                    icon: "dice",
                    value: t("Grand (11-17)", "Over (11-17)", "Tài (11-17)"),
                    label: t("paie ×2", "pays ×2", "thắng ăn ×2"),
                  },
                ]}
              />
              <Now>
                {t(
                  "Les triples reviennent à la banque.",
                  "Triples go to the bank.",
                  "Ra Bão (3 mặt giống nhau) nhà cái ăn.",
                )}
              </Now>
            </>
          ),
        };
      default: {
        const facts: Fact[] = [
          {
            icon: "bank",
            value: t(
              `${ECONOMY.taxPercent} %`,
              `${ECONOMY.taxPercent}%`,
              `${ECONOMY.taxPercent}%`,
            ),
            label: t(
              "de vos investissements",
              "of what you invested",
              "tổng vốn đầu tư",
            ),
          },
        ];
        if (rules.minimumTax > 0)
          facts.push({
            icon: "lock",
            value: money(rules.minimumTax),
            label: t("au minimum", "at least", "tối thiểu"),
          });
        return {
          rule: t(
            "Terrains, maisons et hôtels : tout compte.",
            "Land, houses and hotels all count.",
            "Đất, nhà và khách sạn đều được tính.",
          ),
          body: (
            <>
              <Facts facts={facts} />
              {viewer && !viewer.bankrupt && (
                <Now color={PLAYER_COLORS[viewer.seat]}>
                  {t(
                    "Pour vous maintenant :",
                    "For you right now:",
                    "Mức thuế hiện tại của bạn:",
                  )}{" "}
                  <strong>
                    {money(
                      Math.max(
                        rules.minimumTax,
                        roundCharge(
                          (viewer.properties.reduce(
                            (sum, tile) =>
                              sum + propertyInvestedValue(state, tile),
                            0,
                          ) *
                            ECONOMY.taxPercent) /
                            100,
                        ),
                      ),
                    )}
                  </strong>
                </Now>
              )}
            </>
          ),
        };
      }
    }
  })();

  return (
    <div className="space-card">
      <p className="tile-rule">{content.rule}</p>
      {content.body}
    </div>
  );
}
