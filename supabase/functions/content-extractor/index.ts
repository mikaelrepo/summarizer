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
        const { urls, sessionId, userId } = await req.json();

        console.log('Content extraction request:', { urlsCount: urls?.length, sessionId, userId });

        if (!urls || !Array.isArray(urls) || urls.length === 0) {
            throw new Error('URLs array is required');
        }

        if (urls.length > 20) {
            throw new Error('Maximum 20 URLs allowed per batch');
        }

        const supabaseUrl = Deno.env.get('SUPABASE_URL');
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

        console.log('Environment check:', {
            hasSupabaseUrl: !!supabaseUrl,
            hasServiceRoleKey: !!serviceRoleKey
        });

        if (!supabaseUrl || !serviceRoleKey) {
            throw new Error('Supabase configuration missing');
        }

        const extractedSources = [];
        const errors = [];

        // Process each URL for content extraction
        for (let i = 0; i < urls.length; i++) {
            const url = urls[i];
            try {
                console.log(`Extracting content from URL ${i + 1}/${urls.length}: ${url}`);

                // Determine content type from URL
                const urlLower = url.toLowerCase();
                const isPdf = urlLower.includes('.pdf') || urlLower.includes('pdf');
                const domain = new URL(url).hostname;

                let extractedContent = '';
                let title = domain;
                let contentType = 'web_page';

                if (isPdf) {
                    console.log('Processing PDF document...');
                    contentType = 'pdf';
                    
                    try {
                        // Fetch PDF content
                        const response = await fetch(url, {
                            headers: {
                                'User-Agent': 'Mozilla/5.0 (compatible; ContentSummarizer/1.0)'
                            }
                        });

                        if (!response.ok) {
                            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                        }

                        const pdfBuffer = await response.arrayBuffer();
                        const uint8Array = new Uint8Array(pdfBuffer);
                        
                        console.log(`PDF downloaded: ${uint8Array.length} bytes`);
                        
                        // Basic PDF text extraction using simple parsing
                        // This is a simplified approach that works for basic PDFs
                        const pdfText = await extractTextFromPDF(uint8Array);
                        
                        if (pdfText && pdfText.length > 50) {
                            extractedContent = pdfText;
                            title = url.split('/').pop()?.replace('.pdf', '') || 'PDF Document';
                        } else {
                            throw new Error('Could not extract readable text from PDF');
                        }
                        
                    } catch (pdfError) {
                        console.log('PDF text extraction failed, using metadata approach:', pdfError.message);
                        
                        // Fallback to PDF metadata if text extraction fails
                        const response = await fetch(url, {
                            method: 'HEAD',
                            headers: {
                                'User-Agent': 'Mozilla/5.0 (compatible; ContentSummarizer/1.0)'
                            }
                        });

                        const contentLength = response.headers.get('content-length');
                        title = url.split('/').pop()?.replace('.pdf', '') || 'PDF Document';
                        
                        extractedContent = `PDF Document: ${title}\n\nURL: ${url}\nFile Size: ${contentLength ? Math.round(parseInt(contentLength) / 1024) + ' KB' : 'Unknown'}\n\nNote: This PDF requires specialized text extraction tools for full content analysis. The document is accessible at the provided URL. For more detailed analysis, consider using a PDF-to-text conversion service or manual text extraction.`;
                    }
                    
                } else {
                    // Regular web page extraction
                    console.log('Processing web page...');
                    const response = await fetch(url, {
                        headers: {
                            'User-Agent': 'Mozilla/5.0 (compatible; ContentSummarizer/1.0)',
                            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                            'Accept-Language': 'en-US,en;q=0.5',
                            'Accept-Encoding': 'gzip, deflate, br',
                            'DNT': '1',
                            'Connection': 'keep-alive',
                            'Upgrade-Insecure-Requests': '1'
                        }
                    });

                    if (!response.ok) {
                        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                    }

                    const html = await response.text();
                    console.log(`Retrieved HTML content: ${html.length} characters`);
                    
                    // Extract title using multiple strategies
                    const titlePatterns = [
                        /<title[^>]*>([^<]*)<\/title>/i,
                        /<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']*)["']/i,
                        /<meta[^>]*name=["']title["'][^>]*content=["']([^"']*)["']/i,
                        /<h1[^>]*>([^<]*)<\/h1>/i
                    ];

                    for (const pattern of titlePatterns) {
                        const match = html.match(pattern);
                        if (match && match[1] && match[1].trim()) {
                            title = match[1].trim();
                            break;
                        }
                    }

                    console.log(`Extracted title: ${title}`);

                    // Extract main content using multiple strategies
                    const contentPatterns = [
                        // JSON-LD structured data
                        /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
                        // Article tags
                        /<article[^>]*>([\s\S]*?)<\/article>/gi,
                        // Main content areas
                        /<main[^>]*>([\s\S]*?)<\/main>/gi,
                        // Content-specific classes
                        /<div[^>]*class[^>]*(?:content|post|article|entry|body)[^>]*>([\s\S]*?)<\/div>/gi,
                        // Google-specific blog content
                        /<div[^>]*class[^>]*(?:blog-post|post-content)[^>]*>([\s\S]*?)<\/div>/gi,
                        // Paragraph-rich sections
                        /<section[^>]*>([\s\S]*?)<\/section>/gi
                    ];

                    let content = '';
                    for (const pattern of contentPatterns) {
                        const matches = html.match(pattern);
                        if (matches) {
                            // Take the longest match that contains substantial content
                            const bestMatch = matches
                                .map(match => match.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
                                .filter(text => text.length > 200) // Must have substantial content
                                .sort((a, b) => b.length - a.length)[0];
                            
                            if (bestMatch && bestMatch.length > content.length) {
                                content = matches[matches.findIndex(m => 
                                    m.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() === bestMatch
                                )];
                            }
                        }
                    }

                    // Fallback to body content if no specific content found
                    if (!content || content.length < 200) {
                        console.log('Using fallback body content extraction...');
                        const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
                        content = bodyMatch ? bodyMatch[1] : html;
                    }

                    console.log(`Raw content extracted: ${content.length} characters`);

                    // Clean up HTML tags and extract text
                    extractedContent = content
                        // Remove script and style tags completely
                        .replace(/<script[^>]*>([\s\S]*?)<\/script>/gi, '')
                        .replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, '')
                        .replace(/<noscript[^>]*>([\s\S]*?)<\/noscript>/gi, '')
                        .replace(/<!--[\s\S]*?-->/g, '')
                        // Convert common HTML entities
                        .replace(/&nbsp;/g, ' ')
                        .replace(/&amp;/g, '&')
                        .replace(/&lt;/g, '<')
                        .replace(/&gt;/g, '>')
                        .replace(/&quot;/g, '"')
                        .replace(/&#39;/g, "'")
                        // Remove all HTML tags
                        .replace(/<[^>]+>/g, ' ')
                        // Clean up whitespace
                        .replace(/\s+/g, ' ')
                        .trim();

                    console.log(`Cleaned content: ${extractedContent.length} characters`);
                }

                // Calculate word count
                const wordCount = extractedContent.split(/\s+/).filter(word => word.length > 0).length;
                console.log(`Word count: ${wordCount}`);

                // Validate that we have meaningful content
                if (extractedContent.length < 50) {
                    throw new Error('Insufficient content extracted - content too short');
                }

                // Save to database
                const sourceData = {
                    user_id: userId,
                    url: url,
                    title: title,
                    domain: domain,
                    status: 'completed',
                    extracted_content: extractedContent,
                    content_type: contentType,
                    word_count: wordCount,
                    updated_at: new Date().toISOString()
                };

                console.log(`Saving source data for: ${title}`);
                const insertResponse = await fetch(`${supabaseUrl}/rest/v1/content_sources`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                        'Content-Type': 'application/json',
                        'Prefer': 'return=representation'
                    },
                    body: JSON.stringify(sourceData)
                });

                if (!insertResponse.ok) {
                    const errorText = await insertResponse.text();
                    console.error(`Database insert failed for ${url}:`, errorText);
                    throw new Error(`Database insert failed: ${errorText}`);
                }

                const insertedSource = await insertResponse.json();
                extractedSources.push(insertedSource[0]);
                
                console.log(`Successfully extracted content from ${url}: ${wordCount} words`);

            } catch (error) {
                console.error(`Error extracting content from ${url}:`, error.message);
                console.error('Error details:', {
                    message: error.message,
                    stack: error.stack,
                    url: url
                });
                
                // Save error to database
                try {
                    const errorData = {
                        user_id: userId,
                        url: url,
                        domain: new URL(url).hostname,
                        status: 'failed',
                        extraction_error: error.message,
                        updated_at: new Date().toISOString()
                    };

                    await fetch(`${supabaseUrl}/rest/v1/content_sources`, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${serviceRoleKey}`,
                            'apikey': serviceRoleKey,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify(errorData)
                    });
                } catch (saveError) {
                    console.error('Failed to save error to database:', saveError.message);
                }

                errors.push({ url, error: error.message });
            }
        }

        // Update processing session
        if (sessionId) {
            const totalWordCount = extractedSources.reduce((sum, source) => sum + (source.word_count || 0), 0);
            
            console.log(`Updating session ${sessionId} with ${extractedSources.length} successful extractions`);
            await fetch(`${supabaseUrl}/rest/v1/processing_sessions?id=eq.${sessionId}`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    status: extractedSources.length > 0 ? 'content_extracted' : 'failed',
                    total_word_count: totalWordCount,
                    updated_at: new Date().toISOString()
                })
            });
        }

        const result = {
            data: {
                extractedSources,
                errors,
                totalExtracted: extractedSources.length,
                totalErrors: errors.length,
                totalWordCount: extractedSources.reduce((sum, source) => sum + (source.word_count || 0), 0)
            }
        };

        console.log('Content extraction completed:', {
            extracted: extractedSources.length,
            errors: errors.length,
            totalWords: result.data.totalWordCount
        });

        return new Response(JSON.stringify(result), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Content extraction error:', error);
        console.error('Error details:', {
            message: error.message,
            stack: error.stack,
            name: error.name
        });

        const errorResponse = {
            error: {
                code: 'CONTENT_EXTRACTION_FAILED',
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

// Simple PDF text extraction function
// This is a basic implementation that works for simple PDFs
async function extractTextFromPDF(pdfBuffer: Uint8Array): Promise<string> {
    try {
        // Convert buffer to string to look for text objects
        const pdfString = new TextDecoder('latin1').decode(pdfBuffer);
        
        // Find text objects in PDF - this is a very basic approach
        const textMatches = [];
        
        // Look for text streams
        const streamRegex = /BT[\s\S]*?ET/g;
        const streams = pdfString.match(streamRegex) || [];
        
        for (const stream of streams) {
            // Extract text from stream objects
            const textRegex = /\((.*?)\)\s*Tj/g;
            let match;
            while ((match = textRegex.exec(stream)) !== null) {
                if (match[1] && match[1].trim()) {
                    textMatches.push(match[1].trim());
                }
            }
            
            // Also try alternative text extraction patterns
            const altTextRegex = /\[(.*?)\]\s*TJ/g;
            while ((match = altTextRegex.exec(stream)) !== null) {
                if (match[1] && match[1].trim()) {
                    const cleanText = match[1].replace(/[()]/g, ' ').trim();
                    if (cleanText) textMatches.push(cleanText);
                }
            }
        }
        
        // Clean and join extracted text
        const extractedText = textMatches
            .filter(text => text && text.length > 1)
            .map(text => text.replace(/\\[nr]/g, ' ').trim())
            .filter(text => text.length > 2)
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
        
        console.log(`PDF text extraction result: ${extractedText.length} characters`);
        
        // Return extracted text if we found substantial content
        if (extractedText.length > 100) {
            return extractedText;
        }
        
        // If basic extraction didn't work, try to extract readable text patterns
        const readableTextRegex = /[a-zA-Z][a-zA-Z0-9\s.,!?;:()\-"']{20,}/g;
        const readableMatches = pdfString.match(readableTextRegex) || [];
        const readableText = readableMatches
            .filter(text => /[a-zA-Z].*[a-zA-Z]/.test(text)) // Must have letters at start and end
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
        
        return readableText.length > 50 ? readableText : '';
        
    } catch (error) {
        console.error('PDF text extraction error:', error);
        return '';
    }
}