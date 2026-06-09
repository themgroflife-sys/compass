export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      clients: {
        Row: { created_at: string; id: string; name: string }
        Insert: { created_at?: string; id?: string; name: string }
        Update: { created_at?: string; id?: string; name?: string }
        Relationships: []
      }
      embeddings: {
        Row: {
          content: string
          created_at: string
          embedding: string | null
          id: string
          project_id: string | null
          source_id: string | null
          source_type: string
        }
        Insert: {
          content: string
          created_at?: string
          embedding?: string | null
          id?: string
          project_id?: string | null
          source_id?: string | null
          source_type: string
        }
        Update: {
          content?: string
          created_at?: string
          embedding?: string | null
          id?: string
          project_id?: string | null
          source_id?: string | null
          source_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "embeddings_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      meetings: {
        Row: {
          client_id: string | null
          created_at: string
          external_id: string | null
          id: string
          occurred_at: string | null
          organizer: string | null
          project_id: string | null
          source: Database["public"]["Enums"]["meeting_source"]
          title: string | null
        }
        Insert: {
          client_id?: string | null
          created_at?: string
          external_id?: string | null
          id?: string
          occurred_at?: string | null
          organizer?: string | null
          project_id?: string | null
          source: Database["public"]["Enums"]["meeting_source"]
          title?: string | null
        }
        Update: {
          client_id?: string | null
          created_at?: string
          external_id?: string | null
          id?: string
          occurred_at?: string | null
          organizer?: string | null
          project_id?: string | null
          source?: Database["public"]["Enums"]["meeting_source"]
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meetings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetings_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          auth_user_id: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          role: string
          slack_user_id: string | null
        }
        Insert: {
          auth_user_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          role?: string
          slack_user_id?: string | null
        }
        Update: {
          auth_user_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          role?: string
          slack_user_id?: string | null
        }
        Relationships: []
      }
      minutes: {
        Row: {
          approved_by: string | null
          created_at: string
          decisions: Json
          discussion: Json
          generated_by: string
          id: string
          meeting_id: string
          next_actions: Json
          summary: string | null
          title: string | null
          version: number
        }
        Insert: {
          approved_by?: string | null
          created_at?: string
          decisions?: Json
          discussion?: Json
          generated_by?: string
          id?: string
          meeting_id: string
          next_actions?: Json
          summary?: string | null
          title?: string | null
          version?: number
        }
        Update: {
          approved_by?: string | null
          created_at?: string
          decisions?: Json
          discussion?: Json
          generated_by?: string
          id?: string
          meeting_id?: string
          next_actions?: Json
          summary?: string | null
          title?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "minutes_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "minutes_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      project_members: {
        Row: { member_id: string; project_id: string; role: string }
        Insert: { member_id: string; project_id: string; role?: string }
        Update: { member_id?: string; project_id?: string; role?: string }
        Relationships: [
          {
            foreignKeyName: "project_members_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          client_id: string
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          name: string
          origin_meeting_id: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["project_status"]
          updated_at: string
        }
        Insert: {
          client_id: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          name: string
          origin_meeting_id?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          name?: string
          origin_meeting_id?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_origin_meeting_fk"
            columns: ["origin_meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      task_dependencies: {
        Row: { depends_on: string; task_id: string }
        Insert: { depends_on: string; task_id: string }
        Update: { depends_on?: string; task_id?: string }
        Relationships: [
          {
            foreignKeyName: "task_dependencies_depends_on_fkey"
            columns: ["depends_on"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_dependencies_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_notifications: {
        Row: {
          created_at: string
          id: string
          slack_channel: string | null
          slack_message_ts: string | null
          status: string
          task_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          slack_channel?: string | null
          slack_message_ts?: string | null
          status?: string
          task_id: string
        }
        Update: {
          created_at?: string
          id?: string
          slack_channel?: string | null
          slack_message_ts?: string | null
          status?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_notifications_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          approved_by: string | null
          assignee_member_id: string | null
          assignee_name: string | null
          created_at: string
          created_by: string
          description: string | null
          due_date: string | null
          id: string
          owner_kind: Database["public"]["Enums"]["owner_type"]
          priority: Database["public"]["Enums"]["priority"]
          project_id: string
          source_meeting_id: string | null
          source_quote: string | null
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
        }
        Insert: {
          approved_by?: string | null
          assignee_member_id?: string | null
          assignee_name?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          owner_kind?: Database["public"]["Enums"]["owner_type"]
          priority?: Database["public"]["Enums"]["priority"]
          project_id: string
          source_meeting_id?: string | null
          source_quote?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at?: string
        }
        Update: {
          approved_by?: string | null
          assignee_member_id?: string | null
          assignee_name?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          owner_kind?: Database["public"]["Enums"]["owner_type"]
          priority?: Database["public"]["Enums"]["priority"]
          project_id?: string
          source_meeting_id?: string | null
          source_quote?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_assignee_member_id_fkey"
            columns: ["assignee_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_source_meeting_id_fkey"
            columns: ["source_meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      transcripts: {
        Row: {
          created_at: string
          id: string
          meeting_id: string
          raw_payload: Json | null
          segments: Json
          source: Database["public"]["Enums"]["meeting_source"]
        }
        Insert: {
          created_at?: string
          id?: string
          meeting_id: string
          raw_payload?: Json | null
          segments?: Json
          source: Database["public"]["Enums"]["meeting_source"]
        }
        Update: {
          created_at?: string
          id?: string
          meeting_id?: string
          raw_payload?: Json | null
          segments?: Json
          source?: Database["public"]["Enums"]["meeting_source"]
        }
        Relationships: [
          {
            foreignKeyName: "transcripts_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: { [_ in never]: never }
    Functions: { [_ in never]: never }
    Enums: {
      meeting_source: "plaud" | "tldv" | "manual"
      owner_type: "self" | "delegated" | "unknown"
      priority: "high" | "medium" | "low"
      project_status: "planned" | "active" | "on_hold" | "done" | "archived"
      task_status: "todo" | "in_progress" | "blocked" | "done" | "cancelled"
    }
    CompositeTypes: { [_ in never]: never }
  }
}
