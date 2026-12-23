/**
 * Tabela de Imersão 1d6 e as 6 tabelas estendidas oficiais (DM Yourself, pp. 47–50, 64).
 */
import { d, type Rng } from '../dice'
import {
  CABECALHO_VISAO_NPC,
  IMERSAO_BASICA,
  TABELA_OLFATO,
  TABELA_SENTIDO,
  TABELA_SOCIAL_COMUNICACAO,
  TABELA_SOCIAL_DE,
  TABELA_SOCIAL_FALA,
  TABELA_SOCIAL_GESTO,
  TABELA_SOCIAL_PARA,
  TABELA_SOM_ASSENTAMENTO,
  TABELA_SOM_SUBTERRANEO,
  TABELA_TATO_ONDE,
  TABELA_TATO_PARTE,
  TABELA_TATO_TEXTURA,
  TABELA_VISAO_COISA,
  TABELA_VISAO_MODO,
  TABELA_VISAO_NPC,
  type SentidoBasico,
  type SentidoId,
} from '../../content/rules-dmy/imersao'

export function rolarImersaoBasica(valorFisico?: number, rng?: Rng): SentidoBasico {
  const r =
    valorFisico !== undefined
      ? Math.max(1, Math.min(6, Math.floor(valorFisico)))
      : d(6, rng)
  return IMERSAO_BASICA[r - 1]
}

export interface OpcoesImersaoEstendida {
  ambienteSom?: 'assentamento' | 'subterraneo'
  modoVisao?: 'ambiente' | 'npc'
  incluirIntensidade?: boolean
}

export interface ResultadoImersaoEstendida {
  sentido: SentidoBasico
  titulo: string
  detalhe: string
  dados: string
}

export function rolarImersaoEstendida(
  sentidoId: SentidoId,
  opcoes: OpcoesImersaoEstendida = {},
  rng?: Rng
): ResultadoImersaoEstendida {
  const sentido = IMERSAO_BASICA[sentidoId - 1]

  switch (sentidoId) {
    case 1: {
      const lin = d(6, rng)
      const col = d(6, rng)
      const item = TABELA_OLFATO[lin - 1][col - 1]
      const intensidade = opcoes.incluirIntensidade ? d(10, rng) : null
      return {
        sentido,
        titulo: item,
        detalhe: intensidade
          ? `Cheiro de "${item}" (intensidade ${intensidade}/10 — 1 sutil, 10 avassalador).`
          : `Cheiro de "${item}".`,
        dados: intensidade ? `d6=${lin}, d6=${col}, d10=${intensidade}` : `d6=${lin}, d6=${col}`,
      }
    }
    case 2: {
      const ambiente = opcoes.ambienteSom ?? 'subterraneo'
      const tabela = ambiente === 'assentamento' ? TABELA_SOM_ASSENTAMENTO : TABELA_SOM_SUBTERRANEO
      const lin = d(8, rng)
      const col = d(6, rng)
      const item = tabela[lin - 1][col - 1]
      const vol = opcoes.incluirIntensidade ? d(10, rng) : null
      const rotAmb = ambiente === 'assentamento' ? 'Assentamento' : 'Subterrâneo / Ermos'
      return {
        sentido,
        titulo: item,
        detalhe: vol
          ? `${rotAmb}: "${item}" (volume ${vol}/10 — 1 mal audível, 10 ensurdecedor).`
          : `${rotAmb}: "${item}".`,
        dados: vol ? `d8=${lin}, d6=${col}, d10=${vol}` : `d8=${lin}, d6=${col}`,
      }
    }
    case 3: {
      const modo = opcoes.modoVisao ?? 'ambiente'
      if (modo === 'npc') {
        const lin = d(10, rng)
        const col = d(6, rng)
        const cab = CABECALHO_VISAO_NPC[col - 1]
        const item = TABELA_VISAO_NPC[lin - 1][col - 1]
        return {
          sentido,
          titulo: `${cab}: ${item}`,
          detalhe: `Detalhe visual do inimigo/NPC — ${cab}: "${item}".`,
          dados: `d10=${lin}, d6=${col}`,
        }
      }
      const r1 = d(20, rng)
      const r2 = d(20, rng)
      const coisa = TABELA_VISAO_COISA[r1 - 1]
      const onde = TABELA_VISAO_MODO[r2 - 1]
      return {
        sentido,
        titulo: `${coisa} ${onde}`,
        detalhe: `Você vê algo ${coisa.replace(/\.{3}$/, '').toLowerCase()} ${onde.replace(/^\.{3}/, '')}.`,
        dados: `1º d20=${r1}, 2º d20=${r2}`,
      }
    }
    case 4: {
      const rOnde = d(10, rng)
      const rTexLin = d(10, rng)
      const rTexCol = d(4, rng)
      const rParte = d(6, rng)
      const onde = TABELA_TATO_ONDE[rOnde - 1]
      const tex = TABELA_TATO_TEXTURA[rTexLin - 1][rTexCol - 1]
      const parte = TABELA_TATO_PARTE(rParte)
      return {
        sentido,
        titulo: `${tex} (${onde})`,
        detalhe: `Tato em ${parte.toLowerCase()} — origem: ${onde}; sensação/textura: "${tex}".`,
        dados: `d10=${rOnde}, d10=${rTexLin}, d4=${rTexCol}, d6=${rParte}`,
      }
    }
    case 5: {
      const rDe = d(6, rng)
      const rPara = d(6, rng)
      const rCom = d(6, rng)
      const de = TABELA_SOCIAL_DE[rDe - 1]
      const para = TABELA_SOCIAL_PARA[rPara - 1]
      const com = TABELA_SOCIAL_COMUNICACAO[rCom - 1]
      if (rCom <= 3) {
        const rFala = d(6, rng)
        const fala = TABELA_SOCIAL_FALA[rFala - 1]
        return {
          sentido,
          titulo: `${de} → ${para}: ${fala}`,
          detalhe: `${de} para ${para} — ${com}: "${fala}".`,
          dados: `d6=${rDe}, d6=${rPara}, d6=${rCom}, d6=${rFala}`,
        }
      }
      const rGLin = d(6, rng)
      const rGCol = d(6, rng)
      const gesto = TABELA_SOCIAL_GESTO[rGLin - 1][rGCol - 1]
      return {
        sentido,
        titulo: `${de} → ${para}: ${gesto}`,
        detalhe: `${de} para ${para} — ${com}: "${gesto}".`,
        dados: `d6=${rDe}, d6=${rPara}, d6=${rCom}, d6=${rGLin}, d6=${rGCol}`,
      }
    }
    case 6: {
      const lin = d(6, rng)
      const col = d(4, rng)
      const item = TABELA_SENTIDO[lin - 1][col - 1]
      return {
        sentido,
        titulo: item,
        detalhe: `Impressão interior / atmosfera: "${item}".`,
        dados: `d6=${lin}, d4=${col}`,
      }
    }
  }
}
