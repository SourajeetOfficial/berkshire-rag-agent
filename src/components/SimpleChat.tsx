// src/components/SimpleChat.tsx
import React, { useState } from 'react';

const SimpleChat = () => {
  const [messages, setMessages] = useState([
    {
      id: 1,
      type: 'assistant',
      content: "Hello! Ask me anything about Warren Buffett's investment philosophy!"
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const sendMessage = async () => {
    if (!input.trim()) return;

    const userMessage = {
      id: Date.now(),
      type: 'user',
      content: input
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      // Call your API here
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: input })
      });

      const data = await response.json();
      
      const assistantMessage = {
        id: Date.now() + 1,
        type: 'assistant',
        content: data.answer || 'Sorry, I could not process your question.'
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error('Error:', error);
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        type: 'assistant',
        content: 'Sorry, there was an error processing your question.'
      }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '20px' }}>
      <h1>🏢 Berkshire Hathaway Intelligence</h1>
      
      <div style={{ 
        height: '400px', 
        border: '1px solid #ccc', 
        padding: '20px', 
        overflowY: 'scroll',
        marginBottom: '20px'
      }}>
        {messages.map(msg => (
          <div key={msg.id} style={{ 
            marginBottom: '15px',
            padding: '10px',
            backgroundColor: msg.type === 'user' ? '#e3f2fd' : '#f5f5f5',
            borderRadius: '8px'
          }}>
            <strong>{msg.type === 'user' ? 'You' : 'Assistant'}:</strong>
            <div style={{ marginTop: '5px' }}>{msg.content}</div>
          </div>
        ))}
        {loading && <div>🤔 Thinking...</div>}
      </div>

      <div style={{ display: 'flex', gap: '10px' }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Ask about Buffett's investment philosophy..."
          style={{ 
            flex: 1, 
            padding: '10px', 
            borderRadius: '4px', 
            border: '1px solid #ccc' 
          }}
        />
        <button 
          onClick={sendMessage}
          disabled={loading}
          style={{
            padding: '10px 20px',
            backgroundColor: '#1976d2',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          Send
        </button>
      </div>

      <div style={{ marginTop: '20px', fontSize: '12px', color: '#666' }}>
        <strong>Try asking:</strong>
        <ul>
          <li>"What does Buffett think about cryptocurrency?"</li>
          <li>"What is his investment philosophy?"</li>
          <li>"How does he evaluate companies?"</li>
        </ul>
      </div>
    </div>
  );
};

export default SimpleChat;