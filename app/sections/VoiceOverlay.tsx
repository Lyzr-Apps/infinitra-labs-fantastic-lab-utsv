'use client'

import React, { useState, useRef, useCallback, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { FiX, FiMic, FiMicOff, FiPhoneOff } from 'react-icons/fi'

interface VoiceOverlayProps {
  open: boolean
  onClose: () => void
  agentId: string
}

export default function VoiceOverlay({ open, onClose, agentId }: VoiceOverlayProps) {
  const [status, setStatus] = useState<'idle' | 'connecting' | 'listening' | 'speaking' | 'error'>('idle')
  const [isMuted, setIsMuted] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [aiTranscript, setAiTranscript] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [elapsed, setElapsed] = useState(0)

  const isMutedRef = useRef(false)
  const wsRef = useRef<WebSocket | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const nextPlayTimeRef = useRef(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const silentGainRef = useRef<GainNode | null>(null)

  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }
    if (processorRef.current) {
      processorRef.current.disconnect()
      processorRef.current = null
    }
    if (sourceNodeRef.current) {
      sourceNodeRef.current.disconnect()
      sourceNodeRef.current = null
    }
    if (silentGainRef.current) {
      silentGainRef.current.disconnect()
      silentGainRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close()
      audioContextRef.current = null
    }
    nextPlayTimeRef.current = 0
  }, [])

  const startSession = useCallback(async () => {
    try {
      setStatus('connecting')
      setErrorMsg('')
      setTranscript('')
      setAiTranscript('')
      setElapsed(0)

      // 1. Start session
      const res = await fetch('https://voice-sip.studio.lyzr.ai/session/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId }),
      })

      if (!res.ok) {
        throw new Error(`Session start failed: ${res.status}`)
      }

      const data = await res.json()
      const wsUrl = data?.wsUrl
      const sampleRate = data?.audioConfig?.sampleRate || 24000

      if (!wsUrl) {
        throw new Error('No WebSocket URL received')
      }

      // 2. Get microphone
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { sampleRate, echoCancellation: true, noiseSuppression: true },
      })
      streamRef.current = stream

      // 3. Audio context
      const audioContext = new AudioContext({ sampleRate })
      audioContextRef.current = audioContext

      const source = audioContext.createMediaStreamSource(stream)
      sourceNodeRef.current = source

      const processor = audioContext.createScriptProcessor(4096, 1, 1)
      processorRef.current = processor

      // Silent gain to avoid mic echo
      const silentGain = audioContext.createGain()
      silentGain.gain.value = 0
      silentGain.connect(audioContext.destination)
      silentGainRef.current = silentGain

      source.connect(processor)
      processor.connect(silentGain)

      // 4. WebSocket
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        setStatus('listening')
        timerRef.current = setInterval(() => {
          setElapsed(prev => prev + 1)
        }, 1000)
      }

      processor.onaudioprocess = (e) => {
        if (isMutedRef.current) return
        if (ws.readyState !== WebSocket.OPEN) return

        const inputData = e.inputBuffer.getChannelData(0)
        const pcm16 = new Int16Array(inputData.length)
        for (let i = 0; i < inputData.length; i++) {
          const s = Math.max(-1, Math.min(1, inputData[i]))
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF
        }

        const uint8 = new Uint8Array(pcm16.buffer)
        let binary = ''
        for (let i = 0; i < uint8.length; i++) {
          binary += String.fromCharCode(uint8[i])
        }
        const base64 = btoa(binary)

        ws.send(JSON.stringify({
          type: 'audio',
          audio: base64,
          sampleRate,
        }))
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)

          if (msg.type === 'audio' && msg.audio) {
            setStatus('speaking')
            // Decode and play audio
            const binaryStr = atob(msg.audio)
            const bytes = new Uint8Array(binaryStr.length)
            for (let i = 0; i < binaryStr.length; i++) {
              bytes[i] = binaryStr.charCodeAt(i)
            }

            const pcm16 = new Int16Array(bytes.buffer)
            const float32 = new Float32Array(pcm16.length)
            for (let i = 0; i < pcm16.length; i++) {
              float32[i] = pcm16[i] / 32768.0
            }

            if (audioContextRef.current) {
              const playbackCtx = audioContextRef.current
              const audioBuffer = playbackCtx.createBuffer(1, float32.length, msg.sampleRate || sampleRate)
              audioBuffer.getChannelData(0).set(float32)

              const sourceNode = playbackCtx.createBufferSource()
              sourceNode.buffer = audioBuffer
              sourceNode.connect(playbackCtx.destination)

              const now = playbackCtx.currentTime
              const startTime = Math.max(now, nextPlayTimeRef.current)
              sourceNode.start(startTime)
              nextPlayTimeRef.current = startTime + audioBuffer.duration

              sourceNode.onended = () => {
                if (playbackCtx.currentTime >= nextPlayTimeRef.current - 0.05) {
                  setStatus('listening')
                }
              }
            }
          } else if (msg.type === 'transcript') {
            if (msg.role === 'user') {
              setTranscript(msg.text || '')
            } else {
              setAiTranscript(msg.text || '')
            }
          } else if (msg.type === 'thinking') {
            setStatus('speaking')
          } else if (msg.type === 'clear') {
            nextPlayTimeRef.current = 0
          } else if (msg.type === 'error') {
            setErrorMsg(msg.message || 'Voice error occurred')
            setStatus('error')
          }
        } catch {
          // Ignore parse errors
        }
      }

      ws.onerror = () => {
        setErrorMsg('WebSocket connection error')
        setStatus('error')
      }

      ws.onclose = () => {
        if (status !== 'idle') {
          setStatus('idle')
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to start voice session')
      setStatus('error')
    }
  }, [agentId, status])

  const endSession = useCallback(() => {
    cleanup()
    setStatus('idle')
    setElapsed(0)
    nextPlayTimeRef.current = 0
  }, [cleanup])

  const toggleMute = useCallback(() => {
    setIsMuted(prev => {
      const next = !prev
      isMutedRef.current = next
      return next
    })
  }, [])

  const handleClose = useCallback(() => {
    endSession()
    onClose()
  }, [endSession, onClose])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup()
    }
  }, [cleanup])

  // Auto-start when opened
  useEffect(() => {
    if (open && status === 'idle') {
      startSession()
    }
  }, [open])

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)' }}>
      <div className="relative w-full max-w-lg mx-6 rounded-3xl p-8 text-center" style={{ background: 'rgba(17,24,54,0.8)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(24px)' }}>
        {/* Close */}
        <button onClick={handleClose} className="absolute top-4 right-4 p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors">
          <FiX className="w-5 h-5" />
        </button>

        {/* Status */}
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-foreground mb-1">Voice Assistant</h2>
          <p className="text-sm text-muted-foreground">
            {status === 'connecting' && 'Connecting...'}
            {status === 'listening' && 'Listening...'}
            {status === 'speaking' && 'Speaking...'}
            {status === 'error' && 'Connection error'}
            {status === 'idle' && 'Ready'}
          </p>
        </div>

        {/* Waveform Animation */}
        <div className="flex items-center justify-center gap-1.5 h-24 mb-6">
          {Array.from({ length: 7 }).map((_, i) => (
            <div
              key={i}
              className="w-1.5 rounded-full transition-all duration-300"
              style={{
                background: status === 'speaking' ? 'hsl(210 100% 65%)' : status === 'listening' ? 'hsl(142 65% 45%)' : 'hsl(225 35% 30%)',
                height: status === 'listening' || status === 'speaking'
                  ? `${20 + Math.sin((Date.now() / 200) + i * 0.8) * 30 + 30}px`
                  : '16px',
                animation: (status === 'listening' || status === 'speaking') ? `pulse 0.${6 + i}s ease-in-out infinite alternate` : 'none',
                opacity: status === 'idle' || status === 'connecting' ? 0.3 : 1,
              }}
            />
          ))}
        </div>

        {/* Timer */}
        {status !== 'idle' && status !== 'error' && (
          <p className="text-2xl font-mono text-foreground mb-4">{formatTime(elapsed)}</p>
        )}

        {/* Transcripts */}
        {transcript && (
          <div className="mb-3 p-3 rounded-xl text-left text-sm" style={{ background: 'rgba(255,255,255,0.05)' }}>
            <span className="text-muted-foreground text-xs block mb-1">You:</span>
            <span className="text-foreground">{transcript}</span>
          </div>
        )}
        {aiTranscript && (
          <div className="mb-4 p-3 rounded-xl text-left text-sm" style={{ background: 'rgba(59,130,246,0.08)' }}>
            <span className="text-xs block mb-1" style={{ color: 'hsl(210 100% 65%)' }}>Infinitra:</span>
            <span className="text-foreground">{aiTranscript}</span>
          </div>
        )}

        {/* Error */}
        {status === 'error' && errorMsg && (
          <div className="mb-4 p-3 rounded-xl text-sm text-destructive" style={{ background: 'rgba(239,68,68,0.1)' }}>
            {errorMsg}
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center justify-center gap-4 mt-4">
          {status === 'idle' || status === 'error' ? (
            <Button onClick={startSession} className="px-6 py-5 rounded-2xl font-medium">
              <FiMic className="w-5 h-5 mr-2" />
              Start Voice
            </Button>
          ) : (
            <>
              <button
                onClick={toggleMute}
                className="w-14 h-14 rounded-full flex items-center justify-center transition-all duration-200"
                style={{
                  background: isMuted ? 'rgba(239,68,68,0.2)' : 'rgba(255,255,255,0.08)',
                  border: isMuted ? '1px solid rgba(239,68,68,0.4)' : '1px solid rgba(255,255,255,0.1)',
                }}
              >
                {isMuted ? <FiMicOff className="w-5 h-5 text-destructive" /> : <FiMic className="w-5 h-5 text-foreground" />}
              </button>
              <button
                onClick={endSession}
                className="w-14 h-14 rounded-full flex items-center justify-center transition-all duration-200"
                style={{ background: 'rgba(239,68,68,0.2)', border: '1px solid rgba(239,68,68,0.4)' }}
              >
                <FiPhoneOff className="w-5 h-5 text-destructive" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
