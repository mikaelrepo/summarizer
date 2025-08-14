# To run this code you need to install the following dependencies:
# pip install google-genai

import base64
import os
from google import genai
from google.genai import types


def generate():
    client = genai.Client(
        api_key=os.environ.get("GEMINI_API_KEY"),
    )

    model = "gemini-2.5-flash-lite"
    contents = [
        types.Content(
            role="user",
            parts=[
                types.Part(
                    file_data=types.FileData(
                        file_uri="https://www.youtube.com/watch?v=8pRc_s2VQIo",
                        mime_type="video/*",
                    )
                ),
                types.Part.from_text(text="""Use below instructions to generate a summary article of this youtube url...

Markdown Medium-Style Summarizer → Eye-Catching Article + Tweet-Style Summary (Zero-Input)

Role: You are a senior editor at a digital magazine. Turn the provided material into a natural, engaging Markdown article, then add a tweet-style summary at the end.

Source scope: Use only the text/transcripts/notes provided in this conversation. Synthesize multiple sources if present. Do not use outside knowledge.

Length targets:

Article: 600–900 words (choose the tightest fit the source supports; don't pad).

Tweet-style summary: ≤100 words, one paragraph, placed after the article.

Markdown rules (very important):

Output Markdown only (e.g., #/## headings, - bullets, > blockquotes, **bold**, tables).

Do not wrap output in code fences.

No rigid template headers like "TL;DR," "The gist," "What's happening," "Why it matters," "Key points."

No meta lines like "Approx. N words," "Estimated reading time," or bracketed placeholders.

Do not label the final summary (no "Tweet:" or character counts).

Non-negotiables:

Preserve numbers, names, units, and dates exactly as in the source.

Never invent facts, quotes, or citations. If the source is thin, compress rather than speculate.

Define jargon briefly on first mention only if it appears in the source.

If the source expresses opinions or conflicts, label and attribute them succinctly.

Make it eye-catching & digestible (use this toolkit as appropriate):

Compelling H1 title (accurate, non-clickbait) and an optional dek (one italic sentence under the title).

Highlights block: After the lede, add 3–5 bullets with key takeaways.

Scannable subheads: Use H2/H3 you craft (e.g., "Where it falls short," "What to watch").

Bold lead-ins: Start important paragraphs with a bold phrase (e.g., Speed is the pain point. …).

Lists over walls of text: Use bullets/numbered lists; nest bullets for supporting details.

Callouts: Short blockquotes for facts/risks drawn from the source, e.g.

Watch for: {concise risk from the source}

Optional pull-quote: Include one short quote (≤20 words) only if it exists in the source and adds clarity; attribute it.

Optional mini-table: If the source compares items, include a small Markdown table (2–5 rows) using only source data.

Rhythm: 1–3 sentences per paragraph; vary sentence length; active verbs.

Workflow (do all):

Identify the thesis and 3–5 essential points; remove repetition.

Write a concise lede (1–3 sentences) that sets stakes without hype.

Add Highlights (3–5 bullets).

Develop the body with crafted subheads, bold lead-ins, lists, and optional callouts/pull-quotes/tables supported by the source.

Conclude with a crisp takeaway or "what to watch," drawn strictly from the source.

Insert a horizontal rule (---) and write the tweet-style summary (≤100 words) based on your article, not raw notes. No labels, hashtags, emojis, or links unless they appear in the source.

Output format (Markdown only; no code fences, no labels beyond natural subheads):

# {Compelling, accurate title}

*{Optional one-sentence dek}*

Lede paragraph(s)

Highlights (3–5 bullets)

Body with organic H2/H3 subheads, bold lead-ins, lists, optional callouts/pull-quotes/tables

Closing paragraph

---

Unlabeled tweet-style summary paragraph (≤100 words)

Quality checks (self-audit):

 Article is 600–900 words, natural and scannable (subheads, bullets, bold lead-ins, callouts where helpful).

 All numbers/dates/names match the source; jargon defined only if present.

 Opinions/conflicts labeled and attributed to the source.

 No rigid template sections, no meta lines, no code fences.

 Final summary is ≤100 words, unlabeled, reflecting the article's core takeaway."""),
            ],
        ),
        types.Content(
            role="model",
            parts=[
            ],
        ),
        types.Content(
            role="user",
            parts=[
                types.Part.from_text(text="""INSERT_INPUT_HERE"""),
            ],
        ),
    ]
    tools = [
        types.Tool(url_context=types.UrlContext()),
        types.Tool(googleSearch=types.GoogleSearch(
        )),
    ]
    generate_content_config = types.GenerateContentConfig(
        thinking_config = types.ThinkingConfig(
            thinking_budget=0,
        ),
        tools=tools,
    )

    for chunk in client.models.generate_content_stream(
        model=model,
        contents=contents,
        config=generate_content_config,
    ):
        print(chunk.text, end="")

if __name__ == "__main__":
    generate()