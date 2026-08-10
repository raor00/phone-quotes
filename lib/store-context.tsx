'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { PostgrestError } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth-context'
import type { Database } from '@/lib/supabase/schema.types'
import { buildRuleInsertPayload, buildRuleUpdatePayload } from '@/lib/store/rule-payloads'

type RuleRow = Database['public']['Tables']['quotation_rules']['Row']
type RuleInsert = Database['public']['Tables']['quotation_rules']['Insert']
type RuleUpdate = Database['public']['Tables']['quotation_rules']['Update']

interface StoreContextValue {
  effectiveStore: string
  rules: RuleRow[]
  loadingRules: boolean
  rulesError: string | null
  syncRules: () => Promise<void>
  createRule: (input: RuleInsert) => Promise<RuleRow | null>
  updateRule: (id: string, input: RuleUpdate, expectedUpdatedAt?: string) => Promise<RuleRow | null>
  disableRule: (id: string, expectedUpdatedAt?: string) => Promise<void>
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined)

function toMessage(error: PostgrestError | Error | unknown) {
  if (error && typeof error === 'object' && 'message' in error) {
    return String(error.message)
  }
  return 'No fue posible sincronizar las reglas de cotización'
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, session } = useAuth()
  const [rules, setRules] = useState<RuleRow[]>([])
  const [loadingRules, setLoadingRules] = useState(false)
  const [rulesError, setRulesError] = useState<string | null>(null)
  const [sessionOwnerId, setSessionOwnerId] = useState<string | null>(null)

  const effectiveStore = user?.tienda_asignada || 'Todas'

  const syncRules = useCallback(async () => {
    if (!session || !user) {
      setRules([])
      setRulesError(null)
      return
    }

    setLoadingRules(true)
    setRulesError(null)

    try {
      const supabase = createClient()

      const { data, error } = await supabase
        .from('quotation_rules')
        .select('*')
        .eq('active', true)
        .order('priority', { ascending: true })
        .order('updated_at', { ascending: false })

      if (error) {
        throw error
      }

      setRules(data ?? [])
      setSessionOwnerId(user.id)
    } catch (error) {
      setRulesError(toMessage(error))
    } finally {
      setLoadingRules(false)
    }
  }, [session, user])

  const createRule = useCallback(async (input: RuleInsert) => {
    const supabase = createClient()

    const { data, error } = await supabase
      .from('quotation_rules')
      .insert(buildRuleInsertPayload(input))
      .select('*')
      .single()

    if (error) {
      setRulesError(toMessage(error))
      return null
    }

    setRules((prev) => [...prev, data].sort((a, b) => a.priority - b.priority))
    return data
  }, [])

  const updateRule = useCallback(async (id: string, input: RuleUpdate, expectedUpdatedAt?: string) => {
    const supabase = createClient()
    let updateQuery = supabase
      .from('quotation_rules')
      .update(buildRuleUpdatePayload(input))
      .eq('id', id)

    if (expectedUpdatedAt) {
      updateQuery = updateQuery.eq('updated_at', expectedUpdatedAt)
    }

    const { data, error } = await updateQuery.select('*').single()

    if (error) {
      setRulesError(toMessage(error))
      return null
    }

    setRules((prev) => prev.map((rule) => (rule.id === id ? data : rule)).sort((a, b) => a.priority - b.priority))
    return data
  }, [])

  const disableRule = useCallback(async (id: string, expectedUpdatedAt?: string) => {
    await updateRule(
      id,
      {
        active: false,
      },
      expectedUpdatedAt
    )

    setRules((prev) => prev.filter((rule) => rule.id !== id))
  }, [updateRule])

  useEffect(() => {
    const nextOwnerId = session?.user.id ?? null

    if (sessionOwnerId && nextOwnerId && sessionOwnerId !== nextOwnerId) {
      queueMicrotask(() => {
        setRules([])
        setRulesError(null)
      })
    }

    if (!nextOwnerId) {
      queueMicrotask(() => {
        setRules([])
        setSessionOwnerId(null)
        setRulesError(null)
      })
      return
    }

    const syncTimer = window.setTimeout(() => {
      void syncRules()
    }, 0)

    return () => {
      window.clearTimeout(syncTimer)
    }
  }, [session?.user.id, sessionOwnerId, syncRules])

  const value = useMemo<StoreContextValue>(
    () => ({
      effectiveStore,
      rules,
      loadingRules,
      rulesError,
      syncRules,
      createRule,
      updateRule,
      disableRule,
    }),
    [effectiveStore, rules, loadingRules, rulesError, syncRules, createRule, updateRule, disableRule]
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const context = useContext(StoreContext)
  if (!context) {
    throw new Error('useStore must be used within <StoreProvider>')
  }
  return context
}
