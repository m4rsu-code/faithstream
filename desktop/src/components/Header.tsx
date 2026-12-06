import {
  Bell,
  CalendarClock,
  Check,
  ChevronDown,
  CircleAlert,
  Minus,
  Pencil,
  Square,
  X,
  Timer,
  Trash2,
  LogOut,
  RefreshCw,
  Download,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import Logo from '../assets/img/Logo.png';
import { saveAccountServiceTitle, signOutLocalAccount } from './AuthGate';
import { getAccountStorageKey } from '../utils/accountStorage';
import type { UpdateStatusEvent } from '../shared/updateContracts';

/** The header title is saved per account: on this computer, and on the account so it shows on every device. */
const SERVICE_TITLE_KEY = 'faithstream.service-title';
const USER_PROFILE_KEY = 'faithstream.user-profile';
const SERVICE_TITLE_PLACEHOLDER = 'Put your title here';
type UserProfile = { name: string; role: string; email: string; photoUrl?: string | null; photoPosition?: { x: number; y: number } };
const readUserProfile = (): UserProfile => {
  try {
    const saved = JSON.parse(localStorage.getItem(USER_PROFILE_KEY) ?? 'null') as Partial<UserProfile> | null;
    return { name: saved?.name || 'John Doe', role: saved?.role || 'Media Team', email: saved?.email || '', photoUrl: saved?.photoUrl || null, photoPosition: saved?.photoPosition ?? { x: 50, y: 50 } };
  } catch { return { name: 'John Doe', role: 'Media Team', email: '', photoUrl: null, photoPosition: { x: 50, y: 50 } }; }
};

type LocalServiceTitle = { title: string; pending?: boolean };
const readLocalServiceTitle = (): LocalServiceTitle => {
  try {
    const saved = JSON.parse(localStorage.getItem(getAccountStorageKey(SERVICE_TITLE_KEY)) ?? 'null') as LocalServiceTitle | null;
    if (saved && typeof saved.title === 'string') return { title: saved.title, pending: !!saved.pending };
  } catch { /* Fall back to an empty title. */ }
  return { title: '' };
};
const writeLocalServiceTitle = (value: LocalServiceTitle) => {
  try { localStorage.setItem(getAccountStorageKey(SERVICE_TITLE_KEY), JSON.stringify(value)); } catch { /* Keep it for this session. */ }
};
/** The account's title wins, unless a change made on this computer has not reached the account yet. */
function readServiceHeader() {
  const local = readLocalServiceTitle();
  if (local.pending) return local.title;
  try {
    const profile = JSON.parse(localStorage.getItem(USER_PROFILE_KEY) ?? 'null') as { serviceTitle?: unknown } | null;
    if (typeof profile?.serviceTitle === 'string') return profile.serviceTitle;
  } catch { /* Use this computer's copy. */ }
  return local.title;
}
/** Saves the title here first, then to the account (retried after the next sign-in if offline). */
const pushServiceTitle = (title: string) => {
  writeLocalServiceTitle({ title, pending: true });
  void saveAccountServiceTitle(title)
    .then(() => writeLocalServiceTitle({ title }))
    .catch(() => { /* Stays pending and is sent next time the account loads. */ });
};

type HeaderProps = {
  userName?: string;
  userRole?: string;
};

type StudioSession = { live: boolean; recording: boolean; streamStatus: string; startedAt: number | null };
const STUDIO_SESSION_KEY = 'faithstream.studio-session';
const NOTIFICATIONS_KEY = 'faithstream.notifications';
type AppNotification = { id: string; title: string; message: string; createdAt: number; read: boolean; kind: 'info' | 'error' };
const readNotifications = (): AppNotification[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(NOTIFICATIONS_KEY) ?? '[]') as AppNotification[];
    return Array.isArray(saved)
      ? saved.filter((notification) => !notification.id?.startsWith('studio-update-checking-') && !notification.id?.startsWith('studio-update-not-available-')).slice(0, 30)
      : [];
  } catch { return []; }
};
const readStudioSession = (): StudioSession => {
  try {
    const saved = JSON.parse(localStorage.getItem(STUDIO_SESSION_KEY) ?? 'null') as StudioSession | null;
    if (saved && typeof saved.live === 'boolean' && typeof saved.recording === 'boolean') return saved;
  } catch { /* Start with an offline header when session state is unavailable. */ }
  return { live: false, recording: false, streamStatus: 'idle', startedAt: null };
};

