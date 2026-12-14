"use client";

import { useEffect } from "react";

type SpringState = {
  element: HTMLElement;
  value: number;
  velocity: number;
  target: number;
  lastTime: number;
  frame: number | null;
};

const SELECTOR = [
  ".btn",
  ".nav",
  ".stat-action",
  ".tag-action",
  ".profile-trigger",
  ".mobile-menu-button",
  ".mobile-menu-close",
].join(",");

/**
 * Small fixed-step damped spring for tactile press feedback.
 * Simulation is independent of frame rate; rendering follows the display RAF.
 */
export default function MotionLayer() {
  useEffect(() => {
    const states = new WeakMap<HTMLElement, SpringState>();
    const active = new Set<SpringState>();
    const pressedPointers = new Map<number, HTMLElement>();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    const getState = (element: HTMLElement) => {
      let state = states.get(element);
      if (!state) {
        state = {
          element,
          value: 1,
          velocity: 0,
          target: 1,
          lastTime: 0,
          frame: null,
        };
        states.set(element, state);
      }
      return state;
    };

    const stop = (state: SpringState) => {
      if (state.frame !== null) cancelAnimationFrame(state.frame);
      state.frame = null;
      active.delete(state);
      state.element.style.removeProperty("--d3-press-scale");
      state.element.classList.remove("d3-motion-target");
    };

    const tick = (state: SpringState, timestamp: number) => {
      if (!state.lastTime) state.lastTime = timestamp;
      let elapsed = Math.min((timestamp - state.lastTime) / 1000, 0.05);
      state.lastTime = timestamp;
      const step = 1 / 120;
      while (elapsed > 0) {
        const dt = Math.min(step, elapsed);
        const stiffness = 520;
        const damping = 32;
        const acceleration = (-stiffness * (state.value - state.target) - damping * state.velocity);
        state.velocity += (acceleration * dt);
        state.value += state.velocity * dt;
        elapsed -= dt;
      }
      state.element.style.setProperty("--d3-press-scale", state.value.toFixed(4));
      if (Math.abs(state.value - state.target) < 0.001 && Math.abs(state.velocity) < 0.01) {
        state.value = state.target;
        state.element.style.setProperty("--d3-press-scale", String(state.target));
        state.frame = null;
        state.lastTime = 0;
        active.delete(state);
        if (state.target === 1) state.element.classList.remove("d3-motion-target");
        return;
      }
      state.frame = requestAnimationFrame((time) => tick(state, time));
    };

    const animate = (element: HTMLElement, target: number) => {
      if (reduced.matches) return;
      const state = getState(element);
      state.target = target;
      element.classList.add("d3-motion-target");
      if (state.frame === null) {
        active.add(state);
        state.frame = requestAnimationFrame((time) => tick(state, time));
      }
    };

    const findTarget = (target: EventTarget | null) =>
      target instanceof Element ? target.closest<HTMLElement>(SELECTOR) : null;

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const element = findTarget(event.target);
      if (element) {
        pressedPointers.set(event.pointerId, element);
        animate(element, 0.975);
      }
    };
    const releasePointer = (event: PointerEvent) => {
      const element = pressedPointers.get(event.pointerId);
      if (element) animate(element, 1);
      pressedPointers.delete(event.pointerId);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const element = findTarget(event.target);
      if (element && !(element instanceof HTMLButtonElement && element.disabled)) animate(element, 0.975);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const element = findTarget(event.target);
      if (element) animate(element, 1);
    };
    const onVisibility = () => {
      if (document.visibilityState !== "hidden") return;
      active.forEach((state) => stop(state));
    };
    const onMotionPreference = () => {
      if (reduced.matches) active.forEach((state) => stop(state));
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("pointerup", releasePointer, true);
    document.addEventListener("pointercancel", releasePointer, true);
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("keyup", onKeyUp, true);
    document.addEventListener("visibilitychange", onVisibility);
    reduced.addEventListener("change", onMotionPreference);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("pointerup", releasePointer, true);
      document.removeEventListener("pointercancel", releasePointer, true);
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("keyup", onKeyUp, true);
      document.removeEventListener("visibilitychange", onVisibility);
      reduced.removeEventListener("change", onMotionPreference);
      active.forEach(stop);
    };
  }, []);

  return null;
}
