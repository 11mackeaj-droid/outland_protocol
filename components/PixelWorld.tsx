"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { paintWorld } from "../lib/pixelWorld";
import type { Slot, Survivor } from "../lib/types";

type Props = {
  slots?: Slot[];
  survivors?: Survivor[];
  speed?: number;
  hour?: number;
  wall?: number;
  regional?: boolean;
};

export default function PixelWorld({ slots, survivors, speed = 0, hour = 10, wall = 100, regional = false }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef(0);
  const render = useEffectEvent(() => {
    const ctx = canvas.current?.getContext("2d");
    if (ctx) paintWorld(ctx, slots ?? [], survivors ?? [], hour, wall, frame.current, regional);
  });

  useEffect(() => { render(); }, [slots, survivors, hour, wall, regional]);
  useEffect(() => {
    if (!speed) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timer = window.setInterval(() => {
      if (document.hidden || media.matches) return;
      frame.current++;
      render();
    }, 170 / Math.sqrt(speed));
    return () => window.clearInterval(timer);
  }, [speed]);

  return <canvas ref={canvas} width={240} height={250} aria-hidden="true"
    className="absolute inset-0 h-full w-full" style={{ imageRendering: "pixelated" }} />;
}
