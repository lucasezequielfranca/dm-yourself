/**
 * Síntese de voz (TTS) híbrida:
 * - No APK Android (Capacitor): usa @capacitor-community/text-to-speech (nativo do Android).
 * - Na PWA / navegador: usa window.speechSynthesis com preferência para voz pt-BR.
 */
import { Capacitor } from '@capacitor/core'
import { TextToSpeech } from '@capacitor-community/text-to-speech'

export interface OpcoesTTS {
  rate?: number
  voiceUri?: string
  onEnd?: () => void
}

export interface VozDisponivel {
  uri: string
  nome: string
  lang: string
}

let falandoAgora = false

export function suportaTTS(): boolean {
  if (Capacitor.isNativePlatform()) return true
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export async function listarVozes(): Promise<VozDisponivel[]> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { voices } = await TextToSpeech.getSupportedVoices()
      return voices
        .filter((v) => v.lang.toLowerCase().startsWith('pt'))
        .map((v) => ({ uri: v.voiceURI, nome: v.name, lang: v.lang }))
    } catch {
      return []
    }
  }
  if (!suportaTTS()) return []
  const vozes = window.speechSynthesis.getVoices()
  const pt = vozes.filter((v) => v.lang.toLowerCase().startsWith('pt'))
  const base = pt.length > 0 ? pt : vozes
  return base.map((v) => ({ uri: v.voiceURI, nome: v.name, lang: v.lang }))
}

export async function falarTexto(texto: string, opcoes: OpcoesTTS = {}): Promise<void> {
  const limpo = texto.trim()
  if (!limpo) return
  await pararTTS()
  falandoAgora = true
  const rate = opcoes.rate ?? 1.0

  if (Capacitor.isNativePlatform()) {
    try {
      const vozes = await TextToSpeech.getSupportedVoices()
      const idx = opcoes.voiceUri ? vozes.voices.findIndex((v) => v.voiceURI === opcoes.voiceUri) : -1
      await TextToSpeech.speak({
        text: limpo,
        lang: 'pt-BR',
        rate,
        pitch: 1.0,
        volume: 1.0,
        category: 'ambient',
        voice: idx >= 0 ? idx : undefined,
      })
    } finally {
      falandoAgora = false
      opcoes.onEnd?.()
    }
    return
  }

  if (!suportaTTS()) {
    falandoAgora = false
    opcoes.onEnd?.()
    return
  }

  const utter = new SpeechSynthesisUtterance(limpo)
  utter.lang = 'pt-BR'
  utter.rate = rate
  const vozes = window.speechSynthesis.getVoices()
  const escolhida =
    (opcoes.voiceUri ? vozes.find((v) => v.voiceURI === opcoes.voiceUri) : undefined) ??
    vozes.find((v) => v.lang.toLowerCase() === 'pt-br') ??
    vozes.find((v) => v.lang.toLowerCase().startsWith('pt'))
  if (escolhida) utter.voice = escolhida

  utter.onend = () => {
    falandoAgora = false
    opcoes.onEnd?.()
  }
  utter.onerror = () => {
    falandoAgora = false
    opcoes.onEnd?.()
  }
  window.speechSynthesis.speak(utter)
}

export async function pararTTS(): Promise<void> {
  if (!falandoAgora && !suportaTTS()) return
  falandoAgora = false
  if (Capacitor.isNativePlatform()) {
    try {
      await TextToSpeech.stop()
    } catch {
      // ignora
    }
    return
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}
