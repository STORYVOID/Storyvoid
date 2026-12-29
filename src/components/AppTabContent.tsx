import React, { useEffect, useState } from 'react';
import { HomeTab } from './HomeTab';
import { SearchView } from './SearchView';
import { VideoTab } from './VideoTab';
import { ReadsView } from './ReadsView';
import { LibraryView } from './LibraryView';
import { ProfileView } from './ProfileView';
import { AdminPanel } from '../AdminPanel';

interface AppTabContentProps {
  activeTab: 'home' | 'search' | 'video' | 'reads' | 'library' | 'profile' | 'admin';
  isAdmin: boolean;
  homeProps: any;
  stories: any[];
  series?: any[];
  onEpisodeClick: (ep: any, playlist: any[]) => void;
  onTabChange: (tab: 'home' | 'search' | 'video' | 'reads' | 'library' | 'profile' | 'admin') => void;
  userEmail: string;
  userId: string;
  coins: number;
  onCoinsChanged: (balance: number) => void;
  onLogout: () => void;
  onOpenCoinStore: () => void;
  fetchStories: () => void;
  showSuccessMessage: (msg: string) => void;
  onWatchAd?: () => void;
  adsWatched?: number;
  adMessage?: string;
  isClaimingReward?: boolean;
}

export const AppTabContent: React.FC<AppTabContentProps> = ({
  activeTab,
  isAdmin,
  homeProps,
  stories,
  series,
  onEpisodeClick,
  onTabChange,
  userEmail,
  userId,
  coins,
  onCoinsChanged,
  onLogout,
  onOpenCoinStore,
  fetchStories,
  showSuccessMessage,
  onWatchAd,
  adsWatched,
  adMessage,
  isClaimingReward,
}) => {
  const [selectedVideoSeriesId, setSelectedVideoSeriesId] = useState<string | null>(null);
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [openedFromSearch, setOpenedFromSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // A series opened from Search is a one-time navigation target. Clear it when leaving Video so the normal Video tab never reopens stale detail.
  useEffect(() => {
    if (activeTab !== 'video' && activeTab !== 'search') {
      setSelectedVideoSeriesId(null);
    }
    if (activeTab !== 'reads' && activeTab !== 'search') {
      setSelectedBookId(null);
    }
    // Keep the Search origin while a Search-opened detail is shown in Home, Video or Reads.
    // The detail screen needs this flag to route its Back action to Search.
    if (activeTab !== 'home' && activeTab !== 'search' && activeTab !== 'video' && activeTab !== 'reads') {
      setOpenedFromSearch(false);
    }
  }, [activeTab]);
  const returnToSearch = () => {
    // Clear the Home story detail as well, so the regular Home tab opens at its listing.
    homeProps.onBackToStories?.();
    // These IDs are only for opening a detail directly from Search.
    // Clear them on return so tapping Video/Reads again opens the normal listing.
    setSelectedVideoSeriesId(null);
    setSelectedBookId(null);
    setOpenedFromSearch(false);
    onTabChange('search');
  };

  switch (activeTab) {
    case 'home':
      return <HomeTab {...homeProps} onBackToStories={() => {
        if (openedFromSearch) returnToSearch();
        else homeProps.onBackToStories();
      }} />;

    case 'video':
      return <VideoTab userEmail={userEmail} initialSeriesId={selectedVideoSeriesId} onBackToSearch={openedFromSearch ? returnToSearch : undefined} />;

    case 'reads':
      return (
        <ReadsView
          userId={userId}
          coins={coins}
          onCoinsChanged={onCoinsChanged}
          onOpenCoinStore={onOpenCoinStore}
          isAdmin={isAdmin}
          initialBookId={selectedBookId}
          onBackToSearch={openedFromSearch ? returnToSearch : undefined}
        />
      );

    case 'search':
      return (
        <SearchView
          stories={stories}
          series={series}
          onEpisodeClick={onEpisodeClick}
          onSelectStory={(title) => {
            setOpenedFromSearch(true);
            onTabChange('home');
            homeProps.onSelectStory(title);
          }}
          onSelectVideoSeries={(id) => { setOpenedFromSearch(true); setSelectedVideoSeriesId(id); onTabChange('video'); }}
          onSelectBook={(id) => { setOpenedFromSearch(true); setSelectedBookId(id); onTabChange('reads'); }}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
        />
      );

    case 'library':
      return (
        <LibraryView
          series={series}
          onSelectStory={(title) => homeProps.onSelectStory(title)}
          onEpisodeClick={onEpisodeClick}
          onOpenTab={onTabChange}
          userEmail={userEmail}
        />
      );

    case 'profile':
      return (
        <ProfileView
          userEmail={userEmail}
          isAdmin={isAdmin}
          coins={coins}
          onLogout={onLogout}
          onOpenCoinStore={onOpenCoinStore}
          onWatchAd={onWatchAd || homeProps.onWatchAd}
          adsWatched={adsWatched}
          adMessage={adMessage}
          isClaimingReward={isClaimingReward}
        />
      );

    case 'admin':
      return isAdmin ? (
        <AdminPanel
          stories={stories}
          fetchStories={fetchStories}
          setSuccessMessage={showSuccessMessage}
        />
      ) : (
        <div className="p-8 text-center text-red-500">
          Access Denied
        </div>
      );

    default:
      return <HomeTab {...homeProps} />;
  }
};
