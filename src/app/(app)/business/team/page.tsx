'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Crown, Mail, Plus, ShieldCheck, Trash2, UserMinus, UserPlus, Users, X } from 'lucide-react';
import { useAuth } from '@/context/AuthProvider';
import { workspaceApi, Workspace, WorkspaceInvitation, WorkspaceMember } from '@/lib/api';
import { Badge, EmptyState, ErrorBox, Field, Modal, NoticeBox, PageHeader } from '@/components/ui';

const ROLE_LABELS: Record<string, string> = { owner: 'Propriétaire', admin: 'Admin', member: 'Membre' };

export default function BusinessTeamPage() {
  const { isAuthenticated, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [createName, setCreateName] = useState('Mon entreprise');
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');

  const load = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [ws, inv] = await Promise.all([workspaceApi.me(), workspaceApi.invitations()]);
      setWorkspace(ws);
      setInvitations(inv);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur de chargement');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const ws = await workspaceApi.create(createName.trim() || 'Mon entreprise');
      setWorkspace(ws);
      setShowCreate(false);
      setNotice('Workspace créé.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Création impossible');
      setShowCreate(false);
    } finally {
      setBusy(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace?.id) return;
    if (!inviteEmail.trim()) return setError("Saisis l'email du collaborateur.");
    setBusy(true);
    setError('');
    try {
      const ws = await workspaceApi.invite(workspace.id, inviteEmail.trim().toLowerCase(), inviteRole);
      setWorkspace(ws);
      setInviteEmail('');
      setShowInvite(false);
      setNotice('Invitation envoyée.');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invitation impossible');
      setShowInvite(false);
    } finally {
      setBusy(false);
    }
  };

  const act = async (fn: () => Promise<unknown>, successMessage?: string) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      if (successMessage) setNotice(successMessage);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action impossible');
    } finally {
      setBusy(false);
    }
  };

  const memberDisplay = (m: WorkspaceMember) => m.name || m.email || m.userId;
  const collaborators = workspace ? workspace.collaborators ?? workspace.members?.length ?? 0 : 0;
  const members = (workspace?.members || []).filter((m) => m.role !== 'owner');
  const pending = workspace?.pendingInvitations || [];

  if (!isAuthenticated) {
    return (
      <div className="tm-page">
        <PageHeader title="Équipe Business" subtitle="Collaborez sur les données de votre entreprise" />
        <NoticeBox>Connecte-toi avec un compte pour gérer ton équipe Business.</NoticeBox>
      </div>
    );
  }

  return (
    <div className="tm-page">
      <PageHeader
        title="Équipe Business"
        subtitle="Collaborez sur les données de votre entreprise"
        action={
          workspace && workspace.canManageMembers ? (
            <button className="btn btn-sm" onClick={() => setShowInvite(true)}>
              <UserPlus size={15} /> Inviter un collaborateur
            </button>
          ) : undefined
        }
      />

      <ErrorBox message={error} />
      {notice && <NoticeBox>{notice}</NoticeBox>}

      {invitations.length > 0 && (
        <section className="card tm-card">
          <div className="tm-card-head">
            <span className="tm-card-icon is-invite" aria-hidden="true"><Mail size={18} /></span>
            <div className="tm-card-head-text">
              <strong>Invitations reçues</strong>
              <span>Rejoins un espace de travail ou refuse l’invitation.</span>
            </div>
            <span className="tm-count">{invitations.length}</span>
          </div>
          <div className="tm-list">
            {invitations.map((inv) => (
              <div key={inv.workspaceId} className="tm-row">
                <span className="tm-row-icon is-invite" aria-hidden="true"><Mail size={17} /></span>
                <div className="tm-row-main">
                  <strong>{inv.workspaceName}</strong>
                  <span>Rôle proposé : {ROLE_LABELS[inv.role || 'member'] || inv.role}</span>
                </div>
                <div className="tm-row-actions">
                  <button
                    className="btn btn-sm"
                    disabled={busy}
                    onClick={() => act(() => workspaceApi.acceptInvitation(inv.workspaceId), `Tu as rejoint « ${inv.workspaceName} ».`)}
                  >
                    <Check size={14} /> Accepter
                  </button>
                  <button
                    className="btn btn-sm btn-outline"
                    disabled={busy}
                    onClick={() => act(() => workspaceApi.declineInvitation(inv.workspaceId))}
                  >
                    <X size={14} /> Refuser
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {loading ? (
        <div className="card tm-card tm-loading">Chargement de l’espace de travail…</div>
      ) : !workspace ? (
        <div className="card tm-empty-card">
          <EmptyState
            icon={<Users size={30} />}
            title="Aucun espace de travail"
            subtitle="Créez un workspace pour partager vos activités, clients et factures avec votre équipe. L'offre Business est requise."
            action={
              <button className="btn btn-sm" onClick={() => setShowCreate(true)}>
                <Plus size={14} /> Créer un workspace
              </button>
            }
          />
        </div>
      ) : (
        <>
          <section className="tm-hero">
            <div className="tm-hero-glow" aria-hidden="true" />
            <div className="tm-hero-top">
              <span className="tm-hero-icon" aria-hidden="true"><Users size={18} /></span>
              <span className="tm-hero-kicker">Espace de travail</span>
            </div>
            <strong className="tm-hero-name">{workspace.name}</strong>
            <div className="tm-hero-meta">
              <span>{collaborators} collaborateur{collaborators > 1 ? 's' : ''}</span>
              {workspace.seatLimit ? <span>· {workspace.seatLimit} siège{workspace.seatLimit > 1 ? 's' : ''}</span> : null}
              <span className="tm-hero-role">{ROLE_LABELS[workspace.role || 'member'] || workspace.role}</span>
            </div>
          </section>

          <section className="card tm-card">
            <div className="tm-card-head">
              <span className="tm-card-icon" aria-hidden="true"><Crown size={18} /></span>
              <div className="tm-card-head-text">
                <strong>Propriétaire</strong>
                <span>Compte à l’origine de cet espace.</span>
              </div>
            </div>
            <div className="tm-row">
              <span className="tm-row-icon" aria-hidden="true"><Crown size={17} /></span>
              <div className="tm-row-main">
                <strong>{workspace.ownerName || workspace.ownerEmail || workspace.ownerId || '—'}</strong>
                <span>{workspace.ownerEmail || ''}</span>
              </div>
              <div className="tm-row-actions">
                <Badge variant="success">Propriétaire</Badge>
              </div>
            </div>
          </section>

          <section className="card tm-card">
            <div className="tm-card-head">
              <span className="tm-card-icon is-members" aria-hidden="true"><Users size={18} /></span>
              <div className="tm-card-head-text">
                <strong>Membres</strong>
                <span>Change le rôle ou retire un collaborateur.</span>
              </div>
              <span className="tm-count">{members.length}</span>
            </div>
            {members.length === 0 ? (
              <p className="tm-empty-line">Aucun collaborateur actif pour le moment.</p>
            ) : (
              <div className="tm-list">
                {members.map((m) => (
                  <div key={m.userId} className="tm-row">
                    <span className="tm-row-icon is-members" aria-hidden="true"><Users size={17} /></span>
                    <div className="tm-row-main">
                      <strong>{memberDisplay(m)}</strong>
                      <span>{m.email || ''}</span>
                    </div>
                    <div className="tm-row-actions">
                      {workspace.canChangeRoles ? (
                        <select
                          className="select tm-role-select"
                          aria-label={`Rôle de ${memberDisplay(m)}`}
                          value={m.role}
                          disabled={busy}
                          onChange={(e) => act(() => workspaceApi.changeRole(workspace.id, m.userId, e.target.value), 'Rôle modifié.')}
                        >
                          <option value="admin">Admin</option>
                          <option value="member">Membre</option>
                        </select>
                      ) : (
                        <Badge>{ROLE_LABELS[m.role] || m.role}</Badge>
                      )}
                      {workspace.canManageMembers && (
                        <button
                          className="icon-btn tm-danger-icon"
                          aria-label="Retirer le membre"
                          disabled={busy}
                          onClick={() => {
                            if (window.confirm(`Retirer ${memberDisplay(m)} de l'équipe ?`)) {
                              void act(() => workspaceApi.removeMember(workspace.id, m.userId), 'Membre retiré.');
                            }
                          }}
                        >
                          <UserMinus size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {pending.length > 0 && (
            <section className="card tm-card">
              <div className="tm-card-head">
                <span className="tm-card-icon is-invite" aria-hidden="true"><Mail size={18} /></span>
                <div className="tm-card-head-text">
                  <strong>Invitations en attente</strong>
                  <span>En attente d’acceptation par le collaborateur.</span>
                </div>
                <span className="tm-count">{pending.length}</span>
              </div>
              <div className="tm-list">
                {pending.map((m) => (
                  <div key={m.userId} className="tm-row">
                    <span className="tm-row-icon is-invite" aria-hidden="true"><Mail size={17} /></span>
                    <div className="tm-row-main">
                      <strong>{m.name || m.email || m.userId}</strong>
                      <span>{ROLE_LABELS[m.role] || m.role}</span>
                    </div>
                    <div className="tm-row-actions">
                      <Badge variant="warning">En attente</Badge>
                      {workspace.canManageMembers && (
                        <button
                          className="icon-btn tm-danger-icon"
                          aria-label="Annuler l'invitation"
                          disabled={busy}
                          onClick={() => void act(() => workspaceApi.removeMember(workspace.id, m.userId), 'Invitation annulée.')}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="tm-danger-zone">
            <div className="tm-danger-text">
              <span className="tm-danger-icon" aria-hidden="true"><ShieldCheck size={17} /></span>
              <div>
                <strong>Gestion de l’espace</strong>
                <span>Quitter ou supprimer définitivement le workspace.</span>
              </div>
            </div>
            <div className="tm-danger-actions">
              {!workspace.isOwner && (
                <button
                  className="btn btn-outline btn-sm"
                  disabled={busy}
                  onClick={() => void act(() => workspaceApi.removeMember(workspace.id, String(user?.id || user?._id || '')), "Tu as quitté l'espace.")}
                >
                  <UserMinus size={14} /> Quitter l&apos;espace
                </button>
              )}
              {workspace.canDelete && (
                <button
                  className="btn btn-danger btn-sm"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm('Supprimer le workspace ? Cette action est irréversible. Continuer ?')) {
                      void act(() => workspaceApi.deleteWorkspace(workspace.id), 'Workspace supprimé.');
                    }
                  }}
                >
                  <Trash2 size={14} /> Supprimer le workspace
                </button>
              )}
            </div>
          </section>
        </>
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Nouveau workspace">
        <form onSubmit={handleCreate}>
          <Field label="Nom de l'entreprise">
            <input className="input" placeholder="Nom de l'entreprise" value={createName} onChange={(e) => setCreateName(e.target.value)} />
          </Field>
          <button type="submit" className="btn btn-block" disabled={busy}>{busy ? 'Création…' : 'Créer'}</button>
        </form>
      </Modal>

      <Modal open={showInvite} onClose={() => setShowInvite(false)} title="Inviter un collaborateur">
        <form onSubmit={handleInvite}>
          <Field label="Email du collaborateur">
            <input className="input" type="email" placeholder="email@exemple.com" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
          </Field>
          <Field label="Rôle">
            <div className="chip-row">
              {['member', 'admin'].map((r) => (
                <button key={r} type="button" className={`chip ${inviteRole === r ? 'active' : ''}`} onClick={() => setInviteRole(r)}>
                  {ROLE_LABELS[r]}
                </button>
              ))}
            </div>
          </Field>
          <button type="submit" className="btn btn-block" disabled={busy}>{busy ? 'Envoi…' : 'Inviter'}</button>
        </form>
      </Modal>
    </div>
  );
}
