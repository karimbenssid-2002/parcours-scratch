import { Archive } from 'lucide-react'
import { requireStudent } from '@/lib/auth/session'
import { getDb } from '@/lib/db/client'
import { splitStudentDefis } from '@/lib/db/archives'
import { now } from '@/lib/clock'
import { ensureClosed } from '@/lib/deadlines/ensure'
import { ActivityCard } from '@/components/eleve/ActivityCard'

export const metadata = { title: 'Défis archivés' }

/** Défis terminés (validés ou expirés), rangés par l'élève ou automatiquement 7 jours après leur fin. */
export default async function ArchivesPage() {
  const student = await requireStudent()
  await ensureClosed()
  const nowMs = now().getTime()
  const { archived, statuses } = await splitStudentDefis(getDb(), student.id, nowMs)
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[40px] font-semibold leading-tight tracking-[-0.02em] md:text-[46px]">Défis archivés</h1>
        <p className="mt-1 text-muted">Tes défis terminés : validés ou dont la date limite est passée. Ils sont rangés ici automatiquement 7 jours après leur fin.</p>
      </div>
      {archived.length === 0 ? (
        <div className="glass p-8 text-center">
          <Archive className="mx-auto size-10 text-primary-soft" aria-hidden />
          <p className="mt-3 text-2xl font-semibold">Aucun défi archivé</p>
          <p className="text-muted">Quand un défi est terminé, tu peux l’archiver depuis « Mes défis ».</p>
        </div>
      ) : (
        <section aria-label="Défis archivés" className="glass overflow-hidden">
          <ul>
            {archived.map((item) => (
              <li key={item.activityId}>
                <ActivityCard item={item} status={statuses.get(item.activityId) ?? 'not_started'} nowMs={nowMs} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
