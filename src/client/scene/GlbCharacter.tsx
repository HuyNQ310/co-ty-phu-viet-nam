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

function collectMaterialTextures(
  mat: THREE.Material,
  out: Set<THREE.Texture>,
): void {
  const record = mat as unknown as Record<string, unknown>;
  for (const value of Object.values(record)) {
    if (value instanceof THREE.Texture) {
      out.add(value);
    }
  }
}

type DisposableResources = {
  materials: Iterable<THREE.Material>;
  geometries: Iterable<THREE.BufferGeometry>;
  textures: Iterable<THREE.Texture>;
  skeletons: Iterable<THREE.Skeleton>;
};

function disposeResources({
  materials,
  geometries,
  textures,
  skeletons,
}: DisposableResources): void {
  for (const mat of materials) {
    try {
      mat.dispose();
    } catch {}
  }
  for (const geom of geometries) {
    try {
      geom.dispose();
    } catch {}
  }
  for (const tex of textures) {
    try {
      tex.dispose();
    } catch {}
  }
  for (const skel of skeletons) {
    try {
      skel.dispose();
    } catch {}
  }
}

type RenderableObject = THREE.Mesh | THREE.Line | THREE.Points;

function isRenderableObject(obj: THREE.Object3D): obj is RenderableObject {
  return (
    obj instanceof THREE.Mesh ||
    obj instanceof THREE.Line ||
    obj instanceof THREE.Points
  );
}

function getMaterialList(
  material: THREE.Material | THREE.Material[] | null | undefined,
): THREE.Material[] {
  if (!material) return [];
  return Array.isArray(material) ? material.filter(Boolean) : [material];
}

type ResourceTargets = {
  materials: Set<THREE.Material>;
  geometries?: Set<THREE.BufferGeometry>;
  textures?: Set<THREE.Texture>;
  skeletons: Set<THREE.Skeleton>;
};

function collectObjectResources(
  obj: THREE.Object3D,
  targets: ResourceTargets,
): void {
  if (obj instanceof THREE.SkinnedMesh && obj.skeleton) {
    targets.skeletons.add(obj.skeleton);
  }
  if (!isRenderableObject(obj)) return;
  if (obj.geometry && targets.geometries) {
    targets.geometries.add(obj.geometry);
  }
  for (const mat of getMaterialList(obj.material)) {
    targets.materials.add(mat);
    if (targets.textures) {
      collectMaterialTextures(mat, targets.textures);
    }
  }
}

function disposeObjectResources(
  target: Pick<GLTF, "scene" | "scenes"> | THREE.Object3D,
): void {
  const roots: THREE.Object3D[] =
    target instanceof THREE.Object3D
      ? [target]
      : target.scenes?.length
        ? target.scenes
        : target.scene
          ? [target.scene]
          : [];
  if (roots.length === 0) return;

  const targets: Required<ResourceTargets> = {
    materials: new Set<THREE.Material>(),
    geometries: new Set<THREE.BufferGeometry>(),
    textures: new Set<THREE.Texture>(),
    skeletons: new Set<THREE.Skeleton>(),
  };

  for (const root of roots) {
    root.traverse((obj) => {
      collectObjectResources(obj, targets);
    });
  }

  disposeResources(targets);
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
        if (cancelled) {
          if (isBlobUrl) {
            disposeObjectResources(gltf);
          }
          return;
        }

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
          if (!isRenderableObject(obj)) return;
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = true;
            if (obj instanceof THREE.SkinnedMesh) {
              obj.frustumCulled = false;
            }
          }
          const sourceList = getMaterialList(obj.material);
          if (sourceList.length > 0) {
            const clonedList = sourceList.map((srcMat) => {
              const mat = srcMat.clone();
              if (mat.transparent) {
                mat.depthWrite = false;
                if (mat.alphaTest === 0) {
                  mat.alphaTest = 0.01;
                }
              }
              return mat;
            });
            obj.material = Array.isArray(obj.material)
              ? clonedList
              : clonedList[0];
          }
          collectObjectResources(obj, {
            materials: clonedMaterials,
            skeletons: disposableSkeletons,
            ...(isBlobUrl
              ? {
                  geometries: disposableGeometries,
                  textures: disposableTextures,
                }
              : {}),
          });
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
      disposeResources({
        materials: clonedMaterials,
        geometries: disposableGeometries,
        textures: disposableTextures,
        skeletons: disposableSkeletons,
      });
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
