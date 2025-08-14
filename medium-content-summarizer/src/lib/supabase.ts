import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://vdxznfkjtibjntaovyrf.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZkeHpuZmtqdGliam50YW92eXJmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTUxODk0NjgsImV4cCI6MjA3MDc2NTQ2OH0.Lq380YBCoWGhoYx8QFirWE0hnwhyiu2GY8zCC_Drw7I'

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