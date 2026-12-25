import { lazy, Suspense, useRef, useState } from "react";
import type { Seat } from "../../shared/engine/index.js";
import { useLocale } from "../i18n.js";
import { Portrait, PreviewErrorBoundary, useCharacter } from "./Characters.js";
import { sites } from "./vietnam-sites.js";
import "./ModelGallery.css";

const Stage = lazy(() => import("../scene/ModelStage.js"));
const places = Object.keys(sites);

function CharacterFallback({ seat }: { seat: Seat }) {
  const look = useCharacter(seat);
  return <Portrait seat={seat} {...look} />;
}
export default function ModelGallery({
  place,
  seat,
}: {
  place?: string;
  seat?: Seat;
}) {
  const { t } = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(place ?? "Hà Nội");
  const [angle, setAngle] = useState(-23);
  const [zoom, setZoom] = useState(1);
  const character = seat !== undefined;
  const title = character
    ? t("Personnage 3D", "3D character", "Xem nhân vật 3D")
    : t("Monuments 3D", "3D landmarks", "Khám phá địa danh 3D");
  function select(v: string) {
    setCurrent(v);
    setZoom(1);
    setAngle(-23);
  }
  return (
    <>
      <button
        type="button"
        className="model-open"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        {title} ↗
      </button>
      <dialog
        aria-label={title}
        className="model-gallery"
        ref={dialog}
        onClose={() => setOpen(false)}
        onCancel={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") e.stopPropagation();
        }}
      >
        {open && (
          <>
            <header>
              <strong>
                {character
                  ? `${t("Place", "Seat", "Ghế")} ${(seat ?? 0) + 1}`
                  : sites[current]}
              </strong>
              <button
                type="button"
                aria-label={t("Fermer", "Close", "Đóng")}
                onClick={() => dialog.current?.close()}
              >
                ×
              </button>
            </header>
            {!character && (
              <div className="model-nav">
                <button
                  type="button"
                  aria-label={t("Précédent", "Previous", "Trước")}
                  onClick={() =>
                    select(
                      places[
                        (places.indexOf(current) + places.length - 1) %
                          places.length
                      ],
                    )
                  }
                >
                  ‹
                </button>
                <select
                  aria-label={t("Lieu", "Location", "Địa danh")}
                  value={current}
                  onChange={(e) => select(e.target.value)}
                >
                  {places.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-label={t("Suivant", "Next", "Tiếp theo")}
                  onClick={() =>
                    select(
                      places[(places.indexOf(current) + 1) % places.length],
                    )
                  }
                >
                  ›
                </button>
              </div>
            )}
            <div
              className="model-stage"
              data-concert={current === "Concert" && seat === undefined}
            >
              <PreviewErrorBoundary
                resetKey={`${current}:${seat ?? "site"}`}
                fallback={
                  seat !== undefined ? (
                    <CharacterFallback seat={seat} />
                  ) : (
                    <p>
                      {t(
                        "Aperçu 3D indisponible.",
                        "3D preview unavailable.",
                        "Không thể hiển thị xem trước 3D.",
                      )}
                    </p>
                  )
                }
              >
                <Suspense fallback="…">
                  <Stage
                    place={current}
                    angle={angle}
                    zoom={zoom}
                    seat={seat}
                  />
                </Suspense>
              </PreviewErrorBoundary>
            </div>
            <label>
              {t("Rotation", "Rotate", "Xoay")}
              <input
                type="range"
                min="-180"
                max="180"
                value={angle}
                onChange={(e) => setAngle(Number(e.target.value))}
              />
            </label>
            <label>
              {t("Zoom", "Zoom", "Phóng to")}
              <input
                type="range"
                min=".75"
                max="1.8"
                step=".05"
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
              />
            </label>
          </>
        )}
      </dialog>
    </>
  );
}
