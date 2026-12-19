import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";

export function FacePhotoHead({
  photo,
  rimColor,
}: {
  photo: string;
  rimColor: string;
}) {
  const invalidate = useThree((state) => state.invalidate);
  const texture = useMemo(() => {
    const tex = new THREE.TextureLoader().load(photo, () => {
      tex.needsUpdate = true;
      invalidate();
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [photo, invalidate]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <group position={[0, 0.535, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.202, 0.202, 0.036, 32]} />
        <meshStandardMaterial color={rimColor} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.019]}>
        <circleGeometry args={[0.19, 32]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, -0.019]} rotation={[0, Math.PI, 0]}>
        <circleGeometry args={[0.19, 32]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}
