import React, { Suspense, useState, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Stars } from "@react-three/drei";
import "./Hero3D.css";

/* -----------------------------------------------------------
   Celestial 3D Hero — Navagraha-inspired orbital scene
   ----------------------------------------------------------- */

function Planet({ distance = 5, speed = 0.5, color = "#33B5D1", size = 0.4 }) {
  const ref = useRef();
  const angle = useRef(0);

  useFrame((_state, delta) => {
    angle.current += delta * speed;
    ref.current.position.x = Math.cos(angle.current) * distance;
    ref.current.position.z = Math.sin(angle.current) * distance;
    ref.current.rotation.y += delta * 0.5;
  });

  return (
    <mesh ref={ref}>
      <sphereGeometry args={[size, 16, 16]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.3} />
    </mesh>
  );
}

function Orbit({ distance = 5, color = "rgba(255,255,255,0.1)" }) {
  return (
    <mesh>
      <torusGeometry args={[distance, 0.02, 16, 100]} />
      <meshBasicMaterial color={color} transparent opacity={0.3} />
    </mesh>
  );
}

function Sun() {
  const ref = useRef();
  useFrame((_state, delta) => {
    ref.current.rotation.y += delta * 0.2;
  });
  return (
    <mesh ref={ref}>
      <sphereGeometry args={[1.2, 32, 32]} />
      <meshStandardMaterial
        color="#C9A227"
        emissive="#C9A227"
        emissiveIntensity={2}
      />
    </mesh>
  );
}

export default function Hero3D() {
  const prefersReduced =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (prefersReduced) {
    return (
      <section className="hero3d hero3d-fallback section">
        <div className="hero3d-content">
          <h1 className="hero3d-title">
            Astrological <span className="text-gold">Solutions</span>
          </h1>
          <p className="hero3d-subtitle">
            Premium spiritual commerce &amp; Vedic astrology. Authentic
            rudraksha, gemstones, shivling, and consultation services.
          </p>
          <div className="hero3d-actions">
            <button className="btn btn-gold btn-lg">Explore Collections</button>
            <button className="btn btn-outline btn-lg">Book Consultation</button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="hero3d section relative overflow-hidden">
      <div className="hero3d-canvas-wrap">
        <Canvas
          shadows
          camera={{ position: [0, 0, 12], fov: 45 }}
          style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}
        >
          <ambientLight intensity={0.3} />
          <pointLight position={[0, 0, 0]} intensity={2} color="#C9A227" decay={1.5} />
          <Sun />
          <Stars radius={100} depth={50} count={3000} factor={4} saturation={0} fadeSpeed={20} />
          <Orbit distance={4} color="rgba(201,162,39,0.15)" />
          <Orbit distance={6} color="rgba(51,191,210,0.1)" />
          <Orbit distance={8} color="rgba(201,162,39,0.1)" />
          <Orbit distance={10} color="rgba(51,191,210,0.08)" />
          <Planet distance={4} speed={0.4} color="#F4A460" size={0.35} />
          <Planet distance={6} speed={0.3} color="#33B5D1" size={0.4} />
          <Planet distance={8} speed={0.2} color="#C9A227" size={0.3} />
          <Planet distance={10} speed={0.15} color="#FF6B6B" size={0.45} />
          <OrbitControls
            enablePan={false}
            enableZoom={false}
            autoRotate
            makeDefault
            maxPolarAngle={Math.PI / 2 - 0.1}
          />
        </Canvas>
        <div className="hero3d-canvas-gradient" />
      </div>
      <div className="hero3d-content">
        <h1 className="hero3d-title">
          Astrological <span className="text-gold">Solutions</span>
        </h1>
        <p className="hero3d-subtitle">
          Premium spiritual commerce &amp; Vedic astrology
        </p>
        <div className="hero3d-actions">
          <button className="btn btn-gold btn-lg">Explore Collections</button>
          <button className="btn btn-outline btn-lg">Book Consultation</button>
        </div>
      </div>
    </section>
  );
}
