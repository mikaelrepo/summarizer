# YouTube Video Analysis Feature Requirements

## Overview
Integrate YouTube video analysis capability into the Medium-Style Content Summarization Agent using Google Gemini Flash Lite's video processing capabilities.

## Key Requirements

### Video Detection
- Automatically detect YouTube URLs in user input
- Support various YouTube URL formats:
  - https://www.youtube.com/watch?v=VIDEO_ID
  - https://youtu.be/VIDEO_ID
  - https://m.youtube.com/watch?v=VIDEO_ID

### Video Processing
- Use Google Gemini Flash Lite with video/* mime type
- Direct video content analysis (not transcript-based)
- Apply same Medium-style formatting specifications
- Maintain 600-900 word article + ≤100 word tweet summary

### Integration Pattern
```typescript
// Video processing configuration
const fileData = {
  file_uri: "https://www.youtube.com/watch?v=VIDEO_ID",
  mime_type: "video/*"
};

// Use same tools configuration
const tools = [
  { urlContext: {} },
  { googleSearch: {} }
];
```

### Implementation Examples
- Python implementation using `google-genai` library
- TypeScript implementation using `@google/genai` package
- Both examples include Google Search grounding and URL context

### Expected Output
- Same Medium-style article format as web content
- Video-specific insights and analysis
- Proper attribution to video source
- Enhanced context from Google Search grounding

## Technical Considerations
- Handle rate limiting for video processing
- Implement proper error handling for unavailable videos
- Cache video analysis results to avoid reprocessing
- Maintain consistent formatting standards across content types