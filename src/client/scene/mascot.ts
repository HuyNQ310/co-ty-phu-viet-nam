import * as THREE from "three";
import { skin } from "../ui/Characters.js";
import { bake } from "./Landmarks.js";

export function mascot(kind: number, hat: number, mood: number, color: string) {
  const parts: Parameters<typeof bake>[0][number][] = [];
  const fur = skin[kind],
    ink = "#282139",
    cream = "#fff5d4",
    gold = "#ffca42",
    pink = "#fc8b85";
  function oval(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    angle = 0,
  ) {
    parts.push({
      geometry: new THREE.SphereGeometry(1, 14, 10),
      color: c,
      position: [x, y, z],
      scale: [w, h, d],
      rotation: [0, 0, angle],
    });
  }
  function cylinder(c: string, y: number, r: number, top: number, h: number) {
    parts.push({
      geometry: new THREE.CylinderGeometry(top, r, h, 28),
      color: c,
      position: [0, y, 0],
    });
  }
  function arc(
    c: string,
    x: number,
    y: number,
    z: number,
    r: number,
    angle: number,
  ) {
    parts.push({
      geometry: new THREE.TorusGeometry(r, 0.007, 6, 14, Math.PI),
      color: c,
      position: [x, y, z],
      rotation: [0, 0, angle],
    });
  }
  cylinder(color, 0.008, 0.214, 0.204, 0.072);
  cylinder(cream, 0.046, 0.177, 0.177, 0.011);
  oval(color, 0, 0.249, 0, 0.154, 0.174, 0.129);
  oval(cream, 0, 0.258, 0.112, 0.084, 0.088, 0.026);
  for (const s of [-1, 1]) {
    oval(ink, s * 0.079, 0.102, 0.042, 0.071, 0.055, 0.088);
    oval(color, s * 0.159, 0.266, 0, 0.052, 0.105, 0.062, s * 0.36);
    oval(fur, s * 0.189, 0.193, 0.015, 0.049);
    oval(gold, s * 0.039, 0.335, 0.133, 0.048, 0.024, 0.018, s * 0.35);
  }
  oval("#df532a", 0, 0.334, 0.151, 0.022);
  oval(fur, 0, 0.513, 0, 0.218, 0.188, 0.184);
  if (!kind) oval("#492e29", 0, 0.609, -0.029, 0.224, 0.122, 0.191);
  for (const s of [-1, 1]) {
    if (kind === 1) {
      for (const inner of [false, true])
        parts.push({
          geometry: new THREE.ConeGeometry(
            inner ? 0.047 : 0.078,
            inner ? 0.103 : 0.166,
            5,
          ),
          position: [0.137 * s, 0.674, inner ? 0.061 : 0],
          color: inner ? pink : fur,
          rotation: [0, 0, -s * 0.21],
        });
    } else if (kind) {
      const rabbit = kind === 2;
      oval(
        fur,
        s * 0.139,
        rabbit ? 0.733 : 0.646,
        0,
        0.079,
        rabbit ? 0.163 : 0.084,
        0.067,
        -s * 0.27,
      );
      oval(
        pink,
        s * 0.139,
        rabbit ? 0.738 : 0.646,
        0.046,
        0.044,
        rabbit ? 0.115 : 0.048,
        0.027,
        -s * 0.27,
      );
    } else {
      oval(fur, s * 0.202, 0.507, 0, 0.044);
      oval("#492e29", s * 0.094, 0.627, 0.108, 0.122, 0.055, 0.065, s * 0.24);
    }
    oval(pink, s * 0.135, 0.481, 0.141, 0.032, 0.016, 0.011);
    if (mood === 2 || (mood === 1 && s > 0))
      arc(ink, s * 0.078, 0.524, 0.178, 0.026, 0);
    else {
      oval(ink, s * 0.078, 0.532, 0.17, 0.023, 0.032, 0.014);
      oval("#ffffff", s * 0.078 + 0.007, 0.543, 0.184, 0.008);
    }
    if (kind) oval(cream, s * 0.029, 0.473, 0.174, 0.048, 0.036, 0.019);
  }
  if (kind) oval("#502d2a", 0, 0.491, 0.195, 0.022, 0.014, 0.013);
  if (mood === 3) {
    arc("#632c28", 0, 0.437, 0.196, 0.024, 0);
    oval("#79deff", 0.091, 0.474, 0.177, 0.013, 0.028, 0.013);
  } else if (mood === 2) {
    oval(ink, 0, 0.447, 0.178, 0.033, 0.031, 0.013);
    oval(pink, 0, 0.435, 0.189, 0.021, 0.013, 0.007);
  } else arc("#632c28", 0, 0.459, 0.19, 0.024, Math.PI);
  if (hat === 1) {
    cylinder("#f3b632", 0.666, 0.294, 0.29, 0.018);
    cylinder("#ffe19a", 0.755, 0.293, 0.012, 0.164);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const line = new THREE.LineCurve3(
        new THREE.Vector3(0, 0.84, 0),
        new THREE.Vector3(Math.sin(a) * 0.29, 0.677, Math.cos(a) * 0.29),
      );
      parts.push({
        geometry: new THREE.TubeGeometry(line, 1, 0.004, 5),
        color: "#d79940",
      });
    }
  } else if (hat === 2) {
    cylinder(gold, 0.696, 0.125, 0.15, 0.066);
    for (let i = 0; i < 7; i++) {
      const a = (i * 2 * Math.PI) / 7,
        x = Math.sin(a) * 0.125,
        z = Math.cos(a) * 0.125;
      parts.push({
        geometry: new THREE.ConeGeometry(0.059, 0.106, 5),
        position: [x, 0.761, z],
        color: gold,
      });
      oval("#ffed93", x, 0.815, z, 0.017);
    }
    oval("#da2651", 0, 0.699, 0.146, 0.029);
  } else if (hat === 3) {
    oval(color, 0, 0.673, 0, 0.213, 0.128, 0.186);
    cylinder(color, 0.648, 0.222, 0.217, 0.057);
    oval(cream, 0, 0.816, 0, 0.056);
  }
  return bake(parts);
}
