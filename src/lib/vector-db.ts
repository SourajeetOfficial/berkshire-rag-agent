// src/mastra/lib/vector-db.ts
import { Pool } from 'pg';

interface DocumentChunk {
  content: string;
  embedding: number[];
  metadata: {
    year: string;
    source: string;
    pageNumber?: number;
    chunkIndex: number;
  };
}

interface SearchResult {
  content: string;
  metadata: {
    year: string;
    source: string;
    pageNumber?: number;
  };
  similarity: number;
}

class VectorDB {
  private pool: Pool;

  constructor() {
    this.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
    });
    this.initializeDatabase();
  }

  private async initializeDatabase() {
    try {
      // Create the documents table with vector extension
      await this.pool.query(`
        CREATE EXTENSION IF NOT EXISTS vector;
        
        CREATE TABLE IF NOT EXISTS documents (
          id SERIAL PRIMARY KEY,
          content TEXT NOT NULL,
          embedding vector(1536),
          year VARCHAR(4) NOT NULL,
          source VARCHAR(255) NOT NULL,
          page_number INTEGER,
          chunk_index INTEGER NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        -- Create index for vector similarity search
        CREATE INDEX IF NOT EXISTS documents_embedding_idx 
        ON documents USING ivfflat (embedding vector_cosine_ops)
        WITH (lists = 100);

        -- Create index for metadata filtering
        CREATE INDEX IF NOT EXISTS documents_year_idx ON documents(year);
        CREATE INDEX IF NOT EXISTS documents_source_idx ON documents(source);
      `);
      
      console.log('Vector database initialized successfully');
    } catch (error) {
      console.error('Error initializing database:', error);
    }
  }

  async getDocumentCount(): Promise<number> {
    try {
      const result = await this.pool.query('SELECT COUNT(*) FROM documents');
      return parseInt(result.rows[0].count);
    } catch (error) {
      console.error('Error getting document count:', error);
      return 0;
    }
  }

  async search({ 
    query, 
    queryEmbedding, 
    topK = 5, 
    filter 
  }: {
    query?: string;
    queryEmbedding?: number[];
    topK?: number;
    filter?: { year?: string; source?: string };
  }): Promise<SearchResult[]> {
    if (!queryEmbedding) {
      throw new Error('Query embedding is required for search');
    }

    let whereClause = '';
    const params: any[] = [JSON.stringify(queryEmbedding), topK];
    
    if (filter?.year) {
      whereClause += ' AND year = $3';
      params.push(filter.year);
    }

    const result = await this.pool.query(`
      SELECT 
        content,
        year,
        source,
        page_number,
        1 - (embedding <=> $1::vector) as similarity
      FROM documents
      WHERE 1=1 ${whereClause}
      ORDER BY embedding <=> $1::vector
      LIMIT $2
    `, params);

    return result.rows.map(row => ({
      content: row.content,
      metadata: {
        year: row.year,
        source: row.source,
        pageNumber: row.page_number
      },
      similarity: row.similarity
    }));
  }

  async insertBatch(chunks: DocumentChunk[]): Promise<void> {
    const client = await this.pool.connect();
    
    try {
      await client.query('BEGIN');
      
      for (const chunk of chunks) {
        await client.query(`
          INSERT INTO documents (content, embedding, year, source, page_number, chunk_index)
          VALUES ($1, $2, $3, $4, $5, $6)
        `, [
          chunk.content,
          JSON.stringify(chunk.embedding),
          chunk.metadata.year,
          chunk.metadata.source,
          chunk.metadata.pageNumber,
          chunk.metadata.chunkIndex
        ]);
      }
      
      await client.query('COMMIT');
      console.log(`Inserted ${chunks.length} document chunks`);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

export const vectorDB = new VectorDB();