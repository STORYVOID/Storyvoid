
import React, { useState } from 'react';

import { AddEpisodeTab } from './components/admin/AddEpisodeTab';
import { NewStoryTab } from './components/admin/NewStoryTab';
import { VideoManagementTab } from './components/admin/VideoManagementTab';
import { BooksManagementTab } from './components/admin/BooksManagementTab';
import { AdminUsersTab } from './components/AdminUsersTab';
import { AdminManageTab } from './components/AdminManageTab';
import { AdminLaunchAdsTab } from './components/AdminLaunchAdsTab';
import { useFeaturedBanner } from './hooks/useFeaturedBanner';

interface AdminPanelProps {
  stories: any[];
  fetchStories: () => void;
  setSuccessMessage: (msg: string) => void;
}

type AdminTab =
  | 'episode'
  | 'story'
  | 'video'
  | 'reads'
  | 'banner'
  | 'promo'
  | 'launch'
  | 'users'
  | 'manage';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  stories,
  fetchStories,
  setSuccessMessage,
}) => {
  const [activeAdminTab, setActiveAdminTab] =
    useState<AdminTab>('episode');

  const {
    storyTitle,
    imageUrl,
    isEnabled,
    loading: bannerLoading,
    saveBanner,
  } = useFeaturedBanner();

  const [featuredTitle, setFeaturedTitle] = useState('');
  const [customBannerImg, setCustomBannerImg] = useState('');
  const [isFeaturedEnabled, setIsFeaturedEnabled] = useState(true);
  const [bannerInitialized, setBannerInitialized] = useState(false);
  const [isSavingBanner, setIsSavingBanner] = useState(false);

  React.useEffect(() => {
    if (!bannerLoading && !bannerInitialized) {
      setFeaturedTitle(storyTitle);
      setCustomBannerImg(imageUrl);
      setIsFeaturedEnabled(isEnabled);
      setBannerInitialized(true);
    }
  }, [
    bannerLoading,
    bannerInitialized,
    storyTitle,
    imageUrl,
    isEnabled,
  ]);

  const [promoTitle, setPromoTitle] = useState(
    localStorage.getItem('storyvoid_promo_title') || ''
  );

  const [promoMediaUrl, setPromoMediaUrl] = useState(
    localStorage.getItem('storyvoid_promo_media') || ''
  );

  const [promoLink, setPromoLink] = useState(
    localStorage.getItem('storyvoid_promo_link') || ''
  );

  const [isPromoEnabled, setIsPromoEnabled] = useState(
    localStorage.getItem('storyvoid_promo_enabled') !== 'false'
  );

  const uniqueSeriesNames = Array.from(
    new Set(stories.map((story) => story.title))
  );

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isSavingBanner) return;

    try {
      setIsSavingBanner(true);

      await saveBanner(
        featuredTitle,
        customBannerImg,
        isFeaturedEnabled
      );

      setSuccessMessage('Featured banner updated for all users!');
    } catch (error: any) {
      console.error('Featured banner save error:', error);
      setSuccessMessage(
        `Banner save failed: ${error?.message || 'Please try again.'}`
      );
    } finally {
      setIsSavingBanner(false);
    }
  };

  const handleSavePromoBanner = (e: React.FormEvent) => {
    e.preventDefault();

    localStorage.setItem('storyvoid_promo_title', promoTitle);
    localStorage.setItem('storyvoid_promo_media', promoMediaUrl);
    localStorage.setItem('storyvoid_promo_link', promoLink);
    localStorage.setItem(
      'storyvoid_promo_enabled',
      String(isPromoEnabled)
    );

    setSuccessMessage('Promotional banner updated successfully!');
  };

  const tabClass = (tab: AdminTab) =>
    `py-2 px-3 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
      activeAdminTab === tab
        ? 'bg-orange-500 text-white shadow-md'
        : 'bg-[#16131c] text-gray-400 border border-gray-800'
    }`;

  return (
    <div className="space-y-4 max-w-xl mx-auto px-3 pb-12">
      <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 text-center shadow-lg">
        <h2 className="text-sm font-black text-orange-500 uppercase tracking-wider">
          🛠️ STORYVOID ADMIN COMMAND CENTER
        </h2>
        <p className="text-[10px] text-gray-400 mt-0.5">
          Manage your audio series, video series, books, featured banners & users
        </p>
      </div>

      <div className="flex overflow-x-auto space-x-2 pb-1 scrollbar-none">
        <button onClick={() => setActiveAdminTab('episode')} className={tabClass('episode')}>
          + Episode
        </button>
        <button onClick={() => setActiveAdminTab('story')} className={tabClass('story')}>
          + New Story
        </button>
        <button onClick={() => setActiveAdminTab('video')} className={tabClass('video')}>
          🎬 Video
        </button>
        <button onClick={() => setActiveAdminTab('reads')} className={tabClass('reads')}>
          📚 Books
        </button>
        <button onClick={() => setActiveAdminTab('banner')} className={tabClass('banner')}>
          ⭐ Banner
        </button>
        <button onClick={() => setActiveAdminTab('promo')} className={tabClass('promo')}>
          📢 Promo Ads
        </button>
        <button onClick={() => setActiveAdminTab('launch')} className={tabClass('launch')}>
          🚀 Launch Ads
        </button>
        <button onClick={() => setActiveAdminTab('users')} className={tabClass('users')}>
          👥 Users
        </button>
        <button onClick={() => setActiveAdminTab('manage')} className={tabClass('manage')}>
          ⚙️ Manage
        </button>
      </div>

      {activeAdminTab === 'episode' && (
        <AddEpisodeTab
          stories={stories}
          fetchStories={fetchStories}
          setSuccessMessage={setSuccessMessage}
        />
      )}

      {activeAdminTab === 'story' && (
        <NewStoryTab
          fetchStories={fetchStories}
          setSuccessMessage={setSuccessMessage}
        />
      )}

      {activeAdminTab === 'video' && <VideoManagementTab />}

      {activeAdminTab === 'reads' && <BooksManagementTab />}

      {activeAdminTab === 'banner' && (
        <form
          onSubmit={handleSaveBanner}
          className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 space-y-3 shadow-lg"
        >
          <div className="flex justify-between items-center">
            <h3 className="text-xs font-bold text-orange-400 uppercase tracking-wide">
              ⭐ Set Home Featured / Trending Banner
            </h3>

            <label className="flex items-center cursor-pointer gap-2">
              <span className="text-[10px] text-gray-300 font-bold">
                {isFeaturedEnabled ? '🟢 ON' : '🔴 OFF'}
              </span>
              <input
                type="checkbox"
                checked={isFeaturedEnabled}
                onChange={(e) => setIsFeaturedEnabled(e.target.checked)}
                className="w-4 h-4 accent-orange-500 cursor-pointer"
              />
            </label>
          </div>

          {bannerLoading ? (
            <p className="text-xs text-gray-400">Loading banner settings...</p>
          ) : (
            <>
              <div>
                <label className="text-[10px] text-gray-400">
                  Select Featured Story
                </label>
                <select
                  value={featuredTitle}
                  onChange={(e) => setFeaturedTitle(e.target.value)}
                  className="w-full bg-[#121017] border border-gray-800 rounded-xl p-2.5 text-xs text-white outline-none mt-1"
                >
                  <option value="">-- Choose Series --</option>
                  {uniqueSeriesNames.map((name, idx) => (
                    <option key={idx} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] text-gray-400">
                  Custom Banner Image URL (Optional)
                </label>
                <input
                  type="text"
                  placeholder="https://..."
                  value={customBannerImg}
                  onChange={(e) => setCustomBannerImg(e.target.value)}
                  className="w-full bg-[#121017] border border-gray-800 rounded-xl p-2.5 text-xs text-white outline-none mt-1"
                />
              </div>

              <button
                type="submit"
                disabled={isSavingBanner}
                className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white font-bold py-2.5 rounded-xl text-xs shadow-lg cursor-pointer transition-all"
              >
                {isSavingBanner ? 'Saving...' : '✨ Save Featured Banner'}
              </button>
            </>
          )}
        </form>
      )}

      {activeAdminTab === 'promo' && (
        <form
          onSubmit={handleSavePromoBanner}
          className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 space-y-3 shadow-lg"
        >
          <div className="flex justify-between items-center">
            <h3 className="text-xs font-bold text-orange-400 uppercase">
              📢 Promotional Banner
            </h3>

            <label className="flex items-center gap-2 cursor-pointer">
              <span className="text-[10px] text-gray-300 font-bold">
                {isPromoEnabled ? '🟢 ON' : '🔴 OFF'}
              </span>
              <input
                type="checkbox"
                checked={isPromoEnabled}
                onChange={(e) => setIsPromoEnabled(e.target.checked)}
                className="w-4 h-4 accent-orange-500"
              />
            </label>
          </div>

          <input
            type="text"
            placeholder="Promotion title"
            value={promoTitle}
            onChange={(e) => setPromoTitle(e.target.value)}
            className="w-full bg-[#121017] border border-gray-800 rounded-xl p-2.5 text-xs text-white outline-none"
          />

          <input
            type="text"
            placeholder="Poster / image URL"
            value={promoMediaUrl}
            onChange={(e) => setPromoMediaUrl(e.target.value)}
            className="w-full bg-[#121017] border border-gray-800 rounded-xl p-2.5 text-xs text-white outline-none"
          />

          <input
            type="text"
            placeholder="Destination link (optional)"
            value={promoLink}
            onChange={(e) => setPromoLink(e.target.value)}
            className="w-full bg-[#121017] border border-gray-800 rounded-xl p-2.5 text-xs text-white outline-none"
          />

          <button
            type="submit"
            className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-2.5 rounded-xl text-xs"
          >
            Save Promotional Banner
          </button>
        </form>
      )}

      {activeAdminTab === 'launch' && <AdminLaunchAdsTab />}

      {activeAdminTab === 'users' && <AdminUsersTab />}

      {activeAdminTab === 'manage' && (
        <AdminManageTab
          stories={stories}
          fetchStories={fetchStories}
          setSuccessMessage={setSuccessMessage}
        />
      )}
    </div>
  );
};

export default AdminPanel;
