import type { BufferGeometry, MeshBasicMaterial, MeshStandardMaterial } from "three";

/**
 * The meshes of merged parts, each with its material; `shadows` lets them cast and take shadows.
 * Shared by the rooms round the gaming table (`FeltRoom.tsx`, `BenchRoom.tsx`).
 */
export function Merged({ geometries, materials, shadows }: { geometries: Map<string, BufferGeometry>; materials: Record<string, MeshStandardMaterial | MeshBasicMaterial>; shadows: boolean }) {
  return (
    <>
      {[...geometries].map(([key, g]) => (
        <mesh key={key} geometry={g} material={materials[key]} raycast={() => null} userData={shadows ? undefined : { noShadow: true }} />
      ))}
    </>
  );
}
