import 'fake-indexeddb/auto'
import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { DmYourselfDB, mapKey } from '../../src/data/db'
import { importarPacoteBuffer } from '../../src/data/pacoteImporter'
import { exportarBackupCompleto, importarBackupCompleto } from '../../src/data/backup/backupZip'
import { normalizarNomeCriatura } from '../../src/domain/minis/miniaturas'

describe('importação de pacote e backup completo ZIP', () => {
  let testDb: DmYourselfDB

  beforeEach(async () => {
    testDb = new DmYourselfDB(`dmy-test-${Math.random().toString(36).slice(2)}`)
    await testDb.open()
  })

  it('importa ZIP de teste, exporta backup completo com blobs/fog/rabiscos/acervo e restaura exatamente', async () => {
    const zipBytes = fs.readFileSync(path.resolve('public/demo/cripta_moleiro.zip'))
    const imp = await importarPacoteBuffer(zipBytes, 'cripta_moleiro.zip', testDb)
    expect(imp.ok).toBe(true)
    expect(imp.campanhaId).toBe('cripta_moleiro')
    expect(imp.imagensSalvas).toBe(1)

    // Simula uso real: altera progresso, fog PNG, rabisco S Pen, diário e acervo
    const prog = await testDb.progress.get('cripta_moleiro')
    expect(prog).toBeDefined()
    expect(prog!.cartoesDestravados).toEqual(['area_01']) // só a inicial destravada!
    await testDb.progress.update('cripta_moleiro', {
      ticks: 9,
      mascarasReveladas: { area_01: ['mask_a1_caderno'] },
      pinosPorMapa: { mapa_01: { x: 0.25, y: 0.72 } },
    })

    const fakePng = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4])
    const fKey = mapKey('cripta_moleiro', 'cap_01', 'mapa_01')
    await testDb.fog.put({
      key: fKey,
      campanhaId: 'cripta_moleiro',
      blob: new Blob([fakePng], { type: 'image/png' }),
      width: 600,
      height: 450,
      updatedAt: 12345,
    })
    await testDb.doodles.put({
      key: fKey,
      campanhaId: 'cripta_moleiro',
      tracos: [{ id: 't1', cor: '#d4a259', largura: 0.004, pontos: [{ x: 0.1, y: 0.1 }, { x: 0.2, y: 0.3 }] }],
      updatedAt: 12345,
    })
    await testDb.minis.add({
      criatura: 'Rato-Goblin Saqueador',
      nomeNormalizado: normalizarNomeCriatura('Rato-Goblin Saqueador'),
      quantidade: 2,
      tamanhoBase: 'Pequeno',
    })
    await testDb.journal.add({
      campanhaId: 'cripta_moleiro',
      createdAt: 99999,
      tipo: 'flashback',
      titulo: 'Preparação em flashback',
      detalhe: 'Comprou duas tochas extras na vila.',
    })

    // Exporta backup
    const backup = await exportarBackupCompleto(testDb)
    expect(backup.byteLength).toBeGreaterThan(1000)

    // Restaura em banco limpo
    const cleanDb = new DmYourselfDB(`dmy-clean-${Math.random().toString(36).slice(2)}`)
    await cleanDb.open()
    const rest = await importarBackupCompleto(backup, 'substituir', cleanDb)
    expect(rest.ok).toBe(true)
    expect(rest.resumo).toMatchObject({ campanhas: 1, capitulos: 1, mapas: 1, nevoas: 1, miniaturas: 1 })

    const p2 = await cleanDb.progress.get('cripta_moleiro')
    expect(p2?.ticks).toBe(9)
    expect(p2?.mascarasReveladas).toEqual({ area_01: ['mask_a1_caderno'] })
    expect(p2?.pinosPorMapa).toEqual({ mapa_01: { x: 0.25, y: 0.72 } })

    const fog2 = await cleanDb.fog.get(fKey)
    expect(fog2).toBeDefined()
    const fogBytes = new Uint8Array(await fog2!.blob.arrayBuffer())
    expect(Array.from(fogBytes)).toEqual(Array.from(fakePng))

    const d2 = await cleanDb.doodles.get(fKey)
    expect(d2?.tracos).toHaveLength(1)

    const m2 = await cleanDb.minis.toArray()
    expect(m2[0].quantidade).toBe(2)

    const j2 = await cleanDb.journal.toArray()
    expect(j2.some((x) => x.tipo === 'flashback')).toBe(true)
  })
})
