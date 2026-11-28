/**
 * Tipos do banco no formato do `supabase gen types typescript`.
 * Mantidos à mão até existir projeto Supabase; depois, regenere com:
 *   npx supabase gen types typescript --local > lib/supabase/database.types.ts
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Timestamps = { created_at: string; updated_at: string };

export type Database = {
  __InternalSupabase: { PostgrestVersion: "12" };
  public: {
    Tables: {
      schools: {
        Row: Timestamps & {
          id: string;
          name: string;
          slug: string;
          settings: Json;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          settings?: Json;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Update: { name?: string; settings?: Json };
        Relationships: [];
      };
      profiles: {
        Row: Timestamps & {
          id: string;
          school_id: string;
          role: Database["public"]["Enums"]["user_role"];
          display_name: string;
          avatar_url: string | null;
          status: Database["public"]["Enums"]["profile_status"];
          deleted_at: string | null;
        };
        Insert: {
          id: string;
          school_id: string;
          role: Database["public"]["Enums"]["user_role"];
          display_name: string;
          avatar_url?: string | null;
          status?: Database["public"]["Enums"]["profile_status"];
        };
        Update: {
          display_name?: string;
          avatar_url?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          status?: Database["public"]["Enums"]["profile_status"];
          deleted_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      profile_private: {
        Row: Timestamps & { profile_id: string; school_id: string; birth_date: string | null };
        Insert: { profile_id: string; school_id: string; birth_date?: string | null };
        Update: { birth_date?: string | null };
        Relationships: [
          {
            foreignKeyName: "profile_private_profile_id_school_id_fkey";
            columns: ["profile_id", "school_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id", "school_id"];
          },
        ];
      };
      guardians_students: {
        Row: Timestamps & {
          id: string;
          school_id: string;
          guardian_id: string;
          student_id: string;
          relationship: string | null;
        };
        Insert: {
          school_id: string;
          guardian_id: string;
          student_id: string;
          relationship?: string | null;
        };
        Update: { relationship?: string | null };
        Relationships: [
          {
            foreignKeyName: "guardians_students_guardian_id_school_id_fkey";
            columns: ["guardian_id", "school_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id", "school_id"];
          },
          {
            foreignKeyName: "guardians_students_student_id_school_id_fkey";
            columns: ["student_id", "school_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id", "school_id"];
          },
        ];
      };
      invitations: {
        Row: Timestamps & {
          id: string;
          school_id: string;
          role: Database["public"]["Enums"]["user_role"];
          display_name: string;
          email: string | null;
          phone: string | null;
          birth_date: string | null;
          student_id: string | null;
          token_hash: string;
          expires_at: string;
          accepted_at: string | null;
          accepted_by: string | null;
          revoked_at: string | null;
          created_by: string;
        };
        Insert: {
          school_id: string;
          role: Database["public"]["Enums"]["user_role"];
          display_name: string;
          email?: string | null;
          phone?: string | null;
          birth_date?: string | null;
          student_id?: string | null;
          token_hash: string;
          expires_at: string;
          created_by: string;
        };
        Update: never;
        Relationships: [];
      };
      consents: {
        Row: Timestamps & {
          id: string;
          school_id: string;
          student_id: string;
          granted_by: string;
          type: Database["public"]["Enums"]["consent_type"];
          policy_version: string;
          granted_at: string;
          revoked_at: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          school_id: string;
          actor_id: string | null;
          action: string;
          target_table: string | null;
          target_id: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      get_invitation_preview: {
        Args: { p_token_hash: string };
        Returns: {
          invitation_id: string;
          school_name: string;
          role: Database["public"]["Enums"]["user_role"];
          display_name: string;
          email: string | null;
          phone: string | null;
          is_minor: boolean;
        }[];
      };
      accept_invitation: {
        Args: { p_token_hash: string; p_user_id: string; p_accept_terms: boolean; p_policy_version: string };
        Returns: { profile_id: string; status: Database["public"]["Enums"]["profile_status"] }[];
      };
      revoke_invitation: { Args: { p_invitation_id: string }; Returns: undefined };
      grant_consent: {
        Args: {
          p_student_id: string;
          p_type: Database["public"]["Enums"]["consent_type"];
          p_policy_version: string;
        };
        Returns: string;
      };
      revoke_consent: { Args: { p_consent_id: string }; Returns: undefined };
      log_audit: {
        Args: { p_action: string; p_target_table?: string; p_target_id?: string; p_metadata?: Json };
        Returns: undefined;
      };
    };
    Enums: {
      user_role: "student" | "guardian" | "teacher" | "coordinator" | "director" | "secretary" | "admin";
      profile_status: "pending_consent" | "active" | "suspended";
      consent_type: "platform_use" | "ai_features" | "voice_features";
    };
    CompositeTypes: { [_ in never]: never };
  };
};
