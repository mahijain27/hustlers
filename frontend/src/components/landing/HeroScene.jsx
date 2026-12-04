import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, Float, RoundedBox, ContactShadows, PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';

/*
 * The RxGuard hero: a prescription sheet being scanned, surrounded by
 * two-tone capsules and tablets that drift and lean toward the cursor.
 * Everything is built from primitives (no model/texture downloads).
 */

const PINE = '#1F6F5C';
const LIME = '#D6F26E';
const IVORY = '#F7F6F1';
const LILAC = '#E2DAFB';
const INK = '#0E2A27';

function TwoToneCapsule({ a = LIME, b = IVORY, radius = 0.22, length = 0.62, ...props }) {
  const half = length / 2;
  const matA = useMemo(() => new THREE.MeshPhysicalMaterial({ color: a, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.15 }), [a]);
  const matB = useMemo(() => new THREE.MeshPhysicalMaterial({ color: b, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.2 }), [b]);
  return (
    <group {...props}>
      <mesh material={matA} position={[0, half / 2, 0]}>
        <cylinderGeometry args={[radius, radius, half, 32]} />
      </mesh>
      <mesh material={matA} position={[0, half, 0]}>
        <sphereGeometry args={[radius, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh material={matB} position={[0, -half / 2, 0]}>
        <cylinderGeometry args={[radius * 0.985, radius * 0.985, half, 32]} />
      </mesh>
      <mesh material={matB} position={[0, -half, 0]} rotation={[Math.PI, 0, 0]}>
        <sphereGeometry args={[radius * 0.985, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
    </group>
  );
}

function Tablet({ color = IVORY, ...props }) {
  return (
    <group {...props}>
      <mesh>
        <cylinderGeometry args={[0.3, 0.3, 0.12, 40]} />
        <meshPhysicalMaterial color={color} roughness={0.45} clearcoat={0.6} />
      </mesh>
      <mesh position={[0, 0.061, 0]}>
        <boxGeometry args={[0.46, 0.008, 0.035]} />
        <meshStandardMaterial color="#cfcabb" roughness={0.9} />
      </mesh>
    </group>
  );
}

/** Prescription sheet with "handwritten" lines and a lime scan beam sweeping down. */
function PrescriptionSheet({ animate }) {
  const beam = useRef();
  const glow = useRef();
  const lines = useMemo(
    () => [
      [0.95, 0.62], [0.55, 0.62], // header (doctor name / reg no.)
      [1.15, 0.28], [0.8, 0.1], [1.05, -0.12], [0.6, -0.34], [0.95, -0.56], [0.7, -0.78],
    ],
    []
  );
  useFrame(({ clock }) => {
    if (!beam.current) return;
    const t = animate ? clock.getElapsedTime() : 1.2;
    const y = 0.95 - ((t * 0.32) % 1) * 1.95; // top -> bottom, loop
    beam.current.position.y = y;
    glow.current.position.y = y;
    const fade = Math.sin(((t * 0.32) % 1) * Math.PI);
    beam.current.material.opacity = 0.9 * fade;
    glow.current.material.opacity = 0.16 * fade;
  });
  return (
    <group>
      <RoundedBox args={[1.9, 2.5, 0.04]} radius={0.06} smoothness={4}>
        <meshStandardMaterial color="#FFFFFF" emissive="#FFFFFF" emissiveIntensity={0.12} roughness={0.85} />
      </RoundedBox>
      {/* Rx mark */}
      <mesh position={[-0.62, 0.9, 0.025]}>
        <circleGeometry args={[0.13, 32]} />
        <meshStandardMaterial color={PINE} />
      </mesh>
      {lines.map(([w, y], i) => (
        <mesh key={i} position={[-0.75 + w / 2 + (i < 2 ? 0.25 : 0), y, 0.024]}>
          <boxGeometry args={[w, i < 2 ? 0.045 : 0.035, 0.004]} />
          <meshStandardMaterial color={i < 2 ? '#9fb3ad' : INK} roughness={0.9} />
        </mesh>
      ))}
      {/* verified ticks next to the medicine lines */}
      {[0.28, -0.12, -0.56].map((y) => (
        <mesh key={y} position={[0.68, y, 0.026]}>
          <circleGeometry args={[0.06, 24]} />
          <meshStandardMaterial color="#22A06B" emissive="#22A06B" emissiveIntensity={0.25} />
        </mesh>
      ))}
      <mesh ref={beam} position={[0, 0.9, 0.04]}>
        <planeGeometry args={[1.8, 0.025]} />
        <meshBasicMaterial color={LIME} transparent toneMapped={false} />
      </mesh>
      <mesh ref={glow} position={[0, 0.9, 0.035]}>
        <planeGeometry args={[1.9, 0.32]} />
        <meshBasicMaterial color={LIME} transparent toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Leans the whole composition toward the pointer and away as the hero scrolls off. */
function Rig({ children, interactive, compact }) {
  const group = useRef();
  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const px = interactive ? state.pointer.x : 0;
    const py = interactive ? state.pointer.y : 0;
    const scroll = Math.min(1, window.scrollY / (window.innerHeight || 1));
    const k = 1 - Math.pow(0.0018, delta); // frame-rate independent damping
    g.rotation.y += (px * 0.35 - 0.28 - g.rotation.y) * k;
    g.rotation.x += (-py * 0.22 + 0.08 + scroll * 0.35 - g.rotation.x) * k;
    g.position.y += (scroll * 1.1 - g.position.y) * k;
    const s = (compact ? 0.7 : 0.84) * (1 - scroll * 0.12);
    g.scale.setScalar(g.scale.x + (s - g.scale.x) * k);
  });
  return <group ref={group} position-x={compact ? 0 : -0.2}>{children}</group>;
}

function Scene({ animate, interactive, compact }) {
  const speed = animate ? 1 : 0;
  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[3, 4, 5]} intensity={1.6} />
      <pointLight position={[-3, -1, 2]} intensity={14} color={LIME} distance={8} />
      <Environment resolution={128}>
        <Lightformer intensity={2.2} position={[0, 3, 4]} scale={[6, 2, 1]} />
        <Lightformer intensity={1.2} color={LIME} position={[-4, 0, 1]} rotation-y={Math.PI / 2} scale={[4, 3, 1]} />
        <Lightformer intensity={0.8} color="#9fd8c6" position={[4, -1, 1]} rotation-y={-Math.PI / 2} scale={[4, 3, 1]} />
      </Environment>

      <Rig interactive={interactive} compact={compact}>
        <Float speed={speed * 1.1} rotationIntensity={0.25} floatIntensity={0.5}>
          <group rotation={[0, 0, -0.08]}>
            <PrescriptionSheet animate={animate} />
          </group>
        </Float>
        <Float speed={speed * 1.6} rotationIntensity={1.1} floatIntensity={1.2}>
          <TwoToneCapsule position={[1.45, 0.95, 0.6]} rotation={[0.4, 0.2, -0.9]} />
        </Float>
        <Float speed={speed * 1.3} rotationIntensity={0.9} floatIntensity={1}>
          <TwoToneCapsule a={PINE} b={LIME} position={[-1.4, -0.9, 0.7]} rotation={[0.2, 0.5, 0.7]} radius={0.18} length={0.5} />
        </Float>
        <Float speed={speed * 1.8} rotationIntensity={1.4} floatIntensity={1.4}>
          <Tablet position={[1.25, -1.05, 0.9]} rotation={[1.1, 0.3, 0.2]} />
        </Float>
        {!compact && (
          <>
            <Float speed={speed * 1.2} rotationIntensity={1.2} floatIntensity={1.1}>
              <Tablet color={LILAC} position={[-1.35, 1.15, 0.4]} rotation={[0.9, -0.4, 0]} />
            </Float>
            <Float speed={speed * 0.9} rotationIntensity={0.6} floatIntensity={0.8}>
              <mesh position={[1.7, -0.1, -0.6]} rotation={[1.2, 0.3, 0]}>
                <torusGeometry args={[0.42, 0.018, 16, 80]} />
                <meshStandardMaterial color={LIME} emissive={LIME} emissiveIntensity={0.4} />
              </mesh>
            </Float>
          </>
        )}
      </Rig>
      <ContactShadows frames={1} position={[0, -1.75, 0]} opacity={0.35} scale={8} blur={2.6} far={3} resolution={256} color={INK} />
    </>
  );
}

/**
 * Canvas wrapper: renders only while visible, lowers resolution on slow devices,
 * freezes motion for reduced-motion users.
 */
function HeroScene({ reduced = false, compact = false, className = '' }) {
  const wrap = useRef(null);
  const [visible, setVisible] = useState(true);
  const [dpr, setDpr] = useState(1.5);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.01 });
    if (wrap.current) io.observe(wrap.current);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={wrap} className={className} aria-hidden="true">
      <Canvas
        dpr={dpr}
        frameloop={!visible ? 'never' : reduced ? 'demand' : 'always'}
        camera={{ position: [0, 0, 6.2], fov: 35 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(1.5)} />
        <Scene animate={!reduced} interactive={!reduced} compact={compact} />
      </Canvas>
    </div>
  );
}

export default HeroScene;
