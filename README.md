# English Pronunciation API

REST API that generates English phonetic pronunciations written with Spanish sounds, powered by Groq AI with SQLite caching.

## Setup

```bash
python -m venv .venv
.venv/Scripts/activate  # Windows
pip install -r requirements.txt
cp .env.example .env    # add your GROQ_API_KEY
```

## Run locally

```bash
uvicorn main:app --reload
```

## Endpoints

- `GET /health` — health check
- `POST /pronounce` — get pronunciation

```json
// Request
{ "word": "beautiful", "sentence": "She is beautiful" }

// Response
{ "word": "biútiful", "sentence": "shi is biútiful" }
```

## Environment variables

| Variable | Description |
|---|---|
| `GROQ_API_KEY` | API key from console.groq.com |
