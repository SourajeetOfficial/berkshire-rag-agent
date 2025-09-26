// src/lib/document-processor.ts
import fs from 'fs/promises';
import path from 'path';
import { vectorDB } from '../mastra/lib/vector-db';

// For PDF processing - you'll need to install: npm install pdf-parse
import pdf from 'pdf-parse';

interface ProcessedDocument {
  content: string;
  year: string;
  source: string;
  pageNumber?: number;
}

interface DocumentChunk {
  content: string;
  year: string;
  source: string;
  pageNumber?: number;
  chunkIndex: number;
}

class DocumentProcessor {
  private chunkSize: number = 1000;
  private chunkOverlap: number = 200;

  async processPDFDirectory(directoryPath: string): Promise<void> {
    console.log('Starting document processing...');
    
    try {
      const files = await fs.readdir(directoryPath);
      const pdfFiles = files.filter(file => file.endsWith('.pdf'));
      
      console.log(`Found ${pdfFiles.length} PDF files to process`);
      
      for (const file of pdfFiles) {
        console.log(`Processing ${file}...`);
        await this.processPDF(path.join(directoryPath, file));
      }
      
      console.log('Document processing completed!');
    } catch (error) {
      console.error('Error processing directory:', error);
      throw error;
    }
  }

  private async processPDF(filePath: string): Promise<void> {
    try {
      const fileName = path.basename(filePath, '.pdf');
      const year = this.extractYear(fileName);
      
      // Read and parse PDF
      const dataBuffer = await fs.readFile(filePath);
      const data = await pdf(dataBuffer);
      
      const document: ProcessedDocument = {
        content: data.text,
        year: year,
        source: fileName,
        pageNumber: data.numpages
      };

      // Chunk the document
      const chunks = this.chunkDocument(document);
      
      // Generate embeddings and store (we'll implement embedding generation next)
      await this.storeChunks(chunks);
      
      console.log(`Processed ${fileName}: ${chunks.length} chunks created`);
    } catch (error) {
      console.error(`Error processing ${filePath}:`, error);
    }
  }

  private extractYear(fileName: string): string {
    // Extract year from filename (e.g., "1977.pdf" -> "1977")
    const yearMatch = fileName.match(/(\d{4})/);
    return yearMatch ? yearMatch[1] : 'unknown';
  }

  private chunkDocument(document: ProcessedDocument): DocumentChunk[] {
    const chunks: DocumentChunk[] = [];
    const text = this.cleanText(document.content);
    
    let chunkIndex = 0;
    let startIndex = 0;

    while (startIndex < text.length) {
      let endIndex = Math.min(startIndex + this.chunkSize, text.length);
      
      // Try to break at sentence boundary
      if (endIndex < text.length) {
        const lastSentenceEnd = text.lastIndexOf('.', endIndex);
        const lastNewline = text.lastIndexOf('\n', endIndex);
        const breakPoint = Math.max(lastSentenceEnd, lastNewline);
        
        if (breakPoint > startIndex) {
          endIndex = breakPoint + 1;
        }
      }
      
      const chunkText = text.slice(startIndex, endIndex).trim();
      
      if (chunkText.length > 50) { // Only include meaningful chunks
        chunks.push({
          content: chunkText,
          year: document.year,
          source: document.source,
          pageNumber: document.pageNumber,
          chunkIndex: chunkIndex++
        });
      }
      
      startIndex = endIndex - this.chunkOverlap;
    }
    
    return chunks;
  }

  private cleanText(text: string): string {
    return text
      .replace(/\s+/g, ' ') // Replace multiple whitespaces with single space
      .replace(/\n{3,}/g, '\n\n') // Replace excessive newlines
      .replace(/[^\w\s\.\,\!\?\;\:\-\(\)]/g, '') // Remove special characters but keep punctuation
      .trim();
  }

  private async storeChunks(chunks: DocumentChunk[]): Promise<void> {
    // For now, we'll store without embeddings
    // We'll add embedding generation in the next step
    const chunksWithEmbeddings = chunks.map(chunk => ({
      content: chunk.content,
      embedding: new Array(1536).fill(0), // Placeholder - we'll generate real embeddings
      metadata: {
        year: chunk.year,
        source: chunk.source,
        pageNumber: chunk.pageNumber,
        chunkIndex: chunk.chunkIndex
      }
    }));

    try {
      await vectorDB.insertBatch(chunksWithEmbeddings);
    } catch (error) {
      console.error('Error storing chunks:', error);
      throw error;
    }
  }
}

export const documentProcessor = new DocumentProcessor();

// CLI script for processing documents
export async function processDocuments(): Promise<void> {
  const documentsPath = path.join(process.cwd(), 'documents');
  await documentProcessor.processPDFDirectory(documentsPath);
}