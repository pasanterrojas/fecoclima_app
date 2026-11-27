export interface StationCapabilityField {
  field?: string; label: string; state: string; state_label: string; unit: string
  source_field?: string; usable?: boolean; valid_count?: number; sample_count?: number
  invalid_count?: number; last_valid_at?: string | null; provider_types?: Record<string, number>
  minimum?: number | null; maximum?: number | null; inventory_conflict?: boolean
}
export interface StationCapabilities {
  revision?: string; checked_at?: string; last_attempt_at?: string; last_check_status?: string
  last_error?: string; manufacturer?: string | null; model?: string | null; sample_count?: number
  latest_sample_at?: string | null; fields: Record<string, StationCapabilityField>; unmapped_source_fields?: string[]
}
export interface StationScope { label: string; field: string; state: string; message?: string }
