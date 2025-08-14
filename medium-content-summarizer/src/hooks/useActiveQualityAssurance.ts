import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { validateContentAccuracy, type ValidationResult } from '@/lib/contentValidation'
import type { ContentSource, ProcessingSession, GeneratedArticle } from '@/lib/supabase'

export function useActiveQualityAssurance() {
  const [isCorrectingContent, setIsCorrectingContent] = useState(false)
  const [correctionAttempts, setCorrectionAttempts] = useState(0)
  const [correctionHistory, setCorrectionHistory] = useState<{
    attempt: number
    issues: string[]
    result: 'success' | 'failed' | 'partial'
    confidence: number
  }[]>([])

  const attemptContentCorrection = async (
    article: GeneratedArticle,
    sources: ContentSource[],
    validationResult: ValidationResult
  ): Promise<{ correctedArticle: GeneratedArticle | null; newValidation: ValidationResult | null }> => {
    if (correctionAttempts >= 3) {
      console.log('Maximum correction attempts reached')
      return { correctedArticle: null, newValidation: null }
    }

    setIsCorrectingContent(true)
    setCorrectionAttempts(prev => prev + 1)

    try {
      console.log(`Attempting content correction (attempt ${correctionAttempts + 1}/3)...`)
      
      // Extract the critical issues that need correction
      const criticalIssues = validationResult.issues.filter(issue => issue.severity === 'error')
      const importantWarnings = validationResult.issues.filter(issue => issue.severity === 'warning')
      
      if (criticalIssues.length === 0 && importantWarnings.length <= 2) {
        console.log('No critical issues found, correction not needed')
        return { correctedArticle: null, newValidation: validationResult }
      }

      // Build correction instructions based on validation issues
      const correctionInstructions = buildCorrectionInstructions(criticalIssues, importantWarnings, sources)
      
      // Attempt to re-generate with corrective constraints
      const correctedContent = await regenerateWithCorrections(
        article,
        sources,
        correctionInstructions
      )

      if (!correctedContent) {
        throw new Error('Content regeneration failed')
      }

      // Validate the corrected content
      const sourceContents = sources
        .filter(source => source.extracted_content && source.status === 'completed')
        .map(source => source.extracted_content!)

      const newValidation = validateContentAccuracy(sourceContents, correctedContent)
      
      // Create corrected article object
      const correctedArticle: GeneratedArticle = {
        ...article,
        content: correctedContent,
        word_count: correctedContent.split(/\s+/).filter(word => word.length > 0).length,
        updated_at: new Date().toISOString()
      }

      // Track correction attempt
      const attemptResult = {
        attempt: correctionAttempts + 1,
        issues: [...criticalIssues, ...importantWarnings].map(issue => issue.message),
        result: newValidation.confidence > validationResult.confidence 
          ? (newValidation.confidence >= 80 ? 'success' : 'partial')
          : 'failed',
        confidence: newValidation.confidence
      }

      setCorrectionHistory(prev => [...prev, attemptResult as any])

      console.log('Content correction completed:', {
        originalConfidence: validationResult.confidence,
        newConfidence: newValidation.confidence,
        result: attemptResult.result
      })

      return { correctedArticle, newValidation }

    } catch (error) {
      console.error('Content correction failed:', error)
      
      const failedAttempt = {
        attempt: correctionAttempts + 1,
        issues: validationResult.issues.map(issue => issue.message),
        result: 'failed',
        confidence: 0
      }
      
      setCorrectionHistory(prev => [...prev, failedAttempt as any])
      
      return { correctedArticle: null, newValidation: null }
    } finally {
      setIsCorrectingContent(false)
    }
  }

  const buildCorrectionInstructions = (
    criticalIssues: any[],
    warnings: any[],
    sources: ContentSource[]
  ): string => {
    let instructions = "**CRITICAL CONTENT CORRECTIONS REQUIRED**\n\n"
    
    if (criticalIssues.length > 0) {
      instructions += "**CRITICAL ERRORS TO FIX:**\n"
      criticalIssues.forEach((issue, index) => {
        instructions += `${index + 1}. ${issue.message}\n`
        if (issue.suggestion) {
          instructions += `   Action: ${issue.suggestion}\n`
        }
        if (issue.sourceText && issue.sourceText !== 'Not found') {
          instructions += `   Required: Include exactly "${issue.sourceText}"\n`
        }
      })
      instructions += "\n"
    }

    if (warnings.length > 0) {
      instructions += "**HIGH PRIORITY IMPROVEMENTS:**\n"
      warnings.slice(0, 3).forEach((warning, index) => { // Limit to top 3 warnings
        instructions += `${index + 1}. ${warning.message}\n`
        if (warning.suggestion) {
          instructions += `   Suggestion: ${warning.suggestion}\n`
        }
      })
      instructions += "\n"
    }

    instructions += "**VALIDATION REQUIREMENTS:**\n"
    instructions += "- Preserve ALL numbers, statistics, and percentages exactly as stated in sources\n"
    instructions += "- Include ALL important dates and time references\n"
    instructions += "- Mention ALL key names, companies, and entities from sources\n"
    instructions += "- Maintain factual accuracy without adding unsupported claims\n"
    instructions += "- Keep the Medium-style formatting intact\n"

    return instructions
  }

  const regenerateWithCorrections = async (
    originalArticle: GeneratedArticle,
    sources: ContentSource[],
    correctionInstructions: string
  ): Promise<string | null> => {
    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        throw new Error('User authentication required for content correction')
      }

      // Build the correction prompt
      const sourceContent = sources.map((source, index) => {
        return `Source ${index + 1} - ${source.title || source.domain}\nURL: ${source.url}\nContent: ${source.extracted_content}`;
      }).join('\n\n---\n\n');

      const correctionPrompt = `You are tasked with correcting a Medium-style article that failed quality validation.

${correctionInstructions}

**ORIGINAL ARTICLE (with issues):**
${originalArticle.content}

**SOURCE MATERIAL FOR VERIFICATION:**
${sourceContent}

**TASK:**
Rewrite the article to fix all identified issues while maintaining the exact Medium-style formatting:

\`\`\`markdown
# {Compelling, accurate title}
*{Optional one-sentence dek}*

Lede paragraph(s) - 1-3 sentences setting stakes without hype

**Highlights:**
- Key takeaway 1
- Key takeaway 2  
- Key takeaway 3
- Key takeaway 4 (optional)
- Key takeaway 5 (optional)

## {Crafted subhead using H2/H3}
**Bold lead-in phrase.** Body content with scannable formatting...

> Callout: {concise fact/risk from source}

### {Another subhead}
**Content continues.** More content with proper formatting...

- Bullet point 1
- Bullet point 2

Closing paragraph with crisp takeaway

---

Tweet-style summary paragraph (≤100 words, no labels, hashtags, or emojis)
\`\`\`

Generate the corrected article now:`

      // Call the correction through the medium article generator with special correction mode
      const { data, error } = await supabase.functions.invoke('content-correction', {
        body: {
          correctionPrompt,
          originalArticleId: originalArticle.id,
          userId: user.id,
          attempt: correctionAttempts + 1
        },
        headers: {
          'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
          'Content-Type': 'application/json'
        }
      })

      if (error) {
        console.error('Correction API error:', error)
        return null
      }

      return data?.correctedContent || null

    } catch (error) {
      console.error('Content regeneration error:', error)
      return null
    }
  }

  const resetCorrection = () => {
    setCorrectionAttempts(0)
    setCorrectionHistory([])
    setIsCorrectingContent(false)
  }

  return {
    isCorrectingContent,
    correctionAttempts,
    correctionHistory,
    attemptContentCorrection,
    resetCorrection
  }
}