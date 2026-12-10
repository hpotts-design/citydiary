// Types for the CityDiary schema (supabase/migrations/001-003).
// Database follows the shape `supabase gen types typescript` produces, so the
// typed client in lib/supabase.ts checks table names, columns and joins.
// Regenerate or update this file whenever a migration changes a table.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name: string;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      places: {
        Row: {
          id: string;
          created_by: string | null;
          /** 'food' = ranked restaurant, 'place' = anywhere with memories. */
          kind: 'food' | 'place';
          name: string;
          cuisine: string | null;
          neighborhood: string | null;
          address: string | null;
          /** Null for spots added in the app without coordinates. */
          lat: number | null;
          lng: number | null;
          /** From lng when known, otherwise from a hash of the name (lib/gridHash.ts). */
          grid_x: number;
          /** From lat when known, otherwise from a hash of the name (lib/gridHash.ts). */
          grid_z: number;
          /** Foursquare place id when picked from restaurant search. */
          fsq_place_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          created_by?: string | null;
          kind?: 'food' | 'place';
          name: string;
          cuisine?: string | null;
          neighborhood?: string | null;
          address?: string | null;
          lat?: number | null;
          lng?: number | null;
          /** Required unless lat and lng are given (a trigger then computes it). */
          grid_x?: number;
          grid_z?: number;
          fsq_place_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          created_by?: string | null;
          kind?: 'food' | 'place';
          name?: string;
          cuisine?: string | null;
          neighborhood?: string | null;
          fsq_place_id?: string | null;
          address?: string | null;
          lat?: number | null;
          lng?: number | null;
          grid_x?: number;
          grid_z?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'places_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      rankings: {
        Row: {
          id: string;
          user_id: string;
          place_id: string;
          /** Fractional index: higher is better. */
          score: number;
          note: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          place_id: string;
          score: number;
          note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          place_id?: string;
          score?: number;
          note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'rankings_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'rankings_place_id_fkey';
            columns: ['place_id'];
            isOneToOne: false;
            referencedRelation: 'places';
            referencedColumns: ['id'];
          },
        ];
      };
      memories: {
        Row: {
          id: string;
          user_id: string;
          place_id: string;
          body: string | null;
          /** "<user id>/<file>" in the public memories storage bucket. */
          photo_path: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          place_id: string;
          body?: string | null;
          photo_path?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          place_id?: string;
          body?: string | null;
          photo_path?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'memories_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'memories_place_id_fkey';
            columns: ['place_id'];
            isOneToOne: false;
            referencedRelation: 'places';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

type PublicTables = Database['public']['Tables'];
export type TableRow<T extends keyof PublicTables> = PublicTables[T]['Row'];
export type TableInsert<T extends keyof PublicTables> = PublicTables[T]['Insert'];
export type TableUpdate<T extends keyof PublicTables> = PublicTables[T]['Update'];

export type Profile = TableRow<'profiles'>;
export type Place = TableRow<'places'>;
export type Ranking = TableRow<'rankings'>;
export type Memory = TableRow<'memories'>;

/** A place in one user's list, with that user's score. Sort by score descending. */
export interface RankedPlace extends Place {
  rankingId: string;
  score: number;
}

/**
 * NYC grid. Must match places_fill_grid() in 002_hashed_grid_cells.sql.
 * x grows west to east, z grows north to south; each cell is about 170 m x 167 m.
 */
export const NYC_GRID = {
  minLat: 40.49,
  maxLat: 40.92,
  minLng: -74.26,
  maxLng: -73.7,
  lngStep: 0.002,
  latStep: 0.0015,
} as const;

/** Same formula as the database, for placing a pin before it is saved. */
export function gridCellFor(lat: number, lng: number): { gridX: number; gridZ: number } {
  return {
    gridX: Math.floor((lng - NYC_GRID.minLng) / NYC_GRID.lngStep),
    gridZ: Math.floor((NYC_GRID.maxLat - lat) / NYC_GRID.latStep),
  };
}
