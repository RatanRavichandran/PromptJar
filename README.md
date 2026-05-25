# Cozy Drawing Prompt Jar

A browser-based drawing prompt jar that retrieves real source prompts from a committed enriched prompt dataset, then asks OpenAI to softly remix selected seeds into a cute drawable idea with traceable source prompts.

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create `.env.local`:

```bash
OPENAI_API_KEY=your_api_key
OPENAI_MODEL=gpt-5.5
```

3. Run locally:

```bash
npm run dev
```

## Data

`data/enriched-prompts.json` is the committed Kaggle-based source material used by retrieval. `data/additional-prompts.json` adds CC0/public-domain concept packs from open cultural data sources such as The Met Open Access, Smithsonian Open Access, Wikidata, National Gallery of Art Open Data, and Cleveland Museum of Art Open Access.

## Verification

```bash
npm run test
npm run typecheck
npm run build
```
