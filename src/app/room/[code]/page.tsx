"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { Room } from "@/components/Room";

function RoomCode() {
  const { code } = useParams<{ code: string }>();
  return <Room code={(code ?? "").toUpperCase()} />;
}

export default function RoomPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center">
          <p className="text-mute">Opening the room…</p>
        </main>
      }
    >
      <RoomCode />
    </Suspense>
  );
}
