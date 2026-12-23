/**
 * Configurações da campanha, voz TTS e Exportar / Importar Backup Completo (.zip).
 */
import { useEffect, useRef, useState } from 'react'
import { Download, FolderPlus, Upload, Volume2 } from 'lucide-react'
import { DIFICULDADES, type Dificuldade } from '../../content/rules-dmy/dificuldade'
import { exportarBackupBlob, importarBackupCompleto } from '../../data/backup/backupZip'
import { importarPacoteArquivo } from '../../data/pacoteImporter'
import { falarTexto, listarVozes, type VozDisponivel } from '../../services/tts'
import { exportarArquivoZip } from '../../services/fileExport'
import { useAppStore } from '../../stores/useAppStore'
import { Drawer } from '../../ui/Overlay'

interface SettingsDrawerProps {
  open: boolean
  onClose: () => void
  apenasBackup?: boolean
  onBackupRestaurado?: () => void
}

export function SettingsDrawer({
  open,
  onClose,
  apenasBackup = false,
  onBackupRestaurado,
}: SettingsDrawerProps) {
  const { campanha, atualizarConfig, definirDificuldade, setToast, carregarCampanha } = useAppStore()
  const [vozes, setVozes] = useState<VozDisponivel[]>([])
  const [modoImport, setModoImport] = useState<'substituir' | 'mesclar'>('substituir')
  const [statusBackup, setStatusBackup] = useState<string | null>(null)
  const backupFileRef = useRef<HTMLInputElement | null>(null)
  const capFileRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (!open || apenasBackup) return
    void listarVozes().then(setVozes)
  }, [open, apenasBackup])

  const handleExportar = async () => {
    try {
      const blob = await exportarBackupBlob()
      const data = new Date().toISOString().slice(0, 10)
      const nome = `dm-yourself-backup-${data}.zip`
      const modo = await exportarArquivoZip(blob, nome)
      setStatusBackup(
        modo === 'shared'
          ? 'Menu nativo aberto para salvar ou compartilhar o backup.'
          : 'Backup ZIP exportado com sucesso.'
      )
    } catch {
      setStatusBackup('Não foi possível exportar o backup neste dispositivo.')
    }
  }

  const handleImportarBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const buf = await file.arrayBuffer()
    const res = await importarBackupCompleto(buf, modoImport)
    if (res.ok) {
      setStatusBackup(
        `Backup restaurado (${res.resumo?.campanhas ?? 0} campanha(s), ${res.resumo?.nevoas ?? 0} névoa(s), ${res.resumo?.miniaturas ?? 0} miniatura(s)).`
      )
      setToast('Backup restaurado com sucesso!')
      onBackupRestaurado?.()
    } else {
      setStatusBackup(res.erro ?? 'Falha ao restaurar backup.')
    }
  }

  const handleImportarCapitulo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const res = await importarPacoteArquivo(file)
    if (res.ok && res.campanhaId) {
      setToast(`Capítulo importado (${res.resumo?.cartoes ?? 0} cartões).`)
      await carregarCampanha(res.campanhaId)
    } else {
      setStatusBackup('Falha técnica ao importar capítulo. Verifique o arquivo na Biblioteca.')
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={apenasBackup ? 'Backup Completo' : 'Configurações & Backup'}
      subtitle={apenasBackup ? 'Exportar ou restaurar todos os dados offline' : campanha?.nome}
    >
      <div className="space-y-6 pb-6">
        {!apenasBackup && campanha && (
          <>
            {/* Dificuldade */}
            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Dificuldade</h3>
              <div className="grid grid-cols-3 gap-2">
                {(['facil', 'normal', 'dificil'] as Dificuldade[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => void definirDificuldade(d)}
                    className={`touch-btn-sm rounded-xl border text-xs font-semibold ${
                      campanha.dificuldade === d
                        ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {DIFICULDADES[d].nome}
                  </button>
                ))}
              </div>
              <ul className="space-y-1 rounded-xl bg-[var(--bg-inset)] p-3 text-[11px] text-[var(--text-secondary)]">
                {DIFICULDADES[campanha.dificuldade].extras.map((ex) => (
                  <li key={ex}>• {ex}</li>
                ))}
              </ul>
            </section>

            {/* Regras e Toggles */}
            <section className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Regras opcionais</h3>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
                <input
                  type="checkbox"
                  checked={campanha.config.registroTempoAtivo}
                  onChange={(e) => void atualizarConfig({ registroTempoAtivo: e.target.checked })}
                  className="mt-0.5 h-5 w-5 accent-[var(--accent-amber)]"
                />
                <span>
                  <strong className="block text-[var(--text-primary)]">Registro de Tempo em Ticks</strong>
                  <span className="text-[var(--text-secondary)]">
                    Libera mais de 3 comportamentos de tempo, mas cada ação/sala nova soma +1 tick (checagem a cada 12 ticks).
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
                <input
                  type="checkbox"
                  checked={campanha.config.moralProbabilistica}
                  onChange={(e) => void atualizarConfig({ moralProbabilistica: e.target.checked })}
                  className="mt-0.5 h-5 w-5 accent-[var(--accent-amber)]"
                />
                <span>
                  <strong className="block text-[var(--text-primary)]">Moral probabilística (&lt; 50% PV)</strong>
                  <span className="text-[var(--text-secondary)]">
                    Substitui a fuga fixa em 33% por cara ou coroa abaixo de metade dos PV iniciais da luta.
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
                <input
                  type="checkbox"
                  checked={campanha.config.modoSPenExclusivo}
                  onChange={(e) => void atualizarConfig({ modoSPenExclusivo: e.target.checked })}
                  className="mt-0.5 h-5 w-5 accent-[var(--accent-blue)]"
                />
                <span>
                  <strong className="block text-[var(--text-primary)]">Só S Pen desenha no mapa</strong>
                  <span className="text-[var(--text-secondary)]">
                    Rejeição de palma: toque com dedo apenas move/dá zoom; apenas a caneta apaga névoa ou rabisca.
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
                <input
                  type="checkbox"
                  checked={Boolean(campanha.config.keepAwake)}
                  onChange={(e) => void atualizarConfig({ keepAwake: e.target.checked })}
                  className="mt-0.5 h-5 w-5 accent-[var(--accent-amber)]"
                />
                <span>
                  <strong className="block text-[var(--text-primary)]">Manter tela acesa na mesa</strong>
                  <span className="text-[var(--text-secondary)]">
                    Impede o tablet de bloquear a tela automaticamente enquanto a mesa estiver aberta.
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
                <input
                  type="checkbox"
                  checked={Boolean(campanha.config.mapaADireita)}
                  onChange={(e) => void atualizarConfig({ mapaADireita: e.target.checked })}
                  className="mt-0.5 h-5 w-5 accent-[var(--accent-amber)]"
                />
                <span>
                  <strong className="block text-[var(--text-primary)]">Mapa à direita (modo canhoto)</strong>
                  <span className="text-[var(--text-secondary)]">
                    Inverte os lados na tela dividida em paisagem (cartão à esquerda, mapa à direita).
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
                <input
                  type="checkbox"
                  checked={campanha.config.exigirBindingDecision !== false}
                  onChange={(e) => void atualizarConfig({ exigirBindingDecision: e.target.checked })}
                  className="mt-0.5 h-5 w-5 accent-[var(--accent-amber)]"
                />
                <span>
                  <strong className="block text-[var(--text-primary)]">Exigir Binding Decision antes de liberar sala</strong>
                  <span className="text-[var(--text-secondary)]">
                    Esconde testes, detalhes ocultos e encontros até você firmar sua decisão (ou tocar em Seguir Padrão).
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
                <input
                  type="checkbox"
                  checked={Boolean(campanha.config.nevoaGuiaSuave)}
                  onChange={(e) => void atualizarConfig({ nevoaGuiaSuave: e.target.checked })}
                  className="mt-0.5 h-5 w-5 accent-[var(--accent-amber)]"
                />
                <span>
                  <strong className="block text-[var(--text-primary)]">Névoa com Guia Suave (86% opaca)</strong>
                  <span className="text-[var(--text-secondary)]">
                    Deixa o contorno das paredes levemente visível sob a névoa para ajudar a apagar só a sala atual (p. 25).
                  </span>
                </span>
              </label>
            </section>

            {/* TTS */}
            <section className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Leitura em voz alta (TTS)</h3>
              <div className="flex gap-2">
                {[0.85, 1.0, 1.15].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => void atualizarConfig({ ttsRate: r })}
                    className={`touch-btn-sm flex-1 rounded-xl border text-xs font-medium ${
                      campanha.config.ttsRate === r
                        ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {r}×
                  </button>
                ))}
              </div>
              {vozes.length > 0 && (
                <select
                  value={campanha.config.ttsVoiceUri}
                  onChange={(e) => void atualizarConfig({ ttsVoiceUri: e.target.value })}
                  aria-label="Voz TTS"
                  className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-xs"
                >
                  <option value="">Voz padrão (pt-BR)</option>
                  {vozes.map((v) => (
                    <option key={v.uri} value={v.uri}>
                      {v.nome} ({v.lang})
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() =>
                  void falarTexto('A escada desce para a escuridão silenciosa.', {
                    rate: campanha.config.ttsRate,
                    voiceUri: campanha.config.ttsVoiceUri,
                  })
                }
                className="touch-btn-sm inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs"
              >
                <Volume2 className="h-4 w-4 text-[var(--accent-amber)]" />
                Testar voz
              </button>
            </section>

            {/* Adicionar capítulo */}
            <section className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Capítulos</h3>
              <input
                ref={capFileRef}
                type="file"
                accept=".zip,.json"
                onChange={handleImportarCapitulo}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => capFileRef.current?.click()}
                className="touch-btn-sm inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-medium"
              >
                <FolderPlus className="h-4 w-4 text-[var(--accent-amber)]" />
                Importar novo pacote de capítulo (.zip / .json)
              </button>
            </section>
          </>
        )}

        {/* Backup completo */}
        <section className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Backup Completo (.zip)
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Inclui progresso, máscaras reveladas, estado da Fog of War (PNG), rabiscos S Pen, mapas, contadores, diário e acervo global de miniaturas.
          </p>

          <button
            type="button"
            onClick={() => void handleExportar()}
            className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-amber)] text-sm font-semibold text-[#111318]"
          >
            <Download className="h-4 w-4" />
            Exportar Backup Completo (.zip)
          </button>

          <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setModoImport('substituir')}
                className={`rounded-lg border py-2 font-medium ${
                  modoImport === 'substituir'
                    ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                Substituir tudo
              </button>
              <button
                type="button"
                onClick={() => setModoImport('mesclar')}
                className={`rounded-lg border py-2 font-medium ${
                  modoImport === 'mesclar'
                    ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                Mesclar campanhas
              </button>
            </div>
            <input
              ref={backupFileRef}
              type="file"
              accept=".zip,application/zip"
              onChange={handleImportarBackup}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => backupFileRef.current?.click()}
              className="touch-btn-sm inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-semibold"
            >
              <Upload className="h-4 w-4 text-[var(--accent-amber)]" />
              Importar Backup (.zip)
            </button>
          </div>

          {statusBackup && (
            <p className="rounded-xl border border-[var(--accent-green)]/40 bg-[var(--accent-green)]/10 p-3 text-xs text-[var(--text-primary)]">
              {statusBackup}
            </p>
          )}
        </section>
      </div>
    </Drawer>
  )
}
