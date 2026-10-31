"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ColorBoard } from "@/components/ColorBoard";
import { PaletteCard } from "@/components/PaletteCard";
import { TRACK_SHORT } from "@/lib/game";
import { createRoom, joinRoom } from "@/lib/use-room";

export default function Landing() {
  return (
    <main className="min-h-dvh">
      <Hero />
      <DemoLoop />
      <Steps />
      <Faq />
      <footer className="border-t border-line px-6 py-10">
        <div className="mx-auto flex max-w-5xl flex-col gap-1 text-sm text-mute sm:flex-row sm:items-baseline sm:justify-between">
          <p className="font-display text-base text-chalk">HueHunch</p>
          <p>A party game about words and colors. Create a room, share the code, argue about green.</p>
        </div>
      </footer>
    </main>
  );
}

function Hero() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const spotRef = useRef(false);
  const rafRef = useRef(0);

  useEffect(() => {
    spotRef.current = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const savedName = sessionStorage.getItem("huehunch:name");
    if (savedName) {
      // sessionStorage is only readable after hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setName(savedName);
    }
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!spotRef.current || !sectionRef.current) return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const el = sectionRef.current!;
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${clientX - rect.left}px`);
      el.style.setProperty("--my", `${clientY - rect.top}px`);
    });
  }, []);

  const guard = (): string | null => {
    const n = name.trim();
    if (!n) {
      setError("Add your name first — your opponents need someone to beat.");
      return null;
    }
    setError(null);
    sessionStorage.setItem("huehunch:name", n);
    return n;
  };

  const onCreate = () => {
    const n = guard();
    if (!n) return;
    router.push(`/room/${createRoom(n, TRACK_SHORT)}`);
  };

  const onJoin = () => {
    const n = guard();
    const c = code.trim().toUpperCase();
    if (!n) return;
    if (c.length !== 4) {
      setError("Room codes are 4 characters — ask the host for theirs.");
      return;
    }
    joinRoom(c, n);
    router.push(`/room/${c}`);
  };

  return (
    <section
      ref={sectionRef}
      onPointerMove={onPointerMove}
      className="relative flex min-h-dvh items-center justify-center overflow-hidden"
    >
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 w-[130%] min-w-[1000px] -translate-x-1/2 -translate-y-1/2 opacity-90">
        <ColorBoard />
      </div>
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 62% 58% at 50% 46%, rgba(14,14,16,0.88) 0%, rgba(14,14,16,0.48) 58%, rgba(14,14,16,0.08) 100%)",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-0 mix-blend-plus-lighter"
        style={{
          background: "radial-gradient(300px circle at var(--mx, -600px) var(--my, -600px), rgba(255,255,255,0.16), transparent 68%)",
        }}
      />
      <div className="relative z-10 w-full max-w-xl px-6 py-16 text-center sm:py-24">
        <h1 className="font-display text-6xl tracking-tight sm:text-8xl">HueHunch</h1>
        <p className="mt-3 text-lg text-chalk/85 sm:text-xl">Say a word. Find the color.</p>
        <p className="mt-1 text-mute">One player describes; everyone else hunts the exact cell on a wall of 246 colors.</p>

        <div className="mt-8 rounded-2xl border border-line bg-panel/95 p-5 text-left shadow-[0_18px_50px_-12px_rgba(0,0,0,0.8)]">
          <label htmlFor="name" className="text-sm font-medium">
            Your name
          </label>
          <input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={14}
            placeholder="Shrek fan #1"
            className="mt-1.5 w-full rounded-lg border border-line bg-ink px-3 py-2.5 outline-none placeholder:text-mute/60 focus:border-accent"
          />
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <button
              onClick={onCreate}
              className="flex-1 rounded-lg bg-accent px-4 py-2.5 font-semibold text-ink transition-transform duration-150 [transition-timing-function:var(--ease-out)] hover:scale-[1.02] active:scale-[0.98]"
            >
              Create a room
            </button>
            <div className="flex flex-1 gap-2">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 4))}
                onKeyDown={(e) => e.key === "Enter" && onJoin()}
                placeholder="CODE"
                aria-label="Room code"
                className="w-24 rounded-lg border border-line bg-ink px-3 py-2.5 text-center font-display tracking-widest uppercase outline-none placeholder:text-mute/50 focus:border-accent"
              />
              <button
                onClick={onJoin}
                className="flex-1 rounded-lg border border-line px-4 py-2.5 font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
              >
                Join
              </button>
            </div>
          </div>
          {error && (
            <p className="mt-2.5 text-sm text-punch" role="alert">
              {error}
            </p>
          )}
        </div>
        <p className="mt-4 text-sm text-mute">3–6 players · free · no accounts</p>
      </div>
    </section>
  );
}

const DEMO_COLORS = ["hsl(35 85% 55%)", "hsl(180 60% 45%)", "hsl(0 70% 50%)", "hsl(130 45% 50%)", "hsl(260 55% 60%)"];

function DemoLoop() {
  return (
    <section className="mx-auto max-w-5xl px-6 py-24">
      <h2 className="font-display text-3xl tracking-tight sm:text-4xl">One word is all you get.</h2>
      <p className="mt-3 max-w-xl text-mute">
        Each round the describer adds one new word. Pawns lock until everyone has moved — then the whole
        table sees where the hunches landed.
      </p>
      <div className="mt-10 flex flex-col items-center gap-8 rounded-2xl border border-line bg-panel p-8 sm:flex-row sm:gap-12">
        <div className="w-44 shrink-0">
          <p className="mb-2 text-xs text-mute">the describer&apos;s secret card</p>
          <PaletteCard card={["B23", "D2", "I6", "F12"]} />
        </div>
        <div className="flex-1 text-center sm:text-left">
          <div className="demo-hint inline-block rounded-full bg-raise px-4 py-2 font-display text-2xl tracking-tight">
            &ldquo;Shrek&rdquo;
          </div>
          <div className="mt-6 flex justify-center gap-1.5 sm:justify-start">
            {DEMO_COLORS.map((color, i) => (
              <div key={i} className="relative">
                <div className="h-12 w-12 rounded-md" style={{ background: color }} />
                <span
                  className="demo-pawn absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.5)]"
                  style={{ background: ["#e5484d", "#0090ff", "#46a758"][i % 3], animationDelay: `${0.4 + i * 0.5}s` }}
                />
              </div>
            ))}
          </div>
          <p className="demo-chip mt-6 inline-block rounded-lg bg-ink px-3 py-1.5 text-sm text-accent tabular">
            exact hit — 3 points, first try
          </p>
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  {
    n: "1",
    title: "Draw",
    body: "The describer secretly draws a 2×2 card of four colors from the wall. The bottom-right one is the target.",
  },
  {
    n: "2",
    title: "Describe",
    body: "One object word per round — “pool”, “Shrek”, “moss”. No color names, no letters. Two rounds, two words.",
  },
  {
    n: "3",
    title: "Hunt",
    body: "Round 1: pick any cell and lock. Round 2: one more word — but your pawn stays in the same column. Exact hit pays 3, then 2.",
  },
  {
    n: "4",
    title: "Race",
    body: "Points slide your pawn along the top track. First pawn to FINISH wins — hosts pick a short (15) or long (30) track.",
  },
];

function Steps() {
  return (
    <section className="border-y border-line bg-panel/40">
      <div className="mx-auto max-w-5xl px-6 py-24">
        <h2 className="font-display text-3xl tracking-tight sm:text-4xl">Four moves, over and over.</h2>
        <div className="mt-12 grid gap-10 sm:grid-cols-2 sm:gap-0 lg:grid-cols-4 sm:divide-x sm:divide-line">
          {STEPS.map((s, i) => (
            <div key={s.n} className={`flex gap-5 sm:px-8 ${i === 0 ? "sm:pl-0" : ""}`}>
              <span className="font-display text-6xl leading-none text-accent">{s.n}</span>
              <div>
                <h3 className="font-display text-xl tracking-tight">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-mute">{s.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const FAQ = [
  {
    q: "Do we need accounts?",
    a: "No. Type a name, create a room, share the 4-character code. That's the whole onboarding.",
  },
  {
    q: "How do friends join?",
    a: "Everyone opens the site, types the host's code, and lands at the same table. The host's tab runs the room, so it stays open for the whole game.",
  },
  {
    q: "Can we play across devices?",
    a: "Yes, when the host has Supabase keys configured. Without them, the room runs across tabs of one browser — the fastest way to try it out.",
  },
  {
    q: "Is the board always the same?",
    a: "Always. One fixed universe of 246 colors, forever. Regular groups learn its geography — “Shrek-green is around F12”.",
  },
  {
    q: "What if someone leaves mid-turn?",
    a: "Their turn is voided, nobody scores it, and the next player describes. The game never stalls: every phase has a timer.",
  },
];

function Faq() {
  return (
    <section className="mx-auto max-w-3xl px-6 py-24">
      <h2 className="font-display text-3xl tracking-tight sm:text-4xl">Questions people actually ask.</h2>
      <div className="mt-10">
        {FAQ.map((item, i) => (
          <details key={i} className="group border-t border-line py-4 last:border-b">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
              {item.q}
              <svg
                viewBox="0 0 16 16"
                className="h-4 w-4 shrink-0 text-mute transition-transform duration-200 [transition-timing-function:var(--ease-out)] group-open:rotate-45"
                aria-hidden
              >
                <path d="M8 2v12M2 8h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </summary>
            <p className="mt-3 max-w-prose text-sm leading-relaxed text-mute">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
