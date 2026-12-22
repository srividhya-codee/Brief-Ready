import type { WebsiteTypeId } from './config/websiteTypes';

export type UserRole = 'client' | 'freelancer';
export type ProjectStatus = 'setup' | 'discovery' | 'review' | 'approved' | 'locked';
export type InvitationStatus = 'active' | 'requested' | 'approved' | 'rejected' | 'revoked';
export type ApprovalState = 'pending' | 'approved' | 'rejected';
export type DiscoveryChoiceValue = 'like' | 'dislike' | 'not_sure' | 'answered';
export type DesignBattleDecision = 'pending' | 'a' | 'b' | 'neither';
export type FeedbackPinStatus = 'pending' | 'resolved' | 'rejected';

export const VALIDATION = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  INVITE_CODE_PATTERN: /^BR-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/,
  DISPLAY_NAME_MAX: 120,
  EMAIL_MAX: 254,
  PHOTO_URL_MAX: 1000,
  PROJECT_TITLE_MAX: 140,
  PROJECT_DESC_MAX: 1000,
  BUSINESS_SUMMARY_MAX: 2000,
  SUMMARY_MAX: 1000,
  ACTION_MAX: 80,
  IMAGE_DATA_MAX: 190000,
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
  currentStage?: number;
  businessSummary?: string;
  targetAudience?: string;
  primaryGoal?: string;
  scopeLocked?: boolean;
  scopeVersion?: number;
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
  websiteType?: WebsiteTypeId;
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

export interface DiscoveryChoiceDoc {
  id: string;
  projectId: string;
  websiteType: WebsiteTypeId;
  targetKind: 'layout' | 'feature' | 'question';
  targetId: string;
  choice: DiscoveryChoiceValue;
  note: string;
  updatedByUid: string;
  updatedAt: unknown;
}

