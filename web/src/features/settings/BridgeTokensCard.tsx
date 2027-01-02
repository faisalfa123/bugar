import React, { useCallback, useEffect, useState } from 'react';
import { Key, Copy, Check, Trash, Plus, Warning } from '@phosphor-icons/react';
import { syncService } from '../../services/syncService';
import { BottomSheet } from '../../components/ui/BottomSheet';

interface BridgeTokenItem {
  id: string;
  label: string;
  scopes: string[];
  account_id: string;
  account_name: string;
  is_master?: boolean;
  created_at: number;
  last_used_at: number | null;
  revoked_at: number | null;
}

interface BridgeProfileOption {
  id: string;
  name: string;
  username?: string | null;
}

interface BridgeTokensCardProps {
  activeProfileId?: string;
  activeProfileName?: string;
  canManageMaster?: boolean;
}

function buildAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const adminToken =
    typeof localStorage !== 'undefined' ? localStorage.getItem('bugar_app_admin_token') : null;
  const pinToken = syncService.getAuthToken();
  const accountToken =
    typeof localStorage !== 'undefined' ? localStorage.getItem('bugar_account_token') : null;
  const usablePin = pinToken && pinToken !== 'open-access' ? pinToken : null;
  const bearer = adminToken || usablePin || accountToken || pinToken;
  if (bearer) {
    headers['Authorization'] = `Bearer ${bearer}`;
  }
  return headers;
}

