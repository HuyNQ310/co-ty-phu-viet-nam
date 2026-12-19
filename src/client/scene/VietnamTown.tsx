import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { PublicState } from "../../shared/engine/index.js";
import { nightAt, useSettings } from "../settings/store.js";
import { seasonFor, skyFor } from "../weather.js";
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
      <RiceTerraces />
      <Cyclo animated={animated} />
      <MotorbikeConvoy animated={animated} />
      <StreetVendor animated={animated} />
      <VillageAnimals animated={animated} />
      <FloatingMarket animated={animated} />
      <FestivalParade animated={animated} />
      <HoiAnLanterns animated={animated} visible={showHoiAn} />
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
