'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { Vector3, type OrthographicCamera } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { easeFactor } from './useReducedMotion';

// Eases the orbit target and zoom toward a goal:
//   no focus  frame the whole island
//   focus     zoom in on that point, shifted so it sits in the part of the
//             screen not covered by the detail drawer (offsetX, in pixels)
// The camera keeps its orbit angle. Dragging or scrolling cancels the move so
// the rig never fights the user.

interface CameraRigProps {
  focus: [number, number, number] | null;
  islandSize: number;
  /** Pixels to shift the focused point left of center (e.g. half the drawer width). */
  offsetX?: number;
  reducedMotion: boolean;
}

export function CameraRig({ focus, islandSize, offsetX = 0, reducedMotion }: CameraRigProps) {
  const camera = useThree((s) => s.camera) as OrthographicCamera;
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const size = useThree((s) => s.size);

  const goalTarget = useRef(new Vector3());
  const goalZoom = useRef(camera.zoom);
  const active = useRef(true);
  const step = useRef(new Vector3());
  const right = useRef(new Vector3());

  const fx = focus?.[0];
  const fy = focus?.[1];
  const fz = focus?.[2];

  useEffect(() => {
    const fitZoom = Math.min(size.width, size.height) / (islandSize * 1.55);
    if (fx === undefined || fy === undefined || fz === undefined) {
      goalTarget.current.set(0, 0, 0);
      goalZoom.current = fitZoom;
    } else {
      const zoom = Math.max(fitZoom * 1.7, 14);
      right.current.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
      goalTarget.current.set(fx, fy, fz).addScaledVector(right.current, offsetX / zoom);
      goalZoom.current = zoom;
    }
    active.current = true;
  }, [fx, fy, fz, islandSize, size.width, size.height, offsetX, camera]);

  useEffect(() => {
    if (!controls) return;
    const stop = () => {
      active.current = false;
    };
    controls.addEventListener('start', stop);
    return () => controls.removeEventListener('start', stop);
  }, [controls]);

  useFrame((_, delta) => {
    if (!active.current || !controls) return;
    const t = easeFactor(delta, 4, reducedMotion);

    step.current.copy(goalTarget.current).sub(controls.target).multiplyScalar(t);
    controls.target.add(step.current);
    camera.position.add(step.current);
    camera.zoom += (goalZoom.current - camera.zoom) * t;
    camera.updateProjectionMatrix();
    controls.update();

    const settled =
      controls.target.distanceToSquared(goalTarget.current) < 1e-5 && Math.abs(goalZoom.current - camera.zoom) < 1e-3;
    if (settled) active.current = false;
  });

  return null;
}
