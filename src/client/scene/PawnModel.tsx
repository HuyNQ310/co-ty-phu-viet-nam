import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type {
  AppearanceInput,
  SeatAppearance,
} from "../../shared/character.js";
import { FOOT_Y, mascotParts } from "./mascot.js";
import { litPawns } from "./night.js";

export type PawnModelProps = {
  appearance: AppearanceInput | SeatAppearance;
  color: string;
  faceSrc?: string | null;
  expression?: number;
  night?: boolean;
  roughness?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
};

export default function PawnModel({
  appearance,
  color,
  faceSrc = null,
  expression,
  night = false,
  roughness = 0.68,
  castShadow = true,
  receiveShadow = true,
}: PawnModelProps) {
  const invalidate = useThree((state) => state.invalidate);
  const [faceTexture, setFaceTexture] = useState<THREE.Texture | null>(null);

  const { set, classicId } = appearance;
  const parts = useMemo(
    () => mascotParts({ set, classicId }, color, expression),
    [set, classicId, color, expression],
  );

  useEffect(() => {
    return () => {
      parts.base.dispose();
      parts.body.dispose();
      parts.defaultHead.dispose();
      parts.headgear?.dispose();
    };
  }, [parts]);

  const bobbleGeo = useMemo(() => {
    const faceSize = parts.headRadius * 2.15;
    const discRadius = parts.headRadius * 0.78;
    return {
      plane: new THREE.PlaneGeometry(faceSize, faceSize),
      disc: new THREE.CylinderGeometry(discRadius, discRadius, 0.044, 24),
    };
  }, [parts.headRadius]);

  useEffect(() => {
    return () => {
      bobbleGeo.plane.dispose();
      bobbleGeo.disc.dispose();
    };
  }, [bobbleGeo]);

  useEffect(() => {
    if (!faceSrc) {
      setFaceTexture((prev) => {
        prev?.dispose();
        return null;
      });
      invalidate();
      return;
    }
    let cancelled = false;
    let activeTexture: THREE.Texture | null = null;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const texture = new THREE.Texture(img);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      texture.needsUpdate = true;
      activeTexture = texture;
      setFaceTexture((prev) => {
        prev?.dispose();
        return texture;
      });
      invalidate();
    };
    img.onerror = () => {
      if (cancelled) return;
      setFaceTexture((prev) => {
        prev?.dispose();
        return null;
      });
      invalidate();
    };
    img.src = faceSrc;
    return () => {
      cancelled = true;
      if (activeTexture) {
        activeTexture.dispose();
        activeTexture = null;
      }
      setFaceTexture((prev) => {
        prev?.dispose();
        return null;
      });
    };
  }, [faceSrc, invalidate]);

  const renderKey = `${appearance.set}:${appearance.classicId}:${appearance.height}:${appearance.build}:${appearance.headScale}:${appearance.showHeadgear}:${color}:${expression ?? ""}:${night}`;
  const prevRenderKey = useRef("");
  useEffect(() => {
    if (prevRenderKey.current !== renderKey) {
      prevRenderKey.current = renderKey;
      invalidate();
    }
  });

  const heightScale = appearance.height / 100;
  const buildScale = appearance.build / 100;
  const headScale = appearance.headScale / 100;
  const nightCompile = night ? { onBeforeCompile: litPawns } : {};

  return (
    <group>
      <mesh
        geometry={parts.base}
        castShadow={castShadow}
        receiveShadow={receiveShadow}
      >
        <meshStandardMaterial
          key={String(night)}
          {...nightCompile}
          vertexColors
          roughness={roughness}
        />
      </mesh>
      <group
        position={[0, FOOT_Y, 0]}
        scale={[buildScale, heightScale, buildScale]}
      >
        <mesh
          geometry={parts.body}
          castShadow={castShadow}
          receiveShadow={receiveShadow}
        >
          <meshStandardMaterial
            key={String(night)}
            {...nightCompile}
            vertexColors
            roughness={roughness}
          />
        </mesh>
      </group>
      <group
        position={[0, FOOT_Y + parts.neckLocalY * heightScale, 0]}
        scale={headScale}
      >
        {faceSrc && faceTexture ? (
          <group position={[0, parts.headCenterY, 0]}>
            <mesh
              geometry={bobbleGeo.disc}
              rotation={[Math.PI / 2, 0, 0]}
              position={[0, 0, -0.002]}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
            >
              <meshStandardMaterial
                key={String(night)}
                {...nightCompile}
                color="#f5ede0"
                roughness={0.72}
              />
            </mesh>
            <mesh geometry={bobbleGeo.plane} position={[0, 0, 0.028]}>
              <meshStandardMaterial
                map={faceTexture}
                emissive="#ffffff"
                emissiveMap={faceTexture}
                emissiveIntensity={night ? 0.52 : 0.28}
                transparent
                alphaTest={0.12}
                roughness={0.58}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        ) : (
          <mesh
            geometry={parts.defaultHead}
            castShadow={castShadow}
            receiveShadow={receiveShadow}
          >
            <meshStandardMaterial
              key={String(night)}
              {...nightCompile}
              vertexColors
              roughness={roughness}
            />
          </mesh>
        )}
        {appearance.showHeadgear && parts.headgear && (
          <mesh
            geometry={parts.headgear}
            castShadow={castShadow}
            receiveShadow={receiveShadow}
          >
            <meshStandardMaterial
              key={String(night)}
              {...nightCompile}
              vertexColors
              roughness={roughness}
            />
          </mesh>
        )}
      </group>
    </group>
  );
}
