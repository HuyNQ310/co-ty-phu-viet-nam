import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { LAWN_TOP } from "./board-layout.js";
import { avenuePoint, lawnPoint } from "./town-layout.js";

const BALLOON_COLORS = ["#ff7eb6", "#66e3ff", "#ffd15c", "#8be89e"];
const FIREWORK_COLORS = ["#ff5c93", "#ffd15c", "#44f5ff", "#a78bfa", "#ff8c42"];

/**
 * Polytour Dream City: 5-zone miniature tourism city inside the Vietnam board
 * (Amusement Park, Food Street, Ecological Garden, Festival Plaza, Luxury Resort)
 * plus 9 tourism landmarks and subtle environmental animations.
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
  const balloonsRef = useRef<THREE.Group>(null);
  const festBalloonsRef = useRef<THREE.Group>(null);
  const waterfallRef = useRef<THREE.Mesh>(null);
  const koiRef = useRef<THREE.Group>(null);
  const swayTreesRef = useRef<THREE.Group>(null);
  const resortPalmsRef = useRef<THREE.Group>(null);
  const cableCarRef = useRef<THREE.Group>(null);
  const lavaRef = useRef<THREE.Mesh>(null);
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
      for (let i = 0; i < 12; i++) {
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
        Math.cos(a) * 0.14,
        0.068 + Math.sin(a * 2) * 0.015,
        Math.sin(a) * 0.09,
      );
      trainRef.current.rotation.y = -a;
    }
    if (fountainRef.current) {
      const s = 0.85 + Math.sin(t * 4.2) * 0.2;
      fountainRef.current.scale.set(1, s, 1);
    }
    if (balloonsRef.current) {
      balloonsRef.current.position.y = 0.2 + Math.sin(t * 1.8) * 0.02;
      balloonsRef.current.rotation.z = Math.sin(t * 1.2) * 0.08;
    }
    if (festBalloonsRef.current) {
      festBalloonsRef.current.position.y = 0.18 + Math.cos(t * 1.6) * 0.018;
    }
    if (waterfallRef.current) {
      waterfallRef.current.scale.x = 0.92 + Math.sin(t * 6) * 0.08;
    }
    if (koiRef.current) koiRef.current.rotation.y = t * 0.65;
    if (swayTreesRef.current) {
      swayTreesRef.current.rotation.z = Math.sin(t * 1.1) * 0.04;
    }
    if (resortPalmsRef.current) {
      resortPalmsRef.current.rotation.z = Math.sin(t * 1.3 + 0.8) * 0.045;
    }
    if (cableCarRef.current) {
      cableCarRef.current.position.x = Math.sin(t * 0.85) * 0.11;
    }
    if (lavaRef.current) {
      const pulse = 0.9 + Math.sin(t * 3.2) * 0.15;
      lavaRef.current.scale.set(pulse, 1, pulse);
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
          LAWN_TOP + 0.68 + Math.sin(t * 2.8 + i) * 0.05,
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
      const spread = 0.04 + burstPhase * 0.22;
      const fade = Math.max(0.01, 1 - burstPhase);
      for (let i = 0; i < 12; i++) {
        const phi = (i / 12) * Math.PI * 2;
        const elev = (i % 3) * 0.05;
        dummy.position.set(
          festA[0] + Math.cos(phi) * spread,
          LAWN_TOP + 0.32 + Math.sin(burstPhase * Math.PI) * 0.14 + elev,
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
      {/* 1. AMUSEMENT PARK (Corner 0): Giant Ferris Wheel, Entrance Arch, Coaster & Tourist Train, Fountain, Carousel */}
      <group position={[amuseA[0], LAWN_TOP, amuseA[1]]}>
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <cylinderGeometry args={[0.25, 0.26, 0.02, 16]} />
          <meshStandardMaterial color="#f5e6cf" roughness={0.85} />
        </mesh>
        {/* Amusement Park Entrance Arch */}
        <group position={[0.02, 0.02, 0.16]}>
          {[-0.08, 0.08].map((px) => (
            <mesh key={px} position={[px, 0.05, 0]} castShadow>
              <cylinderGeometry args={[0.014, 0.016, 0.1, 6]} />
              <meshStandardMaterial color="#ff7eb6" />
            </mesh>
          ))}
          <mesh position={[0, 0.11, 0]} castShadow>
            <boxGeometry args={[0.2, 0.032, 0.03]} />
            <meshStandardMaterial color="#ffd15c" />
          </mesh>
        </group>
        {/* Giant Pastel Ferris Wheel */}
        <group position={[-0.05, 0.02, -0.02]}>
          {[-0.04, 0.04].map((pz) => (
            <mesh key={pz} position={[0, 0.15, pz]} castShadow>
              <cylinderGeometry args={[0.01, 0.016, 0.3, 6]} />
              <meshStandardMaterial color="#ff7eb6" roughness={0.6} />
            </mesh>
          ))}
          <group ref={wheelRef} position={[0, 0.28, 0]}>
            <mesh>
              <torusGeometry args={[0.15, 0.012, 8, 24]} />
              <meshStandardMaterial color="#ffd15c" roughness={0.5} />
            </mesh>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((slot) => {
              const c = BALLOON_COLORS[slot % BALLOON_COLORS.length];
              const a = (slot / 8) * Math.PI * 2;
              return (
                <mesh
                  key={`gondola-${slot}`}
                  position={[Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0]}
                  castShadow
                >
                  <boxGeometry args={[0.036, 0.038, 0.036]} />
                  <meshStandardMaterial color={c} roughness={0.55} />
                </mesh>
              );
            })}
          </group>
        </group>
        {/* Floating Balloons */}
        <group ref={balloonsRef} position={[0.14, 0.2, 0.06]}>
          {BALLOON_COLORS.map((c, i) => (
            <mesh
              key={c}
              position={[
                Math.cos(i * 1.6) * 0.032,
                (i % 2) * 0.03,
                Math.sin(i * 1.6) * 0.032,
              ]}
              castShadow
            >
              <sphereGeometry args={[0.025, 10, 8]} />
              <meshStandardMaterial color={c} roughness={0.4} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Mini Roller Coaster + Moving Tourist Train + Animated Fountain */}
      <group position={[amuseB[0], LAWN_TOP, amuseB[1]]}>
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <cylinderGeometry args={[0.24, 0.25, 0.02, 16]} />
          <meshStandardMaterial color="#e8f5e9" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.055, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.13, 0.012, 6, 20]} />
          <meshStandardMaterial color="#ff85a1" roughness={0.5} />
        </mesh>
        <group ref={trainRef} position={[0.14, 0.068, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.055, 0.032, 0.032]} />
            <meshStandardMaterial color="#44d4ff" roughness={0.45} />
          </mesh>
          <mesh position={[-0.045, 0, 0]} castShadow>
            <boxGeometry args={[0.04, 0.026, 0.028]} />
            <meshStandardMaterial color="#ffd15c" roughness={0.45} />
          </mesh>
          <mesh position={[-0.085, 0, 0]} castShadow>
            <boxGeometry args={[0.036, 0.024, 0.026]} />
            <meshStandardMaterial color="#8be89e" roughness={0.45} />
          </mesh>
        </group>
        <mesh position={[0, 0.024, 0]} castShadow>
          <cylinderGeometry args={[0.068, 0.078, 0.024, 12]} />
          <meshStandardMaterial color="#fff8e8" roughness={0.7} />
        </mesh>
        <mesh ref={fountainRef} position={[0, 0.065, 0]}>
          <coneGeometry args={[0.032, 0.075, 8]} />
          <meshStandardMaterial
            color="#66e3ff"
            transparent
            opacity={0.84}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Colorful Carousel Attraction */}
      <group position={[amuseC[0], LAWN_TOP, amuseC[1]]}>
        <mesh position={[0, 0.012, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.15, 0.024, 12]} />
          <meshStandardMaterial color="#ffe0ec" />
        </mesh>
        <group ref={carouselRef}>
          <mesh position={[0, 0.08, 0]} castShadow>
            <cylinderGeometry args={[0.02, 0.02, 0.12, 8]} />
            <meshStandardMaterial color="#ffd15c" />
          </mesh>
          {[0, 1, 2, 3].map((i) => {
            const a = (i * Math.PI) / 2;
            return (
              <mesh
                key={i}
                position={[Math.cos(a) * 0.08, 0.055, Math.sin(a) * 0.08]}
                castShadow
              >
                <boxGeometry args={[0.03, 0.036, 0.03]} />
                <meshStandardMaterial color={BALLOON_COLORS[i]} />
              </mesh>
            );
          })}
          <mesh position={[0, 0.145, 0]} castShadow>
            <coneGeometry args={[0.14, 0.06, 12]} />
            <meshStandardMaterial color="#ff7eb6" />
          </mesh>
        </group>
      </group>

      {/* 2. FOOD STREET (Sides 0 & 1): Food Trucks, Bubble Tea Shops, Cafes & Restaurants, Outdoor Seating, Lanterns & Neon */}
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
          {/* Bubble Tea Shop / Cafe & Restaurant */}
          <mesh position={[-0.08, 0.055, 0]} castShadow>
            <boxGeometry args={[0.14, 0.11, 0.12]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? "#ffe0ec" : "#dff7f5"}
              roughness={0.7}
            />
          </mesh>
          <mesh position={[-0.08, 0.12, 0]} castShadow>
            <boxGeometry args={[0.16, 0.022, 0.14]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? "#ff7eb6" : "#4ecdc4"}
              roughness={0.55}
            />
          </mesh>
          {/* Giant Boba / Neon Sign */}
          <mesh position={[-0.08, 0.165, 0.02]}>
            <cylinderGeometry args={[0.028, 0.022, 0.055, 10]} />
            <meshBasicMaterial
              ref={idx === 0 ? bobaLedRef : idx === 2 ? foodNeonRef : undefined}
              color={idx % 2 === 0 ? "#ff7eb6" : "#66e3ff"}
              toneMapped={false}
            />
          </mesh>
          {/* Colorful Food Truck */}
          <group position={[0.11, 0, 0]}>
            <mesh position={[0, 0.042, 0]} castShadow>
              <boxGeometry args={[0.11, 0.062, 0.068]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? "#fff3b0" : "#ffd6e0"}
                roughness={0.6}
              />
            </mesh>
            <mesh position={[0, 0.082, 0]} castShadow>
              <boxGeometry args={[0.125, 0.018, 0.082]} />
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
          {/* Outdoor Seating Umbrella + Lanterns */}
          <mesh position={[0.06, 0.095, 0.09]} castShadow>
            <coneGeometry args={[0.055, 0.03, 8]} />
            <meshStandardMaterial color="#ff9f43" roughness={0.6} />
          </mesh>
          <mesh position={[0.06, 0.045, 0.09]}>
            <cylinderGeometry args={[0.005, 0.005, 0.09, 6]} />
            <meshStandardMaterial color="#6d4a30" />
          </mesh>
          <mesh position={[-0.01, 0.14, 0.06]}>
            <sphereGeometry args={[0.016, 8, 6]} />
            <meshBasicMaterial color="#ff5c5c" toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* 3. ECOLOGICAL GARDEN (Corner 1): Koi Pond, Wooden Bridge, Waterfall, Cherry Blossoms, Aquarium, Light Bridge */}
      <group position={[gardenA[0], LAWN_TOP, gardenA[1]]}>
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <cylinderGeometry args={[0.25, 0.26, 0.02, 16]} />
          <meshStandardMaterial color="#a6db8b" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.022, 0.02]}>
          <cylinderGeometry args={[0.19, 0.19, 0.01, 16]} />
          <meshStandardMaterial color="#37b7c3" roughness={0.22} />
        </mesh>
        <mesh position={[0, 0.095, -0.14]} castShadow>
          <dodecahedronGeometry args={[0.11, 0]} />
          <meshStandardMaterial color="#8d99a6" roughness={0.9} />
        </mesh>
        <mesh ref={waterfallRef} position={[0, 0.075, -0.075]}>
          <boxGeometry args={[0.07, 0.11, 0.02]} />
          <meshBasicMaterial color="#8cf2ff" />
        </mesh>
        {/* Wooden Bridge */}
        <mesh position={[0, 0.042, 0.04]} castShadow>
          <boxGeometry args={[0.22, 0.016, 0.065]} />
          <meshStandardMaterial color="#c94b34" roughness={0.7} />
        </mesh>
        {/* Koi Fish */}
        <group ref={koiRef} position={[0, 0.028, 0.03]}>
          <mesh position={[0.08, 0, 0]}>
            <boxGeometry args={[0.032, 0.01, 0.014]} />
            <meshStandardMaterial color="#ff7733" />
          </mesh>
          <mesh position={[-0.07, 0, 0.04]}>
            <boxGeometry args={[0.028, 0.01, 0.012]} />
            <meshStandardMaterial color="#fff8e8" />
          </mesh>
        </group>
      </group>

      {/* Cherry Blossom Trees & Decorative Plants */}
      <group position={[gardenB[0], LAWN_TOP, gardenB[1]]}>
        <group ref={swayTreesRef}>
          {[
            [-0.09, -0.05, "#ff9ec4", 1.18],
            [0.09, -0.04, "#ffb3d1", 1.05],
            [0.02, 0.08, "#58b368", 0.95],
          ].map(([tx, tz, c, sc]) => (
            <group
              key={`${tx}-${tz}`}
              position={[tx as number, 0, tz as number]}
              scale={sc as number}
            >
              <mesh position={[0, 0.055, 0]} castShadow>
                <cylinderGeometry args={[0.012, 0.016, 0.11, 6]} />
                <meshStandardMaterial color="#7b5234" />
              </mesh>
              <mesh position={[0, 0.135, 0]} castShadow>
                <dodecahedronGeometry args={[0.068, 0]} />
                <meshStandardMaterial color={c as string} roughness={0.8} />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* Landmark: Aquarium Dome */}
      <group position={[gardenC[0], LAWN_TOP, gardenC[1]]}>
        <mesh position={[0, 0.016, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.15, 0.032, 14]} />
          <meshStandardMaterial color="#e0f7fa" />
        </mesh>
        <mesh position={[0, 0.07, 0]}>
          <sphereGeometry
            args={[0.105, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]}
          />
          <meshStandardMaterial
            color="#44e5ff"
            transparent
            opacity={0.78}
            roughness={0.15}
          />
        </mesh>
        <mesh position={[0, 0.065, 0]}>
          <boxGeometry args={[0.045, 0.022, 0.022]} />
          <meshStandardMaterial color="#3b82f6" />
        </mesh>
      </group>

      {/* Landmark: Light Bridge */}
      <group position={[lightBridgePos[0], LAWN_TOP, lightBridgePos[1]]}>
        <mesh position={[0, 0.025, 0]} castShadow>
          <boxGeometry args={[0.24, 0.02, 0.08]} />
          <meshStandardMaterial color="#f5e6cf" />
        </mesh>
        <mesh position={[0, 0.055, 0]} rotation={[0, 0, 0]}>
          <torusGeometry args={[0.1, 0.012, 6, 16, Math.PI]} />
          <meshBasicMaterial color="#66e3ff" toneMapped={false} />
        </mesh>
      </group>

      {/* 4. FESTIVAL PLAZA (Corner 2): Concert Stage, LED Screens, Balloons, Dynamic Fireworks, Tourism Castle */}
      <group position={[festA[0], LAWN_TOP, festA[1]]}>
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <cylinderGeometry args={[0.25, 0.26, 0.02, 16]} />
          <meshStandardMaterial color="#311b59" roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.032, 0]} castShadow>
          <boxGeometry args={[0.28, 0.036, 0.2]} />
          <meshStandardMaterial color="#4a2682" roughness={0.65} />
        </mesh>
        <mesh position={[-0.075, 0.115, -0.06]}>
          <boxGeometry args={[0.11, 0.09, 0.016]} />
          <meshBasicMaterial
            ref={ledLeftRef}
            color="#44f5ff"
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0.075, 0.115, -0.06]}>
          <boxGeometry args={[0.11, 0.09, 0.016]} />
          <meshBasicMaterial
            ref={ledRightRef}
            color="#ff439b"
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 0.18, -0.05]}>
          <octahedronGeometry args={[0.036, 0]} />
          <meshBasicMaterial color="#ffca38" toneMapped={false} />
        </mesh>
      </group>

      <group position={[festB[0], LAWN_TOP, festB[1]]}>
        <group ref={festBalloonsRef} position={[0, 0.18, 0]}>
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

      {/* Landmark: Pastel Tourism Castle */}
      <group position={[castlePos[0], LAWN_TOP, castlePos[1]]}>
        <mesh position={[0, 0.065, 0]} castShadow>
          <boxGeometry args={[0.18, 0.13, 0.14]} />
          <meshStandardMaterial color="#ffe4f2" roughness={0.7} />
        </mesh>
        {[
          [-0.08, -0.06],
          [0.08, -0.06],
          [-0.08, 0.06],
          [0.08, 0.06],
        ].map(([tx, tz]) => (
          <group key={`${tx}-${tz}`} position={[tx, 0, tz]}>
            <mesh position={[0, 0.09, 0]} castShadow>
              <cylinderGeometry args={[0.026, 0.028, 0.18, 8]} />
              <meshStandardMaterial color="#fff8e8" />
            </mesh>
            <mesh position={[0, 0.2, 0]} castShadow>
              <coneGeometry args={[0.036, 0.06, 8]} />
              <meshStandardMaterial color="#7c83fd" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.17, 0]} castShadow>
          <coneGeometry args={[0.05, 0.09, 8]} />
          <meshStandardMaterial color="#ff7eb6" />
        </mesh>
      </group>

      {/* 5. LUXURY RESORT (Corner 3): Mini Hotel, Swimming Pool, Sun Loungers, Poolside Bar, Palm Trees, Volcano */}
      <group position={[resortA[0], LAWN_TOP, resortA[1]]}>
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <cylinderGeometry args={[0.25, 0.26, 0.02, 16]} />
          <meshStandardMaterial color="#f5e6cf" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.11, -0.05]} castShadow>
          <boxGeometry args={[0.24, 0.19, 0.14]} />
          <meshStandardMaterial
            color={night ? "#ffe4b5" : "#fff5e1"}
            roughness={0.75}
          />
        </mesh>
        <mesh position={[0, 0.22, -0.05]} castShadow>
          <boxGeometry args={[0.26, 0.03, 0.16]} />
          <meshStandardMaterial color="#ff7a6b" roughness={0.65} />
        </mesh>
        <mesh position={[-0.02, 0.024, 0.09]} receiveShadow>
          <boxGeometry args={[0.18, 0.012, 0.09]} />
          <meshStandardMaterial color="#44e5ff" roughness={0.2} />
        </mesh>
        {/* Sun Loungers */}
        {[-0.07, -0.01].map((lx) => (
          <mesh key={lx} position={[lx, 0.028, 0.16]} castShadow>
            <boxGeometry args={[0.038, 0.014, 0.055]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
        ))}
        {/* Poolside Bar */}
        <group position={[0.14, 0.02, 0.09]}>
          <mesh position={[0, 0.026, 0]} castShadow>
            <boxGeometry args={[0.07, 0.052, 0.055]} />
            <meshStandardMaterial color="#d4a373" />
          </mesh>
          <mesh position={[0, 0.072, 0]} castShadow>
            <coneGeometry args={[0.055, 0.034, 6]} />
            <meshStandardMaterial color="#ffd15c" />
          </mesh>
        </group>
      </group>

      {/* Resort Swaying Palm Trees */}
      <group position={[resortB[0], LAWN_TOP, resortB[1]]}>
        <group ref={resortPalmsRef}>
          {[-0.08, 0.08].map((px) => (
            <group key={px} position={[px, 0, px * 0.4]}>
              <mesh position={[0, 0.09, 0]} castShadow>
                <cylinderGeometry args={[0.01, 0.016, 0.18, 6]} />
                <meshStandardMaterial color="#7b5234" />
              </mesh>
              {[0, 1, 2, 3, 4].map((f) => {
                const fa = (f * Math.PI * 2) / 5;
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
                    <boxGeometry args={[0.075, 0.008, 0.025]} />
                    <meshStandardMaterial color="#3bb259" roughness={0.75} />
                  </mesh>
                );
              })}
            </group>
          ))}
        </group>
      </group>

      {/* Landmark: Decorative Miniature Volcano */}
      <group position={[volcanoPos[0], LAWN_TOP, volcanoPos[1]]}>
        <mesh position={[0, 0.08, 0]} castShadow>
          <coneGeometry args={[0.14, 0.16, 10]} />
          <meshStandardMaterial color="#8d6e63" roughness={0.9} />
        </mesh>
        <mesh ref={lavaRef} position={[0, 0.155, 0]}>
          <cylinderGeometry args={[0.036, 0.042, 0.02, 10]} />
          <meshBasicMaterial color="#ff5722" toneMapped={false} />
        </mesh>
      </group>

      {/* ADDITIONAL LANDMARKS ON SIDES 2 & 3 */}
      {/* Shopping Mall */}
      <group position={[mallPos[0], LAWN_TOP, mallPos[1]]}>
        <mesh position={[0, 0.065, 0]} castShadow>
          <boxGeometry args={[0.24, 0.13, 0.16]} />
          <meshStandardMaterial color="#fff0f5" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.14, 0]} castShadow>
          <boxGeometry args={[0.26, 0.024, 0.18]} />
          <meshStandardMaterial color="#66e3ff" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.1, 0.085]}>
          <boxGeometry args={[0.12, 0.032, 0.01]} />
          <meshBasicMaterial color="#ff7eb6" toneMapped={false} />
        </mesh>
      </group>

      {/* Children's Playground */}
      <group position={[playgroundPos[0], LAWN_TOP, playgroundPos[1]]}>
        <mesh position={[0, 0.008, 0]} receiveShadow>
          <boxGeometry args={[0.22, 0.014, 0.16]} />
          <meshStandardMaterial color="#a8e6cf" />
        </mesh>
        {/* Colorful Slide */}
        <mesh position={[-0.05, 0.05, 0]} rotation={[0, 0, -0.55]} castShadow>
          <boxGeometry args={[0.1, 0.016, 0.038]} />
          <meshStandardMaterial color="#ff8b94" />
        </mesh>
        {/* Swing Frame */}
        <mesh position={[0.06, 0.06, 0]} castShadow>
          <boxGeometry args={[0.09, 0.012, 0.012]} />
          <meshStandardMaterial color="#ffd15c" />
        </mesh>
      </group>

      {/* Observation Tower */}
      <group position={[towerPos[0], LAWN_TOP, towerPos[1]]}>
        <mesh position={[0, 0.15, 0]} castShadow>
          <cylinderGeometry args={[0.022, 0.044, 0.3, 10]} />
          <meshStandardMaterial color="#f8f9fa" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.25, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.05, 0.045, 12]} />
          <meshStandardMaterial color="#66e3ff" roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.32, 0]}>
          <sphereGeometry args={[0.022, 8, 8]} />
          <meshBasicMaterial
            ref={towerBeaconRef}
            color="#ff5c93"
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Mini Cable Car */}
      <group position={[cablePos[0], LAWN_TOP, cablePos[1]]}>
        {[-0.13, 0.13].map((px) => (
          <mesh key={px} position={[px, 0.1, 0]} castShadow>
            <cylinderGeometry args={[0.012, 0.016, 0.2, 6]} />
            <meshStandardMaterial color="#7c83fd" />
          </mesh>
        ))}
        <mesh position={[0, 0.19, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.004, 0.004, 0.26, 6]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        <group ref={cableCarRef} position={[0, 0.155, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.05, 0.042, 0.042]} />
            <meshStandardMaterial color="#ff7eb6" />
          </mesh>
        </group>
      </group>

      {/* Dynamic Festival Fireworks */}
      <instancedMesh ref={fireworksRef} args={[undefined, undefined, 12]}>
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
