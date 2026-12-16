import { describe, expect, it } from 'vitest'
import { and, eq } from 'drizzle-orm'
import { testDb } from '../helpers/db'
import { createTeacher } from '@/lib/db/teachers'
import { createStudent } from '@/lib/db/students'
import { addEmailsToClass, createClass } from '@/lib/db/classes'
import { createActivity, setActivityStatus } from '@/lib/db/activities'
import { addAssignments, setAssignmentDue } from '@/lib/db/assignments'
import { progress } from '@/lib/db/schema'
import { archiveStudentDefi, splitStudentDefis } from '@/lib/db/archives'

const NOW = new Date('2026-11-20T10:00:00.000Z')
const DAY = 24 * 60 * 60 * 1000
const ago = (days: number) => new Date(NOW.getTime() - days * DAY).toISOString()

async function setup() {
  const db = await testDb()
  const prof = await createTeacher(db, { email: 'emma.test@malraux-rabat.org', username: 'emma.test', firstName: 'Emma', lastName: 'Test', role: 'prof' })
  const make = async (title: string) => {
    const { id } = await createActivity(db, { title })
    await setActivityStatus(db, id, 'published')
    return id
  }
  const ids = { encours: await make('En cours'), valide: await make('Validé'), vieux: await make('Vieux'), expire: await make('Expiré') }
  const c = await createClass(db, prof.id, { name: '6e A', level: '6' })
  const alice = await createStudent(db, { email: 'alice.exemple@malraux-rabat.org' })
  await addEmailsToClass(db, c.id, [alice.email])
  await addAssignments(db, c.id, Object.values(ids))
  await db.insert(progress).values([
    { studentId: alice.id, activityId: ids.encours, status: 'in_progress' },
    { studentId: alice.id, activityId: ids.valide, status: 'validated', validatedAt: ago(1) },
    { studentId: alice.id, activityId: ids.vieux, status: 'validated', validatedAt: ago(8) },
    { studentId: alice.id, activityId: ids.expire, status: 'not_submitted' },
  ])
  await setAssignmentDue(db, c.id, ids.expire, ago(2))
  return { db, ids, alice }
}

describe('défis archivés', () => {
  it('sépare l’accueil des archives (automatique après 7 jours) et liste les défis archivables', async () => {
    const { db, ids, alice } = await setup()
    const split = await splitStudentDefis(db, alice.id, NOW.getTime())
    expect(split.active.map((d) => d.activityId)).toEqual([ids.encours, ids.valide, ids.expire])
    expect(split.archived.map((d) => d.activityId)).toEqual([ids.vieux])
    expect([...split.archivable].sort()).toEqual([ids.valide, ids.expire].sort())
  })

  it('l’élève archive un défi terminé, pas un défi en cours', async () => {
    const { db, ids, alice } = await setup()
    expect(await archiveStudentDefi(db, alice.id, ids.encours, NOW)).toBe(false)
    expect(await archiveStudentDefi(db, alice.id, ids.valide, NOW)).toBe(true)
    expect(await archiveStudentDefi(db, alice.id, ids.expire, NOW)).toBe(true)
    const split = await splitStudentDefis(db, alice.id, NOW.getTime())
    expect(split.active.map((d) => d.activityId)).toEqual([ids.encours])
    expect(split.archived).toHaveLength(3)
    const [row] = await db.select().from(progress).where(and(eq(progress.studentId, alice.id), eq(progress.activityId, ids.encours)))
    expect(row.archivedAt).toBeNull()
  })
})
