// src/mastra/tools/vector-search-tool.ts
import { Tool } from '@mastra/core';
import { z } from 'zod';
import { vectorDB } from '../lib/vector-db';
import { embeddingService } from '../../lib/embedding-service';

export const vectorSearchTool = new Tool({
  id: 'vector-search',
  description: 'Search through Berkshire Hathaway shareholder letters for relevant information based on semantic similarity',
  
  inputSchema: z.object({
    query: z.string().describe('The search query to find relevant information from Berkshire letters'),
    topK: z.number().default(5).describe('Number of most relevant chunks to return'),
    yearFilter: z.string().optional().describe('Filter results by specific year (e.g., "1995")')
  }),

  outputSchema: z.object({
    results: z.array(z.object({
      content: z.string(),
      year: z.string(),
      source: z.string(),
      similarity: z.number()
    }))
  }),

  execute: async ({ context, input }) => {
    try {
      const { query, topK = 5, yearFilter } = input;
      
      // Generate embedding for the search query
      const queryEmbedding = await embeddingService.embedQuery(query);
      
      // Perform vector search with the embedding
      const searchResults = await vectorDB.search({
        query,
        queryEmbedding, // This is the key addition
        topK,
        filter: yearFilter ? { year: yearFilter } : undefined
      });

      const results = searchResults.map(result => ({
        content: result.content,
        year: result.metadata.year,
        source: result.metadata.source,
        similarity: result.similarity
      }));

      return { results };
    } catch (error) {
      console.error('Vector search error:', error);
      return { results: [] };
    }
  }
});