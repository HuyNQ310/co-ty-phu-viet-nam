import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  buildingBandZ,
  faceRotation,
  LOT_TOP,
  tilePoint,
} from "./board-layout.js";
import { canvasTexture } from "./board-textures.js";
import { litFacades } from "./night.js";
import { siteGeometry } from "./vietnam-sites.js";

function marquee(multiplier: number) {
  return canvasTexture(320, 150, (c) => {
    c.beginPath();
    c.roundRect(6, 6, 308, 138, 64);
    c.fillStyle = "#271448";
    c.fill();
    c.strokeStyle = "#ffc83d";
    c.lineWidth = 10;
    c.stroke();
    c.font = "1000 110px system-ui";
    c.fillStyle = "#ffe797";
    c.fillText(`×${multiplier}`, 160, 77, 270);
  });
}
function lightCone() {
  const g = new THREE.CylinderGeometry(0.135, 0.015, 1, 16, 6, true);
  g.translate(0, 0.5, 0);
  const pos = g.getAttribute("position"),
    rgba = [];
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    rgba.push(1, 1, 1, 0.66 * (1 - y) ** 1.15);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(rgba, 4));
  return g;
}
export function ConcertLights({
  animated,
  compact = false,
}: {
  animated: boolean;
  compact?: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const cone = useMemo(lightCone, []);
  useEffect(() => () => cone.dispose(), [cone]);
  useFrame(({ clock }) => {
    group.current?.children.forEach((beam, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      beam.rotation.z =
        side *
        ((i < 2 ? 0.38 : -0.25) +
          (animated
            ? 0.46 * Math.sin(clock.elapsedTime * 3.14 + i * 0.45)
            : 0));
    });
  });
  return (
    <group ref={group} scale={compact ? 0.58 : 1}>
      {["#25edff", "#ff51cf", "#b892ff", "#ffd665"].map((color, i) => (
        <mesh
          key={color}
          geometry={cone}
          position={[(i % 2 ? 1 : -1) * (i < 2 ? 0.34 : 0.26), 0, -0.04]}
          scale={[1, i < 2 ? 0.95 : 0.78, 1]}
        >
          <meshBasicMaterial
            color={color}
            vertexColors
            transparent
            depthWrite={false}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}
// The gallery and both stages share the same two-beat light and dance cycle.
export function StageShow({
  animated,
  singer = false,
}: {
  animated: boolean;
  singer?: boolean;
}) {
  const dancer = useRef<THREE.Group>(null),
    leds = useRef<THREE.InstancedMesh>(null),
    star = useRef<THREE.Mesh>(null);
  const glow = useMemo(() => {
    const path = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5,
        r = i % 2 ? 0.024 : 0.055;
      const x = Math.sin(a) * r,
        y = Math.cos(a) * r;
      if (i === 0) path.moveTo(x, y);
      else path.lineTo(x, y);
    }
    path.closePath();
    return path;
  }, []);
  const performer = useMemo(
    () => (singer ? siteGeometry("ConcertSinger") : null),
    [singer],
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tint = useMemo(() => new THREE.Color(), []);
  useEffect(() => () => performer?.dispose(), [performer]);
  useFrame(({ clock }) => {
    const t = animated ? clock.elapsedTime * Math.PI * 2 : 0,
      beat = (1 - Math.cos(t * 2)) * 0.5;
    if (dancer.current) {
      dancer.current.position.y = 0.13 + 0.049 * beat;
      dancer.current.rotation.set(
        0.055 * Math.sin(t * 2),
        0.36 * Math.sin(t),
        0.135 * Math.sin(t),
      );
      dancer.current.scale.y = 1 + 0.075 * beat;
    }
    if (star.current) {
      star.current.rotation.z = 0.09 * Math.sin(t);
      star.current.scale.setScalar(0.7 + beat * 0.52);
    }
    const lights = leds.current;
    if (!lights) return;
    let count = 0;
    for (const side of [-1, 1])
      for (let col = 0; col < 5; col++) {
        const height =
          3 +
          Math.round(3 * (1 + Math.sin(0.84 * t + col * 1.26 + side * 0.59)));
        for (let row = 0; row < height; row++) {
          dummy.position.set(
            side * (0.097 + col * 0.033),
            0.117 + row * 0.025,
            0.004,
          );
          dummy.scale.set(0.025, 0.018, 0.01);
          dummy.updateMatrix();
          lights.setMatrixAt(count, dummy.matrix);
          lights.setColorAt(
            count++,
            tint.set(row > 5 ? "#ff499e" : row > 2 ? "#c681ff" : "#42faff"),
          );
        }
      }
    for (let i = 0; i < 15; i++) {
      const a = (i * Math.PI) / 14;
      dummy.position.set(0.36 * Math.cos(a), 0.23 + 0.36 * Math.sin(a), -0.039);
      dummy.scale.setScalar(
        0.014 + 0.017 * (0.5 + 0.5 * Math.cos(2 * t + i * 1.3)),
      );
      dummy.updateMatrix();
      lights.setMatrixAt(count, dummy.matrix);
      lights.setColorAt(count++, tint.set(i % 2 ? "#fff4ac" : "#fffaf5"));
    }
    lights.count = count;
    lights.instanceMatrix.needsUpdate = true;
    if (lights.instanceColor) lights.instanceColor.needsUpdate = true;
  });
  return (
    <>
      {performer && (
        <mesh position={[0, 0.116, 0.1]}>
          <cylinderGeometry args={[0.12, 0.12, 0.032, 28]} />
          <meshStandardMaterial
            color="#ffc928"
            emissive="#ee9221"
            emissiveIntensity={0.38}
          />
        </mesh>
      )}
      {performer && (
        <group ref={dancer}>
          <mesh geometry={performer} position={[0, -0.13, 0]} castShadow>
            <meshStandardMaterial
              vertexColors
              roughness={0.66}
              onBeforeCompile={litFacades}
            />
          </mesh>
        </group>
      )}
      <instancedMesh
        ref={leds}
        args={[undefined, undefined, 108]}
        frustumCulled={false}
      >
        <boxGeometry />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <mesh ref={star} position={[0, 0.56, 0.027]}>
        <shapeGeometry args={[glow]} />
        <meshBasicMaterial color="#ffffbc" toneMapped={false} />
      </mesh>
    </>
  );
}

const HOST_CROWD_COLORS = ["#44f5ff", "#ff439b", "#ffca38", "#a970ff"];
const HOST_CROWD_COUNT = 12;
const HOST_SPARKLE_COUNT = 8;

export function ConcertHost({
  tile,
  multiplier,
  animated,
}: {
  tile: number;
  multiplier: number;
  animated: boolean;
}) {
  const [x, z] = tilePoint(tile, 0, buildingBandZ(tile));
  const tag = useMemo(() => marquee(multiplier), [multiplier]);
  const leftBeam = useRef<THREE.Mesh>(null);
  const rightBeam = useRef<THREE.Mesh>(null);
  const crowd = useRef<THREE.InstancedMesh>(null);
  const sticks = useRef<THREE.InstancedMesh>(null);
  const sparkles = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => () => tag.dispose(), [tag]);
  useEffect(() => {
    const cMesh = crowd.current;
    const sMesh = sticks.current;
    const spMesh = sparkles.current;
    const col = new THREE.Color();
    if (cMesh && sMesh) {
      for (let i = 0; i < HOST_CROWD_COUNT; i++) {
        col.set(i % 2 === 0 ? "#382468" : "#512e94");
        cMesh.setColorAt(i, col);
        col.set(HOST_CROWD_COLORS[i % HOST_CROWD_COLORS.length]);
        sMesh.setColorAt(i, col);
      }
      if (cMesh.instanceColor) cMesh.instanceColor.needsUpdate = true;
      if (sMesh.instanceColor) sMesh.instanceColor.needsUpdate = true;
    }
    if (spMesh) {
      for (let i = 0; i < HOST_SPARKLE_COUNT; i++) {
        col.set(HOST_CROWD_COLORS[i % HOST_CROWD_COLORS.length]);
        spMesh.setColorAt(i, col);
      }
      if (spMesh.instanceColor) spMesh.instanceColor.needsUpdate = true;
    }
  }, []);
  useFrame(({ clock }) => {
    const t = animated ? clock.elapsedTime : 0;
    if (leftBeam.current) {
      leftBeam.current.rotation.z = -0.32 + Math.sin(t * 1.8) * 0.24;
      leftBeam.current.rotation.x = 0.22 + Math.cos(t * 1.2) * 0.1;
    }
    if (rightBeam.current) {
      rightBeam.current.rotation.z = 0.32 - Math.sin(t * 1.8 + 0.8) * 0.24;
      rightBeam.current.rotation.x = 0.22 + Math.cos(t * 1.2 + 0.8) * 0.1;
    }
    const spMesh = sparkles.current;
    if (spMesh) {
      for (let i = 0; i < HOST_SPARKLE_COUNT; i++) {
        const phase = ((animated ? t * 0.5 : 0) + i / HOST_SPARKLE_COUNT) % 1;
        const angle = i * 2.4 + t * 0.55;
        dummy.position.set(
          Math.cos(angle) * 0.34,
          0.32 + phase * 0.28,
          -0.06 + Math.sin(angle) * 0.14,
        );
        dummy.rotation.set(t + i, t * 1.2, 0);
        dummy.scale.setScalar(0.5 + Math.sin(phase * Math.PI) * 0.7);
        dummy.updateMatrix();
        spMesh.setMatrixAt(i, dummy.matrix);
      }
      spMesh.instanceMatrix.needsUpdate = true;
    }
    const cMesh = crowd.current;
    const sMesh = sticks.current;
    if (!cMesh || !sMesh) return;
    for (let i = 0; i < HOST_CROWD_COUNT; i++) {
      const fx = -0.38 + (i / (HOST_CROWD_COUNT - 1)) * 0.76;
      const fz = 0.245 + (i % 2) * 0.022;
      const hop = animated ? Math.abs(Math.sin(t * 5.4 + i * 0.8)) * 0.015 : 0;
      dummy.position.set(fx, 0.022 + hop, fz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      cMesh.setMatrixAt(i, dummy.matrix);

      const sway = animated ? Math.sin(t * 6.5 + i * 0.9) * 0.35 : 0;
      dummy.position.set(fx + 0.012, 0.045 + hop, fz - 0.004);
      dummy.rotation.set(0.25, 0, sway);
      dummy.updateMatrix();
      sMesh.setMatrixAt(i, dummy.matrix);
    }
    cMesh.instanceMatrix.needsUpdate = true;
    sMesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <group position={[x, LOT_TOP, z]} rotation={[0, faceRotation(tile), 0]}>
      {/* Neon perimeter frame + front monitor wedges leaving center house clear */}
      <mesh position={[0, 0.006, 0.27]}>
        <boxGeometry args={[0.94, 0.008, 0.016]} />
        <meshBasicMaterial color="#44f5ff" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.006, -0.22]}>
        <boxGeometry args={[0.94, 0.008, 0.016]} />
        <meshBasicMaterial color="#ff439b" toneMapped={false} />
      </mesh>
      {[-0.462, 0.462].map((ex) => (
        <mesh key={ex} position={[ex, 0.006, 0.025]}>
          <boxGeometry args={[0.016, 0.008, 0.5]} />
          <meshBasicMaterial color="#ff439b" toneMapped={false} />
        </mesh>
      ))}
      {[-0.24, 0.24].map((mx) => (
        <mesh
          key={`mon-${mx}`}
          position={[mx, 0.018, 0.21]}
          rotation={[-0.35, 0, 0]}
        >
          <boxGeometry args={[0.06, 0.024, 0.036]} />
          <meshStandardMaterial color="#1f1638" roughness={0.6} />
        </mesh>
      ))}
      {/* Backlit LED concert wall & concentric neon arch behind the city's house */}
      <group position={[0, 0.01, -0.2]}>
        <mesh position={[0, 0.16, -0.018]} castShadow>
          <boxGeometry args={[0.74, 0.32, 0.024]} />
          <meshStandardMaterial color="#271448" roughness={0.7} />
        </mesh>
        {[-0.24, -0.08, 0.08, 0.24].map((lx, idx) => (
          <mesh key={lx} position={[lx, 0.16, -0.003]}>
            <boxGeometry args={[0.09, 0.26, 0.006]} />
            <meshBasicMaterial
              color={idx % 2 === 0 ? "#44f5ff" : "#ff439b"}
              toneMapped={false}
            />
          </mesh>
        ))}
        <mesh position={[0, 0.28, 0.01]}>
          <torusGeometry args={[0.42, 0.02, 8, 24, Math.PI]} />
          <meshBasicMaterial color="#ff439b" toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.28, 0.022]}>
          <torusGeometry args={[0.37, 0.012, 6, 24, Math.PI]} />
          <meshBasicMaterial color="#44f5ff" toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.36, 0.02]}>
          <octahedronGeometry args={[0.042, 0]} />
          <meshBasicMaterial color="#ffca38" toneMapped={false} />
        </mesh>
      </group>
      {/* Tall flanking line-array speaker and truss towers with neon equalizers */}
      {[-0.43, 0.43].map((sx) => (
        <group key={sx} position={[sx, 0.01, -0.02]}>
          <mesh position={[0, 0.17, 0]} castShadow>
            <boxGeometry args={[0.088, 0.34, 0.088]} />
            <meshStandardMaterial color="#1f1638" roughness={0.62} />
          </mesh>
          {[0.06, 0.14, 0.22].map((sy) => (
            <mesh key={sy} position={[0, sy, 0.046]}>
              <boxGeometry args={[0.07, 0.05, 0.008]} />
              <meshStandardMaterial color="#10121a" roughness={0.45} />
            </mesh>
          ))}
          <mesh position={[0, 0.28, 0.046]}>
            <boxGeometry args={[0.074, 0.016, 0.008]} />
            <meshBasicMaterial color="#44f5ff" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.355, 0]}>
            <cylinderGeometry args={[0.026, 0.03, 0.034, 8]} />
            <meshStandardMaterial
              color="#2c2448"
              metalness={0.4}
              roughness={0.4}
            />
          </mesh>
          <mesh position={[0, 0.375, 0.014]}>
            <sphereGeometry args={[0.018, 8, 6]} />
            <meshBasicMaterial color="#ffca38" toneMapped={false} />
          </mesh>
        </group>
      ))}
      {/* Overhead truss beam spanning between the two speaker towers */}
      <mesh position={[0, 0.35, -0.02]} castShadow>
        <boxGeometry args={[0.92, 0.024, 0.032]} />
        <meshStandardMaterial color="#2b1e4d" metalness={0.4} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.35, -0.002]}>
        <boxGeometry args={[0.88, 0.01, 0.006]} />
        <meshBasicMaterial color="#44f5ff" toneMapped={false} />
      </mesh>
      <mesh ref={leftBeam} position={[-0.43, 0.37, -0.02]}>
        <coneGeometry args={[0.085, 0.4, 8, 1, true]} />
        <meshBasicMaterial
          color="#44f5ff"
          transparent
          opacity={0.16}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh ref={rightBeam} position={[0.43, 0.37, -0.02]}>
        <coneGeometry args={[0.085, 0.4, 8, 1, true]} />
        <meshBasicMaterial
          color="#ff439b"
          transparent
          opacity={0.16}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Floating festival sparkles above the stage */}
      <instancedMesh
        ref={sparkles}
        args={[undefined, undefined, HOST_SPARKLE_COUNT]}
      >
        <octahedronGeometry args={[0.016, 0]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {/* Front-row dancing audience with glowing lightsticks */}
      <instancedMesh
        ref={crowd}
        args={[undefined, undefined, HOST_CROWD_COUNT]}
      >
        <capsuleGeometry args={[0.011, 0.016, 4, 6]} />
        <meshStandardMaterial roughness={0.7} />
      </instancedMesh>
      <instancedMesh
        ref={sticks}
        args={[undefined, undefined, HOST_CROWD_COUNT]}
      >
        <cylinderGeometry args={[0.003, 0.003, 0.026, 5]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <group position={[0, 0.44, -0.14]} scale={0.92}>
        <ConcertLights compact animated={animated} />
      </group>
      <sprite position={[0, 0.62, -0.08]} scale={[0.32, 0.15, 1]}>
        <spriteMaterial
          map={tag}
          depthTest={false}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </sprite>
    </group>
  );
}
