import { useRef, useState } from 'react';
import { useApp } from '../state/AppState';
import { goBack, navigate } from '../state/router';
import { compressImage } from '../lib/photos';
import { Icon, Row, TopBar } from '../components/ui';
import { secretCategoryOf } from '../data/categories';

export function Avatar({ size = 96 }: { size?: number }) {
  const { avatar, profile } = useApp();
  const initial = (profile.name || profile.username || '?').trim().charAt(0).toUpperCase();
  return avatar
    ? <img className="avatar" src={avatar} alt="Foto profilo" style={{ width: size, height: size }} />
    : <span className="avatar empty-av" style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">{initial === '?' ? <Icon name="user" size={size * 0.45} /> : initial}</span>;
}

export function Profile() {
  const app = useApp();
  const { profile, secrets, favs, votes } = app;
  const joined = new Date(app.joinedAt).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  // Senza account, tutti i Secret Nook su questo dispositivo sono dell'utente.
  const mine = secrets;

  return (
    <div className="screen profile">
      <header className="profile-head">
        <Avatar />
        <h1>{profile.name || 'Lettore anonimo'}</h1>
        <p className="handle">{profile.username ? `@${profile.username}` : 'Nessun username'}</p>
        {profile.bio && <p className="bio">{profile.bio}</p>}
        <p className="joined"><Icon name="calendar" size={15} />Su Nook da {joined}</p>
        <button type="button" className="btn" onClick={() => navigate('/profilo/modifica')}><Icon name="edit" size={18} />Modifica profilo</button>
      </header>

      <div className="stats">
        <button type="button" className="stat" onClick={() => navigate('/secret')}><b>{mine.length}</b><small>Secret Nook condivisi</small></button>
        <button type="button" className="stat" onClick={() => navigate('/preferiti')}><b>{favs.length}</b><small>Luoghi preferiti</small></button>
        <div className="stat"><b>{Object.keys(votes).length}</b><small>Voti di silenzio</small></div>
      </div>

      {mine.length > 0 && (
        <section className="block">
          <h2>I tuoi Secret Nook</h2>
          <div className="mini-list">
            {mine.slice(0, 6).map((s) => (
              <button key={s.id} type="button" className="mini-item" onClick={() => navigate(`/secret/${s.id}`)}>
                {s.photos[0] ? <img src={s.photos[0]} alt="" /> : <span className="mini-art"><Icon name={secretCategoryOf(s.category).icon} size={20} /></span>}
                <span><b>{s.name}</b><small>{secretCategoryOf(s.category).label}</small></span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="rows">
        <Row icon="gear" title="Impostazioni" sub="Posizione, privacy, visualizzazione, dati" onClick={() => navigate('/profilo/impostazioni')} />
        <Row icon="install" title="Installa Nook" sub="Aggiungila alla schermata Home" onClick={() => navigate('/profilo/impostazioni/installa')} />
      </div>
    </div>
  );
}

export function ProfileEdit() {
  const app = useApp();
  const [name, setName] = useState(app.profile.name);
  const [username, setUsername] = useState(app.profile.username);
  const [bio, setBio] = useState(app.profile.bio);
  const file = useRef<HTMLInputElement>(null);
  const userOk = /^[a-z0-9._]{0,24}$/.test(username);

  async function pick(f: File | undefined) {
    if (!f) return;
    try { app.setAvatar(await compressImage(f, 400, 0.85)); } catch { app.showToast('Foto non leggibile'); }
  }
  function save() {
    if (!userOk) return;
    app.saveProfile({ name: name.trim(), username: username.trim(), bio: bio.trim() });
    app.showToast('Profilo aggiornato');
    goBack('/profilo');
  }

  return (
    <div className="screen form-screen">
      <TopBar title="Modifica profilo" onBack={() => goBack('/profilo')} />
      <div className="form">
        <div className="avatar-edit">
          <Avatar size={110} />
          <div className="actions">
            <button type="button" className="btn" onClick={() => file.current?.click()}><Icon name="camera" size={18} />Cambia foto</button>
            {app.avatar && <button type="button" className="btn ghost-danger" onClick={() => app.setAvatar(null)}>Rimuovi</button>}
          </div>
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
        <div className="field"><label htmlFor="p-name">Nome visualizzato</label><input id="p-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Es. Giulia" /></div>
        <div className={'field' + (userOk ? '' : ' invalid')}>
          <label htmlFor="p-user">Username</label>
          <div className="prefix"><span>@</span><input id="p-user" value={username} maxLength={24} autoCapitalize="none" autoCorrect="off" onChange={(e) => setUsername(e.target.value.toLowerCase())} placeholder="giulia.legge" /></div>
          {!userOk && <small className="err">Solo lettere minuscole, numeri, punto e trattino basso.</small>}
          <small className="hint">Appare sui Secret Nook che aggiungi.</small>
        </div>
        <div className="field"><label htmlFor="p-bio">Descrizione</label><textarea id="p-bio" rows={3} maxLength={160} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Cosa ti piace leggere, dove ami studiare…" /></div>
        <button type="button" className="btn primary wide big" onClick={save} disabled={!userOk}>Salva</button>
      </div>
    </div>
  );
}
