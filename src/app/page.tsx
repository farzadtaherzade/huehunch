"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Brand } from "@/components/Brand";
import { PaletteCard } from "@/components/PaletteCard";
import { cellColor, COLS } from "@/lib/board";
import { TRACK_SHORT } from "@/lib/game";
import { transportMode } from "@/lib/room-channel";
import { createRoom, joinRoom } from "@/lib/use-room";
import "./landing.css";

const clues = [
  { word: "Flamingo", colors: ["G19", "F5", "G11", "G23"], answer: "G23" },
  { word: "Lemon", colors: ["G5", "G16", "G1", "G9"], answer: "G5" },
  { word: "Ocean", colors: ["G3", "F14", "H6", "G20"], answer: "F14" },
  { word: "Mint", colors: ["H22", "G4", "H11", "G17"], answer: "H11" },
  { word: "Tangerine", colors: ["G12", "F3", "H18", "G23"], answer: "F3" },
];

function Arrow({ back = false }: { back?: boolean }) {
  return (
    <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={back ? "rotate-180" : ""}>
      <path d="M4 12h16m-7-7 7 7-7 7" />
    </svg>
  );
}

const finePointer = "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

function tiltDeck(deck: HTMLDivElement, x: number, y: number) {
  const hand = deck.querySelector<HTMLElement>(".tilt")!;
  hand.style.transform = `perspective(950px) rotateX(${-5 * y}deg) rotateY(${5 * x}deg)`;
  deck.querySelectorAll<HTMLElement>(".eyes b").forEach(pupil => {
    pupil.style.transform = `translate(${28 * x}%, ${24 * y}%)`;
  });
}

