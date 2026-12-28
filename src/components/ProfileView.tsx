import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

interface ProfileViewProps {
  userEmail: string;
  isAdmin: boolean;
  onLogout: () => void;
  onOpenCoinStore: () => void;
  onWatchAd: () => void;
  coins: number;
  adsWatched?: number;
  adMessage?: string;
  isClaimingReward?: boolean;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  userEmail,
  isAdmin,
  onLogout,
  onOpenCoinStore,
  onWatchAd,
  coins,
  adsWatched = 0,
  adMessage = '',
  isClaimingReward = false,
}) => {
  const [username, setUsername] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileMessage, setProfileMessage] = useState('');

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      setLoading(true);
      setProfileError('');

      try {
        const { data: userData, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;

        const user = userData.user;
        if (!user) throw new Error('Please login again.');

        const { data, error } = await supabase
          .from('profiles')
          .select('username')
          .eq('id', user.id)
          .maybeSingle();

        if (error) throw error;

        const savedUsername = data?.username || '';

        if (!data) {
          const { error: insertError } = await supabase.from('profiles').insert({
            id: user.id,
            email: user.email || userEmail,
          });
          if (insertError && !insertError.message.toLowerCase().includes('duplicate')) {
            throw insertError;
          }
        }

        if (active) {
          setUsername(savedUsername);
          setNewUsername(savedUsername);
        }
      } catch (error: any) {
        if (active) setProfileError(error?.message || 'Could not load profile.');
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadProfile();
    return () => {
      active = false;
    };
  }, [userEmail]);

  const saveUsername = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanUsername = newUsername.trim().toLowerCase();

    if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
      setProfileError('Username 3–20 characters ka hona chahiye. Letters, numbers aur underscore use karo.');
      return;
    }

    setSaving(true);
    setProfileError('');
    setProfileMessage('');

    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!userData.user) throw new Error('Please login again.');

      const { error } = await supabase
        .from('profiles')
        .upsert(
          {
            id: userData.user.id,
            email: userData.user.email || userEmail,
            username: cleanUsername,
          },
          { onConflict: 'id' }
        );

      if (error) {
        if (error.code === '23505') throw new Error('Ye username pehle se kisi aur ne le rakha hai.');
        throw error;
      }

      setUsername(cleanUsername);
      setNewUsername(cleanUsername);
      setEditing(false);
      setProfileMessage('Username successfully update ho gaya.');
    } catch (error: any) {
      setProfileError(error?.message || 'Username save nahi ho paya.');
    } finally {
      setSaving(false);
    }
  };

  const progress = Math.min(100, Math.max(0, (adsWatched / 5) * 100));

  return (
    <div className="mx-auto w-full max-w-xl space-y-4 px-4 pb-24">
      <div className="pt-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-orange-400">YOUR STORYVOID</p>
        <h2 className="mt-1 text-2xl font-black text-white">My Profile</h2>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#393141] bg-gradient-to-br from-[#28202f] via-[#1b1722] to-[#15121a] p-4 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-orange-400/30 bg-orange-500/15 text-2xl text-orange-300">
            {isAdmin ? '👑' : '🎧'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-orange-300">{isAdmin ? 'Administrator' : 'Storyvoid Member'}</p>
            <h3 className="mt-1 truncate text-base font-black text-white">
              {loading ? 'Loading profile...' : username ? `@${username}` : 'Set your username'}
            </h3>
            <p className="mt-1 truncate text-[11px] text-gray-400">{userEmail}</p>
          </div>
          <button type="button" onClick={onLogout} className="shrink-0 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[10px] font-bold text-red-300 transition hover:bg-red-500/20">
            Logout
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setNewUsername(username);
            setEditing(!editing);
            setProfileError('');
            setProfileMessage('');
          }}
          disabled={loading}
          className="mt-4 w-full rounded-xl border border-orange-400/30 bg-orange-500/10 py-2.5 text-xs font-bold text-orange-300 transition hover:bg-orange-500/15 disabled:opacity-50"
        >
          {editing ? 'Cancel editing' : '✏️ Edit username'}
        </button>

        {editing && (
          <form onSubmit={saveUsername} className="mt-3 space-y-3 rounded-xl border border-white/10 bg-black/20 p-3">
            <input
              type="text"
              value={newUsername}
              onChange={(event) => setNewUsername(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
              placeholder="Enter unique username"
              maxLength={20}
              autoComplete="username"
              className="w-full rounded-xl border border-gray-700 bg-[#0f0d13] p-3 text-sm text-white outline-none focus:border-orange-500"
              required
            />
            <p className="text-[10px] text-gray-500">3–20 characters. Letters, numbers and underscore only.</p>
            <button type="submit" disabled={saving} className="w-full rounded-xl bg-orange-500 py-3 text-xs font-black text-white disabled:opacity-50">
              {saving ? 'Saving...' : 'Save username'}
            </button>
          </form>
        )}
        {profileError && <p className="mt-3 rounded-lg bg-red-500/10 p-2 text-xs text-red-300">{profileError}</p>}
        {profileMessage && <p className="mt-3 rounded-lg bg-green-500/10 p-2 text-xs text-green-300">{profileMessage}</p>}
      </section>

      <section className="rounded-2xl border border-yellow-500/20 bg-[#1b1820] p-4 shadow-md">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Your wallet</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-xl">🟡</span>
              <h3 className="text-2xl font-black tabular-nums text-yellow-300">{coins}</h3>
              <span className="pt-1 text-xs font-semibold text-gray-300">Coins</span>
            </div>
            <p className="mt-1 text-[10px] text-gray-500">Available balance</p>
          </div>
          <button type="button" onClick={onOpenCoinStore} className="rounded-xl bg-yellow-400 px-4 py-2.5 text-xs font-black text-black transition hover:bg-yellow-300">
            Get Coins
          </button>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-[#393141] bg-[#17141d] p-4 shadow-md">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-white">Earn free coins</h3>
            <p className="mt-1 text-[10px] text-gray-400">Watch rewarded ads and collect coins.</p>
          </div>
          <span className="rounded-full border border-yellow-500/20 bg-yellow-500/10 px-2.5 py-1 text-[10px] font-bold text-yellow-300">{adsWatched}/5 today</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-yellow-400 transition-all" style={{ width: `${progress}%` }} />
        </div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-[10px] text-gray-400">+6 coins per ad · Up to 30 coins/day</p>
          <button
            type="button"
            onClick={onWatchAd}
            disabled={adsWatched >= 5 || isClaimingReward}
            className={`shrink-0 rounded-xl px-4 py-2.5 text-xs font-black transition ${adsWatched >= 5 || isClaimingReward ? 'cursor-not-allowed bg-gray-700 text-gray-400' : 'bg-yellow-400 text-black hover:bg-yellow-300'}`}
          >
            {isClaimingReward ? 'Loading...' : adsWatched >= 5 ? 'Daily limit reached' : 'Watch ad'}
          </button>
        </div>
        {adMessage && <p className="rounded-lg bg-black/20 p-2 text-center text-[11px] font-semibold text-orange-300">{adMessage}</p>}
      </section>

      <div className="rounded-xl border border-white/5 bg-[#17141d]/70 px-4 py-3 text-center">
        <p className="text-[10px] text-gray-500">Made for stories worth staying up for.</p>
        <p className="mt-1 text-[10px] font-bold tracking-widest text-orange-400">STORYVOID</p>
      </div>
    </div>
  );
};
