Deno.serve(async (req) => {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE, PATCH',
        'Access-Control-Max-Age': '86400',
        'Access-Control-Allow-Credentials': 'false'
    };

    if (req.method === 'OPTIONS') {
        return new Response(null, { status: 200, headers: corsHeaders });
    }

    try {
        const { sessionId, userId, sourceIds, customTitle, focusAreas } = await req.json();

        console.log('Medium article generation request:', {
            sessionId,
            userId,
            sourceIdsCount: sourceIds?.length,
            customTitle,
            focusAreas
        });

        if (!sourceIds || !Array.isArray(sourceIds) || sourceIds.length === 0) {
            throw new Error('Source IDs array is required');
        }

        const supabaseUrl = Deno.env.get('SUPABASE_URL');
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
        
        // Try multiple possible environment variable names for Gemini API key
        let geminiApiKey = Deno.env.get('GEMINI_API_KEY') || 
                          Deno.env.get('GOOGLE_API_KEY') || 
                          Deno.env.get('GOOGLE_GEMINI_API_KEY');
        
        // If no environment variable, use the provided key directly
        if (!geminiApiKey) {
            geminiApiKey = 'AIzaSyBA4EzH-z5JrNBxHww8zXEJeQ0lhfOBESE';
            console.log('Using hardcoded Gemini API key as fallback');
        }

        console.log('Environment check:', {
            hasSupabaseUrl: !!supabaseUrl,
            hasServiceRoleKey: !!serviceRoleKey,
            hasGeminiApiKey: !!geminiApiKey,
            geminiKeySource: Deno.env.get('GEMINI_API_KEY') ? 'env' : 'hardcoded'
        });

        if (!supabaseUrl || !serviceRoleKey || !geminiApiKey) {
            throw new Error('Required environment variables missing');
        }

        // Fetch extracted content from database
        console.log('Fetching content sources from database...');
        const contentResponse = await fetch(
            `${supabaseUrl}/rest/v1/content_sources?id=in.(${sourceIds.map(id => `"${id}"`).join(',')})&select=*`,
            {
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey
                }
            }
        );

        if (!contentResponse.ok) {
            const errorText = await contentResponse.text();
            console.error('Database fetch error:', errorText);
            throw new Error(`Failed to fetch content sources from database: ${errorText}`);
        }

        const sources = await contentResponse.json();
        console.log(`Retrieved ${sources.length} content sources`);

        if (sources.length === 0) {
            throw new Error('No valid content sources found');
        }

        // Prepare content for Gemini API
        const combinedContent = sources.map((source, index) => {
            return `Source ${index + 1} - ${source.title || source.domain}\nURL: ${source.url}\nContent: ${source.extracted_content}`;
        }).join('\n\n---\n\n');

        const sourceUrls = sources.map(s => s.url);
        const totalWordCount = sources.reduce((sum, source) => sum + (source.word_count || 0), 0);

        console.log(`Total content word count: ${totalWordCount}`);

        // Create sophisticated Medium-style prompt with exact formatting requirements
        const mediumPrompt = `You are an expert Medium.com writer tasked with creating a sophisticated, professional article that synthesizes information from multiple sources. Follow these EXACT formatting requirements:

**CRITICAL OUTPUT FORMAT:**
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
**Speed is the pain point.** More content with lists and formatting...

- Bullet point 1
  - Nested detail
- Bullet point 2

| Item | Detail | Value |
|------|--------|---------|
| Data | From | Source |

Closing paragraph with crisp takeaway

---

Tweet-style summary paragraph (≤100 words, no labels, hashtags, or emojis)
\`\`\`

**CONTENT PROCESSING RULES:**
1. Target 600-900 words total
2. Preserve all numbers, dates, names exactly as stated in sources
3. Include specific data points and statistics
4. Create compelling subheads that advance the narrative
5. Use callouts for critical facts or risks
6. End with concise tweet-style summary (≤100 words)
7. NO template headers, meta lines, or explanatory text
8. Define jargon ONLY if present in source material
9. Label opinions clearly and attribute conflicts
10. Use tables for comparative data when applicable

**FOCUS AREAS:** ${focusAreas || 'General comprehensive analysis'}

**CUSTOM TITLE SUGGESTION:** ${customTitle || 'Generate compelling title from content'}

**SOURCE MATERIAL:**
${combinedContent}

Generate the Medium-style article following the exact format above. Focus on accuracy, readability, and professional presentation.`;

        console.log('Sending request to Gemini API...');
        console.log('API endpoint: https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent');
        
        const startTime = Date.now();

        // Create request to Gemini Flash Lite 2.5 with Google Search grounding
        const geminiResponse = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent', {
            method: 'POST',
            headers: {
                'x-goog-api-key': geminiApiKey,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{
                        text: mediumPrompt
                    }]
                }],
                tools: [{
                    google_search: {}
                }],
                generationConfig: {
                    temperature: 0.2,
                    topK: 15,
                    topP: 0.85,
                    maxOutputTokens: 2048,
                    candidateCount: 1
                }
            })
        });

        const processingTime = Date.now() - startTime;
        console.log('Gemini API response status:', geminiResponse.status);
        console.log('Gemini API response time:', processingTime + 'ms');

        if (!geminiResponse.ok) {
            const errorText = await geminiResponse.text();
            console.error('Gemini API error response:', {
                status: geminiResponse.status,
                statusText: geminiResponse.statusText,
                error: errorText
            });
            throw new Error(`Gemini API error (${geminiResponse.status}): ${errorText}`);
        }

        const geminiResult = await geminiResponse.json();
        console.log('Gemini API response received:', {
            processingTime,
            candidatesCount: geminiResult.candidates?.length,
            usageMetadata: geminiResult.usageMetadata
        });

        if (!geminiResult.candidates || geminiResult.candidates.length === 0) {
            console.error('No candidates in Gemini response:', geminiResult);
            throw new Error('No content generated by Gemini API');
        }

        const generatedContent = geminiResult.candidates[0].content.parts[0].text;
        const usageMetadata = geminiResult.usageMetadata || {};

        console.log('Generated content length:', generatedContent.length);

        // Extract title and tweet summary from generated content
        const titleMatch = generatedContent.match(/^# (.+)$/m);
        const title = titleMatch ? titleMatch[1] : (customTitle || 'Generated Article');
        
        // Extract tweet summary (last paragraph after ---)
        const tweetMatch = generatedContent.split('---');
        const tweetSummary = tweetMatch.length > 1 ? 
            tweetMatch[tweetMatch.length - 1].trim().substring(0, 100) : 
            'Comprehensive analysis of multiple sources with key insights and actionable takeaways.';

        const articleWordCount = generatedContent.split(/\s+/).filter(word => word.length > 0).length;

        console.log('Article processing:', {
            title: title.substring(0, 50) + '...',
            wordCount: articleWordCount,
            tweetSummaryLength: tweetSummary.length
        });

        // Save generated article to database
        const articleData = {
            session_id: sessionId,
            user_id: userId,
            title: title,
            content: generatedContent,
            tweet_summary: tweetSummary,
            word_count: articleWordCount,
            source_urls: sourceUrls,
            generation_params: {
                temperature: 0.2,
                topK: 15,
                topP: 0.85,
                maxOutputTokens: 2048,
                focusAreas: focusAreas,
                customTitle: customTitle
            },
            gemini_usage: {
                promptTokens: usageMetadata.promptTokenCount || 0,
                candidatesTokens: usageMetadata.candidatesTokenCount || 0,
                totalTokens: usageMetadata.totalTokenCount || 0,
                processingTimeMs: processingTime
            },
            status: 'completed',
            created_at: new Date().toISOString()
        };

        console.log('Saving article to database...');
        const insertResponse = await fetch(`${supabaseUrl}/rest/v1/generated_articles`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify(articleData)
        });

        if (!insertResponse.ok) {
            const errorText = await insertResponse.text();
            console.error('Failed to save article to database:', errorText);
            throw new Error(`Database save failed: ${errorText}`);
        }

        const savedArticle = await insertResponse.json();
        console.log('Article saved successfully:', savedArticle[0].id);
        
        // Log API usage
        const apiUsageData = {
            user_id: userId,
            session_id: sessionId,
            api_type: 'gemini-2.5-flash-lite',
            tokens_used: usageMetadata.totalTokenCount || 0,
            cost_estimate: (usageMetadata.totalTokenCount || 0) * 0.0001, // Rough estimate
            processing_time: processingTime,
            status: 'success'
        };

        await fetch(`${supabaseUrl}/rest/v1/api_usage_logs`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(apiUsageData)
        });

        // Update processing session
        if (sessionId) {
            await fetch(`${supabaseUrl}/rest/v1/processing_sessions?id=eq.${sessionId}`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    status: 'completed',
                    processing_completed_at: new Date().toISOString(),
                    updated_at: new Date().toISOString()
                })
            });
        }

        const result = {
            data: {
                article: savedArticle[0],
                generatedContent,
                title,
                tweetSummary,
                wordCount: articleWordCount,
                sourceUrls,
                usage: usageMetadata,
                processingTime
            }
        };

        console.log('Medium article generation completed successfully:', {
            articleId: savedArticle[0].id,
            wordCount: articleWordCount,
            tokensUsed: usageMetadata.totalTokenCount,
            processingTime
        });

        return new Response(JSON.stringify(result), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Medium article generation error:', error);
        console.error('Error details:', {
            message: error.message,
            stack: error.stack,
            name: error.name
        });

        const errorResponse = {
            error: {
                code: 'ARTICLE_GENERATION_FAILED',
                message: error.message,
                timestamp: new Date().toISOString(),
                details: error.stack || 'No stack trace available'
            }
        };

        return new Response(JSON.stringify(errorResponse), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});