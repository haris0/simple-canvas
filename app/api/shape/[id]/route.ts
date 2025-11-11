import { createClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)
  const { id } = await params;
  const shape = await request.json()

  const { data, error } = await supabase
    .from('shapes')
    .update({ object: shape })
    .eq('id', id)
    .select()

  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  return Response.json({ shape: data?.[0] })
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)
  const { id } = await params

  const { error } = await supabase.from('shapes').delete().eq('id', id)

  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  return Response.json({ success: true })
}
