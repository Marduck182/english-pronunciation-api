import os
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from groq import Groq
from database import init_db, get_cached, save_cache

load_dotenv()
init_db()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)

client = Groq(api_key=os.environ["GROQ_API_KEY"])

SYSTEM_PROMPT = (
    "Eres un experto en pronunciación inglesa para hispanohablantes. "
    "Dado un texto en inglés, responde ÚNICAMENTE con la pronunciación escrita "
    "con sonidos del español. No uses IPA. No agregues explicaciones ni texto adicional. "
    "Usa tildes para marcar el acento tónico. "
    "Reglas: 'th'→d, 'sh'→sh, no traduzcas, solo transcribe fonéticamente. "
    "Ejemplos: 'run'→ran | 'beautiful'→biútiful | 'every morning'→évri mórnin | "
    "'the'→de | 'hello'→jelóu"
)


class PronRequest(BaseModel):
    word: str
    sentence: str | None = None


def call_groq(text: str) -> str:
    response = client.chat.completions.create(
        model="llama3-8b-8192",
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": text},
        ],
        max_tokens=120,
        temperature=0.1,
    )
    return response.choices[0].message.content.strip()


@app.post("/pronounce")
async def pronounce(req: PronRequest):
    if not req.word:
        raise HTTPException(status_code=400, detail="word is required")

    result: dict[str, str] = {}

    for field, text in [("word", req.word), ("sentence", req.sentence)]:
        if not text:
            continue
        cached = get_cached(text)
        if cached:
            result[field] = cached
        else:
            pronunciation = call_groq(text)
            save_cache(text, pronunciation)
            result[field] = pronunciation

    return result


@app.get("/health")
async def health():
    return {"status": "ok"}
