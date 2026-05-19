import type { Context } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import Groq from "groq-sdk";
import crypto from "crypto";

const SYSTEM_PROMPT =
  "Eres un experto en pronunciación inglesa para hispanohablantes. " +
  "Dado un texto en inglés, responde ÚNICAMENTE con la pronunciación escrita " +
  "con sonidos del español. No uses IPA. No agregues explicaciones ni texto adicional. " +
  "Usa tildes para marcar el acento tónico. " +
  "Reglas: 'th'→d, 'sh'→sh, no traduzcas, solo transcribe fonéticamente. " +
  "Ejemplos: 'run'→ran | 'beautiful'→biútiful | 'every morning'→évri mórnin | " +
  "'the'→de | 'hello'→jelóu";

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
    model: "llama-3.1-8b-instant",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: text },
    ],
    max_tokens: 120,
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

  const { word, sentence } = await req.json();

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
    const cached = await store.get(key);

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
