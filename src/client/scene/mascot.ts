import * as THREE from "three";
import { resolveHair, resolveOutfit, resolveSkin } from "../ui/Characters.js";
import { bake } from "./Landmarks.js";

export function mascot(
  kind: number,
  hat: number,
  mood: number,
  color: string,
  outfit = 0,
  tone = 0,
  hair = 0,
  skipHead = false,
) {
  const parts: Parameters<typeof bake>[0][number][] = [];
  const fur = resolveSkin(kind, tone),
    worn = resolveOutfit(kind, outfit),
    hairStyle = resolveHair(kind, hair),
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
  const sleeveColor =
    worn === 1
      ? "#1e293b"
      : worn === 2
        ? "#fffaf0"
        : worn === 3
          ? "#173b45"
          : worn === 4
            ? "#c74024"
            : worn === 5
              ? "#334155"
              : worn === 6
                ? "#0f172a"
                : worn === 7
                  ? "#162a31"
                  : worn === 8
                    ? "#f8fafc"
                    : color;
  const cuffColor =
    worn === 1 || worn === 4 || worn === 8
      ? gold
      : worn === 2
        ? "#1e3a8a"
        : worn === 3
          ? "#fffaf0"
          : worn === 5
            ? "#38bdf8"
            : null;
  oval(sleeveColor, 0, 0.249, 0, 0.154, 0.174, 0.129);
  if (worn === 1) {
    // Shonen Jacket: open navy jacket, cream tee, gold belt, popped collar & epaulettes
    cylinder("#1e293b", 0.22, 0.172, 0.15, 0.18);
    oval("#fffaf0", 0, 0.255, 0.118, 0.056, 0.092, 0.024);
    cylinder("#0f172a", 0.145, 0.176, 0.174, 0.032);
    oval(gold, 0, 0.145, 0.168, 0.034, 0.024, 0.015);
    cylinder("#0f172a", 0.355, 0.138, 0.154, 0.058);
    for (const s of [-1, 1]) {
      oval(gold, s * 0.135, 0.345, 0.01, 0.048, 0.016, 0.045, -s * 0.25);
      oval(gold, s * 0.042, 0.255, 0.138, 0.011, 0.075, 0.01);
    }
  } else if (worn === 2) {
    // Sailor Idol: pleated navy skirt with white stripe, white blouse, broad collar, crimson bow
    cylinder("#1e3a8a", 0.11, 0.225, 0.166, 0.12);
    cylinder("#fffaf0", 0.068, 0.218, 0.212, 0.016);
    cylinder("#fffaf0", 0.26, 0.158, 0.146, 0.15);
    cylinder("#1e3a8a", 0.338, 0.158, 0.172, 0.042);
    cylinder("#fffaf0", 0.346, 0.152, 0.166, 0.014);
    for (const s of [-1, 1]) {
      oval("#e11d48", s * 0.032, 0.295, 0.148, 0.034, 0.022, 0.018, s * 0.25);
      oval("#e11d48", s * 0.018, 0.255, 0.152, 0.012, 0.034, 0.01, -s * 0.2);
    }
    oval("#fde047", 0, 0.295, 0.162, 0.016);
  } else if (worn === 3) {
    // Tycoon Suit: tailored teal-charcoal suit, white shirt, lapels, crimson tie & gold buttons
    cylinder("#173b45", 0.22, 0.17, 0.152, 0.185);
    oval("#fffaf0", 0, 0.285, 0.125, 0.048, 0.078, 0.022);
    for (const s of [-1, 1]) {
      oval("#0f2830", s * 0.048, 0.285, 0.132, 0.024, 0.065, 0.016, -s * 0.32);
    }
    oval("#c74024", 0, 0.268, 0.148, 0.017, 0.068, 0.014);
    oval("#e11d48", 0, 0.325, 0.148, 0.022, 0.018, 0.015);
    oval(gold, 0.072, 0.285, 0.138, 0.024, 0.016, 0.01);
    for (const by of [0.22, 0.185]) oval(gold, 0, by, 0.165, 0.011);
  } else if (worn === 4) {
    // Ao dai: flowing crimson tunic over cream silk, Mandarin collar, gold medallion & hem
    cylinder("#fffaf0", 0.095, 0.212, 0.185, 0.11);
    cylinder("#c74024", 0.2, 0.195, 0.15, 0.21);
    cylinder("#98291a", 0.355, 0.132, 0.135, 0.045);
    cylinder(gold, 0.372, 0.134, 0.134, 0.012);
    oval(gold, 0, 0.22, 0.156, 0.02, 0.095, 0.015);
    oval("#fde047", 0, 0.295, 0.15, 0.032, 0.032, 0.015);
    oval("#b91c1c", 0, 0.295, 0.16, 0.018, 0.018, 0.012);
  } else if (worn === 5) {
    // Cyber Armor: gunmetal chestplate, shoulder pauldrons, cyan energy belt & reactor core
    cylinder("#334155", 0.23, 0.172, 0.156, 0.175);
    cylinder("#0f172a", 0.15, 0.176, 0.175, 0.028);
    oval("#38bdf8", 0, 0.15, 0.168, 0.045, 0.014, 0.012);
    oval("#0f172a", 0, 0.275, 0.145, 0.06, 0.06, 0.018);
    oval("#38bdf8", 0, 0.275, 0.158, 0.038);
    oval("#e0f2fe", 0, 0.275, 0.168, 0.018);
    for (const s of [-1, 1]) {
      oval("#475569", s * 0.152, 0.338, 0, 0.064, 0.036, 0.064, -s * 0.3);
      oval("#38bdf8", s * 0.175, 0.345, 0.02, 0.022, 0.014, 0.022);
    }
  } else if (worn === 6) {
    // Jujutsu High dark uniform + tall standing collar + gold swirl button
    cylinder("#0f172a", 0.22, 0.172, 0.15, 0.185);
    cylinder("#0f172a", 0.365, 0.132, 0.142, 0.072);
    cylinder("#1e293b", 0.398, 0.14, 0.14, 0.012);
    oval(gold, 0, 0.355, 0.145, 0.018);
  } else if (worn === 7) {
    // Demon Slayer oversized dark-teal uniform + hakama + white belt + katana hilt
    cylinder("#112228", 0.11, 0.215, 0.168, 0.12);
    cylinder("#162a31", 0.23, 0.174, 0.152, 0.17);
    cylinder("#162a31", 0.362, 0.132, 0.142, 0.065);
    cylinder("#e2e8f0", 0.392, 0.138, 0.138, 0.012);
    cylinder("#e2e8f0", 0.16, 0.178, 0.176, 0.028);
    oval("#cbd5e1", -0.02, 0.16, 0.17, 0.026, 0.022, 0.014);
    for (const by of [0.32, 0.25, 0.19]) oval(gold, 0, by, 0.156, 0.013);
    parts.push({
      geometry: new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8),
      position: [-0.08, 0.235, 0.148],
      color: "#1e293b",
      rotation: [0.15, 0, 0.55],
    });
    oval("#d97706", -0.025, 0.185, 0.162, 0.024, 0.024, 0.01);
  } else if (worn === 8) {
    // Frieren Mage outfit: tailored white A-line skirt & conical capelet with gold trim, striped chest V-panel, belt & crescent staff
    cylinder("#f8fafc", 0.122, 0.212, 0.148, 0.115);
    cylinder(gold, 0.068, 0.215, 0.21, 0.011);
    cylinder("#f8fafc", 0.245, 0.162, 0.145, 0.15);
    cylinder("#1e293b", 0.178, 0.168, 0.166, 0.022);
    oval("#e2e8f0", 0, 0.178, 0.168, 0.022, 0.018, 0.012);
    oval("#334155", 0, 0.178, 0.175, 0.012, 0.01, 0.008);
    // Smooth conical capelet with crisp gold hem
    cylinder("#f8fafc", 0.328, 0.208, 0.132, 0.088);
    cylinder(gold, 0.282, 0.211, 0.206, 0.01);
    // Crisp standing collar + gold trim & clasp
    cylinder("#f8fafc", 0.382, 0.132, 0.136, 0.038);
    cylinder(gold, 0.398, 0.136, 0.136, 0.009);
    oval(gold, 0, 0.378, 0.138, 0.012);
    // Front V-opening showing black-and-white striped inner shirt framed by gold trim
    parts.push({
      geometry: new THREE.BoxGeometry(0.068, 0.092, 0.018),
      position: [0, 0.312, 0.168],
      color: "#f8fafc",
      rotation: [-0.36, 0, 0],
    });
    for (const [sy, sz] of [
      [0.342, 0.164],
      [0.314, 0.175],
      [0.286, 0.186],
    ] as const) {
      parts.push({
        geometry: new THREE.BoxGeometry(0.064, 0.012, 0.02),
        position: [0, sy, sz],
        color: "#1e293b",
        rotation: [-0.36, 0, 0],
      });
    }
    for (const s of [-1, 1]) {
      parts.push({
        geometry: new THREE.BoxGeometry(0.01, 0.096, 0.02),
        position: [s * 0.036, 0.312, 0.169],
        color: gold,
        rotation: [-0.36, 0, s * 0.08],
      });
    }
    // Iconic crimson & gold crescent mage staff held cleanly beside her right hand (fully visible)
    parts.push({
      geometry: new THREE.CylinderGeometry(0.013, 0.013, 0.56, 8),
      position: [0.225, 0.34, 0.075],
      color: "#991b1b",
      rotation: [0.06, 0, -0.18],
    });
    oval(gold, 0.175, 0.065, 0.058, 0.018);
    parts.push({
      geometry: new THREE.TorusGeometry(0.052, 0.012, 8, 16, Math.PI * 1.45),
      position: [0.275, 0.625, 0.092],
      color: gold,
      rotation: [0.06, 0, -0.25],
    });
    oval("#dc2626", 0.275, 0.625, 0.095, 0.025, 0.025, 0.02);
    oval(gold, 0.265, 0.57, 0.088, 0.02, 0.016, 0.02);
  } else {
    oval(cream, 0, 0.258, 0.112, 0.084, 0.088, 0.026);
  }
  for (const s of [-1, 1]) {
    oval(ink, s * 0.079, 0.102, 0.042, 0.071, 0.055, 0.088);
    oval(sleeveColor, s * 0.159, 0.266, 0, 0.052, 0.105, 0.062, s * 0.36);
    if (cuffColor)
      oval(cuffColor, s * 0.178, 0.215, 0.01, 0.044, 0.022, 0.044, s * 0.36);
    oval(fur, s * 0.189, 0.193, 0.015, 0.049);
    if (worn === 0)
      oval(gold, s * 0.039, 0.335, 0.133, 0.048, 0.024, 0.018, s * 0.35);
  }
  if (worn === 0) oval("#df532a", 0, 0.334, 0.151, 0.022);
  if (!skipHead) {
    oval(fur, 0, 0.513, 0, 0.218, 0.188, 0.184);
    if (hairStyle === 1) oval("#492e29", 0, 0.609, -0.029, 0.224, 0.122, 0.191);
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
      } else if (kind === 4) {
        parts.push({
          geometry: new THREE.ConeGeometry(0.052, 0.13, 5),
          position: [0.125 * s, 0.665, 0.02],
          color: "#f59e0b",
          rotation: [0, 0, -s * 0.3],
        });
      } else if (kind === 5) {
        oval("#64748b", s * 0.21, 0.515, 0, 0.036, 0.06, 0.05);
        oval("#38bdf8", s * 0.228, 0.515, 0, 0.018);
      } else if (kind === 10) {
        // Pointed Elf ears + red teardrop earrings
        parts.push({
          geometry: new THREE.ConeGeometry(0.032, 0.14, 5),
          position: [s * 0.245, 0.505, 0.02],
          color: fur,
          rotation: [0, 0, -s * 1.48],
        });
        oval("#dc2626", s * 0.205, 0.458, 0.025, 0.013, 0.024, 0.013);
      } else if (kind >= 6) {
        if (hairStyle !== 5) oval(fur, s * 0.205, 0.505, 0, 0.038);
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
      }
      if (hairStyle === 1)
        oval("#492e29", s * 0.094, 0.627, 0.108, 0.122, 0.055, 0.065, s * 0.24);
      if (hairStyle === 4) {
        oval("#ec4899", s * 0.205, 0.44, -0.055, 0.062, 0.175, 0.065, s * 0.18);
        oval("#fde047", s * 0.185, 0.57, -0.01, 0.028);
      }
      if (hairStyle === 5) {
        // Sleek cheek-framing front locks hugging the face (no gap) + slim mint-cyan tips
        oval(
          "#16262e",
          s * 0.168,
          0.455,
          0.108,
          0.025,
          0.135,
          0.026,
          -s * 0.03,
        );
        parts.push({
          geometry: new THREE.ConeGeometry(0.023, 0.095, 6),
          position: [s * 0.17, 0.285, 0.112],
          color: "#5eead4",
          rotation: [Math.PI, 0, -s * 0.02],
        });
        // Continuous side-back curtain hugging the head & shoulders (zero gap)
        oval(
          "#16262e",
          s * 0.192,
          0.445,
          -0.025,
          0.042,
          0.175,
          0.095,
          -s * 0.04,
        );
        oval("#5eead4", s * 0.2, 0.275, -0.04, 0.034, 0.072, 0.068, -s * 0.05);
        parts.push({
          geometry: new THREE.ConeGeometry(0.028, 0.1, 6),
          position: [s * 0.205, 0.195, -0.045],
          color: "#5eead4",
          rotation: [Math.PI, 0, -s * 0.06],
        });
      }
      if (hairStyle === 6) {
        // Frieren cheek-framing locks (anchored into temple/crown, zero gap) + seamless curved high twin-tails
        oval("#f1f5f9", s * 0.172, 0.525, 0.088, 0.022, 0.11, 0.026, -s * 0.04);
        oval("#3b82f6", s * 0.198, 0.585, -0.005, 0.025, 0.025, 0.025);
        for (const [tx, ty, tz, rx, ry, rz, tilt] of [
          [0.205, 0.575, -0.01, 0.044, 0.048, 0.044, -0.55],
          [0.235, 0.515, -0.02, 0.044, 0.068, 0.044, -0.25],
          [0.252, 0.43, -0.025, 0.04, 0.075, 0.04, 0.05],
          [0.256, 0.34, -0.028, 0.033, 0.068, 0.033, 0.08],
          [0.258, 0.265, -0.03, 0.022, 0.052, 0.022, 0.05],
        ] as const) {
          oval("#e2e8f0", s * tx, ty, tz, rx, ry, rz, s * tilt);
        }
      }
      oval(pink, s * 0.135, 0.481, 0.141, 0.032, 0.016, 0.011);
      if (kind !== 8) {
        if (mood === 2 || (mood === 1 && s > 0))
          arc(ink, s * 0.078, 0.524, 0.178, 0.026, 0);
        else {
          const eyeColor =
            kind === 9 ? "#2dd4bf" : kind === 10 ? "#10b981" : ink;
          oval(eyeColor, s * 0.078, 0.532, 0.17, 0.023, 0.032, 0.014);
          oval("#ffffff", s * 0.078 + 0.007, 0.543, 0.184, 0.008);
        }
      }
      if (kind && kind < 5)
        oval(cream, s * 0.029, 0.473, 0.174, 0.048, 0.036, 0.019);
    }
    if (kind === 4) {
      parts.push({
        geometry: new THREE.ConeGeometry(0.058, 0.145, 5),
        position: [0, 0.72, -0.02],
        color: "#f59e0b",
      });
    } else if (kind === 5) {
      oval("#0f172a", 0, 0.53, 0.155, 0.145, 0.048, 0.045);
      parts.push({
        geometry: new THREE.CylinderGeometry(0.012, 0.012, 0.11, 10),
        position: [0, 0.73, 0],
        color: "#475569",
      });
      oval("#facc15", 0, 0.79, 0, 0.036);
    }
    if (hairStyle === 3) {
      oval("#f97316", 0, 0.605, -0.02, 0.228, 0.126, 0.196);
      oval("#f97316", 0, 0.52, -0.065, 0.214, 0.165, 0.145);
      for (const [sx, sz, tilt] of [
        [-0.1, 0.02, 0.36],
        [-0.04, 0.05, 0.14],
        [0.04, 0.05, -0.14],
        [0.1, 0.02, -0.36],
      ] as const) {
        parts.push({
          geometry: new THREE.ConeGeometry(0.058, 0.145, 6),
          position: [sx, 0.715, sz],
          color: "#f97316",
          rotation: [0.16, 0, tilt],
        });
      }
    } else if (hairStyle === 4) {
      oval("#ec4899", 0, 0.612, -0.025, 0.228, 0.124, 0.196);
      oval("#ec4899", 0, 0.5, -0.075, 0.218, 0.18, 0.145);
      oval("#f472b6", 0, 0.595, 0.11, 0.17, 0.045, 0.075);
    } else if (hairStyle === 2) {
      oval("#f1f5f9", 0, 0.61, -0.02, 0.232, 0.125, 0.198);
      oval("#e2e8f0", 0, 0.52, -0.07, 0.22, 0.17, 0.148);
      for (const [sx, sy, sz, rx, rz, h] of [
        [-0.19, 0.65, 0.02, 0.15, 0.95, 0.16],
        [-0.14, 0.72, 0.03, 0.18, 0.58, 0.18],
        [-0.05, 0.75, 0.01, 0.12, 0.22, 0.17],
        [0.05, 0.75, 0.01, 0.12, -0.22, 0.17],
        [0.14, 0.72, 0.03, 0.18, -0.58, 0.18],
        [0.19, 0.65, 0.02, 0.15, -0.95, 0.16],
        [-0.13, 0.69, -0.08, -0.3, 0.55, 0.16],
        [0, 0.73, -0.09, -0.32, 0, 0.17],
        [0.13, 0.69, -0.08, -0.3, -0.55, 0.16],
      ] as const) {
        parts.push({
          geometry: new THREE.ConeGeometry(0.062, h, 5),
          position: [sx, sy, sz],
          color: "#f8fafc",
          rotation: [rx, 0, rz],
        });
      }
      for (const [bx, bz, tilt] of [
        [-0.12, 0.145, 0.22],
        [-0.05, 0.175, 0.08],
        [0.02, 0.18, -0.06],
        [0.09, 0.16, -0.2],
      ] as const) {
        parts.push({
          geometry: new THREE.ConeGeometry(0.038, 0.11, 5),
          position: [bx, 0.575, bz],
          color: "#f8fafc",
          rotation: [Math.PI - 0.35, 0, tilt],
        });
      }
    } else if (hairStyle === 5) {
      // Muichiro Mist Long: smooth dark-teal crown, sleek back curtain with mint-cyan tips + fine layered bangs
      oval("#16262e", 0, 0.618, -0.02, 0.224, 0.118, 0.194);
      oval("#16262e", 0, 0.45, -0.095, 0.218, 0.215, 0.115);
      oval("#5eead4", 0, 0.26, -0.11, 0.205, 0.072, 0.085);
      for (const [bx, bz, tilt, h] of [
        [-0.135, 0.138, 0.12, 0.095],
        [-0.09, 0.164, 0.06, 0.09],
        [-0.045, 0.178, 0.03, 0.082],
        [0, 0.182, 0, 0.092],
        [0.045, 0.178, -0.03, 0.082],
        [0.09, 0.164, -0.06, 0.09],
        [0.135, 0.138, -0.12, 0.095],
      ] as const) {
        parts.push({
          geometry: new THREE.ConeGeometry(0.025, h, 5),
          position: [bx, 0.585, bz],
          color: "#16262e",
          rotation: [Math.PI - 0.25, 0, tilt],
        });
      }
    } else if (hairStyle === 6) {
      // Frieren silver-white crown & sleek center-parted bangs
      oval("#f1f5f9", 0, 0.618, -0.015, 0.22, 0.116, 0.192);
      oval("#e2e8f0", 0, 0.515, -0.085, 0.208, 0.145, 0.12);
      for (const [bx, by, bz, tilt, h] of [
        [-0.138, 0.578, 0.135, 0.18, 0.095],
        [-0.095, 0.585, 0.162, 0.14, 0.088],
        [-0.048, 0.592, 0.178, 0.1, 0.082],
        [0.048, 0.592, 0.178, -0.1, 0.082],
        [0.095, 0.585, 0.162, -0.14, 0.088],
        [0.138, 0.578, 0.135, -0.18, 0.095],
      ] as const) {
        parts.push({
          geometry: new THREE.ConeGeometry(0.024, h, 5),
          position: [bx, by, bz],
          color: "#f1f5f9",
          rotation: [Math.PI - 0.26, 0, tilt],
        });
      }
    }
    if (kind === 8) {
      // Round dark Gojo sunglasses (clean, symmetrical, no blue dot)
      for (const s of [-1, 1]) {
        oval("#cbd5e1", s * 0.082, 0.52, 0.176, 0.056, 0.056, 0.015);
        oval("#0f172a", s * 0.082, 0.52, 0.183, 0.048, 0.048, 0.015);
        oval("#334155", s * 0.082 - 0.013, 0.535, 0.194, 0.011);
      }
      oval("#cbd5e1", 0, 0.526, 0.186, 0.034, 0.008, 0.01);
    }
    if (kind && kind < 5) oval("#502d2a", 0, 0.491, 0.195, 0.022, 0.014, 0.013);
    if (mood === 3) {
      arc("#632c28", 0, 0.437, 0.196, 0.024, 0);
      oval("#79deff", 0.091, 0.474, 0.177, 0.013, 0.028, 0.013);
    } else if (mood === 2) {
      oval(ink, 0, 0.447, 0.178, 0.033, 0.031, 0.013);
      oval(pink, 0, 0.435, 0.189, 0.021, 0.013, 0.007);
    } else arc("#632c28", 0, 0.459, 0.19, 0.024, Math.PI);
  }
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
  } else if (hat === 4) {
    cylinder("#dc2626", 0.59, 0.224, 0.226, 0.064);
    oval("#fde047", 0, 0.595, 0.192, 0.026);
    oval("#b91c1c", 0.22, 0.585, -0.06, 0.09, 0.026, 0.028, -0.35);
  } else if (hat === 5) {
    for (const s of [-1, 1]) {
      oval("#1e293b", s * 0.078, 0.532, 0.178, 0.056, 0.042, 0.02);
    }
    oval("#eab308", 0, 0.542, 0.186, 0.035, 0.01, 0.012);
    oval("#334155", 0, 0.655, -0.01, 0.212, 0.095, 0.185);
    oval("#eab308", 0, 0.625, 0.145, 0.17, 0.016, 0.095);
  }
  return bake(parts);
}
