import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  ApprovalState,
  BriefAnalysisSnapshot,
  BriefChangeLogEntry,
  BriefConflictItem,
  BriefIntelligenceResult,
  BriefRecordDoc,
  ChangeRequestDoc,
  ClientResponseItem,
  DesignBattleDecision,
  DesignBattleDoc,
  DesignDnaItemDoc,
  DiscoveryChoiceValue,
  FeedbackPinDoc,
  FeedbackPinStatus,
  InvitationDoc,
  ProjectDoc,
  ProjectStatus,
  RequirementDoc,
  ScopeAgreementDoc,
  UserProfile,
  UserRole,
} from '../types';
import { VALIDATION } from '../types';
import type { ProjectDomain } from '../config/domains';
import type { WebsiteTypeId } from '../config/websiteTypes';
import {
  clampStr,
  generateInviteCode,
  isInviteExpired,
  isValidInviteCode,
  normalizeInviteCode,
} from './validation';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function makeActorName(profile: UserProfile): string {
  const raw = profile.displayName?.trim() || profile.email?.split('@')[0] || 'BriefReady User';
  return clampStr(raw, VALIDATION.DISPLAY_NAME_MAX);
}

async function logHistory(projectId: string, action: string, summary: string, actor: UserProfile) {
  const historyRef = doc(collection(db, 'projects', projectId, 'history'));
  await setDoc(historyRef, {
    projectId,
    action: clampStr(action, VALIDATION.ACTION_MAX),
    summary: clampStr(summary, VALIDATION.SUMMARY_MAX),
    actorUid: actor.uid,
    actorName: makeActorName(actor),
    actorRole: actor.role,
    createdAt: serverTimestamp(),
  });
}

// ---------- Profiles ----------
export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }
}

