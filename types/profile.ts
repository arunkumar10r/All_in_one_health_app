export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export type Relationship = 'self' | 'spouse' | 'child' | 'parent' | 'sibling' | 'other';

export interface SubProfile {
  id: string;
  owner_id: string;
  name: string;
  relationship: Relationship;
  avatar_emoji: string;
  color: string;
  date_of_birth: string | null;
  notes: string | null;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export const RELATIONSHIP_LABELS: Record<Relationship, string> = {
  self: 'Myself',
  spouse: 'Spouse / Partner',
  child: 'Child',
  parent: 'Parent',
  sibling: 'Sibling',
  other: 'Other',
};

export const AVATAR_EMOJIS = ['🧑', '👩', '👨', '👧', '👦', '👶', '🧓', '👴', '👵', '🐶'];

export const PROFILE_COLORS = [
  '#4A7B9D', // cadet blue
  '#52B788', // mint green
  '#E85D4A', // coral red
  '#F5A623', // sunshine yellow
  '#9B59B6', // purple
  '#1ABC9C', // turquoise
  '#E67E22', // orange
  '#E91E63', // pink
];
