'use client';

import React, { useState } from 'react';
import { Bell, CalendarClock, Plus, StickyNote, Trash2 } from 'lucide-react';
import { useData } from '@/context/DataProvider';
import { Badge, Card, EmptyState, ErrorBox, Field, Modal, PageHeader } from '@/components/ui';
import { formatDateTime } from '@/lib/format';

export default function NotesPage() {
  const { collections, add, remove } = useData();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<'note' | 'reminder'>('note');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [remindAt, setRemindAt] = useState('');
  const [error, setError] = useState('');

  const notes = collections.intel_note.filter(n => n.status !== 'archived').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const reminderCount = notes.filter((n) => n.kind === 'reminder').length;
  const noteCount = notes.length - reminderCount;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError('Le titre est obligatoire');
    add('intel_note', {
      kind,
      title: title.trim(),
      content: content.trim(),
      remindAt: kind === 'reminder' && remindAt ? new Date(remindAt).getTime() : undefined,
      status: 'active',
    });
    setTitle(''); setContent(''); setRemindAt(''); setError(''); setOpen(false);
  };

  return (
    <div className="nt-page">
      <PageHeader
        title="Notes & rappels"
        subtitle="Vos notes personnelles et rappels"
        action={<button className="btn btn-sm" onClick={() => setOpen(true)}><Plus size={15} /> Nouvelle note</button>}
      />

      {notes.length > 0 && (
        <div className="nt-summary">
          <span className="nt-pill"><StickyNote size={14} /> {noteCount} note{noteCount > 1 ? 's' : ''}</span>
          <span className="nt-pill is-reminder"><Bell size={14} /> {reminderCount} rappel{reminderCount > 1 ? 's' : ''}</span>
        </div>
      )}

      {notes.length === 0 ? (
        <Card className="nt-empty-card">
          <EmptyState
            icon={<StickyNote size={32} />}
            title="Aucune note"
            subtitle="Prenez une note ou programmez un rappel pour ne rien oublier."
            action={<button className="btn btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Nouvelle note</button>}
          />
        </Card>
      ) : (
        <div className="nt-grid">
          {notes.map((n) => (
            <article key={n.id} className={`card nt-card ${n.kind === 'reminder' ? 'is-rappel' : ''}`}>
              <div className="nt-card-top">
                <span className="nt-card-icon" aria-hidden="true">
                  {n.kind === 'reminder' ? <Bell size={18} /> : <StickyNote size={18} />}
                </span>
                <div className="nt-card-tags">
                  {n.kind === 'reminder' && <Badge variant="warning">Rappel</Badge>}
                </div>
                <button
                  className="icon-btn nt-delete"
                  aria-label="Supprimer"
                  title="Supprimer"
                  onClick={() => { if (window.confirm('Supprimer cette note ?')) remove('intel_note', n.id); }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
              <h3 className="nt-card-title">{n.title}</h3>
              {n.content && <p className="nt-card-content">{n.content}</p>}
              {n.remindAt && (
                <div className="nt-card-remind">
                  <CalendarClock size={14} /> Rappel : {formatDateTime(n.remindAt)}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Nouvelle note">
        <ErrorBox message={error} />
        <form onSubmit={handleCreate}>
          <Field label="Type">
            <div className="chip-row">
              <button type="button" className={`chip ${kind === 'note' ? 'active' : ''}`} onClick={() => setKind('note')}>Note</button>
              <button type="button" className={`chip ${kind === 'reminder' ? 'active' : ''}`} onClick={() => setKind('reminder')}>Rappel</button>
            </div>
          </Field>
          <Field label="Titre">
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label="Contenu (optionnel)">
            <textarea className="textarea" value={content} onChange={(e) => setContent(e.target.value)} />
          </Field>
          {kind === 'reminder' && (
            <Field label="Date et heure du rappel">
              <input className="input" type="datetime-local" value={remindAt} onChange={(e) => setRemindAt(e.target.value)} />
            </Field>
          )}
          <button type="submit" className="btn btn-block">Enregistrer</button>
        </form>
      </Modal>
    </div>
  );
}
