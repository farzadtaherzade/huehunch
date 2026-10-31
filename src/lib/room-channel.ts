// Room transport. BroadcastChannel needs zero setup and links tabs in one
// browser (local play / demo); when Supabase env keys exist the same message
// API runs over a Supabase Realtime channel for cross-device play.

export type RoomMessage =
  | { type: "hello"; id: string; name: string }
  | { type: "bye"; id: string }
  | { type: "roster"; state: unknown } // authoritative snapshot (host only)
  | { type: "hint"; playerId: string; round: number; text: string }
  | { type: "guess"; playerId: string; cell: string }
  | { type: "results"; playerId: string; card: string[]; lines: unknown; voided?: string }
  | { type: "nudge"; at: number } // a client pokes the host when a deadline passes
  | { type: "reject"; id: string; reason: string };

export interface Transport {
  publish(msg: RoomMessage): void;
  close(): void;
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export function transportMode(): "supabase" | "broadcast" {
  return SUPABASE_URL && SUPABASE_KEY ? "supabase" : "broadcast";
}

export async function openChannel(
  code: string,
  onMessage: (msg: RoomMessage) => void,
): Promise<Transport> {
  // Deliver to the sender too, so every client runs the same receive path.
  const receive = (msg: RoomMessage) => {
    try {
      onMessage(msg);
    } catch (e) {
      // one bad handler must not kill the channel — but never silently
      console.error("[huehunch] message handler failed", msg.type, e);
    }
  };

  if (transportMode() === "supabase") {
    const { createClient } = await import("@supabase/supabase-js");
    const client = createClient(SUPABASE_URL!, SUPABASE_KEY!);
    const channel = client.channel(`huehunch:${code}`);
    channel.on("broadcast", { event: "msg" }, ({ payload }) => receive(payload as RoomMessage));
    await new Promise<void>((resolve) => {
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") resolve();
      });
      // Never block the room on a flaky connection.
      setTimeout(resolve, 4000);
    });
    return {
      publish(msg) {
        receive(msg);
        void channel.send({ type: "broadcast", event: "msg", payload: msg });
      },
      close() {
        void client.removeChannel(channel);
      },
    };
  }

  const bc = new BroadcastChannel(`huehunch:${code}`);
  bc.onmessage = (e) => receive(e.data as RoomMessage);
  return {
    publish(msg) {
      // BroadcastChannel does not loop back to the sender; deliver locally.
      receive(msg);
      bc.postMessage(msg);
    },
    close() {
      bc.close();
    },
  };
}

export function newRoomCode(): string {
  // Unambiguous letters/digits, 4 characters, e.g. K7FQ.
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return code;
}
