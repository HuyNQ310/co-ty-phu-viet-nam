import type { CSSProperties, ErrorInfo, ReactNode } from "react";
import { Component } from "react";
import { getBoard } from "../../shared/board/index.js";
import type { GameConfig, PublicState } from "../../shared/engine/index.js";
import {
  getProperty,
  powerCutRemainingLaps,
  propertyRefund,
  propertyRent,
} from "../../shared/engine/index.js";
import { translate as t } from "../i18n.js";
import type { PingState } from "../net/use-cloudflare-ping.js";
import ActionButton from "./ActionButton.js";
import {
  money,
  PLAYER_COLORS,
  TILE_ICONS,
  tileColor,
  tileName,
  tilePrice,
} from "./board-display.js";
import FlatDice from "./FlatDice.js";

export class SceneBoundary extends Component<
  { children: ReactNode; fallback: ReactNode; onError?: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(_error: Error, _info: ErrorInfo) {
    /* Keep the accessible board available without WebGL. */
    this.props.onError?.();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span className={`brand ${small ? "brand-small" : ""}`}>
      <span className="brand-mark" aria-hidden="true">
        <i />
      </span>
      <span className="brand-words">
        <span>Polytour</span>
      </span>
    </span>
  );
}

export function BoardFallback({
  state,
  onSelect,
  saleTargets,
  saleSelected,
  saleBlocked = false,
  targets,
  picked,
  config,
}: {
  state: PublicState | null;
  onSelect: (tile: number) => void;
  saleTargets?: readonly number[];
  saleSelected?: number | null;
  saleBlocked?: boolean;
  targets?: readonly number[] | null;
  picked?: number | null;
  config?: GameConfig;
}) {
  const choices = targets ?? saleTargets;
  const chosen = targets != null ? picked : saleSelected;
  const boardConfig = state?.config ?? config;
  return (
    <section
      className="flat-board"
      data-sale-active={saleTargets !== undefined}
      data-pick-active={targets != null}
      aria-label={t(
        "Plateau accessible",
        "Accessible board",
        "Bàn cờ dễ tiếp cận",
      )}
    >
      {state?.status === "active" && <FlatDice />}
      <p className="flat-board-note">
        {t("Vue légère du plateau", "Simple board view", "Bàn cờ đơn giản")}
      </p>
      {getBoard(boardConfig).map((tile) => {
        const property = state ? getProperty(state, tile.index) : null;
        const owner = property?.owner;
        const powerCutLaps =
          property && state ? powerCutRemainingLaps(state, property) : 0;
        const buildingLevel = property?.level ?? 0;
        const isSale = Boolean(saleTargets?.includes(tile.index));
        return (
          <ActionButton
            type="button"
            key={tile.index}
            style={
              {
                "--tile-color": tileColor(tile.index, boardConfig),
                "--owner-color":
                  owner != null ? PLAYER_COLORS[owner] : undefined,
              } as CSSProperties
            }
            data-owned={owner != null || undefined}
            data-power-cut={powerCutLaps > 0 ? powerCutLaps : undefined}
            data-sale={isSale || undefined}
            data-pick={targets?.includes(tile.index) || undefined}
            aria-pressed={
              choices?.includes(tile.index) ? chosen === tile.index : undefined
            }
            aria-label={
              state && isSale
                ? t(
                    `Choisir ${tileName(tile.index, boardConfig)} à vendre · ${money(propertyRefund(state, tile.index))}`,
                    `Select ${tileName(tile.index, boardConfig)} to sell · ${money(propertyRefund(state, tile.index))}`,
                    `Chọn ${tileName(tile.index, boardConfig)} để bán · ${money(propertyRefund(state, tile.index))}`,
                  )
                : undefined
            }
            disabledReason={
              saleBlocked
                ? t(
                    "Attendez la fin de l’action en cours.",
                    "Wait for the current action to finish.",
                    "Đợi hành động hiện tại hoàn tất.",
                  )
                : t(
                    "Choisissez une propriété en surbrillance disponible pour cette action.",
                    "Choose a highlighted property available for this action.",
                    "Chọn một bất động sản đang sáng.",
                  )
            }
            disabled={
              choices !== undefined &&
              (saleBlocked || !choices.includes(tile.index))
            }
            onClick={() => onSelect(tile.index)}
          >
            {powerCutLaps > 0 && (
              <span
                className="flat-power-cut"
                title={t(
                  `Coupure de courant : ${powerCutLaps} ${powerCutLaps === 1 ? "tour restant" : "tours restants"}`,
                  `Power Cut: ${powerCutLaps} ${powerCutLaps === 1 ? "pass" : "passes"} remaining`,
                  `Cúp điện: còn ${powerCutLaps} vòng`,
                )}
              >
                <span aria-hidden="true">⚡</span>
                {powerCutLaps}
              </span>
            )}
            <span className="flat-tile-name">
              {tileName(tile.index, boardConfig)}
            </span>
            {owner != null ? (
              <div className="flat-lot-strip">
                <svg
                  className="flat-house"
                  width="14"
                  height="12"
                  viewBox="0 0 20 17"
                  aria-hidden="true"
                >
                  <path
                    fill="currentColor"
                    d="M1 8 10 1l9 7h-2v8h-5v-5H8v5H3V8Z"
                  />
                </svg>
                {buildingLevel >= 1 && buildingLevel <= 4 && (
                  <span className="flat-level">{buildingLevel}</span>
                )}
                {buildingLevel === 5 && <span className="flat-level">★</span>}
                <b>
                  {state && isSale
                    ? `+${money(propertyRefund(state, tile.index))}`
                    : state
                      ? money(propertyRent(state, tile.index))
                      : TILE_ICONS[tile.kind]}
                </b>
              </div>
            ) : (
              <b>
                {tilePrice(tile.index, state ?? (config ? { config } : null)) !=
                null
                  ? money(
                      tilePrice(
                        tile.index,
                        state ?? (config ? { config } : null),
                      ) ?? 0,
                    )
                  : TILE_ICONS[tile.kind]}
              </b>
            )}
          </ActionButton>
        );
      })}
    </section>
  );
}

export function NetworkStatus({
  ping,
  className,
  onClick,
}: {
  ping: PingState;
  className: string;
  onClick: () => void;
}) {
  const point =
    ping.status === "success"
      ? (ping.value.colo ?? (ping.value.runtime === "local" ? "Local" : "-"))
      : "-";
  const latency =
    ping.status === "success" ? `${ping.value.latencyMs} ms` : "- ms";
  return (
    <button
      type="button"
      className={`network-status ${className}`}
      aria-label={t("Débogage réseau", "Network debug", "Chẩn đoán mạng")}
      aria-haspopup="dialog"
      title={t(
        "Ouvrir le débogage réseau. Dernière mesure du ping Cloudflare.",
        "Open network debug. Last Cloudflare ping measurement.",
        "Mở chẩn đoán mạng và xem ping Cloudflare gần nhất.",
      )}
      onClick={onClick}
    >
      <span role="status" aria-live="off">
        {point} · {latency}
      </span>
    </button>
  );
}
