import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import type { FormEvent } from 'react'
import remarkGfm from 'remark-gfm'
import clsx from 'clsx'
import technicalSupportAvatar from './assets/technical-support.png'
import {
  Check,
  Copy,
  ChevronDown,
  Image,
  LibraryBig,
  LoaderCircle,
  MessageSquareText,
  Mic,
  MicOff,
  Pause,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Send,
  Search,
  Settings2,
  Sparkles,
  MoonStar,
  SunMedium,
  Volume2,
  Square,
  Trash2,
  Zap,
} from 'lucide-react'

type ChatRole = 'user' | 'assistant'

type ChatMessage = {
  id: string
  role: ChatRole
  content: string
  createdAt: number
  status?: 'sending' | 'error'
  animate?: boolean
  persistInContext?: boolean
  attachments?: MessageAttachment[]
  media?: MessageMedia[]
}

type MessageAttachment = {
  id: string
  kind: 'image'
  name: string
  mimeType: string
  dataUrl: string
}

type MessageMedia = {
  kind: 'image'
  url: string
}

type ComposerAttachment = MessageAttachment & {
  file: File
}

type SettingsState = {
  apiKey: string
  baseUrl: string
  model: string
}

type AssistantMode = 'chat' | 'analyze-image' | 'generate-image'
type ThemeMode = 'dark' | 'light'

type Conversation = {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  messages: ChatMessage[]
}

const STORAGE_KEY = 'openrouter-chat-settings'
const THEME_STORAGE_KEY = 'hela-bot-theme'
const HISTORY_STORAGE_KEY = 'hela-bot-conversations'
const ACTIVE_CONVERSATION_STORAGE_KEY = 'hela-bot-active-conversation'
const DEFAULT_BASE_URL =
  import.meta.env.VITE_OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1/chat/completions'
const DEFAULT_MODEL = 'nvidia/nemotron-3-super-120b-a12b:free'
const MODEL_OPTIONS = [
  { value: 'nvidia/nemotron-3-super-120b-a12b:free', label: 'NVIDIA Nemotron 3 Super 120B' },
  { value: 'tencent/hy3-preview:free', label: 'Tencent Hunyuan / Hy3 Preview' },
  { value: 'inclusionai/ling-2.6-1t:free', label: 'InclusionAI Ling 2.6 1T' },
  { value: 'minimax/minimax-m2.5:free', label: 'MiniMax M2.5' },
  { value: 'openai/gpt-oss-120b:free', label: 'OpenAI GPT OSS 120B' },
  { value: 'nvidia/nemotron-3-nano-30b-a3b:free', label: 'NVIDIA Nemotron 3 Nano 30B' },
  { value: 'nvidia/nemotron-nano-12b-v2-vl:free', label: 'NVIDIA Nemotron Nano 12B V2 VL' },
  { value: 'google/gemma-4-31b-it:free', label: 'Google Gemma 4 31B IT' },
  { value: 'google/gemma-4-26b-a4b-it:free', label: 'Google Gemma 4 26B A4B IT' },
  { value: 'bytedance-seed/seedream-4.5', label: 'ByteDance Seedream 4.5' },
  { value: 'sourceful/riverflow-v2-fast', label: 'Sourceful Riverflow v2 Fast' },
  { value: 'google/lyria-3-clip-preview', label: 'Google Lyria 3 Clip Preview' },
  { value: 'google/lyria-3-pro-preview', label: 'Google Lyria 3 Pro Preview' },
  { value: 'qwen/qwen3-next-80b-a3b-instruct:free', label: 'Qwen3 Next 80B' },
  { value: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B Instruct' },
  { value: 'meta-llama/llama-3.2-3b-instruct:free', label: 'Llama 3.2 3B Instruct' },
  { value: 'sourceful/riverflow-v2-fast-preview', label: 'Sourceful Riverflow v2 Fast Preview (Image)' },
] as const
const WELCOME_MESSAGE_ID = 'welcome'
const SYSTEM_PROMPT =
  'You are a polished, concise, and friendly AI assistant. Keep answers helpful, structured, and markdown-friendly. Use code blocks, lists, and tables when they improve clarity. If the user includes images, analyze them carefully and describe what you can see. If the user asks for image generation, provide the most useful response your model can produce, and if you can reference image output, do so.'

const markdownComponents: Components = {
  a({ children, ...props }: any) {
    return (
      <a target="_blank" rel="noreferrer noopener" {...props}>
        {children}
      </a>
    )
  },
  p({ children, ...props }: any) {
    return <p {...props}>{children}</p>
  },
  ul({ children, ...props }: any) {
    return <ul {...props}>{children}</ul>
  },
  ol({ children, ...props }: any) {
    return <ol {...props}>{children}</ol>
  },
  li({ children, ...props }: any) {
    return <li {...props}>{children}</li>
  },
  blockquote({ children, ...props }: any) {
    return <blockquote {...props}>{children}</blockquote>
  },
  h1({ children, ...props }: any) {
    return <h1 {...props}>{children}</h1>
  },
  h2({ children, ...props }: any) {
    return <h2 {...props}>{children}</h2>
  },
  h3({ children, ...props }: any) {
    return <h3 {...props}>{children}</h3>
  },
  code({ inline, children, className, ...props }: any) {
    if (inline) {
      return (
        <code className={clsx(className)} {...props}>
          {children}
        </code>
      )
    }

    return (
      <code className={clsx(className)} {...props}>
        {children}
      </code>
    )
  },
  pre({ children, ...props }: any) {
    return <CodeBlock {...props}>{children}</CodeBlock>
  },
  table({ children, ...props }: any) {
    return <table {...props}>{children}</table>
  },
  th({ children, ...props }: any) {
    return <th {...props}>{children}</th>
  },
  td({ children, ...props }: any) {
    return <td {...props}>{children}</td>
  },
}

function getNodeText(children: ReactNode): string {
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children)
  }

  if (Array.isArray(children)) {
    return children.map((child) => getNodeText(child)).join('')
  }

  if (children && typeof children === 'object' && 'props' in children) {
    return getNodeText((children as { props?: { children?: ReactNode } }).props?.children)
  }

  return ''
}

