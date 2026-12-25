import type { CSSProperties } from "react";
import { getBoard } from "../../shared/board/index.js";
import type { GameConfig, PublicState } from "../../shared/engine/index.js";
import {
  getProperty,
  propertyRefund,
  propertyRent,
} from "../../shared/engine/index.js";
import { disasterIcon } from "../disaster.js";
import { isVietnamBoard, translate as t } from "../i18n.js";
import ActionButton from "./ActionButton.js";
import {
  isDisplayedPowerCut,
  money,
  PLAYER_COLORS,
  PLAYER_TEXTS,
  TILE_ICONS,
  tileColor,
  tileName,
  tilePrice,
} from "./board-display.js";
import FlatDice from "./FlatDice.js";
import { FlatHit } from "./FlatHit.js";
import "./BoardFallback.css";

/** Accessible board grid for browsers without WebGL.
 *  Adapted from Polytour (Apache-2.0); see NOTICE. */
export default function BoardFallback({
  state,
  onSelect,
  saleTargets,
  saleSelected,
  saleBlocked = false,
  targets,
  picked,
  won,
  config,
}: {
  state: PublicState | null;
  onSelect: (tile: number) => void;
  saleTargets?: readonly number[];
  saleSelected?: number | null;
  saleBlocked?: boolean;
  targets?: readonly number[] | null;
  picked?: number | null;
  won?: readonly number[] | null;
  config?: GameConfig;
}) {
  const choices = targets ?? saleTargets;
  const chosen = targets != null ? picked : saleSelected;
  const boardConfig = state?.config ?? config;
  const side = getBoard(boardConfig).length / 4;
  const large = side > 8;
  return (
    <section
      className="flat-board"
      data-route={large ? side : undefined}
      style={{ "--cells": side + 1 } as CSSProperties}
      data-sale-active={saleTargets !== undefined}
      data-pick-active={targets != null}
      aria-label={t(
        "Plateau accessible",
        "Accessible board",
        "Bàn cờ dễ tiếp cận",
      )}
    >
      {state?.status === "active" && <FlatDice />}
      {large ? (
        <>
          <svg
            className="route-art"
            viewBox="0 0 800 500"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              fill="#497e8e"
              d="M0 350L90 196L150 295L272 178L398 360L530 239L580 302L686 164L800 309V500H0Z"
            />
            <path
              fill="#36766c"
              d="M0 260L142 373L260 293L416 430L566 340L650 375L800 234V500H0Z"
            />
            <path fill="#deefc7" d="M0 355Q185 420 360 390T800 365V500H0Z" />
            <path
              fill="#267493"
              d="M370 399Q720 362 680 407T800 460V500H180Q72 470 393 437T370 399Z"
            />
            <g stroke="white" strokeWidth="3" fill="none">
              <path strokeDasharray="7 9" d="M44 389Q68 90 285 159T730 69" />
              <circle cx="44" cy="389" r="9" />
              <circle cx="730" cy="69" r="9" />
            </g>
            <path
              fill="white"
              d="M533 155l21 -15 -24 -14 7 -4 32 9 20 -10q16 -6 9 4l-21 15 -6 29 -7 3 -3 -25 -22 13Z"
            />
          </svg>
          <div className="route-center">
            <strong>
              {isVietnamBoard()
                ? side === 10
                  ? t("Dọc miền Việt Nam", "Along Vietnam", "Dọc miền Việt Nam")
                  : t("Xuyên Việt", "Across Vietnam", "Xuyên Việt")
                : side === 10
                  ? t(
                      "Escapade à six",
                      "Six-seat journey",
                      "Hành trình sáu người",
                    )
                  : t(
                      "Tour du monde",
                      "Around the world",
                      "Vòng quanh thế giới",
                    )}
            </strong>
            <small>
              {side * 4} {t("cases", "tiles", "ô")} ·{" "}
              {state
                ? `${t("Manche", "Round", "Vòng")} ${state.round}`
                : `${side - 4} ${t("places", "seats", "ghế")}`}
            </small>
            {state && (
              <span>
                {state.players.find((p) => p.seat === state.activeSeat)?.name} ·{" "}
                {tileName(
                  state.players.find((p) => p.seat === state.activeSeat)
                    ?.position ?? 0,
                  state.config,
                )}
              </span>
            )}
          </div>
        </>
      ) : (
        <p className="flat-board-note">
          {t("Vue légère du plateau", "Simple board view", "Bàn cờ đơn giản")}
        </p>
      )}
      {getBoard(boardConfig).map((tile) => {
        const property = state ? getProperty(state, tile.index) : null;
        const owner = property?.owner;
        const i = tile.index;
        const edge = Math.floor(i / side);
        const offset = i % side;
        const cut = state && property && isDisplayedPowerCut(state, property);
        const concert =
          state?.championshipHost?.tile === i ||
          (state?.worldEvent?.kind === "concert" &&
            state.worldEvent.tiles.includes(i));
        return (
          <ActionButton
            type="button"
            key={tile.index}
            style={
              {
                ...(large
                  ? {
                      "--route-column": [
                        1 + offset,
                        side + 1,
                        side + 1 - offset,
                        1,
                      ][edge],
                      "--route-row": [
                        side + 1,
                        side + 1 - offset,
                        1,
                        1 + offset,
                      ][edge],
                    }
                  : {}),
                "--tile-color": tileColor(tile.index, boardConfig),
                "--owner-color":
                  owner != null ? PLAYER_COLORS[owner] : undefined,
              } as CSSProperties
            }
            data-edge={edge}
            data-corner={offset === 0}
            data-sale={saleTargets?.includes(tile.index) || undefined}
            data-pick={targets?.includes(tile.index) || undefined}
            data-won={won?.includes(tile.index) || undefined}
            aria-pressed={
              choices?.includes(tile.index) ? chosen === tile.index : undefined
            }
            aria-label={
              state && saleTargets?.includes(tile.index)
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
            {owner != null && (
              <svg
                className="flat-house"
                width="20"
                height="17"
                viewBox="0 0 20 17"
                aria-hidden="true"
              >
                <path
                  fill="currentColor"
                  d="M1 8 10 1l9 7h-2v8h-5v-5H8v5H3V8Z"
                />
              </svg>
            )}
            <span>
              {state?.worldEvent?.kind !== "lightning" &&
                state?.worldEvent?.tiles.includes(i) &&
                disasterIcon(state.worldEvent.kind)}
              {state?.wanted?.checkpoint === i
                ? "🚧"
                : cut
                  ? "⚡"
                  : concert
                    ? "🎤"
                    : state?.festivalTiles.includes(i)
                      ? "★"
                      : ""}
              {tileName(tile.index, boardConfig)}
            </span>
            {state && (
              <div className="route-pawns">
                {state.players
                  .filter((p) => p.position === i && !p.bankrupt)
                  .map((p) => (
                    <i
                      key={p.seat}
                      title={p.name}
                      style={{ background: PLAYER_COLORS[p.seat] }}
                    >
                      {state.wanted?.seat === p.seat
                        ? "🚓"
                        : state.worldEvent?.kind === "flood" &&
                            state.config.partyEffects !== false &&
                            state.config.vietnamEvents !== false
                          ? "🛶"
                          : p.seat + 1}
                      <FlatHit seat={p.seat} />
                    </i>
                  ))}
              </div>
            )}
            <b
              style={owner != null ? { color: PLAYER_TEXTS[owner] } : undefined}
            >
              {state && saleTargets?.includes(tile.index)
                ? `+${money(propertyRefund(state, tile.index))}`
                : state && owner != null
                  ? money(propertyRent(state, tile.index)) +
                    (large && property?.level
                      ? ` · ${property.level === 4 ? "H" : property.level}`
                      : "")
                  : tilePrice(
                        tile.index,
                        state ?? (config ? { config } : null),
                      ) != null
                    ? money(
                        tilePrice(
                          tile.index,
                          state ?? (config ? { config } : null),
                        ) ?? 0,
                      )
                    : TILE_ICONS[tile.kind]}
            </b>
          </ActionButton>
        );
      })}
    </section>
  );
}
