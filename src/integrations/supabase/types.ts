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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      admins: {
        Row: {
          user_id: string
        }
        ComputedFields: never
        Insert: {
          user_id: string
        }
        Update: {
          user_id?: string
        }
        Relationships: []
      }
      appointments: {
        Row: {
          created_at: string
          customer_email: string | null
          customer_name: string
          customer_notes: string | null
          customer_phone: string
          end_time: string
          id: string
          reminder_key: string | null
          service_id: string
          start_time: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_email?: string | null
          customer_name: string
          customer_notes?: string | null
          customer_phone: string
          end_time: string
          id?: string
          reminder_key?: string | null
          service_id: string
          start_time: string
          status?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          customer_email?: string | null
          customer_name?: string
          customer_notes?: string | null
          customer_phone?: string
          end_time?: string
          id?: string
          reminder_key?: string | null
          service_id?: string
          start_time?: string
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appointments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      blocked_times: {
        Row: {
          created_at: string
          end_datetime: string
          id: string
          reason: string | null
          start_datetime: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_datetime: string
          id?: string
          reason?: string | null
          start_datetime: string
        }
        Update: {
          created_at?: string
          end_datetime?: string
          id?: string
          reason?: string | null
          start_datetime?: string
        }
        Relationships: []
      }
      clinic_details: {
        Row: {
          accessibility_contact: string
          address: string
          email: string
          id: boolean
          owner_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accessibility_contact?: string
          address?: string
          email?: string
          id?: boolean
          owner_name?: string
          updated_at?: string
        }
        Update: {
          accessibility_contact?: string
          address?: string
          email?: string
          id?: boolean
          owner_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      closed_days: {
        Row: {
          date: string
          is_closed: boolean
          kind: string
          reason: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          date: string
          is_closed?: boolean
          kind: string
          reason: string
          updated_at?: string
        }
        Update: {
          date?: string
          is_closed?: boolean
          kind?: string
          reason?: string
          updated_at?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          is_active: boolean
          name: string
          price: number
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name: string
          price: number
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string
          price?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          id: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          id: string
          phone?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          phone?: string
        }
        Relationships: []
      }
      reminder_failures: {
        Row: {
          appointment_id: string
          created_at: string
          id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          created_at?: string
          id?: string
          reason: string
        }
        Update: {
          appointment_id?: string
          created_at?: string
          id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminder_failures_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      reminder_runs: {
        Row: {
          checked: number
          error: string | null
          failed: number
          id: string
          ran_at: string
          scheduled: number
        }
        ComputedFields: never
        Insert: {
          checked?: number
          error?: string | null
          failed?: number
          id?: string
          ran_at?: string
          scheduled?: number
        }
        Update: {
          checked?: number
          error?: string | null
          failed?: number
          id?: string
          ran_at?: string
          scheduled?: number
        }
        Relationships: []
      }
      service_areas: {
        Row: {
          covers_group: boolean
          group_name: string
          id: string
          minutes: number | null
          name: string
          service_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          covers_group?: boolean
          group_name: string
          id?: string
          minutes?: number | null
          name: string
          service_id: string
          sort_order?: number
        }
        Update: {
          covers_group?: boolean
          group_name?: string
          id?: string
          minutes?: number | null
          name?: string
          service_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "service_areas_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          aftercare: string | null
          created_at: string
          description: string | null
          duration_minutes: number
          id: string
          important_info: string | null
          is_active: boolean
          name: string
          preparation: string | null
          price: number
          sort_order: number
          suitable_for: string | null
        }
        ComputedFields: never
        Insert: {
          aftercare?: string | null
          created_at?: string
          description?: string | null
          duration_minutes: number
          id?: string
          important_info?: string | null
          is_active?: boolean
          name: string
          preparation?: string | null
          price: number
          sort_order?: number
          suitable_for?: string | null
        }
        Update: {
          aftercare?: string | null
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          important_info?: string | null
          is_active?: boolean
          name?: string
          preparation?: string | null
          price?: number
          sort_order?: number
          suitable_for?: string | null
        }
        Relationships: []
      }
      site_access: {
        Row: {
          created_at: string
          email: string
          name: string
          notified_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          name?: string
          notified_at?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          email?: string
          name?: string
          notified_at?: string | null
          status?: string
        }
        Relationships: []
      }
      site_mode: {
        Row: {
          dev_mode: boolean
          id: boolean
          notify_email: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          dev_mode?: boolean
          id?: boolean
          notify_email?: string
          updated_at?: string
        }
        Update: {
          dev_mode?: boolean
          id?: boolean
          notify_email?: string
          updated_at?: string
        }
        Relationships: []
      }
      special_hours: {
        Row: {
          created_at: string
          date: string
          end_time: string
          id: string
          is_working: boolean
          start_time: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          end_time: string
          id?: string
          is_working?: boolean
          start_time: string
        }
        Update: {
          created_at?: string
          date?: string
          end_time?: string
          id?: string
          is_working?: boolean
          start_time?: string
        }
        Relationships: []
      }
      working_hours: {
        Row: {
          day_of_week: number
          end_time: string
          id: string
          is_working: boolean
          start_time: string
        }
        ComputedFields: never
        Insert: {
          day_of_week: number
          end_time: string
          id?: string
          is_working?: boolean
          start_time: string
        }
        Update: {
          day_of_week?: number
          end_time?: string
          id?: string
          is_working?: boolean
          start_time?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      book_appointment_verified: {
        Args: {
          p_area_ids?: string[]
          p_email: string
          p_name: string
          p_notes: string
          p_phone: string
          p_service_id: string
          p_start: string
          p_user_id: string
        }
        Returns: {
          appointment_end: string
          appointment_start: string
          id: string
          price: number
          service_name: string
        }[]
      }
      cancel_my_appointment: {
        Args: { appointment_id: string }
        Returns: undefined
      }
      day_windows: {
        Args: { target_date: string }
        Returns: {
          win_end: string
          win_start: string
        }[]
      }
      get_busy_range: {
        Args: { from_date: string; to_date: string }
        Returns: {
          slot_end: string
          slot_start: string
        }[]
      }
      get_busy_slots: {
        Args: { target_date: string }
        Returns: {
          slot_end: string
          slot_start: string
        }[]
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_closed_date: { Args: { d: string }; Returns: boolean }
      list_public_services: {
        Args: Record<PropertyKey, never>
        Returns: {
          aftercare: string
          description: string
          duration_minutes: number
          id: string
          important_info: string
          is_active: boolean
          name: string
          preparation: string
          price: number
          sort_order: number
          suitable_for: string
        }[]
      }
      my_appointments: {
        Args: Record<PropertyKey, never>
        Returns: {
          end_time: string
          id: string
          service_active: boolean
          service_id: string
          service_name: string
          start_time: string
          status: string
        }[]
      }
      set_date_closed: {
        Args: { p_closed: boolean; p_date: string }
        Returns: undefined
      }
      set_day_hours: {
        Args: { p_closed: boolean; p_day: number; p_ranges: Json }
        Returns: undefined
      }
      set_special_hours: {
        Args: { p_closed: boolean; p_date: string; p_ranges: Json }
        Returns: undefined
      }
      timemultirange: { Args: Record<PropertyKey, never>; Returns: unknown }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
