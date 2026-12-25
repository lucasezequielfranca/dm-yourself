/**
 * Store global Zustand do Leitor de PDF com Tarjas v3.
 * Sincroniza instantaneamente com IndexedDB (Dexie).
 */
import { create } from 'zustand'
import {
  db,
  PREFS_PADRAO,
  type BookProgressRecord,
  type BookRecord,
  type ReaderPrefsRecord,
} from '../data/db'
import type { Tarja } from '../domain/tarjasSchema'

export interface UltimaAcao {
  tarjaId: string
  tipo: 'limpar' | 'cobrir'
  label: string
}

interface ReaderState {
  carregando: boolean
  livroAtivo: BookRecord | null
  progresso: BookProgressRecord | null
  prefs: ReaderPrefsRecord
  ultimaAcao: UltimaAcao | null
  toast: string | null

  carregarPrefs: () => Promise<void>
  atualizarPrefs: (parcial: Partial<Omit<ReaderPrefsRecord, 'key'>>) => Promise<void>
  abrirLivro: (livroId: string) => Promise<boolean>
  fecharLivro: () => void
  irParaPagina: (pagina: number) => Promise<void>
  limparTarja: (tarja: Tarja) => Promise<void>
  cobrirTarja: (tarjaId: string) => Promise<void>
  desfazerUltimaAcao: () => Promise<void>
  adicionarTarjaCustom: (tarja: Omit<Tarja, 'id' | 'origem'>) => Promise<void>
  removerTarja: (tarjaId: string) => Promise<void>
  resetarPagina: (pagina: number) => Promise<void>
  resetarLivro: () => Promise<void>
  setToast: (msg: string | null, manterUndo?: boolean) => void
  recarregarLivroAtivo: () => Promise<void>
}

let toastTimer: number | null = null

