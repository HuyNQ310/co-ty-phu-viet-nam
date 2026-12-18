import type { MeshStandardMaterial } from "three";

// Carry each painted facade's own color into the warm evening illumination.
export const litFacades: MeshStandardMaterial["onBeforeCompile"] = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <emissivemap_fragment>",
    `
 #include <emissivemap_fragment>
 totalEmissiveRadiance += diffuseColor.rgb * vec3(.53,.43,.36);
 `,
  );
};

// A soft camera-facing light stays on the faces as the board rotates.
// Tint the painted colors themselves so the eyes and outlines stay dark.
export const litPawns: MeshStandardMaterial["onBeforeCompile"] = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <emissivemap_fragment>",
    `
 #include <emissivemap_fragment>
 float facing = clamp(normal.z, 0.0, 1.0);
 vec3 fill = mix(vec3(.35, .33, .31), vec3(.83, .72, .59), facing);
 totalEmissiveRadiance += diffuseColor.rgb * fill;
 `,
  );
};
