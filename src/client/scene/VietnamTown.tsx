import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { PublicState } from "../../shared/engine/index.js";
import { nightAt, useSettings } from "../settings/store.js";
import { seasonFor, skyFor } from "../weather.js";
import { LAWN_TOP } from "./board-layout.js";
import {
  avenuePoint,
  CAROUSEL,
  cornerDirection,
  FERRIS_WHEEL,
  FOUNTAINS,
  HELIPAD,
  lawnPoint,
  POND,
  townCircuit,
} from "./town-layout.js";
import {
  colonialVillaGeo,
  hoiAnHouse,
  modernShophouseGeo,
  oldQuarterTubeHouse,
  tiledRoof,
  villagePavilionGeo,
} from "./vietnam-houses.js";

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
    <group position={[x, LAWN_TOP, z]} scale={1.32}>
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
      {/* Lotus pads and pink lotus blossoms in the pond */}
      {[
        [-0.1, 0.07],
        [0.11, 0.06],
        [-0.08, -0.1],
        [0.09, -0.09],
        [0.13, -0.01],
        [-0.13, -0.02],
      ].map(([lx, lz]) => (
        <group key={`${lx}-${lz}`} position={[lx, 0.035, lz]}>
          <mesh>
            <cylinderGeometry args={[0.03, 0.03, 0.005, 10]} />
            <meshStandardMaterial color="#3f9a4a" />
          </mesh>
          <mesh position={[0, 0.014, 0]}>
            <coneGeometry args={[0.016, 0.026, 7]} />
            <meshStandardMaterial color="#ff8fb8" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const PADS = [
  [-0.12, 0.07, 0.042],
  [0.12, 0.09, 0.038],
  [-0.14, -0.08, 0.04],
  [0.14, -0.07, 0.035],
] as const;

// Hoan Kiem Lake (Ho Guom): Turtle Tower (Thap Rua), red The Huc Bridge, and slow-drifting boat.
function LotusPond({ animated }: { animated: boolean }) {
  const boat = useRef<THREE.Group>(null);
  const [x, z] = POND.position;
  useFrame(({ clock }) => {
    const time = animated ? clock.elapsedTime : 0;
    if (!boat.current) return;
    const a = time * 0.28;
    boat.current.position.set(
      Math.cos(a) * 0.145,
      0.022 + Math.sin(time * 2) * 0.004,
      Math.sin(a) * 0.12,
    );
    boat.current.rotation.set(Math.sin(time * 1.6) * 0.04, -a, 0);
  });
  return (
    <group position={[x, LAWN_TOP, z]} scale={1.35}>
      {/* Ho Guom lake stone rim and emerald water */}
      <mesh position={[0, 0.008, 0]} receiveShadow>
        <cylinderGeometry args={[0.25, 0.26, 0.016, 20]} />
        <meshStandardMaterial color={STONE} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.018, 0]} receiveShadow>
        <cylinderGeometry args={[0.225, 0.225, 0.008, 20]} />
        <meshStandardMaterial color="#37a89a" roughness={0.25} />
      </mesh>
      {/* Turtle Island + Thap Rua */}
      <mesh position={[0, 0.026, 0]} receiveShadow>
        <cylinderGeometry args={[0.068, 0.078, 0.018, 12]} />
        <meshStandardMaterial color="#68a84f" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.056, 0]} castShadow>
        <boxGeometry args={[0.066, 0.045, 0.054]} />
        <meshStandardMaterial color="#dfd1b2" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.095, 0]} castShadow>
        <boxGeometry args={[0.052, 0.036, 0.042]} />
        <meshStandardMaterial color="#e6d9bc" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.128, 0]} castShadow>
        <coneGeometry args={[0.046, 0.032, 4]} />
        <meshStandardMaterial color="#a6432e" roughness={0.75} />
      </mesh>
      {/* Red The Huc Bridge arching from shore to island */}
      <group position={[0.135, 0.032, 0]} rotation={[0, 0.18, 0]}>
        <mesh position={[0, 0.012, 0]} castShadow>
          <boxGeometry args={[0.16, 0.014, 0.042]} />
          <meshStandardMaterial color="#d62d20" roughness={0.65} />
        </mesh>
        {[-0.018, 0.018].map((rz) => (
          <mesh key={rz} position={[0, 0.026, rz]}>
            <boxGeometry args={[0.16, 0.012, 0.006]} />
            <meshStandardMaterial color={GOLD} roughness={0.5} />
          </mesh>
        ))}
      </group>
      {PADS.map(([px, pz, r]) => (
        <group key={`${px}${pz}`} position={[px, 0.022, pz]}>
          <mesh scale={[r, 0.005, r]}>
            <cylinderGeometry args={[1, 1, 1, 10]} />
            <meshStandardMaterial color="#3f9a4a" />
          </mesh>
          <mesh position={[0, 0.014, 0]}>
            <coneGeometry args={[0.016, 0.026, 7]} />
            <meshStandardMaterial color="#ff8fb8" />
          </mesh>
        </group>
      ))}
      <group ref={boat}>
        <mesh
          scale={[0.045, 0.025, 0.045]}
          position={[0, 0.014, 0]}
          castShadow
          rotation={[Math.PI, 0, 0]}
        >
          <sphereGeometry args={[1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#8a5a2b" side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.046, 0]} castShadow>
          <coneGeometry args={[0.032, 0.022, 10]} />
          <meshStandardMaterial color="#f1dda0" />
        </mesh>
      </group>
    </group>
  );
}

// Terraced rice fields with a water buffalo, farmer in non la, and flying kite.
function RiceTerraces({ animated }: { animated: boolean }) {
  const kite = useRef<THREE.Group>(null);
  const [x, z] = HELIPAD.position;
  const steps = [
    [0.22, "#7fb24a"],
    [0.17, "#a6c852"],
    [0.12, "#d9c75a"],
  ] as const;
  useFrame(({ clock }) => {
    if (!kite.current) return;
    const t = animated ? clock.elapsedTime : 0;
    kite.current.position.set(
      0.06 + Math.sin(t * 1.1) * 0.06,
      0.34 + Math.sin(t * 2.1) * 0.025,
      -0.04 + Math.cos(t * 0.9) * 0.04,
    );
    kite.current.rotation.set(
      0.35,
      Math.sin(t * 1.4) * 0.2,
      Math.sin(t * 2) * 0.15,
    );
  });
  return (
    <group position={[x, LAWN_TOP, z]} scale={1.32}>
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
      {/* Water buffalo (con trau) grazing beside the terraces */}
      <group position={[-0.18, 0.025, 0.14]} rotation={[0, 0.45, 0]}>
        <mesh position={[0, 0.022, 0]} castShadow>
          <boxGeometry args={[0.055, 0.032, 0.028]} />
          <meshStandardMaterial color="#3c424a" roughness={0.85} />
        </mesh>
        <mesh position={[0.032, 0.028, 0]} castShadow>
          <boxGeometry args={[0.022, 0.022, 0.022]} />
          <meshStandardMaterial color="#3c424a" roughness={0.85} />
        </mesh>
        {[-0.014, 0.014].map((hz) => (
          <mesh
            key={hz}
            position={[0.036, 0.042, hz]}
            rotation={[hz > 0 ? 0.4 : -0.4, 0, 0]}
          >
            <coneGeometry args={[0.004, 0.02, 5]} />
            <meshStandardMaterial color="#d6d0c4" />
          </mesh>
        ))}
      </group>
      {/* Farmer wearing a conical hat (non la) */}
      <group position={[0.16, 0.025, 0.13]}>
        <mesh position={[0, 0.024, 0]} castShadow>
          <capsuleGeometry args={[0.013, 0.02, 4, 6]} />
          <meshStandardMaterial color="#7b5234" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.05, 0]} castShadow>
          <sphereGeometry args={[0.012, 8, 6]} />
          <meshStandardMaterial color="#f2c49b" />
        </mesh>
        <mesh position={[0, 0.064, 0]} castShadow>
          <coneGeometry args={[0.026, 0.018, 10]} />
          <meshStandardMaterial color="#f1dda0" />
        </mesh>
      </group>
      {/* Animated flying kite above the rice fields */}
      <group ref={kite} position={[0.06, 0.34, -0.04]}>
        <mesh castShadow>
          <octahedronGeometry args={[0.042, 0]} />
          <meshStandardMaterial color="#ff5a4a" roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.06, 0]} rotation={[0.2, 0, 0]}>
          <boxGeometry args={[0.008, 0.09, 0.004]} />
          <meshStandardMaterial color="#ffd23f" />
        </mesh>
      </group>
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

