// Content validation utilities for ensuring accuracy in generated articles

export interface ValidationResult {
  isValid: boolean
  issues: ValidationIssue[]
  confidence: number
}

export interface ValidationIssue {
  type: 'number' | 'date' | 'name' | 'statistic' | 'quote'
  severity: 'warning' | 'error'
  message: string
  sourceText: string
  generatedText: string
  suggestion?: string
}

/**
 * Extract key data points from source content for validation
 */
export function extractKeyDataPoints(content: string): {
  numbers: string[]
  dates: string[]
  names: string[]
  statistics: string[]
  quotes: string[]
} {
  const numbers = content.match(/\b\d{1,3}(?:,\d{3})*(?:\.\d+)?(?:%|\$|€|£)?\b/g) || []
  
  const dates = content.match(/\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+\d{4}|\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{1,2}-\d{1,2}|\b\d{4}\b/g) || []
  
  // Extract proper names (capitalized words, excluding common words)
  const commonWords = new Set(['The', 'This', 'That', 'These', 'Those', 'A', 'An', 'And', 'Or', 'But', 'For', 'In', 'On', 'At', 'To', 'From', 'With', 'By'])
  const names = (content.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b/g) || [])
    .filter(name => !commonWords.has(name) && name.length > 2)
  
  const statistics = content.match(/\b\d+(?:\.\d+)?\s*(?:%|percent|percentage|times|fold|increase|decrease|growth|decline)/gi) || []
  
  const quotes = content.match(/["']([^"']{20,})["']/g) || []
  
  return { numbers, dates, names, statistics, quotes }
}

/**
 * Validate that generated content preserves key data points from sources
 */
export function validateContentAccuracy(
  sourceContent: string[],
  generatedContent: string
): ValidationResult {
  const issues: ValidationIssue[] = []
  let confidence = 100
  
  // Extract data points from all sources
  const sourceDataPoints = sourceContent.map(extractKeyDataPoints)
  const generatedDataPoints = extractKeyDataPoints(generatedContent)
  
  // Combine all source data points
  const allSourceNumbers = [...new Set(sourceDataPoints.flatMap(dp => dp.numbers))]
  const allSourceDates = [...new Set(sourceDataPoints.flatMap(dp => dp.dates))]
  const allSourceNames = [...new Set(sourceDataPoints.flatMap(dp => dp.names))]
  const allSourceStats = [...new Set(sourceDataPoints.flatMap(dp => dp.statistics))]
  
  // Check for missing critical numbers
  const missingNumbers = allSourceNumbers.filter(num => {
    const numValue = num.replace(/[^\d.]/g, '')
    return !generatedDataPoints.numbers.some(genNum => {
      const genValue = genNum.replace(/[^\d.]/g, '')
      return Math.abs(parseFloat(genValue) - parseFloat(numValue)) < 0.01
    })
  })
  
  missingNumbers.forEach(num => {
    issues.push({
      type: 'number',
      severity: 'warning',
      message: `Important number "${num}" from source not found in generated content`,
      sourceText: num,
      generatedText: 'Not found',
      suggestion: `Consider including this statistic: ${num}`
    })
    confidence -= 5
  })
  
  // Check for missing important dates
  const missingDates = allSourceDates.filter(date => 
    !generatedDataPoints.dates.some(genDate => 
      genDate.toLowerCase().includes(date.toLowerCase()) || 
      date.toLowerCase().includes(genDate.toLowerCase())
    )
  )
  
  missingDates.forEach(date => {
    issues.push({
      type: 'date',
      severity: 'warning',
      message: `Important date "${date}" from source not found in generated content`,
      sourceText: date,
      generatedText: 'Not found',
      suggestion: `Consider including this date: ${date}`
    })
    confidence -= 3
  })
  
  // Check for key names/entities
  const importantNames = allSourceNames.filter(name => 
    allSourceNames.filter(n => n === name).length >= 2 || // Mentioned multiple times
    name.length > 10 || // Long names are usually important
    /(?:CEO|President|Director|Manager|Company|Corporation|Inc|Ltd)/.test(name)
  )
  
  const missingNames = importantNames.filter(name => 
    !generatedDataPoints.names.some(genName => 
      genName.toLowerCase().includes(name.toLowerCase()) ||
      name.toLowerCase().includes(genName.toLowerCase())
    )
  )
  
  missingNames.forEach(name => {
    issues.push({
      type: 'name',
      severity: 'warning',
      message: `Important name/entity "${name}" from source not found in generated content`,
      sourceText: name,
      generatedText: 'Not found',
      suggestion: `Consider mentioning: ${name}`
    })
    confidence -= 2
  })
  
  // Validate statistics are preserved correctly
  allSourceStats.forEach(stat => {
    const found = generatedDataPoints.statistics.some(genStat => {
      const sourceNum = stat.match(/\d+(?:\.\d+)?/)?.[0]
      const genNum = genStat.match(/\d+(?:\.\d+)?/)?.[0]
      return sourceNum && genNum && Math.abs(parseFloat(genNum) - parseFloat(sourceNum)) < 0.01
    })
    
    if (!found) {
      issues.push({
        type: 'statistic',
        severity: 'error',
        message: `Critical statistic "${stat}" not accurately preserved`,
        sourceText: stat,
        generatedText: 'Not found or modified',
        suggestion: `Preserve exact statistic: ${stat}`
      })
      confidence -= 8
    }
  })
  
  return {
    isValid: confidence >= 70 && issues.filter(i => i.severity === 'error').length === 0,
    issues,
    confidence: Math.max(0, Math.min(100, confidence))
  }
}

/**
 * Generate validation report for display to user
 */
export function generateValidationReport(validation: ValidationResult): string {
  if (validation.isValid && validation.issues.length === 0) {
    return "✅ **Validation Passed**: All key data points have been preserved accurately."
  }
  
  const errorCount = validation.issues.filter(i => i.severity === 'error').length
  const warningCount = validation.issues.filter(i => i.severity === 'warning').length
  
  let report = `## Content Validation Report\n\n`
  report += `**Confidence Score**: ${validation.confidence}%\n\n`
  
  if (errorCount > 0) {
    report += `⚠️ **${errorCount} Critical Issues Found**\n\n`
    validation.issues
      .filter(i => i.severity === 'error')
      .forEach(issue => {
        report += `- **${issue.type.toUpperCase()}**: ${issue.message}\n`
        if (issue.suggestion) {
          report += `  *Suggestion*: ${issue.suggestion}\n`
        }
        report += `\n`
      })
  }
  
  if (warningCount > 0) {
    report += `⚡ **${warningCount} Recommendations**\n\n`
    validation.issues
      .filter(i => i.severity === 'warning')
      .forEach(issue => {
        report += `- **${issue.type.toUpperCase()}**: ${issue.message}\n`
        if (issue.suggestion) {
          report += `  *Suggestion*: ${issue.suggestion}\n`
        }
        report += `\n`
      })
  }
  
  if (validation.isValid) {
    report += `\n✅ **Overall Status**: Content meets quality standards\n`
  } else {
    report += `\n❌ **Overall Status**: Content requires review before publication\n`
  }
  
  return report
}