import { createClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'

export async function GET() {
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)
  const { data, error } = await supabase.from('shapes').select()

  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  return Response.json({ shapes: data })
}

export async function POST(request: Request) {
  const cookieStore = cookies()
  const supabase = createClient(cookieStore)
  const shape = await request.json()

  const { id, ...object } = shape

  const { data, error } = await supabase
    .from('shapes')
    .insert([
      { id, object },
    ])
    .select()

  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  return Response.json({ shape: data?.[0] })
}