function TryCard() {
  const hand = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [pick, setPick] = useState("");
  const clue = clues[index];
  const correct = pick === clue.answer;

  function move(delta: number, event: React.MouseEvent) {
    const card = hand.current!;
    const current = getComputedStyle(card).transform;
    card.getAnimations().forEach(animation => animation.cancel());
    if (event.detail && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      card.animate([
        { transform: current },
        { transform: `translateX(${delta * 10}%) rotate(${6 + delta * 7}deg)`, offset: 0.3 },
        { transform: "rotate(6deg)" },
      ], { duration: 240, easing: "cubic-bezier(0.23,1,0.32,1)" });
    }
    setIndex((index + delta + clues.length) % clues.length);
    setPick("");
  }

  return (
    <div className="try-card" data-ui="" role="group" aria-label="Try a clue">
      <div className="deck"
        onPointerMove={event => {
          if (event.pointerType !== "mouse" || !matchMedia(finePointer).matches) return;
          const deck = event.currentTarget;
          const rect = deck.getBoundingClientRect();
          const x = (event.clientX - rect.left) / rect.width * 2 - 1;
          const y = (event.clientY - rect.top) / rect.height * 2 - 1;
          tiltDeck(deck, Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
        }}
        onPointerLeave={event => tiltDeck(event.currentTarget, 0, 0)}>
        <div className="tilt">
          <div className="hand" ref={hand}>
            {clue.colors.map((id, i) => (
              <button type="button" key={id} style={{ backgroundColor: cellColor(id) }}
                aria-label={`Guess ${id}`} aria-pressed={pick === id}
                className={`swatch mood-${i}`}
                data-result={pick === id ? (correct ? "hit" : "miss") : undefined}
                onClick={() => setPick(id)}>
                <span>{id}</span>
                <span className="face" aria-hidden>
                  <span className="eyes"><i><b /></i><i><b /></i></span>
                  <span className="mouth" />
                </span>
                {pick === id && <strong aria-hidden>{correct ? "+3" : "×"}</strong>}
              </button>
            ))}
          </div>
        </div>
        <div className="clue" aria-live="polite">
          {correct ? "Nailed it!" : pick ? "Try again!" : `“${clue.word}”`}
        </div>
      </div>
      <div className="card-controls">
        <button aria-label="Previous clue" onClick={event => move(-1, event)}><Arrow back /></button>
        <span>{correct ? `${pick} · Next clue` : pick ? `Find “${clue.word}”` : "Pick a color"}</span>
        <button onClick={event => move(1, event)} aria-label="Next clue"><Arrow /></button>
      </div>
    </div>
  );
}

function Spectrum() {
  const slider = useRef<HTMLInputElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const input = slider.current!;
    const bars = strip.current!.querySelectorAll("span");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");

    function wave(position: number, hover = false) {
      const center = position * (COLS - 1);
      bars.forEach((bar, i) => {
        const weight = Math.max(0, 1 - Math.abs(i - center) / 2.5);
        bar.style.transform = weight && !reduced.matches
          ? `translateY(${hover ? -3 * weight : 0}px) scaleY(${1 + weight * 0.24})`
          : "";
      });
    }

    function preview(event: PointerEvent) {
      if (event.pointerType !== "mouse" || event.buttons || !matchMedia(finePointer).matches) return;
      wave(event.offsetX / input.clientWidth, true);
    }

    function sync() {
      const distance = document.documentElement.scrollHeight - window.innerHeight;
      input.value = String(Math.round(window.scrollY * 1000 / Math.max(distance, 1)));
      wave(input.valueAsNumber / 1000);
      input.setAttribute("aria-valuetext", `${Math.round(Number(input.value) / 10)}%`);
    }
    const observer = new ResizeObserver(sync);
    observer.observe(document.body);
    input.addEventListener("pointermove", preview);
    input.addEventListener("pointerleave", sync);
    reduced.addEventListener("change", sync);
    window.addEventListener("scroll", sync, { passive: true });
    sync();
    return () => {
      observer.disconnect();
      input.removeEventListener("pointermove", preview);
      input.removeEventListener("pointerleave", sync);
      reduced.removeEventListener("change", sync);
      window.removeEventListener("scroll", sync);
    };
  }, []);
  return (
    <div className="spectrum">
      <div ref={strip} aria-hidden>
        {Array.from({ length: COLS }, (_, i) => (
          <span key={i} style={{ background: cellColor(`G${i + 1}`) }} />
        ))}
      </div>
      <input ref={slider} type="range" min="0" max="1000" defaultValue="0" aria-label="Scroll page"
        onChange={event => window.scrollTo({
          top: Number(event.target.value) / 1000 * (document.documentElement.scrollHeight - window.innerHeight),
          behavior: "instant",
        })} />
    </div>
  );
}

