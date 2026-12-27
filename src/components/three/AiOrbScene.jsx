import { Sparkles } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';

const STATE_PALETTES = {
  idle: {
    coreColor: '#4f46e5',
    emissive: '#3730a3',
    emissiveIntensity: 0.45,
    ringColor: '#818cf8',
    particleColor: '#6366f1',
    spinSpeed: 0.45,
    pulseSpeed: 1.6,
    pulseAmount: 0.05,
  },
  processing: {
    coreColor: '#7c3aed',
    emissive: '#0284c7',
    emissiveIntensity: 0.95,
    ringColor: '#38bdf8',
    particleColor: '#38bdf8',
    spinSpeed: 2.1,
    pulseSpeed: 5.5,
    pulseAmount: 0.12,
  },
  responding: {
    coreColor: '#10b981',
    emissive: '#4f46e5',
    emissiveIntensity: 0.72,
    ringColor: '#34d399',
    particleColor: '#10b981',
    spinSpeed: 1.05,
    pulseSpeed: 3.4,
    pulseAmount: 0.08,
  },
};

function OrbMesh({ state = 'idle' }) {
  const coreRef = useRef(null);
  const wireRef = useRef(null);
  const ring1Ref = useRef(null);
  const ring2Ref = useRef(null);
  const matRef = useRef(null);

  const targetPalette = STATE_PALETTES[state] || STATE_PALETTES.idle;
  const targetColorObj = new THREE.Color(targetPalette.coreColor);
  const targetEmissiveObj = new THREE.Color(targetPalette.emissive);

  useFrame(({ clock, pointer }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    const p = STATE_PALETTES[state] || STATE_PALETTES.idle;

    const pulse = 1 + Math.sin(t * p.pulseSpeed) * p.pulseAmount;

    if (coreRef.current) {
      coreRef.current.scale.setScalar(pulse);
      coreRef.current.rotation.y += dt * p.spinSpeed;
      coreRef.current.rotation.x = THREE.MathUtils.lerp(
        coreRef.current.rotation.x,
        -pointer.y * 0.25,
        dt * 3
      );
    }

    if (wireRef.current) {
      wireRef.current.scale.setScalar(pulse * 1.18);
      wireRef.current.rotation.y -= dt * p.spinSpeed * 0.65;
      wireRef.current.rotation.z += dt * p.spinSpeed * 0.4;
    }

    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += dt * p.spinSpeed * 1.25;
      ring1Ref.current.rotation.x = Math.PI / 3 + Math.sin(t * 0.8) * 0.15;
    }

    if (ring2Ref.current) {
      ring2Ref.current.rotation.z -= dt * p.spinSpeed * 0.9;
      ring2Ref.current.rotation.y = Math.PI / 4 + Math.cos(t * 0.7) * 0.15;
    }

    if (matRef.current) {
      matRef.current.color.lerp(targetColorObj, dt * 4);
      matRef.current.emissive.lerp(targetEmissiveObj, dt * 4);
      matRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        matRef.current.emissiveIntensity,
        targetPalette.emissiveIntensity,
        dt * 4
      );
    }
  });

  return (
    <group>
      <mesh ref={coreRef}>
        <icosahedronGeometry args={[0.88, 3]} />
        <meshPhysicalMaterial
          ref={matRef}
          color={targetPalette.coreColor}
          emissive={targetPalette.emissive}
          emissiveIntensity={targetPalette.emissiveIntensity}
          metalness={0.38}
          roughness={0.22}
          clearcoat={0.85}
          clearcoatRoughness={0.15}
        />
      </mesh>

      <mesh ref={wireRef}>
        <icosahedronGeometry args={[0.92, 1]} />
        <meshBasicMaterial
          color={targetPalette.ringColor}
          wireframe
          transparent
          opacity={0.32}
        />
      </mesh>

      <mesh ref={ring1Ref}>
        <torusGeometry args={[1.28, 0.028, 12, 56]} />
        <meshStandardMaterial
          color={targetPalette.ringColor}
          emissive={targetPalette.emissive}
          emissiveIntensity={0.4}
          metalness={0.5}
          roughness={0.25}
        />
      </mesh>

      <mesh ref={ring2Ref}>
        <torusGeometry args={[1.46, 0.018, 10, 56]} />
        <meshStandardMaterial
          color="#c4b5fd"
          transparent
          opacity={0.65}
          roughness={0.3}
        />
      </mesh>

      <Sparkles
        count={state === 'processing' ? 28 : 16}
        scale={[3.2, 3.2, 2.2]}
        size={state === 'processing' ? 2.6 : 1.8}
        speed={state === 'processing' ? 0.95 : 0.35}
        opacity={0.65}
        color={targetPalette.particleColor}
      />
    </group>
  );
}

/**
 * Reusable interactive 3D AI Orb connected to assistant state ('idle' | 'processing' | 'responding').
 */
export default function AiOrbScene({ state = 'idle' }) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 3.9], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      className="h-full w-full"
    >
      <ambientLight intensity={0.75} />
      <directionalLight position={[3, 4, 4]} intensity={1.25} color="#ffffff" />
      <pointLight position={[-3, -2, 3]} intensity={0.9} color="#818cf8" />
      <OrbMesh state={state} />
    </Canvas>
  );
}
