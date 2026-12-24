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
  return canvasTexture(520, 164, (c) => {
    const rim = c.createLinearGradient(0, 0, 520, 0);
    rim.addColorStop(0, "#67ffff");
    rim.addColorStop(0.55, "#fff8c2");
    rim.addColorStop(1, "#ffbb38");
    c.beginPath();
    c.roundRect(7, 7, 506, 150, 70);
    c.fillStyle = "#210f47";
    c.fill();
    c.strokeStyle = rim;
    c.lineWidth = 11;
    c.stroke();
    c.beginPath();
    c.roundRect(18, 18, 282, 128, 59);
    c.fillStyle = "#ed1763";
    c.fill();
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(61, 82, 15, 0, 2 * Math.PI);
    c.fill();
    c.font = "1000 94px system-ui";
    c.fillText("LIVE", 181, 84, 188);
    c.font = "1000 108px system-ui";
    c.fillStyle = "#ffde68";
    c.fillText(`×${multiplier}`, 401, 84, 164);
  });
}
// One painted LED wall behind the moving meters, independent of the house.
function skyline() {
  return canvasTexture(512, 400, (c) => {
    c.beginPath();
    c.moveTo(0, 400);
    c.lineTo(0, 256);
    c.arc(256, 256, 256, Math.PI, 2 * Math.PI);
    c.lineTo(512, 400);
    c.closePath();
    c.clip();
    const sky = c.createLinearGradient(0, 0, 0, 400);
    sky.addColorStop(0, "#230d63");
    sky.addColorStop(0.38, "#8622d9");
    sky.addColorStop(0.7, "#ff377c");
    sky.addColorStop(1, "#ffad56");
    c.fillStyle = sky;
    c.fillRect(0, 0, 512, 400);
    const glow = c.createRadialGradient(256, 205, 40, 256, 205, 182);
    glow.addColorStop(0, "#ff954b");
    glow.addColorStop(1, "#ff355500");
    c.fillStyle = glow;
    c.fillRect(0, 0, 512, 400);
    c.save();
    c.beginPath();
    c.arc(256, 194, 96, 0, 2 * Math.PI);
    c.clip();
    const sun = c.createLinearGradient(0, 100, 0, 290);
    sun.addColorStop(0, "#ffffa4");
    sun.addColorStop(1, "#ff7741");
    c.fillStyle = sun;
    c.fillRect(152, 94, 210, 93);
    for (let y = 190; y < 300; y += 14) c.fillRect(152, y, 210, 9);
    c.restore();
    for (let i = 0; i < 27; i++) {
      const x = i * 20,
        y = 302 - ((i * 47) % 98);
      c.fillStyle = "#281063";
      c.fillRect(x, y, 19, 400 - y);
      c.fillStyle = "#ff8ded";
      for (let j = 0; j < 4; j++) c.fillRect(x + 3, y + 6 + j * 12, 4, 5);
    }
    c.fillStyle = "#ffffff";
    for (let i = 0; i < 26; i++) {
      const x = (i * 73) % 512,
        y = (i * 31) % 142;
      const r = i % 4 === 0 ? 5 : 2;
      c.fillRect(x - r, y, 2 * r, 2);
      c.fillRect(x, y - r, 2, 2 * r);
    }
    c.fillStyle = "#2d03442a";
    for (let y = 0; y < 400; y += 7) c.fillRect(0, y, 512, 2);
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

export const HOST_BASE = 0.08;
export function ConcertHost({
  color,
  empty = false,
  tile,
  multiplier,
  animated,
}: {
  color: string;
  empty?: boolean;
  tile: number;
  multiplier: number;
  animated: boolean;
}) {
  const [x, z] = tilePoint(tile, 0, buildingBandZ(tile));
  const tag = useMemo(() => marquee(multiplier), [multiplier]);
  const screen = useMemo(skyline, []);
  useEffect(() => () => screen.dispose(), [screen]);
  const stage = useMemo(() => siteGeometry("ConcertHost", color), [color]);
  useEffect(() => () => stage.dispose(), [stage]);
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
    const spMesh = sparkles.current;
    if (spMesh) {
      for (let i = 0; i < HOST_SPARKLE_COUNT; i++) {
        const phase = ((animated ? t * 0.5 : 0) + i / HOST_SPARKLE_COUNT) % 1;
        const angle = i * 2.4 + t * 0.55;
        dummy.position.set(
          Math.cos(angle) * 0.34,
          0.38 + phase * 0.36,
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
      const fx = -0.365 + (i / (HOST_CROWD_COUNT - 1)) * 0.73;
      const fz = 0.247 - fx * fx * 0.42 + (i % 2) * 0.018;
      const hop = animated ? Math.abs(Math.sin(t * 5.4 + i * 0.8)) * 0.015 : 0;
      dummy.position.set(fx, 0.064 + hop, fz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      cMesh.setMatrixAt(i, dummy.matrix);

      const sway = animated ? Math.sin(t * 6.5 + i * 0.9) * 0.35 : 0;
      dummy.position.set(fx + 0.012, 0.072 + hop, fz - 0.004);
      dummy.rotation.set(0.25, 0, sway);
      dummy.updateMatrix();
      sMesh.setMatrixAt(i, dummy.matrix);
    }
    cMesh.instanceMatrix.needsUpdate = true;
    sMesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <group
      userData={{ lot: tile }}
      position={[x, LOT_TOP + HOST_BASE, z]}
      rotation={[0, faceRotation(tile), 0]}
    >
      {/* The house stands on the same 0.104-high deck as the main concert.
          Keep its painted roof visible between the two speaker stacks. */}
      <mesh geometry={stage} position={[0, 0, -0.016]}>
        <meshStandardMaterial
          vertexColors
          roughness={0.58}
          onBeforeCompile={litFacades}
          emissive="#2a0d46"
          emissiveIntensity={0.23}
        />
      </mesh>
      <mesh position={[0, 0.281, -0.038]}>
        <planeGeometry args={[0.468, 0.366]} />
        <meshBasicMaterial map={screen} alphaTest={0.5} toneMapped={false} />
      </mesh>
      <group position={[0, 0, -0.016]}>
        <StageShow animated={animated} singer={empty} />
      </group>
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
      <group position={[0, 0.36, -0.08]} scale={0.92}>
        <ConcertLights compact animated={animated} />
      </group>
      <sprite
        position={[0, 0.84, -0.055]}
        scale={[0.74, 0.234, 1]}
        renderOrder={12}
      >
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
