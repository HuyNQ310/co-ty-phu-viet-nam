import * as THREE from "three";
import { bake } from "./Landmarks.js";

// Four pitched faces with a short ridge, swept corners and a stepped tile edge.
// Unit dimensions let town houses and larger inns share this silhouette.
export function tiledRoof() {
  const vertices: number[] = [];
  type Point = [number, number, number];
  const tri = (a: Point, b: Point, c: Point) => vertices.push(...a, ...b, ...c);
  const ring = (w: number, d: number, y: number, lift: number): Point[] => {
    const points: Point[] = [];
    for (const [x, z] of [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      for (const t of [0, 0.15, 0.5, 0.85]) {
        const a = x * (1 - t) + z * t,
          b = z * (1 - t) - x * t;
        points.push([w * a, y + lift * Math.abs(a * b) ** 5, d * b]);
      }
    }
    return points;
  };
  let previous = ring(0.49, 0.49, -0.08, 0.23);
  const bottom: Point = [0, -0.08, 0];
  for (let i = 0; i < 16; i++) tri(bottom, previous[(i + 1) % 16], previous[i]);
  for (const [w, d, h, lift] of [
    [0.5, 0.5, 0.065, 0.24],
    [0.435, 0.392, 0.16, 0.12],
    [0.372, 0.27, 0.36, 0.06],
    [0.295, 0.13, 0.69, 0.02],
    [0.25, 0.035, 1, 0.06],
  ]) {
    const next = ring(w, d, h, lift);
    for (let i = 0; i < 16; i++) {
      const j = (i + 1) % 16;
      tri(previous[i], previous[j], next[i]);
      tri(previous[j], next[j], next[i]);
    }
    previous = next;
  }
  for (let i = 0; i < 16; i++)
    tri([0, 1, 0], previous[i], previous[(i + 1) % 16]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(vertices, 3),
  );
  geometry.computeVertexNormals();
  return geometry;
}

export function hoiAnHouse(night = false) {
  type Piece = Parameters<typeof bake>[0][number];
  const fixed: Piece[] = [],
    paint: Piece[] = [];
  function block(
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    parts = fixed,
  ) {
    parts.push({
      geometry: new THREE.BoxGeometry(w, h, d),
      color,
      position: [x, y, z],
    });
  }
  const wood = "#643322",
    ochre = "#ffcb55",
    teal = night ? "#fff991" : "#174e4a";
  block("#ffffff", 0, 0.022, 0, 0.25, 0.044, 0.28, paint);
  block(ochre, 0, 0.135, 0, 0.218, 0.19, 0.233);
  block(wood, 0, 0.202, 0, 0.237, 0.022, 0.255);
  for (const side of [-1, 1]) {
    block(wood, 0, 0.112, side * 0.119, 0.087, 0.14, 0.012);
    block("#f2b54a", 0, 0.112, side * 0.126, 0.006, 0.134, 0.004);
    for (const x of [-0.082, 0.082]) {
      block(teal, x, 0.124, side * 0.12, 0.043, 0.075, 0.009);
      block(wood, x, 0.119, side * 0.14, 0.012, 0.17, 0.012);
      block(teal, side * 0.11, 0.124, x * 0.69, 0.009, 0.081, 0.056);
    }
    block("#ffffff", side * 0.116, 0.078, 0, 0.015, 0.032, 0.244, paint);
  }
  paint.push({
    geometry: tiledRoof(),
    position: [0, 0.221, 0],
    scale: [0.292, 0.117, 0.345],
    color: "#ffffff",
  });
  for (const s of [-1, 1]) {
    block("#f6d795", 0, 0.055, s * 0.144, 0.137, 0.019, 0.039);
    block("#fff4ce", 0, 0.037, s * 0.163, 0.16, 0.015, 0.036);
    block("#3b2b26", 0, 0.195, s * 0.148, 0.183, 0.023, 0.013);
    block("#ffcd59", 0, 0.196, s * 0.156, 0.072, 0.01, 0.004);
    for (const x of [-0.082, 0.082]) {
      block("#ffdf96", x, 0.128, s * 0.126, 0.04, 0.006, 0.004);
      block("#ffdf96", x, 0.128, s * 0.126, 0.005, 0.065, 0.004);
      block("#f8e1ab", s * 0.116, 0.129, x * 0.69, 0.006, 0.006, 0.058);
      block("#e89b47", s * 0.116, 0.076, x * 0.69, 0.021, 0.015, 0.08);
      for (const offset of [-0.018, 0.018])
        fixed.push({
          geometry: new THREE.IcosahedronGeometry(0.019, 0),
          color: offset < 0 ? "#438447" : "#84af47",
          position: [s * 0.125, 0.092, x * 0.69 + offset],
        });
    }
    for (let j = -2; j <= 2; j++) {
      const rail = new THREE.CatmullRomCurve3([
        new THREE.Vector3(j * 0.026, 0.338, 0),
        new THREE.Vector3(j * 0.038, 0.266, s * 0.093),
        new THREE.Vector3(j * 0.046, 0.232, s * 0.168),
      ]);
      paint.push({
        geometry: new THREE.TubeGeometry(rail, 5, 0.0036, 4),
        color: "#c6ccd6",
      });
    }
  }
  block("#ffae49", 0, 0.341, 0, 0.185, 0.016, 0.019);
  for (const x of [-0.091, 0.091]) {
    block(wood, x, 0.354, 0, 0.014, 0.035, 0.02);
    fixed.push({
      geometry: new THREE.SphereGeometry(0.022, 8, 6),
      position: [x, 0.169, 0.155],
      scale: [1, 1.3, 1],
      color: "#f52916",
    });
    block("#ffce52", x, 0.134, 0.155, 0.009, 0.025, 0.009);
  }
  block("#ffffff", 0, 0.217, 0.153, 0.245, 0.021, 0.02, paint);
  block("#ffffff", 0, 0.217, -0.153, 0.245, 0.021, 0.02, paint);
  return { body: bake(fixed), trim: bake(paint) };
}
