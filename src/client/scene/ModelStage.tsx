import { Canvas } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import type { Seat } from "../../shared/engine/index.js";
import { useResolvedReducedMotion } from "../settings/store.js";
import { PLAYER_COLORS } from "../ui/board-display.js";
import { useCharacter } from "../ui/Characters.js";
import { ConcertLights, StageShow } from "./ConcertLights.js";
import { mascot } from "./mascot.js";
import { siteGeometry } from "./vietnam-sites.js";
export default function ModelStage({
  place,
  angle,
  zoom,
  seat,
  look,
  color,
}: {
  place: string;
  angle: number;
  zoom: number;
  seat?: Seat;
  look?: number;
  color?: string;
}) {
  const concert = seat === undefined && place === "Concert";
  const animated = !useResolvedReducedMotion() && concert;
  const { kind, hat, mood, outfit, tone, hair } = useCharacter(seat ?? 0, look);
  const seatColor =
    color ?? (seat === undefined ? "#1264ce" : PLAYER_COLORS[seat]);
  const geometry = useMemo(() => {
    const model =
      seat === undefined
        ? siteGeometry(concert ? "ConcertHost" : place)
        : mascot(kind, hat, mood, seatColor, outfit, tone, hair);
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
  }, [concert, place, seat, seatColor, kind, hat, mood, outfit, tone, hair]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <Canvas
      frameloop={animated ? "always" : "demand"}
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, seat === undefined ? 1.05 : 0.4, 2.8], fov: 24 }}
      fallback={<p>WebGL 2</p>}
    >
      <hemisphereLight args={["#fff7ed", "#d5e6ff", 1.45]} />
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
      <group rotation={[0, (angle * Math.PI) / 180, 0]} scale={zoom}>
        <group position={[0, concert ? -0.32 : 0, 0]}>
          {concert && (
            <>
              <StageShow animated={animated} singer />
              <group position={[0, 0.35, 0]}>
                <ConcertLights animated={animated} compact />
              </group>
            </>
          )}
          <mesh castShadow receiveShadow geometry={geometry}>
            <meshStandardMaterial vertexColors roughness={0.78} />
          </mesh>
        </group>
      </group>
    </Canvas>
  );
}
