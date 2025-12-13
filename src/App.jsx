import { useState } from 'react'
import './App.css'

function App() {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  // Use a single API base URL from env, fallback to localhost
  const API_BASE = import.meta.env.VITE_API_BASE

  // Build a safe /chat URL from API_BASE (handles if API_BASE already includes /chat)
  const buildChatUrl = () => {
    const base = (API_BASE || '').trim()
    if (!base) return '/chat'
    // If API_BASE already ends with /chat (with optional trailing slash), use as-is
    if (/\/chat\/?$/i.test(base)) return base.replace(/\/$/, '')
    // Otherwise, append /chat (avoid double slashes)
    return `${base.replace(/\/$/, '')}/chat`
  }

  // Make a request with a real timeout via AbortController
  const callAPI = async (userMessage) => {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 10000) // 60s timeout for model inference
    const chatUrl = buildChatUrl()
    try {
      const response = await fetch(chatUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true'
        },
        body: JSON.stringify({
          message: userMessage  // FastAPI backend expects "message", not "question"
        }),
        signal: controller.signal
      })
      clearTimeout(timeoutId)

      if (!response.ok) {
        const err = new Error(`HTTP ${response.status}`)
        err.status = response.status
        err.urlTried = chatUrl
        throw err
      }

      const data = await response.json()
      return { data, apiUrl: API_BASE, urlTried: chatUrl }
    } catch (error) {
      clearTimeout(timeoutId)
      error.urlTried = error.urlTried || chatUrl
      throw error
    }
  }

  const handleSend = async () => {
    if (input.trim() && !isLoading) {
      const userMessage = input.trim()
      setMessages([...messages, { text: userMessage, sender: 'user' }])
      setInput('')
      setIsLoading(true)
      
      try {
        const { data, apiUrl } = await callAPI(userMessage)
        
        // 1. Get the answer text
        const normalizedAnswer = data.response ?? data.answer ?? 'No answer returned.'
        
        // 2. Get the sources array (Don't turn it into a string here!)
        const sourcesList = data.sources && data.sources.length > 0 ? data.sources : []

        setMessages(prev => [...prev, { 
          text: normalizedAnswer, 
          sources: sourcesList, // <--- Store the array directly
          sender: 'bot',
          timestamp: data.timestamp || new Date().toISOString(),
          confidence: data.confidence || 'high',
          apiEndpoint: apiUrl
        }])
      } catch (error) {
        // ... (Error handling stays the same) ...
        console.error('API call failed:', error)
        setMessages(prev => [...prev, { 
          text: `Sorry, I couldn't connect to the backend server...`,
          sender: 'bot',
          isError: true
        }])
      } finally {
        setIsLoading(false)
      }
    }
  }

  return (
    <div className="App">
      <div className="chatbot-container">
        <div className="header">
          <img src="/znphi.jpeg" alt="ZNPHI Logo" className="logo" />
          <div className="header-text">
            <h1>ZNPHI Measles Chatbot</h1>
            <div className="subtitle">AI-Powered IDSR & Measles Detection Assistant</div>
          </div>
        </div>
        <div className="messages">
          {messages.length === 0 && (
            <div className="welcome-message">
              <h2>👋 Welcome!</h2>
              <p>Ask me anything about IDSR and Measles Detection Guidelines.</p>
              <div className="example-questions">
                <strong>Try asking:</strong>
                <ul>
                  <li>What is the standard case definition for measles?</li>
                  <li>How should serum samples be stored?</li>
                  <li>What is the Alert Threshold for measles?</li>
                </ul>
              </div>
            </div>
          )}
          {messages.map((msg, index) => (
            <div key={index} className={`message ${msg.sender} ${msg.isError ? 'error' : ''}`}>
              {msg.text}

              {/* Sources Section - Only renders if 'sources' was saved in state! */}
    {msg.sources && msg.sources.length > 0 && (
        <div className="sources-container">
            <div className="sources-title">📚 Sources:</div>
            <ol className="sources-list">
                {msg.sources.map((source, idx) => (
                    <li key={idx}>{source}</li>
                ))}
            </ol>
        </div>
    )}
              {msg.confidence && (
                <span className="confidence">{msg.confidence} confidence</span>
              )}
            </div>
          ))}
          {isLoading && (
            <div className="message bot loading">
              <span className="typing-indicator">
                <span></span>
                <span></span>
                <span></span>
              </span>
            </div>
          )}
        </div>
        <div className="input-area">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ask about IDSR or Measles Detection..."
            disabled={isLoading}
          />
          <button onClick={handleSend} disabled={isLoading}>
            {isLoading ? 'Thinking...' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default App