export async function createUserProfile(role: UserRole): Promise<UserProfile> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('You must be signed in with a verified Google account.');
  }

  const displayName = clampStr(
    user.displayName?.trim() || user.email.split('@')[0] || 'BriefReady User',
    VALIDATION.DISPLAY_NAME_MAX
  );
  const email = clampStr(user.email.trim(), VALIDATION.EMAIL_MAX);
  const photoURL = clampStr(user.photoURL || '', VALIDATION.PHOTO_URL_MAX);

  try {
    await setDoc(doc(db, 'users', user.uid), {
      uid: user.uid,
      displayName,
      email,
      photoURL,
      role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { uid: user.uid, displayName, email, photoURL, role };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`);
  }
}

// ---------- Projects (Stage 1 preserved + Stage 2-8 fields) ----------
export async function createProject(params: {
  actor: UserProfile;
  title: string;
  description: string;
  websiteType?: WebsiteTypeId;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('You must be signed in to create a project.');
  }

  const cleanTitle = clampStr(params.title.trim(), VALIDATION.PROJECT_TITLE_MAX);
  const cleanDescription = clampStr(params.description.trim(), VALIDATION.PROJECT_DESC_MAX);
  const websiteType: WebsiteTypeId = params.websiteType || 'custom';
  if (!cleanTitle) {
    throw new Error('Please enter a project title.');
  }

  const projectRef = doc(collection(db, 'projects'));
  const actorName = makeActorName(params.actor);
  const isClient = params.actor.role === 'client';

  try {
    await setDoc(projectRef, {
      title: cleanTitle,
      description: cleanDescription,
      websiteType,
      status: 'setup',
      currentStage: 1,
      businessSummary: '',
      targetAudience: '',
      primaryGoal: '',
      scopeLocked: false,
      scopeVersion: 1,
      createdByUid: user.uid,
      createdByRole: params.actor.role,
      clientUid: isClient ? user.uid : null,
      clientName: isClient ? actorName : null,
      freelancerUid: isClient ? null : user.uid,
      freelancerName: isClient ? null : actorName,
      memberUids: [user.uid],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectRef.id}`);
  }

  const memberRef = doc(db, 'projects', projectRef.id, 'members', user.uid);
  const historyRef = doc(collection(db, 'projects', projectRef.id, 'history'));
  const batch = writeBatch(db);
  batch.set(memberRef, {
    uid: user.uid,
    projectId: projectRef.id,
    displayName: actorName,
    email: clampStr(user.email.trim(), VALIDATION.EMAIL_MAX),
    role: params.actor.role,
    joinedVia: 'creator',
    joinedAt: serverTimestamp(),
  });
  batch.set(historyRef, {
    projectId: projectRef.id,
    action: 'project_created',
    summary: clampStr(
      `Created ${websiteType} project "${cleanTitle}" as ${params.actor.role}.`,
      VALIDATION.SUMMARY_MAX
    ),
    actorUid: user.uid,
    actorName,
    actorRole: params.actor.role,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${projectRef.id}/members`);
  }

  return projectRef.id;
}

export async function createProjectFromDraftBrief(params: {
  actor: UserProfile;
  draft: {
    websiteType: WebsiteTypeId;
    title: string;
    description: string;
    businessSummary: string;
    targetAudience: string;
    primaryGoal: string;
    selectedStyleLabel: string;
    selectedStylePresetRef: string;
    selectedLayout: string;
    paletteColors: string[];
    typographyStyle: string;
    selectedFeatureIds: string[];
    discoveryAnswers: Record<string, string>;
    approvedAiFeatures: Array<{ title: string; detail: string; reason: string }>;
  };
  structuredBrief: {
    objectives: string;
    pages: string;
    features: string;
    designPreferences: string;
    integrations: string;
    deliverables: string;
    excludedFeatures: string;
    additionalRequirements: string;
  };
}): Promise<string> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Please sign in with a verified Google account to save your brief.');
  }

  const { draft, actor, structuredBrief } = params;
  const cleanTitle = clampStr(
    draft.title.trim() || `My ${draft.websiteType.charAt(0).toUpperCase() + draft.websiteType.slice(1)} Website`,
    VALIDATION.PROJECT_TITLE_MAX
  );
  const cleanDescription = clampStr(
    (draft.description.trim() || draft.businessSummary.trim()).slice(0, VALIDATION.PROJECT_DESC_MAX),
    VALIDATION.PROJECT_DESC_MAX
  );

  const projectRef = doc(collection(db, 'projects'));
  const actorName = makeActorName(actor);
  const isClient = actor.role === 'client';

  // Step 1: Create project document
  try {
    await setDoc(projectRef, {
      title: cleanTitle,
      description: cleanDescription,
      websiteType: draft.websiteType,
      status: 'discovery',
      currentStage: 1,
      businessSummary: clampStr(draft.businessSummary.trim(), VALIDATION.BUSINESS_SUMMARY_MAX),
      targetAudience: clampStr(draft.targetAudience.trim(), 500),
      primaryGoal: clampStr(draft.primaryGoal.trim(), 500),
      scopeLocked: false,
      scopeVersion: 1,
      createdByUid: user.uid,
      createdByRole: actor.role,
      clientUid: isClient ? user.uid : null,
      clientName: isClient ? actorName : null,
      freelancerUid: isClient ? null : user.uid,
      freelancerName: isClient ? null : actorName,
      memberUids: [user.uid],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectRef.id}`);
  }

  // Step 2: Commit member, history, Design DNA, discovery choices, requirements, and Scope v1 draft
  const batch = writeBatch(db);
  batch.set(doc(db, 'projects', projectRef.id, 'members', user.uid), {
    uid: user.uid,
    projectId: projectRef.id,
    displayName: actorName,
    email: clampStr(user.email.trim(), VALIDATION.EMAIL_MAX),
    role: actor.role,
    joinedVia: 'creator',
    joinedAt: serverTimestamp(),
  });

  batch.set(doc(collection(db, 'projects', projectRef.id, 'history')), {
    projectId: projectRef.id,
    action: 'project_created_from_brief',
    summary: clampStr(
      `Saved visual project brief "${cleanTitle}" (${draft.websiteType}). Ready to invite a collaborator.`,
      VALIDATION.SUMMARY_MAX
    ),
    actorUid: user.uid,
    actorName,
    actorRole: actor.role,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'projects', projectRef.id, 'designDna', 'config'), {
    projectId: projectRef.id,
    kind: 'config',
    title: 'Design DNA Preferences',
    category: 'config',
    imageSource: '',
    likes: '',
    dislikes: '',
    isFavorite: false,
    paletteColors: draft.paletteColors.slice(0, 8),
    typographyStyle: clampStr(draft.typographyStyle, 80),
    savedLayout: clampStr(draft.selectedLayout, 100),
    createdByUid: user.uid,
    createdByName: actorName,
    createdByRole: actor.role,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (draft.selectedStylePresetRef) {
    batch.set(doc(collection(db, 'projects', projectRef.id, 'designDna')), {
      projectId: projectRef.id,
      kind: 'reference',
      title: clampStr(`${draft.selectedStyleLabel} inspiration`, 140),
      category: clampStr(draft.websiteType, 60),
      imageSource: draft.selectedStylePresetRef,
      likes: `Selected starting style during brief creation.`,
      dislikes: '',
      isFavorite: true,
      paletteColors: [],
      typographyStyle: '',
      savedLayout: '',
      createdByUid: user.uid,
      createdByName: actorName,
      createdByRole: actor.role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const [qId, answer] of Object.entries(draft.discoveryAnswers)) {
    const trimmed = answer.trim();
    if (!trimmed) continue;
    const safeId = `question_${qId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    batch.set(doc(db, 'projects', projectRef.id, 'discoveryChoices', safeId), {
      projectId: projectRef.id,
      websiteType: draft.websiteType,
      targetKind: 'question',
      targetId: clampStr(qId, 100),
      choice: 'answered',
      note: clampStr(trimmed, 1000),
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    });
  }

  for (const featId of draft.selectedFeatureIds.slice(0, 15)) {
    const safeId = `feature_${featId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    batch.set(doc(db, 'projects', projectRef.id, 'discoveryChoices', safeId), {
      projectId: projectRef.id,
      websiteType: draft.websiteType,
      targetKind: 'feature',
      targetId: clampStr(featId, 100),
      choice: 'like',
      note: clampStr(featId.replace(/-/g, ' '), 1000),
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    });
  }

  for (const aiFeat of draft.approvedAiFeatures.slice(0, 10)) {
    batch.set(doc(collection(db, 'projects', projectRef.id, 'requirements')), {
      projectId: projectRef.id,
      title: clampStr(aiFeat.title.trim(), 200),
      detail: clampStr(aiFeat.detail.trim(), 1500),
      source: 'ai_suggested',
      reason: clampStr(aiFeat.reason.trim(), 1000),
      status: 'pending',
      clientApproval: 'pending',
      freelancerApproval: 'pending',
      scopeVersion: 1,
      createdByUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'projects', projectRef.id, 'scopeAgreements', 'v1'), {
    projectId: projectRef.id,
    version: 1,
    objectives: clampStr(structuredBrief.objectives.trim(), 3000),
    pages: clampStr(structuredBrief.pages.trim(), 3000),
    features: clampStr(structuredBrief.features.trim(), 4000),
    designPreferences: clampStr(structuredBrief.designPreferences.trim(), 3000),
    integrations: clampStr(structuredBrief.integrations.trim(), 2000),
    deliverables: clampStr(structuredBrief.deliverables.trim(), 3000),
    excludedFeatures: clampStr(structuredBrief.excludedFeatures.trim(), 3000),
    additionalRequirements: clampStr(structuredBrief.additionalRequirements.trim(), 3000),
    clientApproval: 'pending',
    freelancerApproval: 'pending',
    clientApprovedAt: null,
    freelancerApprovedAt: null,
    status: 'draft',
    updatedByUid: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${projectRef.id}/brief`);
  }

  return projectRef.id;
}

export async function updateProjectDetails(params: {
  project: ProjectDoc;
  title?: string;
  description?: string;
  websiteType?: WebsiteTypeId;
  status?: ProjectStatus;
  currentStage?: number;
  businessSummary?: string;
  targetAudience?: string;
  primaryGoal?: string;
  actor: UserProfile;
  historySummary?: string;
  historyAction?: string;
}): Promise<void> {
  const { project, actor } = params;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (params.title !== undefined) {
    const cleanTitle = clampStr(params.title.trim(), VALIDATION.PROJECT_TITLE_MAX);
    if (!cleanTitle) throw new Error('Project title cannot be empty.');
    payload.title = cleanTitle;
  }
  if (params.description !== undefined) {
    payload.description = clampStr(params.description.trim(), VALIDATION.PROJECT_DESC_MAX);
  }
  if (params.websiteType !== undefined) payload.websiteType = params.websiteType;
  if (params.status !== undefined) payload.status = params.status;
  if (params.currentStage !== undefined) {
    payload.currentStage = Math.min(8, Math.max(1, Math.round(params.currentStage)));
  }
  if (params.businessSummary !== undefined) {
    payload.businessSummary = clampStr(params.businessSummary.trim(), VALIDATION.BUSINESS_SUMMARY_MAX);
  }
  if (params.targetAudience !== undefined) {
    payload.targetAudience = clampStr(params.targetAudience.trim(), 500);
  }
  if (params.primaryGoal !== undefined) {
    payload.primaryGoal = clampStr(params.primaryGoal.trim(), 500);
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'projects', project.id), payload);
  const historyRef = doc(collection(db, 'projects', project.id, 'history'));
  batch.set(historyRef, {
    projectId: project.id,
    action: params.historyAction || 'project_updated',
    summary: clampStr(
      params.historySummary || `Updated project details for "${params.title || project.title}".`,
      VALIDATION.SUMMARY_MAX
    ),
    actorUid: actor.uid,
    actorName: makeActorName(actor),
    actorRole: actor.role,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${project.id}`);
  }
}

export async function deleteSoloProject(projectId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projects', projectId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}`);
  }
}

// ---------- Invitations (preserved verbatim) ----------
export async function generateProjectInvitation(params: {
  project: ProjectDoc;
  actor: UserProfile;
  existingInvitesToRevoke?: InvitationDoc[];
}): Promise<{ code: string; expiresAt: Date }> {
  const { project, actor } = params;
  if (project.createdByUid !== actor.uid) {
    throw new Error('Only the project creator can generate an invite code.');
  }
  if (project.memberUids.length >= 2) {
    throw new Error('Both client and freelancer have already joined this project.');
  }

  const targetRole: UserRole = project.createdByRole === 'client' ? 'freelancer' : 'client';
  let code = generateInviteCode();
  for (let attempt = 0; attempt < 5; attempt++) {
    const existingSnap = await getDoc(doc(db, 'invitations', code));
    if (!existingSnap.exists()) break;
    code = generateInviteCode();
  }

  const expiresAtDate = new Date(Date.now() + SEVEN_DAYS_MS);
  const expiresAt = Timestamp.fromDate(expiresAtDate);
  const actorName = makeActorName(actor);

  const batch = writeBatch(db);
  for (const prev of params.existingInvitesToRevoke || []) {
    if (prev.status === 'active' || prev.status === 'requested') {
      batch.update(doc(db, 'invitations', prev.code), {
        status: 'revoked',
        revokedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  batch.set(doc(db, 'invitations', code), {
    code,
    projectId: project.id,
    projectTitle: clampStr(project.title, VALIDATION.PROJECT_TITLE_MAX),
    websiteType: project.websiteType || 'custom',
    targetRole,
    status: 'active',
    expiresAt,
    createdByUid: actor.uid,
    createdByName: actorName,
    createdByRole: project.createdByRole,
    requestedByUid: null,
    requestedByName: null,
    requestedByEmail: null,
    requestedByRole: null,
    requestedAt: null,
    decidedAt: null,
    revokedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const historyRef = doc(collection(db, 'projects', project.id, 'history'));
  batch.set(historyRef, {
    projectId: project.id,
    action: 'invite_created',
    summary: clampStr(
      `Generated 7-day single-use invite code ${code} for a ${targetRole}.`,
      VALIDATION.SUMMARY_MAX
    ),
    actorUid: actor.uid,
    actorName,
    actorRole: actor.role,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `invitations/${code}`);
  }

  return { code, expiresAt: expiresAtDate };
}

export async function revokeInvitation(params: {
  invitation: InvitationDoc;
  actor: UserProfile;
}): Promise<void> {
  const { invitation, actor } = params;
  const batch = writeBatch(db);
  batch.update(doc(db, 'invitations', invitation.code), {
    status: 'revoked',
    revokedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  const historyRef = doc(collection(db, 'projects', invitation.projectId, 'history'));
  batch.set(historyRef, {
    projectId: invitation.projectId,
    action: 'invite_revoked',
    summary: clampStr(`Revoked invite code ${invitation.code}.`, VALIDATION.SUMMARY_MAX),
    actorUid: actor.uid,
    actorName: makeActorName(actor),
    actorRole: actor.role,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `invitations/${invitation.code}`);
  }
}

export interface InviteLookupResult {
  invitation: InvitationDoc | null;
  normalizedCode: string;
  expired: boolean;
  error?: string;
}

export async function lookupInvitationByCode(rawCode: string): Promise<InviteLookupResult> {
  const normalizedCode = normalizeInviteCode(rawCode);
  if (!isValidInviteCode(normalizedCode)) {
    return {
      invitation: null,
      normalizedCode,
      expired: false,
      error: 'Enter a valid code formatted like BR-XXXX-XXXX-XXXX.',
    };
  }

  try {
    const snap = await getDoc(doc(db, 'invitations', normalizedCode));
    if (!snap.exists()) {
      return {
        invitation: null,
        normalizedCode,
        expired: false,
        error: 'No invitation matches this code. Double-check the characters and try again.',
      };
    }
    const invitation = { id: snap.id, ...(snap.data() as Omit<InvitationDoc, 'id'>) };
    return {
      invitation,
      normalizedCode,
      expired: isInviteExpired(invitation.expiresAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `invitations/${normalizedCode}`);
  }
}

export async function requestToJoinProject(params: {
  invitation: InvitationDoc;
  actor: UserProfile;
}): Promise<void> {
  const { invitation, actor } = params;

  if (invitation.createdByUid === actor.uid) {
    throw new Error('You created this project, so you are already a member.');
  }
  if (actor.role !== invitation.targetRole) {
    throw new Error(
      `This invite is for a ${invitation.targetRole}. Your account role is ${actor.role}.`
    );
  }
  if (invitation.status !== 'active') {
    throw new Error(
      invitation.status === 'requested'
        ? 'A join request has already been submitted with this single-use code.'
        : invitation.status === 'approved'
          ? 'This single-use invite code has already been used.'
          : invitation.status === 'revoked'
            ? 'This invite code has been revoked by the project creator.'
            : 'This invite code is no longer active.'
    );
  }
  if (isInviteExpired(invitation.expiresAt)) {
    throw new Error('This invite code has expired. Ask the creator to generate a new one.');
  }

  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Please sign in with a verified Google account to request access.');
  }

  try {
    await updateDoc(doc(db, 'invitations', invitation.code), {
      status: 'requested',
      requestedByUid: actor.uid,
      requestedByName: makeActorName(actor),
      requestedByEmail: clampStr(user.email.trim(), VALIDATION.EMAIL_MAX),
      requestedByRole: actor.role,
      requestedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `invitations/${invitation.code}`);
  }
}

export async function approveJoinRequest(params: {
  invitation: InvitationDoc;
  project: ProjectDoc;
  actor: UserProfile;
}): Promise<void> {
  const { invitation, project, actor } = params;
  if (project.createdByUid !== actor.uid) {
    throw new Error('Only the project creator can approve join requests.');
  }
  if (
    !invitation.requestedByUid ||
    !invitation.requestedByName ||
    !invitation.requestedByEmail ||
    !invitation.requestedByRole
  ) {
    throw new Error('This invitation does not have a valid pending join request.');
  }
  if (invitation.status !== 'requested') {
    throw new Error('This join request is no longer pending.');
  }
  if (isInviteExpired(invitation.expiresAt)) {
    throw new Error('This invitation expired before approval. Generate a fresh invite code.');
  }

  const isClientTarget = invitation.targetRole === 'client';
  const projectUpdate: Record<string, unknown> = {
    memberUids: [project.createdByUid, invitation.requestedByUid],
    lastApprovedInviteCode: invitation.code,
    updatedAt: serverTimestamp(),
  };

  if (isClientTarget) {
    projectUpdate.clientUid = invitation.requestedByUid;
    projectUpdate.clientName = clampStr(invitation.requestedByName, VALIDATION.DISPLAY_NAME_MAX);
  } else {
    projectUpdate.freelancerUid = invitation.requestedByUid;
    projectUpdate.freelancerName = clampStr(invitation.requestedByName, VALIDATION.DISPLAY_NAME_MAX);
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'invitations', invitation.code), {
    status: 'approved',
    decidedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'projects', project.id), projectUpdate);
  batch.set(doc(db, 'projects', project.id, 'members', invitation.requestedByUid), {
    uid: invitation.requestedByUid,
    projectId: project.id,
    displayName: clampStr(invitation.requestedByName, VALIDATION.DISPLAY_NAME_MAX),
    email: clampStr(invitation.requestedByEmail, VALIDATION.EMAIL_MAX),
    role: invitation.requestedByRole,
    joinedVia: 'invitation',
    joinedAt: serverTimestamp(),
  });
  const historyRef = doc(collection(db, 'projects', project.id, 'history'));
  batch.set(historyRef, {
    projectId: project.id,
    action: 'join_approved',
    summary: clampStr(
      `Approved ${invitation.requestedByName} (${invitation.requestedByRole}) to join using code ${invitation.code}.`,
      VALIDATION.SUMMARY_MAX
    ),
    actorUid: actor.uid,
    actorName: makeActorName(actor),
    actorRole: actor.role,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${project.id}`);
  }
}

export async function declineJoinRequest(params: {
  invitation: InvitationDoc;
  actor: UserProfile;
}): Promise<void> {
  const { invitation, actor } = params;
  const requesterLabel = invitation.requestedByName || 'Requester';
  const batch = writeBatch(db);
  batch.update(doc(db, 'invitations', invitation.code), {
    status: 'rejected',
    decidedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  const historyRef = doc(collection(db, 'projects', invitation.projectId, 'history'));
  batch.set(historyRef, {
    projectId: invitation.projectId,
    action: 'join_declined',
    summary: clampStr(
      `Declined join request from ${requesterLabel} for invite code ${invitation.code}.`,
      VALIDATION.SUMMARY_MAX
    ),
    actorUid: actor.uid,
    actorName: makeActorName(actor),
    actorRole: actor.role,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `invitations/${invitation.code}`);
  }
}

// ---------- Stage 2: Discovery Choices ----------
export async function saveDiscoveryChoice(params: {
  projectId: string;
  websiteType: WebsiteTypeId;
  targetKind: 'layout' | 'feature' | 'question';
  targetId: string;
  choice: DiscoveryChoiceValue;
  note: string;
  actor: UserProfile;
}): Promise<void> {
  const safeId = `${params.targetKind}_${params.targetId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  try {
    await setDoc(doc(db, 'projects', params.projectId, 'discoveryChoices', safeId), {
      projectId: params.projectId,
      websiteType: params.websiteType,
      targetKind: params.targetKind,
      targetId: clampStr(params.targetId, 100),
      choice: params.choice,
      note: clampStr(params.note.trim(), 1000),
      updatedByUid: params.actor.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${params.projectId}/discoveryChoices/${safeId}`);
  }
}

export async function saveCategoryRequirementsBatch(params: {
  project: ProjectDoc;
  websiteType: WebsiteTypeId;
  entries: Array<{ targetId: string; label: string; value: string }>;
  actor: UserProfile;
  summaryTitle?: string;
}): Promise<number> {
  const { project, websiteType, entries, actor } = params;
  const nonEmpty = entries.filter((e) => e.value.trim().length > 0);
  if (nonEmpty.length === 0) {
    throw new Error('Please fill in at least one requirement field before saving.');
  }

  const batch = writeBatch(db);
  for (const entry of nonEmpty) {
    const safeId = `question_${entry.targetId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    batch.set(doc(db, 'projects', project.id, 'discoveryChoices', safeId), {
      projectId: project.id,
      websiteType,
      targetKind: 'question',
      targetId: clampStr(entry.targetId, 100),
      choice: 'answered',
      note: clampStr(entry.value.trim(), 1000),
      updatedByUid: actor.uid,
      updatedAt: serverTimestamp(),
    });
  }

  const projectUpdate: Record<string, unknown> = {
    websiteType,
    currentStage: Math.max(project.currentStage || 1, 2),
    status: project.status === 'setup' ? 'discovery' : project.status,
    updatedAt: serverTimestamp(),
  };
  if (params.summaryTitle?.trim() && !project.businessSummary?.trim()) {
    projectUpdate.businessSummary = clampStr(params.summaryTitle.trim(), VALIDATION.BUSINESS_SUMMARY_MAX);
  }
  batch.update(doc(db, 'projects', project.id), projectUpdate);

  const actorName = makeActorName(actor);
  batch.set(doc(collection(db, 'projects', project.id, 'history')), {
    projectId: project.id,
    action: 'requirements_submitted',
    summary: clampStr(
      `${actorName} saved ${nonEmpty.length} ${websiteType} requirement${nonEmpty.length === 1 ? '' : 's'}.`,
      VALIDATION.SUMMARY_MAX
    ),
    actorUid: actor.uid,
    actorName,
    actorRole: actor.role,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${project.id}/discoveryChoices`);
  }

  return nonEmpty.length;
}

// ---------- Stage 3: Design DNA ----------
export async function saveDesignDnaConfig(params: {
  projectId: string;
  paletteColors: string[];
  typographyStyle: string;
  savedLayout: string;
  actor: UserProfile;
  exists: boolean;
}): Promise<void> {
  const ref = doc(db, 'projects', params.projectId, 'designDna', 'config');
  try {
    if (params.exists) {
      await updateDoc(ref, {
        paletteColors: params.paletteColors.slice(0, 8),
        typographyStyle: clampStr(params.typographyStyle, 80),
        savedLayout: clampStr(params.savedLayout, 100),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        projectId: params.projectId,
        kind: 'config',
        title: 'Design DNA Preferences',
        category: 'config',
        imageSource: '',
        likes: '',
        dislikes: '',
        isFavorite: false,
        paletteColors: params.paletteColors.slice(0, 8),
        typographyStyle: clampStr(params.typographyStyle, 80),
        savedLayout: clampStr(params.savedLayout, 100),
        createdByUid: params.actor.uid,
        createdByName: makeActorName(params.actor),
        createdByRole: params.actor.role,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logHistory(
      params.projectId,
      'design_dna_updated',
      'Updated Design DNA palette, typography, or layout preferences.',
      params.actor
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${params.projectId}/designDna/config`);
  }
}

export async function addDesignDnaReference(params: {
  projectId: string;
  title: string;
  category: string;
  imageSource: string;
  likes: string;
  dislikes: string;
  isFavorite?: boolean;
  actor: UserProfile;
}): Promise<string> {
  const ref = doc(collection(db, 'projects', params.projectId, 'designDna'));
  try {
    await setDoc(ref, {
      projectId: params.projectId,
      kind: 'reference',
      title: clampStr(params.title.trim() || 'Saved Reference', 140),
      category: clampStr(params.category.trim() || 'custom', 60),
      imageSource: params.imageSource,
      likes: clampStr(params.likes.trim(), 1000),
      dislikes: clampStr(params.dislikes.trim(), 1000),
      isFavorite: Boolean(params.isFavorite),
      paletteColors: [],
      typographyStyle: '',
      savedLayout: '',
      createdByUid: params.actor.uid,
      createdByName: makeActorName(params.actor),
      createdByRole: params.actor.role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logHistory(
      params.projectId,
      'design_reference_saved',
      `Saved Design DNA reference "${params.title.trim() || 'Saved Reference'}".`,
      params.actor
    );
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${params.projectId}/designDna/${ref.id}`);
  }
}

export async function updateDesignDnaReference(params: {
  projectId: string;
  item: DesignDnaItemDoc;
  likes?: string;
  dislikes?: string;
  isFavorite?: boolean;
  title?: string;
}): Promise<void> {
  const ref = doc(db, 'projects', params.projectId, 'designDna', params.item.id);
  try {
    await updateDoc(ref, {
      title: clampStr((params.title ?? params.item.title).trim(), 140),
      likes: clampStr((params.likes ?? params.item.likes).trim(), 1000),
      dislikes: clampStr((params.dislikes ?? params.item.dislikes).trim(), 1000),
      isFavorite: params.isFavorite ?? params.item.isFavorite,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${params.projectId}/designDna/${params.item.id}`);
  }
}

export async function deleteDesignDnaReference(projectId: string, itemId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'designDna', itemId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}/designDna/${itemId}`);
  }
}

// ---------- Stage 4: Design Battle ----------
export async function createDesignBattle(params: {
  projectId: string;
  title: string;
  prompt: string;
  conceptATitle: string;
  conceptADesc: string;
  conceptAImage: string;
  conceptBTitle: string;
  conceptBDesc: string;
  conceptBImage: string;
  actor: UserProfile;
}): Promise<string> {
  const ref = doc(collection(db, 'projects', params.projectId, 'designBattles'));
  try {
    await setDoc(ref, {
      projectId: params.projectId,
      title: clampStr(params.title.trim(), 140),
      prompt: clampStr(params.prompt.trim(), 1000),
      conceptATitle: clampStr(params.conceptATitle.trim(), 100),
      conceptADesc: clampStr(params.conceptADesc.trim(), 800),
      conceptAImage: params.conceptAImage,
      conceptBTitle: clampStr(params.conceptBTitle.trim(), 100),
      conceptBDesc: clampStr(params.conceptBDesc.trim(), 800),
      conceptBImage: params.conceptBImage,
      decision: 'pending',
      feedback: '',
      createdByUid: params.actor.uid,
      createdByName: makeActorName(params.actor),
      decidedByUid: null,
      decidedByName: null,
      decidedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logHistory(
      params.projectId,
      'design_battle_created',
      `Created Design Battle "${params.title.trim()}" (${params.conceptATitle} vs ${params.conceptBTitle}).`,
      params.actor
    );
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${params.projectId}/designBattles/${ref.id}`);
  }
}

export async function decideDesignBattle(params: {
  projectId: string;
  battle: DesignBattleDoc;
  decision: Exclude<DesignBattleDecision, 'pending'>;
  feedback: string;
  actor: UserProfile;
}): Promise<void> {
  const ref = doc(db, 'projects', params.projectId, 'designBattles', params.battle.id);
  const label =
    params.decision === 'a'
      ? `Design A (${params.battle.conceptATitle})`
      : params.decision === 'b'
        ? `Design B (${params.battle.conceptBTitle})`
        : 'Neither concept';
  try {
    await updateDoc(ref, {
      decision: params.decision,
      feedback: clampStr(params.feedback.trim(), 1500),
      decidedByUid: params.actor.uid,
      decidedByName: makeActorName(params.actor),
      decidedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logHistory(
      params.projectId,
      'design_battle_decided',
      `Selected ${label} in "${params.battle.title}".`,
      params.actor
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${params.projectId}/designBattles/${params.battle.id}`);
  }
}

// ---------- Stage 4/6: Pin Your Feedback ----------
export async function createFeedbackPin(params: {
  projectId: string;
  targetId: string;
  targetLabel: string;
  areaLabel: string;
  xPct: number;
  yPct: number;
  body: string;
  actor: UserProfile;
}): Promise<void> {
  const ref = doc(collection(db, 'projects', params.projectId, 'feedbackPins'));
  try {
    await setDoc(ref, {
      projectId: params.projectId,
      targetId: clampStr(params.targetId, 128),
      targetLabel: clampStr(params.targetLabel, 140),
      areaLabel: clampStr(params.areaLabel.trim() || 'Selected area', 100),
      xPct: Math.max(0, Math.min(100, Number(params.xPct.toFixed(2)))),
      yPct: Math.max(0, Math.min(100, Number(params.yPct.toFixed(2)))),
      body: clampStr(params.body.trim(), 1500),
      status: 'pending',
      resolutionNote: '',
      authorUid: params.actor.uid,
      authorName: makeActorName(params.actor),
      authorRole: params.actor.role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logHistory(
      params.projectId,
      'feedback_pin_added',
      `Pinned feedback on "${params.targetLabel}" (${params.areaLabel.trim() || 'area'}).`,
      params.actor
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${params.projectId}/feedbackPins/${ref.id}`);
  }
}

export async function updateFeedbackPinStatus(params: {
  projectId: string;
  pin: FeedbackPinDoc;
  status: FeedbackPinStatus;
  resolutionNote: string;
  actor: UserProfile;
}): Promise<void> {
  const ref = doc(db, 'projects', params.projectId, 'feedbackPins', params.pin.id);
  try {
    await updateDoc(ref, {
      status: params.status,
      resolutionNote: clampStr(params.resolutionNote.trim(), 1000),
      updatedAt: serverTimestamp(),
    });
    await logHistory(
      params.projectId,
      'feedback_pin_updated',
      `Marked pin "${params.pin.areaLabel}" as ${params.status}.`,
      params.actor
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${params.projectId}/feedbackPins/${params.pin.id}`);
  }
}

// ---------- Stage 5: AI Brief Intelligence ----------
export async function runBriefIntelligence(payload: {
  websiteType: string;
  projectTitle: string;
  description: string;
  businessSummary: string;
  targetAudience: string;
  primaryGoal: string;
  discoveryAnswers: Array<{ question: string; answer: string }>;
  designPreferences: {
    paletteColors: string[];
    typographyStyle: string;
    savedLayout: string;
    referencesSummary: string;
  };
  existingRequirements: string[];
}): Promise<BriefIntelligenceResult> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to run Brief Intelligence.');
  const idToken = await user.getIdToken();

  const res = await fetch('/api/brief-intelligence', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as BriefIntelligenceResult & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Unable to run Brief Intelligence right now.');
  }
  return data;
}

// ---------- Stage 6: Requirements ----------
export async function addRequirement(params: {
  projectId: string;
  title: string;
  detail: string;
  source: 'client' | 'freelancer' | 'ai_suggested';
  reason: string;
  status?: 'pending' | 'missing' | 'excluded' | 'scope_change';
  scopeVersion?: number;
  actor: UserProfile;
}): Promise<void> {
  const ref = doc(collection(db, 'projects', params.projectId, 'requirements'));
  try {
    await setDoc(ref, {
      projectId: params.projectId,
      title: clampStr(params.title.trim(), 200),
      detail: clampStr(params.detail.trim(), 1500),
      source: params.source,
      reason: clampStr(params.reason.trim(), 1000),
      status: params.status || 'pending',
      clientApproval: 'pending',
      freelancerApproval: 'pending',
      scopeVersion: params.scopeVersion || 1,
      createdByUid: params.actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logHistory(
      params.projectId,
      'requirement_added',
      `Added requirement "${params.title.trim()}" (${params.source === 'ai_suggested' ? 'AI suggestion awaiting approval' : params.source}).`,
      params.actor
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${params.projectId}/requirements/${ref.id}`);
  }
}

export async function updateRequirementApproval(params: {
  projectId: string;
  req: RequirementDoc;
  approval: ApprovalState;
  actor: UserProfile;
}): Promise<void> {
  const field = params.actor.role === 'client' ? 'clientApproval' : 'freelancerApproval';
  try {
    await updateDoc(doc(db, 'projects', params.projectId, 'requirements', params.req.id), {
      [field]: params.approval,
      updatedAt: serverTimestamp(),
    });
    await logHistory(
      params.projectId,
      'requirement_approval',
      `${params.actor.role} marked "${params.req.title}" as ${params.approval}.`,
      params.actor
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${params.projectId}/requirements/${params.req.id}`);
  }
}

export async function deleteRequirement(projectId: string, reqId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'requirements', reqId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}/requirements/${reqId}`);
  }
}

// ---------- Stage 7: Scope Lock Agreement ----------
export async function saveScopeAgreement(params: {
  projectId: string;
  version: number;
  fields: {
    objectives: string;
    pages: string;
    features: string;
    designPreferences: string;
    integrations: string;
    deliverables: string;
    excludedFeatures: string;
    additionalRequirements: string;
  };
  exists: boolean;
  actor: UserProfile;
}): Promise<void> {
  const versionId = `v${params.version}`;
  const ref = doc(db, 'projects', params.projectId, 'scopeAgreements', versionId);
  const cleaned = {
    objectives: clampStr(params.fields.objectives.trim(), 3000),
    pages: clampStr(params.fields.pages.trim(), 3000),
    features: clampStr(params.fields.features.trim(), 4000),
    designPreferences: clampStr(params.fields.designPreferences.trim(), 3000),
    integrations: clampStr(params.fields.integrations.trim(), 2000),
    deliverables: clampStr(params.fields.deliverables.trim(), 3000),
    excludedFeatures: clampStr(params.fields.excludedFeatures.trim(), 3000),
    additionalRequirements: clampStr(params.fields.additionalRequirements.trim(), 3000),
  };

  try {
    if (params.exists) {
      await updateDoc(ref, {
        ...cleaned,
        clientApproval: 'pending',
        freelancerApproval: 'pending',
        clientApprovedAt: null,
        freelancerApprovedAt: null,
        status: 'draft',
        updatedByUid: params.actor.uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        projectId: params.projectId,
        version: params.version,
        ...cleaned,
        clientApproval: 'pending',
        freelancerApproval: 'pending',
        clientApprovedAt: null,
        freelancerApprovedAt: null,
        status: 'draft',
        updatedByUid: params.actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logHistory(
      params.projectId,
      'scope_saved',
      `Saved Scope Agreement ${versionId} (approvals reset to pending for mutual review).`,
      params.actor
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${params.projectId}/scopeAgreements/${versionId}`);
  }
}

export async function approveScopeAgreement(params: {
  project: ProjectDoc;
  agreement: ScopeAgreementDoc;
  approval: ApprovalState;
  actor: UserProfile;
}): Promise<void> {
  const { project, agreement, approval, actor } = params;
  const isClient = actor.role === 'client';
  const otherApproval = isClient ? agreement.freelancerApproval : agreement.clientApproval;
  const willLock = approval === 'approved' && otherApproval === 'approved';
  const versionId = `v${agreement.version}`;
  const ref = doc(db, 'projects', project.id, 'scopeAgreements', versionId);

  const updatePayload: Record<string, unknown> = {
    status: willLock ? 'locked' : 'draft',
    updatedByUid: actor.uid,
    updatedAt: serverTimestamp(),
  };

  if (isClient) {
    updatePayload.clientApproval = approval;
    updatePayload.clientApprovedAt = approval === 'approved' ? serverTimestamp() : null;
  } else {
    updatePayload.freelancerApproval = approval;
    updatePayload.freelancerApprovedAt = approval === 'approved' ? serverTimestamp() : null;
  }

  try {
    await updateDoc(ref, updatePayload);
    if (willLock) {
      await updateDoc(doc(db, 'projects', project.id), {
        status: 'locked',
        scopeLocked: true,
        scopeVersion: agreement.version,
        updatedAt: serverTimestamp(),
      });
    }
    await logHistory(
      project.id,
      willLock ? 'scope_locked' : 'scope_approval',
      willLock
        ? `Both parties approved Scope Agreement ${versionId}. Scope is now LOCKED.`
        : `${actor.role} marked Scope Agreement ${versionId} as ${approval}.`,
      actor
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${project.id}/scopeAgreements/${versionId}`);
  }
}

// ---------- Stage 8: Change Impact Tracker ----------
export async function createChangeRequest(params: {
  projectId: string;
  title: string;
  originalRequirement: string;
  requestedChange: string;
  reason: string;
  actor: UserProfile;
}): Promise<void> {
  const ref = doc(collection(db, 'projects', params.projectId, 'changeRequests'));
  try {
    await setDoc(ref, {
      projectId: params.projectId,
      title: clampStr(params.title.trim(), 160),
      originalRequirement: clampStr(params.originalRequirement.trim(), 2000),
      requestedChange: clampStr(params.requestedChange.trim(), 2000),
      reason: clampStr(params.reason.trim(), 1500),
      effortEstimate: '',
      costImpact: '',
      freelancerNote: '',
      status: 'pending',
      clientApproval: 'pending',
      freelancerApproval: 'pending',
      requestedByUid: params.actor.uid,
      requestedByName: makeActorName(params.actor),
      requestedByRole: params.actor.role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logHistory(
      params.projectId,
      'change_requested',
      `Submitted change request "${params.title.trim()}" (pending mutual review).`,
      params.actor
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${params.projectId}/changeRequests/${ref.id}`);
  }
}

export async function updateChangeRequest(params: {
  projectId: string;
  request: ChangeRequestDoc;
  approval?: ApprovalState;
  effortEstimate?: string;
  costImpact?: string;
  freelancerNote?: string;
  actor: UserProfile;
}): Promise<void> {
  const { request, actor } = params;
  const isClient = actor.role === 'client';
  const nextApproval = params.approval ?? (isClient ? request.clientApproval : request.freelancerApproval);
  const otherApproval = isClient ? request.freelancerApproval : request.clientApproval;

  const nextStatus: 'pending' | 'approved' | 'rejected' =
    nextApproval === 'rejected' || otherApproval === 'rejected'
      ? 'rejected'
      : nextApproval === 'approved' && otherApproval === 'approved'
        ? 'approved'
        : 'pending';

  const payload: Record<string, unknown> = {
    status: nextStatus,
    updatedAt: serverTimestamp(),
  };

  if (isClient) {
    payload.clientApproval = nextApproval;
  } else {
    payload.freelancerApproval = nextApproval;
    payload.effortEstimate = clampStr((params.effortEstimate ?? request.effortEstimate).trim(), 200);
    payload.costImpact = clampStr((params.costImpact ?? request.costImpact).trim(), 200);
    payload.freelancerNote = clampStr((params.freelancerNote ?? request.freelancerNote).trim(), 1000);
  }

  try {
    await updateDoc(doc(db, 'projects', params.projectId, 'changeRequests', request.id), payload);
    await logHistory(
      params.projectId,
      'change_updated',
      `${actor.role} updated change request "${request.title}" (${nextStatus}).`,
      actor
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${params.projectId}/changeRequests/${request.id}`);
  }
}

// ---------- Stage 6: Comments & Chat Messages ----------
export async function addComment(params: {
  projectId: string;
  targetId: string;
  body: string;
  actor: UserProfile;
}): Promise<void> {
  const ref = doc(collection(db, 'projects', params.projectId, 'comments'));
  try {
    await setDoc(ref, {
      projectId: params.projectId,
      targetId: clampStr(params.targetId, 128),
      body: clampStr(params.body.trim(), 2000),
      authorUid: params.actor.uid,
      authorName: makeActorName(params.actor),
      authorRole: params.actor.role,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${params.projectId}/comments/${ref.id}`);
  }
}

export async function sendChatMessage(params: {
  projectId: string;
  body: string;
  actor: UserProfile;
}): Promise<void> {
  const ref = doc(collection(db, 'projects', params.projectId, 'messages'));
  try {
    await setDoc(ref, {
      projectId: params.projectId,
      body: clampStr(params.body.trim(), 2000),
      senderUid: params.actor.uid,
      senderName: makeActorName(params.actor),
      senderRole: params.actor.role,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${params.projectId}/messages/${ref.id}`);
  }
}

// ---------- Shared Original Client Request, AI Analysis, Client Responses, Conflicts & Living Brief ----------

function makeBriefBase(params: {
  projectId: string;
  domain: ProjectDomain;
  actor: UserProfile;
  existing: BriefRecordDoc | null;
}) {
  const actorName = makeActorName(params.actor);
  if (params.existing) {
    return {
      projectId: params.projectId,
      domain: params.domain,
      originalRequest: params.existing.originalRequest || '',
      originalRequestByUid: params.existing.originalRequestByUid || '',
      originalRequestByName: params.existing.originalRequestByName || '',
      originalRequestAt: params.existing.originalRequestAt || '',
      sharedWithClient: Boolean(params.existing.sharedWithClient),
      analysis: params.existing.analysis || null,
      responses: (params.existing.responses || []).slice(0, 60),
      conflicts: (params.existing.conflicts || []).slice(0, 40),
      changeLog: (params.existing.changeLog || []).slice(0, 80),
      deadline: params.existing.deadline || '',
      contentResources: params.existing.contentResources || '',
      revisionNumber: (params.existing.revisionNumber || 1) + 1,
      updatedByUid: params.actor.uid,
      updatedByName: actorName,
      updatedByRole: params.actor.role,
      updatedAt: serverTimestamp(),
    };
  }
  return {
    projectId: params.projectId,
    domain: params.domain,
    originalRequest: '',
    originalRequestByUid: params.actor.uid,
    originalRequestByName: actorName,
    originalRequestAt: '',
    sharedWithClient: false,
    analysis: null,
    responses: [] as ClientResponseItem[],
    conflicts: [] as BriefConflictItem[],
    changeLog: [] as BriefChangeLogEntry[],
    deadline: '',
    contentResources: '',
    revisionNumber: 1,
    updatedByUid: params.actor.uid,
    updatedByName: actorName,
    updatedByRole: params.actor.role,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function makeLogId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

async function persistBriefRecord(
  projectId: string,
  existing: BriefRecordDoc | null,
  payload: Record<string, unknown>
): Promise<void> {
  const ref = doc(db, 'projects', projectId, 'briefRecords', 'current');
  if (existing) {
    await updateDoc(ref, payload);
  } else {
    await setDoc(ref, payload);
  }
}

export async function analyzeOriginalRequest(payload: {
  domain: ProjectDomain;
  message: string;
  userRole: UserRole;
}): Promise<Omit<BriefAnalysisSnapshot, 'analyzedAt' | 'analyzedByUid' | 'analyzedByName'>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to run AI requirement analysis.');
  const idToken = await user.getIdToken();

  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as Omit<
    BriefAnalysisSnapshot,
    'analyzedAt' | 'analyzedByUid' | 'analyzedByName'
  > & { error?: string };

  if (!res.ok) {
    throw new Error(data.error || 'Unable to analyze the client request right now.');
  }
  return data;
}

export async function detectBriefConflicts(payload: {
  domain: ProjectDomain;
  originalRequest: string;
  deadline: string;
  confirmedRequirements: Array<{ text: string; exactSourceQuote?: string }>;
  clientResponses: Array<{ prompt: string; answer: string }>;
}): Promise<{
  conflicts: Array<{
    topic: string;
    originalValue: string;
    newValue: string;
    originalSource: string;
    newSource: string;
    explanation: string;
    clarificationPrompt: string;
  }>;
}> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to run conflict detection.');
  const idToken = await user.getIdToken();

  const res = await fetch('/api/detect-conflicts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as {
    conflicts?: Array<{
      topic: string;
      originalValue: string;
      newValue: string;
      originalSource: string;
      newSource: string;
      explanation: string;
      clarificationPrompt: string;
    }>;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Unable to check for conflicts right now.');
  }
  return { conflicts: data.conflicts || [] };
}

export async function saveOriginalRequest(params: {
  project: ProjectDoc;
  existing: BriefRecordDoc | null;
  domain: ProjectDomain;
  originalRequest: string;
  deadline?: string;
  contentResources?: string;
  actor: UserProfile;
}): Promise<void> {
  const { project, existing, domain, actor } = params;
  const trimmedRequest = clampStr(params.originalRequest, 20000);
  if (trimmedRequest.trim().length < 10) {
    throw new Error('Please enter at least 10 characters of the original client message.');
  }

  const actorName = makeActorName(actor);
  const nowIso = new Date().toISOString();
  const base = makeBriefBase({ projectId: project.id, domain, actor, existing });
  const prevReq = existing?.originalRequest || '';

  const changeLog: BriefChangeLogEntry[] = [...(base.changeLog as BriefChangeLogEntry[])];
  if (prevReq && prevReq !== trimmedRequest) {
    changeLog.unshift({
      id: makeLogId('chg'),
      itemLabel: 'Original client request',
      previousValue: clampStr(prevReq, 220),
      newValue: clampStr(trimmedRequest, 220),
      changedByName: actorName,
      changedByRole: actor.role,
      changedAt: nowIso,
    });
  }

  try {
    await persistBriefRecord(project.id, existing, {
      ...base,
      originalRequest: trimmedRequest,
      originalRequestByUid: actor.uid,
      originalRequestByName: actorName,
      originalRequestAt: nowIso,
      deadline: clampStr((params.deadline ?? existing?.deadline ?? '').trim(), 500),
      contentResources: clampStr((params.contentResources ?? existing?.contentResources ?? '').trim(), 3000),
      changeLog: changeLog.slice(0, 80),
    });

    if (!project.businessSummary?.trim()) {
      await updateDoc(doc(db, 'projects', project.id), {
        businessSummary: clampStr(trimmedRequest.trim(), VALIDATION.BUSINESS_SUMMARY_MAX),
        updatedAt: serverTimestamp(),
      });
    }

    await logHistory(
      project.id,
      'original_request_saved',
      `${actorName} saved the original ${domain} client request.`,
      actor
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${project.id}/briefRecords/current`);
  }
}

export async function saveAnalysisToProject(params: {
  project: ProjectDoc;
  existing: BriefRecordDoc | null;
  domain: ProjectDomain;
  originalRequest: string;
  analysisResult: Omit<BriefAnalysisSnapshot, 'analyzedAt' | 'analyzedByUid' | 'analyzedByName'>;
  shareImmediately?: boolean;
  actor: UserProfile;
}): Promise<void> {
  const { project, existing, domain, originalRequest, analysisResult, actor } = params;
  const actorName = makeActorName(actor);
  const nowIso = new Date().toISOString();
  const base = makeBriefBase({ projectId: project.id, domain, actor, existing });

  const analysis: BriefAnalysisSnapshot = {
    ...analysisResult,
    analyzedAt: nowIso,
    analyzedByUid: actor.uid,
    analyzedByName: actorName,
  };

  // Preserve any existing answers keyed by id OR identical normalized prompt
  const existingResponses = existing?.responses || [];
  const findPrev = (id: string, prompt: string) =>
    existingResponses.find(
      (r) => r.id === id || r.prompt.trim().toLowerCase() === prompt.trim().toLowerCase()
    );

  const nextResponses: ClientResponseItem[] = [];
  const seenPrompts = new Set<string>();

  for (const q of analysis.clarificationQuestions) {
    const norm = q.question.trim().toLowerCase();
    if (!norm || seenPrompts.has(norm)) continue;
    seenPrompts.add(norm);
    const prev = findPrev(q.id, q.question);
    nextResponses.push({
      id: q.id,
      kind: 'question',
      prompt: q.question,
      priority: q.priority,
      suggestedOptions: q.suggestedOptions || [],
      draftAnswer: prev?.draftAnswer || '',
      submittedAnswer: prev?.submittedAnswer || '',
      status: prev?.status || 'unanswered',
      previousAnswers: prev?.previousAnswers || [],
      updatedByUid: prev?.updatedByUid || '',
      updatedByName: prev?.updatedByName || '',
      updatedAt: prev?.updatedAt || '',
    });
  }

  for (let i = 0; i < analysis.missingInformation.length; i++) {
    const miss = analysis.missingInformation[i];
    const prompt = `Missing detail: ${miss.item}`;
    const norm = prompt.toLowerCase();
    if (seenPrompts.has(norm) || nextResponses.length >= 45) continue;
    seenPrompts.add(norm);
    const id = `miss_${i + 1}`;
    const prev = findPrev(id, prompt);
    nextResponses.push({
      id,
      kind: 'missing',
      prompt,
      priority: 'High',
      suggestedOptions: [],
      draftAnswer: prev?.draftAnswer || '',
      submittedAnswer: prev?.submittedAnswer || '',
      status: prev?.status || 'unanswered',
      previousAnswers: prev?.previousAnswers || [],
      updatedByUid: prev?.updatedByUid || '',
      updatedByName: prev?.updatedByName || '',
      updatedAt: prev?.updatedAt || '',
    });
  }

  for (const reqItem of analysis.requirements) {
    if (reqItem.status === 'Confirmed' || !reqItem.suggestedQuestion?.trim()) continue;
    const norm = reqItem.suggestedQuestion.trim().toLowerCase();
    if (seenPrompts.has(norm) || nextResponses.length >= 55) continue;
    seenPrompts.add(norm);
    const id = `rq_${reqItem.id}`;
    const prev = findPrev(id, reqItem.suggestedQuestion);
    nextResponses.push({
      id,
      kind: 'requirement',
      prompt: reqItem.suggestedQuestion,
      priority: reqItem.status === 'Missing' ? 'High' : 'Medium',
      suggestedOptions: [],
      linkedReqId: reqItem.id,
      draftAnswer: prev?.draftAnswer || '',
      submittedAnswer: prev?.submittedAnswer || '',
      status: prev?.status || 'unanswered',
      previousAnswers: prev?.previousAnswers || [],
      updatedByUid: prev?.updatedByUid || '',
      updatedByName: prev?.updatedByName || '',
      updatedAt: prev?.updatedAt || '',
    });
  }

  const changeLog: BriefChangeLogEntry[] = [
    {
      id: makeLogId('chg'),
      itemLabel: 'AI Requirement Analysis',
      previousValue: existing?.analysis
        ? `${existing.analysis.requirements.length} requirements analyzed`
        : 'Not analyzed yet',
      newValue: `${analysis.requirements.length} requirements (${analysis.requirements.filter((r) => r.status === 'Confirmed').length} confirmed, ${analysis.requirements.filter((r) => r.status === 'Unclear').length} unclear, ${analysis.requirements.filter((r) => r.status === 'Missing').length} missing)`,
      changedByName: actorName,
      changedByRole: actor.role,
      changedAt: nowIso,
    },
    ...(base.changeLog as BriefChangeLogEntry[]),
  ].slice(0, 80);

  try {
    await persistBriefRecord(project.id, existing, {
      ...base,
      originalRequest: clampStr(originalRequest, 20000),
      originalRequestByUid: existing?.originalRequestByUid || actor.uid,
      originalRequestByName: existing?.originalRequestByName || actorName,
      originalRequestAt: existing?.originalRequestAt || nowIso,
      sharedWithClient: params.shareImmediately ?? base.sharedWithClient,
      analysis,
      responses: nextResponses.slice(0, 60),
      changeLog,
    });

    await logHistory(
      project.id,
      'ai_analysis_saved',
      `${actorName} ran AI requirement analysis (${analysis.requirements.length} items, ${analysis.vagueTerms.length} vague words, ${nextResponses.length} questions).`,
      actor
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${project.id}/briefRecords/current`);
  }
}

export async function toggleShareBriefWithClient(params: {
  project: ProjectDoc;
  existing: BriefRecordDoc;
  shared: boolean;
  actor: UserProfile;
}): Promise<void> {
  const base = makeBriefBase({
    projectId: params.project.id,
    domain: params.existing.domain,
    actor: params.actor,
    existing: params.existing,
  });
  try {
    await persistBriefRecord(params.project.id, params.existing, {
      ...base,
      sharedWithClient: params.shared,
    });
    await logHistory(
      params.project.id,
      params.shared ? 'brief_shared' : 'brief_unshared',
      params.shared
        ? `${makeActorName(params.actor)} shared the analyzed brief and questions with the client.`
        : `${makeActorName(params.actor)} paused client sharing for edits.`,
      params.actor
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${params.project.id}/briefRecords/current`);
  }
}

export async function saveClientBriefResponses(params: {
  project: ProjectDoc;
  existing: BriefRecordDoc;
  draftsById: Record<string, string>;
  mode: 'draft' | 'submit';
  deadline?: string;
  contentResources?: string;
  detectedConflicts?: Array<{
    topic: string;
    originalValue: string;
    newValue: string;
    originalSource: string;
    newSource: string;
    explanation: string;
    clarificationPrompt: string;
  }>;
  latestScopeAgreement?: ScopeAgreementDoc | null;
  actor: UserProfile;
}): Promise<{ changedCount: number; reApprovalTriggered: boolean }> {
  const { project, existing, draftsById, mode, actor } = params;
  const actorName = makeActorName(actor);
  const nowIso = new Date().toISOString();
  const base = makeBriefBase({
    projectId: project.id,
    domain: existing.domain,
    actor,
    existing,
  });

  const changeLog: BriefChangeLogEntry[] = [...(base.changeLog as BriefChangeLogEntry[])];
  let changedCount = 0;

  const nextResponses: ClientResponseItem[] = (existing.responses || []).map((item) => {
    const rawDraft = draftsById[item.id] ?? item.draftAnswer ?? '';
    const trimmed = clampStr(rawDraft.trim(), 1500);

    if (mode === 'draft') {
      if (trimmed === item.draftAnswer) return item;
      return {
        ...item,
        draftAnswer: trimmed,
        status: item.status === 'submitted' ? 'submitted' : trimmed ? 'draft' : 'unanswered',
        updatedByUid: actor.uid,
        updatedByName: actorName,
        updatedAt: nowIso,
      };
    }

    // Submit mode: preserve previous submitted answer instead of silently overwriting!
    if (!trimmed) {
      return { ...item, draftAnswer: '' };
    }
    const prevValue = item.submittedAnswer || '';
    if (prevValue === trimmed && item.status === 'submitted') {
      return item;
    }

    changedCount += 1;
    const previousAnswers = [...(item.previousAnswers || [])];
    if (prevValue && prevValue !== trimmed) {
      previousAnswers.unshift({
        value: prevValue,
        submittedByName: item.updatedByName || 'Previous author',
        submittedByRole: actor.role,
        submittedAt: item.updatedAt || nowIso,
      });
    }

    changeLog.unshift({
      id: makeLogId('chg'),
      itemLabel: clampStr(item.prompt, 120),
      previousValue: prevValue ? clampStr(prevValue, 220) : 'Not answered yet',
      newValue: clampStr(trimmed, 220),
      changedByName: actorName,
      changedByRole: actor.role,
      changedAt: nowIso,
    });

    return {
      ...item,
      draftAnswer: trimmed,
      submittedAnswer: trimmed,
      status: 'submitted',
      previousAnswers: previousAnswers.slice(0, 8),
      updatedByUid: actor.uid,
      updatedByName: actorName,
      updatedAt: nowIso,
    };
  });

  // Living brief: update deadline / contentResources change logs if edited on submit
  const nextDeadline = clampStr((params.deadline ?? existing.deadline ?? '').trim(), 500);
  const nextResources = clampStr((params.contentResources ?? existing.contentResources ?? '').trim(), 3000);
  if (mode === 'submit' && nextDeadline !== (existing.deadline || '')) {
    changedCount += 1;
    changeLog.unshift({
      id: makeLogId('chg'),
      itemLabel: 'Target Deadline',
      previousValue: existing.deadline || 'Not set',
      newValue: nextDeadline || 'Cleared',
      changedByName: actorName,
      changedByRole: actor.role,
      changedAt: nowIso,
    });
  }
  if (mode === 'submit' && nextResources !== (existing.contentResources || '')) {
    changedCount += 1;
    changeLog.unshift({
      id: makeLogId('chg'),
      itemLabel: 'Content & Resources',
      previousValue: existing.contentResources ? clampStr(existing.contentResources, 160) : 'Not set',
      newValue: nextResources ? clampStr(nextResources, 160) : 'Cleared',
      changedByName: actorName,
      changedByRole: actor.role,
      changedAt: nowIso,
    });
  }

  // Merge newly detected conflicts without erasing existing ones
  const nextConflicts: BriefConflictItem[] = [...(existing.conflicts || [])];
  if (mode === 'submit' && params.detectedConflicts?.length) {
    for (const c of params.detectedConflicts) {
      const existsAlready = nextConflicts.some(
        (ex) =>
          ex.topic.toLowerCase() === c.topic.toLowerCase() &&
          ex.newValue.toLowerCase() === c.newValue.toLowerCase()
      );
      if (existsAlready || nextConflicts.length >= 40) continue;
      nextConflicts.unshift({
        id: makeLogId('conf'),
        topic: clampStr(c.topic, 120),
        originalValue: clampStr(c.originalValue, 500),
        newValue: clampStr(c.newValue, 500),
        originalSource: clampStr(c.originalSource, 160),
        newSource: clampStr(c.newSource, 160),
        explanation: clampStr(c.explanation, 600),
        clarificationPrompt: clampStr(c.clarificationPrompt, 400),
        status: 'open',
        resolutionNote: '',
        resolvedByName: '',
        resolvedAt: '',
      });
    }
  }

  // Living Project Brief: promote answered requirement items from Missing/Unclear -> Confirmed ONLY if no open conflict matches
  let nextAnalysis = existing.analysis ? { ...existing.analysis } : null;
  if (mode === 'submit' && nextAnalysis) {
    const openConflictText = nextConflicts
      .filter((c) => c.status === 'open')
      .map((c) => `${c.topic} ${c.originalValue} ${c.newValue} ${c.explanation}`.toLowerCase())
      .join(' ');
    nextAnalysis = {
      ...nextAnalysis,
      requirements: nextAnalysis.requirements.map((req) => {
        if (req.status === 'Confirmed') return req;
        const linkedResp = nextResponses.find(
          (r) => r.linkedReqId === req.id && r.status === 'submitted' && r.submittedAnswer.trim()
        );
        if (!linkedResp) return req;
        // Never auto-confirm if there is an open conflict mentioning key words
        const hasConflict = openConflictText.includes(req.text.toLowerCase().slice(0, 18));
        if (hasConflict) return req;
        return { ...req, status: 'Confirmed' as const };
      }),
    };
  }

  let reApprovalTriggered = false;
  try {
    await persistBriefRecord(project.id, existing, {
      ...base,
      analysis: nextAnalysis,
      responses: nextResponses.slice(0, 60),
      conflicts: nextConflicts.slice(0, 40),
      changeLog: changeLog.slice(0, 80),
      deadline: nextDeadline,
      contentResources: nextResources,
    });

    if (mode === 'submit' && changedCount > 0) {
      await logHistory(
        project.id,
        'client_responses_submitted',
        `${actorName} submitted ${changedCount} brief update${changedCount === 1 ? '' : 's'}${
          params.detectedConflicts?.length ? ` (${params.detectedConflicts.length} potential conflict(s) flagged)` : ''
        }.`,
        actor
      );

      if (
        (project.scopeLocked || params.latestScopeAgreement?.status === 'locked') &&
        params.latestScopeAgreement
      ) {
        await createNewScopeVersion({
          project,
          previous: params.latestScopeAgreement,
          reason: `Client updated ${changedCount} brief response(s) after v${params.latestScopeAgreement.version} approval.`,
          actor,
        });
        reApprovalTriggered = true;
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${project.id}/briefRecords/current`);
  }

  return { changedCount, reApprovalTriggered };
}

export async function addManualConflict(params: {
  project: ProjectDoc;
  existing: BriefRecordDoc;
  topic: string;
  originalValue: string;
  newValue: string;
  explanation: string;
  actor: UserProfile;
}): Promise<void> {
  const { project, existing, actor } = params;
  const base = makeBriefBase({ projectId: project.id, domain: existing.domain, actor, existing });
  const conflict: BriefConflictItem = {
    id: makeLogId('conf'),
    topic: clampStr(params.topic.trim(), 120),
    originalValue: clampStr(params.originalValue.trim(), 500),
    newValue: clampStr(params.newValue.trim(), 500),
    originalSource: 'Original request',
    newSource: `${makeActorName(actor)} (${actor.role})`,
    explanation: clampStr(params.explanation.trim() || 'Flagged manually for clarification.', 600),
    clarificationPrompt: `Please confirm which value both sides agree on for "${params.topic.trim()}".`,
    status: 'open',
    resolutionNote: '',
    resolvedByName: '',
    resolvedAt: '',
  };

  try {
    await persistBriefRecord(project.id, existing, {
      ...base,
      conflicts: [conflict, ...(existing.conflicts || [])].slice(0, 40),
    });
    await logHistory(
      project.id,
      'conflict_flagged',
      `${makeActorName(actor)} flagged a conflict on "${conflict.topic}" (${conflict.originalValue} vs ${conflict.newValue}).`,
      actor
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${project.id}/briefRecords/current`);
  }
}

export async function resolveConflict(params: {
  project: ProjectDoc;
  existing: BriefRecordDoc;
  conflictId: string;
  resolutionNote: string;
  latestScopeAgreement?: ScopeAgreementDoc | null;
  actor: UserProfile;
}): Promise<boolean> {
  const { project, existing, conflictId, actor } = params;
  const note = clampStr(params.resolutionNote.trim(), 1000);
  if (!note) throw new Error('Please write the agreed decision before resolving this conflict.');
  const actorName = makeActorName(actor);
  const nowIso = new Date().toISOString();
  const base = makeBriefBase({ projectId: project.id, domain: existing.domain, actor, existing });

  const target = (existing.conflicts || []).find((c) => c.id === conflictId);
  if (!target) throw new Error('Conflict item was not found.');

  const nextConflicts = (existing.conflicts || []).map((c) =>
    c.id === conflictId
      ? {
          ...c,
          status: 'resolved' as const,
          resolutionNote: note,
          resolvedByName: actorName,
          resolvedAt: nowIso,
        }
      : c
  );

  const changeLog: BriefChangeLogEntry[] = [
    {
      id: makeLogId('chg'),
      itemLabel: `Conflict resolved: ${target.topic}`,
      previousValue: `${target.originalValue} vs ${target.newValue}`,
      newValue: clampStr(note, 220),
      changedByName: actorName,
      changedByRole: actor.role,
      changedAt: nowIso,
    },
    ...(base.changeLog as BriefChangeLogEntry[]),
  ].slice(0, 80);

  let reApprovalTriggered = false;
  try {
    await persistBriefRecord(project.id, existing, {
      ...base,
      conflicts: nextConflicts,
      changeLog,
    });
    await logHistory(
      project.id,
      'conflict_resolved',
      `${actorName} resolved conflict "${target.topic}": ${note}.`,
      actor
    );
    if (
      (project.scopeLocked || params.latestScopeAgreement?.status === 'locked') &&
      params.latestScopeAgreement
    ) {
      await createNewScopeVersion({
        project,
        previous: params.latestScopeAgreement,
        reason: `Conflict "${target.topic}" resolved after v${params.latestScopeAgreement.version} approval.`,
        actor,
      });
      reApprovalTriggered = true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${project.id}/briefRecords/current`);
  }

  return reApprovalTriggered;
}

export async function createNewScopeVersion(params: {
  project: ProjectDoc;
  previous: ScopeAgreementDoc;
  reason: string;
  actor: UserProfile;
}): Promise<number> {
  const nextVersion = params.previous.version + 1;
  const versionId = `v${nextVersion}`;
  const ref = doc(db, 'projects', params.project.id, 'scopeAgreements', versionId);

  try {
    await setDoc(ref, {
      projectId: params.project.id,
      version: nextVersion,
      objectives: params.previous.objectives,
      pages: params.previous.pages,
      features: params.previous.features,
      designPreferences: params.previous.designPreferences,
      integrations: params.previous.integrations,
      deliverables: params.previous.deliverables,
      excludedFeatures: params.previous.excludedFeatures,
      additionalRequirements: params.previous.additionalRequirements,
      clientApproval: 'pending',
      freelancerApproval: 'pending',
      clientApprovedAt: null,
      freelancerApprovedAt: null,
      status: 'draft',
      updatedByUid: params.actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'projects', params.project.id), {
      scopeLocked: false,
      scopeVersion: nextVersion,
      status: 'review',
      updatedAt: serverTimestamp(),
    });

    await logHistory(
      params.project.id,
      'scope_reopened',
      `Opened Scope Agreement ${versionId} (approvals reset — both sides must approve again). Reason: ${params.reason}`,
      params.actor
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${params.project.id}/scopeAgreements/${versionId}`);
  }

  return nextVersion;
}

