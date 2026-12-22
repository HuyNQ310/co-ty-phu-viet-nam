import { useThree } from "@react-three/fiber";
import { type ReactNode, useEffect, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Marks an object (and everything under it) or a material as animated, so
 * `StaticBatch` leaves it alone. Use it on anything a ref moves or recolours.
 */
export const DYNAMIC: Readonly<Record<string, unknown>> = Object.freeze({
  dynamic: true,
});

// Material settings that must match for two meshes to share one draw call.
// The base colour is not here: it moves into a vertex colour, which the
// shader multiplies with the material colour, so the result is the same.
const MATERIAL_KEYS = [
  "side",
  "shadowSide",
  "opacity",
  "alphaTest",
  "blending",
  "depthTest",
  "depthWrite",
  "colorWrite",
  "polygonOffset",
  "polygonOffsetFactor",
  "polygonOffsetUnits",
  "dithering",
  "premultipliedAlpha",
  "toneMapped",
  "fog",
  "flatShading",
  "wireframe",
  "roughness",
  "metalness",
  "emissiveIntensity",
  "envMapIntensity",
  "reflectivity",
] as const;

const TEXTURE_KEYS = [
  "map",
  "lightMap",
  "aoMap",
  "emissiveMap",
  "bumpMap",
  "normalMap",
  "displacementMap",
  "roughnessMap",
  "metalnessMap",
  "alphaMap",
  "envMap",
  "specularMap",
] as const;

const BATCHABLE = new Set(["MeshStandardMaterial", "MeshBasicMaterial"]);
const defaultBeforeCompile = THREE.Material.prototype.onBeforeCompile;
const defaultBeforeRender = THREE.Object3D.prototype.onBeforeRender;

type Fields = Record<string, unknown>;

function materialKey(material: THREE.Material): string | null {
  if (!BATCHABLE.has(material.type)) return null;
  if (material.transparent || !material.visible) return null;
  if (material.vertexColors || material.userData.dynamic) return null;
  if (material.onBeforeCompile !== defaultBeforeCompile) return null;
  if (material.clippingPlanes?.length) return null;
  const fields = material as unknown as Fields;
  for (const name of TEXTURE_KEYS) if (fields[name]) return null;
  const parts: unknown[] = [material.type];
  for (const name of MATERIAL_KEYS) parts.push(fields[name]);
  const emissive = fields.emissive;
  if (emissive instanceof THREE.Color)
    parts.push(emissive.r, emissive.g, emissive.b);
  return parts.join("|");
}

function batchable(mesh: THREE.Mesh): boolean {
  if (mesh.type !== "Mesh" || mesh.children.length > 0) return false;
  if (Array.isArray(mesh.material)) return false;
  if (mesh.renderOrder !== 0 || mesh.layers.mask !== 1) return false;
  if (mesh.onBeforeRender !== defaultBeforeRender) return false;
  const instance = (mesh as unknown as { __r3f?: { eventCount?: number } })
    .__r3f;
  if (instance?.eventCount) return false;
  const geometry = mesh.geometry;
  if (!geometry.attributes.position || !geometry.attributes.normal)
    return false;
  if (Object.keys(geometry.morphAttributes).length > 0) return false;
  if (geometry.drawRange.start !== 0 || geometry.drawRange.count !== Infinity)
    return false;
  for (const name of ["position", "normal"] as const)
    if (!(geometry.attributes[name] instanceof THREE.BufferAttribute))
      return false;
  return true;
}

type Batch = {
  material: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  frustumCulled: boolean;
  parts: THREE.BufferGeometry[];
};

type Built = { merged: THREE.Mesh[]; hidden: THREE.Mesh[] };

const relative = new THREE.Matrix4();
const inverseRoot = new THREE.Matrix4();

/**
 * Collects static, visible meshes under `object`. A DYNAMIC mesh (or one named
 * "moving", the marker `batchCity` uses) is skipped; a
 * DYNAMIC group moves as a whole, so its own static contents are batched again
 * in its local space and keep moving with it.
 */
function collect(
  object: THREE.Object3D,
  out: THREE.Mesh[],
  moving: THREE.Object3D[],
) {
  for (const child of object.children) {
    if (!child.visible) continue;
    if (child.userData.dynamic || child.name === "moving") {
      if (!(child instanceof THREE.Mesh)) moving.push(child);
      continue;
    }
    if (child instanceof THREE.Mesh && batchable(child)) out.push(child);
    else collect(child, out, moving);
  }
}

function build(root: THREE.Object3D, built: Built) {
  inverseRoot.copy(root.matrixWorld).invert();
  const meshes: THREE.Mesh[] = [];
  const moving: THREE.Object3D[] = [];
  collect(root, meshes, moving);
  const batches = new Map<string, Batch>();
  const members = new Map<string, THREE.Mesh[]>();
  for (const mesh of meshes) {
    relative.multiplyMatrices(inverseRoot, mesh.matrixWorld);
    // A mirrored transform flips triangle winding; keep those as they are.
    if (relative.determinant() <= 0) continue;
    const material = mesh.material as THREE.Material;
    const base = materialKey(material);
    if (base === null) continue;
    const key = `${base}|${mesh.castShadow}|${mesh.receiveShadow}|${mesh.frustumCulled}`;
    const source = mesh.geometry;
    const part = new THREE.BufferGeometry();
    part.setAttribute("position", source.attributes.position.clone());
    part.setAttribute("normal", source.attributes.normal.clone());
    const count = part.attributes.position.count;
    if (source.index) part.setIndex(source.index.clone());
    else {
      const index = new Uint32Array(count);
      for (let i = 0; i < count; i++) index[i] = i;
      part.setIndex(new THREE.BufferAttribute(index, 1));
    }
    part.applyMatrix4(relative);
    const color = (material as THREE.MeshStandardMaterial).color;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
    part.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    let batch = batches.get(key);
    if (!batch) {
      batch = {
        material,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        frustumCulled: mesh.frustumCulled,
        parts: [],
      };
      batches.set(key, batch);
      members.set(key, []);
    }
    batch.parts.push(part);
    members.get(key)?.push(mesh);
  }
  for (const [key, batch] of batches) {
    const group = members.get(key) ?? [];
    // A single mesh gains nothing from a copy; leave it drawing itself.
    if (group.length < 2) {
      for (const part of batch.parts) part.dispose();
      continue;
    }
    const geometry = mergeGeometries(batch.parts);
    for (const part of batch.parts) part.dispose();
    if (!geometry) continue;
    const material = batch.material.clone();
    (material as THREE.MeshStandardMaterial).color.setRGB(1, 1, 1);
    material.vertexColors = true;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = batch.castShadow;
    mesh.receiveShadow = batch.receiveShadow;
    mesh.frustumCulled = batch.frustumCulled;
    mesh.matrixAutoUpdate = false;
    root.add(mesh);
    built.merged.push(mesh);
    for (const original of group) {
      // Layers hide only this mesh: its draw call goes, the object stays in
      // the tree for React, and nothing else under its parent is touched.
      original.layers.disableAll();
      built.hidden.push(original);
    }
  }
  for (const group of moving) build(group, built);
}

function release(built: Built) {
  for (const mesh of built.merged) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
  }
  for (const mesh of built.hidden) mesh.layers.set(0);
}

/**
 * Draws the static scenery under it with one draw call per material look
 * instead of one per mesh. Positions, colours, shadows and materials stay the
 * same; only meshes that never move are merged. Anything animated by a ref
 * must carry `userData={DYNAMIC}` (on the object or its material), and every
 * prop that changes the static meshes must be part of `rebuildKey`.
 */
export function StaticBatch({
  rebuildKey,
  children,
}: {
  rebuildKey: string;
  children: ReactNode;
}) {
  const root = useRef<THREE.Group>(null);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    const group = root.current;
    if (!group || rebuildKey === undefined) return;
    group.updateWorldMatrix(true, true);
    const built: Built = { merged: [], hidden: [] };
    build(group, built);
    invalidate();
    return () => {
      release(built);
      invalidate();
    };
  }, [rebuildKey, invalidate]);
  return <group ref={root}>{children}</group>;
}
