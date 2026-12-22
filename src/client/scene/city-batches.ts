import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Piece = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

// Only opaque, fixed parts of the miniature city. Keep moving subtrees, lights,
// transparent water and GPU instances independent. Bake in city-local space.
export function batchCity(root: THREE.Group) {
  const buckets = new Map<string, Piece[]>();
  function visit(node: THREE.Object3D) {
    if (!node.visible || node.name === "moving") return;
    if (node instanceof THREE.Mesh) {
      const m = node.material;
      if (
        node instanceof THREE.InstancedMesh ||
        !(m instanceof THREE.MeshStandardMaterial) ||
        m.transparent ||
        m.map ||
        m.vertexColors ||
        m.emissive.getHex() !== 0
      )
        return;
      const key = [
        node.castShadow,
        node.receiveShadow,
        m.roughness,
        m.metalness,
        m.side,
        m.toneMapped,
      ].join("/");
      const bucket = buckets.get(key) ?? [];
      bucket.push(node as Piece);
      buckets.set(key, bucket);
      return;
    }
    for (const child of node.children) visit(child);
  }
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  visit(root);
  const batches: Piece[] = [];
  const hidden: Piece[] = [];
  for (const pieces of buckets.values()) {
    if (pieces.length < 3) continue;
    const parts = pieces.map((piece) => {
      const geometry = piece.geometry.index
        ? piece.geometry.toNonIndexed()
        : piece.geometry.clone();
      geometry.applyMatrix4(
        new THREE.Matrix4().multiplyMatrices(inverse, piece.matrixWorld),
      );
      geometry.deleteAttribute("uv");
      const colors = new THREE.BufferAttribute(
        new Float32Array(geometry.getAttribute("position").count * 3),
        3,
      );
      const color = piece.material.color;
      for (let i = 0; i < colors.count; i++)
        colors.setXYZ(i, color.r, color.g, color.b);
      geometry.setAttribute("color", colors);
      return geometry;
    });
    const geometry = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    if (!geometry) continue;
    const first = pieces[0];
    const material = first.material.clone();
    material.color.set(0xffffff);
    material.vertexColors = true;
    const batch = new THREE.Mesh(geometry, material);
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    root.add(batch);
    batches.push(batch);
    for (const piece of pieces) {
      piece.visible = false;
      hidden.push(piece);
    }
  }
  return () => {
    for (const piece of hidden) piece.visible = true;
    for (const batch of batches) {
      root.remove(batch);
      batch.geometry.dispose();
      batch.material.dispose();
    }
  };
}
