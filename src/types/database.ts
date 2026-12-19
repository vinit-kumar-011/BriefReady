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
      scope_baselines: {
        Row: { id: string; job_id: string; version: number; label: string; scope_revision: number; doc_revision: number; snapshot: NonNullable<Json>; created_at: string }
        Insert: { id?: string; job_id: string; version: number; label: string; scope_revision: number; doc_revision: number; snapshot: NonNullable<Json>; created_at?: string }
        Update: { id?: string; job_id?: string; version?: number; label?: string; scope_revision?: number; doc_revision?: number; snapshot?: NonNullable<Json>; created_at?: string }
        Relationships: [{ foreignKeyName: "scope_baselines_job_id_fkey"; columns: ["job_id"]; isOneToOne: false; referencedRelation: "jobs"; referencedColumns: ["id"] }]
      }
      events: {
        Row: {
          actor_id: string | null
          actor_kind: string
          created_at: string
          doc_revision: number
          id: string
          job_id: string
          payload: NonNullable<Json>
          scope_revision: number
          summary: string
          type: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_kind: string
          created_at?: string
          doc_revision: number
          id?: string
          job_id: string
          payload?: NonNullable<Json>
          scope_revision: number
          summary: string
          type: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          created_at?: string
          doc_revision?: number
          id?: string
          job_id?: string
          payload?: NonNullable<Json>
          scope_revision?: number
          summary?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          compiled_at: string | null
          created_at: string
          doc_revision: number
          id: string
          owner_id: string
          presentation: NonNullable<Json>
          scope_revision: number
          state: NonNullable<Json>
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          compiled_at?: string | null
          created_at?: string
          doc_revision?: number
          id?: string
          owner_id: string
          presentation?: NonNullable<Json>
          scope_revision?: number
          state?: NonNullable<Json>
          title: string
          updated_at?: string
        }
        Update: {
          compiled_at?: string | null
          created_at?: string
          doc_revision?: number
          id?: string
          owner_id?: string
          presentation?: NonNullable<Json>
          scope_revision?: number
          state?: NonNullable<Json>
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      questionnaires: {
        Row: {
          created_at: string
          id: string
          job_id: string
          questions: NonNullable<Json>
          revoked_at: string | null
          scope_revision: number
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          job_id: string
          questions: NonNullable<Json>
          revoked_at?: string | null
          scope_revision: number
          token_hash: string
        }
        Update: {
          created_at?: string
          id?: string
          job_id?: string
          questions?: NonNullable<Json>
          revoked_at?: string | null
          scope_revision?: number
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "questionnaires_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limits: {
        Row: {
          hits: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          hits: number
          key: string
          window_start: string
        }
        Update: {
          hits?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      responses: {
        Row: {
          answers: NonNullable<Json>
          application_results: NonNullable<Json>
          id: string
          questionnaire_id: string
          review_state: string
          reviewed_at: string | null
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          answers: NonNullable<Json>
          application_results?: NonNullable<Json>
          id?: string
          questionnaire_id: string
          review_state?: string
          reviewed_at?: string | null
          submitted_at?: string
        }
        Update: {
          answers?: NonNullable<Json>
          application_results?: NonNullable<Json>
          id?: string
          questionnaire_id?: string
          review_state?: string
          reviewed_at?: string | null
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "responses_questionnaire_id_fkey"
            columns: ["questionnaire_id"]
            isOneToOne: true
            referencedRelation: "questionnaires"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      br_apply_scope: {
        Args: {
          p_compiled: boolean
          p_event_type: string
          p_expected_scope_revision: number
          p_job_id: string
          p_next_state: Json
          p_owner_id: string
          p_summary: string
        }
        Returns: number
      }
      br_create_baseline: {
        Args: { p_expected_doc_revision: number; p_expected_scope_revision: number; p_job_id: string; p_label: string; p_owner_id: string; p_snapshot: Json }
        Returns: string
      }
      br_publish_next: {
        Args: { p_expected_scope_revision: number; p_job_id: string; p_owner_id: string; p_previous_questionnaire_id: string; p_questions: Json; p_token_hash: string }
        Returns: string
      }
      br_create_job: {
        Args: {
          p_initial_state: Json
          p_job_id: string
          p_owner_id: string
          p_title: string
        }
        Returns: string
      }
      br_edit_presentation: {
        Args: {
          p_expected_doc_revision: number
          p_job_id: string
          p_owner_id: string
          p_presentation: Json
          p_title: string
        }
        Returns: number
      }
      br_event: {
        Args: {
          p_actor_id: string
          p_actor_kind: string
          p_job_id: string
          p_payload: Json
          p_summary: string
          p_type: string
        }
        Returns: undefined
      }
      br_publish: {
        Args: {
          p_expected_scope_revision: number
          p_job_id: string
          p_owner_id: string
          p_questions: Json
          p_token_hash: string
        }
        Returns: string
      }
      br_rate_limit: {
        Args: { p_key: string; p_limit: number }
        Returns: boolean
      }
      br_review: {
        Args: {
          p_action: string
          p_application_results: Json
          p_expected_scope_revision: number
          p_job_id: string
          p_next_state: Json
          p_owner_id: string
          p_response_id: string
        }
        Returns: number
      }
      br_revoke: {
        Args: {
          p_job_id: string
          p_owner_id: string
          p_questionnaire_id: string
        }
        Returns: undefined
      }
      br_submit: {
        Args: { p_answers: Json; p_token_hash: string }
        Returns: string
      }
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
