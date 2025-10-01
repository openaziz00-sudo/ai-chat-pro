import React, { useState, useEffect } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { X, Download, Upload, MessageSquare, Calendar } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'

const SessionManager = ({ onLoadSession, onClose }) => {
  const [sessions, setSessions] = useState([])
  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    loadSessions()
  }, [])

  const loadSessions = () => {
    const saved = localStorage.getItem('chat_sessions')
    if (saved) {
      setSessions(JSON.parse(saved))
    }
  }

  const deleteSession = (sessionId) => {
    const updatedSessions = sessions.filter(s => s.id !== sessionId)
    localStorage.setItem('chat_sessions', JSON.stringify(updatedSessions))
    setSessions(updatedSessions)
    toast.success('تم حذف الجلسة')
  }

  const exportSession = (session, format = 'json') => {
    let blob, filename

    if (format === 'json') {
      blob = new Blob([JSON.stringify(session, null, 2)], { type: 'application/json' })
      filename = `session-${session.id}.json`
    } else {
      const markdown = session.messages.map(msg => 
        `### ${msg.role === 'user' ? '👤 المستخدم' : '🤖 المساعد'}\\n\\n${msg.content}\\n\\n---\\n`
      ).join('\\n')
      blob = new Blob([markdown], { type: 'text/markdown' })
      filename = `session-${session.id}.md`
    }

    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`تم تصدير الجلسة بصيغة ${format}`)
  }

  const importSessions = (event) => {
    const file = event.target.files[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const importedData = JSON.parse(e.target.result)
        
        if (Array.isArray(importedData)) {
          // Import multiple sessions
          const newSessions = [...sessions, ...importedData]
          localStorage.setItem('chat_sessions', JSON.stringify(newSessions))
          setSessions(newSessions)
          toast.success(`تم استيراد ${importedData.length} جلسة`)
        } else if (importedData.messages) {
          // Import single session
          const newSession = {
            ...importedData,
            id: Date.now().toString(),
            timestamp: new Date().toISOString()
          }
          const newSessions = [newSession, ...sessions]
          localStorage.setItem('chat_sessions', JSON.stringify(newSessions))
          setSessions(newSessions)
          toast.success('تم استيراد الجلسة')
        }
      } catch (error) {
        toast.error('فشل في استيراد الملف')
      }
    }
    reader.readAsText(file)
    event.target.value = ''
  }

  const filteredSessions = sessions.filter(session =>
    session.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    session.messages.some(msg => 
      msg.content.toLowerCase().includes(searchTerm.toLowerCase())
    )
  )

  const formatDate = (timestamp) => {
    return new Date(timestamp).toLocaleDateString('ar-SA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  return (
    <motion.div 
      initial={{ x: 300, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 300, opacity: 0 }}
      className="fixed top-16 right-4 bg-white dark:bg-gray-800 rounded-xl w-96 max-h-[80vh] shadow-2xl z-40 border dark:border-gray-700 overflow-hidden"
    >
      {/* Header */}
      <div className="p-4 border-b dark:border-gray-700 bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-lg dark:text-white">إدارة الجلسات</h3>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>
        
        {/* Search */}
        <input
          type="text"
          placeholder="البحث في الجلسات..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full px-3 py-2 border dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white text-sm"
        />
        
        {/* Actions */}
        <div className="flex gap-2 mt-3">
          <input
            type="file"
            accept=".json"
            onChange={importSessions}
            className="hidden"
            id="import-sessions"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => document.getElementById('import-sessions').click()}
            className="flex-1 text-xs"
          >
            <Upload className="w-4 h-4 mr-1" />
            استيراد
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const blob = new Blob([JSON.stringify(sessions, null, 2)], { type: 'application/json' })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url
              a.download = `all-sessions-${Date.now()}.json`
              a.click()
              URL.revokeObjectURL(url)
              toast.success('تم تصدير جميع الجلسات')
            }}
            className="flex-1 text-xs"
          >
            <Download className="w-4 h-4 mr-1" />
            تصدير الكل
          </Button>
        </div>
      </div>

      {/* Sessions List */}
      <div className="overflow-y-auto max-h-96">
        {filteredSessions.length === 0 ? (
          <div className="p-6 text-center">
            <MessageSquare className="w-12 h-12 mx-auto text-gray-400 mb-3" />
            <p className="text-gray-500 dark:text-gray-400">
              {searchTerm ? 'لا توجد نتائج للبحث' : 'لا توجد جلسات محفوظة'}
            </p>
          </div>
        ) : (
          <div className="p-2 space-y-2">
            <AnimatePresence>
              {filteredSessions.map((session, index) => (
                <motion.div
                  key={session.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Card className="p-3 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer group transition-all duration-200">
                    <div 
                      onClick={() => {
                        onLoadSession(session)
                        onClose()
                      }}
                      className="flex-1"
                    >
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="font-medium dark:text-white text-sm line-clamp-1">
                          {session.title}
                        </h4>
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation()
                              exportSession(session, 'json')
                            }}
                            className="p-1 h-6 w-6 text-blue-500 hover:bg-blue-500/20"
                          >
                            <Download className="w-3 h-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation()
                              deleteSession(session.id)
                            }}
                            className="p-1 h-6 w-6 text-red-500 hover:bg-red-500/20"
                          >
                            <X className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 mb-1">
                        <MessageSquare className="w-3 h-3" />
                        <span>{session.messages.length} رسالة</span>
                        <Calendar className="w-3 h-3 mr-2" />
                        <span>{formatDate(session.timestamp)}</span>
                      </div>
                      
                      {session.messages.length > 0 && (
                        <p className="text-xs text-gray-600 dark:text-gray-300 line-clamp-2">
                          {session.messages[session.messages.length - 1].content.slice(0, 100)}...
                        </p>
                      )}
                    </div>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </motion.div>
  )
}

export default SessionManager
