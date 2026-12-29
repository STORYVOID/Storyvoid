import React, { useState } from 'react';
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

  switch (activeTab) {
    case 'home':
      return <HomeTab {...homeProps} />;

    case 'video':
      return <VideoTab userEmail={userEmail} initialSeriesId={selectedVideoSeriesId} />;

    case 'reads':
      return (
        <ReadsView
          userId={userId}
          coins={coins}
          onCoinsChanged={onCoinsChanged}
          onOpenCoinStore={onOpenCoinStore}
          isAdmin={isAdmin}
          initialBookId={selectedBookId}
        />
      );

    case 'search':
      return (
        <SearchView
          stories={stories}
          series={series}
          onEpisodeClick={onEpisodeClick}
          onSelectStory={(title) => {
            onTabChange('home');
            homeProps.onSelectStory(title);
          }}
          onOpenTab={onTabChange}
          onSelectVideoSeries={(id) => { setSelectedVideoSeriesId(id); onTabChange('video'); }}
          onSelectBook={(id) => { setSelectedBookId(id); onTabChange('reads'); }}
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
