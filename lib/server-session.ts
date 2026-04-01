import { createMockSupabaseClient } from '@/lib/mock-supabase'

export async function getSessionUser() {
  return {
    supabase: createMockSupabaseClient(),
    user: {
      id: 'demo-user',
      nombre: 'Asesor Demo',
      role: 'admin',
      tienda_asignada: 'Manzana Usada',
    },
  }
}
