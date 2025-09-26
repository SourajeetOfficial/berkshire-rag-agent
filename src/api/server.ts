// src/api/server.ts
import express from 'express';
import path from 'path';
import { mastra, berkshireAgent } from '../mastra/index.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.static('public'));

// Serve the chat interface
app.get('/', (req, res) => {
  res.sendFile(path.join(process.cwd(), 'public', 'index.html'));
});

// Chat API endpoint
app.post('/api/chat', async (req, res) => {
  try {
    const { message } = req.body;
    
    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    console.log('Received message:', message);
    
    // Execute the agent with streaming
    const result = await berkshireAgent.execute({
      input: message,
    });

    // Extract response text and sources
    const responseText = result.output || result.text || 'I apologize, but I couldn\'t generate a response. Please try again.';
    
    // Mock sources for now - in a real implementation, these would come from the vector search
    const sources = [
      { source: '1995.pdf', year: '1995', similarity: 0.85 },
      { source: '2001.pdf', year: '2001', similarity: 0.78 }
    ];

    res.json({
      response: responseText,
      sources: sources
    });

  } catch (error) {
    console.error('Chat API error:', error);
    res.status(500).json({ 
      error: 'Internal server error',
      message: 'Failed to process your request. Please try again.'
    });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log('Chat interface available at http://localhost:${PORT}');
});

export default app;