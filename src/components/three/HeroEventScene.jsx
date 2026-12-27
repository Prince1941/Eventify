import { Float, RoundedBox, Sparkles } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';

function InteractiveEventGroup({ isMobile }) {
  const groupRef = useRef(null);
  const ringRef = useRef(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (groupRef.current) {
      const targetRotY = state.pointer.x * 0.32;
      const targetRotX = -state.pointer.y * 0.18;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        targetRotY,
        dt * 4
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        targetRotX,
        dt * 4
      );
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += dt * 0.35;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Central 3D Digital Event Pass Slab */}
      <Float speed={1.7} rotationIntensity={0.22} floatIntensity={0.45}>
        <group position={[0, 0.1, 0]} rotation={[0.08, -0.22, 0.04]}>
          <RoundedBox args={[2.55, 1.55, 0.16]} radius={0.14} smoothness={4}>
            <meshPhysicalMaterial
              color="#4f46e5"
              metalness={0.32}
              roughness={0.26}
              clearcoat={0.75}
              clearcoatRoughness={0.2}
            />
          </RoundedBox>

          {/* Ticket header holographic accent */}
          <RoundedBox
            args={[2.15, 0.24, 0.18]}
            radius={0.05}
            smoothness={2}
            position={[0, 0.44, 0.01]}
          >
            <meshStandardMaterial
              color="#a78bfa"
              emissive="#6d28d9"
              emissiveIntensity={0.35}
              metalness={0.25}
              roughness={0.3}
            />
          </RoundedBox>

          {/* Embedded QR tile representation */}
          <RoundedBox
            args={[0.72, 0.72, 0.18]}
            radius={0.06}
            smoothness={2}
            position={[0.68, -0.18, 0.01]}
          >
            <meshStandardMaterial color="#f8fafc" roughness={0.4} metalness={0.1} />
          </RoundedBox>

          {/* Verified pass emerald status pill */}
          <RoundedBox
            args={[0.92, 0.18, 0.18]}
            radius={0.05}
            smoothness={2}
            position={[-0.54, -0.05, 0.01]}
          >
            <meshStandardMaterial
              color="#10b981"
              emissive="#059669"
              emissiveIntensity={0.3}
              roughness={0.3}
            />
          </RoundedBox>

          <RoundedBox
            args={[1.06, 0.12, 0.18]}
            radius={0.04}
            smoothness={2}
            position={[-0.47, -0.35, 0.01]}
          >
            <meshStandardMaterial color="#e0e7ff" roughness={0.45} />
          </RoundedBox>
        </group>
      </Float>

      {/* Orbiting 3D Event Trophy Gem */}
      <Float speed={2.1} rotationIntensity={0.45} floatIntensity={0.6}>
        <group position={[1.75, 1.05, 0.45]}>
          <mesh>
            <octahedronGeometry args={[0.38, 0]} />
            <meshStandardMaterial
              color="#f59e0b"
              emissive="#d97706"
              emissiveIntensity={0.28}
              metalness={0.45}
              roughness={0.25}
            />
          </mesh>
          <mesh ref={ringRef} rotation={[Math.PI / 3, 0.3, 0]}>
            <torusGeometry args={[0.56, 0.03, 12, 48]} />
            <meshStandardMaterial
              color="#818cf8"
              metalness={0.5}
              roughness={0.25}
            />
          </mesh>
        </group>
      </Float>

      {/* Floating 3D Calendar / Check-in Cube */}
      <Float speed={1.9} rotationIntensity={0.35} floatIntensity={0.55}>
        <group position={[-1.7, -0.82, 0.52]} rotation={[0.3, 0.45, -0.15]}>
          <RoundedBox args={[0.68, 0.68, 0.68]} radius={0.12} smoothness={3}>
            <meshStandardMaterial
              color="#7c3aed"
              metalness={0.28}
              roughness={0.28}
            />
          </RoundedBox>
          <RoundedBox
            args={[0.42, 0.14, 0.72]}
            radius={0.04}
            smoothness={2}
            position={[0, 0.18, 0]}
          >
            <meshStandardMaterial color="#38bdf8" roughness={0.3} />
          </RoundedBox>
        </group>
      </Float>

      {/* Subtle ambient campus particles */}
      <Sparkles
        count={isMobile ? 24 : 48}
        scale={[5.6, 3.6, 2.5]}
        size={2.4}
        speed={0.35}
        opacity={0.55}
        color="#6366f1"
      />
    </group>
  );
}

export default function HeroEventScene({ isMobile = false }) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 5.2], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      className="h-full w-full"
    >
      <ambientLight intensity={0.75} />
      <directionalLight position={[4, 5, 4]} intensity={1.35} color="#ffffff" />
      <pointLight position={[-4, -2, 3]} intensity={0.85} color="#a78bfa" />
      <pointLight position={[3, 2, -2]} intensity={0.65} color="#38bdf8" />
      <InteractiveEventGroup isMobile={isMobile} />
    </Canvas>
  );
}
