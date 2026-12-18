import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { LAWN_TOP } from "./board-layout.js";
import {
  CAROUSEL,
  FERRIS_WHEEL,
  FOUNTAINS,
  HELIPAD,
  POND,
  townCircuit,
} from "./town-layout.js";
import { tiledRoof } from "./vietnam-houses.js";

// The middle of the Vietnam board: a village gate and communal house, the One
// Pillar Pagoda, a lotus pond with a basket boat, terraced rice fields, lantern
// poles, the national flag and a cyclo on the town's streets. It sits where the
// fairground stands on the other maps and is only built for the Vietnam board.

const LACQUER = "#8c2a1f";
const GOLD = "#f4c24f";
const STONE = "#cfc6b4";

function Lantern({
  position,
  scale = 1,
}: {
  position: readonly [number, number, number];
  scale?: number;
}) {
  return (
    <group position={[...position]} scale={scale}>
      <mesh scale={[0.034, 0.04, 0.034]} castShadow>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial
          color="#e2392b"
          emissive="#e2392b"
          emissiveIntensity={0.35}
          roughness={0.5}
        />
      </mesh>
      <mesh position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.012, 8]} />
        <meshStandardMaterial color={GOLD} />
      </mesh>
      <mesh position={[0, -0.045, 0]}>
        <coneGeometry args={[0.008, 0.03, 6]} />
        <meshStandardMaterial color={GOLD} />
      </mesh>
    </group>
  );
}

function LanternPole({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, LAWN_TOP, z]}>
      <mesh position={[0, 0.17, 0]} castShadow>
        <cylinderGeometry args={[0.008, 0.01, 0.34, 6]} />
        <meshStandardMaterial color="#6d4a30" />
      </mesh>
      <mesh position={[0.05, 0.33, 0]}>
        <boxGeometry args={[0.1, 0.008, 0.008]} />
        <meshStandardMaterial color="#6d4a30" />
      </mesh>
      {[0.1, 0.22, 0.3].map((y) => (
        <Lantern key={y} position={[0.1, y + 0.02, 0]} scale={0.8} />
      ))}
      <Lantern position={[0, 0.3, 0]} scale={0.9} />
    </group>
  );
}

function Flag({ x, z }: { x: number; z: number }) {
  const star = useMemo(() => {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 ? 0.014 : 0.036;
      shape[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, []);
  const cloth = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (cloth.current)
      cloth.current.rotation.y = Math.sin(clock.elapsedTime * 2.2 + x) * 0.12;
  });
  return (
    <group position={[x, LAWN_TOP, z]}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.006, 0.008, 0.5, 6]} />
        <meshStandardMaterial color="#e8e2d2" />
      </mesh>
      <mesh position={[0, 0.51, 0]}>
        <sphereGeometry args={[0.012, 8, 6]} />
        <meshStandardMaterial color={GOLD} />
      </mesh>
      <group ref={cloth} position={[0, 0.4, 0]}>
        <mesh position={[0.09, 0, 0]}>
          <planeGeometry args={[0.18, 0.12]} />
          <meshStandardMaterial
            color="#d7261e"
            side={THREE.DoubleSide}
            roughness={0.7}
          />
        </mesh>
        <mesh position={[0.09, 0, 0.001]} geometry={star}>
          <meshBasicMaterial color="#ffe135" side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}

