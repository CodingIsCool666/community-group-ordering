export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      order_events: {
        Row: {
          id: string;
          name: string;
          start_at: string;
          end_at: string;
          pickup_start: string;
          pickup_end: string;
          pickup_location: string | null;
          status: 'UPCOMING' | 'OPEN' | 'CLOSED';
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          start_at: string;
          end_at: string;
          pickup_start: string;
          pickup_end: string;
          pickup_location?: string | null;
          status?: 'UPCOMING' | 'OPEN' | 'CLOSED';
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          start_at?: string;
          end_at?: string;
          pickup_start?: string;
          pickup_end?: string;
          pickup_location?: string | null;
          status?: 'UPCOMING' | 'OPEN' | 'CLOSED';
          created_at?: string;
        };
      };
      order_event_item_limits: {
        Row: {
          event_id: string;
          item_id: string;
          quantity_limit: number | null;
        };
        Insert: {
          event_id: string;
          item_id: string;
          quantity_limit: number | null;
        };
        Update: {
          event_id?: string;
          item_id?: string;
          quantity_limit?: number | null;
        };
      };
      menu_categories: {
        Row: {
          id: string;
          name: string;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          sort_order?: number;
          created_at?: string;
        };
      };
      menu_items: {
        Row: {
          id: string;
          category_id: string | null;
          name: string;
          nickname: string | null;
          description: string | null;
          price_cents: number;
          sku: string | null;
          image_url: string | null;
          active: boolean;
          event_quantity_limit: number | null;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          category_id?: string | null;
          name: string;
          nickname?: string | null;
          description?: string | null;
          price_cents: number;
          sku?: string | null;
          image_url?: string | null;
          active?: boolean;
          event_quantity_limit?: number | null;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          category_id?: string | null;
          name?: string;
          nickname?: string | null;
          description?: string | null;
          price_cents?: number;
          sku?: string | null;
          image_url?: string | null;
          active?: boolean;
          event_quantity_limit?: number | null;
          sort_order?: number;
          created_at?: string;
        };
      };
      item_options: {
        Row: {
          id: string;
          item_id: string | null;
          name: string;
          type: 'SINGLE' | 'MULTI';
          required: boolean;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          item_id?: string | null;
          name: string;
          type: 'SINGLE' | 'MULTI';
          required?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          item_id?: string | null;
          name?: string;
          type?: 'SINGLE' | 'MULTI';
          required?: boolean;
          sort_order?: number;
          created_at?: string;
        };
      };
      item_option_values: {
        Row: {
          id: string;
          option_id: string | null;
          label: string;
          price_delta_cents: number;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          option_id?: string | null;
          label: string;
          price_delta_cents?: number;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          option_id?: string | null;
          label?: string;
          price_delta_cents?: number;
          sort_order?: number;
          created_at?: string;
        };
      };
      orders: {
        Row: {
          id: string;
          event_id: string | null;
          customer_name: string;
          customer_email: string;
          customer_phone: string | null;
          notes: string | null;
          status: 'PENDING' | 'PREPARING' | 'READY' | 'PICKED_UP' | 'PAID' | 'CANCELLED';
          paid_at: string | null;
          subtotal_cents: number;
          fee_cents: number;
          total_cents: number;
          pickup_eta: string | null;
          pickup_code: string | null;
          cancel_token: string | null;
          cancel_requested_at: string | null;
          cancelled_at: string | null;
          share_with_group: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id?: string | null;
          customer_name: string;
          customer_email: string;
          customer_phone?: string | null;
          notes?: string | null;
          status?: 'PENDING' | 'PREPARING' | 'READY' | 'PICKED_UP' | 'PAID' | 'CANCELLED';
          paid_at?: string | null;
          subtotal_cents?: number;
          fee_cents?: number;
          total_cents?: number;
          pickup_eta?: string | null;
          pickup_code?: string | null;
          cancel_token?: string | null;
          cancel_requested_at?: string | null;
          cancelled_at?: string | null;
          share_with_group?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          event_id?: string | null;
          customer_name?: string;
          customer_email?: string;
          customer_phone?: string | null;
          notes?: string | null;
          status?: 'PENDING' | 'PREPARING' | 'READY' | 'PICKED_UP' | 'PAID' | 'CANCELLED';
          paid_at?: string | null;
          subtotal_cents?: number;
          fee_cents?: number;
          total_cents?: number;
          pickup_eta?: string | null;
          pickup_code?: string | null;
          cancel_token?: string | null;
          cancel_requested_at?: string | null;
          cancelled_at?: string | null;
          share_with_group?: boolean;
          created_at?: string;
        };
      };
      order_items: {
        Row: {
          id: string;
          order_id: string | null;
          item_id: string | null;
          qty: number;
          unit_price_cents: number;
          item_name_snapshot: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id?: string | null;
          item_id?: string | null;
          qty?: number;
          unit_price_cents: number;
          item_name_snapshot: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string | null;
          item_id?: string | null;
          qty?: number;
          unit_price_cents?: number;
          item_name_snapshot?: string;
          created_at?: string;
        };
      };
      order_item_options: {
        Row: {
          id: string;
          order_item_id: string | null;
          option_value_id: string | null;
          price_delta_cents: number;
          label_snapshot: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_item_id?: string | null;
          option_value_id?: string | null;
          price_delta_cents?: number;
          label_snapshot: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          order_item_id?: string | null;
          option_value_id?: string | null;
          price_delta_cents?: number;
          label_snapshot?: string;
          created_at?: string;
        };
      };
      menu_imports: {
        Row: {
          id: string;
          source: string;
          summary: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          source: string;
          summary?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          source?: string;
          summary?: Json | null;
          created_at?: string;
        };
      };
    };
    Views: Record<string, never>;
    Functions: {
      set_event_item_limits: {
        Args: { p_event_id: string; p_limits: Json };
        Returns: undefined;
      };
      event_item_availability: {
        Args: { p_event_id: string };
        Returns: { item_id: string; available_quantity: number | null }[];
      };
      create_order_with_inventory: {
        Args: {
          p_order: Json;
          p_items: Json;
          p_options: Json;
          p_allow_duplicate_order?: boolean;
        };
        Returns: Json;
      };
      update_order_with_inventory: {
        Args: {
          p_order_id: string;
          p_status?: string | null;
          p_paid?: boolean | null;
        };
        Returns: Json;
      };
      admin_all_item_totals: {
        Args: Record<string, never>;
        Returns: {
          item_name: string;
          qty: number;
          total_cents: number;
        }[];
      };
      admin_event_item_totals: {
        Args: Record<string, never>;
        Returns: {
          event_id: string;
          event_name: string;
          item_name: string;
          qty: number;
          total_cents: number;
        }[];
      };
    };
    Enums: Record<string, never>;
  };
};

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
