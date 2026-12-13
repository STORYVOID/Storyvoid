
import React, { useState, useEffect, useRef } from 'react';
import { supabase } from './supabaseClient';

import { AuthScreen } from './components/AuthScreen';
import { AudioPlayer } from './components/AudioPlayer';
import { NotificationModal } from './components/NotificationModal';
import { SplashScreen } from './components/SplashScreen';
import { CoinStoreModal } from './components/CoinStoreModal';
import { LaunchPromoModal } from './components/LaunchPromoModal';

import { AppHeader } from './components/AppHeader';
import { AppTabContent } from './components/AppTabContent';
import { BottomNavigation } from './components/BottomNavigation';

import { useStories } from './hooks/useStories';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [authReady, setAuthReady] = useState(false);

  const [showLaunchPromos, setShowLaunchPromos] = useState(false);
  const launchPromoShownRef = useRef(false);

  const [activeTab, setActiveTab] = useState<
    'home' | 'search' | 'video' | 'reads' | 'library' | 'profile' | 'admin'
  >('home');

  const [coins, setCoins] = useState(30);
  const [isCoinStoreOpen, setIsCoinStoreOpen] = useState(false);
  const [selectedStoryTitle, setSelectedStoryTitle] = useState('');
  const [selectedGenreFilter, setSelectedGenreFilter] = useState('All');

  // SHARED AD STATES
  const [adsWatched, setAdsWatched] = useState(0);
  const [adMessage, setAdMessage] = useState('');
  const [isClaimingReward, setIsClaimingReward] = useState(false);
  const claimLockRef = useRef(false);

  const [currentUserId, setCurrentUserId] = useState('');

  const [modalConfig, setModalConfig] = useState({
    isOpen: false,
    title: '',
    message: '',
    isSuccess: false,
  });

  const [currentPlayingEpisode, setCurrentPlayingEpisode] = useState<any>(null);
  const [currentPlaylist, setCurrentPlaylist] = useState<any[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [unlockedEpisodes, setUnlockedEpisodes] = useState<Record<string, boolean>>({});

  const audioRef = useRef<HTMLAudioElement>(null);
  const { stories, loadingStories, fetchStories, series } = useStories();

  const genres = [
    'All', 'Fantasy', 'Romance', 'Crime', 'Thriller',
    'Horror', 'Mystery', 'Action', 'Drama', 'Sci-Fi', 'Comedy'
  ];

  const showMessage = (title: string, message: string, isSuccess = false) => {
    setModalConfig({ isOpen: true, title, message, isSuccess });
  };

  // FETCH DAILY AD COUNT
  const fetchAdRewardStatus = async (): Promise<number | null> => {
    try {
      const { data, error } = await supabase.rpc('get_ad_reward_status');

      if (error) throw error;

      const count = Math.max(0, Math.min(5, Number(data) || 0));

      setAdsWatched(count);

      if (count >= 5) {
        setAdMessage('✨ Daily limit reached! (5/5 ads watched). Come back tomorrow.');
      } else if (count > 0) {
        setAdMessage(`📺 You have watched ${count}/5 ads today.`);
      } else {
        setAdMessage('');
      }

      return count;
    } catch (err) {
      console.error('Daily ad status error:', err);
      setAdMessage('⚠️ Could not load daily ad status. Please try again.');
      return null;
    }
  };

  // FETCH WALLET AND UNLOCKED EPISODES
  const fetchUserWallet = async (userId: string) => {
    try {
      const [walletRes, unlockedRes] = await Promise.all([
        supabase.from('app_users').select('coins').eq('id', userId).maybeSingle(),
        supabase.from('unlocked_episodes').select('episode_id').eq('user_id', userId),
      ]);

      if (walletRes.data) setCoins(walletRes.data.coins ?? 30);

      if (unlockedRes.data) {
        const map: Record<string, boolean> = {};

        unlockedRes.data.forEach((item: any) => {
          map[item.episode_id] = true;
        });

        setUnlockedEpisodes(map);
      }
    } catch (err) {
      console.error('Wallet error:', err);
    }
  };

  // APPLY AUTH USER
  const applyAuthUser = async (user: any) => {
    if (!user) {
      setIsLoggedIn(false);
      setCurrentUserId('');
      setUserEmail('');
      setIsAdmin(false);
      setCoins(30);
      setAdsWatched(0);
      setAdMessage('');
      setUnlockedEpisodes({});
      return;
    }

    setIsLoggedIn(true);
    setCurrentUserId(user.id);
    setUserEmail((user.email || '').toLowerCase());
    setIsAdmin(user.app_metadata?.role === 'admin');

    await Promise.all([
      fetchUserWallet(user.id),
      fetchAdRewardStatus(),
    ]);
  };

  // WAIT FOR SERVER-SIDE VERIFIED REWARD
  const waitForSsvReward = async (
    previousCount: number,
    previousCoins: number,
    userId: string
  ): Promise<boolean> => {
    for (let attempt = 0; attempt < 30; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 2000));

      const [statusResult, walletResult] = await Promise.all([
        supabase.rpc('get_ad_reward_status'),
        supabase.from('app_users')
          .select('coins')
          .eq('id', userId)
          .maybeSingle(),
      ]);

      if (statusResult.error) {
        console.error('SSV status check error:', statusResult.error);
        continue;
      }

      if (walletResult.error) {
        console.error('SSV wallet check error:', walletResult.error);
        continue;
      }

      const newCount = Number(statusResult.data) || 0;
      const newCoins = Number(walletResult.data?.coins);

      setAdsWatched(Math.max(0, Math.min(5, newCount)));

      if (
        newCount > previousCount &&
        Number.isFinite(newCoins) &&
        newCoins >= previousCoins + 6
      ) {
        setCoins(newCoins);
        return true;
      }
    }

    return false;
  };

  // WATCH REWARDED AD WITH SSV
  const handleWatchAdClick = async () => {
    if (isClaimingReward || claimLockRef.current) return;

    if (!isLoggedIn || !currentUserId) {
      showMessage('Login Required', 'Please login to earn coins.');
      return;
    }

    try {
      setIsClaimingReward(true);
      claimLockRef.current = true;

      const previousCount = await fetchAdRewardStatus();

      if (previousCount === null) {
        showMessage(
          'Connection Error',
          'Daily ad limit check nahi ho paya. Internet check karke dobara try karein.'
        );
        return;
      }

      if (previousCount >= 5) {
        showMessage(
          'Limit Reached',
          'Aap aaj ki daily limit (5 ads) poori kar chuke hain!'
        );
        return;
      }

      const previousCoins = coins;
      const userId = currentUserId;

      setAdMessage('Loading rewarded ad...');

      const { AdMobService } = await import('./services/adMobService');

      await AdMobService.initialize();

      await AdMobService.showRewardedAd(
        userId,
        async () => {
          setAdMessage('⏳ Ad watched! Waiting for server verification...');

          const verified = await waitForSsvReward(
            previousCount,
            previousCoins,
            userId
          );

          if (!verified) {
            throw new Error('SSV verification is still pending. Please check your wallet shortly.');
          }

          const updatedCount = await fetchAdRewardStatus();

          if (updatedCount !== null && updatedCount >= 5) {
            setAdMessage('🔥 Daily quota completed! You earned 30 coins today.');

            showMessage(
              'Limit Reached',
              'Daily quota completed! You earned 30 coins today.',
              true
            );
          } else {
            setAdMessage(
              `🎉 Verified reward received! ${updatedCount ?? previousCount + 1}/5 ads watched today.`
            );

            showMessage(
              'Reward Verified!',
              '+6 coins added successfully!',
              true
            );
          }
        }
      );

    } catch (error: any) {
      console.error('SSV reward error:', error);

      const errorText = String(error?.message || '');

      if (errorText.includes('SSV verification is still pending')) {
        setAdMessage('⏳ Verification pending. Please check your wallet shortly.');

        showMessage(
          'Verification Pending',
          'Ad watched, but Google server confirmation has not arrived yet. Coins will appear after successful verification.'
        );
      } else {
        setAdMessage('⚠️ Reward could not be verified.');

        showMessage(
          'Reward Not Confirmed',
          'Server verification did not complete. Please try again later.'
        );
      }

      await fetchAdRewardStatus();
      await fetchUserWallet(currentUserId);

    } finally {
      setIsClaimingReward(false);
      claimLockRef.current = false;
    }
  };
               