// A communal house (dinh) with a deep curved roof on red columns.
function VillageHouse() {
  const roof = useMemo(tiledRoof, []);
  const [x, z] = FERRIS_WHEEL.position;
  return (
    <group position={[x, LAWN_TOP, z]} rotation={[0, Math.PI / 4, 0]}>
      <mesh position={[0, 0.02, 0]} receiveShadow castShadow>
        <boxGeometry args={[0.46, 0.04, 0.34]} />
        <meshStandardMaterial color={STONE} />
      </mesh>
      <mesh position={[0, 0.13, 0]} castShadow>
        <boxGeometry args={[0.3, 0.18, 0.2]} />
        <meshStandardMaterial color="#e9c46a" />
      </mesh>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh
            key={`${sx}${sz}`}
            position={[sx * 0.17, 0.14, sz * 0.12]}
            castShadow
          >
            <cylinderGeometry args={[0.014, 0.016, 0.2, 8]} />
            <meshStandardMaterial color={LACQUER} />
          </mesh>
        )),
      )}
      <mesh position={[0, 0.15, 0.101]}>
        <boxGeometry args={[0.1, 0.12, 0.004]} />
        <meshStandardMaterial color={LACQUER} />
      </mesh>
      <mesh
        geometry={roof}
        position={[0, 0.235, 0]}
        scale={[0.56, 0.24, 0.42]}
        castShadow
      >
        <meshStandardMaterial color="#9a3b27" roughness={0.8} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.2, 0.3, 0]}>
          <sphereGeometry args={[0.018, 8, 6]} />
          <meshStandardMaterial color={GOLD} />
        </mesh>
      ))}
      <mesh position={[0, 0.49, 0]}>
        <sphereGeometry args={[0.022, 8, 6]} />
        <meshStandardMaterial color={GOLD} />
      </mesh>
      {[-0.14, 0, 0.14].map((lx) => (
        <Lantern key={lx} position={[lx, 0.2, 0.15]} scale={0.8} />
      ))}
    </group>
  );
}

// The One Pillar Pagoda: a small shrine on a single stone pillar over a pool.
function OnePillarPagoda() {
  const roof = useMemo(tiledRoof, []);
  const [x, z] = CAROUSEL.position;
  return (
    <group position={[x, LAWN_TOP, z]}>
      <mesh position={[0, 0.01, 0]} receiveShadow>
        <cylinderGeometry args={[0.21, 0.22, 0.02, 20]} />
        <meshStandardMaterial color={STONE} />
      </mesh>
      <mesh position={[0, 0.026, 0]}>
        <cylinderGeometry args={[0.18, 0.18, 0.012, 20]} />
        <meshStandardMaterial color="#56c3c9" roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.12, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.036, 0.2, 10]} />
        <meshStandardMaterial color="#9a9285" />
      </mesh>
      <mesh position={[0, 0.235, 0]} castShadow>
        <boxGeometry args={[0.16, 0.05, 0.16]} />
        <meshStandardMaterial color={LACQUER} />
      </mesh>
      <mesh position={[0, 0.275, 0]}>
        <boxGeometry args={[0.11, 0.04, 0.11]} />
        <meshStandardMaterial color="#e9c46a" />
      </mesh>
      <mesh
        geometry={roof}
        position={[0, 0.285, 0]}
        scale={[0.24, 0.1, 0.24]}
        castShadow
      >
        <meshStandardMaterial color="#9a3b27" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.4, 0]}>
        <coneGeometry args={[0.014, 0.04, 6]} />
        <meshStandardMaterial color={GOLD} />
      </mesh>
    </group>
  );
}

const PADS = [
  [-0.1, 0.06, 0.05],
  [0.04, -0.1, 0.06],
  [0.12, 0.08, 0.045],
  [-0.05, -0.04, 0.04],
  [0.15, -0.05, 0.035],
  [-0.16, -0.08, 0.04],
] as const;

