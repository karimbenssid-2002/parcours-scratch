'use server'
import { revalidatePath } from 'next/cache'
import { requireStudent } from '@/lib/auth/session'
import { getDb } from '@/lib/db/client'
import { archiveStudentDefi } from '@/lib/db/archives'
import { now } from '@/lib/clock'

/** Bouton « Archiver » d'un défi terminé (validé ou expiré) sur l'accueil. */
export async function archiveDefiAction(activityId: string): Promise<void> {
  const student = await requireStudent()
  if (typeof activityId !== 'string' || activityId.length > 100) return
  await archiveStudentDefi(getDb(), student.id, activityId, now())
  revalidatePath('/', 'layout')
}
