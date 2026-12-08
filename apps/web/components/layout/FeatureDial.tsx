"use client";

import { useId, useRef, useState, type PointerEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Grid2X2, MoveVertical } from "lucide-react";
import { WORKSPACE_FEATURES } from "../../config/navigation";
import styles from "./workspace.module.css";

const count = WORKSPACE_FEATURES.length;
const detent = 360 / count;
const dragThreshold = 32;
const marks = Array.from({ length: count * 4 }, (_, index) => index);

export function FeatureDial({
  workspaceSlug,
  activeSection,
}: {
  workspaceSlug: string;
  activeSection: string;
}) {
  const router = useRouter();
  const hintId = useId();
  const directory = useRef<HTMLDetailsElement>(null);
  const index = Math.max(
    0,
    WORKSPACE_FEATURES.findIndex(({ href }) => href === activeSection),
  );
  const current = WORKSPACE_FEATURES[index] ?? WORKSPACE_FEATURES[0];
  const [rotation, setRotation] = useState({ index, steps: index });
  const [drag, setDrag] = useState<number | null>(null);
  const gesture = useRef<{ id: number; startY: number } | null>(null);

  if (rotation.index !== index) {
    const clockwise = (index - rotation.index + count) % count;
    const steps = clockwise > count / 2 ? clockwise - count : clockwise;
    setRotation({ index, steps: rotation.steps + steps });
  }

  function routeFor(offset: number) {
    const feature =
      WORKSPACE_FEATURES[(index + offset + count) % count] ?? current;
    return `/${workspaceSlug}/${feature.href}`;
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (
      !event.isPrimary ||
      event.button !== 0 ||
      (event.target as Element).closest("a")
    )
      return;
    gesture.current = { id: event.pointerId, startY: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag(0);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    if (gesture.current?.id !== event.pointerId) return;
    const distance = event.clientY - gesture.current.startY;
    setDrag(Math.max(-detent, Math.min(detent, distance / 2)));
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (gesture.current?.id !== event.pointerId) return;
    const distance = event.clientY - gesture.current.startY;
    gesture.current = null;
    setDrag(null);
    if (event.type === "pointerup" && Math.abs(distance) >= dragThreshold) {
      router.push(routeFor(distance < 0 ? 1 : -1));
    }
  }

  const angle = -rotation.steps * detent + (drag ?? 0);

  return (
    <nav
      className={styles.wheel}
      aria-label="Workspace feature wheel"
      aria-describedby={hintId}
      onKeyDown={(event) => {
        if (
          !["ArrowUp", "ArrowDown"].includes(event.key) ||
          directory.current?.contains(event.target as Node) ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey
        )
          return;
        event.preventDefault();
        const path = routeFor(event.key === "ArrowUp" ? -1 : 1);
        const target = [...event.currentTarget.querySelectorAll("a")].find(
          (link) =>
            link.pathname === path && !directory.current?.contains(link),
        );
        target?.focus({ preventScroll: true });
        router.push(path);
      }}
    >
      <div
        className={styles.wheelStage}
        data-dragging={drag !== null}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
      >
        <div className={styles.wheelDisk} aria-hidden="true" />
        <div className={styles.wheelHub} aria-live="polite">
          <current.icon size={19} strokeWidth={1.6} aria-hidden="true" />
          <strong>{current.label}</strong>
        </div>
        <div
          className={styles.wheelOrbit}
          style={{ transform: `rotate(${angle}deg)` }}
        >
          {marks.map((mark) => (
            <i
              key={mark}
              aria-hidden="true"
              className={styles.wheelTick}
              data-major={mark % 4 === 0}
              style={{
                transform: `rotate(${(mark * detent) / 4}deg) translateX(var(--wheel-track))`,
              }}
            />
          ))}
          {WORKSPACE_FEATURES.map(({ href, label, icon: Icon }, stop) => {
            const distance = Math.abs(stop - index);
            const visible = Math.min(distance, count - distance) <= 2;
            return (
              <div
                key={href}
                className={styles.wheelPosition}
                data-visible={visible}
                style={{
                  transform: `rotate(${stop * detent}deg) translateX(var(--wheel-radius))`,
                }}
              >
                <Link
                  href={`/${workspaceSlug}/${href}`}
                  className={styles.wheelStop}
                  aria-label={label}
                  title={label}
                  aria-current={stop === index ? "location" : undefined}
                  aria-hidden={visible ? undefined : true}
                  tabIndex={visible ? 0 : -1}
                  style={{
                    transform: `translate(-50%, -50%) rotate(${-angle - stop * detent}deg)`,
                  }}
                >
                  <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
                  <span aria-hidden="true" className={styles.wheelLabel}>
                    {label}
                  </span>
                </Link>
              </div>
            );
          })}
        </div>
      </div>
      <div className={styles.wheelFooter}>
        <p id={hintId} className={styles.wheelHint}>
          <MoveVertical size={14} aria-hidden="true" />
          Drag to rotate
          <span className="sr-only"> or use the up and down arrow keys</span>
        </p>
        <details
          ref={directory}
          className={styles.wheelDirectory}
          onKeyDown={(event) => {
            if (event.key !== "Escape" || !event.currentTarget.open) return;
            event.stopPropagation();
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary")?.focus();
          }}
        >
          <summary>
            <Grid2X2 size={14} aria-hidden="true" /> All views
          </summary>
          <div className={styles.wheelDirectoryLinks}>
            {WORKSPACE_FEATURES.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={`/${workspaceSlug}/${href}`}
                aria-current={activeSection === href ? "location" : undefined}
                onNavigate={() => {
                  if (!directory.current) return;
                  directory.current.open = false;
                  directory.current.querySelector("summary")?.focus();
                }}
              >
                <Icon size={15} aria-hidden="true" /> {label}
              </Link>
            ))}
          </div>
        </details>
      </div>
    </nav>
  );
}
