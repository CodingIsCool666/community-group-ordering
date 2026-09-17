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
          description: string | null;
          price_cents: number;
          min_quantity?: number | null;
          sku: string | null;
          image_url: string | null;
          active: boolean;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          category_id?: string | null;
          name: string;
          description?: string | null;
          price_cents: number;
          min_quantity?: number | null;
          sku?: string | null;
          image_url?: string | null;
          active?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          category_id?: string | null;
          name?: string;
          description?: string | null;
          price_cents?: number;
          min_quantity?: number | null;
          sku?: string | null;
          image_url?: string | null;
          active?: boolean;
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
          status: 'PENDING' | 'PREPARING' | 'READY' | 'PICKED_UP' | 'CANCELLED';
          subtotal_cents: number;
          fee_cents: number;
          total_cents: number;
          pickup_eta: string | null;
          pickup_code: string | null;
          cancel_token: string | null;
          cancel_requested_at: string | null;
          cancelled_at: string | null;
          share_with_group: boolean;
          updated_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id?: string | null;
          customer_name: string;
          customer_email: string;
          customer_phone?: string | null;
          notes?: string | null;
          status?: 'PENDING' | 'PREPARING' | 'READY' | 'PICKED_UP' | 'CANCELLED';
          subtotal_cents?: number;
          fee_cents?: number;
          total_cents?: number;
          pickup_eta?: string | null;
          pickup_code?: string | null;
          cancel_token?: string | null;
          cancel_requested_at?: string | null;
          cancelled_at?: string | null;
          share_with_group?: boolean;
          updated_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          event_id?: string | null;
          customer_name?: string;
          customer_email?: string;
          customer_phone?: string | null;
          notes?: string | null;
          status?: 'PENDING' | 'PREPARING' | 'READY' | 'PICKED_UP' | 'CANCELLED';
          subtotal_cents?: number;
          fee_cents?: number;
          total_cents?: number;
          pickup_eta?: string | null;
          pickup_code?: string | null;
          cancel_token?: string | null;
          cancel_requested_at?: string | null;
          cancelled_at?: string | null;
          share_with_group?: boolean;
          updated_at?: string | null;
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
      replace_order_contents: {
        Args: {
          p_order_id: string;
          p_cancel_token: string;
          p_customer_name: string;
          p_customer_email: string;
          p_customer_phone: string | null;
          p_notes: string | null;
          p_share_with_group: boolean;
          p_subtotal_cents: number;
          p_fee_cents: number;
          p_total_cents: number;
          p_items: Json;
          p_options: Json;
        };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
  };
};

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
