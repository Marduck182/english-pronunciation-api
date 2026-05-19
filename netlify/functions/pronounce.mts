import type { Context } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import Groq from "groq-sdk";
import crypto from "crypto";

const SYSTEM_PROMPT = `Eres un experto en pronunciación inglesa para hispanohablantes.
Dado un texto en inglés, responde ÚNICAMENTE con la transcripción fonética usando sonidos del español.
No traduzcas ninguna palabra. No uses IPA. No agregues explicaciones ni puntuación extra.
Transcribe CADA palabra, sin omitir ninguna.
Usa tildes para marcar la sílaba tónica.

REGLAS FIJAS — memoriza estos casos, nunca los cambies:
- "I" → aí
- "my" → maí  (NUNCA escribas "mi", eso es español)
- "the" → de
- "to" → tu
- "on" → on  (NUNCA escribas "en", eso es español)
- "in" → in
- "a" / "an" → a / an
- "and" → and
- "of" → ov
- "th" → d (this→dis, the→de, that→dat)
- "sh" → sh (she→shi, share→shér)
- "ch" → ch (church→cherch)
- "wh" → ju (what→juat, where→juér)
- "w" → u (was→uás, word→uérd, with→uid)
- "y" al inicio → y (you→yu, your→yur)
- vocal + "e" final larga → vocal larga (name→néim, make→méik, time→táim)
- "oo" → u (good→gud, school→skul, moon→mun)
- "ou"/"ow" → áu (out→áut, now→náu, brought→bróot)
- "ight" → áit (night→náit, right→ráit)
- "ed" al final → d o t según contexto (managed→mánichd, worked→uérkt)
- "ing" → ing (running→ráning)
- "tion" → shon (vacation→veikéishon, action→ákshon)
- "get" → guet
- "got" → gat
- "was" → uás
- "were" → uér
- "brought" → bróot
- "through" → dru
- "though" → dóu
- "thought" → dóot

EJEMPLOS COMPLETOS:
"I managed to get good grades on my report card." → aí mánichd tu guet gud gréidz on maí ripórt kard
"I brought my camera on my vacation." → aí bróot maí kámera on maí veikéishon
"She runs every morning." → shi rans évri mórnin
"The two boys were sharing a secret." → de tu bóis uér shéring a síkrit
"beautiful" → biútiful
"hello" → jelóu`;


const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json",
};

function makeKey(text: string): string {
  return crypto.createHash("md5").update(text.toLowerCase().trim()).digest("hex");
}

async function getGroqPronunciation(client: Groq, text: string): Promise<string> {
  const response = await client.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: text },
    ],
    max_tokens: 200,
    temperature: 0.1,
  });
  return response.choices[0].message.content?.trim() ?? "";
}

export default async (req: Request, _context: Context) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: CORS_HEADERS,
    });
  }

  const { word, sentence, force } = await req.json();

  if (!word) {
    return new Response(JSON.stringify({ error: "word is required" }), {
      status: 400,
      headers: CORS_HEADERS,
    });
  }

  const client = new Groq({ apiKey: process.env.GROQ_API_KEY });
  const store = getStore("pronunciations");
  const result: Record<string, string> = {};

  for (const [field, text] of [["word", word], ["sentence", sentence]] as [string, string | undefined][]) {
    if (!text) continue;

    const key = makeKey(text);
    const cached = force ? null : await store.get(key);

    if (cached) {
      result[field] = cached;
    } else {
      const pronunciation = await getGroqPronunciation(client, text);
      await store.set(key, pronunciation);
      result[field] = pronunciation;
    }
  }

  return new Response(JSON.stringify(result), { headers: CORS_HEADERS });
};

export const config = { path: "/pronounce" };
