import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { LAWN_TOP } from "./board-layout.js";
import { avenuePoint, lawnPoint } from "./town-layout.js";

const BALLOON_COLORS = ["#ff7eb6", "#66e3ff", "#ffd15c", "#8be89e"];
const FIREWORK_COLORS = ["#ff5c93", "#ffd15c", "#44f5ff", "#a78bfa", "#ff8c42"];

/**
 * Polytour Dream City: detailed 5-zone miniature tourism city inside the Vietnam board
 * (Amusement Park, Food Street, Ecological Garden, Festival Plaza, Luxury Resort)
 * plus 9 detailed landmarks and subtle environmental animations.
 */
export function TourismCity({
  animated,
  night,
}: {
  animated: boolean;
  night: boolean;
}) {
  const wheelRef = useRef<THREE.Group>(null);
  const trainRef = useRef<THREE.Group>(null);
  const carouselRef = useRef<THREE.Group>(null);
  const fountainRef = useRef<THREE.Mesh>(null);
  const fountainRingRef = useRef<THREE.Mesh>(null);
  const balloonsRef = useRef<THREE.Group>(null);
  const festBalloonsRef = useRef<THREE.Group>(null);
  const waterfallRef = useRef<THREE.Mesh>(null);
  const koiRef = useRef<THREE.Group>(null);
  const aquariumFishRef = useRef<THREE.Group>(null);
  const swayTreesRef = useRef<THREE.Group>(null);
  const resortPalmsRef = useRef<THREE.Group>(null);
  const cableCarRef = useRef<THREE.Group>(null);
  const lavaRef = useRef<THREE.Mesh>(null);
  const smokeRef = useRef<THREE.Mesh>(null);
  const ledLeftRef = useRef<THREE.MeshBasicMaterial>(null);
  const ledRightRef = useRef<THREE.MeshBasicMaterial>(null);
  const bobaLedRef = useRef<THREE.MeshBasicMaterial>(null);
  const foodNeonRef = useRef<THREE.MeshBasicMaterial>(null);
  const towerBeaconRef = useRef<THREE.MeshBasicMaterial>(null);
  const birdsRef = useRef<THREE.InstancedMesh>(null);
  const fireworksRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const [amuseA, amuseB, amuseC] = useMemo(
    () => [
      avenuePoint(0, 2.58, -0.58),
      avenuePoint(0, 2.52, 0.58),
      avenuePoint(0, 2.02, 0.56),
    ],
    [],
  );
  const [gardenA, gardenB, gardenC, lightBridgePos] = useMemo(
    () => [
      avenuePoint(1, 2.58, -0.58),
      avenuePoint(1, 2.52, 0.58),
      avenuePoint(1, 2.02, 0.56),
      avenuePoint(1, 2.02, -0.56),
    ],
    [],
  );
  const [festA, festB, castlePos] = useMemo(
    () => [
      avenuePoint(2, 2.58, -0.58),
      avenuePoint(2, 2.52, 0.58),
      avenuePoint(2, 2.02, 0.56),
    ],
    [],
  );
  const [resortA, resortB, volcanoPos] = useMemo(
    () => [
      avenuePoint(3, 2.58, -0.58),
      avenuePoint(3, 2.52, 0.58),
      avenuePoint(3, 2.02, 0.56),
    ],
    [],
  );
  const [mallPos, playgroundPos, towerPos, cablePos] = useMemo(
    () => [
      lawnPoint(2, -1.05, 0.24),
      lawnPoint(2, 1.05, 0.24),
      lawnPoint(3, -1.05, 0.24),
      lawnPoint(3, 1.05, 0.24),
    ],
    [],
  );

  useEffect(() => {
    const birdMesh = birdsRef.current;
    if (birdMesh) {
      const col = new THREE.Color("#ffffff");
      for (let i = 0; i < 6; i++) birdMesh.setColorAt(i, col);
      if (birdMesh.instanceColor) birdMesh.instanceColor.needsUpdate = true;
    }
    const fwMesh = fireworksRef.current;
    if (fwMesh) {
      const col = new THREE.Color();
      for (let i = 0; i < 24; i++) {
        col.set(FIREWORK_COLORS[i % FIREWORK_COLORS.length]);
        fwMesh.setColorAt(i, col);
      }
      if (fwMesh.instanceColor) fwMesh.instanceColor.needsUpdate = true;
    }
  }, []);

  useFrame(({ clock }) => {
    const t = animated ? clock.elapsedTime : 0;
    if (wheelRef.current) wheelRef.current.rotation.z = t * 0.45;
    if (carouselRef.current) carouselRef.current.rotation.y = t * 1.1;
    if (trainRef.current) {
      const a = t * 1.4;
      trainRef.current.position.set(
        Math.cos(a) * 0.135,
        0.072 + Math.sin(a * 2) * 0.015,
        Math.sin(a) * 0.095,
      );
      trainRef.current.rotation.y = -a;
    }
    if (fountainRef.current) {
      const s = 0.85 + Math.sin(t * 4.2) * 0.2;
      fountainRef.current.scale.set(1, s, 1);
    }
    if (fountainRingRef.current) {
      const r = 0.85 + Math.sin(t * 3.8) * 0.18;
      fountainRingRef.current.scale.set(r, 1, r);
    }
    if (balloonsRef.current) {
      balloonsRef.current.position.y = 0.21 + Math.sin(t * 1.8) * 0.02;
      balloonsRef.current.rotation.z = Math.sin(t * 1.2) * 0.08;
    }
    if (festBalloonsRef.current) {
      festBalloonsRef.current.position.y = 0.19 + Math.cos(t * 1.6) * 0.018;
    }
    if (waterfallRef.current) {
      waterfallRef.current.scale.x = 0.92 + Math.sin(t * 6) * 0.08;
    }
    if (koiRef.current) koiRef.current.rotation.y = t * 0.65;
    if (aquariumFishRef.current) aquariumFishRef.current.rotation.y = -t * 0.9;
    if (swayTreesRef.current) {
      swayTreesRef.current.rotation.z = Math.sin(t * 1.1) * 0.038;
    }
    if (resortPalmsRef.current) {
      resortPalmsRef.current.rotation.z = Math.sin(t * 1.3 + 0.8) * 0.042;
    }
    if (cableCarRef.current) {
      cableCarRef.current.position.x = Math.sin(t * 0.85) * 0.11;
    }
    if (lavaRef.current) {
      const pulse = 0.9 + Math.sin(t * 3.2) * 0.15;
      lavaRef.current.scale.set(pulse, 1, pulse);
    }
    if (smokeRef.current) {
      const rise = (t * 0.45) % 1;
      smokeRef.current.position.y = 0.18 + rise * 0.08;
      smokeRef.current.scale.setScalar(0.6 + rise * 0.7);
    }
    if (ledLeftRef.current) {
      ledLeftRef.current.color.set(
        Math.sin(t * 3.5) >= 0 ? "#44f5ff" : "#ff439b",
      );
    }
    if (ledRightRef.current) {
      ledRightRef.current.color.set(
        Math.sin(t * 3.5) >= 0 ? "#ff439b" : "#ffca38",
      );
    }
    if (bobaLedRef.current) {
      bobaLedRef.current.color.set(
        Math.sin(t * 2.5) >= 0 ? "#ff7eb6" : "#ffdf6e",
      );
    }
    if (foodNeonRef.current) {
      foodNeonRef.current.color.set(
        Math.sin(t * 2.8) >= 0 ? "#66e3ff" : "#ff9f43",
      );
    }
    if (towerBeaconRef.current) {
      towerBeaconRef.current.color.set(
        Math.sin(t * 4) >= 0 ? "#ff5c93" : "#66e3ff",
      );
    }
    const birdMesh = birdsRef.current;
    if (birdMesh) {
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 + t * 0.28;
        const rad = 1.95 + (i % 2) * 0.45;
        dummy.position.set(
          Math.cos(angle) * rad,
          LAWN_TOP + 0.7 + Math.sin(t * 2.8 + i) * 0.05,
          Math.sin(angle) * rad,
        );
        dummy.rotation.set(0, -angle, Math.sin(t * 8 + i) * 0.15);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        birdMesh.setMatrixAt(i, dummy.matrix);
      }
      birdMesh.instanceMatrix.needsUpdate = true;
    }
    const fwMesh = fireworksRef.current;
    if (fwMesh) {
      const burstPhase = (t * 0.75) % 1;
      const spread = 0.04 + burstPhase * 0.24;
      const fade = Math.max(0.01, 1 - burstPhase);
      for (let i = 0; i < 24; i++) {
        const phi = (i / 24) * Math.PI * 2;
        const elev = (i % 4) * 0.045;
        dummy.position.set(
          festA[0] + Math.cos(phi) * spread,
          LAWN_TOP + 0.34 + Math.sin(burstPhase * Math.PI) * 0.16 + elev,
          festA[1] + Math.sin(phi) * spread,
        );
        dummy.rotation.set(t + i, t * 0.7, 0);
        dummy.scale.setScalar(fade * (animated ? 1 : 0.6));
        dummy.updateMatrix();
        fwMesh.setMatrixAt(i, dummy.matrix);
      }
      fwMesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* 1. AMUSEMENT PARK (Corner 0) */}
      <group position={[amuseA[0], LAWN_TOP, amuseA[1]]}>
        {/* Paved Plaza Base + Trim */}
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <cylinderGeometry args={[0.27, 0.28, 0.02, 20]} />
          <meshStandardMaterial color="#f5e6cf" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.021, 0]} receiveShadow>
          <cylinderGeometry args={[0.22, 0.22, 0.004, 20]} />
          <meshStandardMaterial color="#ffe0ec" roughness={0.8} />
        </mesh>

        {/* Detailed Amusement Park Entrance Arch + Ticket Booth */}
        <group position={[0.02, 0.02, 0.18]}>
          {[-0.085, 0.085].map((px) => (
            <group key={px} position={[px, 0, 0]}>
              <mesh position={[0, 0.055, 0]} castShadow>
                <cylinderGeometry args={[0.014, 0.018, 0.11, 8]} />
                <meshStandardMaterial color="#ff7eb6" />
              </mesh>
              <mesh position={[0, 0.118, 0]}>
                <sphereGeometry args={[0.018, 8, 6]} />
                <meshStandardMaterial color="#ffd15c" />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.115, 0]} castShadow>
            <boxGeometry args={[0.21, 0.032, 0.034]} />
            <meshStandardMaterial color="#ffd15c" />
          </mesh>
          <mesh position={[0, 0.115, 0.019]}>
            <boxGeometry args={[0.16, 0.016, 0.004]} />
            <meshBasicMaterial color="#44f5ff" toneMapped={false} />
          </mesh>
          {/* Ticket Booth */}
          <mesh position={[-0.13, 0.03, -0.02]} castShadow>
            <boxGeometry args={[0.05, 0.058, 0.048]} />
            <meshStandardMaterial color="#fff8e8" />
          </mesh>
          <mesh position={[-0.13, 0.068, -0.02]} castShadow>
            <coneGeometry args={[0.04, 0.026, 4]} />
            <meshStandardMaterial color="#ff6b6b" />
          </mesh>
        </group>

        {/* Giant Pastel Ferris Wheel with A-Frame Legs, Spokes, Hub & Canopied Gondolas */}
        <group position={[-0.05, 0.02, -0.03]}>
          {[-0.045, 0.045].map((pz) => (
            <group key={pz} position={[0, 0, pz]}>
              <mesh
                position={[-0.035, 0.14, 0]}
                rotation={[0, 0, -0.22]}
                castShadow
              >
                <cylinderGeometry args={[0.009, 0.014, 0.3, 6]} />
                <meshStandardMaterial color="#ff7eb6" roughness={0.55} />
              </mesh>
              <mesh
                position={[0.035, 0.14, 0]}
                rotation={[0, 0, 0.22]}
                castShadow
              >
                <cylinderGeometry args={[0.009, 0.014, 0.3, 6]} />
                <meshStandardMaterial color="#ff7eb6" roughness={0.55} />
              </mesh>
            </group>
          ))}
          <group ref={wheelRef} position={[0, 0.28, 0]}>
            <mesh>
              <torusGeometry args={[0.155, 0.012, 8, 28]} />
              <meshStandardMaterial color="#ffd15c" roughness={0.45} />
            </mesh>
            <mesh>
              <torusGeometry args={[0.11, 0.006, 6, 24]} />
              <meshStandardMaterial color="#66e3ff" roughness={0.45} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 0.095, 10]} />
              <meshStandardMaterial color="#ff7eb6" />
            </mesh>
            {[0, 1, 2, 3].map((s) => (
              <mesh key={`spoke-${s}`} rotation={[0, 0, (s * Math.PI) / 4]}>
                <boxGeometry args={[0.31, 0.007, 0.007]} />
                <meshStandardMaterial color="#fff8e8" />
              </mesh>
            ))}
            {[0, 1, 2, 3, 4, 5, 6, 7].map((slot) => {
              const c = BALLOON_COLORS[slot % BALLOON_COLORS.length];
              const a = (slot / 8) * Math.PI * 2;
              return (
                <group
                  key={`gondola-${slot}`}
                  position={[Math.cos(a) * 0.155, Math.sin(a) * 0.155, 0]}
                >
                  <mesh castShadow>
                    <boxGeometry args={[0.036, 0.034, 0.038]} />
                    <meshStandardMaterial color={c} roughness={0.5} />
                  </mesh>
                  <mesh position={[0, 0.024, 0]}>
                    <coneGeometry args={[0.028, 0.016, 6]} />
                    <meshStandardMaterial color="#fff8e8" />
                  </mesh>
                </group>
              );
            })}
          </group>
        </group>

        {/* Floating Balloons Cluster with Strings */}
        <group ref={balloonsRef} position={[0.15, 0.21, 0.05]}>
          {BALLOON_COLORS.map((c, i) => (
            <group
              key={c}
              position={[
                Math.cos(i * 1.6) * 0.032,
                (i % 2) * 0.032,
                Math.sin(i * 1.6) * 0.032,
              ]}
            >
              <mesh castShadow>
                <sphereGeometry args={[0.026, 10, 8]} />
                <meshStandardMaterial color={c} roughness={0.35} />
              </mesh>
              <mesh position={[0, -0.055, 0]}>
                <cylinderGeometry args={[0.002, 0.002, 0.08, 4]} />
                <meshStandardMaterial color="#e2e8f0" />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* Mini Roller Coaster + Detailed Tourist Train + Multi-Tier Animated Fountain */}
      <group position={[amuseB[0], LAWN_TOP, amuseB[1]]}>
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <cylinderGeometry args={[0.25, 0.26, 0.02, 20]} />
          <meshStandardMaterial color="#e8f5e9" roughness={0.85} />
        </mesh>
        {/* Coaster Support Pillars */}
        {[0, 1, 2, 3, 4, 5].map((p) => {
          const pa = (p / 6) * Math.PI * 2;
          return (
            <mesh
              key={`pillar-${p}`}
              position={[Math.cos(pa) * 0.135, 0.036, Math.sin(pa) * 0.135]}
              castShadow
            >
              <cylinderGeometry args={[0.007, 0.009, 0.045, 6]} />
              <meshStandardMaterial color="#fff8e8" />
            </mesh>
          );
        })}
        <mesh position={[0, 0.058, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.135, 0.012, 6, 24]} />
          <meshStandardMaterial color="#ff85a1" roughness={0.45} />
        </mesh>
        {/* Detailed 3-Car Tourist Train */}
        <group ref={trainRef} position={[0.135, 0.072, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.058, 0.034, 0.034]} />
            <meshStandardMaterial color="#44d4ff" roughness={0.4} />
          </mesh>
          <mesh position={[0.016, 0.024, 0]}>
            <cylinderGeometry args={[0.008, 0.01, 0.018, 6]} />
            <meshStandardMaterial color="#ffd15c" />
          </mesh>
          <mesh position={[-0.048, 0, 0]} castShadow>
            <boxGeometry args={[0.042, 0.028, 0.03]} />
            <meshStandardMaterial color="#ffd15c" roughness={0.45} />
          </mesh>
          <mesh position={[-0.092, 0, 0]} castShadow>
            <boxGeometry args={[0.038, 0.026, 0.028]} />
            <meshStandardMaterial color="#8be89e" roughness={0.45} />
          </mesh>
        </group>
        {/* Multi-Tier Fountain */}
        <mesh position={[0, 0.024, 0]} castShadow>
          <cylinderGeometry args={[0.076, 0.086, 0.022, 16]} />
          <meshStandardMaterial color="#fff8e8" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.036, 0]}>
          <cylinderGeometry args={[0.066, 0.066, 0.006, 16]} />
          <meshStandardMaterial color="#44e5ff" roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.05, 0]} castShadow>
          <cylinderGeometry args={[0.034, 0.018, 0.028, 12]} />
          <meshStandardMaterial color="#fff8e8" />
        </mesh>
        <mesh
          ref={fountainRingRef}
          position={[0, 0.04, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <torusGeometry args={[0.046, 0.004, 6, 16]} />
          <meshBasicMaterial color="#9ef7ff" />
        </mesh>
        <mesh ref={fountainRef} position={[0, 0.085, 0]}>
          <coneGeometry args={[0.03, 0.075, 8]} />
          <meshStandardMaterial
            color="#66e3ff"
            transparent
            opacity={0.84}
            roughness={0.18}
          />
        </mesh>
      </group>

      {/* Detailed Carousel Attraction */}
      <group position={[amuseC[0], LAWN_TOP, amuseC[1]]}>
        <mesh position={[0, 0.012, 0]} castShadow>
          <cylinderGeometry args={[0.145, 0.155, 0.024, 16]} />
          <meshStandardMaterial color="#ffe0ec" />
        </mesh>
        <group ref={carouselRef}>
          <mesh position={[0, 0.08, 0]} castShadow>
            <cylinderGeometry args={[0.022, 0.024, 0.12, 8]} />
            <meshStandardMaterial color="#ffd15c" />
          </mesh>
          {[0, 1, 2, 3].map((i) => {
            const a = (i * Math.PI) / 2;
            return (
              <group
                key={i}
                position={[Math.cos(a) * 0.085, 0.06, Math.sin(a) * 0.085]}
              >
                <mesh position={[0, 0.02, 0]}>
                  <cylinderGeometry args={[0.004, 0.004, 0.1, 5]} />
                  <meshStandardMaterial color="#ffd15c" />
                </mesh>
                <mesh castShadow>
                  <boxGeometry args={[0.032, 0.032, 0.032]} />
                  <meshStandardMaterial color={BALLOON_COLORS[i]} />
                </mesh>
              </group>
            );
          })}
          <mesh position={[0, 0.145, 0]} castShadow>
            <coneGeometry args={[0.145, 0.065, 12]} />
            <meshStandardMaterial color="#ff7eb6" />
          </mesh>
          <mesh position={[0, 0.188, 0]}>
            <sphereGeometry args={[0.016, 8, 6]} />
            <meshStandardMaterial color="#ffd15c" />
          </mesh>
        </group>
      </group>

      {/* 2. FOOD STREET (Sides 0 & 1) */}
      {[
        { pos: lawnPoint(0, -1.05, 0.24), rot: Math.PI },
        { pos: lawnPoint(0, 1.05, 0.24), rot: Math.PI },
        { pos: lawnPoint(1, -1.05, 0.24), rot: -Math.PI / 2 },
        { pos: lawnPoint(1, 1.05, 0.24), rot: -Math.PI / 2 },
      ].map(({ pos, rot }, idx) => (
        <group
          key={`food-${pos[0].toFixed(2)}-${pos[1].toFixed(2)}`}
          position={[pos[0], LAWN_TOP, pos[1]]}
          rotation={[0, rot, 0]}
        >
          {/* Sidewalk Terrace Base */}
          <mesh position={[0.01, 0.006, 0.02]} receiveShadow>
            <boxGeometry args={[0.38, 0.012, 0.22]} />
            <meshStandardMaterial color="#f5ebe0" roughness={0.85} />
          </mesh>

          {/* Multi-Story Bubble Tea Shop / Restaurant */}
          <group position={[-0.09, 0.012, -0.02]}>
            <mesh position={[0, 0.055, 0]} castShadow>
              <boxGeometry args={[0.14, 0.11, 0.12]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? "#ffe0ec" : "#dff7f5"}
                roughness={0.7}
              />
            </mesh>
            {/* Warm Glowing Storefront Window */}
            <mesh position={[0, 0.036, 0.062]}>
              <boxGeometry args={[0.1, 0.044, 0.004]} />
              <meshBasicMaterial color="#ffe599" />
            </mesh>
            {/* Striped Awning */}
            <mesh
              position={[0, 0.068, 0.072]}
              rotation={[0.3, 0, 0]}
              castShadow
            >
              <boxGeometry args={[0.145, 0.012, 0.035]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? "#ff7eb6" : "#4ecdc4"}
              />
            </mesh>
            {/* Roof Cornice */}
            <mesh position={[0, 0.118, 0]} castShadow>
              <boxGeometry args={[0.158, 0.02, 0.138]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? "#ff7eb6" : "#4ecdc4"}
                roughness={0.55}
              />
            </mesh>
            {/* Detailed Giant Boba Cup + Straw + Neon Marquee */}
            <mesh position={[0, 0.158, 0.01]}>
              <cylinderGeometry args={[0.026, 0.02, 0.052, 10]} />
              <meshBasicMaterial
                ref={
                  idx === 0 ? bobaLedRef : idx === 2 ? foodNeonRef : undefined
                }
                color={idx % 2 === 0 ? "#ff7eb6" : "#66e3ff"}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[0.008, 0.195, 0.01]} rotation={[0, 0, -0.22]}>
              <cylinderGeometry args={[0.004, 0.004, 0.035, 6]} />
              <meshStandardMaterial color="#ffd15c" />
            </mesh>
          </group>

          {/* Detailed Food Truck */}
          <group position={[0.11, 0.012, -0.02]}>
            <mesh position={[0, 0.042, 0]} castShadow>
              <boxGeometry args={[0.115, 0.062, 0.068]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? "#fff3b0" : "#ffd6e0"}
                roughness={0.6}
              />
            </mesh>
            {/* Serving Window */}
            <mesh position={[-0.01, 0.048, 0.036]}>
              <boxGeometry args={[0.06, 0.026, 0.004]} />
              <meshBasicMaterial color="#ffe599" />
            </mesh>
            {/* Cab Windshield */}
            <mesh position={[0.042, 0.048, 0]}>
              <boxGeometry args={[0.034, 0.024, 0.062]} />
              <meshStandardMaterial color="#7dd3fc" roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.08, 0]} castShadow>
              <boxGeometry args={[0.125, 0.016, 0.08]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? "#ff9f43" : "#ff6b6b"}
                roughness={0.55}
              />
            </mesh>
            {[-0.036, 0.036].map((wx) => (
              <mesh
                key={wx}
                position={[wx, 0.014, 0.034]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <cylinderGeometry args={[0.014, 0.014, 0.01, 8]} />
                <meshStandardMaterial color="#2f3542" />
              </mesh>
            ))}
          </group>

          {/* Outdoor Seating: Bistro Table + Chairs + Parasol + Hanging Lanterns */}
          <group position={[0.06, 0.012, 0.08]}>
            <mesh position={[0, 0.03, 0]} castShadow>
              <cylinderGeometry args={[0.026, 0.026, 0.006, 10]} />
              <meshStandardMaterial color="#fff8e8" />
            </mesh>
            <mesh position={[0, 0.015, 0]}>
              <cylinderGeometry args={[0.005, 0.005, 0.03, 6]} />
              <meshStandardMaterial color="#6d4a30" />
            </mesh>
            {[-0.032, 0.032].map((cx) => (
              <mesh key={cx} position={[cx, 0.014, 0]} castShadow>
                <boxGeometry args={[0.016, 0.022, 0.016]} />
                <meshStandardMaterial
                  color={idx % 2 === 0 ? "#ff7eb6" : "#4ecdc4"}
                />
              </mesh>
            ))}
            <mesh position={[0, 0.045, 0]}>
              <cylinderGeometry args={[0.004, 0.004, 0.09, 6]} />
              <meshStandardMaterial color="#6d4a30" />
            </mesh>
            <mesh position={[0, 0.092, 0]} castShadow>
              <coneGeometry args={[0.056, 0.028, 8]} />
              <meshStandardMaterial color="#ff9f43" roughness={0.6} />
            </mesh>
          </group>
          {[-0.02, 0.04].map((lx) => (
            <mesh key={lx} position={[lx, 0.145, 0.055]}>
              <sphereGeometry args={[0.014, 8, 6]} />
              <meshBasicMaterial color="#ff5c5c" toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}

      {/* 3. ECOLOGICAL GARDEN (Corner 1) */}
      <group position={[gardenA[0], LAWN_TOP, gardenA[1]]}>
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <cylinderGeometry args={[0.26, 0.27, 0.02, 20]} />
          <meshStandardMaterial color="#a6db8b" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.022, 0.02]}>
          <cylinderGeometry args={[0.2, 0.2, 0.01, 20]} />
          <meshStandardMaterial color="#37b7c3" roughness={0.22} />
        </mesh>
        {/* Layered Rock Cliff + Waterfall + Foam */}
        <mesh position={[0, 0.095, -0.14]} castShadow>
          <dodecahedronGeometry args={[0.115, 0]} />
          <meshStandardMaterial color="#8d99a6" roughness={0.9} />
        </mesh>
        <mesh position={[-0.08, 0.06, -0.12]} castShadow>
          <dodecahedronGeometry args={[0.06, 0]} />
          <meshStandardMaterial color="#9aa5b1" roughness={0.9} />
        </mesh>
        <mesh position={[0.08, 0.06, -0.12]} castShadow>
          <dodecahedronGeometry args={[0.055, 0]} />
          <meshStandardMaterial color="#9aa5b1" roughness={0.9} />
        </mesh>
        <mesh ref={waterfallRef} position={[0, 0.075, -0.075]}>
          <boxGeometry args={[0.072, 0.11, 0.02]} />
          <meshBasicMaterial color="#8cf2ff" />
        </mesh>
        <mesh position={[0, 0.028, -0.068]}>
          <cylinderGeometry args={[0.055, 0.065, 0.01, 10]} />
          <meshBasicMaterial color="#e0fbff" />
        </mesh>
        {/* Detailed Arched Wooden Bridge with Handrails */}
        <group position={[0, 0.044, 0.045]}>
          <mesh castShadow>
            <boxGeometry args={[0.22, 0.016, 0.068]} />
            <meshStandardMaterial color="#c94b34" roughness={0.7} />
          </mesh>
          {[-0.03, 0.03].map((rz) => (
            <group key={rz} position={[0, 0.02, rz]}>
              <mesh>
                <boxGeometry args={[0.22, 0.008, 0.008]} />
                <meshStandardMaterial color="#e07a5f" />
              </mesh>
              {[-0.09, 0, 0.09].map((px) => (
                <mesh key={px} position={[px, -0.01, 0]}>
                  <boxGeometry args={[0.01, 0.024, 0.01]} />
                  <meshStandardMaterial color="#8c2a1f" />
                </mesh>
              ))}
            </group>
          ))}
        </group>
        {/* Lily Pads + Swimming Koi */}
        {[
          [-0.1, 0.12],
          [0.11, 0.1],
        ].map(([lx, lz]) => (
          <mesh key={`${lx}-${lz}`} position={[lx, 0.028, lz]}>
            <cylinderGeometry args={[0.022, 0.022, 0.004, 8]} />
            <meshStandardMaterial color="#4ca64f" />
          </mesh>
        ))}
        <group ref={koiRef} position={[0, 0.028, 0.03]}>
          <mesh position={[0.085, 0, 0]}>
            <boxGeometry args={[0.032, 0.01, 0.014]} />
            <meshStandardMaterial color="#ff7733" />
          </mesh>
          <mesh position={[-0.075, 0, 0.04]}>
            <boxGeometry args={[0.028, 0.01, 0.012]} />
            <meshStandardMaterial color="#fff8e8" />
          </mesh>
        </group>
      </group>

      {/* Fluffy Cherry Blossom Trees + Decorative Plants & Flowers */}
      <group position={[gardenB[0], LAWN_TOP, gardenB[1]]}>
        <group ref={swayTreesRef}>
          {[
            [-0.09, -0.05, "#ff9ec4", "#ffb8d4", 1.15],
            [0.09, -0.04, "#ffb3d1", "#ffd1e3", 1.05],
            [0.02, 0.08, "#58b368", "#74c67a", 0.95],
          ].map(([tx, tz, c1, c2, sc]) => (
            <group
              key={`${tx}-${tz}`}
              position={[tx as number, 0, tz as number]}
              scale={sc as number}
            >
              <mesh position={[0, 0.055, 0]} castShadow>
                <cylinderGeometry args={[0.012, 0.018, 0.11, 6]} />
                <meshStandardMaterial color="#7b5234" />
              </mesh>
              <mesh position={[0, 0.135, 0]} castShadow>
                <dodecahedronGeometry args={[0.062, 0]} />
                <meshStandardMaterial color={c1 as string} roughness={0.8} />
              </mesh>
              <mesh position={[0.032, 0.12, 0.02]} castShadow>
                <dodecahedronGeometry args={[0.042, 0]} />
                <meshStandardMaterial color={c2 as string} roughness={0.8} />
              </mesh>
              <mesh position={[-0.03, 0.125, -0.018]} castShadow>
                <dodecahedronGeometry args={[0.04, 0]} />
                <meshStandardMaterial color={c2 as string} roughness={0.8} />
              </mesh>
            </group>
          ))}
        </group>
        {/* Flower Planters */}
        {[
          [-0.09, 0.09, "#ffbe3b"],
          [0.09, 0.08, "#ff7eb6"],
          [-0.02, -0.1, "#44d4ff"],
        ].map(([fx, fz, fc]) => (
          <mesh
            key={`${fx}-${fz}`}
            position={[fx as number, 0.016, fz as number]}
          >
            <sphereGeometry args={[0.024, 6, 5]} />
            <meshStandardMaterial color={fc as string} />
          </mesh>
        ))}
      </group>

      {/* Detailed Aquarium Dome */}
      <group position={[gardenC[0], LAWN_TOP, gardenC[1]]}>
        <mesh position={[0, 0.016, 0]} castShadow>
          <cylinderGeometry args={[0.145, 0.155, 0.032, 16]} />
          <meshStandardMaterial color="#e0f7fa" />
        </mesh>
        <mesh position={[0, 0.07, 0]}>
          <sphereGeometry
            args={[0.11, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]}
          />
          <meshStandardMaterial
            color="#44e5ff"
            transparent
            opacity={0.76}
            roughness={0.15}
          />
        </mesh>
        <mesh position={[0, 0.034, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.11, 0.008, 6, 20]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <group ref={aquariumFishRef} position={[0, 0.068, 0]}>
          <mesh position={[0.045, 0, 0]}>
            <boxGeometry args={[0.036, 0.018, 0.016]} />
            <meshStandardMaterial color="#1d4ed8" />
          </mesh>
          <mesh position={[-0.04, 0.015, 0.02]}>
            <boxGeometry args={[0.024, 0.012, 0.012]} />
            <meshStandardMaterial color="#ff9f43" />
          </mesh>
        </group>
      </group>

      {/* Detailed Light Bridge */}
      <group position={[lightBridgePos[0], LAWN_TOP, lightBridgePos[1]]}>
        <mesh position={[0, 0.024, 0]} castShadow>
          <boxGeometry args={[0.24, 0.02, 0.085]} />
          <meshStandardMaterial color="#f5e6cf" />
        </mesh>
        {[-0.036, 0.036].map((bz) => (
          <mesh key={bz} position={[0, 0.035, bz]}>
            <torusGeometry args={[0.105, 0.01, 6, 18, Math.PI]} />
            <meshBasicMaterial color="#66e3ff" toneMapped={false} />
          </mesh>
        ))}
      </group>

      {/* 4. FESTIVAL PLAZA (Corner 2) */}
      <group position={[festA[0], LAWN_TOP, festA[1]]}>
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <cylinderGeometry args={[0.26, 0.27, 0.02, 20]} />
          <meshStandardMaterial color="#311b59" roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.032, 0]} castShadow>
          <boxGeometry args={[0.29, 0.036, 0.21]} />
          <meshStandardMaterial color="#4a2682" roughness={0.65} />
        </mesh>
        {/* Stage Truss Pillars + Overhead Lighting Rig */}
        {[-0.13, 0.13].map((tx) => (
          <mesh key={tx} position={[tx, 0.115, -0.08]} castShadow>
            <cylinderGeometry args={[0.01, 0.012, 0.16, 6]} />
            <meshStandardMaterial color="#cbd5e1" />
          </mesh>
        ))}
        <mesh position={[0, 0.195, -0.08]}>
          <boxGeometry args={[0.28, 0.016, 0.016]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
        {/* Animated Pulsing LED Screens */}
        <mesh position={[-0.075, 0.115, -0.065]}>
          <boxGeometry args={[0.11, 0.09, 0.016]} />
          <meshBasicMaterial
            ref={ledLeftRef}
            color="#44f5ff"
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0.075, 0.115, -0.065]}>
          <boxGeometry args={[0.11, 0.09, 0.016]} />
          <meshBasicMaterial
            ref={ledRightRef}
            color="#ff439b"
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 0.185, -0.05]}>
          <octahedronGeometry args={[0.036, 0]} />
          <meshBasicMaterial color="#ffca38" toneMapped={false} />
        </mesh>
        {/* Speaker Stacks */}
        {[-0.125, 0.125].map((sx) => (
          <mesh key={sx} position={[sx, 0.07, 0.04]} castShadow>
            <boxGeometry args={[0.038, 0.056, 0.038]} />
            <meshStandardMaterial color="#1e1b4b" />
          </mesh>
        ))}
      </group>

      <group position={[festB[0], LAWN_TOP, festB[1]]}>
        <group ref={festBalloonsRef} position={[0, 0.19, 0]}>
          {[-0.08, 0, 0.08].map((lx, i) => (
            <mesh key={lx} position={[lx, (i % 2) * 0.03, (i % 2) * 0.04]}>
              <sphereGeometry args={[0.026, 8, 6]} />
              <meshBasicMaterial
                color={BALLOON_COLORS[i % BALLOON_COLORS.length]}
                toneMapped={false}
              />
            </mesh>
          ))}
        </group>
        {[-0.08, 0, 0.08].map((lx, i) => (
          <mesh key={lx} position={[lx, 0.08, (i % 2) * 0.04]} castShadow>
            <cylinderGeometry args={[0.008, 0.01, 0.16, 6]} />
            <meshStandardMaterial color="#271448" />
          </mesh>
        ))}
      </group>

      {/* Detailed Pastel Tourism Castle */}
      <group position={[castlePos[0], LAWN_TOP, castlePos[1]]}>
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <cylinderGeometry args={[0.17, 0.18, 0.02, 16]} />
          <meshStandardMaterial color="#f5e6cf" />
        </mesh>
        <mesh position={[0, 0.07, 0]} castShadow>
          <boxGeometry args={[0.17, 0.12, 0.13]} />
          <meshStandardMaterial color="#ffe4f2" roughness={0.68} />
        </mesh>
        {/* Arched Castle Gate */}
        <mesh position={[0, 0.044, 0.067]}>
          <boxGeometry args={[0.044, 0.052, 0.006]} />
          <meshStandardMaterial color="#7b5234" />
        </mesh>
        {[
          [-0.08, -0.06],
          [0.08, -0.06],
          [-0.08, 0.06],
          [0.08, 0.06],
        ].map(([tx, tz]) => (
          <group key={`${tx}-${tz}`} position={[tx, 0, tz]}>
            <mesh position={[0, 0.095, 0]} castShadow>
              <cylinderGeometry args={[0.026, 0.028, 0.18, 8]} />
              <meshStandardMaterial color="#fff8e8" />
            </mesh>
            <mesh position={[0, 0.205, 0]} castShadow>
              <coneGeometry args={[0.036, 0.06, 8]} />
              <meshStandardMaterial color="#7c83fd" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.165, 0]} castShadow>
          <cylinderGeometry args={[0.036, 0.04, 0.07, 8]} />
          <meshStandardMaterial color="#fff8e8" />
        </mesh>
        <mesh position={[0, 0.23, 0]} castShadow>
          <coneGeometry args={[0.048, 0.075, 8]} />
          <meshStandardMaterial color="#ff7eb6" />
        </mesh>
      </group>

      {/* 5. LUXURY RESORT (Corner 3) */}
      <group position={[resortA[0], LAWN_TOP, resortA[1]]}>
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <cylinderGeometry args={[0.26, 0.27, 0.02, 20]} />
          <meshStandardMaterial color="#f5e6cf" roughness={0.85} />
        </mesh>
        {/* Detailed Boutique Pastel Mini Hotel */}
        <group position={[0, 0.02, -0.055]}>
          <mesh position={[0, 0.09, 0]} castShadow>
            <boxGeometry args={[0.24, 0.18, 0.14]} />
            <meshStandardMaterial
              color={night ? "#ffe4b5" : "#fff5e1"}
              roughness={0.75}
            />
          </mesh>
          {/* Glowing Window Grid */}
          {[-0.07, 0, 0.07].map((wx) =>
            [0.06, 0.12].map((wy) => (
              <mesh key={`${wx}-${wy}`} position={[wx, wy, 0.072]}>
                <boxGeometry args={[0.032, 0.026, 0.004]} />
                <meshBasicMaterial color={night ? "#ffd15c" : "#7dd3fc"} />
              </mesh>
            )),
          )}
          <mesh position={[0, 0.195, 0]} castShadow>
            <boxGeometry args={[0.26, 0.028, 0.16]} />
            <meshStandardMaterial color="#ff7a6b" roughness={0.65} />
          </mesh>
        </group>
        {/* Swimming Pool with Tiled Rim & Swim Ring */}
        <mesh position={[-0.03, 0.022, 0.095]} receiveShadow>
          <boxGeometry args={[0.19, 0.01, 0.105]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[-0.03, 0.026, 0.095]} receiveShadow>
          <boxGeometry args={[0.17, 0.01, 0.088]} />
          <meshStandardMaterial color="#44e5ff" roughness={0.2} />
        </mesh>
        <mesh position={[-0.05, 0.034, 0.095]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.018, 0.007, 6, 12]} />
          <meshStandardMaterial color="#ff7eb6" />
        </mesh>
        {/* Sun Loungers + Beach Umbrellas */}
        {[-0.08, -0.02].map((lx) => (
          <group key={lx} position={[lx, 0.026, 0.175]}>
            <mesh castShadow>
              <boxGeometry args={[0.036, 0.012, 0.056]} />
              <meshStandardMaterial color="#ffffff" />
            </mesh>
            <mesh position={[0, 0.012, -0.018]} rotation={[0.45, 0, 0]}>
              <boxGeometry args={[0.034, 0.01, 0.024]} />
              <meshStandardMaterial color="#ff7eb6" />
            </mesh>
          </group>
        ))}
        {/* Poolside Bar */}
        <group position={[0.145, 0.02, 0.095]}>
          <mesh position={[0, 0.026, 0]} castShadow>
            <boxGeometry args={[0.075, 0.052, 0.058]} />
            <meshStandardMaterial color="#d4a373" />
          </mesh>
          {[-0.018, 0.018].map((px) => (
            <mesh key={px} position={[px, 0.06, -0.02]}>
              <cylinderGeometry args={[0.005, 0.005, 0.05, 5]} />
              <meshStandardMaterial color="#7b5234" />
            </mesh>
          ))}
          <mesh position={[0, 0.088, 0]} castShadow>
            <coneGeometry args={[0.06, 0.036, 6]} />
            <meshStandardMaterial color="#ffd15c" />
          </mesh>
        </group>
      </group>

      {/* Swaying Palm Trees */}
      <group position={[resortB[0], LAWN_TOP, resortB[1]]}>
        <group ref={resortPalmsRef}>
          {[-0.08, 0.08].map((px) => (
            <group key={px} position={[px, 0, px * 0.4]}>
              <mesh position={[0, 0.09, 0]} castShadow>
                <cylinderGeometry args={[0.01, 0.016, 0.18, 6]} />
                <meshStandardMaterial color="#7b5234" />
              </mesh>
              {[0, 1, 2, 3, 4, 5].map((f) => {
                const fa = (f * Math.PI * 2) / 6;
                return (
                  <mesh
                    key={f}
                    position={[
                      Math.cos(fa) * 0.045,
                      0.175,
                      Math.sin(fa) * 0.045,
                    ]}
                    rotation={[Math.sin(fa) * 0.4, -fa, -0.35]}
                    castShadow
                  >
                    <boxGeometry args={[0.078, 0.008, 0.025]} />
                    <meshStandardMaterial color="#3bb259" roughness={0.75} />
                  </mesh>
                );
              })}
            </group>
          ))}
        </group>
      </group>

      {/* Detailed Miniature Volcano with Lava Crater & Animated Smoke */}
      <group position={[volcanoPos[0], LAWN_TOP, volcanoPos[1]]}>
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <cylinderGeometry args={[0.155, 0.165, 0.02, 14]} />
          <meshStandardMaterial color="#a6db8b" />
        </mesh>
        <mesh position={[0, 0.085, 0]} castShadow>
          <coneGeometry args={[0.135, 0.15, 12]} />
          <meshStandardMaterial color="#8d6e63" roughness={0.9} />
        </mesh>
        <mesh ref={lavaRef} position={[0, 0.155, 0]}>
          <cylinderGeometry args={[0.036, 0.044, 0.02, 10]} />
          <meshBasicMaterial color="#ff5722" toneMapped={false} />
        </mesh>
        <mesh ref={smokeRef} position={[0, 0.19, 0]}>
          <sphereGeometry args={[0.024, 8, 6]} />
          <meshStandardMaterial color="#f1f5f9" transparent opacity={0.7} />
        </mesh>
      </group>

      {/* ADDITIONAL LANDMARKS ON SIDES 2 & 3 */}
      {/* Detailed Shopping Mall */}
      <group position={[mallPos[0], LAWN_TOP, mallPos[1]]}>
        <mesh position={[0, 0.065, 0]} castShadow>
          <boxGeometry args={[0.25, 0.13, 0.17]} />
          <meshStandardMaterial color="#fff0f5" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.142, 0]} castShadow>
          <boxGeometry args={[0.27, 0.024, 0.19]} />
          <meshStandardMaterial color="#66e3ff" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.165, 0]}>
          <sphereGeometry
            args={[0.065, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]}
          />
          <meshStandardMaterial color="#a5f3fc" transparent opacity={0.8} />
        </mesh>
        <mesh position={[0, 0.04, 0.087]}>
          <boxGeometry args={[0.12, 0.056, 0.006]} />
          <meshBasicMaterial color="#fef08a" />
        </mesh>
        <mesh position={[0, 0.105, 0.088]}>
          <boxGeometry args={[0.14, 0.03, 0.008]} />
          <meshBasicMaterial color="#ff7eb6" toneMapped={false} />
        </mesh>
      </group>

      {/* Detailed Children's Playground (Slide + Swing Set + Seesaw) */}
      <group position={[playgroundPos[0], LAWN_TOP, playgroundPos[1]]}>
        <mesh position={[0, 0.008, 0]} receiveShadow>
          <boxGeometry args={[0.24, 0.014, 0.18]} />
          <meshStandardMaterial color="#a8e6cf" />
        </mesh>
        {/* Slide + Ladder */}
        <mesh position={[-0.065, 0.055, 0]} castShadow>
          <boxGeometry args={[0.03, 0.09, 0.038]} />
          <meshStandardMaterial color="#ffd15c" />
        </mesh>
        <mesh position={[-0.02, 0.05, 0]} rotation={[0, 0, -0.58]} castShadow>
          <boxGeometry args={[0.1, 0.016, 0.038]} />
          <meshStandardMaterial color="#ff8b94" />
        </mesh>
        {/* Swing Set */}
        {[0.03, 0.1].map((sx) => (
          <mesh key={sx} position={[sx, 0.045, 0]} castShadow>
            <cylinderGeometry args={[0.006, 0.008, 0.085, 6]} />
            <meshStandardMaterial color="#66e3ff" />
          </mesh>
        ))}
        <mesh position={[0.065, 0.088, 0]} castShadow>
          <boxGeometry args={[0.085, 0.01, 0.012]} />
          <meshStandardMaterial color="#ffd15c" />
        </mesh>
      </group>

      {/* Detailed Observation Tower */}
      <group position={[towerPos[0], LAWN_TOP, towerPos[1]]}>
        <mesh position={[0, 0.025, 0]} castShadow>
          <cylinderGeometry args={[0.065, 0.075, 0.045, 12]} />
          <meshStandardMaterial color="#ffe0ec" />
        </mesh>
        <mesh position={[0, 0.16, 0]} castShadow>
          <cylinderGeometry args={[0.022, 0.044, 0.28, 12]} />
          <meshStandardMaterial color="#f8f9fa" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.255, 0]} castShadow>
          <cylinderGeometry args={[0.076, 0.054, 0.048, 14]} />
          <meshStandardMaterial color="#66e3ff" roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.285, 0]} castShadow>
          <cylinderGeometry args={[0.055, 0.076, 0.02, 14]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0, 0.33, 0]}>
          <sphereGeometry args={[0.022, 8, 8]} />
          <meshBasicMaterial
            ref={towerBeaconRef}
            color="#ff5c93"
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Detailed Mini Cable Car */}
      <group position={[cablePos[0], LAWN_TOP, cablePos[1]]}>
        {[-0.13, 0.13].map((px) => (
          <group key={px} position={[px, 0, 0]}>
            <mesh position={[0, 0.1, 0]} castShadow>
              <cylinderGeometry args={[0.014, 0.02, 0.2, 6]} />
              <meshStandardMaterial color="#7c83fd" />
            </mesh>
            <mesh position={[0, 0.195, 0]}>
              <boxGeometry args={[0.022, 0.014, 0.04]} />
              <meshStandardMaterial color="#ffd15c" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.195, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.004, 0.004, 0.26, 6]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        <group ref={cableCarRef} position={[0, 0.155, 0]}>
          <mesh position={[0, 0.028, 0]}>
            <cylinderGeometry args={[0.003, 0.003, 0.025, 4]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
          <mesh castShadow>
            <boxGeometry args={[0.056, 0.044, 0.044]} />
            <meshStandardMaterial color="#ff7eb6" />
          </mesh>
          <mesh position={[0, 0.004, 0.023]}>
            <boxGeometry args={[0.036, 0.02, 0.002]} />
            <meshBasicMaterial color="#bae6fd" />
          </mesh>
        </group>
      </group>

      {/* Dynamic Festival Fireworks */}
      <instancedMesh ref={fireworksRef} args={[undefined, undefined, 24]}>
        <octahedronGeometry args={[0.022, 0]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      {/* Flying Birds */}
      <instancedMesh ref={birdsRef} args={[undefined, undefined, 6]}>
        <boxGeometry args={[0.048, 0.008, 0.02]} />
        <meshStandardMaterial color="#ffffff" roughness={0.6} />
      </instancedMesh>
    </group>
  );
}