function formatTime(ms: number | null): string {
  if (!ms) return 'Belum pernah dipakai';
  try {
    return new Date(ms).toLocaleString('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return '-';
  }
}

function formatProfileLabel(p: BridgeProfileOption): string {
  const base = p.name.trim() || p.username?.trim() || p.id;
  if (p.username && p.username.trim() && p.username.trim().toLowerCase() !== base.toLowerCase()) {
    return `${base} (@${p.username.trim()})`;
  }
  return base;
}

export const BridgeTokensCard: React.FC<BridgeTokensCardProps> = ({
  activeProfileId,
  activeProfileName,
  canManageMaster = true,
}) => {
  const [tokens, setTokens] = useState<BridgeTokenItem[]>([]);
  const [profiles, setProfiles] = useState<BridgeProfileOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create form
  const [label, setLabel] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState(activeProfileId || '');
  const [allowRead, setAllowRead] = useState(true);
  const [allowWrite, setAllowWrite] = useState(true);
  const [creating, setCreating] = useState(false);

  // One-time raw token reveal
  const [newToken, setNewToken] = useState<{
    label: string;
    value: string;
    accountName: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Revoke confirmation
  const [revokeTarget, setRevokeTarget] = useState<BridgeTokenItem | null>(null);
  const [revoking, setRevoking] = useState(false);

  const loadTokens = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const base = syncService.getServerUrl();
      const res = await fetch(`${base}/api/bridge/v1/tokens`, {
        headers: buildAuthHeaders(),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setErrorMsg(
          data?.message || 'Tidak dapat memuat daftar token. Pastikan PIN atau akun sudah masuk.'
        );
        setTokens([]);
        setProfiles([]);
      } else {
        setTokens(Array.isArray(data.tokens) ? data.tokens : []);
        const nextProfiles: BridgeProfileOption[] = Array.isArray(data.profiles)
          ? data.profiles
          : [];
        setProfiles(nextProfiles);
        setSelectedAccountId((prev) => {
          if (prev && nextProfiles.some((p) => p.id === prev)) return prev;
          if (activeProfileId && nextProfiles.some((p) => p.id === activeProfileId)) {
            return activeProfileId;
          }
          return nextProfiles[0]?.id || '';
        });
      }
    } catch {
      setErrorMsg('Server BUGAR tidak terjangkau untuk memuat token Bridge.');
      setTokens([]);
      setProfiles([]);
    } finally {
      setLoading(false);
    }
  }, [activeProfileId]);

  useEffect(() => {
    loadTokens();
  }, [loadTokens]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = label.trim();
    const scopes: string[] = [];
    if (allowRead) scopes.push('read');
    if (allowWrite) scopes.push('write');

    if (!cleanLabel) {
      setErrorMsg('Isi label token terlebih dahulu (contoh: Bumiayu Hall).');
      return;
    }
    if (!selectedAccountId) {
      setErrorMsg('Pilih akun atau profil yang akan diikat ke token ini.');
      return;
    }
    if (scopes.length === 0) {
      setErrorMsg('Pilih minimal satu izin (Baca atau Tulis).');
      return;
    }

    setCreating(true);
    setErrorMsg(null);
    try {
      const base = syncService.getServerUrl();
      const res = await fetch(`${base}/api/bridge/v1/tokens`, {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify({
          label: cleanLabel,
          scopes,
          account_id: selectedAccountId,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data?.token) {
        setErrorMsg(data?.message || 'Gagal membuat token Bridge.');
      } else {
        setNewToken({
          label: data.label,
          value: data.token,
          accountName: data.account_name || activeProfileName || selectedAccountId,
        });
        setCopied(false);
        setLabel('');
        await loadTokens();
      }
    } catch {
      setErrorMsg('Server BUGAR tidak terjangkau saat membuat token.');
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async () => {
    if (!newToken) return;
    try {
      await navigator.clipboard.writeText(newToken.value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg('Gagal menyalin otomatis. Salin token secara manual dari kotak di atas.');
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    setErrorMsg(null);
    try {
      const base = syncService.getServerUrl();
      const res = await fetch(
        `${base}/api/bridge/v1/tokens/${encodeURIComponent(revokeTarget.id)}`,
        {
          method: 'DELETE',
          headers: buildAuthHeaders(),
        }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setErrorMsg(data?.message || 'Gagal mencabut token Bridge.');
      } else {
        setRevokeTarget(null);
        await loadTokens();
      }
    } catch {
      setErrorMsg('Server BUGAR tidak terjangkau saat mencabut token.');
    } finally {
      setRevoking(false);
    }
  };

  const activeTokens = tokens.filter((t) => !t.revoked_at);
  const hasLegacyUnboundToken = activeTokens.some((t) => !t.is_master && !t.account_id);

  return (
    <section className="card-surface rounded-2xl p-5 space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-surface-2 text-ink flex items-center justify-center shrink-0">
          <Key size={20} weight="bold" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h3 className="text-base font-extrabold text-ink">Bridge API (Bumiayu Hall)</h3>
          <p className="text-xs text-ink-2 mt-0.5 leading-relaxed">
            Untuk integrasi multi-pengguna yang efisien, buat 1 Master Bridge Token melalui terminal server:
            {' '}
            <code className="font-semibold text-ink">bugar --bridge-master-create &quot;Bumiayu Hall&quot;</code>.
            Master Token tidak dapat dibuat lewat Web UI dan hanya dapat dipantau atau dicabut oleh Admin Aplikasi.
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-danger-soft text-danger text-xs font-semibold" role="alert">
          {errorMsg}
        </div>
      )}

      {/* One-time token reveal */}
      {newToken && (
        <div className="p-3.5 rounded-xl bg-warning-soft border border-warning/30 space-y-2.5" role="status">
          <p className="text-xs font-extrabold text-warning">
            Token baru untuk &ldquo;{newToken.label}&rdquo; (Akun: {newToken.accountName}) hanya ditampilkan sekali. Simpan sekarang.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={newToken.value}
              aria-label="Token Bridge baru"
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 min-h-[44px] px-3 rounded-xl bg-surface border border-line text-xs font-semibold text-ink select-all"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[44px] px-4 rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              {copied ? <Check size={15} weight="bold" aria-hidden="true" /> : <Copy size={15} weight="bold" aria-hidden="true" />}
              <span>{copied ? 'Tersalin' : 'Salin'}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => setNewToken(null)}
            className="text-xs font-semibold text-ink-2 hover:text-ink underline"
          >
            Saya sudah menyimpannya, tutup
          </button>
        </div>
      )}

      {/* Create per-account token form (kept backward-compatible) */}
      <form onSubmit={handleCreate} className="space-y-3 pt-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="bridge-token-label" className="block text-xs font-bold text-ink-2 mb-1">
              Label Token (Per Akun, Opsional)
            </label>
            <input
              id="bridge-token-label"
              type="text"
              maxLength={80}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Contoh: Bumiayu Hall - Ayah"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-line text-base sm:text-xs font-semibold text-ink"
            />
          </div>

          <div>
            <label htmlFor="bridge-token-account" className="block text-xs font-bold text-ink-2 mb-1">
              Akun / Profil Terkait
            </label>
            <select
              id="bridge-token-account"
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              disabled={profiles.length === 0}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-line text-base sm:text-xs font-semibold text-ink disabled:opacity-60"
            >
              {profiles.length === 0 ? (
                <option value="">Belum ada profil di server</option>
              ) : (
                profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {formatProfileLabel(p)}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs text-ink">
            <label className="inline-flex items-center gap-2 cursor-pointer min-h-[32px]">
              <input
                type="checkbox"
                checked={allowRead}
                onChange={(e) => setAllowRead(e.target.checked)}
              />
              <span className="font-semibold">Baca ringkasan (read)</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer min-h-[32px]">
              <input
                type="checkbox"
                checked={allowWrite}
                onChange={(e) => setAllowWrite(e.target.checked)}
              />
              <span className="font-semibold">Simpan catatan (write)</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={creating || profiles.length === 0}
            className="min-h-[44px] px-4 rounded-xl bg-ink text-surface font-bold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
          >
            <Plus size={15} weight="bold" aria-hidden="true" />
            <span>{creating ? 'Membuat...' : 'Buat Token'}</span>
          </button>
        </div>

        {!loading && profiles.length === 0 && (
          <p className="text-xs text-ink-2">
            Simpan profil terlebih dahulu atau klik Sinkronkan di atas agar akun muncul di daftar pilihan.
          </p>
        )}
      </form>

      {/* Token list */}
      <div className="pt-3 border-t border-line space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-ink-2">
            Token Aktif ({activeTokens.length})
          </h4>
        </div>

        {hasLegacyUnboundToken && (
          <div className="p-3 rounded-xl bg-warning-soft border border-warning/30 text-warning text-xs font-semibold flex items-start gap-2" role="note">
            <Warning size={16} weight="bold" className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Ada token lama yang belum terikat ke akun tertentu. Gunakan Master Bridge Token dari terminal server atau buat token baru per akun lalu cabut token lama.
            </span>
          </div>
        )}

        {loading ? (
          <p className="text-xs text-ink-2 py-2">Memuat daftar token...</p>
        ) : activeTokens.length === 0 ? (
          <p className="text-xs text-ink-2 py-2">
            Belum ada token Bridge aktif. Buat Master Bridge Token melalui terminal server atau buat token per akun di atas.
          </p>
        ) : (
          <ul className="space-y-2">
            {activeTokens.map((t) => {
              const isMaster = Boolean(t.is_master || t.scopes.includes('admin'));
              const isBound = Boolean(t.account_id);
              const badgeText = isMaster
                ? 'Master Bridge (CLI)'
                : isBound
                  ? t.account_name || t.account_id
                  : 'Belum terikat akun (token lama)';
              const disableRevoke = isMaster && !canManageMaster;
              return (
                <li
                  key={t.id}
                  className="p-3 rounded-xl bg-surface-2 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-ink truncate">{t.label}</p>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          isMaster
                            ? 'bg-primary-soft text-brand-on-soft'
                            : isBound
                              ? 'bg-secondary-soft text-secondary'
                              : 'bg-warning-soft text-warning'
                        }`}
                      >
                        {badgeText}
                      </span>
                    </div>
                    <p className="text-xs text-ink-2">
                      Izin: {t.scopes.join(', ')} · Terakhir dipakai: {formatTime(t.last_used_at)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={disableRevoke}
                    title={disableRevoke ? 'Hanya Admin Aplikasi yang dapat mencabut Master Bridge Token.' : undefined}
                    onClick={() => setRevokeTarget(t)}
                    aria-label={`Cabut token ${t.label}`}
                    className="min-h-[44px] px-3 rounded-xl bg-danger-soft text-danger text-xs font-bold inline-flex items-center gap-1 shrink-0 hover:opacity-90 disabled:opacity-40"
                  >
                    <Trash size={14} weight="bold" aria-hidden="true" />
                    <span>Cabut</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Revoke confirmation dialog */}
      <BottomSheet
        isOpen={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        title="Cabut Token Bridge"
        subtitle={revokeTarget?.label}
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-2">
            Token &ldquo;{revokeTarget?.label}&rdquo; akan langsung dinonaktifkan. Bumiayu Hall tidak lagi bisa mengakses BUGAR menggunakan token ini.
          </p>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setRevokeTarget(null)}
              className="flex-1 min-h-[44px] rounded-xl bg-surface-2 text-ink font-bold text-sm"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={revoking}
              onClick={handleConfirmRevoke}
              className="flex-1 min-h-[44px] rounded-xl bg-danger text-white font-bold text-sm disabled:opacity-50"
            >
              {revoking ? 'Mencabut...' : 'Ya, Cabut Token'}
            </button>
          </div>
        </div>
      </BottomSheet>
    </section>
  );
};
