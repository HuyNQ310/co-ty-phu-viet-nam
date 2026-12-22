import { useFrame, useThree } from "@react-three/fiber";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { litPawns } from "./night.js";

const gltfCache = new Map<string, Promise<GLTF>>();

const noopBeforeCompile: THREE.MeshStandardMaterial["onBeforeCompile"] =
  () => {};

async function loadGltfModules() {
  return Promise.all([
    import("three/examples/jsm/loaders/GLTFLoader.js"),
    import("three/examples/jsm/utils/SkeletonUtils.js"),
  ]);
}

function loadGltf(url: string): Promise<GLTF> {
  const isBlob = url.startsWith("blob:");
  if (!isBlob) {
    const cached = gltfCache.get(url);
    if (cached) return cached;
  }

  const promise = loadGltfModules()
    .then(([{ GLTFLoader }]) => {
      const loader = new GLTFLoader();
      return loader.loadAsync(url);
    })
    .catch((err) => {
      if (!isBlob) gltfCache.delete(url);
      throw err;
    });

  if (!isBlob) {
    gltfCache.set(url, promise);
  }
  return promise;
}

const TEXTURE_KEYS = [
  "map",
  "alphaMap",
  "aoMap",
  "bumpMap",
  "emissiveMap",
  "envMap",
  "lightMap",
  "metalnessMap",
  "normalMap",
  "roughnessMap",
] as const;

function collectMaterialTextures(
  mat: THREE.Material,
  out: Set<THREE.Texture>,
): void {
  const record = mat as unknown as Record<string, unknown>;
  for (const key of TEXTURE_KEYS) {
    const value = record[key];
    if (value instanceof THREE.Texture) {
      out.add(value);
    }
  }
}

type PreparedGlb = {
  url: string;
  wrapper: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  materials: THREE.Material[];
  hasAnimations: boolean;
};

export type GlbCharacterProps = {
  url: string;
  color: string;
  targetHeight?: number;
  rotationY?: number;
  offsetY?: number;
  anchorBone?: string;
  idleClip?: string;
  night?: boolean;
  animated?: boolean;
  fallback?: ReactNode;
  onReady?: (hasAnimations: boolean) => void;
  onError?: () => void;
};

