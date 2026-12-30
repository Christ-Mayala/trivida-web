'use client';

import React from 'react';
import { X } from 'lucide-react';

export function Card({
  children,
  className = '',
  hero = false,
  ...rest
}: { children: React.ReactNode; className?: string; hero?: boolean } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`card ${hero ? 'hero-card' : ''} ${className}`} {...rest}>
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  icon,
  tone = 'default',
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'revenue' | 'expense' | 'hero';
}) {
  const color = tone === 'revenue' ? 'text-revenue' : tone === 'expense' ? 'text-expense' : tone === 'hero' ? '' : 'text-primary';
  return (
    <div className="card">
      <div className="stat-label">
        {icon}
        {label}
      </div>
      <div className={`stat-value ${color}`}>{value}</div>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-header">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {action && <div className="row">{action}</div>}
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  subtitle,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      {icon}
      <div style={{ fontWeight: 700, color: 'var(--on-surface)', marginBottom: 4 }}>{title}</div>
      {subtitle && <div className="small" style={{ maxWidth: 360, margin: '0 auto 14px' }}>{subtitle}</div>}
      {action}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const ref = React.useRef<HTMLDialogElement>(null);
  React.useLayoutEffect(() => {
    const node = ref.current;
    if (!open || !node) return;
    const trigger = document.activeElement;
    node.showModal();
    return () => {
      node.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [open]);
  if (!open) return null;
  return (
    <dialog ref={ref} aria-label={title} className="modal-overlay" onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">{title}</span>
          <button className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Badge({
  children,
  variant = 'default',
}: {
  children: React.ReactNode;
  variant?: 'default' | 'success' | 'danger' | 'warning';
}) {
  const cls = variant === 'success' ? 'badge-success' : variant === 'danger' ? 'badge-danger' : variant === 'warning' ? 'badge-warning' : '';
  return <span className={`badge ${cls}`}>{children}</span>;
}

export function Progress({ value }: { value: number }) {
  return (
    <div className="progress">
      <div style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function ErrorBox({ message }: { message?: string | null }) {
  if (!message) return null;
  return <div className="error-box" role="alert">{message}</div>;
}

export function NoticeBox({ children }: { children: React.ReactNode }) {
  return <div className="notice-box">{children}</div>;
}
