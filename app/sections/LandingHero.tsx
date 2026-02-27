'use client'

import React from 'react'
import { Button } from '@/components/ui/button'
import { FiZap, FiMic, FiLayers } from 'react-icons/fi'

interface LandingHeroProps {
  onStartChatting: () => void
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="relative rounded-2xl p-6 text-left" style={{ background: 'rgba(17, 24, 54, 0.65)', backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)', border: '1px solid rgba(255,255,255,0.12)' }}>
      <div className="mb-4 inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 text-primary">
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
    </div>
  )
}

export default function LandingHero({ onStartChatting }: LandingHeroProps) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 relative overflow-hidden" style={{ background: 'linear-gradient(145deg, hsl(225 50% 8%) 0%, hsl(240 45% 10%) 35%, hsl(260 40% 12%) 65%, hsl(225 45% 8%) 100%)' }}>
      {/* Subtle glow effects */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full opacity-10" style={{ background: 'radial-gradient(circle, hsl(210 100% 65%) 0%, transparent 70%)' }} />
      <div className="absolute bottom-1/3 right-1/4 w-80 h-80 rounded-full opacity-8" style={{ background: 'radial-gradient(circle, hsl(260 60% 50%) 0%, transparent 70%)' }} />

      <div className="relative z-10 text-center max-w-4xl mx-auto">
        {/* Brand */}
        <div className="mb-4">
          <span className="inline-block px-4 py-1.5 rounded-full text-xs font-medium tracking-wider uppercase" style={{ background: 'rgba(59,130,246,0.12)', color: 'hsl(210 100% 65%)', border: '1px solid rgba(59,130,246,0.2)' }}>
            Powered by Advanced AI
          </span>
        </div>

        <h1 className="text-5xl md:text-7xl font-bold text-foreground mb-4 tracking-tight">
          Infinitra AI
        </h1>

        <p className="text-xl md:text-2xl text-muted-foreground mb-2 font-light">
          Intelligence Without Limits
        </p>

        <p className="text-sm text-muted-foreground/70 mb-10">
          Made by Infinitra Labs -- Free for Everyone
        </p>

        <Button
          onClick={onStartChatting}
          className="px-8 py-6 text-lg font-semibold rounded-2xl shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 transition-all duration-300 hover:scale-105"
          size="lg"
        >
          Start Chatting
        </Button>

        {/* Feature Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-20 max-w-4xl mx-auto">
          <FeatureCard
            icon={<FiZap className="w-6 h-6" />}
            title="Multimodal Understanding"
            description="Analyze documents, images, and spreadsheets with advanced AI. Upload any file for instant insights and summaries."
          />
          <FeatureCard
            icon={<FiMic className="w-6 h-6" />}
            title="Voice Interaction"
            description="Speak naturally with Infinitra's voice assistant. Real-time conversation powered by low-latency audio streaming."
          />
          <FeatureCard
            icon={<FiLayers className="w-6 h-6" />}
            title="Smart Workspaces"
            description="Organize conversations by topic with flexible workspaces. Switch between Creative, Technical, Business, and Research modes."
          />
        </div>
      </div>

      {/* Footer */}
      <div className="absolute bottom-6 text-center">
        <p className="text-xs text-muted-foreground/50 tracking-wide">Infinitra Labs</p>
      </div>
    </div>
  )
}