export const useReaderStore = create<ReaderState>((set, get) => {
  async function persistProgress(prox: BookProgressRecord) {
    set({ progresso: prox })
    await db.progress.put(prox)
  }

  function showToast(msg: string | null, manterUndo = false) {
    if (toastTimer !== null) {
      window.clearTimeout(toastTimer)
      toastTimer = null
    }
    set({ toast: msg, ...(manterUndo ? {} : { ultimaAcao: null }) })
    if (msg) {
      toastTimer = window.setTimeout(() => {
        if (get().toast === msg) {
          set({ toast: null, ultimaAcao: null })
        }
      }, 3600)
    }
  }

  return {
    carregando: false,
    livroAtivo: null,
    progresso: null,
    prefs: PREFS_PADRAO,
    ultimaAcao: null,
    toast: null,

    setToast: showToast,

    carregarPrefs: async () => {
      const saved = await db.prefs.get('global')
      if (saved) set({ prefs: saved })
    },

    atualizarPrefs: async (parcial) => {
      const next: ReaderPrefsRecord = { ...get().prefs, ...parcial, key: 'global' }
      set({ prefs: next })
      await db.prefs.put(next)
    },

    abrirLivro: async (livroId) => {
      set({ carregando: true })
      const [book, prog, prefs] = await Promise.all([
        db.books.get(livroId),
        db.progress.get(livroId),
        db.prefs.get('global'),
      ])
      if (!book) {
        set({ carregando: false, livroAtivo: null, progresso: null })
        return false
      }
      const progFinal: BookProgressRecord = prog ?? {
        livroId: book.id,
        paginaAtual: 1,
        tarjasLimpas: [],
        tarjasCustom: [],
        tarjasRemovidasIds: [],
        updatedAt: Date.now(),
      }
      if (!prog) await db.progress.put(progFinal)
      set({
        carregando: false,
        livroAtivo: book,
        progresso: progFinal,
        prefs: prefs ?? get().prefs,
        ultimaAcao: null,
        toast: null,
      })
      return true
    },

    recarregarLivroAtivo: async () => {
      const ativo = get().livroAtivo
      if (!ativo) return
      const [book, prog] = await Promise.all([
        db.books.get(ativo.id),
        db.progress.get(ativo.id),
      ])
      if (book && prog) set({ livroAtivo: book, progresso: prog })
    },

    fecharLivro: () => {
      showToast(null)
      set({ livroAtivo: null, progresso: null, ultimaAcao: null })
    },

    irParaPagina: async (pagina) => {
      const { livroAtivo, progresso } = get()
      if (!livroAtivo || !progresso) return
      const clamped = Math.max(1, Math.min(livroAtivo.totalPaginas, Math.round(pagina)))
      if (clamped === progresso.paginaAtual) return
      await persistProgress({ ...progresso, paginaAtual: clamped, updatedAt: Date.now() })
    },

    limparTarja: async (tarja) => {
      const { progresso } = get()
      if (!progresso) return
      if (progresso.tarjasLimpas.includes(tarja.id)) return
      await persistProgress({
        ...progresso,
        tarjasLimpas: [...progresso.tarjasLimpas, tarja.id],
        updatedAt: Date.now(),
      })
      set({ ultimaAcao: { tarjaId: tarja.id, tipo: 'limpar', label: tarja.label } })
      showToast(`Tarja limpa: ${tarja.label}`, true)
    },

    cobrirTarja: async (tarjaId) => {
      const { progresso, livroAtivo } = get()
      if (!progresso || !livroAtivo) return
      if (!progresso.tarjasLimpas.includes(tarjaId)) return
      const t =
        livroAtivo.tarjas.find((x) => x.id === tarjaId) ??
        progresso.tarjasCustom.find((x) => x.id === tarjaId)
      await persistProgress({
        ...progresso,
        tarjasLimpas: progresso.tarjasLimpas.filter((id) => id !== tarjaId),
        updatedAt: Date.now(),
      })
      set({ ultimaAcao: { tarjaId, tipo: 'cobrir', label: t?.label ?? 'Tarja' } })
      showToast('Tarja coberta novamente.', true)
    },

    desfazerUltimaAcao: async () => {
      const { ultimaAcao, progresso } = get()
      if (!ultimaAcao || !progresso) return
      if (ultimaAcao.tipo === 'limpar') {
        await persistProgress({
          ...progresso,
          tarjasLimpas: progresso.tarjasLimpas.filter((id) => id !== ultimaAcao.tarjaId),
          updatedAt: Date.now(),
        })
        showToast('Ação desfeita — tarja restaurada.')
      } else {
        const setL = new Set(progresso.tarjasLimpas)
        setL.add(ultimaAcao.tarjaId)
        await persistProgress({
          ...progresso,
          tarjasLimpas: Array.from(setL),
          updatedAt: Date.now(),
        })
        showToast('Ação desfeita.')
      }
    },

    adicionarTarjaCustom: async (dados) => {
      const { progresso } = get()
      if (!progresso) return
      const nova: Tarja = {
        ...dados,
        id: `manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        origem: 'manual',
      }
      await persistProgress({
        ...progresso,
        tarjasCustom: [...progresso.tarjasCustom, nova],
        updatedAt: Date.now(),
      })
      showToast(`Nova tarja criada: ${nova.label}`)
    },

    removerTarja: async (tarjaId) => {
      const { progresso } = get()
      if (!progresso) return
      const ehCustom = progresso.tarjasCustom.some((t) => t.id === tarjaId)
      await persistProgress({
        ...progresso,
        tarjasCustom: ehCustom
          ? progresso.tarjasCustom.filter((t) => t.id !== tarjaId)
          : progresso.tarjasCustom,
        tarjasRemovidasIds: ehCustom
          ? progresso.tarjasRemovidasIds
          : Array.from(new Set([...progresso.tarjasRemovidasIds, tarjaId])),
        tarjasLimpas: progresso.tarjasLimpas.filter((id) => id !== tarjaId),
        updatedAt: Date.now(),
      })
      showToast('Tarja removida.')
    },

    resetarPagina: async (pagina) => {
      const { livroAtivo, progresso } = get()
      if (!livroAtivo || !progresso) return
      const idsNaPag = new Set([
        ...livroAtivo.tarjas.filter((t) => t.pagina === pagina).map((t) => t.id),
        ...progresso.tarjasCustom.filter((t) => t.pagina === pagina).map((t) => t.id),
      ])
      await persistProgress({
        ...progresso,
        tarjasLimpas: progresso.tarjasLimpas.filter((id) => !idsNaPag.has(id)),
        updatedAt: Date.now(),
      })
      showToast(`Tarjas da página ${pagina} cobertas novamente.`)
    },

    resetarLivro: async () => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({
        ...progresso,
        tarjasLimpas: [],
        updatedAt: Date.now(),
      })
      showToast('Todas as tarjas do livro foram cobertas novamente.')
    },
  }
})
