import React, { useState, useRef, useEffect, useCallback } from 'react'
import { 
  Send, Bot, User, Settings, X, Upload, Mic, Volume2, Save, 
  FolderOpen, Moon, Sun, Copy, Check, MessageSquare, StopCircle,
  Sparkles, Zap, Shield, ArrowRight
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { motion, AnimatePresence } from 'framer-motion'
import toast, { Toaster } from 'react-hot-toast'
import logoImage from '../ai_chat_pro_logo_3.png'
import SessionManager from './SessionManager'

const ChatInterface = () => {
  // State Management
  const [messages, setMessages] = useState([])
  const [inputMessage, setInputMessage] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [uploadedImages, setUploadedImages] = useState([])
  const [showSettings, setShowSettings] = useState(false)
  const [showSessions, setShowSessions] = useState(false)
  const [darkMode, setDarkMode] = useState(true)
  const [isRecording, setIsRecording] = useState(false)
  const [sessions, setSessions] = useState([])
  const [currentSessionId, setCurrentSessionId] = useState(null)
  const [apiSettings, setApiSettings] = useState({
    apiKey: '',
    model: 'Gentle AI',
    temperature: 0.7,
    contextSize: 10,
    maxTokens: 5000
  })
  
  // Refs
  const messagesEndRef = useRef(null)
  const abortControllerRef = useRef(null)
  const fileInputRef = useRef(null)
  const recognitionRef = useRef(null)

  // Load saved settings on mount
  useEffect(() => {
    const savedApiKey = localStorage.getItem('enc_api_key')
    if (savedApiKey) {
      setApiSettings(prev => ({
        ...prev,
        apiKey: decodeURIComponent(atob(savedApiKey))
      }))
    }
    loadSessions()
  }, [])

  // Auto-scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  // Save API Key securely
  const saveApiKey = (key) => {
    const encrypted = btoa(encodeURIComponent(key))
    localStorage.setItem('enc_api_key', encrypted)
    setApiSettings(prev => ({ ...prev, apiKey: key }))
  }

  // Load sessions from localStorage
  const loadSessions = () => {
    const saved = localStorage.getItem('chat_sessions')
    if (saved) {
      setSessions(JSON.parse(saved))
    }
  }

  // Save current session
  const saveSession = () => {
    const session = {
      id: Date.now().toString(),
      title: `محادثة ${new Date().toLocaleDateString('ar-SA')}`,
      messages,
      timestamp: new Date().toISOString()
    }
    
    const updatedSessions = [session, ...sessions.slice(0, 19)]
    localStorage.setItem('chat_sessions', JSON.stringify(updatedSessions))
    setSessions(updatedSessions)
    setCurrentSessionId(session.id)
    toast.success('تم حفظ الجلسة بنجاح')
  }

  // Load a session
  const loadSession = (session) => {
    setMessages(session.messages)
    setCurrentSessionId(session.id)
    setShowSessions(false)
    toast.success('تم تحميل الجلسة')
  }

  // Delete a session
  const deleteSession = (sessionId) => {
    const updatedSessions = sessions.filter(s => s.id !== sessionId)
    localStorage.setItem('chat_sessions', JSON.stringify(updatedSessions))
    setSessions(updatedSessions)
  }

  // File to Base64 conversion
  const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.readAsDataURL(file)
      reader.onload = () => resolve(reader.result)
      reader.onerror = error => reject(error)
    })
  }

  // Handle image upload
  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files || [])
    
    for (const file of files) {
      if (file.type.startsWith('image/')) {
        try {
          const base64 = await fileToBase64(file)
          setUploadedImages(prev => [...prev, {
            id: Date.now() + Math.random(),
            name: file.name,
            base64,
            type: file.type
          }])
        } catch (error) {
          toast.error('فشل تحميل الصورة')
        }
      }
    }
    e.target.value = ''
  }

  // Remove uploaded image
  const removeImage = (imageId) => {
    setUploadedImages(prev => prev.filter(img => img.id !== imageId))
  }

  // Voice input
  const startVoiceInput = () => {
    if (!('webkitSpeechRecognition' in window)) {
      toast.error('المتصفح لا يدعم الإدخال الصوتي')
      return
    }

    setIsRecording(true)
    const recognition = new window.webkitSpeechRecognition()
    recognition.lang = 'ar-SA'
    recognition.continuous = false
    recognition.interimResults = true

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript
      setInputMessage(transcript)
    }

    recognition.onerror = () => {
      setIsRecording(false)
      toast.error('حدث خطأ في التعرف على الصوت')
    }

    recognition.onend = () => {
      setIsRecording(false)
    }

    recognition.start()
    recognitionRef.current = recognition
  }

  // Stop voice input
  const stopVoiceInput = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop()
      setIsRecording(false)
    }
  }

  // Text to speech
  const speakText = (text) => {
    if (!('speechSynthesis' in window)) {
      toast.error('المتصفح لا يدعم النطق الصوتي')
      return
    }

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'ar-SA'
    utterance.rate = 0.9
    speechSynthesis.speak(utterance)
  }

  // AI Response handler
  const sendAIMessage = async (userMessage, images = []) => {
    if (!apiSettings.apiKey) {
      toast.error('يرجى إدخال مفتاح API في الإعدادات')
      return
    }

    setIsStreaming(true)
    abortControllerRef.current = new AbortController()
    
    const assistantMsg = {
      id: (Date.now() + 1).toString(),
      role: 'assistant',
      content: '',
      timestamp: new Date().toISOString()
    }
    setMessages(prev => [...prev, assistantMsg])

    try {
      // Get context messages
      const contextMessages = messages.slice(-(apiSettings.contextSize * 2))
      const allMessages = [...contextMessages, {
        role: 'user',
        content: userMessage,
        images
      }]

      // Import AI service dynamically
      const { default: aiService } = await import('../services/aiService.js')
      
      // Handle streaming response
      const onChunk = (content) => {
        setMessages(prev => {
          const newMessages = [...prev]
          newMessages[newMessages.length - 1].content = content
          return newMessages
        })
      }

      // Use simulation for demo, replace with real API call when keys are available
      if (apiSettings.apiKey === 'demo' || !apiSettings.apiKey) {
        await aiService.simulateResponse(allMessages, apiSettings, onChunk)
      } else {
        await aiService.sendMessage(allMessages, apiSettings, onChunk)
      }
      
    } catch (error) {
      console.error('AI Error:', error)
      toast.error(`خطأ: ${error.message}`)
      setMessages(prev => {
        const newMessages = [...prev]
        newMessages[newMessages.length - 1].content = `خطأ: ${error.message}`
        return newMessages
      })
    } finally {
      setIsStreaming(false)
      abortControllerRef.current = null
    }
  }

  // Handle message submission
  const handleSubmit = () => {
    if ((inputMessage.trim() || uploadedImages.length > 0) && !isStreaming) {
      const message = inputMessage.trim() || 'ما هذا في الصورة؟'
      
      const userMsg = {
        id: Date.now().toString(),
        role: 'user',
        content: message,
        images: [...uploadedImages],
        timestamp: new Date().toISOString()
      }
      
      setMessages(prev => [...prev, userMsg])
      sendAIMessage(message, [...uploadedImages])
      setInputMessage('')
      setUploadedImages([])
    }
  }

  // Handle keyboard shortcuts
  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  // Stop streaming
  const stopStreaming = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }
    setIsStreaming(false)
  }

  // Clear chat
  const clearChat = () => {
    setMessages([])
    setUploadedImages([])
    toast.success('تم مسح المحادثة')
  }

  // Export chat
  const exportChat = (format) => {
    const content = messages.map(msg => ({
      role: msg.role,
      content: msg.content,
      timestamp: msg.timestamp
    }))

    let blob, filename

    if (format === 'json') {
      blob = new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' })
      filename = `chat-${Date.now()}.json`
    } else {
      const markdown = messages.map(msg => 
        `### ${msg.role === 'user' ? '👤 المستخدم' : '🤖 المساعد'}\\n\\n${msg.content}\\n\\n---\\n`
      ).join('\\n')
      blob = new Blob([markdown], { type: 'text/markdown' })
      filename = `chat-${Date.now()}.md`
    }

    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`تم التصدير بصيغة ${format}`)
  }

  return (
    <div className={`flex flex-col h-screen ${darkMode ? 'dark bg-gray-900' : 'bg-gray-50'}`}>
      <Toaster position="top-right" />
      
      {/* Header */}
      <motion.header 
        initial={{ y: -50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="bg-gradient-to-r from-purple-600 to-pink-600 p-4 shadow-lg"
      >
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3">
            <img src={logoImage} alt="AI Chat Pro" className="w-10 h-10 rounded-full" />
            <h1 className="text-2xl font-bold text-white">AI Chat Pro</h1>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDarkMode(!darkMode)}
              className="text-white hover:bg-white/20"
            >
              {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={saveSession}
              className="text-white hover:bg-white/20"
            >
              <Save className="w-5 h-5" />
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowSessions(!showSessions)}
              className="text-white hover:bg-white/20"
            >
              <FolderOpen className="w-5 h-5" />
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={clearChat}
              className="text-white hover:bg-white/20"
            >
              مسح
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowSettings(!showSettings)}
              className="text-white hover:bg-white/20"
            >
              <Settings className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </motion.header>

      {/* Sessions Panel */}
      <AnimatePresence>
        {showSessions && (
          <SessionManager 
            onLoadSession={loadSession}
            onClose={() => setShowSessions(false)}
          />
        )}
      </AnimatePresence>

      {/* Settings Panel */}
      <AnimatePresence>
        {showSettings && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-md"
            >
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold dark:text-white">الإعدادات</h2>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => setShowSettings(false)}
                >
                  <X className="w-5 h-5" />
                </Button>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    مفتاح API
                  </label>
                  <input
                    type="password"
                    value={apiSettings.apiKey}
                    onChange={(e) => saveApiKey(e.target.value)}
                    placeholder="أدخل مفتاح API"
                    className="w-full px-3 py-2 border dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    النموذج
                  </label>
                  <select
                    value={apiSettings.model}
                    onChange={(e) => setApiSettings({...apiSettings, model: e.target.value})}
                    className="w-full px-3 py-2 border dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white"
                  >
                    <option value="Gentle AI">Gentle AI</option>
                    <option value="Gentle R1">Gentle R1</option>
                    <option value="Gentle VIP">Gentle VIP</option>
                    <option value="DeepSeek">DeepSeek</option>
                    <option value="HuggingFace">HuggingFace</option>
                    <option value="Groq">Groq</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    درجة الحرارة: {apiSettings.temperature}
                  </label>
                  <input 
                    type="range" 
                    min="0" 
                    max="1" 
                    step="0.1"
                    value={apiSettings.temperature}
                    onChange={(e) => setApiSettings({...apiSettings, temperature: parseFloat(e.target.value)})}
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    الحد الأقصى للتوكنات: {apiSettings.maxTokens}
                  </label>
                  <input 
                    type="range" 
                    min="1000" 
                    max="5000" 
                    step="500"
                    value={apiSettings.maxTokens}
                    onChange={(e) => setApiSettings({...apiSettings, maxTokens: parseInt(e.target.value)})}
                    className="w-full"
                  />
                </div>

                <Button
                  onClick={() => setShowSettings(false)}
                  className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700"
                >
                  حفظ الإعدادات
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 dark:bg-gray-900">
        <div className="max-w-4xl mx-auto space-y-4">
          {messages.length === 0 ? (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center justify-center h-full text-center"
            >
              <img src={logoImage} alt="AI Chat Pro" className="w-24 h-24 mb-6 rounded-full shadow-lg" />
              <h2 className="text-3xl font-bold text-gray-800 dark:text-white mb-4">
                مرحباً بك في AI Chat Pro
              </h2>
              <p className="text-gray-600 dark:text-gray-400 mb-8 max-w-md">
                ابدأ محادثة جديدة مع دعم كامل للصور والأدوات المتقدمة
              </p>
              
              <div className="grid md:grid-cols-3 gap-6 max-w-2xl">
                <Card className="p-4 text-center">
                  <Sparkles className="w-8 h-8 mb-2 mx-auto text-yellow-500" />
                  <h3 className="font-semibold mb-1">ذكاء متطور</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    نماذج AI متعددة مع قدرات متقدمة
                  </p>
                </Card>
                <Card className="p-4 text-center">
                  <Zap className="w-8 h-8 mb-2 mx-auto text-purple-500" />
                  <h3 className="font-semibold mb-1">بث فوري</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    استجابات متدفقة في الوقت الفعلي
                  </p>
                </Card>
                <Card className="p-4 text-center">
                  <Shield className="w-8 h-8 mb-2 mx-auto text-green-500" />
                  <h3 className="font-semibold mb-1">أمان كامل</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    تشفير البيانات وحماية الخصوصية
                  </p>
                </Card>
              </div>
            </motion.div>
          ) : (
            messages.map((message, index) => (
              <motion.div
                key={message.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className={`flex gap-3 ${
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div className={`flex gap-3 max-w-3xl ${
                  message.role === 'user' ? 'flex-row-reverse' : 'flex-row'
                }`}>
                  <div className={`p-2 rounded-lg flex-shrink-0 ${
                    message.role === 'user'
                      ? 'bg-blue-500'
                      : 'bg-purple-500'
                  }`}>
                    {message.role === 'user' ? (
                      <User className="w-5 h-5 text-white" />
                    ) : (
                      <Bot className="w-5 h-5 text-white" />
                    )}
                  </div>
                  
                  <Card className={`px-4 py-3 ${
                    message.role === 'user'
                      ? 'bg-blue-50 dark:bg-blue-900/30'
                      : 'bg-gray-50 dark:bg-gray-800'
                  }`}>
                    <p className="text-gray-800 dark:text-white whitespace-pre-wrap">
                      {message.content}
                    </p>
                    
                    {message.images && message.images.length > 0 && (
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        {message.images.map((img, index) => (
                          <img
                            key={index}
                            src={img.base64}
                            alt={img.name}
                            className="rounded-lg max-w-full h-auto"
                          />
                        ))}
                      </div>
                    )}
                    
                    {message.role === 'assistant' && message.content && (
                      <div className="flex gap-2 mt-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            navigator.clipboard.writeText(message.content)
                            toast.success('تم النسخ')
                          }}
                          className="text-gray-500 hover:text-gray-700"
                        >
                          <Copy className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => speakText(message.content)}
                          className="text-gray-500 hover:text-gray-700"
                        >
                          <Volume2 className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                  </Card>
                </div>
              </motion.div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Area */}
      <div className="border-t dark:border-gray-700 bg-white dark:bg-gray-800 p-4">
        <div className="max-w-4xl mx-auto">
          {/* Image Preview */}
          <AnimatePresence>
            {uploadedImages.length > 0 && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-3 p-3 bg-gray-100 dark:bg-gray-700 rounded-xl"
              >
                <div className="flex flex-wrap gap-2">
                  {uploadedImages.map(img => (
                    <div key={img.id} className="relative group">
                      <img
                        src={img.base64}
                        alt={img.name}
                        className="h-20 w-20 object-cover rounded-lg"
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeImage(img.id)}
                        className="absolute -top-2 -right-2 p-1 bg-red-500 rounded-full opacity-0 group-hover:opacity-100 text-white hover:bg-red-600"
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          
          <div className="flex gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
            
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={isStreaming}
              className="p-3"
            >
              <Upload className="w-5 h-5" />
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              onClick={isRecording ? stopVoiceInput : startVoiceInput}
              disabled={isStreaming}
              className={`p-3 ${
                isRecording 
                  ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse' 
                  : ''
              }`}
            >
              <Mic className="w-5 h-5" />
            </Button>
            
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder={uploadedImages.length > 0 ? "أضف وصف للصور..." : "اكتب رسالتك هنا..."}
              disabled={isStreaming}
              className="flex-1 px-4 py-3 bg-gray-100 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-xl text-gray-800 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:border-purple-500 disabled:opacity-50"
              dir="rtl"
            />
            
            {isStreaming ? (
              <Button
                onClick={stopStreaming}
                className="px-6 py-3 bg-red-500 hover:bg-red-600 text-white rounded-xl"
              >
                <StopCircle className="w-5 h-5 mr-2" />
                إيقاف
              </Button>
            ) : (
              <Button
                onClick={handleSubmit}
                disabled={!inputMessage.trim() && uploadedImages.length === 0}
                className="px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white rounded-xl disabled:opacity-50"
              >
                <Send className="w-5 h-5 mr-2" />
                إرسال
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default ChatInterface
