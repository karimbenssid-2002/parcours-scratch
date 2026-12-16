import { describe, expect, it } from 'vitest'
import { AUTO_ARCHIVE_MS, canArchive, finishedAt, isArchived, type ArchiveInput } from '@/lib/progress/archive'

const NOW = Date.parse('2026-11-20T10:00:00.000Z')
const DAY = 24 * 60 * 60 * 1000
const iso = (ms: number) => new Date(ms).toISOString()
const d = (over: Partial<ArchiveInput>): ArchiveInput => ({ status: 'not_started', dueAt: null, validatedAt: null, archivedAt: null, ...over })

describe('finishedAt', () => {
  it('un défi validé est terminé à la date de validation', () => {
    expect(finishedAt(d({ status: 'validated', validatedAt: iso(NOW - DAY) }), NOW)).toBe(iso(NOW - DAY))
  })

  it('un défi dont l’échéance est passée est terminé à l’échéance (non rendu, non réussi, presque)', () => {
    for (const status of ['not_submitted', 'needs_work', 'almost', 'in_progress', 'not_started'] as const)
      expect(finishedAt(d({ status, dueAt: iso(NOW - DAY) }), NOW)).toBe(iso(NOW - DAY))
  })

  it('n’est pas terminé : échéance future ou absente, ou copie en attente du professeur', () => {
    expect(finishedAt(d({ status: 'needs_work', dueAt: iso(NOW + DAY) }), NOW)).toBeNull()
    expect(finishedAt(d({ status: 'needs_work' }), NOW)).toBeNull()
    expect(finishedAt(d({ status: 'submitted', dueAt: iso(NOW - DAY) }), NOW)).toBeNull()
  })
})

describe('isArchived', () => {
  it('archivé automatiquement 7 jours après la fin', () => {
    const v = (days: number) => d({ status: 'validated', validatedAt: iso(NOW - days * DAY) })
    expect(isArchived(v(6.9), NOW)).toBe(false)
    expect(isArchived(v(7), NOW)).toBe(true)
    expect(isArchived(d({ status: 'not_submitted', dueAt: iso(NOW - AUTO_ARCHIVE_MS) }), NOW)).toBe(true)
  })

  it('archivé tout de suite par l’élève après la fin', () => {
    expect(isArchived(d({ status: 'validated', validatedAt: iso(NOW - DAY), archivedAt: iso(NOW - 1000) }), NOW)).toBe(true)
  })

  it('un archivage d’avant la dernière fin ne compte plus (défi rouvert)', () => {
    // Archivé à l'échéance, puis délai accordé : le défi revient sur l'accueil.
    expect(isArchived(d({ status: 'not_submitted', dueAt: iso(NOW + DAY), archivedAt: iso(NOW - DAY) }), NOW)).toBe(false)
    // Validé plus tard : l'ancien archivage est antérieur à la validation.
    expect(isArchived(d({ status: 'validated', validatedAt: iso(NOW - 1000), archivedAt: iso(NOW - DAY) }), NOW)).toBe(false)
  })

  it('canArchive suit finishedAt', () => {
    expect(canArchive(d({ status: 'validated', validatedAt: iso(NOW) }), NOW)).toBe(true)
    expect(canArchive(d({ status: 'in_progress' }), NOW)).toBe(false)
  })
})