export interface DesignDnaItemDoc {
  id: string;
  projectId: string;
  kind: 'config' | 'reference';
  title: string;
  category: string;
  imageSource: string;
  likes: string;
  dislikes: string;
  isFavorite: boolean;
  paletteColors: string[];
  typographyStyle: string;
  savedLayout: string;
  createdByUid: string;
  createdByName: string;
  createdByRole: UserRole;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface DesignBattleDoc {
  id: string;
  projectId: string;
  title: string;
  prompt: string;
  conceptATitle: string;
  conceptADesc: string;
  conceptAImage: string;
  conceptBTitle: string;
  conceptBDesc: string;
  conceptBImage: string;
  decision: DesignBattleDecision;
  feedback: string;
  createdByUid: string;
  createdByName: string;
  decidedByUid: string | null;
  decidedByName: string | null;
  decidedAt: unknown | null;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface FeedbackPinDoc {
  id: string;
  projectId: string;
  targetId: string;
  targetLabel: string;
  areaLabel: string;
  xPct: number;
  yPct: number;
  body: string;
  status: FeedbackPinStatus;
  resolutionNote: string;
  authorUid: string;
  authorName: string;
  authorRole: UserRole;
  createdAt: unknown;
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

export interface ScopeAgreementDoc {
  id: string;
  projectId: string;
  version: number;
  objectives: string;
  pages: string;
  features: string;
  designPreferences: string;
  integrations: string;
  deliverables: string;
  excludedFeatures: string;
  additionalRequirements: string;
  clientApproval: ApprovalState;
  freelancerApproval: ApprovalState;
  clientApprovedAt: unknown | null;
  freelancerApprovedAt: unknown | null;
  status: 'draft' | 'locked';
  updatedByUid: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ChangeRequestDoc {
  id: string;
  projectId: string;
  title: string;
  originalRequirement: string;
  requestedChange: string;
  reason: string;
  effortEstimate: string;
  costImpact: string;
  freelancerNote: string;
  status: 'pending' | 'approved' | 'rejected';
  clientApproval: ApprovalState;
  freelancerApproval: ApprovalState;
  requestedByUid: string;
  requestedByName: string;
  requestedByRole: UserRole;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface CommentDoc {
  id: string;
  projectId: string;
  targetId: string;
  body: string;
  authorUid: string;
  authorName: string;
  authorRole: UserRole;
  createdAt: unknown;
}

export interface MessageDoc {
  id: string;
  projectId: string;
  body: string;
  senderUid: string;
  senderName: string;
  senderRole: UserRole;
  createdAt: unknown;
}

export interface BriefIntelligenceResult {
  missingRequirements: Array<{
    title: string;
    whyItMatters: string;
    priority: 'High' | 'Medium' | 'Low';
  }>;
  conflicts: Array<{
    issue: string;
    recommendation: string;
  }>;
  followUpQuestions: Array<{
    question: string;
    options: string[];
    priority: 'High' | 'Medium' | 'Low';
  }>;
  suggestedFeatures: Array<{
    title: string;
    detail: string;
    reason: string;
  }>;
  designRecommendations: Array<{
    topic: string;
    recommendation: string;
  }>;
  projectBriefDraft: {
    objectives: string;
    pages: string;
    features: string;
    designPreferences: string;
    integrations: string;
    deliverables: string;
    excludedFeatures: string;
  };
}

export type RequirementAnalysisStatus = 'Confirmed' | 'Unclear' | 'Missing';

export interface AnalyzedRequirementItem {
  id: string;
  text: string;
  exactSourceQuote: string;
  quoteVerified: boolean;
  quoteStartIndex: number | null;
  quoteEndIndex: number | null;
  source: 'Client' | 'AI suggested';
  reason: string;
  triggeringDetail: string;
  status: RequirementAnalysisStatus;
  suggestedQuestion: string;
}

export interface AnalyzedVagueTerm {
  term: string;
  exactSourceQuote: string;
  quoteVerified: boolean;
  quoteStartIndex: number | null;
  quoteEndIndex: number | null;
  issue: string;
  suggestedClarification: string;
}

export interface AnalyzedMissingInfo {
  item: string;
  whyItMatters: string;
  relatedDomainChecklist: string;
}

export interface AnalyzedAssumption {
  assumption: string;
  basis: string;
  riskIfWrong: string;
  relatedQuote: string;
}

export interface AnalyzedQuestion {
  id: string;
  question: string;
  priority: 'High' | 'Medium' | 'Low';
  reason: string;
  triggeringDetail: string;
  suggestedOptions: string[];
}

export interface BriefAnalysisSnapshot {
  requirements: AnalyzedRequirementItem[];
  vagueTerms: AnalyzedVagueTerm[];
  missingInformation: AnalyzedMissingInfo[];
  assumptions: AnalyzedAssumption[];
  clarificationQuestions: AnalyzedQuestion[];
  verificationStats: {
    totalRequirements: number;
    verifiedQuotes: number;
    unverifiedQuotes: number;
    aiSuggestedCount: number;
  };
  analyzedAt: string;
  analyzedByUid: string;
  analyzedByName: string;
}

export interface ClientPreviousAnswer {
  value: string;
  submittedByName: string;
  submittedByRole: UserRole;
  submittedAt: string;
}

export interface ClientResponseItem {
  id: string;
  kind: 'question' | 'missing' | 'requirement';
  prompt: string;
  priority: 'High' | 'Medium' | 'Low';
  suggestedOptions: string[];
  linkedReqId?: string;
  draftAnswer: string;
  submittedAnswer: string;
  status: 'unanswered' | 'draft' | 'submitted';
  previousAnswers: ClientPreviousAnswer[];
  updatedByUid: string;
  updatedByName: string;
  updatedAt: string;
}

export interface BriefConflictItem {
  id: string;
  topic: string;
  originalValue: string;
  newValue: string;
  originalSource: string;
  newSource: string;
  explanation: string;
  clarificationPrompt: string;
  status: 'open' | 'resolved';
  resolutionNote: string;
  resolvedByName: string;
  resolvedAt: string;
}

export interface BriefChangeLogEntry {
  id: string;
  itemLabel: string;
  previousValue: string;
  newValue: string;
  changedByName: string;
  changedByRole: UserRole;
  changedAt: string;
}

export interface BriefRecordDoc {
  id: string;
  projectId: string;
  domain: 'Website' | 'Mobile App' | 'Graphic Design' | 'Video Editing' | 'Content Writing';
  originalRequest: string;
  originalRequestByUid: string;
  originalRequestByName: string;
  originalRequestAt: string;
  sharedWithClient: boolean;
  analysis: BriefAnalysisSnapshot | null;
  responses: ClientResponseItem[];
  conflicts: BriefConflictItem[];
  changeLog: BriefChangeLogEntry[];
  deadline: string;
  contentResources: string;
  revisionNumber: number;
  updatedByUid: string;
  updatedByName: string;
  updatedByRole: UserRole;
  createdAt: unknown;
  updatedAt: unknown;
}

