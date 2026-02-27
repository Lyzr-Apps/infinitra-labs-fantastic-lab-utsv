'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { callAIAgent, uploadFiles, extractText } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import {
  FiSend, FiPaperclip, FiMic, FiSettings, FiPlus, FiSearch,
  FiX, FiFolder, FiChevronLeft, FiChevronRight,
  FiTrash2, FiCopy, FiCheck, FiLoader, FiMessageSquare,
  FiFileText, FiImage
} from 'react-icons/fi'
import LandingHero from './sections/LandingHero'
import VoiceOverlay from './sections/VoiceOverlay'

// ----- Constants -----
const CHAT_AGENT_ID = '69a1c0f8fd4a0d8eaf319012'
const DOC_AGENT_ID = '69a1c0f84e3230e93c822ee7'
const VOICE_AGENT_ID = '69a1c0f81ceead1a00d44c25'

const THEME_VARS: React.CSSProperties & Record<string, string> = {
  '--background': '225 45% 6%',
  '--foreground': '210 40% 95%',
  '--card': '225 50% 12%',
  '--card-foreground': '210 40% 95%',
  '--popover': '225 50% 15%',
  '--popover-foreground': '210 40% 95%',
  '--primary': '210 100% 65%',
  '--primary-foreground': '225 45% 8%',
  '--secondary': '225 40% 18%',
  '--secondary-foreground': '210 40% 95%',
  '--muted': '225 35% 20%',
  '--muted-foreground': '210 30% 60%',
  '--accent': '142 65% 45%',
  '--accent-foreground': '0 0% 100%',
  '--destructive': '0 65% 45%',
  '--destructive-foreground': '0 0% 100%',
  '--border': '225 35% 22%',
  '--input': '225 35% 25%',
  '--ring': '210 100% 65%',
  '--radius': '1rem',
}

const AI_MODES = ['Creative', 'Technical', 'Business', 'Research'] as const
type AIMode = typeof AI_MODES[number]

// ----- Types -----
interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: number
  fileInfo?: { name: string; type: string; size: number; assetId?: string }
  isAnalysis?: boolean
  summary?: string
  keyPoints?: string
}

interface Conversation {
  id: string
  title: string
  messages: Message[]
  timestamp: number
  workspace: string
  sessionId: string
}

// ----- Sample Data -----
function generateSampleConversations(): Conversation[] {
  const now = Date.now()
  return [
    {
      id: 'sample-1',
      title: 'React Performance Tips',
      messages: [
        { id: 's1-1', role: 'user', content: 'What are some React performance optimization techniques?', timestamp: now - 3600000 },
        { id: 's1-2', role: 'assistant', content: '## React Performance Optimization\n\nHere are key techniques to improve React performance:\n\n### 1. Memoization\n- Use `React.memo()` for functional components that render the same result given the same props\n- Use `useMemo()` for expensive computations\n- Use `useCallback()` to memoize event handlers\n\n### 2. Code Splitting\n- Use `React.lazy()` with `Suspense` for route-based splitting\n- Dynamic imports for heavy libraries\n\n### 3. Virtual Lists\n- Use libraries like `react-window` for long lists\n- Only render visible items\n\n### 4. State Management\n- Keep state as local as possible\n- Avoid unnecessary re-renders by lifting state carefully\n- Use `useReducer` for complex state logic\n\n### 5. Avoid Unnecessary Re-renders\n- Use stable references for objects and arrays\n- Avoid creating new objects in render\n- Use keys properly in lists', timestamp: now - 3500000 },
      ],
      timestamp: now - 3600000,
      workspace: 'Development',
      sessionId: 'sample-session-1',
    },
    {
      id: 'sample-2',
      title: 'Business Strategy Analysis',
      messages: [
        { id: 's2-1', role: 'user', content: 'Help me create a go-to-market strategy for a B2B SaaS product', timestamp: now - 7200000 },
        { id: 's2-2', role: 'assistant', content: '## Go-to-Market Strategy for B2B SaaS\n\n### Phase 1: Foundation (Month 1-2)\n- **Define ICP** (Ideal Customer Profile): Industry, company size, pain points\n- **Value proposition**: What unique problem does your product solve?\n- **Competitive analysis**: Map the landscape and find your differentiator\n\n### Phase 2: Validation (Month 2-3)\n- **Beta program**: Onboard 10-20 design partners\n- **Feedback loops**: Weekly user interviews\n- **Pricing model**: Test freemium vs. free trial vs. demo-only\n\n### Phase 3: Launch (Month 3-4)\n- **Content marketing**: Technical blog posts, case studies\n- **Outbound sales**: Target accounts from ICP\n- **Partnerships**: Integration partners and referral programs\n\n### Key Metrics to Track\n- CAC (Customer Acquisition Cost)\n- LTV (Lifetime Value)\n- Churn rate\n- Time to value\n- NPS score', timestamp: now - 7100000 },
      ],
      timestamp: now - 7200000,
      workspace: 'Strategy',
      sessionId: 'sample-session-2',
    },
    {
      id: 'sample-3',
      title: 'Document Analysis Results',
      messages: [
        { id: 's3-1', role: 'user', content: 'I uploaded a quarterly report for analysis', timestamp: now - 10800000 },
        { id: 's3-2', role: 'assistant', content: 'The document has been analyzed. Here are the findings:', timestamp: now - 10700000, isAnalysis: true, summary: 'Q4 2024 showed a 23% YoY revenue increase driven by enterprise expansion. Operating margins improved by 4 percentage points due to automation investments. The customer retention rate maintained at 94%, with NRR exceeding 120%.', keyPoints: '- Revenue grew 23% YoY to $12.4M\n- Enterprise segment accounts for 65% of total ARR\n- Operating margin improved from 18% to 22%\n- Customer acquisition cost decreased by 15%\n- Net Revenue Retention at 122%\n- Three new product features launched\n- Team expanded by 30 members across engineering and sales' },
      ],
      timestamp: now - 10800000,
      workspace: 'Reports',
      sessionId: 'sample-session-3',
    },
  ]
}

