import { and, eq } from 'drizzle-orm'
import type { DB } from './client'
import { progress, type ProgressStatus } from './schema'
import { listStudentDefis, type StudentDefi } from './assignments'
import { canArchive, isArchived, type ArchiveInput } from '@/lib/progress/archive'

export type StudentDefiSplit = {
  /** Défis sur lesquels l'élève doit encore travailler (ou terminés depuis moins de 7 jours, non archivés). */
  active: StudentDefi[]
  archived: StudentDefi[]
  statuses: Map<string, ProgressStatus>
  /** Défis terminés que l'élève peut archiver lui-même. */
  archivable: Set<string>
}

/** Défis de l'élève répartis entre l'accueil et « Défis archivés ». */
export async function splitStudentDefis(db: DB, studentId: string, nowMs: number): Promise<StudentDefiSplit> {
  const items = await listStudentDefis(db, studentId)
  const rows = await db.select({ activityId: progress.activityId, status: progress.status, validatedAt: progress.validatedAt, archivedAt: progress.archivedAt })
    .from(progress).where(eq(progress.studentId, studentId))
  const byActivity = new Map(rows.map((r) => [r.activityId, r]))
  const statuses = new Map(rows.map((r) => [r.activityId, r.status]))
  const input = (i: StudentDefi): ArchiveInput => {
    const r = byActivity.get(i.activityId)
    return { status: r?.status ?? 'not_started', dueAt: i.dueAt, validatedAt: r?.validatedAt ?? null, archivedAt: r?.archivedAt ?? null }
  }
  const active: StudentDefi[] = []
  const archived: StudentDefi[] = []
  const archivable = new Set<string>()
  for (const i of items) {
    if (isArchived(input(i), nowMs)) archived.push(i)
    else {
      active.push(i)
      if (canArchive(input(i), nowMs)) archivable.add(i.activityId)
    }
  }
  return { active, archived, statuses, archivable }
}

/** Archive un défi terminé de l'élève ; false s'il n'est pas (ou plus) terminé, ou pas donné à l'élève. */
export async function archiveStudentDefi(db: DB, studentId: string, activityId: string, at: Date): Promise<boolean> {
  const { archivable } = await splitStudentDefis(db, studentId, at.getTime())
  if (!archivable.has(activityId)) return false
  await db.insert(progress).values({ studentId, activityId }).onConflictDoNothing()
  await db.update(progress).set({ archivedAt: at.toISOString() })
    .where(and(eq(progress.studentId, studentId), eq(progress.activityId, activityId)))
  return true
}
