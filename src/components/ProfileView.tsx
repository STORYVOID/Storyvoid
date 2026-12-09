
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

  const coinPacks = [
    { coins: 100, price: 29 },
    { coins: 350, price: 99 },
    { coins: 600, price: 149 },
    { coins: 900, price: 199 },
  ];

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      setLoading(true);
      setProfileError('');

      try {
        const { data: userData, error: userError } =
          await supabase.auth.getUser();

        if (userError) throw userError;

        const user = userData.user;

        if (!user) throw new Error('Please login again.');

        const { data, error } = await supabase
          .from('profiles')
          .select('username')
          .eq('id', user.id)
          .maybeSingle();

        if (error) throw error;

        let savedUsername = data?.username || '';

        if (!data) {
          const { error: insertError } = await supabase
            .from('profiles')
            .insert({
              id: user.id,
              email: user.email || userEmail,
            });

          if (insertError && !insertError.message.includes('duplicate')) {
            throw insertError;
          }
        }

        if (active) {
          setUsername(savedUsername);
          setNewUsername(savedUsername);
        }
      } catch (error: any) {
        if (active) {
          setProfileError(error.message || 'Could not load profile.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadProfile();

    return () => {
      active = false;
    };
  }, [userEmail]);

  const saveUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setProfileMessage('');

    const cleanUsername = newUsername.trim().toLowerCase();

    if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
      setProfileError(
        'Username must be 3-20 characters. Use letters, numbers or _.'
      );
      return;
    }

    setSaving(true);

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError) throw userError;

      const user = userData.user;

      if (!user) throw new Error('Please login again.');

      const { error } = await supabase
        .from('profiles')
        .update({ username: cleanUsername })
        .eq('id', user.id);

      if (error) {
        if (
          error.code === '23505' ||
          error.message.toLowerCase().includes('duplicate')
        ) {
          throw new Error('This username is already taken.');
        }
        throw error;
      }

      setUsername(cleanUsername);
      setNewUsername(cleanUsername);
      setEditing(false);
      setProfileMessage('Username updated successfully!');
    } catch (error: any) {
      setProfileError(error.message || 'Could not update username.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 space-y-4 max-w-xl mx-auto pb-20">
      <h2 className="text-sm font-black text-orange-500 uppercase tracking-wider">
        👤 My Profile
      </h2>

      {/* User Info Card */}
      <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 shadow-lg">
        <div className="flex justify-between items-center gap-3">
          <div className="min-w-0">
            <span className="text-[10px] text-orange-400 font-bold uppercase tracking-widest">
              {isAdmin ? 'Administrator' : 'STORYVOID Listener'}
            </span>

            <h3 className="text-base font-black text-white mt-1 truncate">
              {loading ? 'Loading profile...' : username ? `@${username}` : 'Username not set'}
            </h3>

            <p className="text-[10px] text-gray-500 mt-1">
              Your public profile name
            </p>
          </div>

          <button
            onClick={onLogout}
            className="shrink-0 bg-red-950/60 hover:bg-red-900 text-red-400 border border-red-800/50 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-md"
          >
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
          className="mt-4 w-full bg-orange-500/10 border border-orange-500/30 text-orange-400 rounded-xl py-2.5 text-xs font-bold disabled:opacity-50"
        >
          {editing ? 'Cancel Edit' : '✏️ Edit Username'}
        </button>

        {editing && (
          <form onSubmit={saveUsername} className="mt-3 space-y-3">
            <input
              type="text"
              value={newUsername}
              onChange={(e) =>
                setNewUsername(
                  e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '')
                )
              }
              placeholder="Enter unique username"
              maxLength={20}
              autoComplete="username"
              className="w-full bg-[#0f0d13] border border-gray-700 focus:border-orange-500 rounded-xl p-3 text-sm text-white outline-none"
              required
            />

            <p className="text-[10px] text-gray-500">
              3-20 characters. Letters, numbers and underscore only.
            </p>

            <button
              type="submit"
              disabled={saving}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 rounded-xl text-xs disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Username'}
            </button>
          </form>
        )}

        {profileError && (
          <p className="text-red-400 text-xs mt-3 bg-red-500/10 p-2 rounded-lg">
            {profileError}
          </p>
        )}

        {profileMessage && (
          <p className="text-green-400 text-xs mt-3 bg-green-500/10 p-2 rounded-lg">
            {profileMessage}
          </p>
        )}
      </div>

      {/* Wallet Balance Card */}
      <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 flex justify-between items-center shadow-lg">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-yellow-500/20 text-yellow-400 rounded-xl flex items-center justify-center text-lg">
            🟡
          </div>
          <div>
            <span className="text-[10px] text-gray-400 uppercase tracking-wider">
              Wallet Balance
            </span>
            <h3 className="text-sm font-black text-yellow-400">
              {coins} Coins Available
            </h3>
          </div>
        </div>
      </div>

      {/* Coin Packs - Coming Soon */}
      <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 shadow-lg space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-black text-orange-400 uppercase tracking-wider">
            💰 Buy Coins
          </h3>
          <span className="bg-orange-500/20 text-orange-400 text-[9px] font-extrabold px-2 py-1 rounded-full border border-orange-500/30">
            COMING SOON
          </span>
        </div>

        <p className="text-[10px] text-gray-400">
          Choose your coin pack. Purchases will be available soon.
        </p>

        <div className="grid grid-cols-2 gap-2.5">
          {coinPacks.map((pack) => (
            <div
              key={pack.coins}
              className="p-3 rounded-xl border border-gray-800 bg-[#121017] text-center"
            >
              <div className="text-yellow-400 text-sm font-black">
                🟡 {pack.coins} Coins
              </div>

              <div className="text-xs font-bold text-white mt-1">
                ₹{pack.price}
              </div>

              <div className="text-[10px] text-orange-400 font-bold mt-2">
                COMING SOON
              </div>
            </div>
          ))}
        </div>

        <p className="text-[10px] text-center text-gray-500">
          No payment will be charged and no coins will be added.
        </p>
      </div>

      {/* Earn Free Coins */}
      <div className="rounded-2xl border border-[#302b39] bg-[#17141d] p-3 space-y-2 shadow-md">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-[#ffd329] text-xs flex items-center gap-1">
              🟡 EARN FREE COINS ({adsWatched}/5 Ads Watched)
            </h3>

            <p className="text-[10px] text-gray-300 mt-0.5">
              Watch rewarded ad to get instant +6 coins! (Max 30/day)
            </p>
          </div>

          <button
            onClick={onWatchAd}
            disabled={adsWatched >= 5 || isClaimingReward}
            className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-black transition-all ${
              adsWatched >= 5 || isClaimingReward
                ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                : 'bg-[#f4bd00] text-black cursor-pointer hover:bg-yellow-400'
            }`}
          >
            {isClaimingReward
              ? 'Loading Ad...'
              : adsWatched >= 5
                ? 'Limit Reached'
                : 'Watch Ad'}
          </button>
        </div>

        {adMessage && (
          <p className="text-[10px] text-orange-400 font-semibold bg-[#121017] p-1.5 rounded-lg text-center">
            {adMessage}
          </p>
        )}
      </div>

      {/* Welcome Note */}
      <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 text-center space-y-1 shadow-md">
        <h4 className="text-xs font-bold text-orange-400">
          ✨ Welcome to StoryVoid!
        </h4>
        <p className="text-[11px] text-gray-400 leading-relaxed">
          Enjoy listening to serialized audio stories and unlock premium episodes anytime.
        </p>
      </div>
    </div>
  );
};
        
