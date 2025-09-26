// src/lib/embedding-service.ts

// Since Groq doesn't provide embeddings, we'll use a free alternative
// Option 1: Use Hugging Face Transformers (free)
// Option 2: Use OpenAI embeddings with a separate key
// Option 3: Use Cohere free tier

interface EmbeddingResponse {
  embedding: number[];
  tokensUsed: number;
}

class EmbeddingService {
  private apiKey: string;
  private baseUrl: string = 'https://api-inference.huggingface.co';
  private model: string = 'sentence-transformers/all-MiniLM-L6-v2';

  constructor() {
    // You can use Hugging Face for free embeddings
    this.apiKey = process.env.HUGGINGFACE_API_KEY || '';
  }

  async generateEmbedding(text: string): Promise<EmbeddingResponse> {
    try {
      // Option 1: Use Hugging Face (free)
      if (this.apiKey) {
        return await this.getHuggingFaceEmbedding(text);
      } else {
        // Fallback: Use a simple text-based embedding (for testing)
        return this.getSimpleEmbedding(text);
      }
    } catch (error) {
      console.error('Error generating embedding:', error);
      // Fallback to simple embedding
      return this.getSimpleEmbedding(text);
    }
  }

  private async getHuggingFaceEmbedding(text: string): Promise<EmbeddingResponse> {
    const response = await fetch(
      `${this.baseUrl}/pipeline/feature-extraction/${this.model}`,
      {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        method: 'POST',
        body: JSON.stringify({
          inputs: text,
          options: {
            wait_for_model: true
          }
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Hugging Face API error: ${response.statusText}`);
    }

    const data = await response.json();
    
    // Hugging Face returns nested arrays, flatten if needed
    let embedding = Array.isArray(data[0]) ? data[0] : data;
    
    // Ensure we have the right dimensions (pad or truncate to 1536)
    embedding = this.normalizeEmbeddingSize(embedding, 1536);

    return {
      embedding,
      tokensUsed: Math.ceil(text.length / 4) // Approximate token count
    };
  }

  private getSimpleEmbedding(text: string): EmbeddingResponse {
    // Simple hash-based embedding for testing (not for production)
    const embedding = new Array(1536);
    
    // Create a simple hash-based embedding
    for (let i = 0; i < 1536; i++) {
      let hash = 0;
      const str = text + i.toString();
      for (let j = 0; j < str.length; j++) {
        const char = str.charCodeAt(j);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // Convert to 32-bit integer
      }
      // Normalize to [-1, 1] range
      embedding[i] = (hash % 10000) / 5000 - 1;
    }
    
    return {
      embedding,
      tokensUsed: Math.ceil(text.length / 4)
    };
  }

  async generateBatchEmbeddings(texts: string[]): Promise<EmbeddingResponse[]> {
    const embeddings: EmbeddingResponse[] = [];
    
    // Process in batches to avoid rate limits
    const batchSize = 10;
    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize);
      
      const batchPromises = batch.map(text => this.generateEmbedding(text));
      const batchResults = await Promise.all(batchPromises);
      
      embeddings.push(...batchResults);
      
      // Small delay between batches
      if (i + batchSize < texts.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    
    return embeddings;
  }

  private normalizeEmbeddingSize(embedding: number[], targetSize: number): number[] {
    if (embedding.length === targetSize) {
      return embedding;
    }
    
    if (embedding.length > targetSize) {
      // Truncate
      return embedding.slice(0, targetSize);
    } else {
      // Pad with zeros
      const padded = [...embedding];
      while (padded.length < targetSize) {
        padded.push(0);
      }
      return padded;
    }
  }

  // For search queries - generate embedding that can be used in vector search
  async embedQuery(query: string): Promise<number[]> {
    const result = await this.generateEmbedding(query);
    return result.embedding;
  }
}

export const embeddingService = new EmbeddingService();

// Alternative: If you want to use OpenAI embeddings specifically
export class OpenAIEmbeddingService {
  private apiKey: string;
  private baseUrl: string = 'https://api.openai.com/v1';

  constructor() {
    this.apiKey = process.env.OPENAI_API_KEY || '';
  }

  async generateEmbedding(text: string): Promise<EmbeddingResponse> {
    if (!this.apiKey) {
      throw new Error('OpenAI API key not provided');
    }

    const response = await fetch(`${this.baseUrl}/embeddings`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        input: text,
        model: 'text-embedding-3-small', // Cheaper option
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.statusText}`);
    }

    const data = await response.json();
    
    return {
      embedding: data.data[0].embedding,
      tokensUsed: data.usage.total_tokens
    };
  }
}