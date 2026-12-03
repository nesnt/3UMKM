export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      agent_categories: {
        Row: {
          code: string
          id: number
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          code: string
          id?: never
          name: string
          sort_order?: number
        }
        Update: {
          code?: string
          id?: never
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      agent_live_status: {
        Row: {
          agent_id: number
          business_id: string
          current_task_id: string | null
          state: Database["public"]["Enums"]["agent_state"]
          status_text: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agent_id: number
          business_id: string
          current_task_id?: string | null
          state?: Database["public"]["Enums"]["agent_state"]
          status_text?: string | null
          updated_at?: string
        }
        Update: {
          agent_id?: number
          business_id?: string
          current_task_id?: string | null
          state?: Database["public"]["Enums"]["agent_state"]
          status_text?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_live_status_business_id_agent_id_fkey"
            columns: ["business_id", "agent_id"]
            isOneToOne: true
            referencedRelation: "business_agents"
            referencedColumns: ["business_id", "agent_id"]
          },
          {
            foreignKeyName: "agent_live_status_business_id_current_task_id_fkey"
            columns: ["business_id", "current_task_id"]
            isOneToOne: false
            referencedRelation: "agent_tasks"
            referencedColumns: ["business_id", "id"]
          },
        ]
      }
      agent_preferences: {
        Row: {
          autonomy_mode: Database["public"]["Enums"]["autonomy_mode"]
          business_id: string
          tone: Database["public"]["Enums"]["agent_tone"]
          updated_at: string
          work_end: string
          work_start: string
        }
        ComputedFields: never
        Insert: {
          autonomy_mode?: Database["public"]["Enums"]["autonomy_mode"]
          business_id: string
          tone?: Database["public"]["Enums"]["agent_tone"]
          updated_at?: string
          work_end?: string
          work_start?: string
        }
        Update: {
          autonomy_mode?: Database["public"]["Enums"]["autonomy_mode"]
          business_id?: string
          tone?: Database["public"]["Enums"]["agent_tone"]
          updated_at?: string
          work_end?: string
          work_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_preferences_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_skills: {
        Row: {
          agent_id: number
          keyword: string
        }
        ComputedFields: never
        Insert: {
          agent_id: number
          keyword: string
        }
        Update: {
          agent_id?: number
          keyword?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_skills_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_tasks: {
        Row: {
          action: Database["public"]["Enums"]["task_action"]
          agent_id: number
          business_id: string
          completed_at: string | null
          created_at: string
          decided_at: string | null
          error_message: string | null
          id: string
          origin_message_id: number | null
          payload: NonNullable<Json>
          requires_approval: boolean
          result_summary: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action: Database["public"]["Enums"]["task_action"]
          agent_id: number
          business_id: string
          completed_at?: string | null
          created_at?: string
          decided_at?: string | null
          error_message?: string | null
          id?: string
          origin_message_id?: number | null
          payload?: NonNullable<Json>
          requires_approval?: boolean
          result_summary?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at?: string
        }
        Update: {
          action?: Database["public"]["Enums"]["task_action"]
          agent_id?: number
          business_id?: string
          completed_at?: string | null
          created_at?: string
          decided_at?: string | null
          error_message?: string | null
          id?: string
          origin_message_id?: number | null
          payload?: NonNullable<Json>
          requires_approval?: boolean
          result_summary?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_tasks_business_id_agent_id_fkey"
            columns: ["business_id", "agent_id"]
            isOneToOne: false
            referencedRelation: "business_agents"
            referencedColumns: ["business_id", "agent_id"]
          },
          {
            foreignKeyName: "agent_tasks_origin_message_id_fkey"
            columns: ["origin_message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      agents: {
        Row: {
          category_id: number
          character_accessory: string | null
          character_color: string
          code: string
          description: string
          id: number
          is_available: boolean
          name: string
          room_node: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          category_id: number
          character_accessory?: string | null
          character_color: string
          code: string
          description: string
          id?: never
          is_available?: boolean
          name: string
          room_node: string
          sort_order?: number
        }
        Update: {
          category_id?: number
          character_accessory?: string | null
          character_color?: string
          code?: string
          description?: string
          id?: never
          is_available?: boolean
          name?: string
          room_node?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "agents_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "agent_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      business_agents: {
        Row: {
          activated_at: string
          agent_id: number
          business_id: string
          is_active: boolean
        }
        ComputedFields: never
        Insert: {
          activated_at?: string
          agent_id: number
          business_id: string
          is_active?: boolean
        }
        Update: {
          activated_at?: string
          agent_id?: number
          business_id?: string
          is_active?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "business_agents_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_agents_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      business_problems: {
        Row: {
          business_id: string
          note: string | null
          problem_id: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          note?: string | null
          problem_id: number
        }
        Update: {
          business_id?: string
          note?: string | null
          problem_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "business_problems_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_problems_problem_id_fkey"
            columns: ["problem_id"]
            isOneToOne: false
            referencedRelation: "problem_options"
            referencedColumns: ["id"]
          },
        ]
      }
      business_templates: {
        Row: {
          business_type: Database["public"]["Enums"]["item_type"]
          code: string
          description: string | null
          id: number
          name: string
        }
        ComputedFields: never
        Insert: {
          business_type: Database["public"]["Enums"]["item_type"]
          code: string
          description?: string | null
          id?: never
          name: string
        }
        Update: {
          business_type?: Database["public"]["Enums"]["item_type"]
          code?: string
          description?: string | null
          id?: never
          name?: string
        }
        Relationships: []
      }
      businesses: {
        Row: {
          address: string | null
          city: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          onboarding_completed_at: string | null
          owner_id: string
          phone: string | null
          template_id: number | null
          timezone: string
          updated_at: string
          welcome_dismissed_at: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          onboarding_completed_at?: string | null
          owner_id: string
          phone?: string | null
          template_id?: number | null
          timezone?: string
          updated_at?: string
          welcome_dismissed_at?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          onboarding_completed_at?: string | null
          owner_id?: string
          phone?: string | null
          template_id?: number | null
          timezone?: string
          updated_at?: string
          welcome_dismissed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "businesses_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "businesses_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "business_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          agent_id: number | null
          content: string
          created_at: string
          id: number
          role: Database["public"]["Enums"]["chat_role"]
          session_id: string
        }
        ComputedFields: never
        Insert: {
          agent_id?: number | null
          content: string
          created_at?: string
          id?: never
          role: Database["public"]["Enums"]["chat_role"]
          session_id: string
        }
        Update: {
          agent_id?: number | null
          content?: string
          created_at?: string
          id?: never
          role?: Database["public"]["Enums"]["chat_role"]
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "chat_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_sessions: {
        Row: {
          business_id: string
          channel: Database["public"]["Enums"]["chat_channel"]
          created_at: string
          id: string
          title: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          channel?: Database["public"]["Enums"]["chat_channel"]
          created_at?: string
          id?: string
          title?: string | null
        }
        Update: {
          business_id?: string
          channel?: Database["public"]["Enums"]["chat_channel"]
          created_at?: string
          id?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_sessions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      files: {
        Row: {
          business_id: string
          created_at: string
          id: string
          mime_type: string
          original_name: string | null
          size_bytes: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          mime_type: string
          original_name?: string | null
          size_bytes: number
          storage_path: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          mime_type?: string
          original_name?: string | null
          size_bytes?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "files_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      generated_content: {
        Row: {
          agent_id: number | null
          body: string | null
          business_id: string
          created_at: string
          file_id: string | null
          id: string
          task_id: string | null
          title: string | null
          type: Database["public"]["Enums"]["content_type"]
        }
        ComputedFields: never
        Insert: {
          agent_id?: number | null
          body?: string | null
          business_id: string
          created_at?: string
          file_id?: string | null
          id?: string
          task_id?: string | null
          title?: string | null
          type: Database["public"]["Enums"]["content_type"]
        }
        Update: {
          agent_id?: number | null
          body?: string | null
          business_id?: string
          created_at?: string
          file_id?: string | null
          id?: string
          task_id?: string | null
          title?: string | null
          type?: Database["public"]["Enums"]["content_type"]
        }
        Relationships: [
          {
            foreignKeyName: "generated_content_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generated_content_business_id_file_id_fkey"
            columns: ["business_id", "file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["business_id", "id"]
          },
          {
            foreignKeyName: "generated_content_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generated_content_business_id_task_id_fkey"
            columns: ["business_id", "task_id"]
            isOneToOne: false
            referencedRelation: "agent_tasks"
            referencedColumns: ["business_id", "id"]
          },
        ]
      }
      message_attachments: {
        Row: {
          file_id: string
          message_id: number
        }
        ComputedFields: never
        Insert: {
          file_id: string
          message_id: number
        }
        Update: {
          file_id?: string
          message_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "message_attachments_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_attachments_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      problem_options: {
        Row: {
          code: string
          id: number
          label: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          code: string
          id?: never
          label: string
          sort_order?: number
        }
        Update: {
          code?: string
          id?: never
          label?: string
          sort_order?: number
        }
        Relationships: []
      }
      products: {
        Row: {
          business_id: string
          cost_price: number | null
          created_at: string
          deleted_at: string | null
          id: string
          is_low_stock: boolean | null
          item_type: Database["public"]["Enums"]["item_type"]
          min_stock: number | null
          name: string
          price: number
          sku: string | null
          stock_qty: number | null
          unit: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          cost_price?: number | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_low_stock?: never
          item_type?: Database["public"]["Enums"]["item_type"]
          min_stock?: number | null
          name: string
          price?: number
          sku?: string | null
          stock_qty?: number | null
          unit?: string | null
          updated_at?: string
        }
        Update: {
          business_id?: string
          cost_price?: number | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_low_stock?: never
          item_type?: Database["public"]["Enums"]["item_type"]
          min_stock?: number | null
          name?: string
          price?: number
          sku?: string | null
          stock_qty?: number | null
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          is_demo: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          id: string
          is_demo?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          is_demo?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      report_schedules: {
        Row: {
          business_id: string
          id: string
          is_active: boolean
          send_time: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          id?: string
          is_active?: boolean
          send_time: string
        }
        Update: {
          business_id?: string
          id?: string
          is_active?: boolean
          send_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_schedules_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          business_id: string
          created_at: string
          id: string
          movement_type: string
          note: string | null
          product_id: string
          qty_after: number
          qty_before: number
          qty_change: number
          source: string
          task_id: string | null
          transaction_id: string | null
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          movement_type: string
          note?: string | null
          product_id: string
          qty_after: number
          qty_before: number
          qty_change: number
          source?: string
          task_id?: string | null
          transaction_id?: string | null
          unit?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          movement_type?: string
          note?: string | null
          product_id?: string
          qty_after?: number
          qty_before?: number
          qty_change?: number
          source?: string
          task_id?: string | null
          transaction_id?: string | null
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "agent_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      transaction_categories: {
        Row: {
          business_id: string | null
          id: number
          name: string
          type: Database["public"]["Enums"]["txn_type"]
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          id?: never
          name: string
          type: Database["public"]["Enums"]["txn_type"]
        }
        Update: {
          business_id?: string | null
          id?: never
          name?: string
          type?: Database["public"]["Enums"]["txn_type"]
        }
        Relationships: [
          {
            foreignKeyName: "transaction_categories_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      transaction_items: {
        Row: {
          id: string
          product_id: string
          quantity: number
          transaction_id: string
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          product_id: string
          quantity: number
          transaction_id: string
          unit_price: number
        }
        Update: {
          id?: string
          product_id?: string
          quantity?: number
          transaction_id?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "transaction_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transaction_items_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount: number
          business_id: string
          category_id: number | null
          created_at: string
          description: string | null
          id: string
          receipt_file_id: string | null
          task_id: string | null
          transaction_date: string
          type: Database["public"]["Enums"]["txn_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id: string
          category_id?: number | null
          created_at?: string
          description?: string | null
          id?: string
          receipt_file_id?: string | null
          task_id?: string | null
          transaction_date?: string
          type: Database["public"]["Enums"]["txn_type"]
          updated_at?: string
        }
        Update: {
          amount?: number
          business_id?: string
          category_id?: number | null
          created_at?: string
          description?: string | null
          id?: string
          receipt_file_id?: string | null
          task_id?: string | null
          transaction_date?: string
          type?: Database["public"]["Enums"]["txn_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_business_id_receipt_file_id_fkey"
            columns: ["business_id", "receipt_file_id"]
            isOneToOne: false
            referencedRelation: "files"
            referencedColumns: ["business_id", "id"]
          },
          {
            foreignKeyName: "transactions_business_id_task_id_fkey"
            columns: ["business_id", "task_id"]
            isOneToOne: false
            referencedRelation: "agent_tasks"
            referencedColumns: ["business_id", "id"]
          },
          {
            foreignKeyName: "transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "transaction_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_connections: {
        Row: {
          business_id: string
          connected_at: string | null
          created_at: string
          last_checked_at: string | null
          phone_number: string
          provider: Database["public"]["Enums"]["wa_provider"]
          status: Database["public"]["Enums"]["wa_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          connected_at?: string | null
          created_at?: string
          last_checked_at?: string | null
          phone_number: string
          provider: Database["public"]["Enums"]["wa_provider"]
          status?: Database["public"]["Enums"]["wa_status"]
          updated_at?: string
        }
        Update: {
          business_id?: string
          connected_at?: string | null
          created_at?: string
          last_checked_at?: string | null
          phone_number?: string
          provider?: Database["public"]["Enums"]["wa_provider"]
          status?: Database["public"]["Enums"]["wa_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_connections_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      v_daily_financial_summary: {
        Row: {
          business_id: string | null
          day: string | null
          expense: number | null
          income: number | null
          net_profit: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "transactions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      is_my_business: { Args: { b: string }; Returns: boolean }
    }
    Enums: {
      agent_state: "idle" | "working" | "waiting_approval" | "resting"
      agent_tone: "casual" | "formal" | "friendly"
      autonomy_mode: "ask_first" | "allow_all"
      chat_channel: "web" | "whatsapp"
      chat_role: "user" | "assistant" | "system"
      content_type: "image" | "caption" | "document" | "report"
      item_type: "goods" | "service"
      task_action:
        | "create_transaction"
        | "update_transaction"
        | "delete_transaction"
        | "update_stock"
        | "generate_content"
        | "send_report"
        | "other"
      task_status:
        | "awaiting_approval"
        | "queued"
        | "in_progress"
        | "completed"
        | "rejected"
        | "failed"
      txn_type: "income" | "expense"
      wa_provider: "fonnte" | "meta_cloud" | "twilio"
      wa_status: "pending" | "connected" | "disconnected" | "error"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      agent_state: ["idle", "working", "waiting_approval", "resting"],
      agent_tone: ["casual", "formal", "friendly"],
      autonomy_mode: ["ask_first", "allow_all"],
      chat_channel: ["web", "whatsapp"],
      chat_role: ["user", "assistant", "system"],
      content_type: ["image", "caption", "document", "report"],
      item_type: ["goods", "service"],
      task_action: [
        "create_transaction",
        "update_transaction",
        "delete_transaction",
        "update_stock",
        "generate_content",
        "send_report",
        "other",
      ],
      task_status: [
        "awaiting_approval",
        "queued",
        "in_progress",
        "completed",
        "rejected",
        "failed",
      ],
      txn_type: ["income", "expense"],
      wa_provider: ["fonnte", "meta_cloud", "twilio"],
      wa_status: ["pending", "connected", "disconnected", "error"],
    },
  },
} as const
