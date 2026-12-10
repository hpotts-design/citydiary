'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, type RefObject } from 'react';
import { Vector3, type OrthographicCamera } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { easeFactor } from './useReducedMotion';

// Eases the orbit target and zoom toward a goal:
//   no focus      the home view, framing every spot
//   focus         zoom in on that point, shifted (offsetX/offsetY pixels) so it
//                 sits in the part of the screen not covered by a sheet
//   resetSignal   bump it to return home and face north again (Esc, recenter)
// Dragging or scrolling cancels a move, so the rig never fights the user.
// It also turns the compass needle (compassRef) to match the camera heading.

export const DEFAULT_VIEW_DIRECTION = new Vector3(1, 0.95, 1).normalize();
const VIEW_DISTANCE = 120;

interface CameraRigProps {
  focus: [number, number, number] | null;
  home: { x: number; z: number; size: number };
  offsetX?: number;
  offsetY?: number;
  resetSignal: number;
  compassRef?: RefObject<HTMLElement | null>;
  reducedMotion: boolean;
}

export function CameraRig({ focus, home, offsetX = 0, offsetY = 0, resetSignal, compassRef, reducedMotion }: CameraRigProps) {
  const camera = useThree((s) => s.camera) as OrthographicCamera;
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const size = useThree((s) => s.size);

  const goalTarget = useRef(new Vector3(home.x, 0, home.z));
  const goalZoom = useRef(camera.zoom);
  const goalDirection = useRef<Vector3 | null>(null);
  const active = useRef(true);
  const step = useRef(new Vector3());
  const right = useRef(new Vector3());
  const up = useRef(new Vector3());
  const offset = useRef(new Vector3());

  const fx = focus?.[0];
  const fy = focus?.[1];
  const fz = focus?.[2];

  useEffect(() => {
    const fitZoom = Math.min(size.width, size.height) / (home.size * 1.05);
    if (fx === undefined || fy === undefined || fz === undefined) {
      goalTarget.current.set(home.x, 0, home.z);
      goalZoom.current = fitZoom;
    } else {
      const zoom = Math.max(fitZoom * 2.2, 22);
      right.current.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
      up.current.setFromMatrixColumn(camera.matrixWorld, 1);
      goalTarget.current
        .set(fx, fy, fz)
        .addScaledVector(right.current, offsetX / zoom)
        .addScaledVector(up.current, -offsetY / zoom);
      goalZoom.current = zoom;
    }
    active.current = true;
  }, [fx, fy, fz, home.x, home.z, home.size, size.width, size.height, offsetX, offsetY, camera]);

  // Reset: home view, facing north-east like the first load.
  useEffect(() => {
    if (resetSignal === 0) return;
    goalTarget.current.set(home.x, 0, home.z);
    goalZoom.current = Math.min(size.width, size.height) / (home.size * 1.05);
    goalDirection.current = DEFAULT_VIEW_DIRECTION.clone();
    active.current = true;
    // Only on a new signal; home/size changes are handled above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetSignal]);

  useEffect(() => {
    if (!controls) return;
    const stop = () => {
      active.current = false;
      goalDirection.current = null;
    };
    controls.addEventListener('start', stop);
    return () => controls.removeEventListener('start', stop);
  }, [controls]);

  useFrame((_, delta) => {
    if (controls && compassRef?.current) {
      compassRef.current.style.transform = `rotate(${controls.getAzimuthalAngle() - Math.PI / 4}rad)`;
    }
    if (!active.current || !controls) return;
    const t = easeFactor(delta, 4, reducedMotion);

    step.current.copy(goalTarget.current).sub(controls.target).multiplyScalar(t);
    controls.target.add(step.current);
    camera.position.add(step.current);

    if (goalDirection.current) {
      offset.current.copy(camera.position).sub(controls.target).normalize();
      offset.current.lerp(goalDirection.current, t).normalize().multiplyScalar(VIEW_DISTANCE);
      camera.position.copy(controls.target).add(offset.current);
    }

    camera.zoom += (goalZoom.current - camera.zoom) * t;
    camera.updateProjectionMatrix();
    controls.update();

    const settled =
      controls.target.distanceToSquared(goalTarget.current) < 1e-4 &&
      Math.abs(goalZoom.current - camera.zoom) < 1e-2 &&
      (!goalDirection.current ||
        offset.current.copy(camera.position).sub(controls.target).normalize().distanceToSquared(goalDirection.current) < 1e-6);
    if (settled) {
      active.current = false;
      goalDirection.current = null;
    }
  });

  return null;
}
