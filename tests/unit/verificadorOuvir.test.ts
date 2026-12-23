import { describe, expect, it } from 'vitest'
import type { Cartao } from '../../src/domain/schema/pacote'
import {
  MENSAGEM_NADA_ENCONTRADO,
  avaliarOuvirEmPortas,
  verificarSala,
} from '../../src/domain/rules/verificador'

const salaComSegredos: Cartao = {
  id: 'a2',
  tipo: 'sala',
  titulo_neutro: 'Área 2',
  titulo_original_oculto: 'Corredor',
  texto_caixa_visivel: 'Um corredor.',
  saidas_visiveis: [],
  saidas_ocultas: [],
  blocos_mascarados: [
    { id: 'm_armadilha', tipo: 'segredo_neutro', rotulo: 'Detalhes', condicao: null, conteudo: 'Armadilha!' },
    { id: 'm_porta', tipo: 'segredo_neutro', rotulo: 'Detalhes', condicao: null, conteudo: 'Porta secreta!' },
    { id: 'm_ouvir', tipo: 'segredo_neutro', rotulo: 'Detalhes', condicao: null, conteudo: 'Vozes!' },
  ],
  testes_silenciosos: [
    { id: 't1', pericia: 'Percepção', cd: 14, revela_mascara_id: 'm_armadilha' },
    { id: 't2', pericia: 'Investigação', cd: 15, revela_mascara_id: 'm_porta' },
    { id: 't3', pericia: 'Ouvir', cd: 15, revela_mascara_id: 'm_ouvir' },
  ],
}

const salaVazia: Cartao = {
  id: 'a1',
  tipo: 'sala',
  titulo_neutro: 'Área 1',
  titulo_original_oculto: '',
  texto_caixa_visivel: 'Vazia.',
  saidas_visiveis: [],
  saidas_ocultas: [],
  blocos_mascarados: [],
  testes_silenciosos: [],
}

describe('verificador silencioso e ouvir em portas', () => {
  it('retorna mensagem idêntica em falha e em sala vazia', () => {
    const falha = verificarSala(salaComSegredos, new Set(), 'Percepção', 13)
    const vazia = verificarSala(salaVazia, new Set(), 'Percepção', 25)
    expect(falha.revelouIds).toEqual([])
    expect(vazia.revelouIds).toEqual([])
    expect(falha.mensagem).toBe(MENSAGEM_NADA_ENCONTRADO)
    expect(vazia.mensagem).toBe(MENSAGEM_NADA_ENCONTRADO)
  })

  it('destrava apenas a máscara correspondente quando atinge a CD', () => {
    const r = verificarSala(salaComSegredos, new Set(), 'Percepção', 14)
    expect(r.revelouIds).toEqual(['m_armadilha'])
    // Genérico não deve destravar Ouvir em portas automaticamente
    const gen = verificarSala(salaComSegredos, new Set(['m_armadilha']), 'Genérico', 20)
    expect(gen.revelouIds).toEqual(['m_porta'])
  })

  it('classifica faixas oficiais de Ouvir em Portas e revela pista de áudio do alvo', () => {
    expect(avaliarOuvirEmPortas(9).faixa).toBe('nada')
    expect(avaliarOuvirEmPortas(10).faixa).toBe('combate_ativo')
    expect(avaliarOuvirEmPortas(15, salaComSegredos, new Set())).toMatchObject({
      faixa: 'conversa_normal',
      revelouIds: ['m_ouvir'],
    })
    expect(avaliarOuvirEmPortas(20).faixa).toBe('passos_ou_dormindo')
  })
})
