CREATE TABLE content_corrections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    original_article_id UUID,
    user_id UUID,
    attempt_number INTEGER,
    correction_prompt_length INTEGER,
    corrected_content_length INTEGER,
    processing_time_ms INTEGER,
    tokens_used INTEGER,
    gemini_usage JSONB,
    status TEXT DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW()
);