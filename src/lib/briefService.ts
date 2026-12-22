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
import type { InvitationDoc, ProjectDoc, UserProfile, UserRole } from '../types';
import { VALIDATION } from '../types';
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

export async function createProject(params: {
  actor: UserProfile;
  title: string;
  description: string;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('You must be signed in to create a project.');
  }

  const cleanTitle = clampStr(params.title.trim(), VALIDATION.PROJECT_TITLE_MAX);
  const cleanDescription = clampStr(params.description.trim(), VALIDATION.PROJECT_DESC_MAX);
  if (!cleanTitle) {
    throw new Error('Please enter a project title.');
  }

  const projectRef = doc(collection(db, 'projects'));
  const actorName = makeActorName(params.actor);
  const isClient = params.actor.role === 'client';

  // Step 1: Create project document first so subcollection security rules can read it reliably.
  try {
    await setDoc(projectRef, {
      title: cleanTitle,
      description: cleanDescription,
      websiteType: 'custom',
      status: 'setup',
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

  // Step 2: Add creator member record and initial immutable history entry in one batch.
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
      `Created project "${cleanTitle}" as ${params.actor.role}.`,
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

export async function updateProjectDetails(params: {
  project: ProjectDoc;
  title: string;
  description: string;
  actor: UserProfile;
}): Promise<void> {
  const cleanTitle = clampStr(params.title.trim(), VALIDATION.PROJECT_TITLE_MAX);
  const cleanDescription = clampStr(params.description.trim(), VALIDATION.PROJECT_DESC_MAX);
  if (!cleanTitle) {
    throw new Error('Project title cannot be empty.');
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'projects', params.project.id), {
    title: cleanTitle,
    description: cleanDescription,
    updatedAt: serverTimestamp(),
  });
  const historyRef = doc(collection(db, 'projects', params.project.id, 'history'));
  batch.set(historyRef, {
    projectId: params.project.id,
    action: 'project_updated',
    summary: clampStr(`Updated project details for "${cleanTitle}".`, VALIDATION.SUMMARY_MAX),
    actorUid: params.actor.uid,
    actorName: makeActorName(params.actor),
    actorRole: params.actor.role,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${params.project.id}`);
  }
}

export async function deleteSoloProject(projectId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projects', projectId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}`);
  }
}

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

  // Ensure uniqueness against existing invitation documents.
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

  // Revoke any prior active/requested invites for this project so only one code works at a time.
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
  if (!invitation.requestedByUid || !invitation.requestedByName || !invitation.requestedByEmail || !invitation.requestedByRole) {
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
