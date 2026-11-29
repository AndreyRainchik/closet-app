
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '17.1'
  }
  "public": {
          Tables: {
            "ai_log": {
                  Row: {
                    "created_at": string,"duration_ms": number | null,"error": string | null,"fn": string,"id": number,"input_tokens": number | null,"model": string,"output_tokens": number | null,"provider": string,"request": Json | null,"response": Json | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"duration_ms"?: number | null,"error"?: string | null,"fn": string,"id"?: never,"input_tokens"?: number | null,"model": string,"output_tokens"?: number | null,"provider": string,"request"?: Json | null,"response"?: Json | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"duration_ms"?: number | null,"error"?: string | null,"fn"?: string,"id"?: never,"input_tokens"?: number | null,"model"?: string,"output_tokens"?: number | null,"provider"?: string,"request"?: Json | null,"response"?: Json | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"daily_picks": {
                  Row: {
                    "candidates": NonNullable<Json>,"chosen_index": number | null,"chosen_outfit_id": string | null,"created_at": string,"date": string,"feedback": Database["public"]['Enums']["pick_feedback"] | null,"id": string,"reason": string | null,"updated_at": string,"user_id": string,"weather": Json | null
                  }
                  ComputedFields: never
                  Insert: {
                    "candidates"?: NonNullable<Json>,"chosen_index"?: number | null,"chosen_outfit_id"?: string | null,"created_at"?: string,"date": string,"feedback"?: Database["public"]['Enums']["pick_feedback"] | null,"id"?: string,"reason"?: string | null,"updated_at"?: string,"user_id"?: string,"weather"?: Json | null
                  }
                  Update: {
                    "candidates"?: NonNullable<Json>,"chosen_index"?: number | null,"chosen_outfit_id"?: string | null,"created_at"?: string,"date"?: string,"feedback"?: Database["public"]['Enums']["pick_feedback"] | null,"id"?: string,"reason"?: string | null,"updated_at"?: string,"user_id"?: string,"weather"?: Json | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "daily_picks_chosen_outfit_id_user_id_fkey"
      columns: ["chosen_outfit_id","user_id"]
isOneToOne: false
      referencedRelation: "outfits"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"intake_drafts": {
                  Row: {
                    "ai_meta": Json | null,"created_at": string,"cutout_path": string | null,"error": string | null,"id": string,"photo_path": string,"source": Json | null,"source_url": string | null,"status": Database["public"]['Enums']["draft_status"],"tags": Json | null,"thumb_path": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_meta"?: Json | null,"created_at"?: string,"cutout_path"?: string | null,"error"?: string | null,"id": string,"photo_path": string,"source"?: Json | null,"source_url"?: string | null,"status"?: Database["public"]['Enums']["draft_status"],"tags"?: Json | null,"thumb_path"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "ai_meta"?: Json | null,"created_at"?: string,"cutout_path"?: string | null,"error"?: string | null,"id"?: string,"photo_path"?: string,"source"?: Json | null,"source_url"?: string | null,"status"?: Database["public"]['Enums']["draft_status"],"tags"?: Json | null,"thumb_path"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"items": {
                  Row: {
                    "ai_raw": Json | null,"brand": string | null,"category": string,"colors": (string)[],"created_at": string,"cutout_url": string | null,"formality": number,"id": string,"material": string | null,"name": string | null,"pattern": string | null,"photo_url": string | null,"price": number | null,"purchase_date": string | null,"seasons": (string)[],"size": string | null,"source_url": string | null,"status": Database["public"]['Enums']["item_status"],"subcategory": string | null,"thumb_path": string | null,"updated_at": string,"user_id": string,"warmth": number,"waterproof": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_raw"?: Json | null,"brand"?: string | null,"category": string,"colors"?: (string)[],"created_at"?: string,"cutout_url"?: string | null,"formality": number,"id"?: string,"material"?: string | null,"name"?: string | null,"pattern"?: string | null,"photo_url"?: string | null,"price"?: number | null,"purchase_date"?: string | null,"seasons"?: (string)[],"size"?: string | null,"source_url"?: string | null,"status"?: Database["public"]['Enums']["item_status"],"subcategory"?: string | null,"thumb_path"?: string | null,"updated_at"?: string,"user_id"?: string,"warmth": number,"waterproof"?: boolean
                  }
                  Update: {
                    "ai_raw"?: Json | null,"brand"?: string | null,"category"?: string,"colors"?: (string)[],"created_at"?: string,"cutout_url"?: string | null,"formality"?: number,"id"?: string,"material"?: string | null,"name"?: string | null,"pattern"?: string | null,"photo_url"?: string | null,"price"?: number | null,"purchase_date"?: string | null,"seasons"?: (string)[],"size"?: string | null,"source_url"?: string | null,"status"?: Database["public"]['Enums']["item_status"],"subcategory"?: string | null,"thumb_path"?: string | null,"updated_at"?: string,"user_id"?: string,"warmth"?: number,"waterproof"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"outfit_items": {
                  Row: {
                    "created_at": string,"item_id": string,"outfit_id": string,"slot": Database["public"]['Enums']["outfit_slot"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"item_id": string,"outfit_id": string,"slot": Database["public"]['Enums']["outfit_slot"],"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"item_id"?: string,"outfit_id"?: string,"slot"?: Database["public"]['Enums']["outfit_slot"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "outfit_items_item_id_user_id_fkey"
      columns: ["item_id","user_id"]
isOneToOne: false
      referencedRelation: "items"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "outfit_items_outfit_id_user_id_fkey"
      columns: ["outfit_id","user_id"]
isOneToOne: false
      referencedRelation: "outfits"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"outfits": {
                  Row: {
                    "canvas_layout": Json | null,"created_at": string,"id": string,"name": string | null,"occasion": string | null,"source": Database["public"]['Enums']["outfit_source"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "canvas_layout"?: Json | null,"created_at"?: string,"id"?: string,"name"?: string | null,"occasion"?: string | null,"source"?: Database["public"]['Enums']["outfit_source"],"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "canvas_layout"?: Json | null,"created_at"?: string,"id"?: string,"name"?: string | null,"occasion"?: string | null,"source"?: Database["public"]['Enums']["outfit_source"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"packing_items": {
                  Row: {
                    "created_at": string,"days_used": (number)[],"item_id": string,"packed": boolean,"trip_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"days_used"?: (number)[],"item_id": string,"packed"?: boolean,"trip_id": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"days_used"?: (number)[],"item_id"?: string,"packed"?: boolean,"trip_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "packing_items_item_id_user_id_fkey"
      columns: ["item_id","user_id"]
isOneToOne: false
      referencedRelation: "items"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "packing_items_trip_id_user_id_fkey"
      columns: ["trip_id","user_id"]
isOneToOne: false
      referencedRelation: "trips"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"profile": {
                  Row: {
                    "auto_pick": boolean,"created_at": string,"daily_formality": number,"home_label": string | null,"home_lat": number | null,"home_lon": number | null,"notify": boolean,"pick_time": string,"style_notes": string | null,"timezone": string,"units": Database["public"]['Enums']["units"],"updated_at": string,"user_id": string,"warmth_offset": number
                  }
                  ComputedFields: never
                  Insert: {
                    "auto_pick"?: boolean,"created_at"?: string,"daily_formality"?: number,"home_label"?: string | null,"home_lat"?: number | null,"home_lon"?: number | null,"notify"?: boolean,"pick_time"?: string,"style_notes"?: string | null,"timezone"?: string,"units"?: Database["public"]['Enums']["units"],"updated_at"?: string,"user_id"?: string,"warmth_offset"?: number
                  }
                  Update: {
                    "auto_pick"?: boolean,"created_at"?: string,"daily_formality"?: number,"home_label"?: string | null,"home_lat"?: number | null,"home_lon"?: number | null,"notify"?: boolean,"pick_time"?: string,"style_notes"?: string | null,"timezone"?: string,"units"?: Database["public"]['Enums']["units"],"updated_at"?: string,"user_id"?: string,"warmth_offset"?: number
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"id": string,"last_success_at": string | null,"p256dh": string,"user_agent": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"id"?: string,"last_success_at"?: string | null,"p256dh": string,"user_agent"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"id"?: string,"last_success_at"?: string | null,"p256dh"?: string,"user_agent"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"trips": {
                  Row: {
                    "activities": (string)[],"created_at": string,"destination": string,"end_date": string,"id": string,"lat": number | null,"laundry_available": boolean,"lon": number | null,"start_date": string,"updated_at": string,"user_id": string,"weather_summary": Json | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activities"?: (string)[],"created_at"?: string,"destination": string,"end_date": string,"id"?: string,"lat"?: number | null,"laundry_available"?: boolean,"lon"?: number | null,"start_date": string,"updated_at"?: string,"user_id"?: string,"weather_summary"?: Json | null
                  }
                  Update: {
                    "activities"?: (string)[],"created_at"?: string,"destination"?: string,"end_date"?: string,"id"?: string,"lat"?: number | null,"laundry_available"?: boolean,"lon"?: number | null,"start_date"?: string,"updated_at"?: string,"user_id"?: string,"weather_summary"?: Json | null
                  }
                  Relationships: [
                    
                  ]
                },"wear_log": {
                  Row: {
                    "created_at": string,"date": string,"id": string,"item_ids": (string)[],"outfit_id": string | null,"user_id": string,"weather": Json | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date": string,"id"?: string,"item_ids"?: (string)[],"outfit_id"?: string | null,"user_id"?: string,"weather"?: Json | null
                  }
                  Update: {
                    "created_at"?: string,"date"?: string,"id"?: string,"item_ids"?: (string)[],"outfit_id"?: string | null,"user_id"?: string,"weather"?: Json | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "wear_log_outfit_id_user_id_fkey"
      columns: ["outfit_id","user_id"]
isOneToOne: false
      referencedRelation: "outfits"
      referencedColumns: ["id","user_id"]
    }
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
            "draft_status": "pending"|"tagging"|"ready"|"error","item_status": "available"|"laundry"|"stored"|"retired","outfit_slot": "top"|"bottom"|"one_piece"|"outer"|"shoes"|"accessory","outfit_source": "manual"|"daily"|"trip","pick_feedback": "liked"|"skipped"|"worn"|"swapped","units": "imperial"|"metric"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "draft_status": ["pending", "tagging", "ready", "error"],"item_status": ["available", "laundry", "stored", "retired"],"outfit_slot": ["top", "bottom", "one_piece", "outer", "shoes", "accessory"],"outfit_source": ["manual", "daily", "trip"],"pick_feedback": ["liked", "skipped", "worn", "swapped"],"units": ["imperial", "metric"]
          }
        }
} as const
