// src/lib/simple-groq-client.ts
export class SimpleGroqClient {
  private apiKey: string;
  
  constructor() {
    this.apiKey = process.env.GROQ_API_KEY || '';
  }

  async chat(messages: any[]) {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama3-70b-8192',
        messages,
        temperature: 0.7,
        max_tokens: 1500
      })
    });

    const data = await response.json();
    return data.choices[0]?.message?.content || 'No response';
  }

  getMockContext(query: string) {
    const contexts = {
      'cryptocurrency': 'Warren Buffett has been critical of cryptocurrency. In 2021, he stated that cryptocurrencies "basically have no value and they don\'t produce anything."',
      'investment': 'Buffett\'s investment philosophy centers on buying wonderful businesses at fair prices and holding them for the long term.',
      'acquisition': 'Berkshire looks for businesses with strong competitive positions and competent management.',
      'management': 'Management quality is crucial. Buffett looks for competent, honest managers aligned with shareholders.'
    };

    const queryLower = query.toLowerCase();
    for (const [keyword, context] of Object.entries(contexts)) {
      if (queryLower.includes(keyword)) {
        return `From Berkshire Hathaway letters: ${context}`;
      }
    }
    
    return 'Based on Warren Buffett\'s investment principles from Berkshire Hathaway shareholder letters.';
  }
}