export default function Landing() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const wordmark = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      wordmark.current?.classList.toggle("in-view", entry.isIntersecting);
    });
    observer.observe(wordmark.current!);
    return () => observer.disconnect();
  }, []);
  const [joining, setJoining] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");

  function openRoom(join: boolean) {
    setName(sessionStorage.getItem("huehunch:name") ?? "");
    setJoining(join);
    dialog.current?.showModal();
    dialog.current?.querySelector("input")?.focus();
  }

  function enterRoom(event: React.FormEvent) {
    event.preventDefault();
    const player = name.trim();
    if (!player) return;
    sessionStorage.setItem("huehunch:name", player);
    const roomCode = joining ? code : createRoom(player, TRACK_SHORT);
    if (joining) joinRoom(code, player);
    dialog.current?.close();
    router.push(`/room/${roomCode}`);
  }

  return (
    <main className="landing" id="top">
      <div className="front">
        <nav className="wrap" aria-label="Main">
          <a href="#top"><Brand /></a>
          <a href="#rules">How to play</a>
          <a href="#questions">FAQ</a>
          <button onClick={() => openRoom(true)}>Join a room <Arrow /></button>
        </nav>

        <section className="hero wrap">
          <div className="pitch">
            <h1>One word.<br />246 colors.</h1>
            <p>A party game for 3–6 players. Give a one-word clue and see who can find your color.</p>
            <div className="actions">
              <button className="play" onClick={() => openRoom(false)}>Create a room <Arrow /></button>
              <button className="secondary" onClick={() => openRoom(true)}>Join a room</button>
            </div>
          </div>
          <TryCard />
        </section>

        <div className="wrap footnote">
          <span>Free to play <b>·</b> No account needed</span>
          <a href="#rules">Scroll to learn <span className="rotate-90"><Arrow /></span></a>
        </div>
      </div>
      <Spectrum />
      <Walkthrough />
      <section id="questions" className="wrap questions">
        <h2>Questions?</h2>
        <div>
          {questions.map(([question, answer]) => (
            <details key={question} name="faq">
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
      <footer className="wrap">
        <div className="wordmark" ref={wordmark} aria-label="HueHunch">
          {Array.from("HueHunch", (letter, i) => (
            <span aria-hidden key={i} style={{ animationDelay: `${i * 40}ms` }}>
              <span style={{ background: cellColor(`H${i * 3 + 1}`) }}>{letter}</span>
            </span>
          ))}
        </div>
        <div className="actions">
          <a href="#top">Back to top ↑</a>
          <button className="play" onClick={() => openRoom(false)}>Create a room <Arrow /></button>
        </div>
      </footer>

      <dialog ref={dialog} aria-labelledby="room-title">
        <form onSubmit={enterRoom}>
          <div className="flex items-center justify-between">
            <h2 id="room-title">{joining ? "Join a room" : "Create a room"}</h2>
            <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}>×</button>
          </div>
          <label>Your name
            <input id="name" required pattern=".*\S.*" maxLength={14} placeholder="Your nickname"
              value={name} onChange={event => setName(event.target.value)} />
          </label>
          {joining && <label>Room code
            <input required pattern="[A-Z0-9]{4}" placeholder="4 characters" maxLength={4}
              value={code} onChange={event => setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
          </label>}
          <button className="play">{joining ? "Join the table" : "Create room"} <Arrow /></button>
        </form>
      </dialog>
    </main>
  );
}

const steps = [
  ["Draw a card", "Only the clue giver sees the four colors. The bottom-right square is the target."],
  ["Give a clue", "Name an object that matches the target. Try “flamingo”. Keep color names and coordinates secret."],
  ["Lock your pick", "Pick anywhere on the wall. After the second clue, stay in your column or on the gray strip."],
  ["Race to the finish", "An exact hit earns 3 points on the first try or 2 on the second. Reach 15 or 30 points to win."],
];

function Walkthrough() {
  return (
    <section id="rules">
      <h2 className="wrap">How to play</h2>
      <div className="lessons">
        {steps.map(([title, body], i) => (
          <article key={title}>
            <div data-ui="" className="lesson-demo">
              {i === 0 && <PaletteCard card={clues[0].colors} revealTarget />}
              {i === 1 && <span className="font-display">“Flamingo”</span>}
              {i === 2 && <div className="sample-grid">
                {["F", "G", "H"].map(row => [21, 22, 23, 24].map(column => {
                  const id = row + column;
                  return <span key={id} style={{ background: cellColor(id) }}>{id === "G23" && "G23"}</span>;
                }))}
              </div>}
              {i === 3 && <span className="points">+3</span>}
            </div>
            <h3>{title}</h3>
            <p>{body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

const questions = [
  ["How do friends join?", "Create a room, then share its invite link or four-character code. Keep the host tab open throughout the game."],
  ["Can we play on different devices?", transportMode() === "broadcast"
    ? "This version works across tabs in one browser. Open a new tab for each player and enter the room code."
    : "Yes. Open the invite link on each device and enter a nickname."],
  ["Do we need accounts?", "No. Pick a nickname and you’re ready to play. A room holds three to six players."],
  ["Does the board ever change?", "Every game has the same 24 columns, ten rows and six grays. A favorite spot like G23 will always be there."],
  ["How else can we score?", "If you miss the target but hit another square on the card, you get one point. The clue giver earns one point per player who finds the target."],
  ["What if someone leaves?", "If the clue giver leaves mid-turn, the turn ends without points. Timers keep the game moving if someone misses a guess."],
];
