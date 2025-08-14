import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Database types
export interface ContentSource {
  id: string
  user_id: string | null
  url: string
  title: string | null
  domain: string | null
  status: string
  extracted_content: string | null
  content_type: string | null
  word_count: number | null
  extraction_error: string | null
  created_at: string
  updated_at: string
}

export interface ProcessingSession {
  id: string
  user_id: string | null
  session_name: string | null
  urls_count: number
  status: string
  processing_started_at: string | null
  processing_completed_at: string | null
  total_word_count: number
  created_at: string
  updated_at: string
}

export interface GeneratedArticle {
  id: string
  session_id: string | null
  user_id: string | null
  title: string
  content: string
  tweet_summary: string | null
  word_count: number | null
  source_urls: string[]
  generation_params: any
  gemini_usage: any
  status: string
  created_at: string
  updated_at: string
}

export interface UserProfile {
  id: string
  email: string | null
  full_name: string | null
  avatar_url: string | null
  article_count: number
  total_processing_count: number
  created_at: string
  updated_at: string
}