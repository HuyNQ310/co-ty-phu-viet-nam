import * as THREE from "three";
import { skin, VN_LOOKS } from "../ui/Characters.js";
import { bake } from "./Landmarks.js";

export function mascot(kind: number, hat: number, mood: number, color: string) {
  const parts: Parameters<typeof bake>[0][number][] = [];
  // Kinds 4 to 11 are the Vietnamese characters, built on the traveller body.
  const vn = kind >= 4 ? kind - 4 : -1;
  const hair = vn >= 0 ? VN_LOOKS[vn].hair : "#492e29";
  const fur = vn >= 0 ? VN_LOOKS[vn].skin : skin[kind],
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
  function ring(c: string, x: number, y: number, z: number, r: number) {
    parts.push({
      geometry: new THREE.TorusGeometry(r, 0.012, 6, 20),
      color: c,
      position: [x, y, z],
    });
  }
  function band(c: string, y: number, r: number) {
    parts.push({
      geometry: new THREE.TorusGeometry(r, 0.018, 6, 28),
      color: c,
      position: [0, y, 0],
      rotation: [Math.PI / 2, 0, 0],
    });
  }
  function shades() {
    for (const s of [-1, 1])
      oval(ink, s * 0.078, 0.532, 0.182, 0.054, 0.036, 0.012);
    oval(ink, 0, 0.535, 0.185, 0.03, 0.006, 0.008);
  }
  function conicalHat() {
    parts.push({
      geometry: new THREE.ConeGeometry(0.31, 0.2, 28),
      color: "#f6d27a",
      position: [0, 0.74, 0],
    });
    cylinder("#d79940", 0.646, 0.3, 0.29, 0.012);
  }
  function cyl(
    c: string,
    x: number,
    y: number,
    z: number,
    top: number,
    bottom: number,
    h: number,
  ) {
    parts.push({
      geometry: new THREE.CylinderGeometry(top, bottom, h, 16),
      color: c,
      position: [x, y, z],
    });
  }
  function box(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
  ) {
    parts.push({
      geometry: new THREE.BoxGeometry(w, h, d),
      color: c,
      position: [x, y, z],
      rotation: [0, 0, angle],
    });
  }
  /** What each character holds at their side: a quick joke about the role. */
  function prop(i: number) {
    const x = 0.215,
      y = 0.2,
      z = 0.11;
    if (i === 0) {
      cyl("#9a5b2e", x, y, z, 0.07, 0.05, 0.06);
      oval("#fffdf2", x, y + 0.035, z, 0.07, 0.04, 0.07);
    } else if (i === 1) {
      oval("#2f7d4f", x, y + 0.01, z, 0.065, 0.05, 0.065);
      cyl("#244f33", x, y - 0.02, z, 0.07, 0.07, 0.012);
    } else if (i === 2) {
      box("#a2262e", x, y + 0.02, z, 0.075, 0.1, 0.022, 0.2);
      box("#ffca42", x, y + 0.02, z + 0.014, 0.05, 0.012, 0.004, 0.2);
    } else if (i === 3) {
      cyl("#f0b030", x, y, z, 0.045, 0.04, 0.095);
      oval("#ffffff", x, y + 0.055, z, 0.05, 0.026, 0.05);
      parts.push({
        geometry: new THREE.TorusGeometry(0.03, 0.007, 6, 12),
        color: "#f0b030",
        position: [x + 0.05, y, z],
      });
    } else if (i === 4) {
      parts.push({
        geometry: new THREE.ConeGeometry(0.075, 0.15, 16),
        color: "#ffb02e",
        position: [x, y + 0.02, z + 0.06],
        rotation: [Math.PI / 2, 0, 0],
      });
      cyl("#444444", x, y, z - 0.03, 0.02, 0.02, 0.05);
    } else if (i === 5) {
      box("#2b2b3a", x, y + 0.02, z, 0.05, 0.09, 0.012);
      box("#79deff", x, y + 0.02, z + 0.008, 0.04, 0.07, 0.003);
    } else if (i === 6) {
      for (let n = 0; n < 4; n++)
        cyl(gold, x, y - 0.02 + n * 0.02, z, 0.05, 0.05, 0.016);
    } else {
      oval("#ff9bb8", x, y + 0.04, z, 0.085, 0.085, 0.012);
      cyl("#9a5b2e", x, y - 0.03, z, 0.008, 0.008, 0.07);
    }
  }
  function brows(tilt: number) {
    for (const s of [-1, 1])
      oval(hair, s * 0.078, 0.585, 0.172, 0.038, 0.008, 0.01, s * tilt);
  }
  function gear(i: number) {
    prop(i);
    brows([0.1, -0.12, 0.05, 0.14, -0.05, -0.1, 0.16, -0.08][i]);
    const red = "#d63a3a";
    if (i === 0) {
      oval(hair, 0, 0.5, -0.2, 0.09);
      conicalHat();
      band(red, 0.352, 0.15);
    } else if (i === 1) {
      oval("#6b7a3a", 0, 0.675, 0, 0.205, 0.105, 0.185);
      cylinder("#55632b", 0.645, 0.255, 0.25, 0.016);
      oval(gold, 0, 0.7, 0.178, 0.026, 0.026, 0.01);
      for (const s of [-1, 1])
        oval(ink, s * 0.034, 0.449, 0.19, 0.04, 0.012, 0.014);
    } else if (i === 2) {
      oval(hair, 0, 0.735, -0.02, 0.1);
      shades();
      for (const s of [-1, 1]) oval(gold, s * 0.205, 0.44, 0.02, 0.022);
    } else if (i === 3) {
      band(red, 0.615, 0.205);
      for (const x of [-0.07, 0, 0.07])
        parts.push({
          geometry: new THREE.ConeGeometry(0.04, 0.09, 5),
          color: hair,
          position: [x, 0.715, -0.02],
        });
      oval("#f06a5a", 0, 0.483, 0.205, 0.03);
    } else if (i === 4) {
      for (const s of [-1, 1]) ring(gold, s * 0.078, 0.532, 0.186, 0.05);
      oval(gold, 0, 0.535, 0.188, 0.03, 0.006, 0.008);
      for (const s of [-1, 1])
        oval("#c9c9c9", s * 0.034, 0.449, 0.19, 0.04, 0.012, 0.014);
      oval(red, 0.2, 0.25, 0.02, 0.04, 0.07, 0.1);
    } else if (i === 5) {
      oval(hair, -0.19, 0.57, -0.06, 0.055, 0.13, 0.06, 0.3);
      for (const x of [-0.1, 0, 0.1])
        oval("#ff9bc2", x, 0.735, 0.02, 0.045, 0.06, 0.045);
      oval("#ff7aa8", 0.15, 0.68, 0.1, 0.06);
      oval(gold, 0.15, 0.68, 0.152, 0.022);
    } else if (i === 6) {
      oval(color, 0, 0.67, -0.01, 0.2, 0.1, 0.18);
      oval(color, 0, 0.645, -0.2, 0.12, 0.02, 0.09);
      shades();
      parts.push({
        geometry: new THREE.TorusGeometry(0.1, 0.01, 6, 24),
        color: gold,
        position: [0, 0.36, 0.06],
        rotation: [Math.PI / 2, 0, 0],
      });
    } else {
      for (let n = 0; n < 9; n++) {
        const a = (n * 2 * Math.PI) / 9;
        oval(
          hair,
          Math.sin(a) * 0.17,
          0.66 + Math.abs(Math.cos(a)) * 0.04,
          Math.cos(a) * 0.15 - 0.03,
          0.07,
        );
      }
      oval("#ff7aa8", 0.16, 0.74, 0.08, 0.055);
      oval(gold, 0.16, 0.74, 0.125, 0.02);
      oval("#d62c4a", 0, 0.453, 0.192, 0.03, 0.012, 0.012);
    }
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
  const human = kind === 0 || vn >= 0;
  if (human) oval(hair, 0, 0.609, -0.029, 0.224, 0.122, 0.191);
  for (const s of [-1, 1]) {
    if (!human && kind === 1) {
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
    } else if (!human) {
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
      oval(hair, s * 0.094, 0.627, 0.108, 0.122, 0.055, 0.065, s * 0.24);
    }
    oval(pink, s * 0.135, 0.481, 0.141, 0.032, 0.016, 0.011);
    if (mood === 2 || (mood === 1 && s > 0))
      arc(ink, s * 0.078, 0.524, 0.178, 0.026, 0);
    else {
      oval(ink, s * 0.078, 0.532, 0.17, 0.023, 0.032, 0.014);
      oval("#ffffff", s * 0.078 + 0.007, 0.543, 0.184, 0.008);
    }
    if (!human) oval(cream, s * 0.029, 0.473, 0.174, 0.048, 0.036, 0.019);
  }
  if (!human) oval("#502d2a", 0, 0.491, 0.195, 0.022, 0.014, 0.013);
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
  if (vn >= 0) gear(vn);
  return bake(parts);
}
