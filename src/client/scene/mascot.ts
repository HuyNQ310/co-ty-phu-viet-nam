import * as THREE from "three";
import type {
  AppearanceInput,
  CharacterSetId,
  SeatAppearance,
} from "../../shared/character.js";
import { bake, type Part } from "./Landmarks.js";

export const FOOT_Y = 0.047;
export const CLASSIC_SKIN = [
  "#ffd199",
  "#ffa649",
  "#fffbf0",
  "#ba7546",
] as const;

export type MascotParts = {
  base: THREE.BufferGeometry;
  body: THREE.BufferGeometry;
  defaultHead: THREE.BufferGeometry;
  headgear: THREE.BufferGeometry | null;
  neckLocalY: number;
  headCenterY: number;
  headRadius: number;
};

function pushOval(
  parts: Part[],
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

function pushCylinder(
  parts: Part[],
  c: string,
  y: number,
  r: number,
  top: number,
  h: number,
  x = 0,
  z = 0,
  rx = 0,
  rz = 0,
) {
  parts.push({
    geometry: new THREE.CylinderGeometry(top, r, h, 24),
    color: c,
    position: [x, y, z],
    rotation: [rx, 0, rz],
  });
}

function pushBox(
  parts: Part[],
  c: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  rz = 0,
) {
  parts.push({
    geometry: new THREE.BoxGeometry(w, h, d),
    color: c,
    position: [x, y, z],
    rotation: [0, 0, rz],
  });
}

function pushArc(
  parts: Part[],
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

function buildBase(color: string): THREE.BufferGeometry {
  const parts: Part[] = [];
  pushCylinder(parts, color, 0.008, 0.214, 0.204, 0.072);
  pushCylinder(parts, "#fff5d4", 0.046, 0.177, 0.177, 0.011);
  return bake(parts);
}

function pushClassicEyesAndMouth(
  parts: Part[],
  mood: number,
  eyeColor: string,
  cheekColor: string,
  cy: number,
  zFront: number,
) {
  for (const s of [-1, 1]) {
    pushOval(
      parts,
      cheekColor,
      s * 0.135,
      cy - 0.032,
      zFront - 0.025,
      0.032,
      0.016,
      0.011,
    );
    if (mood === 2 || (mood === 1 && s > 0)) {
      pushArc(parts, eyeColor, s * 0.078, cy + 0.011, zFront + 0.005, 0.026, 0);
    } else {
      pushOval(
        parts,
        eyeColor,
        s * 0.078,
        cy + 0.019,
        zFront,
        0.023,
        0.032,
        0.014,
      );
      pushOval(
        parts,
        "#ffffff",
        s * 0.078 + 0.007,
        cy + 0.03,
        zFront + 0.012,
        0.008,
      );
    }
  }
  if (mood === 3) {
    pushArc(parts, "#632c28", 0, cy - 0.076, zFront + 0.018, 0.024, 0);
    pushOval(
      parts,
      "#79deff",
      0.091,
      cy - 0.039,
      zFront + 0.005,
      0.013,
      0.028,
      0.013,
    );
  } else if (mood === 2) {
    pushOval(
      parts,
      eyeColor,
      0,
      cy - 0.066,
      zFront + 0.005,
      0.033,
      0.031,
      0.013,
    );
    pushOval(
      parts,
      "#fc8b85",
      0,
      cy - 0.078,
      zFront + 0.016,
      0.021,
      0.013,
      0.007,
    );
  } else {
    pushArc(parts, "#632c28", 0, cy - 0.054, zFront + 0.014, 0.024, Math.PI);
  }
}

function buildClassicHeadgear(
  hat: number,
  color: string,
): THREE.BufferGeometry | null {
  if (hat <= 0) return null;
  const parts: Part[] = [];
  const cream = "#fff5d4";
  const gold = "#ffca42";
  if (hat === 1) {
    pushCylinder(parts, "#f3b632", 0.334, 0.294, 0.29, 0.018);
    pushCylinder(parts, "#ffe19a", 0.423, 0.293, 0.012, 0.164);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const line = new THREE.LineCurve3(
        new THREE.Vector3(0, 0.508, 0),
        new THREE.Vector3(Math.sin(a) * 0.29, 0.345, Math.cos(a) * 0.29),
      );
      parts.push({
        geometry: new THREE.TubeGeometry(line, 1, 0.004, 5),
        color: "#d79940",
      });
    }
  } else if (hat === 2) {
    pushCylinder(parts, gold, 0.364, 0.125, 0.15, 0.066);
    for (let i = 0; i < 7; i++) {
      const a = (i * 2 * Math.PI) / 7;
      const x = Math.sin(a) * 0.125;
      const z = Math.cos(a) * 0.125;
      parts.push({
        geometry: new THREE.ConeGeometry(0.059, 0.106, 5),
        position: [x, 0.429, z],
        color: gold,
      });
      pushOval(parts, "#ffed93", x, 0.483, z, 0.017);
    }
    pushOval(parts, "#da2651", 0, 0.367, 0.146, 0.029);
  } else if (hat === 3) {
    pushOval(parts, color, 0, 0.341, 0, 0.213, 0.128, 0.186);
    pushCylinder(parts, color, 0.316, 0.222, 0.217, 0.057);
    pushOval(parts, cream, 0, 0.484, 0, 0.056);
  }
  return parts.length ? bake(parts) : null;
}

function buildSetSpec(
  set: CharacterSetId,
  classicId: number,
  color: string,
  expressionOverride?: number,
): {
  bodyParts: Part[];
  headParts: Part[];
  headgear: THREE.BufferGeometry | null;
  neckLocalY: number;
  headCenterY: number;
  headRadius: number;
} {
  const ink = "#282139";
  const cream = "#fff5d4";
  const gold = "#ffca42";
  const pink = "#fc8b85";
  const bodyParts: Part[] = [];
  const headParts: Part[] = [];
  let headgear: THREE.BufferGeometry | null = null;
  let neckLocalY = 0.285;
  const headCenterY = 0.178;
  const headRadius = 0.21;

  if (set === "classic") {
    const kind = classicId % 4;
    const hat = Math.floor(classicId / 4) % 4;
    const mood = expressionOverride ?? Math.floor(classicId / 16);
    const fur = CLASSIC_SKIN[kind] ?? CLASSIC_SKIN[0];
    // Body (origin y = 0 at FOOT_Y)
    pushOval(bodyParts, color, 0, 0.202, 0, 0.154, 0.174, 0.129);
    pushOval(bodyParts, cream, 0, 0.211, 0.112, 0.084, 0.088, 0.026);
    for (const s of [-1, 1]) {
      pushOval(bodyParts, ink, s * 0.079, 0.055, 0.042, 0.071, 0.055, 0.088);
      pushOval(
        bodyParts,
        color,
        s * 0.159,
        0.219,
        0,
        0.052,
        0.105,
        0.062,
        s * 0.36,
      );
      pushOval(bodyParts, fur, s * 0.189, 0.146, 0.015, 0.049);
      pushOval(
        bodyParts,
        gold,
        s * 0.039,
        0.288,
        0.133,
        0.048,
        0.024,
        0.018,
        s * 0.35,
      );
    }
    pushOval(bodyParts, "#df532a", 0, 0.287, 0.151, 0.022);
    // Head (origin y = 0 at neckLocalY = 0.332 to preserve original proportions)
    neckLocalY = 0.285;
    const cy = headCenterY;
    pushOval(headParts, fur, 0, cy, 0, 0.218, 0.188, 0.184);
    if (!kind)
      pushOval(
        headParts,
        "#492e29",
        0,
        cy + 0.096,
        -0.029,
        0.224,
        0.122,
        0.191,
      );
    for (const s of [-1, 1]) {
      if (kind === 1) {
        for (const inner of [false, true]) {
          headParts.push({
            geometry: new THREE.ConeGeometry(
              inner ? 0.047 : 0.078,
              inner ? 0.103 : 0.166,
              5,
            ),
            position: [0.137 * s, cy + 0.161, inner ? 0.061 : 0],
            color: inner ? pink : fur,
            rotation: [0, 0, -s * 0.21],
          });
        }
      } else if (kind) {
        const rabbit = kind === 2;
        pushOval(
          headParts,
          fur,
          s * 0.139,
          rabbit ? cy + 0.22 : cy + 0.133,
          0,
          0.079,
          rabbit ? 0.163 : 0.084,
          0.067,
          -s * 0.27,
        );
        pushOval(
          headParts,
          pink,
          s * 0.139,
          rabbit ? cy + 0.225 : cy + 0.133,
          0.046,
          0.044,
          rabbit ? 0.115 : 0.048,
          0.027,
          -s * 0.27,
        );
      } else {
        pushOval(headParts, fur, s * 0.202, cy - 0.006, 0, 0.044);
        pushOval(
          headParts,
          "#492e29",
          s * 0.094,
          cy + 0.114,
          0.108,
          0.122,
          0.055,
          0.065,
          s * 0.24,
        );
      }
      if (kind)
        pushOval(
          headParts,
          cream,
          s * 0.029,
          cy - 0.04,
          0.174,
          0.048,
          0.036,
          0.019,
        );
    }
    if (kind)
      pushOval(headParts, "#502d2a", 0, cy - 0.022, 0.195, 0.022, 0.014, 0.013);
    pushClassicEyesAndMouth(headParts, mood, ink, pink, cy, 0.173);
    headgear = buildClassicHeadgear(hat, color);
    return {
      bodyParts,
      headParts,
      headgear,
      neckLocalY,
      headCenterY,
      headRadius,
    };
  }

  if (set === "boss_baby") {
    neckLocalY = 0.29;
    const suit = "#1d222e";
    const skin = "#ffd3b2";
    const hair = "#c6995b";
    // Shoes & legs
    for (const s of [-1, 1]) {
      pushOval(
        bodyParts,
        "#141720",
        s * 0.072,
        0.046,
        0.026,
        0.062,
        0.046,
        0.082,
      );
      pushCylinder(bodyParts, suit, 0.09, 0.048, 0.054, 0.09, s * 0.07);
      // Symmetric spread arms
      pushOval(
        bodyParts,
        suit,
        s * 0.175,
        0.208,
        0,
        0.05,
        0.1,
        0.052,
        s * 0.34,
      );
      pushOval(bodyParts, skin, s * 0.21, 0.132, 0.015, 0.042);
    }
    // Briefcase in right hand
    pushBox(bodyParts, "#7a4a25", 0.245, 0.086, 0.02, 0.055, 0.095, 0.13);
    pushBox(bodyParts, "#f2c144", 0.245, 0.138, 0.02, 0.02, 0.018, 0.045);
    // Suit torso, white shirt V, black tie
    pushOval(bodyParts, suit, 0, 0.195, 0, 0.155, 0.13, 0.125);
    pushOval(bodyParts, "#ffffff", 0, 0.228, 0.108, 0.055, 0.07, 0.025);
    pushBox(bodyParts, "#141720", 0, 0.212, 0.13, 0.026, 0.09, 0.016);
    pushOval(bodyParts, "#141720", 0, 0.268, 0.128, 0.022);
    // Head
    const cy = headCenterY;
    pushOval(headParts, skin, 0, cy, 0, 0.21, 0.185, 0.18);
    pushOval(headParts, hair, 0, cy + 0.115, -0.01, 0.195, 0.095, 0.175);
    pushOval(headParts, hair, -0.06, cy + 0.13, 0.105, 0.11, 0.05, 0.06, -0.2);
    for (const s of [-1, 1]) {
      pushOval(headParts, skin, s * 0.198, cy - 0.005, 0, 0.038);
    }
    pushClassicEyesAndMouth(
      headParts,
      expressionOverride ?? 0,
      "#1f3248",
      "#f7958b",
      cy,
      0.172,
    );
    return {
      bodyParts,
      headParts,
      headgear: null,
      neckLocalY,
      headCenterY,
      headRadius,
    };
  }

  if (set === "anya") {
    neckLocalY = 0.285;
    const dress = "#1f222e";
    const goldTrim = "#eab949";
    const skin = "#ffe0c8";
    const hairPink = "#f59bb4";
    for (const s of [-1, 1]) {
      pushOval(
        bodyParts,
        "#151822",
        s * 0.062,
        0.042,
        0.024,
        0.055,
        0.042,
        0.075,
      );
      pushCylinder(bodyParts, "#ffffff", 0.085, 0.038, 0.042, 0.075, s * 0.062);
      pushOval(
        bodyParts,
        dress,
        s * 0.145,
        0.205,
        0,
        0.044,
        0.092,
        0.046,
        s * 0.34,
      );
      pushOval(bodyParts, skin, s * 0.175, 0.138, 0.012, 0.038);
    }
    // Eden Academy uniform dress with gold trim + red chest ribbon
    pushCylinder(bodyParts, dress, 0.185, 0.155, 0.105, 0.175);
    pushCylinder(bodyParts, goldTrim, 0.102, 0.158, 0.152, 0.016);
    pushOval(bodyParts, "#ffffff", 0, 0.268, 0.07, 0.072, 0.03, 0.05);
    pushOval(bodyParts, "#e03e3e", 0, 0.254, 0.125, 0.024);
    for (const s of [-1, 1]) {
      pushOval(
        bodyParts,
        "#e03e3e",
        s * 0.034,
        0.256,
        0.118,
        0.032,
        0.018,
        0.012,
        s * 0.35,
      );
    }
    // Head + pink hair
    const cy = headCenterY;
    pushOval(headParts, skin, 0, cy, 0, 0.2, 0.182, 0.176);
    pushOval(headParts, hairPink, 0, cy + 0.075, -0.028, 0.214, 0.145, 0.19);
    for (const s of [-1, 1]) {
      pushOval(
        headParts,
        hairPink,
        s * 0.165,
        cy - 0.015,
        0.035,
        0.06,
        0.13,
        0.075,
        s * 0.15,
      );
      pushOval(
        headParts,
        hairPink,
        s * 0.07,
        cy + 0.12,
        0.12,
        0.1,
        0.048,
        0.055,
        s * 0.2,
      );
    }
    pushClassicEyesAndMouth(
      headParts,
      expressionOverride ?? 0,
      "#247d52",
      "#fa9aa2",
      cy,
      0.169,
    );
    // Headgear: 2 black horns with gold rings
    const hgParts: Part[] = [];
    for (const s of [-1, 1]) {
      hgParts.push({
        geometry: new THREE.ConeGeometry(0.058, 0.135, 12),
        position: [s * 0.135, 0.365, 0.015],
        color: dress,
        rotation: [0, 0, -s * 0.26],
      });
      pushCylinder(
        hgParts,
        goldTrim,
        0.31,
        0.062,
        0.062,
        0.018,
        s * 0.12,
        0.015,
        0,
        -s * 0.26,
      );
    }
    headgear = bake(hgParts);
    return {
      bodyParts,
      headParts,
      headgear,
      neckLocalY,
      headCenterY,
      headRadius,
    };
  }

  if (set === "naruto") {
    neckLocalY = 0.3;
    const orange = "#f26d21";
    const black = "#222530";
    const skin = "#ffd1a6";
    const blonde = "#ffd23f";
    for (const s of [-1, 1]) {
      pushOval(
        bodyParts,
        "#253042",
        s * 0.068,
        0.044,
        0.024,
        0.058,
        0.044,
        0.08,
      );
      pushCylinder(bodyParts, orange, 0.1, 0.048, 0.052, 0.095, s * 0.068);
      pushOval(
        bodyParts,
        orange,
        s * 0.155,
        0.215,
        0,
        0.046,
        0.098,
        0.048,
        s * 0.34,
      );
      pushOval(bodyParts, skin, s * 0.188, 0.14, 0.014, 0.04);
    }
    pushOval(bodyParts, orange, 0, 0.195, 0, 0.142, 0.132, 0.118);
    pushOval(bodyParts, black, 0, 0.242, 0.01, 0.146, 0.068, 0.122);
    pushCylinder(bodyParts, orange, 0.285, 0.095, 0.105, 0.045);
    pushOval(bodyParts, "#e03e3e", 0, 0.215, -0.115, 0.042, 0.042, 0.015);
    // Head + spiky blonde hair + whiskers
    const cy = headCenterY;
    pushOval(headParts, skin, 0, cy, 0, 0.202, 0.182, 0.175);
    pushOval(headParts, blonde, 0, cy + 0.098, -0.02, 0.212, 0.112, 0.182);
    for (let i = -2; i <= 2; i++) {
      headParts.push({
        geometry: new THREE.ConeGeometry(0.05, 0.12, 6),
        position: [i * 0.065, cy + 0.18, 0.02 - Math.abs(i) * 0.02],
        color: blonde,
        rotation: [0.22, 0, -i * 0.25],
      });
    }
    for (const s of [-1, 1]) {
      pushBox(
        headParts,
        "#3d2b24",
        s * 0.128,
        cy - 0.028,
        0.155,
        0.042,
        0.008,
        0.012,
        s * 0.1,
      );
      pushBox(
        headParts,
        "#3d2b24",
        s * 0.132,
        cy - 0.048,
        0.155,
        0.044,
        0.008,
        0.012,
      );
    }
    pushClassicEyesAndMouth(
      headParts,
      expressionOverride ?? 0,
      "#1f5fa8",
      "#f78e85",
      cy,
      0.168,
    );
    // Konoha headband
    const hgParts: Part[] = [];
    pushCylinder(hgParts, "#264378", cy + 0.095, 0.206, 0.206, 0.055);
    pushBox(hgParts, "#d4dde8", 0, cy + 0.096, 0.195, 0.13, 0.048, 0.025);
    headgear = bake(hgParts);
    return {
      bodyParts,
      headParts,
      headgear,
      neckLocalY,
      headCenterY,
      headRadius,
    };
  }

  if (set === "goku") {
    neckLocalY = 0.31;
    const gi = "#f2651d";
    const blue = "#1c4587";
    const skin = "#f5c092";
    const hair = "#171a22";
    for (const s of [-1, 1]) {
      pushOval(bodyParts, blue, s * 0.072, 0.046, 0.025, 0.06, 0.046, 0.084);
      pushCylinder(bodyParts, gi, 0.105, 0.054, 0.058, 0.105, s * 0.072);
      pushOval(
        bodyParts,
        skin,
        s * 0.165,
        0.222,
        0,
        0.046,
        0.1,
        0.048,
        s * 0.35,
      );
      pushOval(bodyParts, blue, s * 0.195, 0.158, 0.01, 0.045, 0.032, 0.045);
      pushOval(bodyParts, skin, s * 0.205, 0.132, 0.015, 0.04);
    }
    pushOval(bodyParts, gi, 0, 0.21, 0, 0.154, 0.138, 0.122);
    pushOval(bodyParts, blue, 0, 0.268, 0.05, 0.092, 0.058, 0.092);
    pushCylinder(bodyParts, blue, 0.158, 0.148, 0.148, 0.04);
    pushBox(bodyParts, blue, 0.06, 0.118, 0.142, 0.03, 0.07, 0.02, -0.3);
    // Head + iconic spiky hair
    const cy = headCenterY;
    pushOval(headParts, skin, 0, cy, 0, 0.202, 0.184, 0.176);
    pushOval(headParts, hair, 0, cy + 0.095, -0.025, 0.21, 0.11, 0.18);
    const spikes: [number, number, number, number][] = [
      [-0.18, cy + 0.12, -0.01, 0.85],
      [0.18, cy + 0.13, -0.01, -0.85],
      [-0.14, cy + 0.2, 0, 0.48],
      [0.14, cy + 0.21, 0, -0.45],
      [0, cy + 0.23, -0.02, 0.08],
      [-0.07, cy + 0.21, 0.04, 0.22],
    ];
    for (const [sx, sy, sz, rz] of spikes) {
      headParts.push({
        geometry: new THREE.ConeGeometry(0.065, 0.165, 6),
        position: [sx, sy, sz],
        color: hair,
        rotation: [0, 0, rz],
      });
    }
    pushClassicEyesAndMouth(
      headParts,
      expressionOverride ?? 0,
      "#14161e",
      "#f28e7e",
      cy,
      0.168,
    );
    return {
      bodyParts,
      headParts,
      headgear: null,
      neckLocalY,
      headCenterY,
      headRadius,
    };
  }

  if (set === "luffy") {
    neckLocalY = 0.3;
    const vest = "#d92d2d";
    const shorts = "#2a5da8";
    const sash = "#f6c431";
    const skin = "#f6c499";
    const hair = "#1a1c24";
    for (const s of [-1, 1]) {
      pushOval(
        bodyParts,
        "#c68b53",
        s * 0.068,
        0.04,
        0.024,
        0.056,
        0.04,
        0.078,
      );
      pushCylinder(bodyParts, skin, 0.082, 0.038, 0.04, 0.068, s * 0.068);
      pushCylinder(bodyParts, shorts, 0.13, 0.052, 0.054, 0.07, s * 0.068);
      pushOval(bodyParts, skin, s * 0.15, 0.21, 0, 0.04, 0.095, 0.04, s * 0.34);
      pushOval(bodyParts, skin, s * 0.18, 0.138, 0.014, 0.036);
    }
    pushOval(bodyParts, skin, 0, 0.225, 0.03, 0.115, 0.105, 0.1);
    for (const s of [-1, 1]) {
      pushOval(bodyParts, vest, s * 0.078, 0.225, 0.005, 0.072, 0.105, 0.11);
    }
    pushOval(bodyParts, vest, 0, 0.22, -0.02, 0.135, 0.105, 0.098);
    pushCylinder(bodyParts, sash, 0, 0, 0, 0); // placeholder no-op avoided below
    bodyParts.pop();
    pushCylinder(bodyParts, sash, 0.162, 0.132, 0.132, 0.04);
    // Head + messy black hair + straw hat
    const cy = headCenterY;
    pushOval(headParts, skin, 0, cy, 0, 0.2, 0.182, 0.175);
    pushOval(headParts, hair, 0, cy + 0.092, -0.02, 0.208, 0.108, 0.182);
    for (const s of [-1, 1]) {
      pushOval(
        headParts,
        hair,
        s * 0.11,
        cy + 0.1,
        0.095,
        0.088,
        0.05,
        0.055,
        s * 0.25,
      );
    }
    pushBox(
      headParts,
      "#8c2f2f",
      -0.078,
      cy - 0.022,
      0.172,
      0.034,
      0.008,
      0.01,
      -0.15,
    );
    pushClassicEyesAndMouth(
      headParts,
      expressionOverride ?? 0,
      "#191c24",
      "#f58f86",
      cy,
      0.168,
    );
    // Straw hat with red band
    const hgParts: Part[] = [];
    pushCylinder(hgParts, "#f2c95c", cy + 0.13, 0.305, 0.295, 0.022);
    pushCylinder(hgParts, "#d62828", cy + 0.156, 0.195, 0.192, 0.036);
    pushOval(hgParts, "#f2c95c", 0, cy + 0.175, 0, 0.19, 0.105, 0.185);
    headgear = bake(hgParts);
    return {
      bodyParts,
      headParts,
      headgear,
      neckLocalY,
      headCenterY,
      headRadius,
    };
  }

  if (set === "conan") {
    neckLocalY = 0.285;
    const blazer = "#2456a4";
    const shorts = "#7a8494";
    const sneaker = "#d92b2b";
    const skin = "#ffe0c4";
    const hair = "#593825";
    for (const s of [-1, 1]) {
      pushOval(bodyParts, sneaker, s * 0.068, 0.044, 0.024, 0.058, 0.044, 0.08);
      pushCylinder(bodyParts, "#ffffff", 0.082, 0.038, 0.04, 0.052, s * 0.068);
      pushCylinder(bodyParts, shorts, 0.125, 0.05, 0.054, 0.068, s * 0.068);
      pushOval(
        bodyParts,
        blazer,
        s * 0.145,
        0.21,
        0,
        0.044,
        0.095,
        0.046,
        s * 0.34,
      );
      pushOval(bodyParts, skin, s * 0.178, 0.138, 0.012, 0.038);
    }
    pushOval(bodyParts, blazer, 0, 0.205, 0, 0.138, 0.115, 0.115);
    pushOval(bodyParts, "#ffffff", 0, 0.235, 0.095, 0.055, 0.068, 0.028);
    // Red bow tie
    pushOval(bodyParts, "#e02828", 0, 0.268, 0.124, 0.022);
    for (const s of [-1, 1]) {
      pushOval(
        bodyParts,
        "#e02828",
        s * 0.038,
        0.268,
        0.118,
        0.034,
        0.02,
        0.014,
        s * 0.28,
      );
    }
    // Head + brown hair + white round glasses
    const cy = headCenterY;
    pushOval(headParts, skin, 0, cy, 0, 0.202, 0.182, 0.176);
    pushOval(headParts, hair, 0, cy + 0.095, -0.022, 0.21, 0.11, 0.182);
    headParts.push({
      geometry: new THREE.ConeGeometry(0.045, 0.105, 6),
      position: [0.02, cy + 0.205, -0.02],
      color: hair,
      rotation: [0.15, 0, -0.35],
    });
    pushClassicEyesAndMouth(
      headParts,
      expressionOverride ?? 0,
      "#1d3b66",
      "#fa968e",
      cy,
      0.168,
    );
    // Glasses rims + bridge
    for (const s of [-1, 1]) {
      headParts.push({
        geometry: new THREE.TorusGeometry(0.042, 0.008, 8, 18),
        position: [s * 0.075, cy + 0.018, 0.178],
        color: "#ffffff",
      });
    }
    pushBox(headParts, "#ffffff", 0, cy + 0.022, 0.182, 0.042, 0.01, 0.012);
    return {
      bodyParts,
      headParts,
      headgear: null,
      neckLocalY,
      headCenterY,
      headRadius,
    };
  }

  // doraemon
  neckLocalY = 0.275;
  const blue = "#1e90e8";
  const white = "#ffffff";
  for (const s of [-1, 1]) {
    pushOval(bodyParts, white, s * 0.075, 0.044, 0.02, 0.068, 0.044, 0.078);
    pushOval(bodyParts, blue, s * 0.155, 0.2, 0, 0.048, 0.088, 0.048, s * 0.42);
    pushOval(bodyParts, white, s * 0.19, 0.145, 0.01, 0.048);
  }
  pushOval(bodyParts, blue, 0, 0.18, 0, 0.168, 0.138, 0.148);
  pushOval(bodyParts, white, 0, 0.182, 0.118, 0.118, 0.105, 0.045);
  pushOval(bodyParts, "#cbd5e1", 0, 0.158, 0.155, 0.082, 0.052, 0.014);
  // Red collar + golden bell
  pushCylinder(bodyParts, "#e02828", 0.268, 0.128, 0.128, 0.032);
  pushOval(bodyParts, "#ffd23f", 0, 0.258, 0.142, 0.034);
  // Head
  const cy = headCenterY;
  pushOval(headParts, blue, 0, cy, 0, 0.215, 0.195, 0.195);
  pushOval(headParts, white, 0, cy - 0.025, 0.062, 0.185, 0.148, 0.15);
  for (const s of [-1, 1]) {
    pushOval(
      headParts,
      white,
      s * 0.052,
      cy + 0.07,
      0.175,
      0.048,
      0.058,
      0.022,
    );
    pushOval(
      headParts,
      "#181a24",
      s * 0.042,
      cy + 0.072,
      0.194,
      0.018,
      0.024,
      0.012,
    );
    pushBox(
      headParts,
      "#222530",
      s * 0.125,
      cy - 0.008,
      0.175,
      0.06,
      0.006,
      0.008,
      s * 0.14,
    );
    pushBox(
      headParts,
      "#222530",
      s * 0.128,
      cy - 0.032,
      0.175,
      0.062,
      0.006,
      0.008,
    );
  }
  pushOval(headParts, "#e02828", 0, cy + 0.024, 0.205, 0.026);
  pushArc(headParts, "#632c28", 0, cy - 0.05, 0.196, 0.042, Math.PI);
  // Headgear: bamboo copter
  const hgParts: Part[] = [];
  pushCylinder(hgParts, "#f4c542", cy + 0.198, 0.04, 0.032, 0.028);
  pushCylinder(hgParts, "#d97706", cy + 0.245, 0.01, 0.01, 0.085);
  pushBox(hgParts, "#f4c542", 0, cy + 0.292, 0, 0.28, 0.014, 0.032);
  pushBox(hgParts, "#f4c542", 0, cy + 0.292, 0, 0.032, 0.014, 0.28);
  headgear = bake(hgParts);
  return {
    bodyParts,
    headParts,
    headgear,
    neckLocalY,
    headCenterY,
    headRadius,
  };
}

export function mascotParts(
  appearance: AppearanceInput | SeatAppearance,
  color: string,
  expressionOverride?: number,
): MascotParts {
  const spec = buildSetSpec(
    appearance.set,
    appearance.classicId,
    color,
    expressionOverride,
  );
  return {
    base: buildBase(color),
    body: bake(spec.bodyParts),
    defaultHead: bake(spec.headParts),
    headgear: spec.headgear,
    neckLocalY: spec.neckLocalY,
    headCenterY: spec.headCenterY,
    headRadius: spec.headRadius,
  };
}

/** Legacy merged-geometry helper retained for existing mascot.test.ts compatibility. */
export function mascot(kind: number, hat: number, mood: number, color: string) {
  const classicId = kind + hat * 4 + Math.min(2, mood) * 16;
  const parts = mascotParts(
    {
      set: "classic",
      classicId,
      height: 100,
      build: 100,
      headScale: 100,
      showHeadgear: hat > 0,
    },
    color,
    mood,
  );
  const toMerge: Part[] = [
    { geometry: parts.base, position: [0, 0, 0] },
    { geometry: parts.body, position: [0, FOOT_Y, 0] },
    {
      geometry: parts.defaultHead,
      position: [0, FOOT_Y + parts.neckLocalY, 0],
    },
  ];
  if (parts.headgear) {
    toMerge.push({
      geometry: parts.headgear,
      position: [0, FOOT_Y + parts.neckLocalY, 0],
    });
  }
  return bake(toMerge);
}
