"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
} from "react";

export type WheelSlice = { id: string; label: string };

export type WheelHandle = {
  /** Start spinning right away (call this BEFORE waiting for the server, so there is no lag). */
  start: () => void;
  /** Slow down smoothly and stop on the slice with this id. Resolves when the wheel has stopped. */
  stopOn: (id: string) => Promise<void>;
  /** Slow down and stop on a random spot (used when the server returns an error). */
  stopAnywhere: () => Promise<void>;
  /** Jump straight to a slice with no animation (e.g. user already spun, then refreshed). */
  snapTo: (id: string) => void;
};

type WheelProps = {
  slices: WheelSlice[];
  size?: number;
  /** Outline this slice (the winner) once the wheel has stopped. */
  highlightId?: string | null;
};

// ---- Tuning ---------------------------------------------------------------
const MAX_SPEED = 900; // degrees per second while free-spinning
const ACCEL = 1500; // degrees per second² (reaches full speed in ~0.6s)
const MIN_EXTRA_TURNS = 3; // full turns the wheel makes while slowing down
const MIN_DECEL_SECONDS = 3;
const MAX_DECEL_SECONDS = 6.5;

/** Slice colors cycle through Material 3 container roles (fill + matching "on" color for text). */
const SLICE_ROLES = [
  {
    fill: "var(--md-primary-container)",
    text: "var(--md-on-primary-container)",
  },
  {
    fill: "var(--md-tertiary-container)",
    text: "var(--md-on-tertiary-container)",
  },
  {
    fill: "var(--md-secondary-container)",
    text: "var(--md-on-secondary-container)",
  },
  {
    fill: "var(--md-surface-container-highest)",
    text: "var(--md-on-surface-variant)",
  },
];

const mod = (n: number, m: number) => ((n % m) + m) % m;
const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, n));
const rad = (deg: number) => (deg * Math.PI) / 180;

function sliceRole(i: number, n: number) {
  let idx = i % SLICE_ROLES.length;
  // Don't let the last slice share a color with the first one (they sit next to each other).
  if (n > 1 && i === n - 1 && idx === 0) idx = 2;
  return SLICE_ROLES[idx];
}

