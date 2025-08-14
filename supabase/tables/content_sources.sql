CREATE TABLE content_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    url TEXT NOT NULL,
    title TEXT,
    domain TEXT,
    status TEXT DEFAULT 'pending',
    extracted_content TEXT,
    content_type TEXT,
    word_count INTEGER,
    extraction_error TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);