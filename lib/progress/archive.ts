import type { ProgressStatus } from '@/lib/db/schema'

/** Un défi terminé quitte l'accueil de lui-même 7 jours après sa fin, si l'élève ne l'a pas archivé avant. */
export const AUTO_ARCHIVE_MS = 7 * 24 * 60 * 60 * 1000

export type ArchiveInput = {
  status: ProgressStatus
  dueAt: string | null
  validatedAt: string | null
  archivedAt: string | null
}

/**
 * Date de fin d'un défi, ou null s'il n'est pas terminé :
 * validé (date de la validation), ou expiré (échéance passée, défi ni validé ni en attente du professeur).
 */
export function finishedAt({ status, dueAt, validatedAt }: ArchiveInput, nowMs: number): string | null {
  if (status === 'validated') return validatedAt ?? dueAt ?? new Date(0).toISOString()
  if (status === 'submitted') return null // copie en attente du professeur : pas encore terminé
  if (dueAt && Date.parse(dueAt) <= nowMs) return dueAt
  return null
}

/** Le défi peut être archivé par l'élève (bouton « Archiver »). */
export const canArchive = (d: ArchiveInput, nowMs: number) => finishedAt(d, nowMs) !== null

/**
 * Défi rangé dans « Défis archivés ». Un archivage manuel antérieur à la fin (défi rouvert puis terminé
 * à nouveau, délai accordé) ne compte plus : seul compte celui fait après la dernière fin.
 */
export function isArchived(d: ArchiveInput, nowMs: number): boolean {
  const end = finishedAt(d, nowMs)
  if (!end) return false
  if (d.archivedAt && d.archivedAt >= end) return true
  return nowMs - Date.parse(end) >= AUTO_ARCHIVE_MS
}