// ----- ErrorBoundary -----
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ----- Markdown Renderer -----
function formatInline(text: string) {
  // Handle `code` markers
  const codeParts = text.split(/`([^`]+)`/g)
  const withCode = codeParts.map((part, ci) =>
    ci % 2 === 1 ? (
      <code key={`c-${ci}`} className="px-1.5 py-0.5 rounded bg-muted text-sm font-mono">{part}</code>
    ) : part
  )

  // Process bold within non-code segments
  const result: React.ReactNode[] = []
  withCode.forEach((segment, si) => {
    if (typeof segment !== 'string') {
      result.push(segment)
      return
    }
    const boldParts = segment.split(/\*\*(.*?)\*\*/g)
    boldParts.forEach((bp, bi) => {
      if (bi % 2 === 1) {
        result.push(<strong key={`b-${si}-${bi}`} className="font-semibold">{bp}</strong>)
      } else if (bp) {
        result.push(bp)
      }
    })
  })
  return result
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1 text-foreground">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1 text-foreground">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2 text-foreground">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm leading-relaxed">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (line.startsWith('```')) return <div key={i} className="h-0" />
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ----- Helper: File Size -----
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

// ----- Helper: Time Ago -----
function timeAgo(ts: number): string {
  const diff = Date.now() - ts
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

// ----- Main Page -----
export default function Page() {
  // Navigation
  const [showLanding, setShowLanding] = useState(true)

  // Conversations
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConvId, setActiveConvId] = useState<string | null>(null)

  // UI state
  const [aiMode, setAiMode] = useState<AIMode>('Technical')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [showSettings, setShowSettings] = useState(false)
  const [showVoice, setShowVoice] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [sampleData, setSampleData] = useState(false)

  // Input state
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // File upload
  const [pendingFile, setPendingFile] = useState<{ file: File; assetId?: string; uploading: boolean } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Clipboard
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // Time display refresh
  const [, setTick] = useState(0)
  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 60000)
    return () => clearInterval(interval)
  }, [])

  // Sample data toggle
  useEffect(() => {
    if (sampleData) {
      setConversations(generateSampleConversations())
      const samples = generateSampleConversations()
      setActiveConvId(samples[0]?.id ?? null)
    } else {
      setConversations(prev => prev.filter(c => !c.id.startsWith('sample-')))
      setActiveConvId(prev => (prev?.startsWith('sample-') ? null : prev))
    }
  }, [sampleData])

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [conversations, activeConvId])

  // Active conversation
  const activeConversation = conversations.find(c => c.id === activeConvId) ?? null

  // Filtered conversations
  const filteredConversations = conversations.filter(c =>
    c.title.toLowerCase().includes(searchQuery.toLowerCase())
  )

  // Grouped by workspace
  const workspaces = Array.from(new Set(conversations.map(c => c.workspace).filter(Boolean)))

  // Create new conversation
  const createConversation = useCallback(() => {
    const newConv: Conversation = {
      id: `conv-${Date.now()}`,
      title: 'New Chat',
      messages: [],
      timestamp: Date.now(),
      workspace: 'General',
      sessionId: `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    }
    setConversations(prev => [newConv, ...prev])
    setActiveConvId(newConv.id)
    setInputValue('')
    setPendingFile(null)
  }, [])

  // Delete conversation
  const deleteConversation = useCallback((id: string) => {
    setConversations(prev => prev.filter(c => c.id !== id))
    if (activeConvId === id) {
      setActiveConvId(null)
    }
  }, [activeConvId])

  // Send message
  const sendMessage = useCallback(async () => {
    const trimmed = inputValue.trim()
    if (!trimmed && !pendingFile) return
    if (isLoading) return

    // Ensure we have an active conversation
    let convId = activeConvId
    let sessionId = activeConversation?.sessionId ?? ''
    if (!convId) {
      const newConv: Conversation = {
        id: `conv-${Date.now()}`,
        title: 'New Chat',
        messages: [],
        timestamp: Date.now(),
        workspace: 'General',
        sessionId: `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      }
      sessionId = newConv.sessionId
      setConversations(prev => [newConv, ...prev])
      convId = newConv.id
      setActiveConvId(convId)
    }

    const userMsg: Message = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content: trimmed || (pendingFile ? `Uploaded file: ${pendingFile.file.name}` : ''),
      timestamp: Date.now(),
      fileInfo: pendingFile ? {
        name: pendingFile.file.name,
        type: pendingFile.file.type,
        size: pendingFile.file.size,
        assetId: pendingFile.assetId,
      } : undefined,
    }

    // Add user message
    setConversations(prev => prev.map(c => {
      if (c.id !== convId) return c
      const updated = {
        ...c,
        messages: [...c.messages, userMsg],
        timestamp: Date.now(),
        title: c.messages.length === 0 ? (trimmed.slice(0, 40) || c.title) : c.title,
      }
      return updated
    }))

    setInputValue('')
    setIsLoading(true)

    try {
      // Construct message with mode prefix
      const modePrefix = `[${aiMode} Mode] `
      const messageToSend = modePrefix + (trimmed || 'Analyze the uploaded file')

      setActiveAgentId(CHAT_AGENT_ID)
      const result = await callAIAgent(messageToSend, CHAT_AGENT_ID, {
        session_id: sessionId,
        assets: pendingFile?.assetId ? [pendingFile.assetId] : undefined,
      })

      let responseText = ''
      if (result.success) {
        responseText = result.response?.result?.response || extractText(result.response)
      } else {
        responseText = result.error || 'I encountered an issue processing your request. Please try again.'
      }

      const aiMsg: Message = {
        id: `msg-${Date.now()}-ai`,
        role: 'assistant',
        content: responseText,
        timestamp: Date.now(),
      }

      setConversations(prev => prev.map(c => {
        if (c.id !== convId) return c
        return { ...c, messages: [...c.messages, aiMsg] }
      }))
    } catch {
      const errMsg: Message = {
        id: `msg-${Date.now()}-err`,
        role: 'assistant',
        content: 'An error occurred while communicating with the AI. Please try again.',
        timestamp: Date.now(),
      }
      setConversations(prev => prev.map(c => {
        if (c.id !== convId) return c
        return { ...c, messages: [...c.messages, errMsg] }
      }))
    } finally {
      setIsLoading(false)
      setActiveAgentId(null)
      setPendingFile(null)
    }
  }, [inputValue, pendingFile, isLoading, activeConvId, activeConversation, aiMode])

  // Handle file upload
  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setPendingFile({ file, uploading: true })

    try {
      const result = await uploadFiles(file)
      if (result.success && result.asset_ids.length > 0) {
        setPendingFile({ file, assetId: result.asset_ids[0], uploading: false })
      } else {
        setPendingFile({ file, uploading: false })
      }
    } catch {
      setPendingFile({ file, uploading: false })
    }

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [])

  // Analyze document
  const analyzeDocument = useCallback(async () => {
    if (!pendingFile?.assetId || !activeConvId) return

    const convId = activeConvId
    const sessionId = activeConversation?.sessionId ?? ''
    setIsLoading(true)
    setActiveAgentId(DOC_AGENT_ID)

    try {
      const result = await callAIAgent(
        'Analyze this document and provide a detailed summary with key points',
        DOC_AGENT_ID,
        { session_id: sessionId, assets: [pendingFile.assetId] }
      )

      let summary = ''
      let keyPoints = ''
      let responseText = ''

      if (result.success) {
        summary = result.response?.result?.summary || ''
        keyPoints = result.response?.result?.key_points || ''
        responseText = result.response?.result?.response || extractText(result.response)
      } else {
        responseText = result.error || 'Document analysis failed. Please try again.'
      }

      const analysisMsg: Message = {
        id: `msg-${Date.now()}-analysis`,
        role: 'assistant',
        content: responseText || summary || 'Analysis complete.',
        timestamp: Date.now(),
        isAnalysis: true,
        summary: summary,
        keyPoints: keyPoints,
      }

      setConversations(prev => prev.map(c => {
        if (c.id !== convId) return c
        return { ...c, messages: [...c.messages, analysisMsg] }
      }))
    } catch {
      const errMsg: Message = {
        id: `msg-${Date.now()}-err`,
        role: 'assistant',
        content: 'Failed to analyze the document. Please try again.',
        timestamp: Date.now(),
      }
      setConversations(prev => prev.map(c => {
        if (c.id !== convId) return c
        return { ...c, messages: [...c.messages, errMsg] }
      }))
    } finally {
      setIsLoading(false)
      setActiveAgentId(null)
      setPendingFile(null)
    }
  }, [pendingFile, activeConvId, activeConversation])

  // Copy to clipboard
  const copyToClipboard = useCallback((text: string, id: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2000)
    })
  }, [])

  // Handle textarea keydown
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }, [sendMessage])

  // Clear all conversations
  const clearConversations = useCallback(() => {
    setConversations([])
    setActiveConvId(null)
  }, [])

  // Get file icon
  const getFileIcon = (type: string) => {
    if (type.startsWith('image/')) return <FiImage className="w-4 h-4" />
    return <FiFileText className="w-4 h-4" />
  }

  // ===== RENDER =====

  if (showLanding) {
    return (
      <ErrorBoundary>
        <div style={THEME_VARS} className="min-h-screen bg-background text-foreground">
          <LandingHero onStartChatting={() => { setShowLanding(false); createConversation() }} />
        </div>
      </ErrorBoundary>
    )
  }

  return (
    <ErrorBoundary>
      <div style={THEME_VARS} className="h-screen bg-background text-foreground flex overflow-hidden">
        {/* ========== SIDEBAR ========== */}
        <aside className={cn(
          'flex flex-col border-r border-border transition-all duration-300 relative flex-shrink-0',
          sidebarOpen ? 'w-72' : 'w-0'
        )} style={{ background: 'hsl(225 50% 8%)' }}>
          {sidebarOpen && (
            <div className="flex flex-col h-full w-72">
              {/* Sidebar Header */}
              <div className="p-4 flex items-center justify-between border-b border-border/50">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm" style={{ background: 'linear-gradient(135deg, hsl(210 100% 65%), hsl(260 60% 55%))' }}>
                    I
                  </div>
                  <span className="font-semibold text-sm tracking-tight">Infinitra AI</span>
                </div>
                <button onClick={() => setSidebarOpen(false)} className="p-1.5 rounded-lg hover:bg-white/5 transition-colors text-muted-foreground">
                  <FiChevronLeft className="w-4 h-4" />
                </button>
              </div>

              {/* New Chat Button */}
              <div className="p-3">
                <Button onClick={createConversation} variant="outline" className="w-full justify-start gap-2 rounded-xl border-border/50 bg-white/5 hover:bg-white/10 text-foreground">
                  <FiPlus className="w-4 h-4" />
                  New Chat
                </Button>
              </div>

              {/* Search */}
              <div className="px-3 pb-2">
                <div className="relative">
                  <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Search conversations..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="pl-9 h-9 rounded-xl bg-white/5 border-border/30 text-sm"
                  />
                </div>
              </div>

              {/* Workspace folders */}
              <ScrollArea className="flex-1 px-3">
                <div className="space-y-4 pb-4">
                  {/* All conversations or grouped */}
                  {workspaces.length > 0 ? (
                    workspaces.map(ws => {
                      const wsConvs = filteredConversations.filter(c => c.workspace === ws)
                      if (wsConvs.length === 0) return null
                      return (
                        <div key={ws}>
                          <div className="flex items-center gap-1.5 px-2 py-1.5 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                            <FiFolder className="w-3 h-3" />
                            {ws}
                          </div>
                          <div className="space-y-0.5 mt-1">
                            {wsConvs.map(conv => (
                              <button
                                key={conv.id}
                                onClick={() => setActiveConvId(conv.id)}
                                className={cn(
                                  'w-full text-left px-3 py-2.5 rounded-xl text-sm transition-all duration-200 group flex items-start gap-2',
                                  activeConvId === conv.id
                                    ? 'bg-primary/15 text-foreground'
                                    : 'text-muted-foreground hover:bg-white/5 hover:text-foreground'
                                )}
                              >
                                <FiMessageSquare className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 opacity-60" />
                                <div className="flex-1 min-w-0">
                                  <div className="truncate font-medium text-xs">{conv.title}</div>
                                  <div className="text-[10px] opacity-50 mt-0.5">{timeAgo(conv.timestamp)}</div>
                                </div>
                                <button
                                  onClick={(e) => { e.stopPropagation(); deleteConversation(conv.id) }}
                                  className="opacity-0 group-hover:opacity-100 p-1 hover:bg-destructive/20 rounded transition-opacity"
                                >
                                  <FiTrash2 className="w-3 h-3 text-destructive" />
                                </button>
                              </button>
                            ))}
                          </div>
                        </div>
                      )
                    })
                  ) : (
                    filteredConversations.map(conv => (
                      <button
                        key={conv.id}
                        onClick={() => setActiveConvId(conv.id)}
                        className={cn(
                          'w-full text-left px-3 py-2.5 rounded-xl text-sm transition-all duration-200 group flex items-start gap-2',
                          activeConvId === conv.id
                            ? 'bg-primary/15 text-foreground'
                            : 'text-muted-foreground hover:bg-white/5 hover:text-foreground'
                        )}
                      >
                        <FiMessageSquare className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 opacity-60" />
                        <div className="flex-1 min-w-0">
                          <div className="truncate font-medium text-xs">{conv.title}</div>
                          <div className="text-[10px] opacity-50 mt-0.5">{timeAgo(conv.timestamp)}</div>
                        </div>
                        <button
                          onClick={(e) => { e.stopPropagation(); deleteConversation(conv.id) }}
                          className="opacity-0 group-hover:opacity-100 p-1 hover:bg-destructive/20 rounded transition-opacity"
                        >
                          <FiTrash2 className="w-3 h-3 text-destructive" />
                        </button>
                      </button>
                    ))
                  )}

                  {filteredConversations.length === 0 && (
                    <div className="text-center py-8 text-muted-foreground/50">
                      <FiMessageSquare className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p className="text-xs">No conversations yet</p>
                    </div>
                  )}
                </div>
              </ScrollArea>

              {/* Agent Status */}
              <div className="p-3 border-t border-border/30">
                <div className="px-2 py-2">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-medium mb-2">Agents</p>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs">
                      <div className={cn('w-1.5 h-1.5 rounded-full', activeAgentId === CHAT_AGENT_ID ? 'bg-green-400 animate-pulse' : 'bg-muted-foreground/30')} />
                      <span className="text-muted-foreground">Chat Agent</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <div className={cn('w-1.5 h-1.5 rounded-full', activeAgentId === DOC_AGENT_ID ? 'bg-green-400 animate-pulse' : 'bg-muted-foreground/30')} />
                      <span className="text-muted-foreground">Document Analyst</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <div className={cn('w-1.5 h-1.5 rounded-full', showVoice ? 'bg-green-400 animate-pulse' : 'bg-muted-foreground/30')} />
                      <span className="text-muted-foreground">Voice Assistant</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* ========== MAIN AREA ========== */}
        <main className="flex-1 flex flex-col min-w-0">
          {/* Top Bar */}
          <header className="flex items-center justify-between px-4 py-3 border-b border-border/50" style={{ background: 'hsl(225 50% 8%)' }}>
            <div className="flex items-center gap-3">
              {!sidebarOpen && (
                <button onClick={() => setSidebarOpen(true)} className="p-2 rounded-lg hover:bg-white/5 transition-colors text-muted-foreground">
                  <FiChevronRight className="w-4 h-4" />
                </button>
              )}
              {/* AI Mode pills */}
              <div className="flex items-center gap-1 p-1 rounded-xl" style={{ background: 'rgba(255,255,255,0.04)' }}>
                {AI_MODES.map(mode => (
                  <button
                    key={mode}
                    onClick={() => setAiMode(mode)}
                    className={cn(
                      'px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200',
                      aiMode === mode
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground hover:bg-white/5'
                    )}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Sample data toggle */}
              <div className="flex items-center gap-2 mr-2">
                <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
                <Switch
                  id="sample-toggle"
                  checked={sampleData}
                  onCheckedChange={setSampleData}
                />
              </div>
              <button onClick={() => setShowSettings(true)} className="p-2 rounded-lg hover:bg-white/5 transition-colors text-muted-foreground">
                <FiSettings className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Chat Area */}
          <div className="flex-1 overflow-y-auto" style={{ background: 'hsl(225 45% 6%)' }}>
            {activeConversation && activeConversation.messages.length > 0 ? (
              <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
                {activeConversation.messages.map(msg => (
                  <div key={msg.id} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                    <div className={cn(
                      'max-w-[85%] rounded-2xl px-5 py-3.5 relative group',
                      msg.role === 'user'
                        ? 'bg-primary text-primary-foreground'
                        : ''
                    )} style={msg.role === 'assistant' ? { background: 'rgba(17,24,54,0.65)', backdropFilter: 'blur(24px)', border: '1px solid rgba(255,255,255,0.08)' } : undefined}>
                      {/* File info */}
                      {msg.fileInfo && (
                        <div className="flex items-center gap-2 mb-2 px-3 py-2 rounded-lg" style={{ background: 'rgba(255,255,255,0.08)' }}>
                          {getFileIcon(msg.fileInfo.type)}
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium truncate">{msg.fileInfo.name}</p>
                            <p className="text-[10px] opacity-60">{formatFileSize(msg.fileInfo.size)}</p>
                          </div>
                          {msg.fileInfo.assetId && msg.role === 'user' && (
                            <Badge variant="outline" className="text-[10px] border-white/20">Uploaded</Badge>
                          )}
                        </div>
                      )}

                      {/* Analysis results */}
                      {msg.isAnalysis && (msg.summary || msg.keyPoints) && (
                        <div className="space-y-3 mb-3">
                          {msg.summary && (
                            <div className="rounded-xl p-3" style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.15)' }}>
                              <p className="text-[10px] uppercase tracking-wider font-medium mb-1.5" style={{ color: 'hsl(210 100% 65%)' }}>Summary</p>
                              <div className="text-sm leading-relaxed text-foreground">{renderMarkdown(msg.summary)}</div>
                            </div>
                          )}
                          {msg.keyPoints && (
                            <div className="rounded-xl p-3" style={{ background: 'rgba(34,197,94,0.06)', border: '1px solid rgba(34,197,94,0.12)' }}>
                              <p className="text-[10px] uppercase tracking-wider font-medium mb-1.5" style={{ color: 'hsl(142 65% 45%)' }}>Key Points</p>
                              <div className="text-sm leading-relaxed text-foreground">{renderMarkdown(msg.keyPoints)}</div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Message content */}
                      {msg.role === 'assistant' ? (
                        <div className="text-foreground">{renderMarkdown(msg.content)}</div>
                      ) : (
                        <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                      )}

                      {/* Copy button for AI messages */}
                      {msg.role === 'assistant' && (
                        <button
                          onClick={() => copyToClipboard(msg.content, msg.id)}
                          className="absolute -bottom-2 right-2 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity" style={{ background: 'rgba(255,255,255,0.06)' }}
                        >
                          {copiedId === msg.id ? <FiCheck className="w-3 h-3 text-green-400" /> : <FiCopy className="w-3 h-3 text-muted-foreground" />}
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {/* Loading indicator */}
                {isLoading && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl px-5 py-4" style={{ background: 'rgba(17,24,54,0.65)', backdropFilter: 'blur(24px)', border: '1px solid rgba(255,255,255,0.08)' }}>
                      <div className="flex items-center gap-2">
                        <div className="flex gap-1">
                          <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '0ms' }} />
                          <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '150ms' }} />
                          <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                        <span className="text-xs text-muted-foreground ml-1">
                          {activeAgentId === DOC_AGENT_ID ? 'Analyzing document...' : 'Infinitra is thinking...'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>
            ) : (
              /* Empty state */
              <div className="flex flex-col items-center justify-center h-full text-center px-6">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-6" style={{ background: 'linear-gradient(135deg, rgba(59,130,246,0.2), rgba(139,92,246,0.2))', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <FiMessageSquare className="w-7 h-7 text-primary" />
                </div>
                <h2 className="text-xl font-semibold text-foreground mb-2">Hello! I am Infinitra AI.</h2>
                <p className="text-sm text-muted-foreground max-w-md mb-1">How can I help you today?</p>
                <p className="text-xs text-muted-foreground/50 mb-8">
                  Type a message, upload a file for analysis, or start a voice conversation.
                </p>
                <div className="flex flex-wrap gap-2 justify-center max-w-lg">
                  {['Explain quantum computing', 'Write a business plan', 'Debug my React code', 'Analyze market trends'].map(suggestion => (
                    <button
                      key={suggestion}
                      onClick={() => {
                        setInputValue(suggestion)
                        textareaRef.current?.focus()
                      }}
                      className="px-4 py-2 rounded-xl text-xs text-muted-foreground hover:text-foreground transition-all duration-200" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Pending file card */}
          {pendingFile && (
            <div className="px-4 pt-3 pb-0 max-w-3xl mx-auto w-full">
              <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-border/50" style={{ background: 'rgba(17,24,54,0.5)' }}>
                {getFileIcon(pendingFile.file.type)}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate text-foreground">{pendingFile.file.name}</p>
                  <p className="text-[10px] text-muted-foreground">{formatFileSize(pendingFile.file.size)}</p>
                </div>
                {pendingFile.uploading ? (
                  <FiLoader className="w-4 h-4 text-primary animate-spin" />
                ) : pendingFile.assetId ? (
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-[10px] border-green-500/30 text-green-400">Ready</Badge>
                    <Button size="sm" variant="outline" onClick={analyzeDocument} className="text-xs rounded-lg h-7 border-primary/30 text-primary hover:bg-primary/10" disabled={isLoading}>
                      <FiFileText className="w-3 h-3 mr-1" />
                      Analyze
                    </Button>
                  </div>
                ) : (
                  <Badge variant="outline" className="text-[10px] border-yellow-500/30 text-yellow-400">Upload pending</Badge>
                )}
                <button onClick={() => setPendingFile(null)} className="p-1 rounded hover:bg-white/5 text-muted-foreground">
                  <FiX className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Input Bar */}
          <div className="p-4 border-t border-border/30" style={{ background: 'hsl(225 50% 8%)' }}>
            <div className="max-w-3xl mx-auto">
              <div className="flex items-end gap-2 rounded-2xl px-4 py-3" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                {/* File upload */}
                <button onClick={() => fileInputRef.current?.click()} className="p-2 rounded-lg hover:bg-white/5 transition-colors text-muted-foreground hover:text-foreground flex-shrink-0 mb-0.5" disabled={isLoading}>
                  <FiPaperclip className="w-4.5 h-4.5" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,.doc,.docx,.txt,.csv,.xlsx,.xls,.png,.jpg,.jpeg,.gif,.webp"
                  onChange={handleFileSelect}
                />

                {/* Textarea */}
                <textarea
                  ref={textareaRef}
                  value={inputValue}
                  onChange={e => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask Infinitra anything..."
                  rows={1}
                  className="flex-1 bg-transparent border-none outline-none text-sm text-foreground placeholder:text-muted-foreground/50 resize-none min-h-[24px] max-h-[120px] py-1"
                  style={{ fieldSizing: 'content' } as React.CSSProperties}
                  disabled={isLoading}
                />

                {/* Voice */}
                <button onClick={() => setShowVoice(true)} className="p-2 rounded-lg hover:bg-white/5 transition-colors text-muted-foreground hover:text-foreground flex-shrink-0 mb-0.5" disabled={isLoading}>
                  <FiMic className="w-4.5 h-4.5" />
                </button>

                {/* Send */}
                <Button
                  onClick={sendMessage}
                  disabled={isLoading || (!inputValue.trim() && !pendingFile)}
                  size="sm"
                  className="rounded-xl h-9 w-9 p-0 flex-shrink-0 mb-0.5"
                >
                  {isLoading ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiSend className="w-4 h-4" />}
                </Button>
              </div>

              <p className="text-[10px] text-center text-muted-foreground/40 mt-2">
                Infinitra AI by Infinitra Labs -- Free for Everyone
              </p>
            </div>
          </div>
        </main>

        {/* ========== VOICE OVERLAY ========== */}
        <VoiceOverlay
          open={showVoice}
          onClose={() => setShowVoice(false)}
          agentId={VOICE_AGENT_ID}
        />

        {/* ========== SETTINGS MODAL ========== */}
        <Dialog open={showSettings} onOpenChange={setShowSettings}>
          <DialogContent className="rounded-2xl border-border/50 max-w-md" style={{ background: 'hsl(225 50% 10%)' }}>
            <DialogHeader>
              <DialogTitle className="text-foreground">Settings</DialogTitle>
              <DialogDescription className="text-muted-foreground">Configure your Infinitra AI experience</DialogDescription>
            </DialogHeader>

            <div className="space-y-6 pt-2">
              {/* Current Mode */}
              <div>
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Current AI Mode</Label>
                <div className="mt-2 flex items-center gap-2">
                  <Badge className="rounded-lg">{aiMode}</Badge>
                  <span className="text-xs text-muted-foreground">Active mode for all conversations</span>
                </div>
              </div>

              <Separator className="bg-border/30" />

              {/* Clear History */}
              <div>
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Conversation History</Label>
                <p className="text-xs text-muted-foreground/60 mt-1 mb-3">
                  {conversations.length} conversation{conversations.length !== 1 ? 's' : ''} stored locally
                </p>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => { clearConversations(); setShowSettings(false) }}
                  className="rounded-xl"
                  disabled={conversations.length === 0}
                >
                  <FiTrash2 className="w-3.5 h-3.5 mr-1.5" />
                  Clear All Conversations
                </Button>
              </div>

              <Separator className="bg-border/30" />

              {/* About */}
              <div>
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">About</Label>
                <div className="mt-2 space-y-1">
                  <p className="text-sm text-foreground font-medium">Infinitra AI v1.0</p>
                  <p className="text-xs text-muted-foreground">Built by Infinitra Labs</p>
                  <p className="text-xs text-muted-foreground/50">Multimodal AI assistant with chat, document analysis, and voice interaction</p>
                </div>
              </div>

              {/* Agent Info */}
              <div>
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Active Agents</Label>
                <div className="mt-2 space-y-2">
                  <div className="flex items-center justify-between px-3 py-2 rounded-lg" style={{ background: 'rgba(255,255,255,0.03)' }}>
                    <div>
                      <p className="text-xs font-medium text-foreground">Chat Agent</p>
                      <p className="text-[10px] text-muted-foreground">Conversational AI with mode-based context</p>
                    </div>
                    <div className="w-2 h-2 rounded-full bg-green-400" />
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 rounded-lg" style={{ background: 'rgba(255,255,255,0.03)' }}>
                    <div>
                      <p className="text-xs font-medium text-foreground">Document Analyst</p>
                      <p className="text-[10px] text-muted-foreground">File analysis with summaries and key points</p>
                    </div>
                    <div className="w-2 h-2 rounded-full bg-green-400" />
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 rounded-lg" style={{ background: 'rgba(255,255,255,0.03)' }}>
                    <div>
                      <p className="text-xs font-medium text-foreground">Voice Assistant</p>
                      <p className="text-[10px] text-muted-foreground">Real-time voice conversation via WebSocket</p>
                    </div>
                    <div className="w-2 h-2 rounded-full bg-green-400" />
                  </div>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </ErrorBoundary>
  )
}
