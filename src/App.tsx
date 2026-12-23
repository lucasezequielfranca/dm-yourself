import { Component, useEffect, useState, type ReactNode } from 'react'
import { solicitarPersistenciaArmazenamento } from './data/db'
import { useAppStore } from './stores/useAppStore'
import { LibraryPage } from './features/library/LibraryPage'
import { TablePage } from './features/table/TablePage'
import { MinisDrawer } from './features/minis/MinisDrawer'
import { SettingsDrawer } from './features/settings/SettingsDrawer'

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Erro inesperado na interface.' }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-[var(--bg-obsidian)] p-6 text-center text-[var(--text-primary)]">
          <h1 className="text-lg font-bold text-[var(--accent-amber)]">Ocorreu um erro técnico</h1>
          <p className="max-w-md text-xs text-[var(--text-secondary)]">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="touch-btn rounded-xl bg-[var(--accent-amber)] px-5 text-sm font-semibold text-[#111318]"
          >
            Recarregar aplicativo
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

export default function App() {
  const { campanha, carregarCampanha, fecharCampanha, toast, setToast } = useAppStore()
  const [abrirResumo, setAbrirResumo] = useState(false)
  const [minisGlobalOpen, setMinisGlobalOpen] = useState(false)
  const [backupGlobalOpen, setBackupGlobalOpen] = useState(false)

  useEffect(() => {
    void solicitarPersistenciaArmazenamento()
  }, [])

  const handleAbrirCampanha = async (campanhaId: string, mostrarResumo: boolean) => {
    setAbrirResumo(mostrarResumo)
    await carregarCampanha(campanhaId)
  }

  return (
    <AppErrorBoundary>
      <div className="h-full w-full overflow-hidden bg-[var(--bg-obsidian)] text-[var(--text-primary)]">
        {campanha ? (
          <TablePage
            abrirResumoInicial={abrirResumo}
            onVoltarBiblioteca={() => {
              setAbrirResumo(false)
              fecharCampanha()
            }}
          />
        ) : (
          <>
            <LibraryPage
              onAbrirCampanha={handleAbrirCampanha}
              onAbrirMiniaturasGlobal={() => setMinisGlobalOpen(true)}
              onAbrirBackupGlobal={() => setBackupGlobalOpen(true)}
            />
            <MinisDrawer
              open={minisGlobalOpen}
              onClose={() => setMinisGlobalOpen(false)}
              modoGlobal
            />
            <SettingsDrawer
              open={backupGlobalOpen}
              onClose={() => setBackupGlobalOpen(false)}
              apenasBackup
            />
          </>
        )}

        {/* Toast global (canto inferior direito para nunca cobrir mapa, abas ou dock) */}
        {toast && (
          <div
            role="status"
            onClick={() => setToast(null)}
            className="fixed right-4 bottom-20 z-[60] max-w-[min(360px,88vw)] cursor-pointer rounded-xl border border-[var(--accent-amber)]/55 bg-[#1b1814]/95 px-4 py-2.5 text-left text-xs leading-snug font-medium text-[var(--text-primary)] shadow-[0_8px_28px_rgba(0,0,0,0.75)] backdrop-blur-md min-[900px]:bottom-4"
          >
            {toast}
          </div>
        )}
      </div>
    </AppErrorBoundary>
  )
}
