import { useFrame, useThree } from "@react-three/fiber";
import { Component, type ReactNode, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { BOARD_HALF } from "./board-layout.js";
import { loadGltf, loadGltfModules } from "./GlbCharacter.js";

export const SPACE_WHALE_URL = "/models/ambient/space_whale.glb";
export const SPACE_WHALE_TARGET_LENGTH = 2.6;
export const SPACE_WHALE_ORBIT_MARGIN = 2.2;
export const SPACE_WHALE_ALTITUDE = 0.5;
export const SPACE_WHALE_BOB_AMPLITUDE = 0.25;
export const SPACE_WHALE_ORBIT_SPEED = 0.14;
export const SPACE_WHALE_BOB_SPEED = 0.6;
export const SPACE_WHALE_SWAY_SPEED = 1.1;
export const SPACE_WHALE_SWAY_AMPLITUDE = 0.035;
export const SPACE_WHALE_BANK_ANGLE = 0.12;
export const SPACE_WHALE_BANK_SWAY = 0.04;
export const SPACE_WHALE_PITCH_AMPLITUDE = 0.08;
// Static posed angle (~153 deg): serene upper-left sky outside the board diamond.
export const SPACE_WHALE_STATIC_TIME =
  (Math.PI * 0.85) / SPACE_WHALE_ORBIT_SPEED;

export type SpaceWhalePose = {
  position: readonly [number, number, number];
  rotation: readonly [number, number, number];
  radius: number;
  theta: number;
};

/** Computes the whale orbit radius strictly outside the square board corners. */
export function spaceWhaleOrbitRadius(boardHalf: number): number {
  return boardHalf * Math.SQRT2 + SPACE_WHALE_ORBIT_MARGIN;
}

/**
 * Computes the whale world-space pose at elapsed time `t` (seconds).
 * The baked GLB faces +Z (nose), tail along -Z, dorsal along +Y.
 * With YXZ Euler order:
 * - rotation.y = -theta + sway (nose-first counter-clockwise tangent)
 * - rotation.x = pitch (negative lifts nose +Z toward +Y while climbing)
 * - rotation.z = bank/roll (positive tilts dorsal +Y inward toward board center)
 */
export function spaceWhalePose(
  time: number,
  boardHalf: number = BOARD_HALF,
): SpaceWhalePose {
  const radius = spaceWhaleOrbitRadius(boardHalf);
  const theta = time * SPACE_WHALE_ORBIT_SPEED;
  const bobPhase = time * SPACE_WHALE_BOB_SPEED;
  const x = Math.cos(theta) * radius;
  const z = Math.sin(theta) * radius;
  const y =
    SPACE_WHALE_ALTITUDE + Math.sin(bobPhase) * SPACE_WHALE_BOB_AMPLITUDE;
  const sway =
    Math.sin(time * SPACE_WHALE_SWAY_SPEED) * SPACE_WHALE_SWAY_AMPLITUDE;
  const yaw = -theta + sway;
  const pitch = -Math.cos(bobPhase) * SPACE_WHALE_PITCH_AMPLITUDE;
  const roll =
    SPACE_WHALE_BANK_ANGLE + Math.sin(time * 0.45) * SPACE_WHALE_BANK_SWAY;
  return {
    position: [x, y, z],
    rotation: [pitch, yaw, roll],
    radius,
    theta,
  };
}

class SpaceWhaleErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

function SpaceWhaleInner({ animated }: { animated: boolean }) {
  const invalidate = useThree((state) => state.invalidate);
  const groupRef = useRef<THREE.Group>(null);
  const timeRef = useRef(SPACE_WHALE_STATIC_TIME);
  const [wrapper, setWrapper] = useState<THREE.Group | null>(null);

  useEffect(() => {
    let cancelled = false;

    void Promise.all([loadGltf(SPACE_WHALE_URL), loadGltfModules()])
      .then(([gltf, [, SkeletonUtils]]) => {
        if (cancelled) return;

        // SkeletonUtils.clone shares cached geometries/materials/textures;
        // never dispose shared GLTF cache entries on unmount.
        const cloned = SkeletonUtils.clone(gltf.scene);
        cloned.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(cloned);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const valid =
          !box.isEmpty() && Number.isFinite(size.z) && size.z > 0.001;
        const scale = valid ? SPACE_WHALE_TARGET_LENGTH / size.z : 1;

        const container = new THREE.Group();
        container.name = "space-whale-model";
        container.add(cloned);
        container.scale.setScalar(scale);
        if (valid) {
          container.position.set(
            -center.x * scale,
            -center.y * scale,
            -center.z * scale,
          );
        }

        cloned.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = false;
            obj.receiveShadow = false;
          }
        });

        setWrapper(container);
        invalidate();
      })
      .catch(() => {
        if (!cancelled) {
          setWrapper(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [invalidate]);

  useEffect(() => {
    const group = groupRef.current;
    if (!group || !wrapper) return;
    const pose = spaceWhalePose(timeRef.current, BOARD_HALF);
    group.rotation.order = "YXZ";
    group.position.set(pose.position[0], pose.position[1], pose.position[2]);
    group.rotation.set(pose.rotation[0], pose.rotation[1], pose.rotation[2]);
    invalidate();
  }, [wrapper, invalidate]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group || !wrapper || !animated) return;
    timeRef.current += Math.min(delta, 0.1);
    const pose = spaceWhalePose(timeRef.current, BOARD_HALF);
    group.rotation.order = "YXZ";
    group.position.set(pose.position[0], pose.position[1], pose.position[2]);
    group.rotation.set(pose.rotation[0], pose.rotation[1], pose.rotation[2]);
  });

  if (!wrapper) return null;

  return (
    <group ref={groupRef} name="space-whale-orbit">
      <primitive object={wrapper} />
    </group>
  );
}

export function SpaceWhale({ animated }: { animated: boolean }) {
  return (
    <SpaceWhaleErrorBoundary>
      <SpaceWhaleInner animated={animated} />
    </SpaceWhaleErrorBoundary>
  );
}
