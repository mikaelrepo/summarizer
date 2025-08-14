import React from 'react'
import { CheckCircle, AlertCircle, Clock, FileText, Zap } from 'lucide-react'

interface ProcessingStatusProps {
  stage: 'idle' | 'session' | 'extraction' | 'generation' | 'completed' | 'error'
  message: string
  percentage: number
  error?: string | null
}

export function ProcessingStatus({ stage, message, percentage, error }: ProcessingStatusProps) {
  if (stage === 'idle') return null

  const getStageIcon = (currentStage: string) => {
    switch (currentStage) {
      case 'session':
        return <Clock className="w-5 h-5" />
      case 'extraction':
        return <FileText className="w-5 h-5" />
      case 'generation':
        return <Zap className="w-5 h-5" />
      case 'completed':
        return <CheckCircle className="w-5 h-5" />
      case 'error':
        return <AlertCircle className="w-5 h-5" />
      default:
        return <Clock className="w-5 h-5" />
    }
  }

  const getStageColor = (currentStage: string) => {
    switch (currentStage) {
      case 'completed':
        return 'text-green-600 bg-green-50 border-green-200'
      case 'error':
        return 'text-red-600 bg-red-50 border-red-200'
      default:
        return 'text-blue-600 bg-blue-50 border-blue-200'
    }
  }

  const stages = [
    { key: 'session', label: 'Session Setup', description: 'Creating processing session' },
    { key: 'extraction', label: 'Content Extraction', description: 'Extracting content from URLs' },
    { key: 'generation', label: 'Article Generation', description: 'Generating Medium-style article' },
    { key: 'completed', label: 'Completed', description: 'Article ready for preview' }
  ]

  const getCurrentStageIndex = () => {
    return stages.findIndex(s => s.key === stage)
  }

  return (
    <div className={`bg-white rounded-xl shadow-sm border p-6 transition-all duration-300 ${
      stage === 'error' ? 'border-red-200' : stage === 'completed' ? 'border-green-200' : 'border-blue-200'
    }`}>
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className={`p-3 rounded-lg transition-all duration-300 ${
          getStageColor(stage)
        }`}>
          {getStageIcon(stage)}
        </div>
        <div>
          <h3 className="text-xl font-bold text-gray-900">
            {stage === 'error' ? 'Processing Error' : 'Processing Content'}
          </h3>
          <p className="text-gray-600">
            {error ? 'An error occurred during processing' : message}
          </p>
        </div>
      </div>

      {/* Progress Bar */}
      {stage !== 'error' && stage !== 'completed' && (
        <div className="mb-6">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium text-gray-700">Progress</span>
            <span className="text-sm text-gray-500">{percentage}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3">
            <div
              className="bg-gradient-to-r from-blue-500 to-blue-600 h-3 rounded-full transition-all duration-500 ease-out"
              style={{ width: `${percentage}%` }}
            ></div>
          </div>
        </div>
      )}

      {/* Stage Progress */}
      {stage !== 'error' && (
        <div className="space-y-4">
          {stages.map((stageItem, index) => {
            const currentIndex = getCurrentStageIndex()
            const isActive = index === currentIndex
            const isCompleted = index < currentIndex || stage === 'completed'
            const isUpcoming = index > currentIndex

            return (
              <div key={stageItem.key} className="flex items-center gap-4">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300 ${
                  isCompleted
                    ? 'bg-green-100 text-green-600 border-2 border-green-300'
                    : isActive
                    ? 'bg-blue-100 text-blue-600 border-2 border-blue-300 animate-pulse'
                    : 'bg-gray-100 text-gray-400 border-2 border-gray-200'
                }`}>
                  {isCompleted ? (
                    <CheckCircle className="w-4 h-4" />
                  ) : (
                    <span className="text-sm font-bold">{index + 1}</span>
                  )}
                </div>
                <div className="flex-1">
                  <div className={`font-semibold transition-colors duration-300 ${
                    isCompleted ? 'text-green-700' : isActive ? 'text-blue-700' : 'text-gray-400'
                  }`}>
                    {stageItem.label}
                  </div>
                  <div className={`text-sm transition-colors duration-300 ${
                    isCompleted ? 'text-green-600' : isActive ? 'text-blue-600' : 'text-gray-400'
                  }`}>
                    {stageItem.description}
                  </div>
                </div>
                {isActive && (
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold text-red-800 mb-1">Error Details</h4>
              <p className="text-sm text-red-700">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Success Message */}
      {stage === 'completed' && (
        <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
          <div className="flex items-start gap-3">
            <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold text-green-800 mb-1">Processing Complete!</h4>
              <p className="text-sm text-green-700">
                Your Medium-style article has been generated successfully. Scroll down to preview the results.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}