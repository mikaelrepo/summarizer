import React, { useState, useEffect } from 'react'
import { AlertTriangle, CheckCircle, Eye, EyeOff, RefreshCw, Zap } from 'lucide-react'
import { validateContentAccuracy, generateValidationReport, type ValidationResult } from '@/lib/contentValidation'
import { useActiveQualityAssurance } from '@/hooks/useActiveQualityAssurance'
import type { GeneratedArticle, ContentSource } from '@/lib/supabase'

interface ContentValidatorProps {
  article: GeneratedArticle
  sources: ContentSource[]
  onArticleUpdated?: (correctedArticle: GeneratedArticle) => void
}

export function ContentValidator({ article, sources, onArticleUpdated }: ContentValidatorProps) {
  const [validation, setValidation] = useState<ValidationResult | null>(null)
  const [isExpanded, setIsExpanded] = useState(false)
  const [isValidating, setIsValidating] = useState(false)
  
  const {
    isCorrectingContent,
    correctionAttempts,
    correctionHistory,
    attemptContentCorrection,
    resetCorrection
  } = useActiveQualityAssurance()

  useEffect(() => {
    validateContent()
  }, [article, sources])

  const validateContent = async () => {
    setIsValidating(true)
    try {
      // Extract source content
      const sourceContents = sources
        .filter(source => source.extracted_content && source.status === 'completed')
        .map(source => source.extracted_content!)

      if (sourceContents.length === 0) {
        setValidation(null)
        return
      }

      // Perform validation
      const result = validateContentAccuracy(sourceContents, article.content)
      setValidation(result)
      
      // Auto-expand if there are critical issues
      if (result.issues.some(issue => issue.severity === 'error')) {
        setIsExpanded(true)
      }
    } catch (error) {
      console.error('Validation error:', error)
      setValidation(null)
    } finally {
      setIsValidating(false)
    }
  }

  const handleAutoCorrection = async () => {
    if (!validation) return
    
    try {
      const { correctedArticle, newValidation } = await attemptContentCorrection(
        article, 
        sources, 
        validation
      )
      
      if (correctedArticle && newValidation) {
        setValidation(newValidation)
        if (onArticleUpdated) {
          onArticleUpdated(correctedArticle)
        }
      }
    } catch (error) {
      console.error('Auto-correction failed:', error)
    }
  }

  if (!validation) {
    return (
      <div className="bg-gray-50 rounded-lg p-4">
        <div className="flex items-center gap-2 text-gray-600">
          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-400"></div>
          <span className="text-sm">Validating content accuracy...</span>
        </div>
      </div>
    )
  }

  const getStatusColor = () => {
    if (validation.confidence >= 90) return 'green'
    if (validation.confidence >= 70) return 'yellow'
    return 'red'
  }

  const getStatusIcon = () => {
    const color = getStatusColor()
    if (color === 'green') return <CheckCircle className="w-5 h-5 text-green-600" />
    return <AlertTriangle className="w-5 h-5 text-yellow-600" />
  }

  const errorCount = validation.issues.filter(i => i.severity === 'error').length
  const warningCount = validation.issues.filter(i => i.severity === 'warning').length

  return (
    <div className={`rounded-lg border p-4 ${
      getStatusColor() === 'green' 
        ? 'bg-green-50 border-green-200' 
        : getStatusColor() === 'yellow'
        ? 'bg-yellow-50 border-yellow-200'
        : 'bg-red-50 border-red-200'
    }`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          {getStatusIcon()}
          <div>
            <h4 className="font-semibold text-gray-900">
              Content Validation
            </h4>
            <p className="text-sm text-gray-600">
              Confidence: {validation.confidence}%
              {errorCount > 0 && (
                <span className="ml-2 text-red-600 font-medium">
                  {errorCount} critical issue{errorCount !== 1 ? 's' : ''}
                </span>
              )}
              {warningCount > 0 && (
                <span className="ml-2 text-yellow-600 font-medium">
                  {warningCount} recommendation{warningCount !== 1 ? 's' : ''}
                </span>
              )}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center gap-2 px-3 py-1 text-sm text-gray-600 hover:text-gray-900 hover:bg-white/50 rounded-lg transition-colors"
          >
            {isExpanded ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {isExpanded ? 'Hide Details' : 'Show Details'}
          </button>
          
          {/* Auto-Correction Button */}
          {validation && (validation.confidence < 80 || validation.issues.some(i => i.severity === 'error')) && correctionAttempts < 3 && (
            <button
              onClick={handleAutoCorrection}
              disabled={isCorrectingContent}
              className="flex items-center gap-2 px-3 py-1 text-sm bg-blue-600 text-white hover:bg-blue-700 disabled:bg-gray-400 rounded-lg transition-colors"
            >
              {isCorrectingContent ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  Correcting...
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" />
                  Auto-Fix Issues
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Confidence Bar */}
      <div className="mb-3">
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className={`h-2 rounded-full transition-all duration-500 ${
              getStatusColor() === 'green'
                ? 'bg-green-500'
                : getStatusColor() === 'yellow'
                ? 'bg-yellow-500'
                : 'bg-red-500'
            }`}
            style={{ width: `${validation.confidence}%` }}
          ></div>
        </div>
      </div>

      {/* Summary */}
      {!isExpanded && (
        <div className="text-sm">
          {validation.isValid ? (
            <p className="text-green-700">
              ✅ Content meets quality standards for publication
            </p>
          ) : (
            <p className="text-red-700">
              ⚠️ Content requires review before publication
            </p>
          )}
        </div>
      )}

      {/* Detailed Report */}
      {isExpanded && (
        <div className="mt-4 space-y-4">
          {/* Critical Issues */}
          {errorCount > 0 && (
            <div>
              <h5 className="font-medium text-red-900 mb-2">
                🚨 Critical Issues ({errorCount})
              </h5>
              <div className="space-y-2">
                {validation.issues
                  .filter(i => i.severity === 'error')
                  .map((issue, index) => (
                    <div key={index} className="bg-red-100 border border-red-200 rounded p-3">
                      <div className="font-medium text-red-900 text-sm">
                        {issue.type.toUpperCase()}: {issue.message}
                      </div>
                      {issue.suggestion && (
                        <div className="text-red-700 text-xs mt-1">
                          💡 {issue.suggestion}
                        </div>
                      )}
                    </div>
                  ))
                }
              </div>
            </div>
          )}

          {/* Warnings */}
          {warningCount > 0 && (
            <div>
              <h5 className="font-medium text-yellow-900 mb-2">
                ⚡ Recommendations ({warningCount})
              </h5>
              <div className="space-y-2">
                {validation.issues
                  .filter(i => i.severity === 'warning')
                  .map((issue, index) => (
                    <div key={index} className="bg-yellow-100 border border-yellow-200 rounded p-3">
                      <div className="font-medium text-yellow-900 text-sm">
                        {issue.type.toUpperCase()}: {issue.message}
                      </div>
                      {issue.suggestion && (
                        <div className="text-yellow-700 text-xs mt-1">
                          💡 {issue.suggestion}
                        </div>
                      )}
                    </div>
                  ))
                }
              </div>
            </div>
          )}

          {/* Success Message */}
          {validation.issues.length === 0 && (
            <div className="bg-green-100 border border-green-200 rounded p-3">
              <div className="font-medium text-green-900 text-sm">
                ✅ All key data points have been preserved accurately
              </div>
              <div className="text-green-700 text-xs mt-1">
                Numbers, dates, names, and statistics are properly maintained from source content
              </div>
            </div>
          )}

          {/* Correction History */}
          {correctionHistory.length > 0 && (
            <div>
              <h5 className="font-medium text-blue-900 mb-2">
                🔄 Correction Attempts ({correctionHistory.length}/3)
              </h5>
              <div className="space-y-2">
                {correctionHistory.map((attempt, index) => (
                  <div key={index} className={`border rounded p-3 ${
                    attempt.result === 'success' ? 'bg-green-100 border-green-200' :
                    attempt.result === 'partial' ? 'bg-yellow-100 border-yellow-200' :
                    'bg-red-100 border-red-200'
                  }`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium text-sm">
                        Attempt #{attempt.attempt}
                      </span>
                      <span className={`text-xs px-2 py-1 rounded ${
                        attempt.result === 'success' ? 'bg-green-200 text-green-800' :
                        attempt.result === 'partial' ? 'bg-yellow-200 text-yellow-800' :
                        'bg-red-200 text-red-800'
                      }`}>
                        {attempt.result === 'success' ? '✅ Success' :
                         attempt.result === 'partial' ? '⚡ Improved' : '❌ Failed'}
                      </span>
                    </div>
                    <div className="text-xs text-gray-600">
                      Confidence: {attempt.confidence}%
                    </div>
                    {attempt.issues.length > 0 && (
                      <div className="mt-2">
                        <div className="text-xs font-medium text-gray-700 mb-1">
                          Issues Addressed:
                        </div>
                        <ul className="text-xs text-gray-600 space-y-1">
                          {attempt.issues.slice(0, 3).map((issue, issueIndex) => (
                            <li key={issueIndex}>• {issue}</li>
                          ))}
                          {attempt.issues.length > 3 && (
                            <li>• ... and {attempt.issues.length - 3} more</li>
                          )}
                        </ul>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reset Button */}
          {(correctionHistory.length > 0 || correctionAttempts > 0) && (
            <div className="flex justify-end mb-4">
              <button
                onClick={() => {
                  resetCorrection()
                  validateContent()
                }}
                className="px-4 py-2 text-sm bg-gray-100 border border-gray-300 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Reset Corrections
              </button>
            </div>
          )}

          {/* Refresh Button */}
          <div className="flex justify-end">
            <button
              onClick={validateContent}
              disabled={isValidating}
              className="px-4 py-2 text-sm bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
            >
              {isValidating ? (
                <div className="flex items-center gap-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-400"></div>
                  Validating...
                </div>
              ) : (
                'Re-validate Content'
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}