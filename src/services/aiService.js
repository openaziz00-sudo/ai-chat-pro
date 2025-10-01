// AI Service for handling different AI models
class AIService {
  constructor() {
    this.baseUrls = {
      'Gentle AI': 'https://api.anthropic.com/v1/messages',
      'Gentle R1': 'https://api.deepseek.com/v1/chat/completions',
      'Gentle VIP': 'https://api.openai.com/v1/chat/completions',
      'DeepSeek': 'https://api.deepseek.com/v1/chat/completions',
      'HuggingFace': 'https://api-inference.huggingface.co/models/microsoft/DialoGPT-large',
      'Groq': 'https://api.groq.com/openai/v1/chat/completions'
    }
    
    this.modelMappings = {
      'Gentle AI': 'claude-3-sonnet-20240229',
      'Gentle R1': 'deepseek-reasoner',
      'Gentle VIP': 'gpt-4-turbo-preview',
      'DeepSeek': 'deepseek-chat',
      'HuggingFace': 'microsoft/DialoGPT-large',
      'Groq': 'mixtral-8x7b-32768'
    }
  }

  async sendMessage(messages, settings, onChunk) {
    const { model, apiKey, temperature, maxTokens } = settings
    
    if (!apiKey) {
      throw new Error('مفتاح API مطلوب')
    }

    try {
      if (model === 'Gentle AI') {
        return await this.sendToAnthropic(messages, settings, onChunk)
      } else if (model === 'DeepSeek' || model === 'Gentle R1') {
        return await this.sendToDeepSeek(messages, settings, onChunk)
      } else if (model === 'Gentle VIP') {
        return await this.sendToOpenAI(messages, settings, onChunk)
      } else if (model === 'HuggingFace') {
        return await this.sendToHuggingFace(messages, settings, onChunk)
      } else if (model === 'Groq') {
        return await this.sendToGroq(messages, settings, onChunk)
      }
    } catch (error) {
      console.error('AI Service Error:', error)
      throw error
    }
  }

  async sendToAnthropic(messages, settings, onChunk) {
    const { apiKey, temperature, maxTokens } = settings
    
    // Convert messages to Anthropic format
    const anthropicMessages = messages.map(msg => ({
      role: msg.role === 'user' ? 'user' : 'assistant',
      content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content)
    }))

    const response = await fetch(this.baseUrls['Gentle AI'], {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: this.modelMappings['Gentle AI'],
        messages: anthropicMessages,
        max_tokens: maxTokens || 5000,
        temperature: temperature || 0.7,
        stream: true
      })
    })

    if (!response.ok) {
      throw new Error(`Anthropic API Error: ${response.status}`)
    }

    return this.handleStreamResponse(response, onChunk, 'anthropic')
  }

  async sendToDeepSeek(messages, settings, onChunk) {
    const { apiKey, temperature, maxTokens, model } = settings
    
    const response = await fetch(this.baseUrls['DeepSeek'], {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: this.modelMappings[model],
        messages: messages.map(msg => ({
          role: msg.role,
          content: msg.content
        })),
        max_tokens: maxTokens || 5000,
        temperature: temperature || 0.7,
        stream: true
      })
    })

    if (!response.ok) {
      throw new Error(`DeepSeek API Error: ${response.status}`)
    }

    return this.handleStreamResponse(response, onChunk, 'openai')
  }

  async sendToOpenAI(messages, settings, onChunk) {
    const { apiKey, temperature, maxTokens } = settings
    
    const response = await fetch(this.baseUrls['Gentle VIP'], {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: this.modelMappings['Gentle VIP'],
        messages: messages.map(msg => ({
          role: msg.role,
          content: msg.content
        })),
        max_tokens: maxTokens || 5000,
        temperature: temperature || 0.7,
        stream: true
      })
    })

    if (!response.ok) {
      throw new Error(`OpenAI API Error: ${response.status}`)
    }

    return this.handleStreamResponse(response, onChunk, 'openai')
  }

  async sendToHuggingFace(messages, settings, onChunk) {
    const { apiKey, temperature } = settings
    
    // HuggingFace doesn't support streaming, so we'll simulate it
    const lastMessage = messages[messages.length - 1]
    
    const response = await fetch(this.baseUrls['HuggingFace'], {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        inputs: lastMessage.content,
        parameters: {
          temperature: temperature || 0.7,
          max_length: 200
        }
      })
    })

    if (!response.ok) {
      throw new Error(`HuggingFace API Error: ${response.status}`)
    }

    const data = await response.json()
    const responseText = data.generated_text || data[0]?.generated_text || 'عذراً، لم أتمكن من إنشاء رد مناسب.'
    
    // Simulate streaming
    for (let i = 0; i <= responseText.length; i++) {
      await new Promise(resolve => setTimeout(resolve, 30))
      onChunk(responseText.slice(0, i))
    }
    
    return responseText
  }

  async sendToGroq(messages, settings, onChunk) {
    const { apiKey, temperature, maxTokens } = settings
    
    const response = await fetch(this.baseUrls['Groq'], {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: this.modelMappings['Groq'],
        messages: messages.map(msg => ({
          role: msg.role,
          content: msg.content
        })),
        max_tokens: maxTokens || 5000,
        temperature: temperature || 0.7,
        stream: true
      })
    })

    if (!response.ok) {
      throw new Error(`Groq API Error: ${response.status}`)
    }

    return this.handleStreamResponse(response, onChunk, 'openai')
  }

  async handleStreamResponse(response, onChunk, format) {
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let fullContent = ''

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value, { stream: true })
        const lines = chunk.split('\n')

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6)
            
            if (data === '[DONE]') {
              break
            }

            try {
              const parsed = JSON.parse(data)
              let content = ''

              if (format === 'anthropic') {
                if (parsed.type === 'content_block_delta') {
                  content = parsed.delta?.text || ''
                }
              } else if (format === 'openai') {
                content = parsed.choices?.[0]?.delta?.content || ''
              }

              if (content) {
                fullContent += content
                onChunk(fullContent)
              }
            } catch (e) {
              // Skip parsing errors
              console.warn('Parse error:', e)
            }
          }
        }
      }
    } finally {
      reader.releaseLock()
    }

    return fullContent
  }

  // Simulate AI response for demo purposes
  async simulateResponse(messages, settings, onChunk) {
    const responses = [
      'مرحباً! أنا مساعد ذكي متقدم يمكنني مساعدتك في مختلف المهام.',
      'يمكنني الإجابة على أسئلتك، تحليل الصور، كتابة النصوص، والمساعدة في البرمجة.',
      'هل تريد أن أساعدك في شيء محدد اليوم؟',
      'أنا هنا لمساعدتك في أي وقت تحتاج فيه للدعم.',
      'يمكنني التحدث بالعربية والإنجليزية وعدة لغات أخرى.',
      'ما هو السؤال أو المهمة التي تريد مني المساعدة فيها؟'
    ]
    
    const randomResponse = responses[Math.floor(Math.random() * responses.length)]
    
    // Simulate typing effect
    for (let i = 0; i <= randomResponse.length; i++) {
      await new Promise(resolve => setTimeout(resolve, 50))
      onChunk(randomResponse.slice(0, i))
    }
    
    return randomResponse
  }
}

export default new AIService()
