import type { WebsiteTypeId } from './config/websiteTypes';

export type UserRole = 'client' | 'freelancer';
export type ProjectStatus = 'setup' | 'discovery' | 'review' | 'approved' | 'locked';
export type InvitationStatus = 'active' | 'requested' | 'approved' | 'rejected' | 'revoked';
export type ApprovalState = 'pending' | 'approved' | 'rejected';
export type DiscoveryChoiceValue = 'like' | 'dislike' | 'not_sure';

export const VALIDATION = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  INVITE_CODE_PATTERN: /^BR-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/,
  DISPLAY_NAME_MAX: 120,
  EMAIL_MAX: 254,
  PHOTO_URL_MAX: 1000,
  PROJECT_TITLE_MAX: 140,
  PROJECT_DESC_MAX: 1000,
  SUMMARY_MAX: 1000,
  ACTION_MAX: 80,
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  role: UserRole;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProjectDoc {
  id: string;
  title: string;
  description: string;
  websiteType: WebsiteTypeId;
  status: ProjectStatus;
  createdByUid: string;
  createdByRole: UserRole;
  clientUid: string | null;
  clientName: string | null;
  freelancerUid: string | null;
  freelancerName: string | null;
  memberUids: string[];
  lastApprovedInviteCode?: string | null;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ProjectMemberDoc {
  uid: string;
  projectId: string;
  displayName: string;
  email: string;
  role: UserRole;
  joinedVia: 'creator' | 'invitation';
  joinedAt: unknown;
}

export interface InvitationDoc {
  id: string;
  code: string;
  projectId: string;
  projectTitle: string;
  targetRole: UserRole;
  status: InvitationStatus;
  expiresAt: unknown;
  createdByUid: string;
  createdByName: string;
  createdByRole: UserRole;
  requestedByUid: string | null;
  requestedByName: string | null;
  requestedByEmail: string | null;
  requestedByRole: UserRole | null;
  requestedAt: unknown | null;
  decidedAt: unknown | null;
  revokedAt: unknown | null;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface HistoryEntryDoc {
  id: string;
  projectId: string;
  action: string;
  summary: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  createdAt: unknown;
}

// Forward-declared types for Stages 4-8 (schema ready in Firestore rules & blueprint)
export interface DiscoveryChoiceDoc {
  id: string;
  projectId: string;
  websiteType: WebsiteTypeId;
  targetKind: 'layout' | 'feature';
  targetId: string;
  choice: DiscoveryChoiceValue;
  note: string;
  updatedByUid: string;
  updatedAt: unknown;
}

export interface RequirementDoc {
  id: string;
  projectId: string;
  title: string;
  detail: string;
  source: 'client' | 'freelancer' | 'ai_suggested';
  reason: string;
  status: 'confirmed' | 'pending' | 'missing' | 'excluded' | 'scope_change';
  clientApproval: ApprovalState;
  freelancerApproval: ApprovalState;
  scopeVersion: number;
  createdByUid: string;
  createdAt: unknown;
  updatedAt: unknown;
}
