import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, LinkSimple, SignOut, Trash } from '@phosphor-icons/react';
import { syncService } from '../../services/syncService';
import { useAuth } from '../../services/authContext';

interface GrantItem {
  user_id: string;
  username: string;
  display_name: string;
  granted_by_admin_id: string;
  granted_at: number;
}

interface AppAdminStatusData {
  configured: boolean;
  max_app_admins: number;
  used_slots: number;
  user_is_app_admin: boolean;
  grants: GrantItem[];
}

function buildHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const adminTok =
    typeof localStorage !== 'undefined' ? localStorage.getItem('bugar_app_admin_token') : null;
  const userTok =
    typeof localStorage !== 'undefined' ? localStorage.getItem('bugar_account_token') : null;
  const pinTok = syncService.getAuthToken();
  const usablePin = pinTok && pinTok !== 'open-access' ? pinTok : null;
  const bearer = adminTok || userTok || usablePin || pinTok;
  if (bearer) {
    headers['Authorization'] = `Bearer ${bearer}`;
  }
  return headers;
}

export const AppAdminCard: React.FC = () => {
  const { account, appAdminSession, linkAppAdmin, logoutAppAdmin, refreshAccount, setShowAuthModal } =
    useAuth();
  const [status, setStatus] = useState<AppAdminStatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const [admUser, setAdmUser] = useState('');
  const [admPass, setAdmPass] = useState('');
  const [linking, setLinking] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const base = syncService.getServerUrl();
      const res = await fetch(`${base}/api/app-admin/status`, {
        headers: buildHeaders(),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setStatus({
          configured: Boolean(data.configured),
          max_app_admins: Number(data.max_app_admins || 3),
          used_slots: Number(data.used_slots || 0),
          user_is_app_admin: Boolean(data.user_is_app_admin),
          grants: Array.isArray(data.grants) ? data.grants : [],
        });
      }
    } catch {
      // keep silent offline state
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus, account?.id, account?.isAppAdmin, appAdminSession?.adminId]);

  const handleLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    setOkMsg(null);
    setLinking(true);
    const res = await linkAppAdmin(admUser.trim(), admPass);
    setLinking(false);
    if (!res.success) {
      setErrMsg(res.message);
      return;
    }
    setAdmUser('');
    setAdmPass('');
    setOkMsg(res.message);
    await loadStatus();
  };

  const handleRevokeGrant = async (userId: string) => {
    setErrMsg(null);
    setOkMsg(null);
    try {
      const base = syncService.getServerUrl();
      const res = await fetch(`${base}/api/app-admin/grants/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
        headers: buildHeaders(),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setErrMsg(data?.message || 'Gagal melepas lencana Admin.');
        return;
      }
      setOkMsg('Lencana Admin berhasil dilepas.');
      await refreshAccount();
      await loadStatus();
    } catch {
      setErrMsg('Server BUGAR tidak terjangkau.');
    }
  };

  const isPrivileged = Boolean(account?.isAppAdmin || appAdminSession);

  return (
    <section className="card-surface rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-primary-soft text-brand-on-soft flex items-center justify-center shrink-0">
            <ShieldCheck size={20} weight="bold" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-extrabold text-ink">Akses Admin Aplikasi</h3>
              {isPrivileged && (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-primary-soft text-brand-on-soft">
                  Admin
                </span>
              )}
            </div>
            <p className="text-xs text-ink-2 mt-0.5 leading-relaxed">
              Akun pengelola terpisah dari akun kebugaran pribadi dan tidak memiliki hak root maupun kendali server.
            </p>
          </div>
        </div>
        {status && (
          <span className="px-2.5 py-1 rounded-lg bg-surface-2 text-xs font-bold text-ink tabular-nums shrink-0">
            {status.used_slots}/{status.max_app_admins} slot
          </span>
        )}
      </div>

      <p className="text-xs text-ink-2 leading-relaxed">
        Batas jumlah pemegang lencana Admin hanya dapat diubah lewat terminal server (<code className="font-semibold text-ink">bugar --set-max-app-admins</code>).
      </p>

      {errMsg && (
        <div className="p-3 rounded-xl bg-danger-soft text-danger text-xs font-semibold" role="alert">
          {errMsg}
        </div>
      )}
      {okMsg && (
        <div className="p-3 rounded-xl bg-secondary-soft text-secondary text-xs font-semibold" role="status">
          {okMsg}
        </div>
      )}

      {appAdminSession && (
        <div className="p-3 rounded-xl bg-surface-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-xs font-bold text-ink truncate">
              Sesi Admin Mandiri: {appAdminSession.displayName} (@{appAdminSession.username})
            </p>
            <p className="text-xs text-ink-2">Aktif untuk mengelola Master Bridge dan lencana Admin.</p>
          </div>
          <button
            type="button"
            onClick={async () => {
              await logoutAppAdmin();
              await loadStatus();
            }}
            className="min-h-[44px] px-3.5 rounded-xl bg-danger-soft text-danger text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <SignOut size={14} weight="bold" aria-hidden="true" />
            Keluar Sesi Admin
          </button>
        </div>
      )}

      {!loading && !status?.configured && (
        <div className="p-3 rounded-xl bg-surface-2 border border-line text-xs text-ink-2 leading-relaxed">
          Belum ada akun Admin Aplikasi. Buat dari terminal server dengan perintah <code className="font-semibold text-ink">bugar --setup-admin</code>.
        </div>
      )}

      {/* Link badge to current personal account */}
      {account && !account.isAppAdmin && status?.configured && (
        <form onSubmit={handleLink} className="space-y-2.5 pt-2 border-t border-line">
          <p className="text-xs font-bold text-ink">Tautkan Lencana Admin ke @{account.username}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label htmlFor="adm-link-user" className="sr-only">Username Admin Aplikasi</label>
              <input
                id="adm-link-user"
                type="text"
                required
                value={admUser}
                onChange={(e) => setAdmUser(e.target.value)}
                placeholder="Username Admin Aplikasi"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-line text-base sm:text-xs text-ink"
              />
            </div>
            <div>
              <label htmlFor="adm-link-pass" className="sr-only">Kata sandi Admin Aplikasi</label>
              <input
                id="adm-link-pass"
                type="password"
                required
                value={admPass}
                onChange={(e) => setAdmPass(e.target.value)}
                placeholder="Kata sandi Admin Aplikasi"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-line text-base sm:text-xs text-ink"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={linking}
            className="min-h-[44px] px-4 rounded-xl bg-ink text-surface text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <LinkSimple size={15} weight="bold" aria-hidden="true" />
            <span>{linking ? 'Menautkan...' : 'Tautkan Lencana Admin'}</span>
          </button>
        </form>
      )}

      {!account && !appAdminSession && status?.configured && (
        <button
          type="button"
          onClick={() => setShowAuthModal(true)}
          className="min-h-[44px] px-4 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink text-xs font-bold"
        >
          Masuk sebagai Admin Aplikasi
        </button>
      )}

      {/* List badged personal accounts */}
      {status && status.grants.length > 0 && (
        <div className="pt-2 border-t border-line space-y-2">
          <h4 className="text-xs font-bold text-ink-2">
            Pemegang Lencana Admin ({status.grants.length}/{status.max_app_admins})
          </h4>
          <ul className="space-y-2">
            {status.grants.map((g) => (
              <li
                key={g.user_id}
                className="p-3 rounded-xl bg-surface-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink truncate">
                    {g.display_name}{' '}
                    <span className="text-xs font-semibold text-ink-2">@{g.username}</span>
                  </p>
                </div>
                {(isPrivileged || account?.id === g.user_id) && (
                  <button
                    type="button"
                    onClick={() => handleRevokeGrant(g.user_id)}
                    className="min-h-[44px] px-3 rounded-xl bg-danger-soft text-danger text-xs font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    <Trash size={14} weight="bold" aria-hidden="true" />
                    <span>Lepas</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
