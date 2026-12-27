import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

function CapacityTorus({ ratio = 0 }) {
  const groupRef = useRef(null);
  const clampedRatio = Math.max(0.02, Math.min(1, ratio));
  const arcAngle = useMemo(() => clampedRatio * Math.PI * 2, [clampedRatio]);

  const fillColor =
    clampedRatio >= 0.9
      ? '#f59e0b'
      : clampedRatio >= 0.55
        ? '#4f46e5'
        : '#10b981';

  useFrame(({ pointer }, delta) => {
    const dt = Math.min(delta, 0.05);
    if (groupRef.current) {
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        pointer.x * 0.35,
        dt * 4
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        -pointer.y * 0.25 + 0.18,
        dt * 4
      );
    }
  });

  return (
    <group ref={groupRef}>
      {/* Background track torus */}
      <mesh>
        <torusGeometry args={[1.05, 0.16, 16, 64]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.5} metalness={0.1} />
      </mesh>

      {/* Active capacity fill arc */}
      <mesh rotation={[0, 0, Math.PI / 2 - arcAngle]}>
        <torusGeometry args={[1.05, 0.175, 16, 64, arcAngle]} />
        <meshPhysicalMaterial
          color={fillColor}
          emissive={fillColor}
          emissiveIntensity={0.28}
          metalness={0.3}
          roughness={0.25}
          clearcoat={0.6}
        />
      </mesh>
    </group>
  );
}

/**
 * Compact 3D Utilization Ring for the Admin Dashboard.
 */
export default function AdminCapacityScene({ ratio = 0 }) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 3.4], fov: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      className="h-full w-full"
    >
      <ambientLight intensity={0.85} />
      <directionalLight position={[3, 4, 4]} intensity={1.2} color="#ffffff" />
      <CapacityTorus ratio={ratio} />
    </Canvas>
  );
}
