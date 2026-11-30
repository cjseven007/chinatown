"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Disc3 } from "lucide-react";
import { toast } from "sonner";
import { apiPost, errorMessage } from "@/lib/api";
import type { Participant, SpinResponse } from "@/lib/types";
import { Wheel, type WheelHandle, type WheelSlice } from "@/components/Wheel";
import { SpinProgress } from "@/components/SpinProgress";
import { Button } from "@/components/ui/button";

type Props = {
  roomId: string;
  participants: Participant[];
  me: Participant;
  roomDone: boolean;
  /**
   * true  = "don't switch me to the board yet, I'm watching my wheel"
   * false = "ok, show the board once the room is done"
   */
  onHoldChange: (hold: boolean) => void;
};

type Phase = "idle" | "spinning" | "revealed";

const toSlice = (p: Participant): WheelSlice => ({ id: p.uid, label: p.displayName });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const nextPaint = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

export function SpinView({ roomId, participants, me, roomDone, onHoldChange }: Props) {
  const wheelRef = useRef<WheelHandle>(null);
  const inFlight = useRef(false); // sync guard; state updates are async so double clicks can slip through
  const [phase, setPhase] = useState<Phase>("idle");
  const [frozenSlices, setFrozenSlices] = useState<WheelSlice[] | null>(null);
  const [result, setResult] = useState<{ uid: string; name: string } | null>(null);

  // People I could still get (live — shrinks as others spin).
  const eligibleSlices = useMemo(
    () => participants.filter((p) => p.uid !== me.uid && !p.giverUid).map(toSlice),
    [participants, me.uid],
  );
  const everyoneElse = useMemo(() => participants.filter((p) => p.uid !== me.uid).map(toSlice), [participants, me.uid]);

  // Edge case: host pressed "reset" while I was looking at my result → back to idle.
  // (Derived during render instead of in an effect.)
  if (phase === "revealed" && !me.receiverUid) {
    setPhase("idle");
    setResult(null);
    setFrozenSlices(null);
  }

  // Edge case: already spun (refreshed the page, or spun in another tab).
  const alreadySpun = phase === "idle" && !!me.receiverUid;
  const alreadySpunName = participants.find((p) => p.uid === me.receiverUid)?.displayName ?? "…";

  // Edge case: other people spin WHILE my wheel is turning → the live list changes.
  // So we freeze the names at the moment I press Spin.
  const slices = frozenSlices ?? (alreadySpun ? everyoneElse : eligibleSlices);

  useEffect(() => {
    if (alreadySpun && me.receiverUid) wheelRef.current?.snapTo(me.receiverUid);
  }, [alreadySpun, me.receiverUid, everyoneElse]);

  async function handleSpin() {
    if (inFlight.current || phase !== "idle" || me.receiverUid) return;
    if (eligibleSlices.length === 0) {
      toast.error("No one is left to pick. Ask the host to reset the room.");
      return;
    }
    inFlight.current = true;

    const snapshot = eligibleSlices;
    setFrozenSlices(snapshot);
    setPhase("spinning");
    onHoldChange(true); // if I'm the last spinner, don't jump to the board mid-animation
    wheelRef.current?.start(); // start spinning immediately → no waiting for the network

    try {
      // Spin for at least ~0.8s so the wheel reaches full speed before slowing down.
      const [data] = await Promise.all([apiPost<SpinResponse>(`/api/rooms/${roomId}/spin`), sleep(800)]);

      // Edge case: my live list was slightly stale and the winner isn't on my frozen wheel.
      // (Rare, but possible.) Add them so the wheel can still land on the right name.
      if (!snapshot.some((s) => s.id === data.receiverUid)) {
        setFrozenSlices([...snapshot, { id: data.receiverUid, label: data.receiverName }]);
        await nextPaint();
      }

      await wheelRef.current?.stopOn(data.receiverUid);

      setResult({ uid: data.receiverUid, name: data.receiverName });
      setPhase("revealed");
      void celebrate();
    } catch (e) {
      await wheelRef.current?.stopAnywhere();
      setPhase("idle");
      setFrozenSlices(null);
      onHoldChange(false);
      // Safe to retry: if the spin actually went through, the server returns the same result.
      toast.error(errorMessage(e));
    } finally {
      inFlight.current = false;
    }
  }

  const shownName = result?.name ?? (alreadySpun ? alreadySpunName : null);
  const othersLeft = participants.filter((p) => !p.receiverUid).length;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 pt-2 md:flex-row md:items-start">
      <section
        aria-label="Your spin"
        className="flex flex-1 flex-col items-center gap-6 rounded-lg bg-surface-container-low px-4 py-6"
      >
        <div className="text-center">
          <h2 className="headline-small">{shownName ? "Your result" : "Your turn"}</h2>
          <p className="body-medium text-on-surface-variant">
            {shownName
              ? "Keep it a surprise until the exchange!"
              : "Spin once to find out who you're buying a gift for."}
          </p>
        </div>

        <Wheel
          ref={wheelRef}
          slices={slices}
          size={320}
          highlightId={phase === "revealed" ? result?.uid : alreadySpun ? me.receiverUid : null}
        />

        {shownName ? (
          <div className="flex flex-col items-center gap-3 text-center" aria-live="polite">
            <div>
              <p className="body-medium text-on-surface-variant">You&apos;re buying a gift for</p>
              <p className="display-small text-primary">{shownName}</p>
            </div>
            {roomDone ? (
              <Button onClick={() => onHoldChange(false)}>
                See all results <ArrowRight />
              </Button>
            ) : (
              <p className="body-medium text-on-surface-variant">
                Waiting for {othersLeft} more {othersLeft === 1 ? "person" : "people"} to spin
              </p>
            )}
          </div>
        ) : (
          <Button size="lg" className="min-w-44" onClick={handleSpin} disabled={phase !== "idle" || eligibleSlices.length === 0}>
            <Disc3 className={phase === "spinning" ? "animate-spin" : undefined} />
            {phase === "spinning" ? "Spinning…" : "Spin"}
          </Button>
        )}
      </section>

      <SpinProgress participants={participants} meUid={me.uid} />
    </div>
  );
}

async function celebrate() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const { default: confetti } = await import("canvas-confetti"); // loaded only in the browser
  confetti({ particleCount: 90, spread: 70, origin: { y: 0.55 }, colors: ["#962216", "#fbdfa6", "#ffdad4", "#705c2e"] });
}