export function GlbCharacter({
  url,
  color,
  targetHeight = 0.85,
  rotationY = 0,
  offsetY = 0.048,
  anchorBone,
  idleClip,
  night = false,
  animated = true,
  fallback,
  onReady,
  onError,
}: GlbCharacterProps) {
  const invalidate = useThree((state) => state.invalidate);
  const [prepared, setPrepared] = useState<PreparedGlb | null>(null);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);
  onReadyRef.current = onReady;
  onErrorRef.current = onError;

  useEffect(() => {
    setPrepared(null);
    let cancelled = false;
    let clonedRoot: THREE.Object3D | null = null;
    let mixer: THREE.AnimationMixer | null = null;
    const clonedMaterials = new Set<THREE.Material>();
    const disposableGeometries = new Set<THREE.BufferGeometry>();
    const disposableTextures = new Set<THREE.Texture>();
    const disposableSkeletons = new Set<THREE.Skeleton>();
    const isBlobUrl = url.startsWith("blob:");

    void Promise.all([loadGltf(url), loadGltfModules()])
      .then(([gltf, [, SkeletonUtils]]) => {
        if (cancelled) return;

        const cloned = SkeletonUtils.clone(gltf.scene);
        clonedRoot = cloned;
        cloned.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(cloned);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const validBox =
          !box.isEmpty() &&
          Number.isFinite(size.y) &&
          Number.isFinite(box.min.y) &&
          size.y > 0.001;
        const scale = validBox ? targetHeight / size.y : 1;

        let refX = validBox ? center.x : 0;
        let refZ = validBox ? center.z : 0;
        if (anchorBone) {
          const anchor = cloned.getObjectByName(anchorBone);
          if (anchor) {
            const anchorPos = new THREE.Vector3();
            anchor.getWorldPosition(anchorPos);
            if (Number.isFinite(anchorPos.x) && Number.isFinite(anchorPos.z)) {
              refX = anchorPos.x;
              refZ = anchorPos.z;
            }
          }
        }
        const minY = validBox ? box.min.y : 0;

        const wrapper = new THREE.Group();
        wrapper.add(cloned);
        wrapper.scale.setScalar(scale);
        wrapper.position.set(
          -refX * scale,
          offsetY - minY * scale,
          -refZ * scale,
        );
        wrapper.updateMatrixWorld(true);

        cloned.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          obj.castShadow = true;
          if (obj instanceof THREE.SkinnedMesh) {
            obj.frustumCulled = false;
            if (obj.skeleton) {
              disposableSkeletons.add(obj.skeleton);
            }
          }
          if (isBlobUrl && obj.geometry) {
            disposableGeometries.add(obj.geometry);
          }
          const sourceList = Array.isArray(obj.material)
            ? obj.material
            : [obj.material];
          const clonedList = sourceList.map((srcMat) => {
            const mat = srcMat.clone();
            clonedMaterials.add(mat);
            if (mat.transparent) {
              mat.depthWrite = false;
              if (mat.alphaTest === 0) {
                mat.alphaTest = 0.01;
              }
            }
            if (isBlobUrl) {
              collectMaterialTextures(mat, disposableTextures);
            }
            return mat;
          });
          obj.material = Array.isArray(obj.material)
            ? clonedList
            : clonedList[0];
        });

        const clips = gltf.animations ?? [];
        const hasAnimations = clips.length > 0;
        if (hasAnimations) {
          mixer = new THREE.AnimationMixer(cloned);
          const clip =
            (idleClip
              ? THREE.AnimationClip.findByName(clips, idleClip)
              : null) ?? clips[0];
          if (clip) {
            mixer.clipAction(clip).play();
            mixer.update(0);
          }
        }

        setPrepared({
          url,
          wrapper,
          mixer,
          materials: [...clonedMaterials],
          hasAnimations,
        });
        onReadyRef.current?.(hasAnimations);
        invalidate();
      })
      .catch(() => {
        if (cancelled) return;
        setPrepared(null);
        onErrorRef.current?.();
        invalidate();
      });

    return () => {
      cancelled = true;
      if (mixer && clonedRoot) {
        mixer.stopAllAction();
        mixer.uncacheRoot(clonedRoot);
      }
      for (const mat of clonedMaterials) mat.dispose();
      for (const geom of disposableGeometries) geom.dispose();
      for (const tex of disposableTextures) tex.dispose();
      for (const skel of disposableSkeletons) skel.dispose();
    };
  }, [url, targetHeight, offsetY, anchorBone, idleClip, invalidate]);

  const active = prepared?.url === url ? prepared : null;

  useEffect(() => {
    if (!active) return;
    for (const mat of active.materials) {
      if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
      mat.onBeforeCompile = night ? litPawns : noopBeforeCompile;
      mat.customProgramCacheKey = () => (night ? "lit-pawns" : "day-pawns");
      mat.needsUpdate = true;
    }
    invalidate();
  }, [active, night, invalidate]);

  useFrame((_, delta) => {
    if (!active?.mixer || !animated) return;
    active.mixer.update(Math.min(delta, 0.1));
  });

  if (!active) {
    if (fallback !== undefined) {
      return <>{fallback}</>;
    }
    return (
      <group>
        <mesh position={[0, 0.008, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.204, 0.214, 0.072, 28]} />
          <meshStandardMaterial
            key={String(night)}
            {...(night ? { onBeforeCompile: litPawns } : {})}
            color={color}
            roughness={0.68}
          />
        </mesh>
        <mesh position={[0, 0.046, 0]} receiveShadow>
          <cylinderGeometry args={[0.177, 0.177, 0.011, 28]} />
          <meshStandardMaterial
            key={String(night)}
            {...(night ? { onBeforeCompile: litPawns } : {})}
            color="#fff5d4"
            roughness={0.75}
          />
        </mesh>
      </group>
    );
  }

  return (
    <group>
      <mesh position={[0, 0.008, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.204, 0.214, 0.072, 28]} />
        <meshStandardMaterial
          key={String(night)}
          {...(night ? { onBeforeCompile: litPawns } : {})}
          color={color}
          roughness={0.68}
        />
      </mesh>
      <mesh position={[0, 0.046, 0]} receiveShadow>
        <cylinderGeometry args={[0.177, 0.177, 0.011, 28]} />
        <meshStandardMaterial
          key={String(night)}
          {...(night ? { onBeforeCompile: litPawns } : {})}
          color="#fff5d4"
          roughness={0.75}
        />
      </mesh>
      <group rotation={[0, rotationY, 0]}>
        <primitive object={active.wrapper} />
      </group>
    </group>
  );
}