/** A convoy of motorbikes riding together, with the tail bike piled high with cargo. */
function MotorbikeConvoy({ animated }: { animated: boolean }) {
  const circuit = useMemo(() => townCircuit(), []);
  const bikes = useRef<THREE.InstancedMesh>(null);
  const cargo = useRef<THREE.Group>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colors = useMemo(
    () => ["#d94136", "#2d8fe2", "#35a46c", "#f4b740"],
    [],
  );
  useEffect(() => {
    const mesh = bikes.current;
    if (!mesh) return;
    const col = new THREE.Color();
    for (let idx = 0; idx < colors.length; idx++) {
      mesh.setColorAt(idx, col.set(colors[idx]));
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [colors]);
  useFrame(({ clock }) => {
    const mesh = bikes.current;
    if (!mesh || circuit.length < 2) return;
    const time = animated ? clock.elapsedTime : 0;
    const base = (time * 0.34 * circuit.length * 0.02 + 8) % circuit.length;
    for (let k = 0; k < 4; k++) {
      const at = (base - k * 3.2 + circuit.length) % circuit.length;
      const i = Math.floor(at);
      const [x1, z1] = circuit[i];
      const [x2, z2] = circuit[(i + 1) % circuit.length];
      const angle = Math.atan2(-(z2 - z1), x2 - x1);
      dummy.position.set(x1, LAWN_TOP + 0.028, z1);
      dummy.rotation.set(0, angle, 0);
      dummy.scale.set(0.08, 0.042, 0.032);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
      if (k === 3 && cargo.current) {
        cargo.current.position.set(x1, LAWN_TOP + 0.04, z1);
        cargo.current.rotation.set(0, angle, 0);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      <instancedMesh
        ref={bikes}
        args={[undefined, undefined, 4]}
        frustumCulled={false}
        castShadow
      >
        <boxGeometry />
        <meshStandardMaterial roughness={0.5} />
      </instancedMesh>
      <group ref={cargo}>
        <mesh position={[-0.015, 0.035, 0]} castShadow>
          <boxGeometry args={[0.06, 0.04, 0.065]} />
          <meshStandardMaterial color="#b9864c" />
        </mesh>
        <mesh position={[-0.015, 0.068, 0.005]} castShadow>
          <boxGeometry args={[0.048, 0.035, 0.05]} />
          <meshStandardMaterial color="#e6ba6e" />
        </mesh>
      </group>
    </group>
  );
}

/** A street vendor with a shoulder pole (ganh hang rong) strolling the village. */
function StreetVendor({ animated }: { animated: boolean }) {
  const vendor = useRef<THREE.Group>(null);
  const [cx, cz] = CAROUSEL.position;
  useFrame(({ clock }) => {
    const g = vendor.current;
    if (!g) return;
    const t = animated ? clock.elapsedTime * 0.45 : 0;
    const x = cx + Math.cos(t) * 0.32;
    const z = cz + Math.sin(t) * 0.32;
    g.position.set(x, LAWN_TOP + Math.abs(Math.sin(t * 7)) * 0.008, z);
    g.rotation.y = -t + Math.PI / 2;
  });
  return (
    <group ref={vendor}>
      <mesh position={[0, 0.04, 0]} castShadow>
        <cylinderGeometry args={[0.018, 0.022, 0.065, 8]} />
        <meshStandardMaterial color="#2f6f8f" />
      </mesh>
      <mesh position={[0, 0.088, 0]}>
        <coneGeometry args={[0.032, 0.02, 10]} />
        <meshStandardMaterial color="#e7cc83" />
      </mesh>
      <mesh position={[0, 0.058, 0]}>
        <boxGeometry args={[0.12, 0.006, 0.006]} />
        <meshStandardMaterial color="#7a5330" />
      </mesh>
      <mesh position={[-0.055, 0.025, 0]}>
        <cylinderGeometry args={[0.02, 0.014, 0.024, 8]} />
        <meshStandardMaterial color="#c9934c" />
      </mesh>
      <mesh position={[0.055, 0.025, 0]}>
        <cylinderGeometry args={[0.02, 0.014, 0.024, 8]} />
        <meshStandardMaterial color="#c9934c" />
      </mesh>
    </group>
  );
}

/** Water buffalo plowing near rice terraces, ducks in a line, and a lounging dog. */
function VillageAnimals({ animated }: { animated: boolean }) {
  const buffalo = useRef<THREE.Group>(null);
  const ducks = useRef<THREE.InstancedMesh>(null);
  const dogTail = useRef<THREE.Mesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const [rx, rz] = CAROUSEL.position;
  const [px, pz] = POND.position;
  useFrame(({ clock }) => {
    const t = animated ? clock.elapsedTime : 0;
    if (buffalo.current) {
      const sway = Math.sin(t * 0.45) * 0.14;
      buffalo.current.position.set(
        rx - 0.34 + sway,
        LAWN_TOP + 0.025,
        rz + 0.2,
      );
      buffalo.current.rotation.y = Math.cos(t * 0.45) >= 0 ? 0 : Math.PI;
    }
    if (ducks.current) {
      for (let d = 0; d < 4; d++) {
        const a = t * 0.5 - d * 0.22;
        dummy.position.set(
          px + Math.cos(a) * 0.26,
          LAWN_TOP + 0.018 + Math.sin(t * 6 + d) * 0.004,
          pz + Math.sin(a) * 0.22,
        );
        dummy.rotation.set(0, -a, 0);
        dummy.scale.set(0.022, 0.018, 0.015);
        dummy.updateMatrix();
        ducks.current.setMatrixAt(d, dummy.matrix);
      }
      ducks.current.instanceMatrix.needsUpdate = true;
    }
    if (dogTail.current) {
      dogTail.current.rotation.z = Math.sin(t * 8) * 0.4;
    }
  });
  return (
    <group>
      {/* Water buffalo */}
      <group ref={buffalo}>
        <mesh castShadow>
          <boxGeometry args={[0.075, 0.042, 0.04]} />
          <meshStandardMaterial color="#464b52" />
        </mesh>
        <mesh position={[0.045, 0.015, 0]}>
          <boxGeometry args={[0.026, 0.025, 0.028]} />
          <meshStandardMaterial color="#3c4047" />
        </mesh>
      </group>
      {/* Ducks in single file */}
      <instancedMesh
        ref={ducks}
        args={[undefined, undefined, 4]}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial color="#fff8e3" />
      </instancedMesh>
      {/* Dog lounging near the village path */}
      <group position={[rx + 0.28, LAWN_TOP + 0.014, rz + 0.24]}>
        <mesh castShadow>
          <boxGeometry args={[0.048, 0.024, 0.026]} />
          <meshStandardMaterial color="#d89d4e" />
        </mesh>
        <mesh position={[0.026, 0.012, 0]}>
          <boxGeometry args={[0.02, 0.02, 0.02]} />
          <meshStandardMaterial color="#d89d4e" />
        </mesh>
        <mesh ref={dogTail} position={[-0.028, 0.01, 0]}>
          <boxGeometry args={[0.02, 0.008, 0.008]} />
          <meshStandardMaterial color="#c4863b" />
        </mesh>
      </group>
    </group>
  );
}

/** Floating market sampan loaded with fruit beside the lotus pond basket boat. */
function FloatingMarket({ animated }: { animated: boolean }) {
  const sampan = useRef<THREE.Group>(null);
  const [px, pz] = POND.position;
  useFrame(({ clock }) => {
    const g = sampan.current;
    if (!g) return;
    const t = animated ? clock.elapsedTime : 0;
    const a = -t * 0.22 + 1.8;
    g.position.set(
      px + Math.cos(a) * 0.16,
      LAWN_TOP + 0.014 + Math.sin(t * 2.4) * 0.005,
      pz + Math.sin(a) * 0.12,
    );
    g.rotation.set(Math.sin(t * 2) * 0.05, -a + Math.PI / 2, 0);
  });
  return (
    <group ref={sampan}>
      <mesh castShadow>
        <boxGeometry args={[0.13, 0.022, 0.048]} />
        <meshStandardMaterial color="#7b5334" />
      </mesh>
      <mesh position={[0.015, 0.02, 0]}>
        <sphereGeometry args={[0.016, 8, 6]} />
        <meshStandardMaterial color="#3ea652" />
      </mesh>
      <mesh position={[-0.02, 0.02, 0.008]}>
        <sphereGeometry args={[0.014, 8, 6]} />
        <meshStandardMaterial color="#f28b30" />
      </mesh>
      <mesh position={[-0.01, 0.024, -0.01]}>
        <sphereGeometry args={[0.013, 8, 6]} />
        <meshStandardMaterial color="#ffd447" />
      </mesh>
    </group>
  );
}

/** Periodic lion dance / village wedding parade passing along the road. */
function FestivalParade({ animated }: { animated: boolean }) {
  const circuit = useMemo(() => townCircuit(), []);
  const parade = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = parade.current;
    if (!g || circuit.length < 2) return;
    const t = animated ? clock.elapsedTime : 0;
    const cycle = t % 24;
    if (cycle > 9 || !animated) {
      g.visible = false;
      return;
    }
    g.visible = true;
    const at = ((cycle / 9) * circuit.length) % circuit.length;
    const i = Math.floor(at);
    const [x1, z1] = circuit[i];
    const [x2, z2] = circuit[(i + 1) % circuit.length];
    g.position.set(x1, LAWN_TOP + 0.02 + Math.abs(Math.sin(t * 9)) * 0.02, z1);
    g.rotation.y = Math.atan2(-(z2 - z1), x2 - x1);
  });
  return (
    <group ref={parade} visible={false}>
      <mesh position={[0.04, 0.045, 0]} castShadow>
        <boxGeometry args={[0.07, 0.06, 0.058]} />
        <meshStandardMaterial color="#e03226" />
      </mesh>
      <mesh position={[-0.03, 0.035, 0]} castShadow>
        <boxGeometry args={[0.09, 0.045, 0.046]} />
        <meshStandardMaterial color="#ffd447" />
      </mesh>
    </group>
  );
}

/** Hoi An floating river lanterns glowing on the pond at night or festivals. */
function HoiAnLanterns({
  animated,
  visible,
}: {
  animated: boolean;
  visible: boolean;
}) {
  const lanterns = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const [px, pz] = POND.position;
  useFrame(({ clock }) => {
    const mesh = lanterns.current;
    if (!mesh || !visible) return;
    const t = animated ? clock.elapsedTime : 0;
    for (let i = 0; i < 8; i++) {
      const a = t * 0.18 + (i * Math.PI) / 4;
      const r = 0.08 + (i % 3) * 0.05;
      dummy.position.set(
        px + Math.cos(a) * r,
        LAWN_TOP + 0.015 + Math.sin(t * 2 + i) * 0.004,
        pz + Math.sin(a) * r * 0.8,
      );
      dummy.rotation.set(0, a, 0);
      dummy.scale.setScalar(0.018);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  if (!visible) return null;
  return (
    <instancedMesh
      ref={lanterns}
      args={[undefined, undefined, 8]}
      frustumCulled={false}
    >
      <octahedronGeometry args={[1, 0]} />
      <meshStandardMaterial
        color="#ffcf5c"
        emissive="#ff9233"
        emissiveIntensity={1.4}
      />
    </instancedMesh>
  );
}

/** Tet season decorations: peach blossoms, apricot blossoms, and banh chung. */
function TetDecor({ visible }: { visible: boolean }) {
  const [fx, fz] = FERRIS_WHEEL.position;
  if (!visible) return null;
  return (
    <group position={[fx, LAWN_TOP, fz]}>
      {/* Peach blossom (hoa dao) */}
      <group position={[-0.24, 0, 0.22]}>
        <mesh position={[0, 0.06, 0]}>
          <cylinderGeometry args={[0.01, 0.014, 0.12, 6]} />
          <meshStandardMaterial color="#6d4a30" />
        </mesh>
        <mesh position={[0, 0.13, 0]}>
          <dodecahedronGeometry args={[0.055, 0]} />
          <meshStandardMaterial color="#ff99b8" />
        </mesh>
      </group>
      {/* Apricot blossom (hoa mai) */}
      <group position={[0.24, 0, 0.22]}>
        <mesh position={[0, 0.06, 0]}>
          <cylinderGeometry args={[0.01, 0.014, 0.12, 6]} />
          <meshStandardMaterial color="#6d4a30" />
        </mesh>
        <mesh position={[0, 0.13, 0]}>
          <dodecahedronGeometry args={[0.055, 0]} />
          <meshStandardMaterial color="#ffdf4d" />
        </mesh>
      </group>
      {/* Square banh chung tray */}
      <mesh position={[0, 0.018, 0.26]} castShadow>
        <boxGeometry args={[0.055, 0.025, 0.055]} />
        <meshStandardMaterial color="#3c8d40" />
      </mesh>
    </group>
  );
}

/** Mid-Autumn Festival: glowing star lantern and floating moon / Chi Hang glow. */
function MidAutumnDecor({
  animated,
  visible,
}: {
  animated: boolean;
  visible: boolean;
}) {
  const star = useRef<THREE.Group>(null);
  const [hx, hz] = HELIPAD.position;
  useFrame(({ clock }) => {
    if (!star.current || !visible) return;
    const t = animated ? clock.elapsedTime : 0;
    star.current.position.y = LAWN_TOP + 0.42 + Math.sin(t * 1.8) * 0.03;
    star.current.rotation.y = t * 0.7;
  });
  if (!visible) return null;
  return (
    <group ref={star} position={[hx, LAWN_TOP + 0.42, hz]}>
      <mesh>
        <octahedronGeometry args={[0.075, 0]} />
        <meshStandardMaterial
          color="#ffe066"
          emissive="#ffae34"
          emissiveIntensity={0.9}
        />
      </mesh>
      <mesh position={[0.14, 0.06, 0]}>
        <sphereGeometry args={[0.055, 14, 10]} />
        <meshStandardMaterial
          color="#fff7c2"
          emissive="#ffdf6e"
          emissiveIntensity={0.75}
        />
      </mesh>
    </group>
  );
}

/** Flood puddle sheen over the village road during heavy rain or flood event. */
function FloodRoad({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <mesh
      position={[0, LAWN_TOP + 0.004, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      receiveShadow
    >
      <ringGeometry args={[0.35, 1.45, 24]} />
      <meshStandardMaterial
        color="#56b3d6"
        transparent
        opacity={0.34}
        roughness={0.12}
      />
    </mesh>
  );
}

/** Twinkling fireflies (dom dom) drifting over the park at night. */
function NightFireflies({
  animated,
  visible,
}: {
  animated: boolean;
  visible: boolean;
}) {
  const flies = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const mesh = flies.current;
    if (!mesh || !visible) return;
    const t = animated ? clock.elapsedTime : 0;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + t * 0.14;
      const r = 1.65 + (i % 3) * 0.35 + Math.sin(t * 0.9 + i) * 0.08;
      const y = LAWN_TOP + 0.14 + Math.sin(t * 2.4 + i * 1.3) * 0.06;
      const s = 0.6 + Math.max(0, Math.sin(t * 4.5 + i * 2.1)) * 0.8;
      dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  if (!visible) return null;
  return (
    <instancedMesh ref={flies} args={[undefined, undefined, 18]}>
      <sphereGeometry args={[0.014, 6, 5]} />
      <meshBasicMaterial color="#e8ff7a" toneMapped={false} />
    </instancedMesh>
  );
}

const FLOWER_COLORS = ["#ffbe3b", "#e8384f", "#ff7eb6"];

/** Fills the inner park quadrants and roundabout rim with Vietnamese park life. */
function InnerParkDecor({
  animated,
  night,
}: {
  animated: boolean;
  night: boolean;
}) {
  const flowerBeds = useMemo(() => {
    const spots: { x: number; z: number; color: string }[] = [];
    // Continuous flowerbed strips along the roundabout rim (yellow, red, pink).
    for (let side = 0; side < 4; side++) {
      for (const degOffset of [-25, -18, -12, -5, 5, 12, 18, 25]) {
        const rad = ((side * 90 + degOffset) * Math.PI) / 180;
        spots.push({
          x: Math.cos(rad) * 1.71,
          z: Math.sin(rad) * 1.71,
          color:
            FLOWER_COLORS[Math.abs(side + degOffset) % FLOWER_COLORS.length],
        });
      }
    }
    for (let corner = 0; corner < 4; corner++) {
      for (const dist of [2.04, 2.52]) {
        for (const across of [-0.24, 0.24]) {
          const [x, z] = avenuePoint(corner, dist, across);
          spots.push({
            x,
            z,
            color:
              FLOWER_COLORS[
                (corner + (across > 0 ? 2 : 0)) % FLOWER_COLORS.length
              ],
          });
        }
      }
    }
    return spots;
  }, []);

  const ringPalms = useMemo(() => {
    const list: { x: number; z: number; coconut: boolean; angle: number }[] =
      [];
    for (let side = 0; side < 4; side++) {
      for (const [idx, degOffset] of [-22, -6, 6, 22].entries()) {
        const rad = ((side * 90 + degOffset) * Math.PI) / 180;
        list.push({
          x: Math.cos(rad) * 1.78,
          z: Math.sin(rad) * 1.78,
          coconut: idx % 2 === 0,
          angle: rad,
        });
      }
    }
    return list;
  }, []);

  const ringFlags = useMemo(() => {
    const list: { x: number; z: number; rotY: number }[] = [];
    for (let side = 0; side < 4; side++) {
      for (const degOffset of [-16, -8, 0, 8, 16]) {
        const rad = ((side * 90 + degOffset) * Math.PI) / 180;
        list.push({
          x: Math.cos(rad) * 1.69,
          z: Math.sin(rad) * 1.69,
          rotY: -rad + Math.PI / 2,
        });
      }
    }
    return list;
  }, []);

  const bushSpots = useMemo(() => {
    const spots: { x: number; z: number; scale: number; color: string }[] = [];
    const palette = ["#48a64d", "#64bf52", "#3b8a42", "#e8a838"];
    for (let corner = 0; corner < 4; corner++) {
      for (const [dist, across, sc] of [
        [2.72, -0.45, 1.2],
        [2.72, 0.45, 1.2],
        [3.05, -0.42, 1.05],
        [3.05, 0.42, 1.05],
        [2.32, -0.82, 1.1],
        [2.32, 0.82, 1.1],
        [1.92, -0.48, 0.95],
        [1.92, 0.48, 0.95],
      ] as const) {
        const [x, z] = avenuePoint(corner, dist, across);
        spots.push({
          x,
          z,
          scale: sc,
          color: palette[(corner + Math.round(dist * 10)) % palette.length],
        });
      }
    }
    return spots;
  }, []);

  const oldQuarterSpots = useMemo(() => {
    const hoiAn: {
      x: number;
      z: number;
      rotY: number;
      roofColor: string;
      scale: number;
    }[] = [];
    const tubes: { x: number; z: number; rotY: number; scale: number }[] = [];
    const pavilions: { x: number; z: number; rotY: number; scale: number }[] =
      [];
    const villas: { x: number; z: number; rotY: number; scale: number }[] = [];
    const moderns: { x: number; z: number; rotY: number; scale: number }[] = [];
    const roofs = ["#c4422c", "#2d7d6f", "#c97a28", "#9e3a28"];
    // Asymmetric, varied-scale clusters per side (never a uniform grid).
    const sideConfigs: readonly (readonly [number, number, number])[][] = [
      [
        [-1.82, 3, 1.15],
        [-1.24, 0, 1.05],
        [-0.36, 4, 1.12],
        [0.86, 1, 1.18],
        [1.76, 2, 1.1],
      ],
      [
        [-1.78, 4, 1.15],
        [-0.84, 2, 1.12],
        [0.24, 3, 1.18],
        [1.12, 1, 1.08],
        [1.82, 0, 1.02],
      ],
      [
        [-1.8, 1, 1.14],
        [-1.08, 3, 1.18],
        [-0.18, 0, 1.05],
        [0.92, 4, 1.16],
        [1.78, 2, 1.1],
      ],
      [
        [-1.76, 2, 1.12],
        [-0.88, 4, 1.15],
        [0.16, 1, 1.16],
        [1.06, 0, 1.08],
        [1.8, 3, 1.18],
      ],
    ];
    for (let side = 0; side < 4; side++) {
      const rotY =
        side === 0
          ? Math.PI
          : side === 1
            ? -Math.PI / 2
            : side === 2
              ? 0
              : Math.PI / 2;
      for (const [idx, [along, kind, sc]] of sideConfigs[side].entries()) {
        const [x, z] = lawnPoint(side, along, 0.22);
        if (kind === 0) {
          hoiAn.push({
            x,
            z,
            rotY,
            roofColor: roofs[(side + idx) % roofs.length],
            scale: sc,
          });
        } else if (kind === 1) {
          tubes.push({ x, z, rotY, scale: sc });
        } else if (kind === 2) {
          pavilions.push({ x, z, rotY, scale: sc });
        } else if (kind === 3) {
          villas.push({ x, z, rotY, scale: sc });
        } else {
          moderns.push({ x, z, rotY, scale: sc });
        }
      }
    }
    return { hoiAn, tubes, pavilions, villas, moderns };
  }, []);

  const tamQuanGates = useMemo(() => {
    return [0, 1, 2, 3].map((corner) => {
      const [x, z] = avenuePoint(corner, 1.98, 0);
      const [dx, dz] = cornerDirection(corner);
      return { corner, x, z, rotY: Math.atan2(dx, dz) };
    });
  }, []);

  const hoiAnBodies = useRef<THREE.InstancedMesh>(null);
  const hoiAnTrims = useRef<THREE.InstancedMesh>(null);
  const tubeMesh = useRef<THREE.InstancedMesh>(null);
  const pavilionMesh = useRef<THREE.InstancedMesh>(null);
  const villaMesh = useRef<THREE.InstancedMesh>(null);
  const modernMesh = useRef<THREE.InstancedMesh>(null);

  const hoiAnGeo = useMemo(() => hoiAnHouse(night), [night]);
  const tubeGeo = useMemo(() => oldQuarterTubeHouse(night), [night]);
  const pavilionGeo = useMemo(() => villagePavilionGeo(night), [night]);
  const villaGeo = useMemo(() => colonialVillaGeo(night), [night]);
  const modernGeo = useMemo(() => modernShophouseGeo(night), [night]);

  useEffect(
    () => () => {
      hoiAnGeo.body.dispose();
      hoiAnGeo.trim.dispose();
      tubeGeo.dispose();
      pavilionGeo.dispose();
      villaGeo.dispose();
      modernGeo.dispose();
    },
    [hoiAnGeo, tubeGeo, pavilionGeo, villaGeo, modernGeo],
  );

  useEffect(() => {
    const hb = hoiAnBodies.current;
    const ht = hoiAnTrims.current;
    const obj = new THREE.Object3D();
    const col = new THREE.Color();
    if (hb && ht) {
      for (let i = 0; i < oldQuarterSpots.hoiAn.length; i++) {
        const s = oldQuarterSpots.hoiAn[i];
        obj.position.set(s.x, LAWN_TOP, s.z);
        obj.rotation.set(0, s.rotY, 0);
        obj.scale.setScalar(s.scale);
        obj.updateMatrix();
        hb.setMatrixAt(i, obj.matrix);
        ht.setMatrixAt(i, obj.matrix);
        col.set(s.roofColor);
        ht.setColorAt(i, col);
      }
      hb.instanceMatrix.needsUpdate = true;
      ht.instanceMatrix.needsUpdate = true;
      if (ht.instanceColor) ht.instanceColor.needsUpdate = true;
    }
    const applyGroup = (
      mesh: THREE.InstancedMesh | null,
      items: readonly { x: number; z: number; rotY: number; scale: number }[],
    ) => {
      if (!mesh) return;
      for (let i = 0; i < items.length; i++) {
        const s = items[i];
        obj.position.set(s.x, LAWN_TOP, s.z);
        obj.rotation.set(0, s.rotY, 0);
        obj.scale.setScalar(s.scale);
        obj.updateMatrix();
        mesh.setMatrixAt(i, obj.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    applyGroup(tubeMesh.current, oldQuarterSpots.tubes);
    applyGroup(pavilionMesh.current, oldQuarterSpots.pavilions);
    applyGroup(villaMesh.current, oldQuarterSpots.villas);
    applyGroup(modernMesh.current, oldQuarterSpots.moderns);
  }, [oldQuarterSpots]);

  const bushes = useRef<THREE.InstancedMesh>(null);
  const walkers = useRef<THREE.InstancedMesh>(null);
  const walkerHats = useRef<THREE.InstancedMesh>(null);
  const marketBoats = useRef<THREE.Group>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const mesh = bushes.current;
    if (!mesh) return;
    const obj = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < bushSpots.length; i++) {
      const b = bushSpots[i];
      obj.position.set(b.x, LAWN_TOP + 0.03 * b.scale, b.z);
      obj.rotation.set(0, i * 0.9, 0);
      obj.scale.set(b.scale, b.scale * 0.8, b.scale);
      obj.updateMatrix();
      mesh.setMatrixAt(i, obj.matrix);
      col.set(b.color);
      mesh.setColorAt(i, col);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [bushSpots]);

  useFrame(({ clock }) => {
    const t = animated ? clock.elapsedTime : 0;
    const wBody = walkers.current;
    const wHat = walkerHats.current;
    if (wBody && wHat) {
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + t * 0.22;
        const r = 1.65;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        const bob = animated ? Math.abs(Math.sin(t * 7 + i)) * 0.008 : 0;
        dummy.position.set(x, LAWN_TOP + 0.024 + bob, z);
        dummy.rotation.set(0, -a, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        wBody.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, LAWN_TOP + 0.056 + bob, z);
        dummy.updateMatrix();
        wHat.setMatrixAt(i, dummy.matrix);
      }
      wBody.instanceMatrix.needsUpdate = true;
      wHat.instanceMatrix.needsUpdate = true;
    }
    if (marketBoats.current) {
      marketBoats.current.position.x = Math.sin(t * 0.5) * 0.035;
      marketBoats.current.position.y =
        0.014 + (animated ? Math.sin(t * 2.2) * 0.003 : 0);
    }
  });

  const ringLanterns = useMemo(() => {
    const list: { x: number; z: number }[] = [];
    for (let side = 0; side < 4; side++) {
      for (const degOffset of [-10, 10]) {
        const rad = ((side * 90 + degOffset) * Math.PI) / 180;
        list.push({
          x: Math.cos(rad) * 1.69,
          z: Math.sin(rad) * 1.69,
        });
      }
    }
    return list;
  }, []);

  const plazaBollards = useMemo(() => {
    const list: { x: number; z: number }[] = [];
    for (let side = 0; side < 4; side++) {
      for (const degOffset of [-19, 19]) {
        const rad = ((side * 90 + degOffset) * Math.PI) / 180;
        list.push({
          x: Math.cos(rad) * 1.32,
          z: Math.sin(rad) * 1.32,
        });
      }
    }
    return list;
  }, []);

  const flowerHeads = useRef<THREE.InstancedMesh>(null);
  const flowerBases = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const heads = flowerHeads.current;
    const bases = flowerBases.current;
    if (!heads || !bases) return;
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < flowerBeds.length; i++) {
      const spot = flowerBeds[i];
      dummy.position.set(spot.x, LAWN_TOP + 0.014, spot.z);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bases.setMatrixAt(i, dummy.matrix);

      dummy.position.set(spot.x, LAWN_TOP + 0.036, spot.z);
      dummy.updateMatrix();
      heads.setMatrixAt(i, dummy.matrix);
      col.set(spot.color);
      heads.setColorAt(i, col);
    }
    bases.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
  }, [flowerBeds]);

  const [pavX, pavZ] = avenuePoint(0, 2.18, 0.56);
  const [teaX, teaZ] = avenuePoint(1, 2.18, -0.56);
  const [rockX, rockZ] = avenuePoint(1, 2.18, 0.56);
  const [steleX, steleZ] = avenuePoint(2, 2.18, 0.56);
  const [koiX, koiZ] = avenuePoint(3, 2.18, 0.56);

  const bambooSpots = useMemo(
    () => [
      avenuePoint(0, 2.18, -0.56),
      avenuePoint(2, 2.18, -0.56),
      avenuePoint(3, 2.18, -0.56),
    ],
    [],
  );

  return (
    <group>
      {/* Three alternating detailed Old Quarter building styles */}
      <instancedMesh
        ref={hoiAnBodies}
        geometry={hoiAnGeo.body}
        args={[undefined, undefined, oldQuarterSpots.hoiAn.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial vertexColors roughness={0.85} />
      </instancedMesh>
      <instancedMesh
        ref={hoiAnTrims}
        geometry={hoiAnGeo.trim}
        args={[undefined, undefined, oldQuarterSpots.hoiAn.length]}
        castShadow
      >
        <meshStandardMaterial vertexColors roughness={0.75} />
      </instancedMesh>
      <instancedMesh
        ref={tubeMesh}
        geometry={tubeGeo}
        args={[undefined, undefined, oldQuarterSpots.tubes.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial vertexColors roughness={0.8} />
      </instancedMesh>
      <instancedMesh
        ref={pavilionMesh}
        geometry={pavilionGeo}
        args={[undefined, undefined, oldQuarterSpots.pavilions.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial vertexColors roughness={0.78} />
      </instancedMesh>
      <instancedMesh
        ref={villaMesh}
        geometry={villaGeo}
        args={[undefined, undefined, oldQuarterSpots.villas.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial vertexColors roughness={0.8} />
      </instancedMesh>
      <instancedMesh
        ref={modernMesh}
        geometry={modernGeo}
        args={[undefined, undefined, oldQuarterSpots.moderns.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial vertexColors roughness={0.76} />
      </instancedMesh>

      {/* Four Tam Quan heritage gates spanning the 4 avenues */}
      {tamQuanGates.map(({ corner, x, z, rotY }) => (
        <group
          key={`tq-${corner}`}
          position={[x, LAWN_TOP, z]}
          rotation={[0, rotY, 0]}
        >
          {[-0.17, 0.17].map((px) => (
            <mesh key={px} position={[px, 0.11, 0]} castShadow>
              <boxGeometry args={[0.036, 0.22, 0.036]} />
              <meshStandardMaterial color={LACQUER} roughness={0.75} />
            </mesh>
          ))}
          <mesh position={[0, 0.21, 0]} castShadow>
            <boxGeometry args={[0.39, 0.03, 0.044]} />
            <meshStandardMaterial color={LACQUER} roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.245, 0]} castShadow>
            <boxGeometry args={[0.26, 0.045, 0.068]} />
            <meshStandardMaterial color="#b9482e" roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.278, 0]}>
            <sphereGeometry args={[0.018, 8, 6]} />
            <meshStandardMaterial color={GOLD} />
          </mesh>
        </group>
      ))}

      {/* Lush park shrubs filling outer corner lawns */}
      <instancedMesh
        ref={bushes}
        args={[undefined, undefined, bushSpots.length]}
        castShadow
      >
        <dodecahedronGeometry args={[0.055, 0]} />
        <meshStandardMaterial roughness={0.82} />
      </instancedMesh>

      {/* Roundabout and avenue flower beds */}
      <instancedMesh
        ref={flowerBases}
        args={[undefined, undefined, flowerBeds.length]}
        receiveShadow
      >
        <cylinderGeometry args={[0.056, 0.062, 0.024, 8]} />
        <meshStandardMaterial color={STONE} roughness={0.85} />
      </instancedMesh>
      <instancedMesh
        ref={flowerHeads}
        args={[undefined, undefined, flowerBeds.length]}
        castShadow
      >
        <dodecahedronGeometry args={[0.044, 0]} />
        <meshStandardMaterial roughness={0.75} />
      </instancedMesh>

      {/* Roundabout warm park lanterns */}
      {ringLanterns.map(({ x, z }) => (
        <group
          key={`rl-${x.toFixed(2)}-${z.toFixed(2)}`}
          position={[x, LAWN_TOP, z]}
        >
          <mesh position={[0, 0.075, 0]} castShadow>
            <cylinderGeometry args={[0.007, 0.01, 0.15, 6]} />
            <meshStandardMaterial color="#373c44" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.16, 0]}>
            <sphereGeometry args={[0.019, 8, 6]} />
            <meshStandardMaterial
              color="#ffe28a"
              emissive="#ff9f33"
              emissiveIntensity={0.75}
            />
          </mesh>
        </group>
      ))}

      {/* Inner Vietnam map plaza golden bollards */}
      {plazaBollards.map(({ x, z }) => (
        <group
          key={`pb-${x.toFixed(2)}-${z.toFixed(2)}`}
          position={[x, LAWN_TOP, z]}
        >
          <mesh position={[0, 0.024, 0]} castShadow>
            <cylinderGeometry args={[0.012, 0.016, 0.048, 8]} />
            <meshStandardMaterial color={LACQUER} roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.054, 0]}>
            <sphereGeometry args={[0.013, 8, 6]} />
            <meshStandardMaterial
              color={GOLD}
              metalness={0.3}
              roughness={0.4}
            />
          </mesh>
        </group>
      ))}

      {/* Corner 0: Octagonal Vietnamese rest pavilion */}
      <group position={[pavX, LAWN_TOP, pavZ]}>
        <mesh position={[0, 0.012, 0]} receiveShadow>
          <cylinderGeometry args={[0.13, 0.14, 0.024, 8]} />
          <meshStandardMaterial color={STONE} roughness={0.85} />
        </mesh>
        {[0, 1, 2, 3].map((p) => {
          const a = (p * Math.PI) / 2 + Math.PI / 4;
          return (
            <mesh
              key={p}
              position={[Math.cos(a) * 0.085, 0.08, Math.sin(a) * 0.085]}
              castShadow
            >
              <cylinderGeometry args={[0.009, 0.011, 0.12, 6]} />
              <meshStandardMaterial color={LACQUER} roughness={0.75} />
            </mesh>
          );
        })}
        <mesh position={[0, 0.165, 0]} castShadow>
          <coneGeometry args={[0.15, 0.075, 8]} />
          <meshStandardMaterial color="#b9482e" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.21, 0]}>
          <sphereGeometry args={[0.016, 8, 6]} />
          <meshStandardMaterial color={GOLD} />
        </mesh>
      </group>

      {/* Corner 1: Sidewalk iced tea stall */}
      <group position={[teaX, LAWN_TOP, teaZ]}>
        <mesh position={[0, 0.008, 0]} receiveShadow>
          <cylinderGeometry args={[0.11, 0.115, 0.016, 10]} />
          <meshStandardMaterial color="#d8ccb8" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.032, 0]} castShadow>
          <boxGeometry args={[0.07, 0.032, 0.05]} />
          <meshStandardMaterial color="#7d4f2e" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.1, 0]}>
          <cylinderGeometry args={[0.006, 0.006, 0.16, 6]} />
          <meshStandardMaterial color="#4a4e54" />
        </mesh>
        <mesh position={[0, 0.175, 0]} castShadow>
          <coneGeometry args={[0.105, 0.045, 8]} />
          <meshStandardMaterial color="#d94538" roughness={0.75} />
        </mesh>
        {[-0.06, 0.06].map((sx) => (
          <mesh key={sx} position={[sx, 0.024, 0.04]} castShadow>
            <boxGeometry args={[0.026, 0.018, 0.026]} />
            <meshStandardMaterial color="#2f7fd4" roughness={0.7} />
          </mesh>
        ))}
      </group>

      {/* Corner 1: Ornamental rockery garden */}
      <group position={[rockX, LAWN_TOP, rockZ]}>
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <cylinderGeometry args={[0.12, 0.125, 0.02, 12]} />
          <meshStandardMaterial color="#3c9db8" roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.055, 0]} castShadow>
          <dodecahedronGeometry args={[0.058, 0]} />
          <meshStandardMaterial color="#7c7a74" roughness={0.92} />
        </mesh>
        <mesh position={[0.04, 0.04, 0.03]} castShadow>
          <dodecahedronGeometry args={[0.036, 0]} />
          <meshStandardMaterial color="#8f8c84" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.11, 0]} castShadow>
          <dodecahedronGeometry args={[0.034, 0]} />
          <meshStandardMaterial color="#4b9956" />
        </mesh>
      </group>

      {/* Corner 2: Stone stele and incense burner */}
      <group position={[steleX, LAWN_TOP, steleZ]}>
        <mesh position={[0, 0.012, 0]} receiveShadow>
          <boxGeometry args={[0.18, 0.024, 0.16]} />
          <meshStandardMaterial color={STONE} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.085, -0.025]} castShadow>
          <boxGeometry args={[0.08, 0.12, 0.024]} />
          <meshStandardMaterial color="#9c9383" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.155, -0.025]} castShadow>
          <boxGeometry args={[0.11, 0.024, 0.045]} />
          <meshStandardMaterial color="#a6432e" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.042, 0.04]} castShadow>
          <cylinderGeometry args={[0.024, 0.018, 0.036, 8]} />
          <meshStandardMaterial
            color="#c89a3e"
            metalness={0.35}
            roughness={0.45}
          />
        </mesh>
      </group>

      {/* Corner 3: Red arch bridge over koi pond */}
      <group position={[koiX, LAWN_TOP, koiZ]}>
        <mesh position={[0, 0.008, 0]} receiveShadow>
          <cylinderGeometry args={[0.13, 0.135, 0.016, 14]} />
          <meshStandardMaterial color="#3798b4" roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.032, 0]} castShadow>
          <boxGeometry args={[0.16, 0.018, 0.065]} />
          <meshStandardMaterial color="#c93b2b" roughness={0.72} />
        </mesh>
        {[-0.028, 0.028].map((rz) => (
          <mesh key={rz} position={[0, 0.052, rz]} castShadow>
            <boxGeometry args={[0.16, 0.012, 0.008]} />
            <meshStandardMaterial color={GOLD} roughness={0.5} />
          </mesh>
        ))}
      </group>

      {/* Bamboo groves and village well (gieng lang) */}
      {bambooSpots.map(([bx, bz], idx) => (
        <group key={`${bx}-${bz}`} position={[bx, LAWN_TOP, bz]}>
          <mesh position={[0, 0.01, 0]} receiveShadow>
            <cylinderGeometry args={[0.1, 0.11, 0.02, 8]} />
            <meshStandardMaterial color="#87a660" roughness={0.9} />
          </mesh>
          {[
            [-0.035, -0.02, 0.17],
            [0.025, -0.03, 0.2],
            [0.04, 0.025, 0.15],
            [-0.02, 0.035, 0.18],
          ].map(([ox, oz, h]) => (
            <group key={`${ox}-${oz}`} position={[ox, 0.02, oz]}>
              <mesh position={[0, h / 2, 0]} castShadow>
                <cylinderGeometry args={[0.007, 0.009, h, 6]} />
                <meshStandardMaterial color="#589b44" roughness={0.75} />
              </mesh>
              <mesh position={[0, h, 0]} castShadow>
                <dodecahedronGeometry args={[0.026, 0]} />
                <meshStandardMaterial color="#468e49" roughness={0.8} />
              </mesh>
            </group>
          ))}
          {idx === 0 && (
            <group position={[0.08, 0.01, 0.06]}>
              <mesh position={[0, 0.016, 0]} castShadow>
                <cylinderGeometry args={[0.042, 0.046, 0.032, 10]} />
                <meshStandardMaterial color="#a8553a" roughness={0.88} />
              </mesh>
              <mesh position={[0, 0.03, 0]}>
                <cylinderGeometry args={[0.03, 0.03, 0.006, 10]} />
                <meshStandardMaterial color="#3798b4" roughness={0.25} />
              </mesh>
              {[-0.032, 0.032].map((px) => (
                <mesh key={px} position={[px, 0.055, 0]}>
                  <cylinderGeometry args={[0.004, 0.004, 0.06, 5]} />
                  <meshStandardMaterial color="#6d4a30" />
                </mesh>
              ))}
              <mesh position={[0, 0.09, 0]} castShadow>
                <coneGeometry args={[0.05, 0.03, 4]} />
                <meshStandardMaterial color="#b9482e" roughness={0.75} />
              </mesh>
            </group>
          )}
        </group>
      ))}

      {/* Coconut and areca palm trees alternating along the roundabout rim */}
      {ringPalms.map(({ x, z, coconut, angle }) => (
        <group
          key={`palm-${x.toFixed(2)}-${z.toFixed(2)}`}
          position={[x, LAWN_TOP, z]}
          rotation={[0, -angle, 0]}
        >
          {coconut ? (
            <group>
              <mesh
                position={[0.012, 0.09, 0]}
                rotation={[0, 0, -0.18]}
                castShadow
              >
                <cylinderGeometry args={[0.009, 0.015, 0.18, 6]} />
                <meshStandardMaterial color="#7b5234" roughness={0.9} />
              </mesh>
              {[0, 1, 2, 3, 4].map((f) => {
                const fa = (f * Math.PI * 2) / 5;
                return (
                  <mesh
                    key={f}
                    position={[
                      0.024 + Math.cos(fa) * 0.036,
                      0.175,
                      Math.sin(fa) * 0.036,
                    ]}
                    rotation={[Math.sin(fa) * 0.45, -fa, -0.35]}
                    castShadow
                  >
                    <boxGeometry args={[0.075, 0.008, 0.022]} />
                    <meshStandardMaterial color="#4ca64f" roughness={0.75} />
                  </mesh>
                );
              })}
            </group>
          ) : (
            <group>
              <mesh position={[0, 0.11, 0]} castShadow>
                <cylinderGeometry args={[0.006, 0.009, 0.22, 6]} />
                <meshStandardMaterial color="#8d9b58" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.22, 0]} castShadow>
                <dodecahedronGeometry args={[0.032, 0]} />
                <meshStandardMaterial color="#5eb857" roughness={0.75} />
              </mesh>
            </group>
          )}
        </group>
      ))}

      {/* Strings of small red flags with yellow stars along the roundabout */}
      {ringFlags.map(({ x, z, rotY }) => (
        <group
          key={`flag-${x.toFixed(2)}-${z.toFixed(2)}`}
          position={[x, LAWN_TOP + 0.125, z]}
          rotation={[0, rotY, 0]}
        >
          <mesh>
            <boxGeometry args={[0.044, 0.028, 0.004]} />
            <meshStandardMaterial color="#da251d" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0, 0.003]}>
            <octahedronGeometry args={[0.007, 0]} />
            <meshStandardMaterial color="#ffdf33" />
          </mesh>
        </group>
      ))}

      {/* Animated pedestrians wearing non la strolling around the roundabout */}
      <instancedMesh ref={walkers} args={[undefined, undefined, 4]}>
        <capsuleGeometry args={[0.013, 0.022, 4, 6]} />
        <meshStandardMaterial color="#3c8dad" roughness={0.75} />
      </instancedMesh>
      <instancedMesh ref={walkerHats} args={[undefined, undefined, 4]}>
        <coneGeometry args={[0.024, 0.016, 10]} />
        <meshStandardMaterial color="#f1dda0" roughness={0.7} />
      </instancedMesh>

      {/* Side 0: Ben Thanh Market clock tower hall */}
      <group
        position={[
          lawnPoint(0, 0, 1.05)[0],
          LAWN_TOP,
          lawnPoint(0, 0, 1.05)[1],
        ]}
      >
        <mesh position={[0, 0.055, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.36, 0.11, 0.18]} />
          <meshStandardMaterial color="#f5e3b8" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.125, 0]} castShadow>
          <boxGeometry args={[0.38, 0.03, 0.2]} />
          <meshStandardMaterial color="#c4422c" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.17, 0]} castShadow>
          <boxGeometry args={[0.11, 0.14, 0.11]} />
          <meshStandardMaterial color="#f5e3b8" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.255, 0]} castShadow>
          <coneGeometry args={[0.085, 0.05, 4]} />
          <meshStandardMaterial color="#c4422c" roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.185, 0.058]}>
          <cylinderGeometry args={[0.026, 0.026, 0.008, 12]} />
          <meshStandardMaterial color="#fffdf5" />
        </mesh>
      </group>

      {/* Side 1: Khue Van Cac crimson & gold pavilion */}
      <group
        position={[
          lawnPoint(1, 0, 1.05)[0],
          LAWN_TOP,
          lawnPoint(1, 0, 1.05)[1],
        ]}
        rotation={[0, Math.PI / 2, 0]}
      >
        <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.24, 0.09, 0.16]} />
          <meshStandardMaterial color={STONE} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.13, 0]} castShadow>
          <boxGeometry args={[0.16, 0.08, 0.14]} />
          <meshStandardMaterial color={LACQUER} roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.19, 0]} castShadow>
          <coneGeometry args={[0.14, 0.06, 4]} />
          <meshStandardMaterial color="#b9482e" roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.13, 0.072]}>
          <cylinderGeometry args={[0.024, 0.024, 0.008, 12]} />
          <meshStandardMaterial color={GOLD} />
        </mesh>
      </group>

      {/* Side 2: Grand Lotus Pool & Gazebo */}
      <group
        position={[
          lawnPoint(2, 0, 1.05)[0],
          LAWN_TOP,
          lawnPoint(2, 0, 1.05)[1],
        ]}
      >
        <mesh position={[0, 0.008, 0]} receiveShadow>
          <cylinderGeometry args={[0.19, 0.2, 0.016, 16]} />
          <meshStandardMaterial color={STONE} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.018, 0]}>
          <cylinderGeometry args={[0.165, 0.165, 0.008, 16]} />
          <meshStandardMaterial color="#37a89a" roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.06, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.046, 0.08, 8]} />
          <meshStandardMaterial color={LACQUER} />
        </mesh>
        <mesh position={[0, 0.125, 0]} castShadow>
          <coneGeometry args={[0.11, 0.055, 8]} />
          <meshStandardMaterial color="#b9482e" />
        </mesh>
      </group>

      {/* Side 3: Night Market Lantern Arches */}
      <group
        position={[
          lawnPoint(3, 0, 1.05)[0],
          LAWN_TOP,
          lawnPoint(3, 0, 1.05)[1],
        ]}
        rotation={[0, Math.PI / 2, 0]}
      >
        {[-0.12, 0, 0.12].map((ax) => (
          <group key={ax} position={[ax, 0, 0]}>
            {[-0.08, 0.08].map((pz) => (
              <mesh key={pz} position={[0, 0.065, pz]} castShadow>
                <cylinderGeometry args={[0.007, 0.009, 0.13, 6]} />
                <meshStandardMaterial color={LACQUER} />
              </mesh>
            ))}
            <mesh position={[0, 0.13, 0]}>
              <boxGeometry args={[0.012, 0.012, 0.18]} />
              <meshStandardMaterial color={GOLD} />
            </mesh>
            <mesh position={[0, 0.11, 0]}>
              <sphereGeometry args={[0.022, 8, 6]} />
              <meshStandardMaterial
                color="#ff4d38"
                emissive="#ff7a29"
                emissiveIntensity={0.85}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Corner 0: Floating market (Cho noi) canal with fruit-laden boats */}
      <group
        position={[
          avenuePoint(0, 2.48, 0.56)[0],
          LAWN_TOP,
          avenuePoint(0, 2.48, 0.56)[1],
        ]}
        scale={1.38}
      >
        <mesh position={[0, 0.008, 0]} receiveShadow>
          <boxGeometry args={[0.28, 0.014, 0.14]} />
          <meshStandardMaterial color="#37a89a" roughness={0.25} />
        </mesh>
        <group ref={marketBoats} position={[0, 0.014, 0]}>
          {[-0.065, 0.015, 0.08].map((bx, idx) => (
            <group key={bx} position={[bx, 0.01, idx === 1 ? 0.025 : -0.02]}>
              <mesh castShadow>
                <boxGeometry args={[0.065, 0.016, 0.028]} />
                <meshStandardMaterial color="#8a5a2b" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.015, 0]}>
                <sphereGeometry args={[0.012, 6, 5]} />
                <meshStandardMaterial
                  color={
                    idx === 0 ? "#48b04f" : idx === 1 ? "#ffbe3b" : "#f05a7e"
                  }
                />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* Street food carts (Xe pho, Xe banh mi) and sidewalk cafe with red/blue stools */}
      {[
        { pos: avenuePoint(0, 2.5, -0.56), awning: "#d93829", pot: true },
        { pos: avenuePoint(2, 2.5, 0.56), awning: "#f4b942", pot: false },
      ].map(({ pos, awning, pot }) => (
        <group key={awning} position={[pos[0], LAWN_TOP, pos[1]]}>
          <mesh position={[0, 0.032, 0]} castShadow>
            <boxGeometry args={[0.09, 0.055, 0.055]} />
            <meshStandardMaterial color="#dfe6eb" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.075, 0]} castShadow>
            <boxGeometry args={[0.105, 0.016, 0.07]} />
            <meshStandardMaterial color={awning} roughness={0.65} />
          </mesh>
          {pot && (
            <mesh position={[0.02, 0.066, 0]}>
              <cylinderGeometry args={[0.014, 0.014, 0.016, 8]} />
              <meshStandardMaterial
                color="#b8c0c8"
                metalness={0.5}
                roughness={0.3}
              />
            </mesh>
          )}
        </group>
      ))}

      {/* Sidewalk cafe with red and blue plastic stools (ghe nhua xanh do) */}
      <group
        position={[
          avenuePoint(3, 2.5, 0.56)[0],
          LAWN_TOP,
          avenuePoint(3, 2.5, 0.56)[1],
        ]}
      >
        <mesh position={[0, 0.025, 0]} castShadow>
          <boxGeometry args={[0.065, 0.032, 0.048]} />
          <meshStandardMaterial color="#7d4f2e" roughness={0.85} />
        </mesh>
        {[
          [-0.055, -0.02, "#e03a3e"],
          [0.055, -0.02, "#2f7fd4"],
          [-0.05, 0.035, "#2f7fd4"],
          [0.05, 0.035, "#e03a3e"],
        ].map(([sx, sz, color]) => (
          <mesh
            key={`${sx}-${sz}`}
            position={[sx as number, 0.016, sz as number]}
            castShadow
          >
            <boxGeometry args={[0.022, 0.018, 0.022]} />
            <meshStandardMaterial color={color as string} roughness={0.65} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function VietnamTown({
  animated,
  state,
}: {
  animated: boolean;
  state: PublicState | null;
}) {
  const [fx, fz] = FERRIS_WHEEL.position;
  const { lighting } = useSettings();
  const night = nightAt(lighting, state?.round);
  const season = seasonFor(state?.round);
  const sky = skyFor(state);
  const eventKind = state?.worldEvent?.kind;
  const showHoiAn = night || eventKind === "concert" || eventKind === "tet";
  const showTet = season === "spring" || eventKind === "tet";
  const showFlood = sky === "rain" || sky === "storm" || eventKind === "flood";
  const showMidAutumn = season === "autumn";

  return (
    <group>
      <VillageHouse />
      <OnePillarPagoda />
      <LotusPond animated={animated} />
      <RiceTerraces animated={animated} />
      <InnerParkDecor animated={animated} night={night} />
      <Cyclo animated={animated} />
      <MotorbikeConvoy animated={animated} />
      <StreetVendor animated={animated} />
      <VillageAnimals animated={animated} />
      <FloatingMarket animated={animated} />
      <FestivalParade animated={animated} />
      <HoiAnLanterns animated={animated} visible={showHoiAn} />
      <NightFireflies animated={animated} visible={showHoiAn} />
      <TetDecor visible={showTet} />
      <MidAutumnDecor animated={animated} visible={showMidAutumn} />
      <FloodRoad visible={showFlood} />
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