function CodeBlock({ children, ...props }: { children?: ReactNode }) {
  const [copied, setCopied] = useState(false)
  const codeText = getNodeText(children).trimEnd()

  return (
    <div className="group relative my-4 overflow-hidden rounded-2xl border border-slate-200/10 bg-slate-950/95">
      <button
        type="button"
        onClick={async () => {
          if (!codeText) {
            return
          }

          try {
            await navigator.clipboard.writeText(codeText)
            setCopied(true)
            window.setTimeout(() => setCopied(false), 1400)
          } catch {
            setCopied(false)
          }
        }}
        className="absolute right-3 top-3 z-10 inline-flex items-center gap-2 rounded-full border border-slate-200/10 bg-white/6 px-3 py-1.5 text-xs font-medium text-slate-200 opacity-0 shadow-lg transition hover:bg-white/12 group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? 'Copied' : 'Copy code'}
      </button>

      <pre
        {...props}
        className="overflow-x-auto px-4 py-4 pr-24 text-sm leading-6 text-slate-100"
      >
        {children}
      </pre>
    </div>
  )
}

function getInitialMessages(): ChatMessage[] {
  return [
    {
      id: WELCOME_MESSAGE_ID,
      role: 'assistant',
      content:
        'I am ready to help. Connect your OpenRouter API key in settings, then ask me anything. I can explain code, draft ideas, summarize documents, or generate structured output in markdown.',
      createdAt: Date.now(),
      persistInContext: false,
    },
  ]
}

function createDefaultConversation(): Conversation {
  const now = Date.now()

  return {
    id: createId('conversation'),
    title: 'New chat',
    createdAt: now,
    updatedAt: now,
    messages: getInitialMessages(),
  }
}

function loadSettings(): SettingsState {
  const fallback: SettingsState = {
    apiKey: import.meta.env.VITE_OPENROUTER_API_KEY ?? '',
    baseUrl: DEFAULT_BASE_URL,
    model: DEFAULT_MODEL,
  }

  if (typeof window === 'undefined') {
    return fallback
  }

  const stored = window.localStorage.getItem(STORAGE_KEY)
  if (!stored) {
    return fallback
  }

  try {
    const parsed = JSON.parse(stored) as Partial<SettingsState>
    return {
      apiKey: parsed.apiKey ?? '',
      baseUrl: parsed.baseUrl ?? DEFAULT_BASE_URL,
      model: parsed.model ?? DEFAULT_MODEL,
    }
  } catch {
    return fallback
  }
}

function loadTheme(): ThemeMode {
  if (typeof window === 'undefined') {
    return 'dark'
  }

  const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
  if (stored === 'dark' || stored === 'light') {
    return stored
  }

  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

function saveTheme(theme: ThemeMode) {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(THEME_STORAGE_KEY, theme)
}

function saveSettings(settings: SettingsState) {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
}

function loadConversations(): Conversation[] {
  if (typeof window === 'undefined') {
    return [createDefaultConversation()]
  }

  const stored = window.localStorage.getItem(HISTORY_STORAGE_KEY)
  if (!stored) {
    return [createDefaultConversation()]
  }

  try {
    const parsed = JSON.parse(stored) as Conversation[]
    return parsed.length > 0 ? parsed : [createDefaultConversation()]
  } catch {
    return [createDefaultConversation()]
  }
}

function saveConversations(conversations: Conversation[]) {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(conversations))
}

function loadActiveConversationId(conversations: Conversation[]) {
  if (typeof window === 'undefined') {
    return conversations[0]?.id ?? ''
  }

  const stored = window.localStorage.getItem(ACTIVE_CONVERSATION_STORAGE_KEY)
  return conversations.some((conversation) => conversation.id === stored)
    ? (stored ?? conversations[0]?.id ?? '')
    : conversations[0]?.id ?? ''
}

function formatTime(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(timestamp)
}

