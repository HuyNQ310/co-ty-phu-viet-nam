import { useFrame } from "@react-three/fiber";
import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { LAWN_TOP } from "./board-layout.js";
import { batchCity } from "./city-batches.js";
import { DYNAMIC } from "./StaticBatch.js";
import { avenuePoint, lawnPoint } from "./town-layout.js";

const BALLOON_COLORS = ["#ff7eb6", "#66e3ff", "#ffd15c", "#8be89e"];
const FIREWORK_COLORS = ["#ff5c93", "#ffd15c", "#44f5ff", "#a78bfa", "#ff8c42"];
const FLOWER_BUSH_COLORS = [
  "#ff85a1",
  "#ffd15c",
  "#a78bfa",
  "#66e3ff",
  "#ff9ec4",
  "#8be89e",
];

/**
 * Polytour Dream City: ultra-detailed, pastel-vibrant 5-zone miniature tourism city
 * inside the Vietnam board with cohesive zone plazas, instanced flower borders,
 * glowing street lamps, 9 landmarks, and subtle environmental animations.
 */
export const TourismCity = memo(function TourismCity({
  animated,
  night,
}: {
  animated: boolean;
  night: boolean;
}) {
  const root = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    if (root.current) return batchCity(root.current);
  });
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
  const cableCarARef = useRef<THREE.Group>(null);
  const cableCarBRef = useRef<THREE.Group>(null);
  const lavaRef = useRef<THREE.Mesh>(null);
  const smokeRef = useRef<THREE.Mesh>(null);
  const ledLeftRef = useRef<THREE.MeshBasicMaterial>(null);
  const ledRightRef = useRef<THREE.MeshBasicMaterial>(null);
  const bobaLedRef = useRef<THREE.MeshBasicMaterial>(null);
  const foodNeonRef = useRef<THREE.MeshBasicMaterial>(null);
  const towerBeaconRef = useRef<THREE.MeshBasicMaterial>(null);
  const birdsRef = useRef<THREE.InstancedMesh>(null);
  const fireworksRef = useRef<THREE.InstancedMesh>(null);
  const flowerBushesRef = useRef<THREE.InstancedMesh>(null);
  const lampPostsRef = useRef<THREE.InstancedMesh>(null);
  const lampBulbsRef = useRef<THREE.InstancedMesh>(null);
  const sakuraPetalsRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const [amuseA, amuseB, amuseC] = useMemo(
    () => [
      avenuePoint(0, 2.56, -0.58),
      avenuePoint(0, 2.52, 0.58),
      avenuePoint(0, 2.02, 0.56),
    ],
    [],
  );
  const [gardenA, gardenB, gardenC, lightBridgePos] = useMemo(
    () => [
      avenuePoint(1, 2.56, -0.58),
      avenuePoint(1, 2.52, 0.58),
      avenuePoint(1, 2.02, 0.56),
      avenuePoint(1, 2.02, -0.56),
    ],
    [],
  );
  const [festA, festB, castlePos] = useMemo(
    () => [
      avenuePoint(2, 2.56, -0.58),
      avenuePoint(2, 2.52, 0.58),
      avenuePoint(2, 2.02, 0.56),
    ],
    [],
  );
  const [resortA, resortB, volcanoPos] = useMemo(
    () => [
      avenuePoint(3, 2.56, -0.58),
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

  // Precomputed positions for instanced flower bushes, street lamps, and sakura petals.
  const flowerSpots = useMemo(() => {
    const spots: [number, number, number][] = [];
    // Roundabout flower ring (skipping the 4 diagonal avenues).
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + 0.13;
      const mod = ((a % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
      if (Math.abs(mod - Math.PI / 4) < 0.14) continue;
      spots.push([Math.cos(a) * 1.7, Math.sin(a) * 1.7, 1.0]);
    }
    // Promenade flowerbeds along all 4 sides.
    for (let side = 0; side < 4; side++) {
      for (const along of [-1.75, -0.42, 0.42, 1.75]) {
        const [x, z] = lawnPoint(side, along, 0.18);
        spots.push([x, z, 0.95]);
      }
    }
    return spots;
  }, []);

  const lampSpots = useMemo(() => {
    const spots: (readonly [number, number])[] = [];
    for (let side = 0; side < 4; side++) {
      for (const along of [-1.52, 0, 1.52]) {
        spots.push(lawnPoint(side, along, 0.2));
      }
    }
    for (let corner = 0; corner < 4; corner++) {
      spots.push(avenuePoint(corner, 1.88, -0.32));
    }
    return spots;
  }, []);

  const petalSpots = useMemo(() => {
    const spots: [number, number, number][] = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = 0.08 + ((i * 37) % 10) * 0.015;
      spots.push([
        gardenB[0] + Math.cos(a) * r,
        gardenB[1] + Math.sin(a) * r,
        a,
      ]);
    }
    return spots;
  }, [gardenB]);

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
      for (let i = 0; i < 32; i++) {
        col.set(FIREWORK_COLORS[i % FIREWORK_COLORS.length]);
        fwMesh.setColorAt(i, col);
      }
      if (fwMesh.instanceColor) fwMesh.instanceColor.needsUpdate = true;
    }
    const flowerMesh = flowerBushesRef.current;
    if (flowerMesh) {
      const col = new THREE.Color();
      for (let i = 0; i < flowerSpots.length; i++) {
        const [x, z, sc] = flowerSpots[i];
        dummy.position.set(x, LAWN_TOP + 0.016 * sc, z);
        dummy.rotation.set(0, i * 0.7, 0);
        dummy.scale.set(sc, sc * 0.75, sc);
        dummy.updateMatrix();
        flowerMesh.setMatrixAt(i, dummy.matrix);
        col.set(FLOWER_BUSH_COLORS[i % FLOWER_BUSH_COLORS.length]);
        flowerMesh.setColorAt(i, col);
      }
      flowerMesh.instanceMatrix.needsUpdate = true;
      if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
    }
    const postMesh = lampPostsRef.current;
    const bulbMesh = lampBulbsRef.current;
    if (postMesh && bulbMesh) {
      for (let i = 0; i < lampSpots.length; i++) {
        const [x, z] = lampSpots[i];
        dummy.position.set(x, LAWN_TOP + 0.05, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        postMesh.setMatrixAt(i, dummy.matrix);
        dummy.position.set(x, LAWN_TOP + 0.105, z);
        dummy.updateMatrix();
        bulbMesh.setMatrixAt(i, dummy.matrix);
      }
      postMesh.instanceMatrix.needsUpdate = true;
      bulbMesh.instanceMatrix.needsUpdate = true;
    }
    const petalMesh = sakuraPetalsRef.current;
    if (petalMesh) {
      for (let i = 0; i < petalSpots.length; i++) {
        const [x, z, a] = petalSpots[i];
        dummy.position.set(x, LAWN_TOP + 0.017, z);
        dummy.rotation.set(0, a, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        petalMesh.setMatrixAt(i, dummy.matrix);
      }
      petalMesh.instanceMatrix.needsUpdate = true;
    }
  }, [dummy, flowerSpots, lampSpots, petalSpots]);

  useFrame(({ clock }) => {
    const t = animated ? clock.elapsedTime : 0;
    if (wheelRef.current) wheelRef.current.rotation.z = t * 0.45;
    if (carouselRef.current) carouselRef.current.rotation.y = t * 1.1;
    if (trainRef.current) {
      const a = t * 1.4;
      trainRef.current.position.set(
        Math.cos(a) * 0.145,
        0.078 + Math.sin(a * 2) * 0.015,
        Math.sin(a) * 0.105,
      );
      trainRef.current.rotation.y = -a;
    }
    if (fountainRef.current) {
      const s = 0.85 + Math.sin(t * 4.2) * 0.22;
      fountainRef.current.scale.set(1, s, 1);
    }
    if (fountainRingRef.current) {
      const r = 0.85 + Math.sin(t * 3.8) * 0.2;
      fountainRingRef.current.scale.set(r, 1, r);
    }
    if (balloonsRef.current) {
      balloonsRef.current.position.y = 0.23 + Math.sin(t * 1.8) * 0.022;
      balloonsRef.current.rotation.z = Math.sin(t * 1.2) * 0.08;
    }
    if (festBalloonsRef.current) {
      festBalloonsRef.current.position.y = 0.2 + Math.cos(t * 1.6) * 0.02;
    }
    if (waterfallRef.current) {
      waterfallRef.current.scale.x = 0.92 + Math.sin(t * 6) * 0.08;
    }
    if (koiRef.current) koiRef.current.rotation.y = t * 0.65;
    if (aquariumFishRef.current) aquariumFishRef.current.rotation.y = -t * 0.95;
    if (swayTreesRef.current) {
      swayTreesRef.current.rotation.z = Math.sin(t * 1.1) * 0.038;
    }
    if (resortPalmsRef.current) {
      resortPalmsRef.current.rotation.z = Math.sin(t * 1.3 + 0.8) * 0.042;
    }
    if (cableCarARef.current) {
      cableCarARef.current.position.x = Math.sin(t * 0.85) * 0.12;
    }
    if (cableCarBRef.current) {
      cableCarBRef.current.position.x = -Math.sin(t * 0.85) * 0.12;
    }
    if (lavaRef.current) {
      const pulse = 0.9 + Math.sin(t * 3.2) * 0.16;
      lavaRef.current.scale.set(pulse, 1, pulse);
    }
    if (smokeRef.current) {
      const rise = (t * 0.45) % 1;
      smokeRef.current.position.y = 0.2 + rise * 0.09;
      smokeRef.current.scale.setScalar(0.65 + rise * 0.75);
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
          LAWN_TOP + 0.72 + Math.sin(t * 2.8 + i) * 0.05,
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
      const outer = 0.05 + burstPhase * 0.3;
      const inner = 0.03 + burstPhase * 0.16;
      const fade = Math.max(0.01, 1 - burstPhase);
      for (let i = 0; i < 32; i++) {
        const isInner = i >= 24;
        const phi = isInner
          ? ((i - 24) / 8) * Math.PI * 2
          : (i / 24) * Math.PI * 2;
        const rad = isInner ? inner : outer;
        const elev = (i % 4) * 0.05;
        dummy.position.set(
          festA[0] + Math.cos(phi) * rad,
          LAWN_TOP + 0.36 + Math.sin(burstPhase * Math.PI) * 0.19 + elev,
          festA[1] + Math.sin(phi) * rad,
        );
        dummy.rotation.set(t + i, t * 0.7, 0);
        dummy.scale.setScalar(fade * (animated ? 1.15 : 0.6));
        dummy.updateMatrix();
        fwMesh.setMatrixAt(i, dummy.matrix);
      }
      fwMesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={root}>
      {/* INSTANCED PASTEL FLOWER BORDERS, GLOWING STREET LAMPS & SAKURA PETALS */}
      <instancedMesh
        ref={flowerBushesRef}
        userData={DYNAMIC}
        args={[undefined, undefined, flowerSpots.length]}
        castShadow
      >
        <dodecahedronGeometry args={[0.034, 0]} />
        <meshStandardMaterial roughness={0.75} />
      </instancedMesh>
      <instancedMesh
        ref={lampPostsRef}
        userData={DYNAMIC}
        args={[undefined, undefined, lampSpots.length]}
        castShadow
      >
        <cylinderGeometry args={[0.005, 0.007, 0.1, 6]} />
        <meshStandardMaterial color="#334155" />
      </instancedMesh>
      <instancedMesh
        ref={lampBulbsRef}
        userData={DYNAMIC}
        args={[undefined, undefined, lampSpots.length]}
      >
        <sphereGeometry args={[0.014, 8, 6]} />
        <meshBasicMaterial color="#ffe599" toneMapped={false} />
      </instancedMesh>
      <instancedMesh
        ref={sakuraPetalsRef}
        userData={DYNAMIC}
        args={[undefined, undefined, petalSpots.length]}
      >
        <boxGeometry args={[0.022, 0.004, 0.014]} />
        <meshStandardMaterial color="#ffb8d4" roughness={0.7} />
      </instancedMesh>

      {/* 1. AMUSEMENT PARK (Corner 0) */}
      <group position={[amuseA[0], LAWN_TOP, amuseA[1]]}>
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <cylinderGeometry args={[0.32, 0.33, 0.02, 24]} />
          <meshStandardMaterial color="#fff3e0" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.022, 0]} receiveShadow>
          <cylinderGeometry args={[0.26, 0.26, 0.005, 24]} />
          <meshStandardMaterial color="#ffe0ec" roughness={0.8} />
        </mesh>

        {/* Amusement Park Entrance Arch + Ticket Booth */}
        <group position={[0.02, 0.022, 0.21]}>
          {[-0.095, 0.095].map((px) => (
            <group key={px} position={[px, 0, 0]}>
              <mesh position={[0, 0.06, 0]} castShadow>
                <cylinderGeometry args={[0.016, 0.02, 0.12, 8]} />
                <meshStandardMaterial color="#ff7eb6" />
              </mesh>
              <mesh position={[0, 0.128, 0]}>
                <sphereGeometry args={[0.02, 8, 6]} />
                <meshStandardMaterial color="#ffd15c" />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.125, 0]} castShadow>
            <boxGeometry args={[0.23, 0.036, 0.036]} />
            <meshStandardMaterial color="#ffd15c" />
          </mesh>
          <mesh position={[0, 0.125, 0.02]}>
            <boxGeometry args={[0.18, 0.018, 0.004]} />
            <meshBasicMaterial color="#44f5ff" toneMapped={false} />
          </mesh>
          <mesh position={[-0.145, 0.034, -0.02]} castShadow>
            <boxGeometry args={[0.056, 0.066, 0.052]} />
            <meshStandardMaterial color="#fff8e8" />
          </mesh>
          <mesh position={[-0.145, 0.078, -0.02]} castShadow>
            <coneGeometry args={[0.044, 0.03, 4]} />
            <meshStandardMaterial color="#ff6b6b" />
          </mesh>
        </group>

        {/* Giant Pastel Ferris Wheel with Rim Lights & Canopied Gondolas */}
        <group position={[-0.05, 0.022, -0.03]}>
          {[-0.05, 0.05].map((pz) => (
            <group key={pz} position={[0, 0, pz]}>
              <mesh
                position={[-0.045, 0.17, 0]}
                rotation={[0, 0, -0.22]}
                castShadow
              >
                <cylinderGeometry args={[0.01, 0.016, 0.36, 6]} />
                <meshStandardMaterial color="#ff7eb6" roughness={0.5} />
              </mesh>
              <mesh
                position={[0.045, 0.17, 0]}
                rotation={[0, 0, 0.22]}
                castShadow
              >
                <cylinderGeometry args={[0.01, 0.016, 0.36, 6]} />
                <meshStandardMaterial color="#ff7eb6" roughness={0.5} />
              </mesh>
            </group>
          ))}
          <group name="moving" ref={wheelRef} position={[0, 0.34, 0]}>
            <mesh>
              <torusGeometry args={[0.185, 0.014, 8, 28]} />
              <meshStandardMaterial color="#ffd15c" roughness={0.45} />
            </mesh>
            <mesh>
              <torusGeometry args={[0.13, 0.007, 6, 24]} />
              <meshStandardMaterial color="#66e3ff" roughness={0.45} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.028, 0.028, 0.105, 10]} />
              <meshStandardMaterial color="#ff7eb6" />
            </mesh>
            {[0, 1, 2, 3].map((s) => (
              <mesh key={`spoke-${s}`} rotation={[0, 0, (s * Math.PI) / 4]}>
                <boxGeometry args={[0.37, 0.008, 0.008]} />
                <meshStandardMaterial color="#fff8e8" />
              </mesh>
            ))}
            {[0, 1, 2, 3, 4, 5, 6, 7].map((slot) => {
              const c = BALLOON_COLORS[slot % BALLOON_COLORS.length];
              const a = (slot / 8) * Math.PI * 2;
              return (
                <group
                  key={`gondola-${slot}`}
                  position={[Math.cos(a) * 0.185, Math.sin(a) * 0.185, 0]}
                >
                  <mesh castShadow>
                    <boxGeometry args={[0.042, 0.038, 0.044]} />
                    <meshStandardMaterial color={c} roughness={0.45} />
                  </mesh>
                  <mesh position={[0, 0.026, 0]}>
                    <coneGeometry args={[0.032, 0.018, 6]} />
                    <meshStandardMaterial color="#fff8e8" />
                  </mesh>
                  <mesh position={[0, 0, 0.026]}>
                    <sphereGeometry args={[0.01, 6, 5]} />
                    <meshBasicMaterial color={c} toneMapped={false} />
                  </mesh>
                </group>
              );
            })}
          </group>
        </group>

        {/* Floating Balloons Cluster */}
        <group name="moving" ref={balloonsRef} position={[0.16, 0.23, 0.05]}>
          {BALLOON_COLORS.map((c, i) => (
            <group
              key={c}
              position={[
                Math.cos(i * 1.6) * 0.036,
                (i % 2) * 0.034,
                Math.sin(i * 1.6) * 0.036,
              ]}
            >
              <mesh castShadow>
                <sphereGeometry args={[0.028, 10, 8]} />
                <meshStandardMaterial color={c} roughness={0.35} />
              </mesh>
              <mesh position={[0, -0.06, 0]}>
                <cylinderGeometry args={[0.002, 0.002, 0.09, 4]} />
                <meshStandardMaterial color="#e2e8f0" />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* Mini Roller Coaster + Tourist Train + Fountain */}
      <group position={[amuseB[0], LAWN_TOP, amuseB[1]]}>
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <cylinderGeometry args={[0.29, 0.3, 0.02, 24]} />
          <meshStandardMaterial color="#e8f5e9" roughness={0.85} />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((p) => {
          const pa = (p / 6) * Math.PI * 2;
          return (
            <mesh
              key={`pillar-${p}`}
              position={[Math.cos(pa) * 0.145, 0.038, Math.sin(pa) * 0.145]}
              castShadow
            >
              <cylinderGeometry args={[0.007, 0.01, 0.05, 6]} />
              <meshStandardMaterial color="#fff8e8" />
            </mesh>
          );
        })}
        <mesh position={[0, 0.062, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.145, 0.013, 6, 24]} />
          <meshStandardMaterial color="#ff85a1" roughness={0.45} />
        </mesh>
        <group name="moving" ref={trainRef} position={[0.145, 0.078, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.062, 0.036, 0.036]} />
            <meshStandardMaterial color="#44d4ff" roughness={0.4} />
          </mesh>
          <mesh position={[0.018, 0.026, 0]}>
            <cylinderGeometry args={[0.008, 0.01, 0.02, 6]} />
            <meshStandardMaterial color="#ffd15c" />
          </mesh>
          <mesh position={[-0.052, 0, 0]} castShadow>
            <boxGeometry args={[0.044, 0.03, 0.032]} />
            <meshStandardMaterial color="#ffd15c" roughness={0.45} />
          </mesh>
          <mesh position={[-0.098, 0, 0]} castShadow>
            <boxGeometry args={[0.04, 0.028, 0.03]} />
            <meshStandardMaterial color="#8be89e" roughness={0.45} />
          </mesh>
        </group>
        <mesh position={[0, 0.024, 0]} castShadow>
          <cylinderGeometry args={[0.082, 0.092, 0.024, 16]} />
          <meshStandardMaterial color="#fff8e8" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.038, 0]}>
          <cylinderGeometry args={[0.072, 0.072, 0.006, 16]} />
          <meshStandardMaterial color="#44e5ff" roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.054, 0]} castShadow>
          <cylinderGeometry args={[0.036, 0.02, 0.03, 12]} />
          <meshStandardMaterial color="#fff8e8" />
        </mesh>
        <mesh
          name="moving"
          ref={fountainRingRef}
          position={[0, 0.042, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <torusGeometry args={[0.05, 0.005, 6, 16]} />
          <meshBasicMaterial color="#9ef7ff" />
        </mesh>
        <mesh name="moving" ref={fountainRef} position={[0, 0.092, 0]}>
          <coneGeometry args={[0.034, 0.085, 8]} />
          <meshStandardMaterial
            color="#66e3ff"
            transparent
            opacity={0.84}
            roughness={0.18}
          />
        </mesh>
      </group>

      {/* Colorful Carousel Attraction */}
      <group position={[amuseC[0], LAWN_TOP, amuseC[1]]}>
        <mesh position={[0, 0.012, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.17, 0.024, 16]} />
          <meshStandardMaterial color="#ffe0ec" />
        </mesh>
        <group name="moving" ref={carouselRef}>
          <mesh position={[0, 0.085, 0]} castShadow>
            <cylinderGeometry args={[0.024, 0.026, 0.13, 8]} />
            <meshStandardMaterial color="#ffd15c" />
          </mesh>
          {[0, 1, 2, 3].map((i) => {
            const a = (i * Math.PI) / 2;
            return (
              <group
                key={i}
                position={[Math.cos(a) * 0.095, 0.065, Math.sin(a) * 0.095]}
              >
                <mesh position={[0, 0.02, 0]}>
                  <cylinderGeometry args={[0.004, 0.004, 0.105, 5]} />
                  <meshStandardMaterial color="#ffd15c" />
                </mesh>
                <mesh castShadow>
                  <boxGeometry args={[0.036, 0.034, 0.036]} />
                  <meshStandardMaterial color={BALLOON_COLORS[i]} />
                </mesh>
              </group>
            );
          })}
          <mesh position={[0, 0.155, 0]} castShadow>
            <coneGeometry args={[0.16, 0.072, 12]} />
            <meshStandardMaterial color="#ff7eb6" />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <sphereGeometry args={[0.018, 8, 6]} />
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
          scale={1.15}
        >
          <mesh position={[0.01, 0.006, 0.02]} receiveShadow>
            <boxGeometry args={[0.42, 0.012, 0.24]} />
            <meshStandardMaterial color="#f5ebe0" roughness={0.85} />
          </mesh>

          <group position={[-0.095, 0.012, -0.02]}>
            <mesh position={[0, 0.06, 0]} castShadow>
              <boxGeometry args={[0.15, 0.12, 0.125]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? "#ffe0ec" : "#dff7f5"}
                roughness={0.68}
              />
            </mesh>
            <mesh position={[0, 0.038, 0.064]}>
              <boxGeometry args={[0.105, 0.048, 0.004]} />
              <meshBasicMaterial color="#ffe599" />
            </mesh>
            <mesh
              position={[0, 0.072, 0.074]}
              rotation={[0.3, 0, 0]}
              castShadow
            >
              <boxGeometry args={[0.155, 0.014, 0.038]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? "#ff7eb6" : "#4ecdc4"}
              />
            </mesh>
            <mesh position={[0, 0.128, 0]} castShadow>
              <boxGeometry args={[0.168, 0.022, 0.145]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? "#ff7eb6" : "#4ecdc4"}
                roughness={0.55}
              />
            </mesh>
            <mesh position={[0, 0.17, 0.01]}>
              <cylinderGeometry args={[0.028, 0.022, 0.056, 10]} />
              <meshBasicMaterial
                ref={
                  idx === 0 ? bobaLedRef : idx === 2 ? foodNeonRef : undefined
                }
                userData={DYNAMIC}
                color={idx % 2 === 0 ? "#ff7eb6" : "#66e3ff"}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[0, 0.198, 0.01]}>
              <sphereGeometry
                args={[0.024, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2]}
              />
              <meshStandardMaterial color="#fff8e8" />
            </mesh>
            <mesh position={[0.008, 0.212, 0.01]} rotation={[0, 0, -0.22]}>
              <cylinderGeometry args={[0.004, 0.004, 0.038, 6]} />
              <meshStandardMaterial color="#ffd15c" />
            </mesh>
          </group>

          <group position={[0.115, 0.012, -0.02]}>
            <mesh position={[0, 0.044, 0]} castShadow>
              <boxGeometry args={[0.12, 0.066, 0.072]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? "#fff3b0" : "#ffd6e0"}
                roughness={0.6}
              />
            </mesh>
            <mesh position={[-0.01, 0.05, 0.038]}>
              <boxGeometry args={[0.064, 0.028, 0.004]} />
              <meshBasicMaterial color="#ffe599" />
            </mesh>
            <mesh position={[0.044, 0.05, 0]}>
              <boxGeometry args={[0.036, 0.026, 0.064]} />
              <meshStandardMaterial color="#7dd3fc" roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.084, 0]} castShadow>
              <boxGeometry args={[0.13, 0.018, 0.084]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? "#ff9f43" : "#ff6b6b"}
                roughness={0.55}
              />
            </mesh>
            {[-0.038, 0.038].map((wx) => (
              <mesh
                key={wx}
                position={[wx, 0.014, 0.036]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <cylinderGeometry args={[0.015, 0.015, 0.01, 8]} />
                <meshStandardMaterial color="#2f3542" />
              </mesh>
            ))}
          </group>

          <group position={[0.06, 0.012, 0.085]}>
            <mesh position={[0, 0.032, 0]} castShadow>
              <cylinderGeometry args={[0.028, 0.028, 0.006, 10]} />
              <meshStandardMaterial color="#fff8e8" />
            </mesh>
            <mesh position={[0, 0.016, 0]}>
              <cylinderGeometry args={[0.005, 0.005, 0.032, 6]} />
              <meshStandardMaterial color="#6d4a30" />
            </mesh>
            {[-0.034, 0.034].map((cx) => (
              <mesh key={cx} position={[cx, 0.015, 0]} castShadow>
                <boxGeometry args={[0.018, 0.024, 0.018]} />
                <meshStandardMaterial
                  color={idx % 2 === 0 ? "#ff7eb6" : "#4ecdc4"}
                />
              </mesh>
            ))}
            <mesh position={[0, 0.048, 0]}>
              <cylinderGeometry args={[0.004, 0.004, 0.095, 6]} />
              <meshStandardMaterial color="#6d4a30" />
            </mesh>
            <mesh position={[0, 0.098, 0]} castShadow>
              <coneGeometry args={[0.06, 0.03, 8]} />
              <meshStandardMaterial color="#ff9f43" roughness={0.6} />
            </mesh>
          </group>
          {[-0.02, 0.04].map((lx) => (
            <mesh key={lx} position={[lx, 0.155, 0.055]}>
              <sphereGeometry args={[0.016, 8, 6]} />
              <meshBasicMaterial color="#ff5c5c" toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}

      {/* 3. ECOLOGICAL GARDEN (Corner 1) */}
      <group position={[gardenA[0], LAWN_TOP, gardenA[1]]}>
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <cylinderGeometry args={[0.3, 0.31, 0.02, 24]} />
          <meshStandardMaterial color="#a6db8b" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.022, 0.02]}>
          <cylinderGeometry args={[0.23, 0.23, 0.01, 24]} />
          <meshStandardMaterial color="#37b7c3" roughness={0.22} />
        </mesh>
        <mesh position={[0, 0.105, -0.15]} castShadow>
          <dodecahedronGeometry args={[0.125, 0]} />
          <meshStandardMaterial color="#8d99a6" roughness={0.9} />
        </mesh>
        <mesh position={[-0.09, 0.065, -0.13]} castShadow>
          <dodecahedronGeometry args={[0.065, 0]} />
          <meshStandardMaterial color="#9aa5b1" roughness={0.9} />
        </mesh>
        <mesh position={[0.09, 0.065, -0.13]} castShadow>
          <dodecahedronGeometry args={[0.06, 0]} />
          <meshStandardMaterial color="#9aa5b1" roughness={0.9} />
        </mesh>
        <mesh name="moving" ref={waterfallRef} position={[0, 0.08, -0.08]}>
          <boxGeometry args={[0.078, 0.12, 0.022]} />
          <meshBasicMaterial color="#8cf2ff" />
        </mesh>
        <mesh position={[0, 0.028, -0.07]}>
          <cylinderGeometry args={[0.06, 0.072, 0.01, 12]} />
          <meshBasicMaterial color="#e0fbff" />
        </mesh>
        <group position={[0, 0.046, 0.05]}>
          <mesh castShadow>
            <boxGeometry args={[0.24, 0.018, 0.072]} />
            <meshStandardMaterial color="#c94b34" roughness={0.7} />
          </mesh>
          {[-0.032, 0.032].map((rz) => (
            <group key={rz} position={[0, 0.022, rz]}>
              <mesh>
                <boxGeometry args={[0.24, 0.008, 0.008]} />
                <meshStandardMaterial color="#e07a5f" />
              </mesh>
              {[-0.095, 0, 0.095].map((px) => (
                <mesh key={px} position={[px, -0.01, 0]}>
                  <boxGeometry args={[0.01, 0.026, 0.01]} />
                  <meshStandardMaterial color="#8c2a1f" />
                </mesh>
              ))}
            </group>
          ))}
        </group>
        {[
          [-0.11, 0.13],
          [0.12, 0.11],
        ].map(([lx, lz]) => (
          <mesh key={`${lx}-${lz}`} position={[lx, 0.028, lz]}>
            <cylinderGeometry args={[0.024, 0.024, 0.004, 8]} />
            <meshStandardMaterial color="#4ca64f" />
          </mesh>
        ))}
        <group name="moving" ref={koiRef} position={[0, 0.029, 0.03]}>
          <mesh position={[0.09, 0, 0]}>
            <boxGeometry args={[0.034, 0.01, 0.016]} />
            <meshStandardMaterial color="#ff7733" />
          </mesh>
          <mesh position={[-0.08, 0, 0.04]}>
            <boxGeometry args={[0.03, 0.01, 0.014]} />
            <meshStandardMaterial color="#fff8e8" />
          </mesh>
        </group>
      </group>

      {/* Lush Cherry Blossom Grove */}
      <group position={[gardenB[0], LAWN_TOP, gardenB[1]]}>
        <mesh position={[0, 0.008, 0]} receiveShadow>
          <cylinderGeometry args={[0.24, 0.25, 0.014, 20]} />
          <meshStandardMaterial color="#c3f0ca" roughness={0.88} />
        </mesh>
        <group name="moving" ref={swayTreesRef}>
          {[
            [-0.1, -0.055, "#ff9ec4", "#ffb8d4", 1.25],
            [0.1, -0.045, "#ffb3d1", "#ffd1e3", 1.15],
            [0.02, 0.09, "#ff8fb8", "#ffc2db", 1.1],
            [-0.06, 0.08, "#58b368", "#74c67a", 0.95],
          ].map(([tx, tz, c1, c2, sc]) => (
            <group
              key={`${tx}-${tz}`}
              position={[tx as number, 0, tz as number]}
              scale={sc as number}
            >
              <mesh position={[0, 0.06, 0]} castShadow>
                <cylinderGeometry args={[0.012, 0.018, 0.12, 6]} />
                <meshStandardMaterial color="#7b5234" />
              </mesh>
              <mesh position={[0, 0.145, 0]} castShadow>
                <dodecahedronGeometry args={[0.065, 0]} />
                <meshStandardMaterial color={c1 as string} roughness={0.8} />
              </mesh>
              <mesh position={[0.034, 0.128, 0.02]} castShadow>
                <dodecahedronGeometry args={[0.044, 0]} />
                <meshStandardMaterial color={c2 as string} roughness={0.8} />
              </mesh>
              <mesh position={[-0.032, 0.132, -0.018]} castShadow>
                <dodecahedronGeometry args={[0.042, 0]} />
                <meshStandardMaterial color={c2 as string} roughness={0.8} />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* Aquarium Dome */}
      <group position={[gardenC[0], LAWN_TOP, gardenC[1]]} scale={1.18}>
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
        <group name="moving" ref={aquariumFishRef} position={[0, 0.068, 0]}>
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

      {/* Light Bridge */}
      <group
        position={[lightBridgePos[0], LAWN_TOP, lightBridgePos[1]]}
        scale={1.18}
      >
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
          <cylinderGeometry args={[0.3, 0.31, 0.02, 24]} />
          <meshStandardMaterial color="#311b59" roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.022, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.27, 0.007, 6, 28]} />
          <meshBasicMaterial color="#ff439b" toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.034, 0]} castShadow>
          <boxGeometry args={[0.31, 0.04, 0.22]} />
          <meshStandardMaterial color="#4a2682" roughness={0.65} />
        </mesh>
        {[-0.14, 0.14].map((tx) => (
          <mesh key={tx} position={[tx, 0.125, -0.08]} castShadow>
            <cylinderGeometry args={[0.01, 0.012, 0.18, 6]} />
            <meshStandardMaterial color="#cbd5e1" />
          </mesh>
        ))}
        <mesh position={[0, 0.215, -0.08]}>
          <boxGeometry args={[0.3, 0.018, 0.018]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
        <mesh position={[-0.08, 0.125, -0.065]}>
          <boxGeometry args={[0.118, 0.098, 0.018]} />
          <meshBasicMaterial
            ref={ledLeftRef}
            userData={DYNAMIC}
            color="#44f5ff"
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0.08, 0.125, -0.065]}>
          <boxGeometry args={[0.118, 0.098, 0.018]} />
          <meshBasicMaterial
            ref={ledRightRef}
            userData={DYNAMIC}
            color="#ff439b"
            toneMapped={false}
          />
        </mesh>
        {/* Translucent Stage Spotlight Beams */}
        <mesh position={[-0.09, 0.18, 0.02]} rotation={[0.2, 0, -0.25]}>
          <coneGeometry args={[0.07, 0.24, 10, 1, true]} />
          <meshBasicMaterial
            color="#44f5ff"
            transparent
            opacity={0.18}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0.09, 0.18, 0.02]} rotation={[0.2, 0, 0.25]}>
          <coneGeometry args={[0.07, 0.24, 10, 1, true]} />
          <meshBasicMaterial
            color="#ff439b"
            transparent
            opacity={0.18}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, 0.2, -0.05]}>
          <octahedronGeometry args={[0.04, 0]} />
          <meshBasicMaterial color="#ffca38" toneMapped={false} />
        </mesh>
        {[-0.135, 0.135].map((sx) => (
          <mesh key={sx} position={[sx, 0.075, 0.045]} castShadow>
            <boxGeometry args={[0.042, 0.062, 0.042]} />
            <meshStandardMaterial color="#1e1b4b" />
          </mesh>
        ))}
      </group>

      <group position={[festB[0], LAWN_TOP, festB[1]]}>
        <group name="moving" ref={festBalloonsRef} position={[0, 0.2, 0]}>
          {[-0.09, 0, 0.09].map((lx, i) => (
            <mesh key={lx} position={[lx, (i % 2) * 0.032, (i % 2) * 0.04]}>
              <sphereGeometry args={[0.028, 8, 6]} />
              <meshBasicMaterial
                color={BALLOON_COLORS[i % BALLOON_COLORS.length]}
                toneMapped={false}
              />
            </mesh>
          ))}
        </group>
        {[-0.09, 0, 0.09].map((lx, i) => (
          <mesh key={lx} position={[lx, 0.085, (i % 2) * 0.04]} castShadow>
            <cylinderGeometry args={[0.008, 0.01, 0.17, 6]} />
            <meshStandardMaterial color="#271448" />
          </mesh>
        ))}
      </group>

      {/* Tourism Castle */}
      <group position={[castlePos[0], LAWN_TOP, castlePos[1]]} scale={1.25}>
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <cylinderGeometry args={[0.17, 0.18, 0.02, 16]} />
          <meshStandardMaterial color="#f5e6cf" />
        </mesh>
        <mesh position={[0, 0.07, 0]} castShadow>
          <boxGeometry args={[0.17, 0.12, 0.13]} />
          <meshStandardMaterial color="#ffe4f2" roughness={0.68} />
        </mesh>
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
          <cylinderGeometry args={[0.31, 0.32, 0.02, 24]} />
          <meshStandardMaterial color="#fde4b8" roughness={0.85} />
        </mesh>
        <group position={[0, 0.02, -0.065]}>
          <mesh position={[0, 0.1, 0]} castShadow>
            <boxGeometry args={[0.26, 0.2, 0.15]} />
            <meshStandardMaterial
              color={night ? "#ffe4b5" : "#fff5e1"}
              roughness={0.75}
            />
          </mesh>
          {[-0.075, 0, 0.075].map((wx) =>
            [0.065, 0.135].map((wy) => (
              <mesh key={`${wx}-${wy}`} position={[wx, wy, 0.077]}>
                <boxGeometry args={[0.036, 0.028, 0.004]} />
                <meshBasicMaterial color={night ? "#ffd15c" : "#7dd3fc"} />
              </mesh>
            )),
          )}
          <mesh position={[0, 0.215, 0]} castShadow>
            <boxGeometry args={[0.28, 0.032, 0.17]} />
            <meshStandardMaterial color="#ff7a6b" roughness={0.62} />
          </mesh>
        </group>
        <mesh position={[-0.03, 0.022, 0.1]} receiveShadow>
          <boxGeometry args={[0.21, 0.01, 0.115]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[-0.03, 0.026, 0.1]} receiveShadow>
          <boxGeometry args={[0.19, 0.01, 0.098]} />
          <meshStandardMaterial color="#44e5ff" roughness={0.2} />
        </mesh>
        <mesh position={[-0.055, 0.034, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.02, 0.008, 6, 12]} />
          <meshStandardMaterial color="#ff7eb6" />
        </mesh>
        {[-0.09, -0.02].map((lx) => (
          <group key={lx} position={[lx, 0.026, 0.19]}>
            <mesh castShadow>
              <boxGeometry args={[0.04, 0.014, 0.06]} />
              <meshStandardMaterial color="#ffffff" />
            </mesh>
            <mesh position={[0, 0.014, -0.02]} rotation={[0.45, 0, 0]}>
              <boxGeometry args={[0.038, 0.012, 0.026]} />
              <meshStandardMaterial color="#ff7eb6" />
            </mesh>
          </group>
        ))}
        <group position={[0.16, 0.02, 0.1]}>
          <mesh position={[0, 0.028, 0]} castShadow>
            <boxGeometry args={[0.082, 0.056, 0.064]} />
            <meshStandardMaterial color="#d4a373" />
          </mesh>
          {[-0.02, 0.02].map((px) => (
            <mesh key={px} position={[px, 0.065, -0.02]}>
              <cylinderGeometry args={[0.005, 0.005, 0.055, 5]} />
              <meshStandardMaterial color="#7b5234" />
            </mesh>
          ))}
          <mesh position={[0, 0.095, 0]} castShadow>
            <coneGeometry args={[0.065, 0.038, 6]} />
            <meshStandardMaterial color="#ffd15c" />
          </mesh>
        </group>
      </group>

      {/* Swaying Palm Trees */}
      <group position={[resortB[0], LAWN_TOP, resortB[1]]} scale={1.2}>
        <group name="moving" ref={resortPalmsRef}>
          {[-0.085, 0.085].map((px) => (
            <group key={px} position={[px, 0, px * 0.4]}>
              <mesh position={[0, 0.095, 0]} castShadow>
                <cylinderGeometry args={[0.01, 0.016, 0.19, 6]} />
                <meshStandardMaterial color="#7b5234" />
              </mesh>
              {[0, 1, 2, 3, 4, 5].map((f) => {
                const fa = (f * Math.PI * 2) / 6;
                return (
                  <mesh
                    key={f}
                    position={[
                      Math.cos(fa) * 0.048,
                      0.185,
                      Math.sin(fa) * 0.048,
                    ]}
                    rotation={[Math.sin(fa) * 0.4, -fa, -0.35]}
                    castShadow
                  >
                    <boxGeometry args={[0.084, 0.009, 0.028]} />
                    <meshStandardMaterial color="#3bb259" roughness={0.75} />
                  </mesh>
                );
              })}
            </group>
          ))}
        </group>
      </group>

      {/* Miniature Volcano with Lava Stream */}
      <group position={[volcanoPos[0], LAWN_TOP, volcanoPos[1]]} scale={1.22}>
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <cylinderGeometry args={[0.155, 0.165, 0.02, 14]} />
          <meshStandardMaterial color="#a6db8b" />
        </mesh>
        <mesh position={[0, 0.085, 0]} castShadow>
          <coneGeometry args={[0.135, 0.15, 12]} />
          <meshStandardMaterial color="#8d6e63" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.085, 0.055]} rotation={[-0.68, 0, 0]}>
          <boxGeometry args={[0.026, 0.12, 0.012]} />
          <meshBasicMaterial color="#ff7043" toneMapped={false} />
        </mesh>
        <mesh name="moving" ref={lavaRef} position={[0, 0.155, 0]}>
          <cylinderGeometry args={[0.036, 0.044, 0.02, 10]} />
          <meshBasicMaterial color="#ff5722" toneMapped={false} />
        </mesh>
        <mesh name="moving" ref={smokeRef} position={[0, 0.2, 0]}>
          <sphereGeometry args={[0.026, 8, 6]} />
          <meshStandardMaterial color="#f1f5f9" transparent opacity={0.72} />
        </mesh>
      </group>

      {/* ADDITIONAL LANDMARKS ON SIDES 2 & 3 */}
      <group position={[mallPos[0], LAWN_TOP, mallPos[1]]} scale={1.2}>
        <mesh position={[0, 0.068, 0]} castShadow>
          <boxGeometry args={[0.26, 0.135, 0.175]} />
          <meshStandardMaterial color="#fff0f5" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.146, 0]} castShadow>
          <boxGeometry args={[0.28, 0.024, 0.195]} />
          <meshStandardMaterial color="#66e3ff" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.168, 0]}>
          <sphereGeometry
            args={[0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]}
          />
          <meshStandardMaterial color="#a5f3fc" transparent opacity={0.82} />
        </mesh>
        <mesh position={[0, 0.042, 0.09]}>
          <boxGeometry args={[0.13, 0.058, 0.006]} />
          <meshBasicMaterial color="#fef08a" />
        </mesh>
        <mesh position={[0, 0.108, 0.091]}>
          <boxGeometry args={[0.15, 0.032, 0.008]} />
          <meshBasicMaterial color="#ff7eb6" toneMapped={false} />
        </mesh>
      </group>

      <group
        position={[playgroundPos[0], LAWN_TOP, playgroundPos[1]]}
        scale={1.2}
      >
        <mesh position={[0, 0.008, 0]} receiveShadow>
          <boxGeometry args={[0.25, 0.014, 0.19]} />
          <meshStandardMaterial color="#a8e6cf" />
        </mesh>
        <mesh position={[-0.07, 0.058, 0]} castShadow>
          <boxGeometry args={[0.032, 0.095, 0.04]} />
          <meshStandardMaterial color="#ffd15c" />
        </mesh>
        <mesh position={[-0.02, 0.052, 0]} rotation={[0, 0, -0.58]} castShadow>
          <boxGeometry args={[0.105, 0.018, 0.04]} />
          <meshStandardMaterial color="#ff8b94" />
        </mesh>
        {[0.03, 0.105].map((sx) => (
          <mesh key={sx} position={[sx, 0.048, 0]} castShadow>
            <cylinderGeometry args={[0.007, 0.009, 0.09, 6]} />
            <meshStandardMaterial color="#66e3ff" />
          </mesh>
        ))}
        <mesh position={[0.068, 0.092, 0]} castShadow>
          <boxGeometry args={[0.09, 0.012, 0.014]} />
          <meshStandardMaterial color="#ffd15c" />
        </mesh>
      </group>

      <group position={[towerPos[0], LAWN_TOP, towerPos[1]]} scale={1.2}>
        <mesh position={[0, 0.025, 0]} castShadow>
          <cylinderGeometry args={[0.068, 0.078, 0.048, 12]} />
          <meshStandardMaterial color="#ffe0ec" />
        </mesh>
        <mesh position={[0, 0.165, 0]} castShadow>
          <cylinderGeometry args={[0.024, 0.046, 0.29, 12]} />
          <meshStandardMaterial color="#f8f9fa" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.265, 0]} castShadow>
          <cylinderGeometry args={[0.082, 0.058, 0.05, 14]} />
          <meshStandardMaterial color="#66e3ff" roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.295, 0]} castShadow>
          <cylinderGeometry args={[0.058, 0.082, 0.02, 14]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0, 0.34, 0]}>
          <sphereGeometry args={[0.024, 8, 8]} />
          <meshBasicMaterial
            ref={towerBeaconRef}
            userData={DYNAMIC}
            color="#ff5c93"
            toneMapped={false}
          />
        </mesh>
      </group>

      <group position={[cablePos[0], LAWN_TOP, cablePos[1]]} scale={1.18}>
        {[-0.14, 0.14].map((px) => (
          <group key={px} position={[px, 0, 0]}>
            <mesh position={[0, 0.105, 0]} castShadow>
              <cylinderGeometry args={[0.015, 0.022, 0.21, 6]} />
              <meshStandardMaterial color="#7c83fd" />
            </mesh>
            <mesh position={[0, 0.205, 0]}>
              <boxGeometry args={[0.024, 0.016, 0.065]} />
              <meshStandardMaterial color="#ffd15c" />
            </mesh>
          </group>
        ))}
        {[-0.022, 0.022].map((cz) => (
          <mesh
            key={cz}
            position={[0, 0.205, cz]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <cylinderGeometry args={[0.004, 0.004, 0.28, 6]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
        ))}
        <group name="moving" ref={cableCarARef} position={[0, 0.165, -0.022]}>
          <mesh position={[0, 0.028, 0]}>
            <cylinderGeometry args={[0.003, 0.003, 0.025, 4]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
          <mesh castShadow>
            <boxGeometry args={[0.056, 0.044, 0.042]} />
            <meshStandardMaterial color="#ff7eb6" />
          </mesh>
          <mesh position={[0, 0.004, 0.022]}>
            <boxGeometry args={[0.036, 0.02, 0.002]} />
            <meshBasicMaterial color="#bae6fd" />
          </mesh>
        </group>
        <group name="moving" ref={cableCarBRef} position={[0, 0.165, 0.022]}>
          <mesh position={[0, 0.028, 0]}>
            <cylinderGeometry args={[0.003, 0.003, 0.025, 4]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
          <mesh castShadow>
            <boxGeometry args={[0.056, 0.044, 0.042]} />
            <meshStandardMaterial color="#66e3ff" />
          </mesh>
          <mesh position={[0, 0.004, 0.022]}>
            <boxGeometry args={[0.036, 0.02, 0.002]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
        </group>
      </group>

      {/* Dual-Layer Dynamic Festival Fireworks */}
      <instancedMesh
        ref={fireworksRef}
        userData={DYNAMIC}
        args={[undefined, undefined, 32]}
      >
        <octahedronGeometry args={[0.024, 0]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      {/* Flying Birds */}
      <instancedMesh
        ref={birdsRef}
        userData={DYNAMIC}
        args={[undefined, undefined, 6]}
      >
        <boxGeometry args={[0.052, 0.008, 0.022]} />
        <meshStandardMaterial color="#ffffff" roughness={0.6} />
      </instancedMesh>
    </group>
  );
});
