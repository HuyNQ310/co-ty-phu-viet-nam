import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import type {
  AppearanceInput,
  SeatAppearance,
} from "../../shared/character.js";
import type { Seat } from "../../shared/engine/index.js";
import { useResolvedReducedMotion } from "../settings/store.js";
import { PLAYER_COLORS } from "../ui/board-display.js";
import { useLocalAppearance } from "../ui/character-store.js";
import { ConcertLights, StageShow } from "./ConcertLights.js";
import PawnModel from "./PawnModel.js";
import { siteGeometry } from "./vietnam-sites.js";

const CHARACTER_FIXED_SCALE = 1.12;
const CHARACTER_ANCHOR_Y = -0.37;

function StageInvalidator({ trigger }: { trigger: unknown }) {
  const invalidate = useThree((state) => state.invalidate);
  const last = useRef<unknown>(null);
  useEffect(() => {
    if (last.current !== trigger) {
      last.current = trigger;
      invalidate();
    }
  });
  return null;
}

export default function ModelStage({
  place = "HoChiMinh",
  angle = 0,
  zoom = 1,
  seat,
  appearance,
  faceSrc,
  interactive = false,
}: {
  place?: string;
  angle?: number;
  zoom?: number;
  seat?: Seat;
  appearance?: AppearanceInput | SeatAppearance;
  faceSrc?: string | null;
  interactive?: boolean;
}) {
  const isCharacter = appearance !== undefined || seat !== undefined;
  const resolvedSeat: Seat = seat ?? 0;
  const localAppearance = useLocalAppearance(resolvedSeat);
  const resolvedAppearance = appearance ?? localAppearance;
  const resolvedFaceSrc =
    faceSrc !== undefined
      ? faceSrc
      : appearance === undefined
        ? localAppearance.faceDataUrl
        : null;

  const concert = !isCharacter && place === "Concert";
  const animated = !useResolvedReducedMotion() && concert;

  const [dragYaw, setDragYaw] = useState(0);
  const dragState = useRef<{ pointerId: number; lastX: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const landmarkGeometry = useMemo(() => {
    if (isCharacter) return null;
    const model = siteGeometry(concert ? "ConcertHost" : place);
    model.computeBoundingBox();
    const bounds = model.boundingBox;
    if (bounds && !concert) {
      const scale =
        0.89 /
        Math.max(
          bounds.max.x - bounds.min.x,
          bounds.max.y - bounds.min.y,
          bounds.max.z - bounds.min.z,
        );
      model.center();
      model.scale(scale, scale, scale);
    }
    return model;
  }, [isCharacter, concert, place]);

  useEffect(() => {
    return () => {
      landmarkGeometry?.dispose();
    };
  }, [landmarkGeometry]);

  const rotationY = (angle * Math.PI) / 180 + dragYaw;
  const invalidateToken = `${resolvedAppearance.set}:${resolvedAppearance.classicId}:${resolvedAppearance.height}:${resolvedAppearance.build}:${resolvedAppearance.headScale}:${resolvedAppearance.showHeadgear}:${resolvedFaceSrc ?? ""}:${rotationY}:${zoom}:${resolvedSeat}:${place}`;

  const canDrag = isCharacter || interactive;

  return (
    <div
      className="model-stage-surface"
      data-dragging={dragging || undefined}
      style={{
        width: "100%",
        height: "100%",
        touchAction: canDrag ? "none" : undefined,
        cursor: canDrag ? (dragging ? "grabbing" : "grab") : undefined,
      }}
      onPointerDown={(event) => {
        if (!canDrag) return;
        dragState.current = {
          pointerId: event.pointerId,
          lastX: event.clientX,
        };
        setDragging(true);
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Pointer capture may fail in synthetic test environments.
        }
      }}
      onPointerMove={(event) => {
        const drag = dragState.current;
        if (!drag || drag.pointerId !== event.pointerId) return;
        const dx = event.clientX - drag.lastX;
        drag.lastX = event.clientX;
        setDragYaw((current) => current + dx * 0.014);
      }}
      onPointerUp={(event) => {
        if (dragState.current?.pointerId === event.pointerId) {
          dragState.current = null;
          setDragging(false);
        }
      }}
      onPointerCancel={(event) => {
        if (dragState.current?.pointerId === event.pointerId) {
          dragState.current = null;
          setDragging(false);
        }
      }}
    >
      <Canvas
        frameloop={animated ? "always" : "demand"}
        shadows
        dpr={[1, 2]}
        camera={{
          position: [0, isCharacter ? 0.34 : 1.05, isCharacter ? 2.3 : 2.8],
          fov: isCharacter ? 28 : 24,
        }}
        onCreated={({ camera }) => {
          if (isCharacter) camera.lookAt(0, 0.04, 0);
        }}
        fallback={<p>WebGL 2</p>}
      >
        <StageInvalidator trigger={invalidateToken} />
        <hemisphereLight args={["#fff7ed", "#d5e6ff", 1.5]} />
        <directionalLight
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-1.2}
          shadow-camera-right={1.2}
          shadow-camera-top={1.2}
          shadow-camera-bottom={-1.2}
          shadow-normalBias={0.002}
          shadow-bias={-0.0003}
          position={[3, 5, 3]}
          intensity={2.4}
        />
        <directionalLight position={[-3, 2, -2]} intensity={1.35} />
        <group rotation={[0, rotationY, 0]} scale={zoom}>
          {isCharacter ? (
            <group
              position={[0, CHARACTER_ANCHOR_Y, 0]}
              scale={CHARACTER_FIXED_SCALE}
            >
              <mesh
                position={[0, -0.032, 0]}
                receiveShadow
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <circleGeometry args={[0.34, 32]} />
                <meshStandardMaterial color="#e8eef2" roughness={0.9} />
              </mesh>
              <PawnModel
                appearance={resolvedAppearance}
                color={PLAYER_COLORS[resolvedSeat]}
                faceSrc={resolvedFaceSrc}
                roughness={0.74}
              />
            </group>
          ) : (
            <group position={[0, concert ? -0.32 : 0, 0]}>
              {concert && (
                <>
                  <StageShow animated={animated} singer />
                  <group position={[0, 0.35, 0]}>
                    <ConcertLights animated={animated} compact />
                  </group>
                </>
              )}
              {landmarkGeometry && (
                <mesh castShadow receiveShadow geometry={landmarkGeometry}>
                  <meshStandardMaterial vertexColors roughness={0.78} />
                </mesh>
              )}
            </group>
          )}
        </group>
      </Canvas>
    </div>
  );
}
