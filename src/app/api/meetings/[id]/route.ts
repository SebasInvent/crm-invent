import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireOrg } from '@/lib/api-auth'
import { getServiceRoleClient } from '@/lib/supabase'

/**
 * PATCH /api/meetings/[id] → cambia estado / datos del evento.
 * DELETE /api/meetings/[id] → elimina.
 */
const patchSchema = z.object({
  status: z.enum(['scheduled', 'completed', 'cancelled']).optional(),
  title: z.string().max(300).optional(),
  description: z.string().max(5000).optional().nullable(),
  scheduled_at: z.string().optional(),
  meeting_link: z.string().max(1000).optional().nullable(),
})

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const org = await requireOrg()
  if (org.error) return org.error

  let parsed: z.infer<typeof patchSchema>
  try {
    parsed = patchSchema.parse(await request.json())
  } catch (err) {
    return NextResponse.json(
      { error: 'Invalid body', details: err instanceof Error ? err.message : 'parse failed' },
      { status: 400 },
    )
  }

  const supabase = getServiceRoleClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.from('meetings') as any)
    .update(parsed)
    .eq('id', params.id)
    .eq('org_id', org.orgId)
    .select('*')
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true, meeting: data })
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const org = await requireOrg()
  if (org.error) return org.error

  const supabase = getServiceRoleClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from('meetings') as any).delete().eq('id', params.id).eq('org_id', org.orgId)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
