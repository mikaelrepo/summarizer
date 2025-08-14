import React, { useState } from 'react'
import { Plus, X, Link, AlertCircle, FileText } from 'lucide-react'

interface URLInputProps {
  onSubmit: (urls: string[], sessionName: string, customTitle?: string, focusAreas?: string) => void
  loading: boolean
}

export function URLInput({ onSubmit, loading }: URLInputProps) {
  const [urls, setUrls] = useState<string[]>([''])
  const [sessionName, setSessionName] = useState('')
  const [customTitle, setCustomTitle] = useState('')
  const [focusAreas, setFocusAreas] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)

  const addUrlField = () => {
    if (urls.length < 20) {
      setUrls([...urls, ''])
    }
  }

  const removeUrlField = (index: number) => {
    if (urls.length > 1) {
      setUrls(urls.filter((_, i) => i !== index))
    }
  }

  const updateUrl = (index: number, value: string) => {
    const newUrls = [...urls]
    newUrls[index] = value
    setUrls(newUrls)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const validUrls = urls.filter(url => url.trim())
    if (validUrls.length === 0) return

    onSubmit(
      validUrls,
      sessionName || `Content Analysis - ${new Date().toLocaleDateString()}`,
      customTitle || undefined,
      focusAreas || undefined
    )
  }

  const isValidUrl = (url: string) => {
    try {
      new URL(url)
      return true
    } catch {
      return false
    }
  }

  const validUrls = urls.filter(url => url.trim() && isValidUrl(url.trim()))

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-3 bg-blue-50 rounded-lg">
          <Link className="w-6 h-6 text-blue-600" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900">URL Input</h2>
          <p className="text-gray-600">Add up to 20 URLs to extract and summarize content</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Session Name */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-3">
            Session Name
          </label>
          <input
            type="text"
            value={sessionName}
            onChange={(e) => setSessionName(e.target.value)}
            placeholder="Give your analysis session a memorable name"
            className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
          />
        </div>

        {/* URLs */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <label className="block text-sm font-semibold text-gray-700">
              URLs ({validUrls.length}/20)
            </label>
            <button
              type="button"
              onClick={addUrlField}
              disabled={urls.length >= 20}
              className="flex items-center gap-2 text-blue-600 hover:text-blue-700 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add URL
            </button>
          </div>
          
          <div className="space-y-3">
            {urls.map((url, index) => (
              <div key={index} className="flex items-center gap-3">
                <div className="flex-1">
                  <input
                    type="url"
                    value={url}
                    onChange={(e) => updateUrl(index, e.target.value)}
                    placeholder={`https://example.com/article-${index + 1}`}
                    className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 ${
                      url && !isValidUrl(url) ? 'border-red-300 bg-red-50' : 'border-gray-200'
                    }`}
                  />
                  {url && !isValidUrl(url) && (
                    <div className="flex items-center gap-2 mt-1 text-red-600 text-sm">
                      <AlertCircle className="w-4 h-4" />
                      Please enter a valid URL
                    </div>
                  )}
                </div>
                {urls.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeUrlField(index)}
                    className="p-2 text-gray-400 hover:text-red-500 rounded-lg transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Advanced Options */}
        <div>
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors"
          >
            <FileText className="w-4 h-4" />
            Advanced Options
            <div className={`transition-transform ${showAdvanced ? 'rotate-180' : ''}`}>
              ▼
            </div>
          </button>
          
          {showAdvanced && (
            <div className="mt-4 space-y-4 p-4 bg-gray-50 rounded-lg">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Custom Title (optional)
                </label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Suggest a specific title for the generated article"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Focus Areas (optional)
                </label>
                <textarea
                  value={focusAreas}
                  onChange={(e) => setFocusAreas(e.target.value)}
                  placeholder="Specify particular aspects to focus on: trends, statistics, opinions, etc."
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Submit Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={validUrls.length === 0 || loading}
            className="px-8 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold rounded-lg shadow-lg hover:shadow-xl hover:from-blue-700 hover:to-blue-800 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed transition-all duration-200 flex items-center gap-3"
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                Processing...
              </>
            ) : (
              <>
                <FileText className="w-5 h-5" />
                Generate Article ({validUrls.length} URL{validUrls.length !== 1 ? 's' : ''})
              </>
            )}
          </button>
        </div>

        {/* URL Count Warning */}
        {urls.length >= 15 && (
          <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
            <AlertCircle className="w-5 h-5 text-amber-600" />
            <p className="text-sm text-amber-800">
              You're approaching the 20 URL limit. Consider processing in smaller batches for optimal results.
            </p>
          </div>
        )}
      </form>
    </div>
  )
}