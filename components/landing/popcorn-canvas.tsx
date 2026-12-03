"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

function Kernel({ position, scale = 1, rotation = 0 }: { position: [number, number, number]; scale?: number; rotation?: number }) {
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!group.current) return;
    group.current.rotation.z = rotation + Math.sin(clock.elapsedTime * 0.6 + position[0]) * 0.035;
  });

  return (
    <group ref={group} position={position} scale={scale}>
      <mesh position={[0, 0, 0]} castShadow>
        <dodecahedronGeometry args={[0.37, 1]} />
        <meshStandardMaterial color="#fff3d4" roughness={0.76} />
      </mesh>
      <mesh position={[-0.15, 0.12, 0.15]} scale={0.62} castShadow>
        <dodecahedronGeometry args={[0.3, 1]} />
        <meshStandardMaterial color="#fff9e9" roughness={0.72} />
      </mesh>
      <mesh position={[0.16, 0.12, 0.16]} scale={0.55} castShadow>
        <dodecahedronGeometry args={[0.3, 1]} />
        <meshStandardMaterial color="#ffe5a0" roughness={0.8} />
      </mesh>
    </group>
  );
}

function Bowl({ children }: { children: React.ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const points = useMemo(() => [
    new THREE.Vector2(0, -0.75),
    new THREE.Vector2(0.55, -0.74),
    new THREE.Vector2(0.82, -0.46),
    new THREE.Vector2(1.02, 0.15),
    new THREE.Vector2(1.1, 0.31),
  ], []);
  useFrame(({ clock }) => {
    if (!group.current) return;
    group.current.rotation.y = Math.sin(clock.elapsedTime * 0.35) * 0.13;
    group.current.position.y = Math.sin(clock.elapsedTime * 0.65) * 0.035;
  });

  return (
    <group ref={group}>
      <mesh castShadow receiveShadow>
        <latheGeometry args={[points, 48]} />
        <meshStandardMaterial color="#f26b5b" roughness={0.42} metalness={0.08} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.07, 0.045, 12, 64]} />
        <meshStandardMaterial color="#ffd166" roughness={0.4} />
      </mesh>
      {children}
      <mesh position={[0, -0.77, 0]} receiveShadow>
        <cylinderGeometry args={[0.36, 0.42, 0.11, 48]} />
        <meshStandardMaterial color="#cf5148" roughness={0.5} />
      </mesh>
    </group>
  );
}

export function PopcornCanvas() {
  return (
    <Canvas
      className="absolute inset-0"
      camera={{ position: [0, 0.15, 4.2], fov: 36 }}
      dpr={[1, 1.35]}
      shadows
      gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
      aria-label="A small 3D popcorn bowl"
    >
      <ambientLight intensity={1.35} />
      <directionalLight position={[3, 4, 5]} intensity={2.2} castShadow />
      <pointLight position={[-3, 1.5, 1]} color="#9188f5" intensity={18} distance={7} />
      <pointLight position={[2, -1, 2]} color="#ffd166" intensity={12} distance={6} />
      <Bowl>
        <Kernel position={[-0.58, 0.17, 0.07]} scale={0.83} rotation={-0.18} />
        <Kernel position={[0, 0.27, 0.2]} scale={0.96} rotation={0.12} />
        <Kernel position={[0.58, 0.12, -0.05]} scale={0.86} rotation={0.24} />
        <Kernel position={[-0.28, 0.61, -0.2]} scale={0.88} rotation={0.08} />
        <Kernel position={[0.35, 0.58, 0.1]} scale={0.9} rotation={-0.14} />
        <Kernel position={[0.04, 0.85, -0.16]} scale={0.72} rotation={0.3} />
      </Bowl>
    </Canvas>
  );
}