function truncate(label: string, max: number) {
  return label.length > max ? label.slice(0, max - 1) + "…" : label;
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export const Wheel = forwardRef<WheelHandle, WheelProps>(function Wheel(
  { slices, size = 340, highlightId = null },
  ref,
) {
  const rotorRef = useRef<HTMLDivElement>(null);
  const slicesRef = useRef(slices);
  const angle = useRef(0); // current rotation in degrees (clockwise)
  const speed = useRef(0); // current speed in deg/s
  const mode = useRef<"idle" | "free" | "stopping">("idle");
  const raf = useRef<number | null>(null);
  const pendingResolve = useRef<(() => void) | null>(null);

  // Keep the latest slices available to the animation code without re-creating handlers.
  useLayoutEffect(() => {
    slicesRef.current = slices;
  }, [slices]);

  // Edge case: component unmounts mid-spin → stop the loop and settle any awaiting promise.
  useEffect(() => {
    return () => {
      if (raf.current !== null) cancelAnimationFrame(raf.current);
      raf.current = null;
      pendingResolve.current?.();
      pendingResolve.current = null;
    };
  }, []);

  useImperativeHandle(ref, () => {
    // We rotate the DOM node directly (not via React state) so 60fps doesn't cause 60 re-renders/sec.
    const apply = () => {
      if (rotorRef.current)
        rotorRef.current.style.transform = `rotate(${angle.current}deg)`;
    };
    const cancel = () => {
      if (raf.current !== null) cancelAnimationFrame(raf.current);
      raf.current = null;
    };

    /**
     * Rotation needed so the pointer (at the top) lands on slice `id`.
     * Slice i covers [i*seg, (i+1)*seg) measured clockwise from the top.
     * Rotating the wheel clockwise by R puts wheel-angle (-R) under the pointer.
     */
    const targetFor = (id: string, jitter: boolean): number | null => {
      const list = slicesRef.current;
      const idx = list.findIndex((s) => s.id === id);
      if (idx === -1 || list.length === 0) return null;
      const seg = 360 / list.length;
      // Land somewhere inside the slice (not always dead centre) so it feels natural,
      // but stay away from the edges so it's never ambiguous.
      const offset = jitter ? (Math.random() - 0.5) * 0.7 : 0;
      return mod(-(idx + 0.5 + offset) * seg, 360);
    };

    const decelerateTo = (targetMod: number) =>
      new Promise<void>((resolve) => {
        cancel();
        pendingResolve.current?.(); // settle an older promise if somehow still pending
        pendingResolve.current = resolve;
        mode.current = "stopping";

        const reduced = prefersReducedMotion();
        const from = angle.current;
        const minTravel = reduced ? 0 : MIN_EXTRA_TURNS * 360;
        const travel = minTravel + mod(targetMod - (from + minTravel), 360);

        // Ease-out cubic: θ(t) = from + travel·(1-(1-t)³). Its starting speed is 3·travel/duration,
        // so picking duration = 3·travel/v0 makes the slow-down continue smoothly from the current speed.
        const v0 = Math.max(speed.current, MAX_SPEED * 0.6);
        const duration = reduced
          ? 0.4
          : clamp((3 * travel) / v0, MIN_DECEL_SECONDS, MAX_DECEL_SECONDS);
        const t0 = performance.now();

        const tick = (now: number) => {
          // Time-based (not frame-based): if the tab is hidden, it simply finishes when you come back.
          const t = Math.min((now - t0) / (duration * 1000), 1);
          angle.current = from + travel * (1 - Math.pow(1 - t, 3));
          apply();
          if (t < 1) {
            raf.current = requestAnimationFrame(tick);
            return;
          }
          angle.current = mod(angle.current, 360); // keep numbers small; looks identical
          apply();
          speed.current = 0;
          mode.current = "idle";
          raf.current = null;
          const r = pendingResolve.current;
          pendingResolve.current = null;
          r?.();
        };
        raf.current = requestAnimationFrame(tick);
      });

    return {
      start() {
        if (mode.current !== "idle") return; // edge case: double click
        cancel();
        mode.current = "free";
        speed.current = 0;
        let last = performance.now();
        const tick = (now: number) => {
          if (mode.current !== "free") return;
          // Clamp dt so coming back from a hidden tab doesn't cause a huge jump.
          const dt = Math.min((now - last) / 1000, 0.05);
          last = now;
          speed.current = Math.min(MAX_SPEED, speed.current + ACCEL * dt);
          angle.current += speed.current * dt;
          apply();
          raf.current = requestAnimationFrame(tick);
        };
        raf.current = requestAnimationFrame(tick);
      },
      stopOn(id) {
        const target = targetFor(id, true);
        return decelerateTo(target ?? Math.random() * 360);
      },
      stopAnywhere() {
        return decelerateTo(Math.random() * 360);
      },
      snapTo(id) {
        if (mode.current !== "idle") return;
        const target = targetFor(id, false);
        if (target === null) return;
        angle.current = target;
        apply();
      },
    };
  }, []);

  const n = slices.length;
  const r = 100;
  const fontSize = n <= 6 ? 11 : n <= 12 ? 9 : 7;
  const maxChars = n <= 6 ? 14 : n <= 12 ? 11 : 8;

  return (
    <div
      className="relative mx-auto select-none"
      style={{ width: size, height: size, maxWidth: "100%" }}
    >
      {/* Pointer (does not rotate) */}
      <div
        className="absolute left-1/2 -top-1 z-10 -translate-x-1/2"
        aria-hidden
      >
        <svg width="28" height="34" viewBox="0 0 28 34">
          <path
            d="M3 1 H25 Q27 1 26 3 L15.5 31 Q14 34 12.5 31 L2 3 Q1 1 3 1 Z"
            style={{ fill: "var(--md-primary)", stroke: "var(--md-surface)" }}
            strokeWidth="2"
          />
        </svg>
      </div>

      {/* Clip to a circle: a rotated square's bounding box is wider than the wheel and would
          cause sideways scrolling on phones. */}
      <div className="aspect-square w-full overflow-hidden rounded-full">
        <div
          ref={rotorRef}
          className="aspect-square w-full will-change-transform"
        >
          <svg
            viewBox="-106 -106 212 212"
            className="h-full w-full"
            role="img"
            aria-label="Gift wheel"
          >
            <circle
              r={105}
              style={{ fill: "var(--md-surface-container-highest)" }}
            />

            {n === 0 && (
              <text
                y={-50}
                textAnchor="middle"
                fontSize={10}
                style={{ fill: "var(--md-on-surface-variant)" }}
              >
                No one left
              </text>
            )}

            {/* Edge case: 1 slice — an SVG arc can't draw a full 360°, so draw a circle. */}
            {n === 1 && (
              <>
                <circle
                  r={r}
                  style={{
                    fill: sliceRole(0, 1).fill,
                    stroke:
                      highlightId === slices[0].id
                        ? "var(--md-primary)"
                        : "none",
                  }}
                  strokeWidth={3}
                />
                <text
                  y={-55}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={12}
                  fontWeight={500}
                  style={{ fill: sliceRole(0, 1).text }}
                >
                  {truncate(slices[0].label, 16)}
                </text>
              </>
            )}

            {n > 1 &&
              slices.map((s, i) => {
                const seg = 360 / n;
                const a0 = i * seg;
                const a1 = (i + 1) * seg;
                const x0 = r * Math.sin(rad(a0));
                const y0 = -r * Math.cos(rad(a0));
                const x1 = r * Math.sin(rad(a1));
                const y1 = -r * Math.cos(rad(a1));
                const mid = a0 + seg / 2;
                const flip = mid > 180; // keep text on the left half from being upside down
                const role = sliceRole(i, n);
                return (
                  <g key={s.id}>
                    <path
                      d={`M0 0 L${x0} ${y0} A${r} ${r} 0 ${seg > 180 ? 1 : 0} 1 ${x1} ${y1} Z`}
                      style={{ fill: role.fill, stroke: "var(--md-surface)" }}
                      strokeWidth={1.5}
                    >
                      <title>{s.label}</title>
                    </path>
                    <g transform={`rotate(${mid - 90})`}>
                      <text
                        x={r * 0.6}
                        y={0}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={fontSize}
                        fontWeight={500}
                        style={{ fill: role.text }}
                        transform={
                          flip ? `rotate(180 ${r * 0.6} 0)` : undefined
                        }
                      >
                        {truncate(s.label, maxChars)}
                      </text>
                    </g>
                  </g>
                );
              })}

            {/* Winner outline drawn last so it sits on top of the neighbouring slices */}
            {n > 1 &&
              highlightId &&
              slices.map((s, i) => {
                if (s.id !== highlightId) return null;
                const seg = 360 / n;
                const a0 = i * seg;
                const a1 = (i + 1) * seg;
                return (
                  <path
                    key="winner"
                    d={`M0 0 L${r * Math.sin(rad(a0))} ${-r * Math.cos(rad(a0))} A${r} ${r} 0 ${seg > 180 ? 1 : 0} 1 ${r * Math.sin(rad(a1))} ${-r * Math.cos(rad(a1))} Z`}
                    style={{ fill: "none", stroke: "var(--md-primary)" }}
                    strokeWidth={3}
                    strokeLinejoin="round"
                  />
                );
              })}

            <circle r={16} style={{ fill: "var(--md-surface)" }} />
            <circle r={7} style={{ fill: "var(--md-primary)" }} />
          </svg>
        </div>
      </div>
    </div>
  );
});
