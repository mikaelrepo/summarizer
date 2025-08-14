import React, { useState, useEffect } from 'react'
import { Header } from '@/components/Header'
import { URLInput } from '@/components/URLInput'
import { ProcessingStatus } from '@/components/ProcessingStatus'
import { ArticlePreview } from '@/components/ArticlePreview'
import { AuthModal } from '@/components/AuthModal'
import { useAuth } from '@/hooks/useAuth'
import { useContentProcessor } from '@/hooks/useContentProcessor'
import type { GeneratedArticle, ContentSource } from '@/lib/supabase'
import { Sparkles, ArrowRight } from 'lucide-react'

function App() {
  const { user, loading: authLoading } = useAuth()
  const { loading, error, progress, processUrls, resetProgress } = useContentProcessor()
  
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [generatedArticle, setGeneratedArticle] = useState<GeneratedArticle | null>(null)
  const [sources, setSources] = useState<ContentSource[]>([])
  const [showWelcome, setShowWelcome] = useState(true)

  // Auto-show auth modal for first-time users (optional)
  useEffect(() => {
    const hasVisited = localStorage.getItem('hasVisited')
    if (!hasVisited && !user && !authLoading) {
      setShowAuthModal(true)
      localStorage.setItem('hasVisited', 'true')
    }
  }, [user, authLoading])

  const handleUrlSubmit = async (
    urls: string[],
    sessionName: string,
    customTitle?: string,
    focusAreas?: string
  ) => {
    // Clear previous results
    setGeneratedArticle(null)
    setSources([])
    setShowWelcome(false)
    
    try {
      const result = await processUrls(urls, sessionName, customTitle, focusAreas)
      if (result.article) {
        setGeneratedArticle(result.article)
        setSources(result.sources)
      }
    } catch (error) {
      console.error('Processing failed:', error)
    }
  }

  const handleReset = () => {
    setGeneratedArticle(null)
    setSources([])
    setShowWelcome(true)
    resetProgress()
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 flex items-center justify-center">
        <div className="flex items-center gap-3">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="text-gray-600">Loading...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      <Header />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Section */}
        {showWelcome && (
          <div className="text-center mb-12">
            <div className="flex items-center justify-center gap-3 mb-6">
              <div className="p-3 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full">
                <Sparkles className="w-8 h-8 text-white" />
              </div>
              <h1 className="text-4xl font-bold text-gray-900">ContentSummarizer</h1>
            </div>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed">
              Transform multiple web articles into a single, professionally formatted Medium-style article. 
              Our AI analyzes your content sources and generates comprehensive summaries with perfect formatting.
            </p>
            <div className="flex items-center justify-center gap-8 mt-8 text-sm text-gray-500">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span>Up to 20 URLs</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                <span>AI-Powered Analysis</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                <span>Medium-Style Format</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                <span>Export Ready</span>
              </div>
            </div>
          </div>
        )}

        {/* Main Content */}
        <div className="space-y-8">
          {/* URL Input */}
          <URLInput onSubmit={handleUrlSubmit} loading={loading} />

          {/* Processing Status */}
          {progress.stage !== 'idle' && (
            <ProcessingStatus
              stage={progress.stage}
              message={progress.message}
              percentage={progress.percentage}
              error={error}
            />
          )}

          {/* Results */}
          {generatedArticle && sources.length > 0 && (
            <div className="space-y-6">
              {/* Success Banner */}
              <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-xl p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-green-100 rounded-lg">
                      <Sparkles className="w-6 h-6 text-green-600" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-green-900">
                        Article Generated Successfully!
                      </h3>
                      <p className="text-green-700">
                        Your Medium-style article is ready. Preview, edit, or export below.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handleReset}
                      className="px-4 py-2 text-green-700 hover:text-green-900 hover:bg-green-100 rounded-lg transition-all duration-200"
                    >
                      Create New
                    </button>
                    <div className="flex items-center gap-2 text-green-700">
                      <ArrowRight className="w-4 h-4" />
                      <span className="text-sm font-medium">Scroll to preview</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Article Preview */}
              <ArticlePreview article={generatedArticle} sources={sources} />
            </div>
          )}

          {/* Error State */}
          {error && progress.stage === 'error' && (
            <div className="text-center py-12">
              <div className="max-w-md mx-auto">
                <div className="p-4 bg-red-50 rounded-lg mb-4">
                  <h3 className="text-lg font-semibold text-red-900 mb-2">
                    Processing Failed
                  </h3>
                  <p className="text-red-700 text-sm">
                    {error}
                  </p>
                </div>
                <button
                  onClick={handleReset}
                  className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Try Again
                </button>
              </div>
            </div>
          )}

          {/* Getting Started Guide */}
          {showWelcome && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-6 text-center">
                How It Works
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="text-center">
                  <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <span className="text-2xl font-bold text-blue-600">1</span>
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-2">Add URLs</h3>
                  <p className="text-gray-600 text-sm">
                    Paste up to 20 URLs from articles, blog posts, or news sites you want to summarize
                  </p>
                </div>
                <div className="text-center">
                  <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <span className="text-2xl font-bold text-green-600">2</span>
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-2">AI Processing</h3>
                  <p className="text-gray-600 text-sm">
                    Our AI extracts content, analyzes key points, and generates a comprehensive summary
                  </p>
                </div>
                <div className="text-center">
                  <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <span className="text-2xl font-bold text-purple-600">3</span>
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-2">Get Results</h3>
                  <p className="text-gray-600 text-sm">
                    Download your professionally formatted Medium-style article ready for publication
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Auth Modal */}
      <AuthModal 
        isOpen={showAuthModal} 
        onClose={() => setShowAuthModal(false)} 
      />
    </div>
  )
}

export default App