function createId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`
}

function normalizeOpenRouterBaseUrl(value: string) {
  const trimmed = value.trim() || DEFAULT_BASE_URL
  const sanitized = trimmed.replace(/\/?chat\/completions\/?$/i, '')
  return sanitized.endsWith('/') ? sanitized.slice(0, -1) : sanitized
}

function buildConversationTitle(message: string) {
  return message
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 36)
}

function loadInitialWorkspaceState() {
  const conversations = loadConversations()

  return {
    conversations,
    activeConversationId: loadActiveConversationId(conversations),
  }
}

function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
        return
      }

      reject(new Error('Unable to read the selected file.'))
    }

    reader.onerror = () => {
      reject(new Error('Unable to read the selected file.'))
    }

    reader.readAsDataURL(file)
  })
}

function getSpeechRecognition() {
  if (typeof window === 'undefined') {
    return null
  }

  const speechWindow = window as Window & {
    SpeechRecognition?: new () => any
    webkitSpeechRecognition?: new () => any
  }

  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition ?? null
}

function isImageMimeType(mimeType: string) {
  return mimeType.startsWith('image/')
}

function TypingMarkdown({
  content,
  animate,
  onTick,
}: {
  content: string
  animate?: boolean
  onTick?: () => void
}) {
  const [visibleContent, setVisibleContent] = useState(() =>
    animate ? '' : content,
  )

  useEffect(() => {
    if (!animate) {
      setVisibleContent(content)
      return
    }

    let index = 0
    const step = Math.max(1, Math.ceil(content.length / 120))
    setVisibleContent('')

    const timer = window.setInterval(() => {
      index = Math.min(content.length, index + step)
      setVisibleContent(content.slice(0, index))
      onTick?.()

      if (index >= content.length) {
        window.clearInterval(timer)
      }
    }, 16)

    return () => window.clearInterval(timer)
  }, [animate, content, onTick])

  return (
    <div className="markdown text-sm leading-7 text-slate-100/95 md:text-[15px]">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
        {visibleContent}
      </ReactMarkdown>
      {animate && visibleContent.length < content.length ? (
        <span className="ml-1 inline-flex h-4 w-2 translate-y-0.5 rounded-full bg-sky-300/90 opacity-80" />
      ) : null}
    </div>
  )
}

function TypingDots() {
  return (
    <span className="typing-dots" aria-label="Assistant is typing">
      <span />
      <span />
      <span />
    </span>
  )
}

function ModelDropdown({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: string
  onChange: (nextValue: string) => void
  options: ReadonlyArray<{ value: string; label: string }>
  label?: string
  className?: string
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [openAbove, setOpenAbove] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const activeOption = options.find((option) => option.value === value) ?? options[0]

  useLayoutEffect(() => {
    if (!isOpen || typeof window === 'undefined') {
      return
    }

    const updatePlacement = () => {
      const rootElement = rootRef.current

      if (!rootElement) {
        return
      }

      const rect = rootElement.getBoundingClientRect()
      const estimatedMenuHeight = Math.min(options.length * 52 + 8, 288)
      const spaceBelow = window.innerHeight - rect.bottom
      const spaceAbove = rect.top

      setOpenAbove(spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow)
    }

    updatePlacement()
    window.addEventListener('resize', updatePlacement)
    window.addEventListener('scroll', updatePlacement, true)

    return () => {
      window.removeEventListener('resize', updatePlacement)
      window.removeEventListener('scroll', updatePlacement, true)
    }
  }, [isOpen, options.length])

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleEscape)

    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  return (
    <div ref={rootRef} className={clsx('relative', className)}>
      {label ? <span className="mb-2 block text-sm text-slate-300">{label}</span> : null}

      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200/10 bg-slate-950/80 px-4 py-3 text-left text-slate-100 outline-none transition hover:border-slate-200/20 hover:bg-slate-950/95 focus:border-sky-300/40 focus:ring-2 focus:ring-sky-400/15"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-white">{activeOption?.label}</span>
          <span className="block truncate text-xs text-slate-400">{activeOption?.value}</span>
        </span>
        <ChevronDown className={clsx('h-4 w-4 shrink-0 text-slate-400 transition', isOpen && 'rotate-180')} />
      </button>

      {isOpen ? (
        <div
          className={clsx(
            'absolute z-50 w-full overflow-hidden rounded-2xl border border-slate-200/10 bg-slate-950/98 shadow-2xl shadow-slate-950/60 backdrop-blur-xl',
            openAbove ? 'bottom-full mb-2' : 'mt-2',
          )}
        >
          <div className="max-h-72 overflow-y-auto p-1">
            {options.map((option) => {
              const selected = option.value === value

              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(option.value)
                    setIsOpen(false)
                  }}
                  className={clsx(
                    'flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition',
                    selected
                      ? 'bg-sky-400/15 text-white ring-1 ring-sky-300/25'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white',
                  )}
                >
                  <span className="mt-1 flex h-2.5 w-2.5 shrink-0 rounded-full bg-sky-300/80" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{option.label}</span>
                    <span className="block text-[11px] leading-4 text-slate-500">{option.value}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function App() {
  const initialWorkspace = loadInitialWorkspaceState()
  const [conversations, setConversations] = useState<Conversation[]>(
    initialWorkspace.conversations,
  )
  const [activeConversationId, setActiveConversationId] = useState<string>(
    initialWorkspace.activeConversationId,
  )
  const [draft, setDraft] = useState('')
  const [draftAttachments, setDraftAttachments] = useState<ComposerAttachment[]>([])
  const [settings, setSettings] = useState<SettingsState>(loadSettings)
  const [theme, setTheme] = useState<ThemeMode>(loadTheme)
  const [assistantMode, setAssistantMode] = useState<AssistantMode>('chat')
  const [isSending, setIsSending] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isSidebarOpen, setIsSidebarOpen] = useState(true)
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null)
  const [isListening, setIsListening] = useState(false)
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null)
  const [speechState, setSpeechState] = useState<'idle' | 'speaking' | 'paused'>('idle')
  const messagesEndRef = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const imageInputRef = useRef<HTMLInputElement | null>(null)
  const speechRecognitionRef = useRef<any>(null)
  const speechUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const activeConversation =
    conversations.find((conversation) => conversation.id === activeConversationId) ??
    conversations[0] ??
    createDefaultConversation()
  const messages = activeConversation.messages

  useEffect(() => {
    saveSettings(settings)
  }, [settings])

  useEffect(() => {
    saveTheme(theme)
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = theme
    }
  }, [theme])

  useEffect(() => {
    saveConversations(conversations)
  }, [conversations])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    window.localStorage.setItem(ACTIVE_CONVERSATION_STORAGE_KEY, activeConversationId)
  }, [activeConversationId])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  const scrollMessagesToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' })
  }, [])

  useEffect(() => {
    if (!textareaRef.current) {
      return
    }

    textareaRef.current.style.height = '0px'
    textareaRef.current.style.height = `${Math.min(
      textareaRef.current.scrollHeight,
      150,
    )}px`
  }, [draft])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  function clearSpeechState() {
    speechUtteranceRef.current = null
    setSpeakingMessageId(null)
    setSpeechState('idle')
  }

  useEffect(() => {
    return () => {
      const recognition = speechRecognitionRef.current
      if (recognition && typeof recognition.stop === 'function') {
        recognition.stop()
      }

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    const media = window.matchMedia('(min-width: 1024px)')
    const updateSidebar = () => setIsSidebarOpen(media.matches)

    updateSidebar()
    media.addEventListener('change', updateSidebar)
    return () => media.removeEventListener('change', updateSidebar)
  }, [])

  function selectConversation(conversationId: string) {
    setActiveConversationId(conversationId)
    setIsSettingsOpen(false)
    stopSpeech()
  }

  function startNewChat() {
    const conversation = createDefaultConversation()
    setConversations((current) => [conversation, ...current])
    setActiveConversationId(conversation.id)
    setDraft('')
    setDraftAttachments([])
    setAssistantMode('chat')
    setIsListening(false)
    stopSpeech()
    setIsSettingsOpen(false)
  }

  function deleteChatHistory() {
    const freshConversation = createDefaultConversation()
    setConversations([freshConversation])
    setActiveConversationId(freshConversation.id)
    setDraft('')
    setDraftAttachments([])
    setAssistantMode('chat')
    setIsSending(false)
    setCopiedMessageId(null)
    setIsListening(false)
    stopSpeech()

    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY)
      window.localStorage.removeItem(ACTIVE_CONVERSATION_STORAGE_KEY)
    }
  }

  function clearAllLocalStorage() {
    const freshConversation = createDefaultConversation()
    const defaultSettings: SettingsState = {
      apiKey: import.meta.env.VITE_OPENROUTER_API_KEY ?? '',
      baseUrl: DEFAULT_BASE_URL,
      model: DEFAULT_MODEL,
    }

    setConversations([freshConversation])
    setActiveConversationId(freshConversation.id)
    setSettings(defaultSettings)
    setDraft('')
    setDraftAttachments([])
    setAssistantMode('chat')
    setIsSending(false)
    setCopiedMessageId(null)
    setIsListening(false)
    stopSpeech()
    setIsSettingsOpen(false)

    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STORAGE_KEY)
      window.localStorage.removeItem(HISTORY_STORAGE_KEY)
      window.localStorage.removeItem(ACTIVE_CONVERSATION_STORAGE_KEY)
    }
  }

  function updateActiveConversation(updater: (conversation: Conversation) => Conversation) {
    setConversations((currentConversations) =>
      currentConversations.map((conversation) =>
        conversation.id === activeConversationId ? updater(conversation) : conversation,
      ),
    )
  }

  function clearDraftAttachments() {
    setDraftAttachments([])
    if (imageInputRef.current) {
      imageInputRef.current.value = ''
    }
  }

  async function handleImageSelection(files: FileList | null) {
    const nextFiles = Array.from(files ?? []).filter((file) => isImageMimeType(file.type))
    if (nextFiles.length === 0) {
      return
    }

    const nextAttachments = await Promise.all(
      nextFiles.map(async (file) => ({
        id: createId('attachment'),
        kind: 'image' as const,
        name: file.name,
        mimeType: file.type,
        dataUrl: await fileToDataUrl(file),
        file,
      })),
    )

    setDraftAttachments((current) => [...current, ...nextAttachments].slice(0, 4))
  }

  function startVoiceInput() {
    const SpeechRecognition = getSpeechRecognition()
    if (!SpeechRecognition) {
      return
    }

    const recognition = speechRecognitionRef.current ?? new SpeechRecognition()
    recognition.lang = 'en-US'
    recognition.interimResults = true
    recognition.continuous = false

    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results as ArrayLike<any>)
        .map((result) => result?.[0]?.transcript ?? '')
        .join(' ')
        .trim()

      if (!transcript) {
        return
      }

      setDraft((current) => {
        const prefix = current.trim().length > 0 ? `${current.trim()} ` : ''
        return `${prefix}${transcript}`
      })
    }

    recognition.onend = () => {
      setIsListening(false)
    }

    recognition.onerror = () => {
      setIsListening(false)
    }

    speechRecognitionRef.current = recognition
    setIsListening(true)
    recognition.start()
  }

  function stopVoiceInput() {
    const recognition = speechRecognitionRef.current
    if (recognition && typeof recognition.stop === 'function') {
      recognition.stop()
    }
    setIsListening(false)
  }

  function stopSpeech() {
    clearSpeechState()

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return
    }

    window.speechSynthesis.cancel()
  }

  function pauseSpeech() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return
    }

    if (speechState !== 'speaking') {
      return
    }

    window.speechSynthesis.pause()
    setSpeechState('paused')
  }

  function resumeSpeech() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return
    }

    if (speechState !== 'paused') {
      return
    }

    window.speechSynthesis.resume()
    setSpeechState('speaking')
  }

  function speakMessage(message: ChatMessage) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return
    }

    if (speakingMessageId === message.id && speechState === 'paused') {
      resumeSpeech()
      return
    }

    if (speakingMessageId === message.id && speechState === 'speaking') {
      stopSpeech()
      return
    }

    const utterance = new SpeechSynthesisUtterance(message.content)
    utterance.rate = 1
    utterance.pitch = 1
    utterance.onstart = () => {
      setSpeakingMessageId(message.id)
      setSpeechState('speaking')
    }
    utterance.onend = () => {
      if (speechUtteranceRef.current === utterance) {
        clearSpeechState()
      }
    }
    utterance.onpause = () => setSpeechState('paused')
    utterance.onresume = () => setSpeechState('speaking')
    utterance.onerror = () => {
      if (speechUtteranceRef.current === utterance) {
        clearSpeechState()
      }
    }

    stopSpeech()
    speechUtteranceRef.current = utterance
    window.speechSynthesis.speak(utterance)
  }

  function buildUserContent(message: ChatMessage) {
    if (!message.attachments?.length) {
      return message.content
    }

    return [
      { type: 'text', text: message.content },
      ...message.attachments.map((attachment) => ({
        type: 'image_url',
        image_url: {
          url: attachment.dataUrl,
          detail: 'auto',
        },
      })),
    ]
  }

  function buildModeInstructions(mode: AssistantMode) {
    switch (mode) {
      case 'analyze-image':
        return 'Analyze any attached image carefully. Describe visible objects, text, composition, and any useful details relevant to the user request.'
      case 'generate-image':
        return 'The user wants image generation. If the selected model can emit image output, do so. Otherwise return the strongest generation-ready prompt and a concise description of the intended image.'
      default:
        return ''
    }
  }

  async function sendMessage(content: string) {
    const trimmed = content.trim()
    if ((!trimmed && draftAttachments.length === 0) || isSending) {
      return
    }

    if (!settings.apiKey.trim()) {
      setIsSettingsOpen(true)
      return
    }

    const userMessage: ChatMessage = {
      id: createId('user'),
      role: 'user',
      content: trimmed,
      createdAt: Date.now(),
      attachments: draftAttachments.map(({ file: _file, ...attachment }) => attachment),
    }

    const assistantMessageId = createId('assistant')
    const pendingMessage: ChatMessage = {
      id: assistantMessageId,
      role: 'assistant',
      content: 'Thinking about the best answer...',
      createdAt: Date.now(),
      status: 'sending',
    }

    const nextMessages = [...messages, userMessage, pendingMessage]
    updateActiveConversation((conversation) => ({
      ...conversation,
      title:
        conversation.title === 'New chat'
          ? buildConversationTitle(trimmed) || 'New chat'
          : conversation.title,
      updatedAt: Date.now(),
      messages: nextMessages,
    }))
    setDraft('')
    clearDraftAttachments()
    setIsSending(true)
    abortRef.current?.abort()

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const conversation = nextMessages
        .filter((message) => message.persistInContext !== false)
        .map((message) => ({
          role: message.role,
          content: message.role === 'user' ? buildUserContent(message) : message.content,
        }))

      const requestBody = {
        model: settings.model.trim() || DEFAULT_MODEL,
        messages: [
          {
            role: 'system',
            content: SYSTEM_PROMPT,
          },
          ...(buildModeInstructions(assistantMode)
            ? [
                {
                  role: 'system' as const,
                  content: buildModeInstructions(assistantMode),
                },
              ]
            : []),
          ...conversation,
        ],
        temperature: 0.7,
        max_tokens: 1200,
      }

      const normalizedBaseUrl = settings.baseUrl.trim() || DEFAULT_BASE_URL
      const requestUrl = `${normalizeOpenRouterBaseUrl(normalizedBaseUrl)}/chat/completions`

      const response = await fetch(requestUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${settings.apiKey.trim()}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': window.location.origin,
          'X-OpenRouter-Title': 'HelaBot',
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      })

      const responseText = await response.text()
      if (!response.ok) {
        throw new Error(
          responseText
            ? `OpenRouter returned ${response.status}: ${responseText}`
            : `OpenRouter returned ${response.status} ${response.statusText}`,
        )
      }

      const payload = JSON.parse(responseText) as {
        choices?: Array<{
          message?: {
            content?: string | Array<{ type?: string; text?: string; image_url?: { url?: string } }>
          }
        }>
      }

      const answerContent = payload.choices?.[0]?.message?.content
      const answerMedia = Array.isArray(answerContent)
        ? answerContent
            .map((part) => part.image_url?.url)
            .filter((url): url is string => Boolean(url))
            .map((url) => ({ kind: 'image' as const, url }))
        : []
      const answer =
        typeof answerContent === 'string'
          ? answerContent.trim()
          : Array.isArray(answerContent)
            ? answerContent
                .map((part) => (part.type === 'text' ? part.text ?? '' : ''))
                .join('\n')
                .trim()
            : ''

      if (!answer) {
        throw new Error('The model returned an empty response.')
      }

      updateActiveConversation((conversation) => ({
        ...conversation,
        updatedAt: Date.now(),
        messages: conversation.messages.map((message) =>
          message.id === assistantMessageId
            ? {
                ...message,
                content: answer,
                media: answerMedia.length ? answerMedia : undefined,
                status: undefined,
                animate: true,
              }
            : message,
        ),
      }))
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Something went wrong while contacting OpenRouter.'

      updateActiveConversation((conversation) => ({
        ...conversation,
        updatedAt: Date.now(),
        messages: conversation.messages.map((entry) =>
          entry.id === assistantMessageId
            ? {
                ...entry,
                content: `I could not complete the request.\n\n${message}`,
                status: 'error',
                animate: false,
              }
            : entry,
        ),
      }))
    } finally {
      setIsSending(false)
      abortRef.current = null
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void sendMessage(draft)
  }

  async function copyMessage(message: ChatMessage) {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopiedMessageId(message.id)
      window.setTimeout(() => {
        setCopiedMessageId((currentId) =>
          currentId === message.id ? null : currentId,
        )
      }, 1400)
    } catch {
      setCopiedMessageId(null)
    }
  }

  const recentConversations = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt)

  return (
    <main className="relative min-h-screen overflow-hidden bg-transparent px-3 py-3 text-slate-100 sm:px-4 sm:py-4 lg:h-[calc(100vh-1.5rem)] lg:px-6 lg:py-6">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="animate-float absolute -left-20 top-10 h-72 w-72 rounded-full bg-sky-400/16 blur-3xl" />
        <div className="animate-float-slow absolute -right-16 top-32 h-80 w-80 rounded-full bg-indigo-500/12 blur-3xl" />
        <div className="animate-pan absolute -bottom-20 left-1/3 h-72 w-72 rounded-full bg-cyan-300/10 blur-3xl" />
      </div>

      <section className="relative mx-auto grid w-full max-w-screen-2xl gap-4 lg:h-full lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)] lg:gap-5">
        <aside
          className={clsx(
            'glass-panel relative overflow-hidden rounded-[1.8rem] p-4 shadow-2xl shadow-slate-950/40 transition-all duration-300 sm:p-5 lg:h-full lg:overflow-y-auto',
            isSidebarOpen ? 'block' : 'hidden lg:block',
          )}
        >
          <div className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-sky-300/60 to-transparent" />

          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl bg-linear-to-br from-sky-400 via-cyan-300 to-indigo-400 shadow-lg shadow-sky-500/25 ring-1 ring-white/10">
                <img
                  src={technicalSupportAvatar}
                  alt="HelaBot avatar"
                  className="h-full w-full object-cover"
                />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.28em] text-sky-200/80">
                  HelaBot
                </p>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
                  Smart AI workspace
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsSidebarOpen((current) => !current)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200/10 bg-white/5 text-slate-200 transition hover:bg-white/10 lg:hidden"
              aria-label="Toggle sidebar"
            >
              {isSidebarOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setIsSettingsOpen((current) => !current)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200/10 bg-white/5 text-slate-200 transition hover:bg-white/10"
              aria-label="Toggle settings"
            >
              <Settings2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200/10 bg-white/5 text-slate-200 transition hover:bg-white/10"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <SunMedium className="h-4 w-4" /> : <MoonStar className="h-4 w-4" />}
            </button>
          </div>

          <p className="mt-4 text-sm leading-6 text-slate-300/90">
            A responsive chat workspace with conversation history, quick prompts,
            markdown-rich replies, and a compact sidebar optimized for real use.
          </p>

          <div className="mt-5 rounded-3xl border border-slate-200/10 bg-slate-950/35 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">
                  Conversations
                </p>
                <h2 className="mt-1 text-lg font-semibold text-white">Chat history</h2>
              </div>
              <button
                type="button"
                onClick={startNewChat}
                className="inline-flex items-center gap-2 rounded-2xl border border-sky-300/20 bg-sky-400/10 px-3 py-2 text-sm font-medium text-sky-100 transition hover:bg-sky-400/16"
              >
                <Plus className="h-4 w-4" />
                New
              </button>
            </div>

            <label className="mt-3 flex items-center gap-2 rounded-2xl border border-slate-200/10 bg-slate-950/70 px-3 py-2.5 text-sm text-slate-400">
              <Search className="h-4 w-4 text-slate-500" />
              <input
                type="search"
                placeholder="Search chats"
                className="w-full bg-transparent text-slate-100 outline-none placeholder:text-slate-500"
              />
            </label>

            <div className="mt-3 max-h-[32vh] space-y-2 overflow-y-auto pr-1">
              {recentConversations.map((conversation) => {
                const active = conversation.id === activeConversationId
                return (
                  <button
                    key={conversation.id}
                    type="button"
                    onClick={() => selectConversation(conversation.id)}
                    className={clsx(
                      'group flex w-full items-start gap-3 rounded-2xl border px-3 py-3 text-left transition',
                      active
                        ? 'border-sky-300/30 bg-sky-400/10'
                        : 'border-slate-200/10 bg-white/4 hover:border-slate-200/20 hover:bg-white/6',
                    )}
                  >
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-slate-950/75 text-sky-200 ring-1 ring-white/10">
                      <MessageSquareText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium text-white">
                          {conversation.title}
                        </p>
                        <span className="shrink-0 text-[11px] text-slate-400">
                          {formatTime(conversation.updatedAt)}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-400">
                        {conversation.messages.at(-1)?.content ?? 'Empty conversation'}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-5 rounded-3xl border border-slate-200/10 bg-slate-950/30 p-4 text-sm text-slate-300">
            <div className="flex items-center gap-2 font-medium text-white">
              <LibraryBig className="h-4 w-4 text-cyan-300" />
              Workspace stats
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/4 p-3">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Chats</p>
                <p className="mt-2 text-xl font-semibold text-white">{conversations.length}</p>
              </div>
              <div className="rounded-2xl bg-white/4 p-3">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Messages</p>
                <p className="mt-2 text-xl font-semibold text-white">{messages.length}</p>
              </div>
            </div>
          </div>

          <div className="mt-5 rounded-3xl border border-slate-200/10 bg-slate-950/30 p-4 text-sm text-slate-300">
            <div className="flex items-center gap-2 font-medium text-white">
              <Zap className="h-4 w-4 text-cyan-300" />
              Optimized for web
            </div>
            <ul className="mt-3 space-y-2 leading-6 text-slate-300/90">
              <li>Responsive sidebar collapses on smaller screens.</li>
              <li>Conversation state is saved locally for quick return visits.</li>
              <li>Animations stay lightweight and only run on visible parts of the UI.</li>
            </ul>
          </div>
        </aside>

        <section className="glass-panel relative flex min-h-0 flex-col overflow-hidden rounded-[1.8rem] shadow-2xl shadow-slate-950/40">
          <header className="border-b border-slate-200/10 bg-slate-950/30 px-4 py-4 sm:px-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => setIsSidebarOpen((current) => !current)}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-slate-200/10 bg-white/5 text-slate-200 transition hover:bg-white/10 lg:hidden"
                  aria-label="Toggle conversation sidebar"
                >
                  {isSidebarOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
                </button>
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-400">
                    Interactive assistant
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                      HelaBot answers with structure and speed.
                    </h2>
                    <span className="rounded-full border border-sky-300/20 bg-sky-400/10 px-3 py-1 text-xs font-medium text-sky-100">
                      {isSending ? 'Generating response...' : 'Ready'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
                <span className="rounded-full border border-slate-200/10 bg-white/4 px-3 py-1.5">
                  Markdown rendering
                </span>
                <span className="rounded-full border border-slate-200/10 bg-white/4 px-3 py-1.5">
                  OpenRouter API
                </span>
                <span className="rounded-full border border-slate-200/10 bg-white/4 px-3 py-1.5">
                 Devloped by <a href="https://github.com/Sahan-Kaushalya" className="font-semibold text-cyan-500 hover:text-cyan-600">Ishara Sahan</a>
                </span>
              </div>
            </div>
          </header>

          {isSettingsOpen ? (
            <div className="border-b border-slate-200/10 bg-slate-950/55 px-5 py-4 sm:px-6">
              <form
                className="grid gap-3 lg:grid-cols-[1.2fr_1fr_1fr_auto]"
                onSubmit={(event) => {
                  event.preventDefault()
                  setIsSettingsOpen(false)
                }}
              >
                <label className="grid gap-2 text-sm text-slate-300">
                  <span>OpenRouter API key</span>
                  <input
                    type="password"
                    value={settings.apiKey}
                    onChange={(event) =>
                      setSettings((current) => ({ ...current, apiKey: event.target.value }))
                    }
                    placeholder="sk-or-v1-..."
                    className="rounded-2xl border border-slate-200/10 bg-slate-950/80 px-4 py-3 text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-sky-300/40 focus:ring-2 focus:ring-sky-400/15"
                  />
                </label>

                <label className="grid gap-2 text-sm text-slate-300">
                  <span>Base URL</span>
                  <input
                    type="url"
                    value={settings.baseUrl}
                    onChange={(event) =>
                      setSettings((current) => ({ ...current, baseUrl: event.target.value }))
                    }
                    className="rounded-2xl border border-slate-200/10 bg-slate-950/80 px-4 py-3 text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-sky-300/40 focus:ring-2 focus:ring-sky-400/15"
                  />
                </label>

                <ModelDropdown
                  value={settings.model}
                  onChange={(nextValue) =>
                    setSettings((current) => ({ ...current, model: nextValue }))
                  }
                  options={MODEL_OPTIONS}
                  label="Model"
                />

                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(false)}
                    className="inline-flex h-12 items-center justify-center rounded-2xl border border-slate-200/10 px-4 font-medium text-slate-200 transition hover:bg-white/5"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={deleteChatHistory}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-amber-300/20 bg-amber-400/10 px-4 font-medium text-amber-100 transition hover:bg-amber-400/16"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete chat history
                  </button>
                  <button
                    type="button"
                    onClick={clearAllLocalStorage}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-rose-300/20 bg-rose-400/10 px-4 font-medium text-rose-100 transition hover:bg-rose-400/16"
                  >
                    <Trash2 className="h-4 w-4" />
                    Clear localStorage
                  </button>
                </div>
              </form>
              <p className="mt-3 text-sm text-slate-400">
                Your key is stored locally in the browser for convenience. For a production
                deployment, move the request server-side.
              </p>
            </div>
          ) : null}

          <div className="chat-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
            <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
              {messages.map((message) => {
                const isAssistant = message.role === 'assistant'

                return (
                  <article
                    key={message.id}
                    className={clsx(
                      'animate-fade-up flex gap-3',
                      isAssistant ? 'items-start' : 'items-start justify-end',
                    )}
                  >
                    {isAssistant ? (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-linear-to-br from-sky-400 via-cyan-300 to-indigo-400 shadow-lg shadow-sky-500/20 ring-1 ring-white/10">
                        <img
                          src={technicalSupportAvatar}
                          alt="HelaBot avatar"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : null}

                    <div
                      className={clsx(
                        'max-w-[calc(100%-3.25rem)] rounded-[1.6rem] border px-4 py-4 shadow-xl shadow-slate-950/20 sm:max-w-[82%] sm:px-5',
                        isAssistant
                          ? 'border-slate-200/10 bg-slate-950/45'
                          : 'border-sky-300/20 bg-linear-to-br from-sky-500/18 to-indigo-500/10',
                      )}
                    >
                      <div className="mb-3 flex items-center justify-between gap-3 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-2 font-medium uppercase tracking-[0.24em]">
                          {isAssistant ? 'Assistant' : 'You'}
                          {message.status === 'error' ? (
                            <span className="rounded-full border border-rose-400/20 bg-rose-500/10 px-2 py-0.5 text-[10px] text-rose-100">
                              Error
                            </span>
                          ) : null}
                        </span>
                        <span>{formatTime(message.createdAt)}</span>
                      </div>

                      {isAssistant && message.status === 'sending' ? (
                        <div className="flex items-center gap-3 rounded-2xl border border-slate-200/10 bg-slate-950/40 px-4 py-4 text-slate-300">
                          <TypingDots />
                          <span className="text-sm">Preparing a response...</span>
                        </div>
                      ) : isAssistant ? (
                        <TypingMarkdown
                          content={message.content}
                          animate={message.animate}
                          onTick={scrollMessagesToBottom}
                        />
                      ) : (
                        <p className="whitespace-pre-wrap text-sm leading-7 text-slate-50 md:text-[15px]">
                          {message.content}
                        </p>
                      )}

                      {message.attachments?.length ? (
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          {message.attachments.map((attachment) => (
                            <figure
                              key={attachment.id}
                              className="overflow-hidden rounded-2xl border border-slate-200/10 bg-slate-950/55"
                            >
                              <img
                                src={attachment.dataUrl}
                                alt={attachment.name}
                                className="h-40 w-full object-cover"
                              />
                              <figcaption className="px-3 py-2 text-xs text-slate-400">
                                {attachment.name}
                              </figcaption>
                            </figure>
                          ))}
                        </div>
                      ) : null}

                      {isAssistant && message.media?.length ? (
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          {message.media.map((media) => (
                            <figure
                              key={media.url}
                              className="overflow-hidden rounded-2xl border border-slate-200/10 bg-slate-950/55"
                            >
                              <img
                                src={media.url}
                                alt="Generated image"
                                className="h-48 w-full object-cover"
                              />
                              <figcaption className="px-3 py-2 text-xs text-slate-400">
                                Generated image
                              </figcaption>
                            </figure>
                          ))}
                        </div>
                      ) : null}

                      {isAssistant ? (
                        <div className="mt-4 flex items-center justify-between gap-3 text-xs text-slate-400">
                          <span className="inline-flex items-center gap-2">
                            <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                            Rendered with react-markdown
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void copyMessage(message)}
                              className="inline-flex items-center gap-2 rounded-full border border-slate-200/10 bg-white/5 px-3 py-1.5 text-slate-200 transition hover:bg-white/10"
                            >
                              {copiedMessageId === message.id ? (
                                <Check className="h-3.5 w-3.5 text-emerald-300" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              {copiedMessageId === message.id ? 'Copied' : 'Copy'}
                            </button>
                            <button
                              type="button"
                              onClick={() => speakMessage(message)}
                              className="inline-flex items-center gap-2 rounded-full border border-slate-200/10 bg-white/5 px-3 py-1.5 text-slate-200 transition hover:bg-white/10"
                            >
                              {speakingMessageId === message.id ? (
                                <Volume2 className="h-3.5 w-3.5 text-cyan-300" />
                              ) : (
                                <Volume2 className="h-3.5 w-3.5" />
                              )}
                              {speakingMessageId === message.id && speechState === 'paused'
                                ? 'Resume'
                                : speakingMessageId === message.id
                                  ? 'Reading'
                                  : 'Read aloud'}
                            </button>
                            <button
                              type="button"
                              onClick={pauseSpeech}
                              disabled={speakingMessageId !== message.id || speechState !== 'speaking'}
                              className="inline-flex items-center gap-2 rounded-full border border-slate-200/10 bg-white/5 px-3 py-1.5 text-slate-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <Pause className="h-3.5 w-3.5" />
                              Pause
                            </button>
                            <button
                              type="button"
                              onClick={stopSpeech}
                              disabled={speakingMessageId !== message.id}
                              className="inline-flex items-center gap-2 rounded-full border border-slate-200/10 bg-white/5 px-3 py-1.5 text-slate-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <Square className="h-3.5 w-3.5" />
                              Stop
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </div>

                    {!isAssistant ? (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/8 text-sm font-semibold text-sky-100 ring-1 ring-white/10">
                        You
                      </div>
                    ) : null}
                  </article>
                )
              })}

              <div ref={messagesEndRef} />
            </div>
          </div>

          <footer className="border-t border-slate-200/10 bg-slate-950/35 px-4 py-4 sm:px-6">
            <div className="mx-auto w-full max-w-4xl">
              <form onSubmit={handleSubmit} className="grid gap-2.5">
                <div className="rounded-[1.25rem] border border-slate-200/10 bg-slate-950/65 p-2.5 shadow-2xl shadow-slate-950/30 transition focus-within:border-sky-300/30 focus-within:ring-2 focus-within:ring-sky-400/10">
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={async (event) => {
                      await handleImageSelection(event.target.files)
                      event.target.value = ''
                    }}
                  />

                  <div className="mb-2 flex flex-wrap items-center gap-2 px-2 pt-1 text-[11px] text-slate-400">
                    <button
                      type="button"
                      onClick={() => setAssistantMode('chat')}
                      className={clsx(
                        'rounded-full border px-3 py-1.5 transition',
                        assistantMode === 'chat'
                          ? 'border-sky-300/30 bg-sky-400/12 text-sky-100'
                          : 'border-slate-200/10 bg-white/4 hover:bg-white/8',
                      )}
                    >
                      Chat
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssistantMode('analyze-image')}
                      className={clsx(
                        'rounded-full border px-3 py-1.5 transition',
                        assistantMode === 'analyze-image'
                          ? 'border-cyan-300/30 bg-cyan-400/12 text-cyan-100'
                          : 'border-slate-200/10 bg-white/4 hover:bg-white/8',
                      )}
                    >
                      Analyze image
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssistantMode('generate-image')}
                      className={clsx(
                        'rounded-full border px-3 py-1.5 transition',
                        assistantMode === 'generate-image'
                          ? 'border-violet-300/30 bg-violet-400/12 text-violet-100'
                          : 'border-slate-200/10 bg-white/4 hover:bg-white/8',
                      )}
                    >
                      Generate image
                    </button>
                  </div>

                  <textarea
                    ref={textareaRef}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                        event.preventDefault()
                        void sendMessage(draft)
                      }
                    }}
                    rows={1}
                    placeholder="Ask the assistant anything. Ctrl/Cmd+Enter sends."
                    className="max-h-36 min-h-16 w-full resize-none rounded-[1.25rem] border-0 bg-transparent px-3 py-2.5 text-[14px] leading-6 text-slate-50 outline-none placeholder:text-slate-500"
                  />

                  {draftAttachments.length ? (
                    <div className="mt-2 grid gap-2 px-2 sm:grid-cols-2 lg:grid-cols-3">
                      {draftAttachments.map((attachment) => (
                        <div
                          key={attachment.id}
                          className="group relative overflow-hidden rounded-2xl border border-slate-200/10 bg-slate-950/70"
                        >
                          <img
                            src={attachment.dataUrl}
                            alt={attachment.name}
                            className="h-28 w-full object-cover"
                          />
                          <div className="flex items-center justify-between gap-2 px-3 py-2 text-[11px] text-slate-400">
                            <span className="truncate">{attachment.name}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setDraftAttachments((current) =>
                                  current.filter((item) => item.id !== attachment.id),
                                )
                              }
                              className="rounded-full border border-slate-200/10 bg-white/5 px-2 py-1 text-slate-200 transition hover:bg-white/10"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  <div className="flex flex-col gap-2.5 border-t border-slate-200/8 px-2 pt-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded-full bg-white/4 px-2.5 py-1.25 transition hover:bg-white/8"
                      >
                        <Image className="h-3.5 w-3.5" />
                        Upload image
                      </button>
                      <button
                        type="button"
                        onClick={isListening ? stopVoiceInput : startVoiceInput}
                        className={clsx(
                          'inline-flex items-center gap-1 rounded-full px-2.5 py-1.25 transition',
                          isListening
                            ? 'bg-rose-400/15 text-rose-100 hover:bg-rose-400/20'
                            : 'bg-white/4 text-slate-400 hover:bg-white/8',
                        )}
                      >
                        {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                        {isListening ? 'Stop mic' : 'Voice input'}
                      </button>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/4 px-2.5 py-1.25">
                        <MessageSquareText className="h-3.5 w-3.5" />
                        Markdown output
                      </span>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <ModelDropdown
                        value={settings.model}
                        onChange={(nextValue) =>
                          setSettings((current) => ({ ...current, model: nextValue }))
                        }
                        options={MODEL_OPTIONS}
                        label="Model"
                        className="min-w-0 sm:min-w-[18rem]"
                      />

                      <button
                        type="submit"
                        disabled={isSending || (!draft.trim() && draftAttachments.length === 0)}
                        className="inline-flex items-center justify-center gap-2 rounded-2xl bg-linear-to-r from-sky-400 via-cyan-300 to-indigo-400 px-4 py-2.5 font-semibold text-slate-950 shadow-lg shadow-sky-500/25 transition duration-200 hover:scale-[1.01] hover:shadow-sky-500/35 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isSending ? (
                          <>
                            <LoaderCircle className="h-4 w-4 animate-spin" />
                            Generating
                          </>
                        ) : (
                          <>
                            <Send className="h-4 w-4" />
                            Send message
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <p>
                    Uses the selected OpenRouter model id.
                  </p>
                  <p>Local UI state and conversation history are preserved in the browser.</p>
                </div>
              </form>
            </div>
          </footer>
        </section>
      </section>
    </main>
  )
}

export default App