// A lotus pond with a basket boat (thuyen thung) paddling in slow circles.
function LotusPond({ animated }: { animated: boolean }) {
  const boat = useRef<THREE.Group>(null);
  const [x, z] = POND.position;
  useFrame(({ clock }) => {
    const time = animated ? clock.elapsedTime : 0;
    if (!boat.current) return;
    const a = time * 0.3;
    boat.current.position.set(
      Math.cos(a) * 0.1,
      0.02 + Math.sin(time * 2) * 0.004,
      Math.sin(a) * 0.1,
    );
    boat.current.rotation.set(Math.sin(time * 1.6) * 0.05, -a, 0);
  });
  return (
    <group position={[x, LAWN_TOP, z]}>
      {PADS.map(([px, pz, r]) => (
        <group key={`${px}${pz}`} position={[px, 0.012, pz]}>
          <mesh scale={[r, 0.006, r]}>
            <cylinderGeometry args={[1, 1, 1, 12]} />
            <meshStandardMaterial color="#3f9a4a" />
          </mesh>
          {r > 0.04 && (
            <mesh position={[0, 0.02, 0]}>
              <coneGeometry args={[0.022, 0.04, 7]} />
              <meshStandardMaterial color="#ff8fb8" />
            </mesh>
          )}
        </group>
      ))}
      <group ref={boat}>
        <mesh
          scale={[0.07, 0.04, 0.07]}
          position={[0, 0.02, 0]}
          castShadow
          rotation={[Math.PI, 0, 0]}
        >
          <sphereGeometry args={[1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#8a5a2b" side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.07, 0]} castShadow>
          <coneGeometry args={[0.05, 0.035, 12]} />
          <meshStandardMaterial color="#f1dda0" />
        </mesh>
      </group>
    </group>
  );
}

// Terraced rice fields stepping up a small hill, with a farm hut on top.
function RiceTerraces() {
  const [x, z] = HELIPAD.position;
  const steps = [
    [0.22, "#7fb24a"],
    [0.17, "#a6c852"],
    [0.12, "#d9c75a"],
  ] as const;
  return (
    <group position={[x, LAWN_TOP, z]}>
      {steps.map(([radius, color], index) => (
        <group key={radius}>
          <mesh
            position={[0, 0.02 + index * 0.045, 0]}
            scale={[1, 1, 0.78]}
            castShadow
            receiveShadow
          >
            <cylinderGeometry args={[radius, radius + 0.02, 0.045, 18]} />
            <meshStandardMaterial color="#8a6a43" />
          </mesh>
          <mesh
            position={[0, 0.044 + index * 0.045, 0]}
            scale={[1, 1, 0.78]}
            receiveShadow
          >
            <cylinderGeometry
              args={[radius - 0.01, radius - 0.01, 0.006, 18]}
            />
            <meshStandardMaterial color={color} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.17, 0]} castShadow>
        <boxGeometry args={[0.06, 0.04, 0.05]} />
        <meshStandardMaterial color="#c9a063" />
      </mesh>
      <mesh position={[0, 0.2, 0]} castShadow>
        <coneGeometry args={[0.05, 0.04, 4]} />
        <meshStandardMaterial color="#d8b25a" flatShading />
      </mesh>
    </group>
  );
}

// A cyclo (xich lo) pedals around the town's streets.
function Cyclo({ animated }: { animated: boolean }) {
  const circuit = useMemo(() => townCircuit(), []);
  const body = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const car = body.current;
    if (!car || circuit.length < 2) return;
    const time = animated ? clock.elapsedTime : 0;
    const at = (time * 0.2 * circuit.length * 0.02) % circuit.length;
    const i = Math.floor(at);
    const [x1, z1] = circuit[i];
    const [x2, z2] = circuit[(i + 1) % circuit.length];
    car.position.set(x1, LAWN_TOP + 0.01, z1);
    car.rotation.y = Math.atan2(-(z2 - z1), x2 - x1);
  });
  return (
    <group ref={body}>
      <mesh position={[0.03, 0.05, 0]} castShadow>
        <boxGeometry args={[0.1, 0.05, 0.06]} />
        <meshStandardMaterial color="#e2392b" />
      </mesh>
      <mesh position={[0.02, 0.1, 0]} castShadow>
        <boxGeometry args={[0.07, 0.02, 0.06]} />
        <meshStandardMaterial color="#f4c24f" />
      </mesh>
      <mesh position={[-0.06, 0.06, 0]} castShadow>
        <boxGeometry args={[0.05, 0.1, 0.02]} />
        <meshStandardMaterial color="#2f6f8f" />
      </mesh>
      {[-0.06, 0.08].map((wx) => (
        <mesh key={wx} position={[wx, 0.025, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.07, 10]} />
          <meshStandardMaterial color="#3f3a36" />
        </mesh>
      ))}
    </group>
  );
}

export function VietnamTown({ animated }: { animated: boolean }) {
  const [fx, fz] = FERRIS_WHEEL.position;
  return (
    <group>
      <VillageHouse />
      <OnePillarPagoda />
      <LotusPond animated={animated} />
      <RiceTerraces />
      <Cyclo animated={animated} />
      <Flag x={fx + 0.34} z={fz + 0.05} />
      <Flag x={fx - 0.05} z={fz - 0.34} />
      {FOUNTAINS.map((fountain) => (
        <LanternPole
          key={fountain.position.join(",")}
          x={fountain.position[0] + 0.12}
          z={fountain.position[1]}
        />
      ))}
    </group>
  );
}
