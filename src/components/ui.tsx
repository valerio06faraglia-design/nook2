import { useEffect, type ReactNode } from 'react';
import { ICONS, QUIET_LABELS, type IconName } from '../data/categories';
import type { QuietLevel } from '../lib/types';

export function Icon({ name, size = 22, stroke = 2, className, fill }: { name: IconName; size?: number; stroke?: number; className?: string; fill?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill={fill ?? 'none'} stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** Logo multicolore: l'unico punto davvero "sgargiante" dell'interfaccia. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <span className="logo" style={{ fontSize: size }} aria-label="Nook">
      <span className="l1" aria-hidden="true">N</span><span className="l2" aria-hidden="true">o</span><span className="l3" aria-hidden="true">o</span><span className="l4" aria-hidden="true">k</span><span className="ldot" aria-hidden="true" />
    </span>
  );
}

export function QuietMeter({ level, label = true, dark = false }: { level: QuietLevel | null; label?: boolean; dark?: boolean }) {
  const l = level ?? 0;
  return (
    <span className={'quiet' + (dark ? ' dark' : '')} title={`Silenziosità: ${QUIET_LABELS[l]}`}>
      <span className="bars" aria-hidden="true">
        {[1, 2, 3].map((i) => <i key={i} className={i <= l ? `on b${i}` : ''} />)}
      </span>
      {label && <span className="ql">{level ? QUIET_LABELS[level] : 'Non votato'}</span>}
    </span>
  );
}

export function HeartButton({ on, onToggle, label, dark = false }: { on: boolean; onToggle: () => void; label: string; dark?: boolean }) {
  return (
    <button type="button" className={'heart' + (on ? ' on' : '') + (dark ? ' dark' : '')} aria-pressed={on}
      aria-label={on ? `Rimuovi ${label} dai preferiti` : `Salva ${label} nei preferiti`}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggle(); }}>
      <Icon name="heart" size={20} fill={on ? 'currentColor' : 'none'} />
    </button>
  );
}

export interface ChipItem<T extends string> { id: T; label: string; icon?: IconName; count?: number; color?: string; }
export function Chips<T extends string>({ items, value, onChange, dark = false, ariaLabel }: { items: ChipItem<T>[]; value: T; onChange: (v: T) => void; dark?: boolean; ariaLabel: string }) {
  return (
    <div className={'chips' + (dark ? ' dark' : '')} role="tablist" aria-label={ariaLabel}>
      {items.map((it) => (
        <button key={it.id} type="button" role="tab" aria-selected={value === it.id} className={'chip' + (value === it.id ? ' on' : '')}
          style={it.color && value === it.id ? { background: it.color, borderColor: it.color } : undefined}
          onClick={() => onChange(it.id)}>
          {it.icon && <Icon name={it.icon} size={17} />}
          <span>{it.label}</span>
          {typeof it.count === 'number' && <em>{it.count}</em>}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={'switch' + (on ? ' on' : '')} onClick={() => onChange(!on)}>
      <i />
    </button>
  );
}

export function TopBar({ title, onBack, right, dark = false }: { title?: string; onBack: () => void; right?: ReactNode; dark?: boolean }) {
  return (
    <div className={'topbar' + (dark ? ' dark' : '')}>
      <button type="button" className="iconbtn float" onClick={onBack} aria-label="Indietro"><Icon name="back" /></button>
      {title && <h1 className="topbar-title">{title}</h1>}
      <div className="topbar-right">{right}</div>
    </div>
  );
}

export function Empty({ icon, title, text, children }: { icon: IconName; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-ico"><Icon name={icon} size={34} /></div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-wrap" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        <div className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="iconbtn" onClick={onClose} aria-label="Chiudi"><Icon name="close" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Row({ icon, title, sub, onClick, right, danger }: { icon: IconName; title: string; sub?: string; onClick?: () => void; right?: ReactNode; danger?: boolean }) {
  const inner = (
    <>
      <span className={'row-ico' + (danger ? ' danger' : '')}><Icon name={icon} size={20} /></span>
      <span className="row-txt"><b>{title}</b>{sub && <small>{sub}</small>}</span>
      {right ?? (onClick ? <Icon name="chevron" size={18} className="row-chev" /> : null)}
    </>
  );
  return onClick ? <button type="button" className={'row' + (danger ? ' danger' : '')} onClick={onClick}>{inner}</button> : <div className="row">{inner}</div>;
}
