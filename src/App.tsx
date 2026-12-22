import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { Loader2 } from 'lucide-react';
import { auth, db, googleProvider, testConnection } from './lib/firebase';
import {
  approveJoinRequest,
  createProject,
  createUserProfile,
  declineJoinRequest,
  fetchUserProfile,
} from './lib/briefService';
import { getTimestampMillis, isValidInviteCode, normalizeInviteCode } from './lib/validation';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginSplitView } from './components/LoginSplitView';
import { RoleOnboarding } from './components/RoleOnboarding';
import { Dashboard } from './components/Dashboard';
import { NewProjectModal } from './components/NewProjectModal';
import { InviteLandingCard } from './components/InviteLandingCard';
import { ProjectWorkspace } from './components/ProjectWorkspace';
import type { InvitationDoc, ProjectDoc, UserProfile, UserRole } from './types';

function readInviteCodeFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('invite');
    if (!raw) return null;
    const normalized = normalizeInviteCode(raw);
    return isValidInviteCode(normalized) ? normalized : null;
  } catch {
    return null;
  }
}

function clearInviteFromUrl(): void {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('invite');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  } catch {
    // ignore history API failures
  }
}

function BriefReadyApp() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(() =>
    readInviteCodeFromUrl()
  );

  const [projects, setProjects] = useState<ProjectDoc[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectsError, setProjectsError] = useState<string | null>(null);

  const [createdInvitations, setCreatedInvitations] = useState<InvitationDoc[]>([]);
  const [requestedInvitations, setRequestedInvitations] = useState<InvitationDoc[]>([]);

  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);

  // One-time Firestore connectivity probe
  useEffect(() => {
    void testConnection();
  }, []);

  // Auth listener
  useEffect(() => {
    return onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthError(null);
      if (!user) {
        setProfile(null);
        setProjects([]);
        setCreatedInvitations([]);
        setRequestedInvitations([]);
        setSelectedProjectId(null);
        setAuthReady(true);
        return;
      }

      setProfileLoading(true);
      try {
        const existing = await fetchUserProfile(user.uid);
        setProfile(existing);
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'Unable to load your profile. Please retry.'
        );
      } finally {
        setProfileLoading(false);
        setAuthReady(true);
      }
    });
  }, []);

  // Real-time listener: projects the user belongs to (no composite index needed)
  useEffect(() => {
    if (!profile) return;
    setProjectsLoading(true);
    setProjectsError(null);
    const q = query(
      collection(db, 'projects'),
      where('memberUids', 'array-contains', profile.uid),
      limit(100)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ProjectDoc, 'id'>),
        }));
        list.sort(
          (a, b) => (getTimestampMillis(b.updatedAt) || 0) - (getTimestampMillis(a.updatedAt) || 0)
        );
        setProjects(list);
        setProjectsLoading(false);
      },
      (err) => {
        setProjectsError(`Unable to load projects: ${err.message}`);
        setProjectsLoading(false);
      }
    );
  }, [profile]);

  // Real-time listener: invitations created by this user
  useEffect(() => {
    if (!profile) return;
    const q = query(
      collection(db, 'invitations'),
      where('createdByUid', '==', profile.uid),
      limit(50)
    );
    return onSnapshot(
      q,
      (snap) => {
        setCreatedInvitations(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<InvitationDoc, 'id'>),
          }))
        );
      },
      (err) => console.error('Created invitations listener error:', err)
    );
  }, [profile]);

  // Real-time listener: join requests submitted by this user
  useEffect(() => {
    if (!profile) return;
    const q = query(
      collection(db, 'invitations'),
      where('requestedByUid', '==', profile.uid),
      limit(30)
    );
    return onSnapshot(
      q,
      (snap) => {
        setRequestedInvitations(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<InvitationDoc, 'id'>),
          }))
        );
      },
      (err) => console.error('Requested invitations listener error:', err)
    );
  }, [profile]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleSelectRole = async (role: UserRole) => {
    const created = await createUserProfile(role);
    setProfile(created);
  };

  const handleCreateProject = async (params: { title: string; description: string }) => {
    if (!profile) return;
    const id = await createProject({
      actor: profile,
      title: params.title,
      description: params.description,
    });
    setShowNewProjectModal(false);
    setSelectedProjectId(id);
  };

  const handleApproveRequest = async (invitation: InvitationDoc) => {
    if (!profile) return;
    const project = projects.find((p) => p.id === invitation.projectId);
    if (!project) {
      throw new Error('Could not locate this project in your workspace list.');
    }
    await approveJoinRequest({ invitation, project, actor: profile });
  };

  const handleDeclineRequest = async (invitation: InvitationDoc) => {
    if (!profile) return;
    await declineJoinRequest({ invitation, actor: profile });
  };

  const dismissInviteLanding = () => {
    setPendingInviteCode(null);
    clearInviteFromUrl();
  };

  const openProjectFromInvite = (projectId: string) => {
    setPendingInviteCode(null);
    clearInviteFromUrl();
    setSelectedProjectId(projectId);
  };

  const activeProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || null,
    [projects, selectedProjectId]
  );

  const incomingJoinRequests = useMemo(
    () =>
      createdInvitations
        .filter((inv) => inv.status === 'requested')
        .sort(
          (a, b) =>
            (getTimestampMillis(b.requestedAt) || 0) - (getTimestampMillis(a.requestedAt) || 0)
        ),
    [createdInvitations]
  );

  const outgoingJoinRequests = useMemo(
    () =>
      requestedInvitations
        .filter((inv) => inv.status === 'requested')
        .sort(
          (a, b) =>
            (getTimestampMillis(b.requestedAt) || 0) - (getTimestampMillis(a.requestedAt) || 0)
        ),
    [requestedInvitations]
  );

  const activeProjectInvitations = useMemo(
    () =>
      activeProject
        ? createdInvitations.filter((inv) => inv.projectId === activeProject.id)
        : [],
    [createdInvitations, activeProject]
  );

  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-pastel-mesh flex flex-col items-center justify-center p-6">
        <div className="w-14 h-14 rounded-2xl logo-gradient flex items-center justify-center text-white font-display font-bold text-2xl mb-4 animate-float-slow">
          B
        </div>
        <div className="flex items-center gap-2.5 text-sm font-medium text-[#5C5872]">
          <Loader2 className="w-4 h-4 text-violet-600 animate-spin" />
          <span>Loading BriefReady...</span>
        </div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <LoginSplitView
        onSignIn={handleSignIn}
        signingIn={signingIn}
        error={authError}
        hasPendingInvite={Boolean(pendingInviteCode)}
      />
    );
  }

  if (!profile) {
    return (
      <RoleOnboarding
        userDisplayName={authUser.displayName || authUser.email?.split('@')[0] || 'there'}
        userEmail={authUser.email || ''}
        onSelectRole={handleSelectRole}
        onSignOut={handleSignOut}
      />
    );
  }

  if (pendingInviteCode) {
    return (
      <InviteLandingCard
        inviteCode={pendingInviteCode}
        profile={profile}
        onDismiss={dismissInviteLanding}
        onOpenProject={openProjectFromInvite}
      />
    );
  }

  if (activeProject) {
    return (
      <ProjectWorkspace
        project={activeProject}
        profile={profile}
        projectInvitations={activeProjectInvitations}
        onBack={() => setSelectedProjectId(null)}
        onProjectDeleted={() => setSelectedProjectId(null)}
      />
    );
  }

  return (
    <>
      <Dashboard
        profile={profile}
        projects={projects}
        projectsLoading={projectsLoading}
        projectsError={projectsError}
        incomingJoinRequests={incomingJoinRequests}
        outgoingJoinRequests={outgoingJoinRequests}
        onOpenNewProject={() => setShowNewProjectModal(true)}
        onSelectProject={(id) => setSelectedProjectId(id)}
        onApproveRequest={handleApproveRequest}
        onDeclineRequest={handleDeclineRequest}
        onSignOut={handleSignOut}
      />
      {showNewProjectModal && (
        <NewProjectModal
          role={profile.role}
          onClose={() => setShowNewProjectModal(false)}
          onCreate={handleCreateProject}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BriefReadyApp />
    </ErrorBoundary>
  );
}
