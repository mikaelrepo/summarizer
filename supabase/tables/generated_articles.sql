CREATE TABLE generated_articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID,
    user_id UUID,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    tweet_summary TEXT,
    word_count INTEGER,
    source_urls TEXT[],
    generation_params JSONB,
    gemini_usage JSONB,
    status TEXT DEFAULT 'completed',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);