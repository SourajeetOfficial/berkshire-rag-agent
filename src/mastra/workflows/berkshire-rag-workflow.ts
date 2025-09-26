// src/mastra/workflows/berkshire-rag-workflow.ts
import { Workflow, Step, z } from '@mastra/core';
import { berkshireAgent } from '../agents/berkshire-agent';

export const berkshireRagWorkflow = new Workflow({
  name: 'berkshire-rag-workflow',
  triggerSchema: z.object({
    query: z.string().describe('User question about Warren Buffett or Berkshire Hathaway'),
    conversationId: z.string().optional().describe('Conversation ID for context'),
    includeEvolution: z.boolean().default(false).describe('Whether to include temporal analysis'),
  }),
});

// Step 1: Validate and preprocess the query
berkshireRagWorkflow.step('validateQuery', {
  inputSchema: z.object({
    query: z.string(),
    conversationId: z.string().optional(),
  }),
  outputSchema: z.object({
    processedQuery: z.string(),
    queryType: z.enum(['general', 'specific_year', 'evolution', 'comparison']),
    extractedYear: z.number().optional(),
    topic: z.string(),
  }),
  run: async ({ query, conversationId }) => {
    // Clean and analyze the query
    const processedQuery = query.trim();
    
    // Detect query type and extract information
    const yearMatch = processedQuery.match(/\b(19|20)\d{2}\b/);
    const extractedYear = yearMatch ? parseInt(yearMatch[0]) : undefined;
    
    let queryType: 'general' | 'specific_year' | 'evolution' | 'comparison' = 'general';
    
    if (extractedYear) {
      queryType = 'specific_year';
    } else if (processedQuery.toLowerCase().includes('evolv') || 
               processedQuery.toLowerCase().includes('chang') ||
               processedQuery.toLowerCase().includes('over time')) {
      queryType = 'evolution';
    } else if (processedQuery.toLowerCase().includes('compar') ||
               processedQuery.toLowerCase().includes('versus') ||
               processedQuery.toLowerCase().includes('vs')) {
      queryType = 'comparison';
    }

    // Extract main topic
    const topic = extractTopic(processedQuery);

    return {
      processedQuery,
      queryType,
      extractedYear,
      topic,
    };
  },
});

// Step 2: Get relevant context using the agent
berkshireRagWorkflow.step('gatherContext', {
  inputSchema: z.object({
    processedQuery: z.string(),
    queryType: z.enum(['general', 'specific_year', 'evolution', 'comparison']),
    extractedYear: z.number().optional(),
    topic: z.string(),
  }),
  outputSchema: z.object({
    context: z.array(z.object({
      content: z.string(),
      year: z.number(),
      filename: z.string(),
      similarity: z.number().optional(),
    })),
    searchStrategy: z.string(),
  }),
  run: async ({ processedQuery, queryType, extractedYear, topic }) => {
    let context = [];
    let searchStrategy = 'general_search';

    if (queryType === 'specific_year' && extractedYear) {
      // Search specific year
      const yearContext = await berkshireAgent.getTools().getSpecificYearLetter.execute({
        year: extractedYear,
        topic,
      });
      context = [yearContext];
      searchStrategy = 'year_specific';
    } else if (queryType === 'evolution') {
      // Get evolution analysis
      const evolutionData = await berkshireAgent.getTools().analyzeEvolution.execute({
        topic,
        startYear: 2019,
        endYear: 2024,
      });
      context = evolutionData.timeline.map((item: any) => ({
        content: item.content,
        year: item.year,
        filename: `${item.year}_berkshire_letter.pdf`,
        similarity: 0.9,
      }));
      searchStrategy = 'temporal_evolution';
    } else {
      // General search
      context = await berkshireAgent.getTools().searchBerkshireDocuments.execute({
        query: processedQuery,
        topK: 5,
      });
      searchStrategy = 'semantic_search';
    }

    return {
      context,
      searchStrategy,
    };
  },
});

// Step 3: Generate response using the agent
berkshireRagWorkflow.step('generateResponse', {
  inputSchema: z.object({
    processedQuery: z.string(),
    context: z.array(z.object({
      content: z.string(),
      year: z.number(),
      filename: z.string(),
      similarity: z.number().optional(),
    })),
    searchStrategy: z.string(),
  }),
  outputSchema: z.object({
    response: z.string(),
    sources: z.array(z.string()),
    confidence: z.number(),
  }),
  run: async ({ processedQuery, context, searchStrategy }) => {
    // Format context for the agent
    const contextText = context
      .map(item => `From ${item.year} (${item.filename}): ${item.content}`)
      .join('\n\n');

    // Create the prompt with context
    const prompt = `Context from Berkshire Hathaway shareholder letters:
${contextText}

Question: ${processedQuery}

Please provide a comprehensive answer based on the provided context. Include specific quotes when relevant and cite the year and source.`;

    // Get response from agent
    const agentResponse = await berkshireAgent.generate(prompt);

    // Extract sources
    const sources = [...new Set(context.map(item => `${item.filename} (${item.year})`))];

    // Calculate confidence based on context relevance
    const avgSimilarity = context.reduce((sum, item) => sum + (item.similarity || 0.8), 0) / context.length;
    const confidence = Math.min(avgSimilarity + 0.1, 1.0);

    return {
      response: agentResponse,
      sources,
      confidence,
    };
  },
});

// Step 4: Format final output
berkshireRagWorkflow.step('formatOutput', {
  inputSchema: z.object({
    response: z.string(),
    sources: z.array(z.string()),
    confidence: z.number(),
    processedQuery: z.string(),
  }),
  outputSchema: z.object({
    answer: z.string(),
    sources: z.array(z.string()),
    confidence: z.number(),
    timestamp: z.string(),
    query: z.string(),
  }),
  run: async ({ response, sources, confidence, processedQuery }) => {
    return {
      answer: response,
      sources,
      confidence: Math.round(confidence * 100) / 100,
      timestamp: new Date().toISOString(),
      query: processedQuery,
    };
  },
});

// Helper function to extract topic from query
function extractTopic(query: string): string {
  const queryLower = query.toLowerCase();
  
  const topics = {
    'cryptocurrency': ['crypto', 'bitcoin', 'digital'],
    'acquisition': ['acquire', 'buy', 'purchase', 'merger'],
    'investment': ['invest', 'stock', 'equity', 'portfolio'],
    'management': ['manage', 'ceo', 'leader', 'executive'],
    'market': ['market', 'economic', 'volatility', 'timing'],
    'philosophy': ['philosophy', 'principle', 'approach', 'strategy'],
  };

  for (const [topic, keywords] of Object.entries(topics)) {
    if (keywords.some(keyword => queryLower.includes(keyword))) {
      return topic;
    }
  }

  return 'general';
}