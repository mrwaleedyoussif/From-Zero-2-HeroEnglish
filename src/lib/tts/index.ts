import "server-only";
import { serverEnv } from "@/lib/env";

/**
 * Text to speech adapter: the only door to the recording service (ElevenLabs). The "fake"
 * driver returns a very short silent MP3 so development and tests never spend credits.
 */
export type TtsFailure = "ttsOff" | "ttsKey" | "ttsQuota" | "ttsBusy" | "ttsFailed";
export type Gender = "female" | "male";

const API = "https://api.elevenlabs.io/v1";
/** One silent MPEG frame: enough for a browser to load and "play". */
const SILENCE = Uint8Array.from([0xff, 0xfb, 0x90, 0x64, ...new Array<number>(413).fill(0)]);

export function ttsReady(): boolean {
  const env = serverEnv();
  if (env.TTS_PROVIDER === "fake") return true;
  return env.TTS_PROVIDER === "elevenlabs" && !!env.ELEVENLABS_API_KEY;
}

/** The voice for a speaker: `slot` tells apart two speakers of the same gender. */
export function ttsVoice(gender: Gender, slot = 0): string {
  const env = serverEnv();
  const list = (gender === "male" ? env.TTS_VOICES_MALE : env.TTS_VOICES_FEMALE)
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  return list[slot % Math.max(1, list.length)] ?? "";
}

function failure(status: number, body: string): TtsFailure {
  if (/quota/i.test(body)) return "ttsQuota";
  if (status === 401 || status === 403) return "ttsKey";
  if (status === 429) return "ttsBusy";
  return "ttsFailed";
}

/** Speak a text as MP3. Never throws: a failure comes back as a reason the Owner can act on. */
export async function synthesize(
  text: string,
  voiceId: string,
): Promise<{ audio: Uint8Array } | { error: TtsFailure }> {
  const env = serverEnv();
  if (!ttsReady()) return { error: "ttsOff" };
  if (env.TTS_PROVIDER === "fake") return { audio: SILENCE };
  try {
    const response = await fetch(
      `${API}/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: { "xi-api-key": env.ELEVENLABS_API_KEY ?? "", "Content-Type": "application/json" },
        body: JSON.stringify({ text, model_id: env.TTS_MODEL }),
        signal: AbortSignal.timeout(45_000),
      },
    );
    if (!response.ok) {
      // Only the status and the service's short reason code are logged, never the request.
      const body = (await response.text()).slice(0, 2000);
      const code = /"status"\s*:\s*"([\w-]{1,60})"/.exec(body)?.[1] ?? "";
      console.warn(`tts: ${response.status} ${code}`);
      return { error: failure(response.status, body) };
    }
    const audio = new Uint8Array(await response.arrayBuffer());
    return audio.length > 200 ? { audio } : { error: "ttsFailed" };
  } catch {
    console.warn("tts: failed");
    return { error: "ttsFailed" };
  }
}

/** Credits left on the recording account this month, or null when it cannot be read. */
export async function ttsCredits(): Promise<number | null> {
  const env = serverEnv();
  if (env.TTS_PROVIDER !== "elevenlabs" || !env.ELEVENLABS_API_KEY) return null;
  try {
    const response = await fetch(`${API}/user/subscription`, {
      headers: { "xi-api-key": env.ELEVENLABS_API_KEY },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { character_count?: number; character_limit?: number };
    if (typeof body.character_limit !== "number" || typeof body.character_count !== "number")
      return null;
    return Math.max(0, body.character_limit - body.character_count);
  } catch {
    return null;
  }
}
