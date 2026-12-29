import { Float, RoundedBox, Sparkles } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';

function FloatingStage({ darkMode = false }) {
  const stageRef = useRef(null);
  const starRef = useRef(null);
  const orbitRingRef = useRef(null);

  useFrame(({ pointer, clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    if (stageRef.current) {
      const targetY = pointer.x * 0.28 + Math.sin(t * 0.35) * 0.06;
      const targetX = -pointer.y * 0.18;
      stageRef.current.rotation.y = THREE.MathUtils.lerp(
        stageRef.current.rotation.y,
        targetY,
        dt * 3.5
      );
      stageRef.current.rotation.x = THREE.MathUtils.lerp(
        stageRef.current.rotation.x,
        targetX,
        dt * 3.5
      );
    }

    if (starRef.current) {
      starRef.current.rotation.y = t * 0.65;
      starRef.current.rotation.z = Math.sin(t * 0.7) * 0.25;
    }

    if (orbitRingRef.current) {
      orbitRingRef.current.rotation.z = -t * 0.28;
    }
  });

  const ticketBodyColor = darkMode ? '#1e1b4b' : '#312e81';
  const calendarBodyColor = darkMode ? '#f8fafc' : '#ffffff';

  return (
    <group ref={stageRef} position={[0, -0.05, 0]}>
      {/* Primary Event Ticket / Digital Pass Card */}
      <Float speed={1.6} rotationIntensity={0.22} floatIntensity={0.45}>
        <group position={[-0.1, 0.08, 0.22]} rotation={[0.12, -0.26, -0.05]}>
          <RoundedBox args={[2.55, 1.56, 0.14]} radius={0.14} smoothness={4}>
            <meshPhysicalMaterial
              color={ticketBodyColor}
              metalness={0.28}
              roughness={0.24}
              clearcoat={0.85}
              clearcoatRoughness={0.14}
            />
          </RoundedBox>

          {/* Header Ribbon */}
          <RoundedBox
            args={[2.3, 0.34, 0.03]}
            radius={0.07}
            smoothness={3}
            position={[0, 0.48, 0.075]}
          >
            <meshStandardMaterial
              color="#6366f1"
              emissive="#4f46e5"
              emissiveIntensity={0.35}
              roughness={0.25}
            />
          </RoundedBox>

          {/* Pass QR Accent Square */}
          <RoundedBox
            args={[0.62, 0.62, 0.035]}
            radius={0.06}
            smoothness={3}
            position={[0.74, -0.18, 0.075]}
          >
            <meshStandardMaterial color="#f8fafc" roughness={0.35} />
          </RoundedBox>
          <mesh position={[0.74, -0.18, 0.098]}>
            <boxGeometry args={[0.38, 0.38, 0.015]} />
            <meshStandardMaterial color="#312e81" roughness={0.4} />
          </mesh>

          {/* Ticket Details Bars & Gold Chip */}
          <RoundedBox
            args={[0.34, 0.24, 0.03]}
            radius={0.05}
            smoothness={2}
            position={[-0.84, 0.04, 0.075]}
          >
            <meshStandardMaterial
              color="#fbbf24"
              metalness={0.72}
              roughness={0.22}
            />
          </RoundedBox>
          <mesh position={[-0.45, -0.26, 0.078]}>
            <boxGeometry args={[1.12, 0.12, 0.02]} />
            <meshStandardMaterial color="#a5b4fc" roughness={0.3} />
          </mesh>
          <mesh position={[-0.6, -0.46, 0.078]}>
            <boxGeometry args={[0.82, 0.1, 0.02]} />
            <meshStandardMaterial color="#818cf8" roughness={0.35} />
          </mesh>
        </group>
      </Float>

      {/* Floating Calendar Tile (Upper Left) */}
      <Float speed={2.1} rotationIntensity={0.38} floatIntensity={0.62}>
        <group position={[-1.92, 0.92, -0.32]} rotation={[0.2, 0.35, -0.14]}>
          <RoundedBox args={[0.98, 1.02, 0.2]} radius={0.12} smoothness={4}>
            <meshPhysicalMaterial
              color={calendarBodyColor}
              metalness={0.08}
              roughness={0.22}
              clearcoat={0.5}
            />
          </RoundedBox>
          <RoundedBox
            args={[0.98, 0.28, 0.22]}
            radius={0.09}
            smoothness={3}
            position={[0, 0.36, 0]}
          >
            <meshStandardMaterial color="#7c3aed" roughness={0.3} />
          </RoundedBox>
          {/* Calendar grid indicator pips */}
          {[-0.22, 0, 0.22].map((x) =>
            [-0.02, -0.24].map((y) => (
              <mesh key={`${x}-${y}`} position={[x, y, 0.115]}>
                <boxGeometry args={[0.14, 0.14, 0.03]} />
                <meshStandardMaterial
                  color={x === 0 && y === -0.02 ? '#4f46e5' : '#cbd5e1'}
                  roughness={0.3}
                />
              </mesh>
            ))
          )}
        </group>
      </Float>

      {/* Celebration Star / Achievement Crystal (Upper Right) */}
      <Float speed={2.4} rotationIntensity={0.5} floatIntensity={0.65}>
        <mesh ref={starRef} position={[1.82, 0.98, -0.12]}>
          <octahedronGeometry args={[0.5, 0]} />
          <meshPhysicalMaterial
            color="#a78bfa"
            emissive="#6d28d9"
            emissiveIntensity={0.38}
            metalness={0.48}
            roughness={0.15}
            clearcoat={0.9}
          />
        </mesh>
      </Float>

      {/* Orbiting Blue Geometric Ring (Lower Left) */}
      <Float speed={1.5} rotationIntensity={0.32} floatIntensity={0.42}>
        <mesh
          ref={orbitRingRef}
          position={[-1.68, -1.05, 0.38]}
          rotation={[0.65, 0.45, 0]}
        >
          <torusGeometry args={[0.42, 0.12, 16, 48]} />
          <meshPhysicalMaterial
            color="#3b82f6"
            emissive="#2563eb"
            emissiveIntensity={0.28}
            metalness={0.42}
            roughness={0.2}
          />
        </mesh>
      </Float>

      {/* Faceted Icosahedron Sphere Accent (Lower Right) */}
      <Float speed={1.85} rotationIntensity={0.35} floatIntensity={0.48}>
        <mesh position={[1.72, -0.96, 0.28]}>
          <icosahedronGeometry args={[0.36, 0]} />
          <meshPhysicalMaterial
            color="#38bdf8"
            metalness={0.38}
            roughness={0.18}
            clearcoat={0.75}
          />
        </mesh>
      </Float>
    </group>
  );
}

/**
 * Interactive 3D Hero Scene for the Eventify landing page.
 * Renders a crisp floating event ticket, calendar block, star crystal,
 * subtle purple/blue lighting, and mouse parallax.
 */
export default function HeroEventScene({
  darkMode = false,
  compact = false,
}) {
  return (
    <Canvas
      dpr={compact ? [1, 1.2] : [1, 1.5]}
      camera={{ position: [0, 0, 6.2], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      className="h-full w-full"
    >
      <ambientLight intensity={darkMode ? 0.65 : 0.9} />
      <directionalLight position={[4, 5, 6]} intensity={1.35} color="#ffffff" />
      <pointLight position={[-4, 2.5, 4]} intensity={1.45} color="#7c3aed" />
      <pointLight position={[4, -2.5, 3]} intensity={1.15} color="#3b82f6" />

      <FloatingStage darkMode={darkMode} />

      <Sparkles
        count={compact ? 12 : 24}
        scale={[6.5, 4.2, 3]}
        size={1.9}
        speed={0.35}
        opacity={darkMode ? 0.65 : 0.55}
        color={darkMode ? '#a5b4fc' : '#6366f1'}
      />
    </Canvas>
  );
}