const Header: React.FC<HeaderProps> = ({
  userName: providedUserName,
  userRole: providedUserRole,
}) => {
  const [profile, setProfile] = useState<UserProfile>(readUserProfile);
  const userName = providedUserName || profile.name;
  const userRole = providedUserRole || profile.role;
  const [serviceName, setServiceName] = useState(readServiceHeader);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(serviceName);
  const [now, setNow] = useState(() => new Date());
  const [studioSession, setStudioSession] = useState<StudioSession>(readStudioSession);
  const [notifications, setNotifications] = useState<AppNotification[]>(readNotifications);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<UpdateStatusEvent>({ status: 'idle' });
  const updateCheckRequestedByUser = useRef(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const notificationPanelRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const previousSession = useRef(readStudioSession());
  const unreadCount = notifications.filter((notification) => !notification.read).length;

  // Follow the signed-in account: switching accounts or loading the account's title updates the header.
  useEffect(() => {
    const refresh = () => {
      const local = readLocalServiceTitle();
      if (local.pending) pushServiceTitle(local.title);
      const title = readServiceHeader();
      setServiceName(title);
      if (!local.pending) writeLocalServiceTitle({ title });
    };
    window.addEventListener('faithstream:profile-updated', refresh);
    return () => window.removeEventListener('faithstream:profile-updated', refresh);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const unsubscribe = window.faithstreamWindow?.onAppUpdateStatus(setUpdateStatus);
    void window.faithstreamWindow?.getAppUpdateStatus().then(setUpdateStatus);
    return () => unsubscribe?.();
  }, []);

  useEffect(() => {
    // The main process keeps the last updater status across sign-out/sign-in.
    // Only add a notification when this mounted header initiated a manual check.
    if (!updateCheckRequestedByUser.current || updateStatus.status === 'checking' || updateStatus.status === 'downloading') return;
    const notices: Partial<Record<UpdateStatusEvent['status'], { title: string; message: string; kind: 'info' | 'error' }>> = {
      available: { title: 'FaithStream Studio update available', message: 'A new update is ready. Click Download update beside the logo.', kind: 'info' },
      'not-available': { title: 'FaithStream Studio is up to date', message: 'No newer published release was found.', kind: 'info' },
      error: { title: 'FaithStream Studio update failed', message: updateStatus.message || 'The update could not be completed. Click to retry.', kind: 'error' },
    };
    const notice = notices[updateStatus.status];
    if (notice) window.dispatchEvent(new CustomEvent('faithstream:notification', { detail: {
      id: `studio-update-${updateStatus.status}-${Date.now()}`,
      title: notice.title,
      message: notice.message,
      createdAt: Date.now(),
      read: false,
      kind: notice.kind,
    } }));
    updateCheckRequestedByUser.current = false;
  }, [updateStatus.status, updateStatus.message]);

  const updateButtonLabel = updateStatus.status === 'available'
    ? 'Download update'
    : updateStatus.status === 'checking'
      ? 'Checking…'
      : updateStatus.status === 'downloading'
        ? `Downloading ${Math.round(updateStatus.progress ?? 0)}%`
        : updateStatus.status === 'downloaded'
          ? 'Restart to update'
          : updateStatus.status === 'error'
            ? 'Retry update check'
            : 'Check for updates';
  const showUpdateButton = Boolean(window.faithstreamWindow);
  const updateButtonBusy = updateStatus.status === 'checking' || updateStatus.status === 'downloading';
  const handleUpdateButton = async () => {
    const updater = window.faithstreamWindow;
    if (!updater) return;
    if (updateButtonBusy) return;
    try {
      if (updateStatus.status === 'available') {
        const started = await updater.downloadAppUpdate();
        if (!started) setUpdateStatus(await updater.getAppUpdateStatus());
      } else if (updateStatus.status === 'downloaded') {
        const started = await updater.installAppUpdate();
        if (!started) setUpdateStatus(await updater.getAppUpdateStatus());
      } else {
        updateCheckRequestedByUser.current = true;
        const started = await updater.checkForAppUpdates();
        const latest = await updater.getAppUpdateStatus();
        setUpdateStatus(latest);
        if (!started && latest.status === 'not-configured') {
          updateCheckRequestedByUser.current = false;
          window.dispatchEvent(new CustomEvent('faithstream:notification', { detail: {
            id: `studio-update-not-configured-${Date.now()}`,
            title: 'Desktop updates are not configured',
            message: latest.message || 'This installation is not connected to the GitHub release feed.',
            createdAt: Date.now(),
            read: false,
            kind: 'error',
          } }));
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The update action could not be completed.';
      setUpdateStatus({ status: 'error', message });
    }
  };

  useEffect(() => {
    try { localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(notifications)); } catch { /* Keep notifications visible for this session if storage is full. */ }
  }, [notifications]);

  useEffect(() => {
    const addNotification = (title: string, message: string, kind: AppNotification['kind'] = 'info') => {
      setNotifications((current) => [{ id: crypto.randomUUID(), title, message, createdAt: Date.now(), read: false, kind }, ...current].slice(0, 30));
    };
    const mergeNotifications = (incoming: AppNotification[]) => {
      if (!incoming.length) return;
      setNotifications((current) => {
        const byId = new Map<string, AppNotification>();
        [...incoming, ...current].forEach((item) => { if (item?.id && item.title && item.message) byId.set(item.id, item); });
        return [...byId.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, 30);
      });
    };
    const updateSession = (next: StudioSession) => {
      const previous = previousSession.current;
      if (next.live && next.streamStatus === 'live' && previous.streamStatus !== 'live') {
        addNotification('You are live', 'Your stream is connected and on air.');
      }
      if (next.recording && !previous.recording) addNotification('Recording started', 'FaithStream Studio is recording your program.');
      if (!next.recording && previous.recording) addNotification('Recording stopped', 'Your recording has finished.');
      previousSession.current = next;
      setStudioSession(next);
    };
    const onSessionChange = (event: Event) => {
      const next = (event as CustomEvent<StudioSession>).detail;
      if (next && typeof next.live === 'boolean' && typeof next.recording === 'boolean') updateSession(next);
    };
    const onStorageChange = (event: StorageEvent) => {
      if (event.key === STUDIO_SESSION_KEY) updateSession(readStudioSession());
      if (event.key === NOTIFICATIONS_KEY) mergeNotifications(readNotifications());
    };
    const onStreamError = (event: Event) => {
      const detail = event instanceof CustomEvent ? event.detail as { message?: string } : null;
      addNotification('Stream connection problem', detail?.message || 'Could not render the On-air output.', 'error');
    };
    const onAppNotification = (event: Event) => {
      const detail = (event as CustomEvent<Partial<AppNotification>>).detail;
      if (!detail?.id || !detail.title || !detail.message) return;
      mergeNotifications([{ ...detail, createdAt: detail.createdAt ?? Date.now(), read: false, kind: detail.kind ?? 'info' } as AppNotification]);
    };
    const unsubscribeRecording = window.faithstreamWindow?.onRecordingStatus((event) => {
      if (event.status === 'error') addNotification('Recording problem', event.message || 'The recording could not be completed.', 'error');
    });
    const unsubscribeStream = window.faithstreamWindow?.onStreamStatus((event) => {
      if (event.status === 'error') {
        addNotification('Stream connection problem', event.message || 'The stream could not connect. Check the server URL, stream key, and internet connection.', 'error');
      }
    });
    window.addEventListener('faithstream:studio-session', onSessionChange);
    window.addEventListener('storage', onStorageChange);
    window.addEventListener('faithstream:stream-error', onStreamError);
    window.addEventListener('faithstream:notification', onAppNotification);
    return () => {
      unsubscribeRecording?.();
      unsubscribeStream?.();
      window.removeEventListener('faithstream:studio-session', onSessionChange);
      window.removeEventListener('storage', onStorageChange);
      window.removeEventListener('faithstream:stream-error', onStreamError);
      window.removeEventListener('faithstream:notification', onAppNotification);
    };
  }, []);

  useEffect(() => {
    if (!notificationsOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!notificationPanelRef.current?.contains(event.target as Node)) setNotificationsOpen(false);
    };
    window.addEventListener('pointerdown', closeOutside);
    return () => window.removeEventListener('pointerdown', closeOutside);
  }, [notificationsOpen]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!profileMenuRef.current?.contains(event.target as Node)) setProfileMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setProfileMenuOpen(false); };
    window.addEventListener('pointerdown', closeOutside);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('pointerdown', closeOutside);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [profileMenuOpen]);

  useEffect(() => {
    const updateProfile = () => setProfile(readUserProfile());
    const onStorage = (event: StorageEvent) => { if (event.key === USER_PROFILE_KEY) updateProfile(); };
    window.addEventListener('faithstream:profile-updated', updateProfile);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('faithstream:profile-updated', updateProfile);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    const onSessionChange = (event: Event) => {
      const next = (event as CustomEvent<StudioSession>).detail;
      if (next && typeof next.live === 'boolean' && typeof next.recording === 'boolean') setStudioSession(next);
    };
    const onStorageChange = (event: StorageEvent) => {
      if (event.key === STUDIO_SESSION_KEY) setStudioSession(readStudioSession());
    };
    window.addEventListener('faithstream:studio-session', onSessionChange);
    window.addEventListener('storage', onStorageChange);
    return () => {
      window.removeEventListener('faithstream:studio-session', onSessionChange);
      window.removeEventListener('storage', onStorageChange);
    };
  }, []);

  const formattedDateTime = `${now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} · ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  const connected = studioSession.live && studioSession.streamStatus === 'live';
  const connecting = studioSession.live && studioSession.streamStatus === 'connecting';
  const recordingOnly = studioSession.recording && !studioSession.live;
  const statusLabel = connected ? 'Connected' : connecting ? 'Connecting' : recordingOnly ? 'Recording' : studioSession.live ? 'Stream issue' : 'Offline';
  const elapsedSeconds = studioSession.startedAt && (studioSession.live || studioSession.recording)
    ? Math.max(0, Math.floor((now.getTime() - studioSession.startedAt) / 1000))
    : 0;
  const elapsed = [Math.floor(elapsedSeconds / 3600), Math.floor((elapsedSeconds % 3600) / 60), elapsedSeconds % 60]
    .map((part) => String(part).padStart(2, '0')).join(':');

  const initials = userName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="shrink-0 bg-navy">
      {/* Dedicated window-control row */}
      <div
        className="flex h-10 items-center justify-between bg-navy px-3"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <div className="flex min-w-0 items-center gap-2" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
          <img
            src={Logo}
            alt="FaithStream Studio"
            className="h-15 w-15 object-contain"
            draggable={false}
          />
          <span className="select-none text-sm font-semibold tracking-wide text-white">
            FaithStream Studio
          </span>
          {showUpdateButton && <button
            type="button"
            onClick={() => void handleUpdateButton()}
            disabled={updateButtonBusy}
            title={updateStatus.message || 'FaithStream Studio update'}
            aria-label={updateButtonLabel}
            style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
            className={`ml-2 inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2 text-[11px] font-semibold transition disabled:cursor-wait disabled:opacity-90 ${updateStatus.status === 'downloaded' || updateStatus.status === 'available' ? 'border-brand/60 bg-brand text-navy hover:bg-brand/90' : 'border-brand/35 bg-brand/10 text-brand'}`}
          >
            {updateStatus.status === 'downloaded' ? <Download size={12} /> : <RefreshCw size={12} className={updateStatus.status === 'checking' || updateStatus.status === 'downloading' ? 'animate-spin' : ''} />}
            <span>{updateButtonLabel}</span>
          </button>}
        </div>
        <div className="flex h-full" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
          <button aria-label="Minimize window" onClick={() => void window.faithstreamWindow?.minimize()} className="flex w-11 items-center justify-center text-white/70 hover:bg-white/10 hover:text-white"><Minus size={14} /></button>
          <button aria-label="Maximize window" onClick={() => void window.faithstreamWindow?.toggleMaximize()} className="flex w-11 items-center justify-center text-white/70 hover:bg-white/10 hover:text-white"><Square size={12} /></button>
          <button aria-label="Close window" onClick={() => void window.faithstreamWindow?.close()} className="flex w-11 items-center justify-center text-white/70 hover:bg-red-600 hover:text-white"><X size={15} /></button>
        </div>
      </div>

      {/* Main application header */}
      <header className="relative z-40 flex h-16 shrink-0 items-center justify-between border-t border-b border-white/10 bg-navy px-5">
        {/* Service title and its scheduled date remain in a fixed header position. */}
        <div className="relative flex min-w-0 items-center gap-2">
          <div className="min-w-0">
            {editingName ? (
              <form onSubmit={(event) => { event.preventDefault(); const name = nameDraft.trim().slice(0, 120); setServiceName(name); setNameDraft(name); setEditingName(false); if (name !== serviceName) pushServiceTitle(name); }} className="flex items-center gap-1">
                <input autoFocus aria-label="Service title" placeholder={SERVICE_TITLE_PLACEHOLDER} maxLength={120} value={nameDraft} onChange={(event) => setNameDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Escape') { setNameDraft(serviceName); setEditingName(false); } }} className="w-64 rounded bg-white/5 px-2 py-1 text-sm font-medium text-white outline-none ring-1 ring-brand" />
                <button type="submit" aria-label="Save service title" className="rounded p-1 text-emerald-300 hover:bg-white/10"><Check size={15} /></button>
                <button type="button" aria-label="Cancel title edit" onClick={() => { setNameDraft(serviceName); setEditingName(false); }} className="rounded p-1 text-white/50 hover:bg-white/10"><X size={15} /></button>
              </form>
            ) : (
              <div className="flex items-center gap-1">
                <button type="button" aria-label={serviceName ? `Edit service title: ${serviceName}` : 'Add a service title'} title="Click to change the service title" onClick={() => { setNameDraft(serviceName); setEditingName(true); }} className={`max-w-64 truncate text-left text-sm font-medium hover:text-brand ${serviceName ? 'text-white' : 'italic text-white/40'}`}>{serviceName || SERVICE_TITLE_PLACEHOLDER}</button>
                <button type="button" aria-label="Edit service title" title="Edit service title" onClick={() => { setNameDraft(serviceName); setEditingName(true); }} className="rounded p-1 text-white/45 hover:bg-white/10 hover:text-white"><Pencil size={12} /></button>
              </div>
            )}
            <div aria-label="Current date and time" className="flex items-center gap-1 text-xs text-white/50"><CalendarClock size={12} /> <span>{formattedDateTime}</span></div>
          </div>
        </div>

        {/* RIGHT: status, timer, actions, user */}
        <div className="flex shrink-0 items-center gap-4">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${connected ? 'bg-emerald-400' : connecting ? 'animate-pulse bg-amber-300' : recordingOnly || studioSession.live ? 'bg-red-400' : 'bg-white/25'}`} />
            <div className="leading-tight">
              <div className={`text-xs ${connected ? 'text-emerald-400' : connecting ? 'text-amber-300' : recordingOnly || studioSession.live ? 'text-red-300' : 'text-white/45'}`}>{statusLabel}</div>
              <div className="text-[11px] text-white/50">{recordingOnly ? 'Local recording' : 'Facebook Live'}</div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 text-sm text-white/80">
            <Timer size={16} />
            <span className="tabular-nums">{elapsed}</span>
          </div>

          <div className="h-8 w-px shrink-0 bg-white/10" />

          <div className="flex shrink-0 items-center gap-4 text-white/80">
            <div className="relative" ref={notificationPanelRef}>
              <button
                type="button"
                className="relative rounded-md p-1 transition hover:bg-white/5 hover:text-white"
                aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
                aria-expanded={notificationsOpen}
                onClick={() => {
                  const opening = !notificationsOpen;
                  setNotificationsOpen(opening);
                  if (opening) setNotifications((current) => current.map((notification) => ({ ...notification, read: true })));
                }}
              >
                <Bell size={18} />
                {unreadCount > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[9px] font-bold leading-none text-navy">{unreadCount > 9 ? '9+' : unreadCount}</span>}
              </button>
              {notificationsOpen && <section role="dialog" aria-label="Notifications" className="absolute right-0 top-10 z-[120] w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-xl border border-white/10 bg-[#101d2a] text-left shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                  <div>
                    <h2 className="text-sm font-semibold text-white">Notifications</h2>
                    <p className="mt-0.5 text-[11px] text-white/45">FaithStream Studio and studio updates</p>
                  </div>
                  {notifications.length > 0 && <button type="button" onClick={() => setNotifications([])} className="flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] text-white/55 hover:bg-white/5 hover:text-white"><Trash2 size={12} /> Clear all</button>}
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {notifications.length === 0 ? <div className="px-4 py-8 text-center">
                    <Bell size={20} className="mx-auto text-white/30" />
                    <p className="mt-2 text-sm text-white/65">You’re all caught up</p>
                    <p className="mt-1 text-xs text-white/40">Camera, stream, and recording updates will show here.</p>
                  </div> : notifications.map((notification) => <article key={notification.id} className="flex gap-3 border-b border-white/5 px-4 py-3 last:border-0">
                    <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${notification.kind === 'error' ? 'bg-red-500/15 text-red-300' : 'bg-brand/10 text-brand'}`}>
                      {notification.kind === 'error' ? <CircleAlert size={15} /> : <Check size={15} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-xs font-semibold text-white">{notification.title}</h3>
                        <time className="shrink-0 text-[10px] text-white/35">{new Date(notification.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>
                      </div>
                      <p className="mt-1 max-h-36 overflow-y-auto break-words whitespace-pre-wrap text-xs leading-relaxed text-white/55">{notification.message}</p>
                    </div>
                  </article>)}
                </div>
              </section>}
            </div>
          </div>

          <div className="relative" ref={profileMenuRef}>
            <button type="button" aria-haspopup="menu" aria-expanded={profileMenuOpen} onClick={() => setProfileMenuOpen((open) => !open)} className="flex min-w-0 items-center gap-3 rounded-lg px-1.5 py-1 transition hover:bg-white/5">
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-600 text-xs font-semibold text-white">
                {initials}
                {profile.photoUrl && <img key={`${profile.photoUrl}:${profile.photoPosition?.x ?? 50}:${profile.photoPosition?.y ?? 50}`} src={profile.photoUrl} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: `${profile.photoPosition?.x ?? 50}% ${profile.photoPosition?.y ?? 50}%` }} onError={(event) => event.currentTarget.remove()} />}
              </div>
              <div className="min-w-0 text-left leading-tight">
                <div className="truncate text-sm text-white">{userName}</div>
                <div className="truncate text-[11px] text-white/50">{userRole}</div>
              </div>
              <ChevronDown size={16} className={`shrink-0 text-white/60 transition-transform ${profileMenuOpen ? 'rotate-180' : ''}`} />
            </button>
            {profileMenuOpen && <div role="menu" aria-label="Profile menu" className="absolute right-0 top-full z-[130] mt-2 w-64 overflow-hidden rounded-xl border border-white/10 bg-[#101d2a] p-1.5 text-left shadow-2xl">
              <div className="border-b border-white/10 px-3 py-2.5">
                <p className="truncate text-sm font-semibold text-white">{userName}</p>
                <p className="truncate text-xs text-white/50">{profile.email || userRole}</p>
              </div>
              <button type="button" role="menuitem" onClick={signOutLocalAccount} className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-white/75 transition hover:bg-red-500/10 hover:text-red-200">
                <LogOut size={16} /> Sign out
              </button>
            </div>}
          </div>
        </div>
      </header>
    </div>
  );
};

export default Header;
