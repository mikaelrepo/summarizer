import React, { useState } from 'react'
import { Download, Share2, BookOpen, Clock, BarChart3, Copy, Check, ExternalLink } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { ContentValidator } from '@/components/ContentValidator'
import type { GeneratedArticle, ContentSource } from '@/lib/supabase'

interface ArticlePreviewProps {
  article: GeneratedArticle
  sources: ContentSource[]
}

export function ArticlePreview({ article, sources }: ArticlePreviewProps) {
  const [copied, setCopied] = useState(false)
  const [activeTab, setActiveTab] = useState<'preview' | 'markdown' | 'sources' | 'validation'>('preview')

  const handleCopy = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (error) {
      console.error('Failed to copy:', error)
    }
  }

  const handleDownload = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const totalWordCount = sources.reduce((sum, source) => sum + (source.word_count || 0), 0)

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100">
      {/* Header */}
      <div className="p-6 border-b border-gray-100">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 bg-green-50 rounded-lg">
                <BookOpen className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Generated Article</h2>
                <p className="text-gray-600">Medium-style content ready for publication</p>
              </div>
            </div>
            
            {/* Article Stats */}
            <div className="flex items-center gap-6 text-sm text-gray-600">
              <div className="flex items-center gap-1">
                <BarChart3 className="w-4 h-4" />
                <span>{article.word_count || 0} words</span>
              </div>
              <div className="flex items-center gap-1">
                <Clock className="w-4 h-4" />
                <span>Generated {formatDate(article.created_at)}</span>
              </div>
              <div className="flex items-center gap-1">
                <ExternalLink className="w-4 h-4" />
                <span>{sources.length} sources</span>
              </div>
            </div>
          </div>
          
          {/* Action Buttons */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => handleCopy(article.content)}
              className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-50 rounded-lg transition-all duration-200"
            >
              {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied!' : 'Copy'}
            </button>
            <button
              onClick={() => handleDownload(article.content, `${article.title.replace(/[^a-zA-Z0-9]/g, '-')}.md`)}
              className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-50 rounded-lg transition-all duration-200"
            >
              <Download className="w-4 h-4" />
              Download
            </button>
            <button
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-lg transition-all duration-200"
            >
              <Share2 className="w-4 h-4" />
              Share
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-100">
        <button
          onClick={() => setActiveTab('preview')}
          className={`px-6 py-3 text-sm font-medium transition-colors ${
            activeTab === 'preview'
              ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Preview
        </button>
        <button
          onClick={() => setActiveTab('markdown')}
          className={`px-6 py-3 text-sm font-medium transition-colors ${
            activeTab === 'markdown'
              ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Markdown
        </button>
        <button
          onClick={() => setActiveTab('sources')}
          className={`px-6 py-3 text-sm font-medium transition-colors ${
            activeTab === 'sources'
              ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Sources ({sources.length})
        </button>
        <button
          onClick={() => setActiveTab('validation')}
          className={`px-6 py-3 text-sm font-medium transition-colors ${
            activeTab === 'validation'
              ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Quality Check
        </button>
      </div>

      {/* Content */}
      <div className="p-6">
        {activeTab === 'preview' && (
          <div className="prose prose-lg max-w-none">
            <ReactMarkdown
              components={{
                h1: ({ children }) => <h1 className="text-4xl font-bold text-gray-900 mb-4 leading-tight">{children}</h1>,
                h2: ({ children }) => <h2 className="text-2xl font-bold text-gray-900 mt-8 mb-4">{children}</h2>,
                h3: ({ children }) => <h3 className="text-xl font-semibold text-gray-900 mt-6 mb-3">{children}</h3>,
                p: ({ children }) => <p className="text-gray-700 leading-relaxed mb-4">{children}</p>,
                em: ({ children }) => <em className="text-gray-600 text-lg block mb-4 italic">{children}</em>,
                strong: ({ children }) => <strong className="font-bold text-gray-900">{children}</strong>,
                ul: ({ children }) => <ul className="list-disc pl-6 mb-4 space-y-2">{children}</ul>,
                ol: ({ children }) => <ol className="list-decimal pl-6 mb-4 space-y-2">{children}</ol>,
                li: ({ children }) => <li className="text-gray-700">{children}</li>,
                blockquote: ({ children }) => (
                  <blockquote className="border-l-4 border-blue-400 bg-blue-50 px-4 py-3 my-6 italic text-gray-700">
                    {children}
                  </blockquote>
                ),
                table: ({ children }) => (
                  <div className="overflow-x-auto my-6">
                    <table className="min-w-full border border-gray-200 rounded-lg">{children}</table>
                  </div>
                ),
                thead: ({ children }) => <thead className="bg-gray-50">{children}</thead>,
                th: ({ children }) => <th className="px-4 py-3 text-left font-semibold text-gray-900 border-b">{children}</th>,
                td: ({ children }) => <td className="px-4 py-3 text-gray-700 border-b border-gray-100">{children}</td>,
                hr: () => <hr className="my-8 border-gray-200" />,
                code: ({ children, className }) => {
                  const isInline = !className
                  return isInline ? (
                    <code className="bg-gray-100 px-2 py-1 rounded text-sm font-mono text-gray-800">{children}</code>
                  ) : (
                    <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto my-4">
                      <code>{children}</code>
                    </pre>
                  )
                }
              }}
            >
              {article.content}
            </ReactMarkdown>
          </div>
        )}

        {activeTab === 'markdown' && (
          <div className="relative">
            <button
              onClick={() => handleCopy(article.content)}
              className="absolute top-3 right-3 p-2 bg-gray-800 text-white hover:bg-gray-700 rounded transition-colors"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </button>
            <pre className="bg-gray-900 text-gray-100 p-6 rounded-lg overflow-x-auto text-sm leading-relaxed">
              <code>{article.content}</code>
            </pre>
          </div>
        )}

        {activeTab === 'validation' && (
          <div className="space-y-6">
            <ContentValidator 
              article={article} 
              sources={sources} 
              onArticleUpdated={(correctedArticle) => {
                // This would need to be handled by the parent component
                console.log('Article updated via QA system:', correctedArticle.id)
              }}
            />
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h4 className="font-semibold text-blue-900 mb-2">Quality Assurance Features</h4>
              <ul className="text-sm text-blue-800 space-y-1">
                <li>• <strong>Number Preservation:</strong> Validates that statistical data and figures are maintained exactly</li>
                <li>• <strong>Date Accuracy:</strong> Ensures important dates and time references are preserved</li>
                <li>• <strong>Name Recognition:</strong> Checks that key people, companies, and entities are mentioned</li>
                <li>• <strong>Source Fidelity:</strong> Verifies that critical facts from sources are accurately represented</li>
                <li>• <strong>Content Completeness:</strong> Assesses overall coverage of source material</li>
              </ul>
            </div>
          </div>
        )}

        {activeTab === 'sources' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="bg-blue-50 p-4 rounded-lg">
                <div className="text-2xl font-bold text-blue-600">{sources.length}</div>
                <div className="text-sm text-blue-800">Sources Processed</div>
              </div>
              <div className="bg-green-50 p-4 rounded-lg">
                <div className="text-2xl font-bold text-green-600">{totalWordCount.toLocaleString()}</div>
                <div className="text-sm text-green-800">Total Words Extracted</div>
              </div>
              <div className="bg-purple-50 p-4 rounded-lg">
                <div className="text-2xl font-bold text-purple-600">
                  {sources.filter(s => s.status === 'completed').length}/{sources.length}
                </div>
                <div className="text-sm text-purple-800">Success Rate</div>
              </div>
            </div>

            <div className="space-y-4">
              {sources.map((source, index) => (
                <div key={source.id} className="bg-gray-50 rounded-lg p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <h4 className="font-semibold text-gray-900 mb-1">
                        {source.title || `Source ${index + 1}`}
                      </h4>
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:text-blue-800 text-sm flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        {source.domain || new URL(source.url).hostname}
                      </a>
                    </div>
                    <div className="text-right">
                      <div className={`px-2 py-1 rounded text-xs font-medium ${
                        source.status === 'completed' 
                          ? 'bg-green-100 text-green-800'
                          : source.status === 'failed'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-yellow-100 text-yellow-800'
                      }`}>
                        {source.status}
                      </div>
                      {source.word_count && (
                        <div className="text-sm text-gray-600 mt-1">
                          {source.word_count.toLocaleString()} words
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {source.extraction_error && (
                    <div className="text-sm text-red-600 bg-red-50 p-2 rounded border-l-2 border-red-300">
                      Error: {source.extraction_error}
                    </div>
                  )}
                  
                  {source.extracted_content && (
                    <div className="mt-3">
                      <div className="text-sm text-gray-700 line-clamp-3">
                        {source.extracted_content.substring(0, 200)}...
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}