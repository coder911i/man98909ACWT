import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export type SacredModelKind = 'rudraksha' | 'yantra' | 'gemstone' | 'crystal';

interface ThreeArtifactViewerProps {
  kind: SacredModelKind;
  accentColor?: string;
  heightClass?: string;
  interactive?: boolean;
  onUnavailable?: () => void;
  fallback: React.ReactNode;
}

const isSoftwareGlRenderer = (): boolean => {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
};

function hasWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
}

export const ThreeArtifactViewer: React.FC<ThreeArtifactViewerProps> = ({
  kind,
  accentColor = '#FFD66B',
  heightClass = 'h-72 md:h-96',
  interactive = true,
  onUnavailable,
  fallback,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [canRender3D, setCanRender3D] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return false;
    return hasWebGLSupport();
  });

  useEffect(() => {
    if (!canRender3D || !containerRef.current) {
      onUnavailable?.();
      return;
    }

    const mount = containerRef.current;
    const width = Math.max(240, mount.clientWidth || 420);
    const height = Math.max(200, mount.clientHeight || 320);

    const isSoftwareGl = isSoftwareGlRenderer();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setCanRender3D(false);
      onUnavailable?.();
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 1.35, 3.85);

    const hemi = new THREE.HemisphereLight(0xeafbfc, 0x161c26, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d0, 2.2);
    keyLight.position.set(3.2, 4.5, 3.5);
    keyLight.castShadow = !isSoftwareGl;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00c9d8, 1.4);
    rimLight.position.set(-3.5, 1.2, -2.5);
    scene.add(rimLight);

    // Build multi-part sacred artifact THREE.Group (4-8 components)
    const rootGroup = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#D8B45B'),
      metalness: 0.92,
      roughness: 0.2,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#4B2D18'),
      metalness: 0.08,
      roughness: 0.78,
    });
    const accentMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(accentColor),
      metalness: 0.12,
      roughness: 0.12,
      clearcoat: 1.0,
      ior: 1.77,
    });

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [goldMat, darkMat, accentMat];

    // Stepped Sacred Altar Base
    const baseGeo = new THREE.CylinderGeometry(1.15, 1.32, 0.14, 32);
    geometries.push(baseGeo);
    const baseMesh = new THREE.Mesh(baseGeo, goldMat);
    baseMesh.position.y = -0.95;
    rootGroup.add(baseMesh);

    const ringGeo = new THREE.TorusGeometry(1.38, 0.025, 16, 64);
    geometries.push(ringGeo);
    const orbitRing = new THREE.Mesh(ringGeo, goldMat);
    orbitRing.rotation.x = Math.PI / 2.4;
    rootGroup.add(orbitRing);

    if (kind === 'yantra') {
      // Multi-tiered Meru Shri Yantra
      [0, 1, 2].forEach((tier) => {
        const tierGeo = new THREE.CylinderGeometry(0.95 - tier * 0.24, 1.05 - tier * 0.24, 0.18, 8);
        geometries.push(tierGeo);
        const mesh = new THREE.Mesh(tierGeo, goldMat);
        mesh.position.y = -0.7 + tier * 0.22;
        mesh.rotation.y = (tier * Math.PI) / 8;
        rootGroup.add(mesh);
      });
      const apexGeo = new THREE.ConeGeometry(0.32, 0.65, 4);
      geometries.push(apexGeo);
      const apex = new THREE.Mesh(apexGeo, goldMat);
      apex.position.y = 0.22;
      rootGroup.add(apex);

      const binduGeo = new THREE.OctahedronGeometry(0.11, 1);
      geometries.push(binduGeo);
      const bindu = new THREE.Mesh(binduGeo, accentMat);
      bindu.position.y = 0.62;
      rootGroup.add(bindu);
    } else if (kind === 'gemstone' || kind === 'crystal') {
      // Faceted Jyotish Gemstone with Prong Crown
      const gemGeo = new THREE.OctahedronGeometry(0.68, 0);
      geometries.push(gemGeo);
      const gem = new THREE.Mesh(gemGeo, accentMat);
      gem.scale.set(1, 0.85, 1.2);
      gem.position.y = 0.05;
      rootGroup.add(gem);

      const colletGeo = new THREE.TorusGeometry(0.66, 0.045, 12, 32);
      geometries.push(colletGeo);
      const collet = new THREE.Mesh(colletGeo, goldMat);
      collet.rotation.x = Math.PI / 2;
      collet.position.y = -0.05;
      rootGroup.add(collet);

      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2 + Math.PI / 4;
        const prongGeo = new THREE.CylinderGeometry(0.035, 0.05, 0.55, 10);
        geometries.push(prongGeo);
        const prong = new THREE.Mesh(prongGeo, goldMat);
        prong.position.set(Math.cos(angle) * 0.58, -0.25, Math.sin(angle) * 0.58);
        rootGroup.add(prong);
      }
    } else {
      // 5-part Textured Mukhi Rudraksha with 22K Gold Caps & Bail
      const beadGeo = new THREE.IcosahedronGeometry(0.68, 2);
      geometries.push(beadGeo);
      const bead = new THREE.Mesh(beadGeo, darkMat);
      rootGroup.add(bead);

      // Five natural mukhi ribs around bead
      for (let i = 0; i < 5; i++) {
        const ribGeo = new THREE.TorusGeometry(0.68, 0.03, 8, 28);
        geometries.push(ribGeo);
        const rib = new THREE.Mesh(ribGeo, darkMat);
        rib.rotation.y = (i * Math.PI) / 5;
        rootGroup.add(rib);
      }

      const capGeo = new THREE.ConeGeometry(0.32, 0.24, 16);
      geometries.push(capGeo);
      const topCap = new THREE.Mesh(capGeo, goldMat);
      topCap.position.y = 0.68;
      rootGroup.add(topCap);

      const botCap = new THREE.Mesh(capGeo, goldMat);
      botCap.rotation.x = Math.PI;
      botCap.position.y = -0.68;
      rootGroup.add(botCap);

      const bailGeo = new THREE.TorusGeometry(0.14, 0.03, 12, 24);
      geometries.push(bailGeo);
      const bail = new THREE.Mesh(bailGeo, goldMat);
      bail.position.y = 0.88;
      rootGroup.add(bail);
    }

    scene.add(rootGroup);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableZoom = interactive;
    controls.minDistance = 2.6;
    controls.maxDistance = 6.2;
    controls.enableRotate = interactive;
    controls.enableDamping = !isSoftwareGl;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.4;

    let frameId = 0;
    let isDisposed = false;
    let isVisible = true;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (isDisposed) return;
          const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 8);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (isDisposed) return;
      if (!isVisible) {
        frameId = window.setTimeout(tick, 250);
        return;
      }
      const delta = Math.min(clock.getDelta(), 0.1);
      orbitRing.rotation.z += delta * 0.35;
      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((entries) => {
            isVisible = entries[0]?.isIntersecting ?? true;
          })
        : null;
    observer?.observe(mount);

    const handleResize = () => {
      if (!mount || isDisposed) return;
      const w = Math.max(240, mount.clientWidth);
      const h = Math.max(200, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      observer?.disconnect();
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      envTarget.dispose();
      renderer.dispose();
    };
  }, [accentColor, canRender3D, interactive, kind, onUnavailable]);

  if (!canRender3D) {
    return <>{fallback}</>;
  }

  return (
    <div className={`relative w-full ${heightClass} rounded-xl overflow-hidden bg-space-black border border-dark-outline-variant`}>
      <div ref={containerRef} className="w-full h-full" aria-label={`Interactive 3D view of ${kind} sacred artifact`} />
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] font-mono text-dark-on-surface-variant bg-space-black/80 px-3 py-1.5 rounded-lg border border-dark-outline-variant">
        <span>Interactive 3D Preview · Drag to rotate</span>
        <span>WebGL Sacred Geometry</span>
      </div>
    </div>
  );
};

export default ThreeArtifactViewer;
