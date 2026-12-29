
import React, { useState, useEffect, useRef } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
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

  // Same episode dobara tap hone par player open karne ka signal
  const [openPlayerSignal, setOpenPlayerSignal] = useState(0);

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [unlockedEpisodes, setUnlockedEpisodes] = useState<Record<string, boolean>>({});

  const audioRef = useRef<HTMLAudioElement>(null);
  const audioLastPositionRef = useRef<number | null>(null);
  const audioListenedSecondsRef = useRef(0);
  const audioViewCountedRef = useRef(false);
  const [storyViewCounts, setStoryViewCounts] = useState<Record<string, number>>({});
  const { stories, loadingStories, fetchStories, series } = useStories();

  const genres = [
    'All',
    'Fantasy',
    'Romance',
    'Crime',
    'Thriller',
    'Horror',
    'Mystery',
    'Action',
    'Drama',
    'Sci-Fi',
    'Comedy'
  ];

  const showMessage = (
    title: string,
    message: string,
    isSuccess = false
  ) => {
    setModalConfig({ isOpen: true, title, message, isSuccess });
  };

  const fetchAdRewardStatus = async (): Promise<number | null> => {
    try {
      const { data, error } = await supabase.rpc('get_ad_reward_status');

      if (error) throw error;

      const count = Math.max(0, Math.min(5, Number(data) || 0));

      setAdsWatched(count);

      if (count >= 5) {
        setAdMessage(
          '✨ Daily limit reached! (5/5 ads watched). Come back tomorrow.'
        );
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

  const fetchUserWallet = async (userId: string) => {
    try {
      const [walletRes, unlockedRes] = await Promise.all([
        supabase
          .from('app_users')
          .select('coins')
          .eq('id', userId)
          .maybeSingle(),

        supabase
          .from('unlocked_episodes')
          .select('episode_id')
          .eq('user_id', userId),
      ]);

      if (walletRes.data) {
        setCoins(walletRes.data.coins ?? 30);
      }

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

  const waitForSsvReward = async (
    previousCount: number,
    previousCoins: number,
    userId: string
  ): Promise<boolean> => {
    for (let attempt = 0; attempt < 30; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 2000));

      const [statusResult, walletResult] = await Promise.all([
        supabase.rpc('get_ad_reward_status'),

        supabase
          .from('app_users')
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
            throw new Error(
              'SSV verification is still pending. Please check your wallet shortly.'
            );
          }

          const updatedCount = await fetchAdRewardStatus();

          if (updatedCount !== null && updatedCount >= 5) {
            setAdMessage(
              '🔥 Daily quota completed! You earned 30 coins today.'
            );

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
        setAdMessage(
          '⏳ Verification pending. Please check your wallet shortly.'
        );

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

  const loadStoryViewCounts = async () => {
    try {
      const { data, error } = await supabase.rpc('get_story_series_view_counts');
      if (error) throw error;
      const counts = Object.fromEntries(
        (data || []).map((row: { series_id: string; view_count: number | string }) => [
          String(row.series_id),
          Number(row.view_count) || 0,
        ])
      );
      setStoryViewCounts(counts);
    } catch (error) {
      console.error('Story listening counts loading error:', error);
    }
  };

  const recordStorySeriesView = async (seriesId: string) => {
    if (!seriesId) return;
    try {
      const storageKey = 'storyvoid_story_viewer_key';
      let viewerKey = localStorage.getItem(storageKey);
      if (!viewerKey) {
        viewerKey = typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `viewer-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        localStorage.setItem(storageKey, viewerKey);
      }
      const { data, error } = await supabase.rpc('record_story_series_view', {
        p_series_id: seriesId,
        p_viewer_key: viewerKey,
      });
      if (error) throw error;
      if (data !== null && data !== undefined) {
        setStoryViewCounts(previous => ({
          ...previous,
          [seriesId]: Number(data) || (previous[seriesId] || 0),
        }));
      }
    } catch (error) {
      console.error('Story listening view tracking error:', error);
    }
  };

  const handleStoryAudioTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio || audio.paused || audio.seeking || audioViewCountedRef.current) return;

    const currentPosition = audio.currentTime;
    const previousPosition = audioLastPositionRef.current;
    audioLastPositionRef.current = currentPosition;

    if (previousPosition === null) return;
    const elapsed = currentPosition - previousPosition;

    // Ignore seeks and large buffering jumps; only accumulate normal playback progress.
    if (elapsed > 0 && elapsed <= 3) {
      audioListenedSecondsRef.current += elapsed;
    }

    if (audioListenedSecondsRef.current >= 10) {
      audioViewCountedRef.current = true;
      const episode = currentPlayingEpisode;
      const story = series.find((item: any) =>
        item.series_id && String(item.series_id) === String(episode?.series_id)
      ) || series.find((item: any) =>
        item.episodes?.some((entry: any) => String(entry.id) === String(episode?.id))
      );
      const seriesId = episode?.series_id || story?.series_id;
      if (seriesId) void recordStorySeriesView(String(seriesId));
    }
  };

  // AUTH INITIALIZATION
  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 2500);

    fetchStories();
    loadStoryViewCounts();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_, session) => {
        setTimeout(() => applyAuthUser(session?.user || null), 0);
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      applyAuthUser(session?.user || null);
      setAuthReady(true);
    });

    return () => {
      clearTimeout(timer);
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Central Android hardware Back handling. Child screens get first chance to close their own detail/player.
  useEffect(() => {
    const handleBack = () => {
      if (isCoinStoreOpen) {
        setIsCoinStoreOpen(false);
        return;
      }
      if (modalConfig.isOpen) {
        setModalConfig(prev => ({ ...prev, isOpen: false }));
        return;
      }
      if (showLaunchPromos) {
        setShowLaunchPromos(false);
        return;
      }

      const backEvent = new CustomEvent('storyvoid:back', { cancelable: true });
      window.dispatchEvent(backEvent);
      if (backEvent.defaultPrevented) return;

      if (activeTab !== 'home') {
        setActiveTab('home');
        setSelectedStoryTitle('');
        return;
      }
      if (window.confirm('STORYVOID se bahar nikalna hai?')) {
        void CapacitorApp.exitApp();
      }
    };

    const listener = CapacitorApp.addListener('backButton', handleBack);
    // Browser/keyboard fallback for web builds and desktop testing.
    const keyHandler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') handleBack();
    };
    window.addEventListener('keydown', keyHandler);
    return () => {
      void listener.then(handle => handle.remove());
      window.removeEventListener('keydown', keyHandler);
    };
  }, [activeTab, isCoinStoreOpen, modalConfig.isOpen, showLaunchPromos]);

  // SHOW PROMOTIONS ONCE AFTER SPLASH
  useEffect(() => {
    if (
      !showSplash &&
      authReady &&
      !launchPromoShownRef.current
    ) {
      launchPromoShownRef.current = true;
      setShowLaunchPromos(true);
    }
  }, [showSplash, authReady]);

  // LOGIN
  const handleLogin = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (session?.user) {
      await applyAuthUser(session.user);
      showMessage('Welcome', 'Logged in successfully!', true);
    }
  };

  // LOGOUT
  const handleLogout = async () => {
    await supabase.auth.signOut();
    await applyAuthUser(null);
    setActiveTab('home');
  };

  // EPISODE UNLOCK SYSTEM
  const handleUnlockEpisode = async (
    episodeId: string,
    price: number
  ): Promise<boolean> => {
    if (!isLoggedIn) {
      showMessage('Login Required', 'Please login to unlock episodes.');
      return false;
    }

    if (unlockedEpisodes[episodeId]) return true;

    try {
      const { data, error } = await supabase.rpc(
        'unlock_episode_with_coins',
        {
          p_episode_id: episodeId,
        }
      );

      if (error) throw error;

      const res = Array.isArray(data) ? data[0] : data;

      if (res?.balance !== undefined) {
        setCoins(Number(res.balance));
      }

      if (
        res?.message === 'unlocked' ||
        res?.message === 'already_unlocked'
      ) {
        setUnlockedEpisodes(prev => ({
          ...prev,
          [episodeId]: true,
        }));

        if (res.message === 'unlocked') {
          showMessage(
            'Unlocked!',
            `Episode unlocked for ${price} coins.`,
            true
          );
        }

        return true;
      }

      showMessage('Failed', res?.message || 'Could not unlock episode.');
      return false;

    } catch (err: any) {
      showMessage('Error', err.message || 'Something went wrong.');
      return false;
    }
  };

  // AUDIO PLAYBACK
  const playAudio = (episode: any) => {
    if (!episode?.audio_url) return;

    audioLastPositionRef.current = 0;
    audioListenedSecondsRef.current = 0;
    audioViewCountedRef.current = false;
    setCurrentPlayingEpisode(episode);
    setIsPlaying(true);

    if (audioRef.current) {
      audioRef.current.src = episode.audio_url;
      audioRef.current.play().catch(() => setIsPlaying(false));
    }

    try {
      const historyKey = `storyvoid_history_${(
        userEmail || 'guest'
      ).toLowerCase()}`;

      const saved = localStorage.getItem(historyKey);

      let history = saved ? JSON.parse(saved) : [];

      history = history.filter((item: any) => item.id !== episode.id);
      history.unshift(episode);

      history = history.slice(0, 10);

      localStorage.setItem(historyKey, JSON.stringify(history));

    } catch (err) {
      console.error('History save error:', err);
    }
  };

  // EPISODE ACTION
  const handleEpisodeAction = async (
    episode: any,
    playlist: any[] = []
  ) => {
    const price = Number(episode.coin_price || 0);

    if (price > 0 && !unlockedEpisodes[episode.id]) {
      const unlocked = await handleUnlockEpisode(episode.id, price);
      if (!unlocked) return;
    }

    // Same episode dobara tap hua to pause/play ke bajaye main player kholo
    if (
      currentPlayingEpisode?.id === episode.id &&
      audioRef.current
    ) {
      setOpenPlayerSignal(prev => prev + 1);
      return;
    }

    const list = playlist.length > 0 ? playlist : [episode];

    setCurrentPlaylist(list);

    const foundIndex = list.findIndex(i => i.id === episode.id);

    setCurrentIndex(foundIndex >= 0 ? foundIndex : 0);

    playAudio(episode);
  };

  // PLAY PAUSE
  const togglePlayPause = () => {
    if (!audioRef.current) return;

    if (audioRef.current.paused) {
      audioRef.current.play();
      setIsPlaying(true);
    } else {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  };

  // NEXT EPISODE
  const playNext = () => {
    if (currentIndex < currentPlaylist.length - 1) {
      const nextEp = currentPlaylist[currentIndex + 1];

      setCurrentIndex(currentIndex + 1);

      handleEpisodeAction(nextEp, currentPlaylist);
    }
  };

  // PREVIOUS EPISODE
  const playPrev = () => {
    if (currentIndex > 0) {
      const prevEp = currentPlaylist[currentIndex - 1];

      setCurrentIndex(currentIndex - 1);

      handleEpisodeAction(prevEp, currentPlaylist);
    }
  };

  if (showSplash) return <SplashScreen />;

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0e0c12] flex items-center justify-center text-white">
        Loading STORYVOID...
      </div>
    );
  }

  // GUEST LOGIN SCREEN
  if (!isLoggedIn) {
    return (
      <>
        <AuthScreen onLogin={handleLogin} />

        {showLaunchPromos && (
          <LaunchPromoModal
            onClose={() => setShowLaunchPromos(false)}
          />
        )}
      </>
    );
  }

  const currentSelectedStory = series.find(
    (s: any) => s.title === selectedStoryTitle
  );

  // HOME TAB PROPS
  const homeProps = {
    genres,
    selectedGenreFilter,

    onGenreChange: (g: string) => {
      setSelectedGenreFilter(g);
      setSelectedStoryTitle('');
    },

    selectedStory: currentSelectedStory,

    onBackToStories: () => setSelectedStoryTitle(''),

    onEpisodeClick: (ep: any, list: any[]) =>
      handleEpisodeAction(ep, list),

    unlockedEpisodes,

    bannerImage: series[0]?.poster_url || '',

    bannerTitle: series[0]?.title || 'Discover Amazing Stories',

    bannerDescription:
      series[0]?.description || 'Listen to amazing stories on STORYVOID',

    onPlayFeatured: () => {
      if (series[0]) {
        setSelectedStoryTitle(series[0].title);
      }
    },

    onWatchAd: handleWatchAdClick,
    adsWatched,
    adMessage,
    isClaimingReward,

    allStories: series,
    storyViewCounts,

    filteredStories:
      selectedGenreFilter === 'All'
        ? series
        : series.filter(
            (s: any) =>
              s.genre?.toLowerCase() ===
              selectedGenreFilter.toLowerCase()
          ),

    loadingStories,
    onRefresh: fetchStories,

    onSelectStory: (title: string) =>
      setSelectedStoryTitle(title),

    currentPlayingEpisode,
    isPlaying,
    userEmail,
  };

  return (
    <div className="min-h-screen bg-[#0e0c12] text-white pb-24">

      <AppHeader
        coins={coins}
        onOpenCoinStore={() => setIsCoinStoreOpen(true)}
        onOpenProfile={() => setActiveTab('profile')}
      />

      <audio
        ref={audioRef}
        onEnded={() => {
          if (currentIndex < currentPlaylist.length - 1) {
            playNext();
          } else {
            setIsPlaying(false);
          }
        }}
        onTimeUpdate={handleStoryAudioTimeUpdate}
        onSeeking={() => {
          audioLastPositionRef.current = audioRef.current?.currentTime ?? null;
        }}
        onPlay={() => {
          const position = audioRef.current?.currentTime ?? 0;
          // Replaying a completed track starts a fresh listening session.
          if (position <= 0.5 && audioViewCountedRef.current) {
            audioListenedSecondsRef.current = 0;
            audioViewCountedRef.current = false;
          }
          audioLastPositionRef.current = position;
          setIsPlaying(true);
        }}
        onPause={() => {
          audioLastPositionRef.current = null;
          setIsPlaying(false);
        }}
      />

      <main className="px-3 pt-3">
        <AppTabContent
          activeTab={activeTab}
          isAdmin={isAdmin}
          homeProps={homeProps}
          stories={stories}
          series={series}
          onEpisodeClick={(ep: any, playlist: any[]) =>
            handleEpisodeAction(ep, playlist)
          }
          onTabChange={setActiveTab}
          userEmail={userEmail}
          userId={currentUserId}
          coins={coins}
          onCoinsChanged={(balance: number) =>
            setCoins(balance)
          }
          onLogout={handleLogout}
          onOpenCoinStore={() => setIsCoinStoreOpen(true)}
          fetchStories={fetchStories}
          showSuccessMessage={(msg: string) =>
            showMessage('Success', msg, true)
          }
          onWatchAd={handleWatchAdClick}
          adsWatched={adsWatched}
          adMessage={adMessage}
          isClaimingReward={isClaimingReward}
        />
      </main>

      {currentPlayingEpisode && (
        <AudioPlayer
          currentPlayingEpisode={currentPlayingEpisode}
          isPlaying={isPlaying}
          togglePlayPause={togglePlayPause}
          playNext={playNext}
          playPrev={playPrev}
          audioRef={audioRef}
          activeTab={activeTab}
          openPlayerSignal={openPlayerSignal}
        />
      )}

      <BottomNavigation
        activeTab={activeTab}
        isAdmin={isAdmin}
        onTabChange={(tab: any) => setActiveTab(tab)}
      />

      {isCoinStoreOpen && (
        <CoinStoreModal
          isOpen={isCoinStoreOpen}
          onClose={() => setIsCoinStoreOpen(false)}
          onBuyCoins={() => {}}
        />
      )}

      {modalConfig.isOpen && (
        <NotificationModal
          {...modalConfig}
          onClose={() =>
            setModalConfig(prev => ({
              ...prev,
              isOpen: false,
            }))
          }
        />
      )}

      {showLaunchPromos && (
        <LaunchPromoModal
          onClose={() => setShowLaunchPromos(false)}
        />
      )}

    </div>
  );
}
