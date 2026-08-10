export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export interface Database {
  public: {
    Tables: {
      stores: {
        Row: {
          id: string
          code: string
          name: string
          active: boolean
          created_at: string
        }
        Insert: {
          id?: string
          code: string
          name: string
          active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          code?: string
          name?: string
          active?: boolean
          created_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          id: string
          full_name: string
          role: 'admin' | 'manager' | 'seller'
          assigned_store_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          full_name: string
          role: 'admin' | 'manager' | 'seller'
          assigned_store_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          full_name?: string
          role?: 'admin' | 'manager' | 'seller'
          assigned_store_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'profiles_assigned_store_id_fkey'
            columns: ['assigned_store_id']
            isOneToOne: false
            referencedRelation: 'stores'
            referencedColumns: ['id']
          },
        ]
      }
      operator_store_access: {
        Row: {
          profile_id: string
          store_id: string
        }
        Insert: {
          profile_id: string
          store_id: string
        }
        Update: {
          profile_id?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'operator_store_access_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'operator_store_access_store_id_fkey'
            columns: ['store_id']
            isOneToOne: false
            referencedRelation: 'stores'
            referencedColumns: ['id']
          },
        ]
      }
      products: {
        Row: {
          id: string
          modelo: string
          tienda: string
          gb: number | null
          precio_venta: number
        }
        Insert: {
          id?: string
          modelo: string
          tienda: string
          gb?: number | null
          precio_venta: number
        }
        Update: {
          id?: string
          modelo?: string
          tienda?: string
          gb?: number | null
          precio_venta?: number
        }
        Relationships: [
          {
            foreignKeyName: 'products_tienda_fkey'
            columns: ['tienda']
            isOneToOne: false
            referencedRelation: 'stores'
            referencedColumns: ['id']
          },
        ]
      }
      quotation_rules: {
        Row: {
          id: string
          active: boolean
          model: string
          question_key: string
          operator: 'eq' | 'lt' | 'lte' | 'gt' | 'gte' | 'contains' | 'truthy' | 'falsy'
          match_value: string | null
          deduction_type: 'percent' | 'fixed'
          deduction_value: number
          priority: number
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          active?: boolean
          model: string
          question_key: string
          operator: 'eq' | 'lt' | 'lte' | 'gt' | 'gte' | 'contains' | 'truthy' | 'falsy'
          match_value?: string | null
          deduction_type: 'percent' | 'fixed'
          deduction_value: number
          priority?: number
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          active?: boolean
          model?: string
          question_key?: string
          operator?: 'eq' | 'lt' | 'lte' | 'gt' | 'gte' | 'contains' | 'truthy' | 'falsy'
          match_value?: string | null
          deduction_type?: 'percent' | 'fixed'
          deduction_value?: number
          priority?: number
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      quotation_image_assets: {
        Row: {
          id: string
          model: string
          question_key: string
          asset_path: string
          active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          model: string
          question_key: string
          asset_path: string
          active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          model?: string
          question_key?: string
          asset_path?: string
          active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      quotations: {
        Row: {
          id: string
          operator_id: string
          store_id: string
          fecha: string
          cliente_nombre: string
          cliente_cedula: string
          vendedor_nombre: string
          imei: string
          modelo: string
          gb: number
          bateria: number
          precio_venta_referencia: number
          precio_recepcion: number
          puntaje: number
          detalles: Json
          observaciones: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          operator_id: string
          store_id: string
          fecha: string
          cliente_nombre: string
          cliente_cedula: string
          vendedor_nombre: string
          imei: string
          modelo: string
          gb: number
          bateria: number
          precio_venta_referencia: number
          precio_recepcion: number
          puntaje: number
          detalles?: Json
          observaciones?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          operator_id?: string
          store_id?: string
          fecha?: string
          cliente_nombre?: string
          cliente_cedula?: string
          vendedor_nombre?: string
          imei?: string
          modelo?: string
          gb?: number
          bateria?: number
          precio_venta_referencia?: number
          precio_recepcion?: number
          puntaje?: number
          detalles?: Json
          observaciones?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'quotations_operator_id_fkey'
            columns: ['operator_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'quotations_store_id_fkey'
            columns: ['store_id']
            isOneToOne: false
            referencedRelation: 'stores'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

export type PublicSchema = Database['public']
export type PublicTables = PublicSchema['Tables']
