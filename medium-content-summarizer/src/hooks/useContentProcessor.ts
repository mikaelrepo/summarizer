import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { ContentSource, ProcessingSession, GeneratedArticle } from '@/lib/supabase'

export function useContentProcessor() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<{
    stage: 'idle' | 'session' | 'extraction' | 'generation' | 'completed' | 'error'
    message: string
    percentage: number
  }>({ stage: 'idle', message: '', percentage: 0 })

  const processUrls = async (
    urls: string[],
    sessionName: string,
    customTitle?: string,
    focusAreas?: string
  ): Promise<{ article: GeneratedArticle | null; sources: ContentSource[] }> => {
    setLoading(true)
    setError(null)
    setProgress({ stage: 'session', message: 'Creating processing session...', percentage: 10 })

    try {
      // Get current user (allow guest access for testing)
      const { data: { user } } = await supabase.auth.getUser()
      const userId = user?.id || 'guest-' + Date.now()
      const authToken = user ? (await supabase.auth.getSession()).data.session?.access_token : null

      // Step 1: Create session
      const { data: sessionData, error: sessionError } = await supabase.functions.invoke('session-manager', {
        body: {
          action: 'create',
          userId: userId,
          sessionName,
          urls
        }
      })

      if (sessionError) {
        throw new Error(`Session creation failed: ${sessionError.message}`)
      }

      const session: ProcessingSession = sessionData.data
      setProgress({ stage: 'extraction', message: 'Extracting content from URLs...', percentage: 30 })

      // Step 2: Extract content from URLs
      const { data: extractionData, error: extractionError } = await supabase.functions.invoke('content-extractor', {
        body: {
          urls,
          sessionId: session.id,
          userId: userId
        },
        headers: authToken ? {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json'
        } : {
          'Content-Type': 'application/json'
        }
      })

      if (extractionError) {
        throw new Error(`Content extraction failed: ${extractionError.message}`)
      }

      const extractedSources: ContentSource[] = extractionData.data.extractedSources
      
      if (extractedSources.length === 0) {
        throw new Error('No content could be extracted from the provided URLs')
      }

      setProgress({ stage: 'generation', message: 'Generating Medium-style article...', percentage: 70 })

      // Step 3: Generate article
      const sourceIds = extractedSources.map(source => source.id)
      const { data: articleData, error: articleError } = await supabase.functions.invoke('medium-article-generator', {
        body: {
          sessionId: session.id,
          userId: userId,
          sourceIds,
          customTitle,
          focusAreas
        },
        headers: authToken ? {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json'
        } : {
          'Content-Type': 'application/json'
        }
      })

      if (articleError) {
        throw new Error(`Article generation failed: ${articleError.message}`)
      }

      const generatedArticle: GeneratedArticle = articleData.data.article
      
      setProgress({ stage: 'completed', message: 'Article generated successfully!', percentage: 100 })
      
      return {
        article: generatedArticle,
        sources: extractedSources
      }

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred'
      setError(errorMessage)
      setProgress({ stage: 'error', message: errorMessage, percentage: 0 })
      return { article: null, sources: [] }
    } finally {
      setLoading(false)
    }
  }

  const getUserSessions = async (): Promise<ProcessingSession[]> => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return []

    const { data, error } = await supabase.functions.invoke('session-manager', {
      body: {
        action: 'list',
        userId: user.id
      },
      headers: {
        'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
        'Content-Type': 'application/json'
      }
    })

    if (error) {
      console.error('Failed to fetch sessions:', error)
      return []
    }

    return data.data || []
  }

  const getUserArticles = async (): Promise<GeneratedArticle[]> => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return []

    const { data, error } = await supabase
      .from('generated_articles')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Failed to fetch articles:', error)
      return []
    }

    return data || []
  }

  const resetProgress = () => {
    setProgress({ stage: 'idle', message: '', percentage: 0 })
    setError(null)
  }

  return {
    loading,
    error,
    progress,
    processUrls,
    getUserSessions,
    getUserArticles,
    resetProgress
  }
}