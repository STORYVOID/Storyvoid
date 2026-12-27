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

type AdminSection = 'home' | 'story' | 'reads' | 'video' |
  'banner' | 'promo' | 'launch' | 'users' | 'manage';

type StoryAction = 'new' | 'episode' | 'manage';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  stories,
  fetchStories,
  setSuccessMessage,
}) => {
  const [activeSection, setActiveSection] =
    useState<AdminSection>('home');

  const [storyAction, setStoryAction] =
    useState<StoryAction>('new');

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
    new Set(stories.map(story => story.title))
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

  const goHome = () => setActiveSection('home');

  const openStory = (action: StoryAction) => {
    setStoryAction(action);
    setActiveSection('story');
  };

  const cardClass =
    'w-full bg-[#16131c] border border-gray-800 rounded-2xl p-5 text-left flex items-center gap-4 hover:border-orange-500/60 transition-all';

  const actionClass = (active: boolean) =>
    `w-full rounded-xl p-4 text-left border transition-all ${
      active
        ? 'bg-orange-500/15 border-orange-500 text-white'
        : 'bg-[#121017] border-gray-800 text-gray-300'
    }`;

  const renderBackButton = () => (
    <button
      type="button"
      onClick={goHome}
      className="text-xs font-bold text-orange-400"
    >
      ← Back to Admin Home
    </button>
  );
    return (
    <div className="space-y-4 max-w-xl mx-auto px-3 pb-12">

      {/* ADMIN HEADER */}
      <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 text-center shadow-lg">
        <h2 className="text-sm font-black text-orange-500 uppercase tracking-wider">
          🛠️ STORYVOID ADMIN
        </h2>
        <p className="text-[10px] text-gray-400 mt-1">
          Content Management Center
        </p>
      </div>

      {/* MAIN HOME */}
      {activeSection === 'home' && (
        <>
          <div>
            <h3 className="text-xs font-black text-gray-300 uppercase mb-3">
              Manage Your Content
            </h3>

            <div className="space-y-3">

              <button
                type="button"
                onClick={() => openStory('new')}
                className={cardClass}
              >
                <div className="w-12 h-12 rounded-xl bg-orange-500/15 flex items-center justify-center text-2xl">
                  🎧
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-black text-white">
                    STORY
                  </h3>
                  <p className="text-[10px] text-gray-400 mt-1">
                    Create stories, upload episodes and manage audio
                  </p>
                </div>
                <span className="text-orange-400 text-xl">›</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('reads')}
                className={cardClass}
              >
                <div className="w-12 h-12 rounded-xl bg-orange-500/15 flex items-center justify-center text-2xl">
                  📚
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-black text-white">
                    READS
                  </h3>
                  <p className="text-[10px] text-gray-400 mt-1">
                    Create books, upload chapters and manage reads
                  </p>
                </div>
                <span className="text-orange-400 text-xl">›</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('video')}
                className={cardClass}
              >
                <div className="w-12 h-12 rounded-xl bg-orange-500/15 flex items-center justify-center text-2xl">
                  🎬
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-black text-white">
                    VIDEO
                  </h3>
                  <p className="text-[10px] text-gray-400 mt-1">
                    Create video series, upload episodes and manage videos
                  </p>
                </div>
                <span className="text-orange-400 text-xl">›</span>
              </button>

            </div>
          </div>

          <div className="pt-3 border-t border-gray-800">
            <h3 className="text-xs font-black text-gray-400 uppercase mb-3">
              Other Admin Tools
            </h3>

            <div className="grid grid-cols-2 gap-2">

              <button
                type="button"
                onClick={() => setActiveSection('banner')}
                className="bg-[#16131c] border border-gray-800 rounded-xl p-3 text-left"
              >
                <span className="text-lg">⭐</span>
                <p className="text-xs font-bold text-white mt-1">
                  Banner
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('promo')}
                className="bg-[#16131c] border border-gray-800 rounded-xl p-3 text-left"
              >
                <span className="text-lg">📢</span>
                <p className="text-xs font-bold text-white mt-1">
                  Promo Ads
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('launch')}
                className="bg-[#16131c] border border-gray-800 rounded-xl p-3 text-left"
              >
                <span className="text-lg">🚀</span>
                <p className="text-xs font-bold text-white mt-1">
                  Launch Ads
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('users')}
                className="bg-[#16131c] border border-gray-800 rounded-xl p-3 text-left"
              >
                <span className="text-lg">👥</span>
                <p className="text-xs font-bold text-white mt-1">
                  Users
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('manage')}
                className="bg-[#16131c] border border-gray-800 rounded-xl p-3 text-left col-span-2"
              >
                <span className="text-lg">⚙️</span>
                <p className="text-xs font-bold text-white mt-1">
                  Other Manage Settings
                </p>
              </button>

            </div>
          </div>
        </>
      )}

      {/* STORY SECTION */}
      {activeSection === 'story' && (
        <div className="space-y-4">
          {renderBackButton()}

          <div className="bg-[#16131c] border border-gray-800 rounded-2xl p-4">
            <h3 className="text-sm font-black text-orange-400">
              🎧 STORY MANAGEMENT
            </h3>
            <p className="text-[10px] text-gray-400 mt-1">
              All story options in one place
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setStoryAction('new')}
              className={actionClass(storyAction === 'new')}
            >
              <div className="text-xl mb-2">➕</div>
              <p className="text-[10px] font-bold">New Story</p>
            </button>

            <button
              type="button"
              onClick={() => setStoryAction('episode')}
              className={actionClass(storyAction === 'episode')}
            >
              <div className="text-xl mb-2">🎵</div>
              <p className="text-[10px] font-bold">Upload Episode</p>
            </button>

            <button
              type="button"
              onClick={() => setStoryAction('manage')}
              className={actionClass(storyAction === 'manage')}
            >
              <div className="text-xl mb-2">✏️</div>
              <p className="text-[10px] font-bold">Edit / Manage</p>
            </button>
          </div>

          {storyAction === 'new' && (
            <NewStoryTab
              fetchStories={fetchStories}
              setSuccessMessage={setSuccessMessage}
            />
          )}

          {storyAction === 'episode' && (
            <AddEpisodeTab
              stories={stories}
              fetchStories={fetchStories}
              setSuccessMessage={setSuccessMessage}
            />
          )}

          {storyAction === 'manage' && (
            <AdminManageTab
              stories={stories}
              fetchStories={fetchStories}
              setSuccessMessage={setSuccessMessage}
            />
          )}
        </div>
      )}

      {/* READS SECTION */}
      {activeSection === 'reads' && (
        <div className="space-y-4">
          {renderBackButton()}

          <div className="bg-[#16131c] border border-gray-800 rounded-2xl p-4">
            <h3 className="text-sm font-black text-orange-400">
              📚 READS MANAGEMENT
            </h3>
            <p className="text-[10px] text-gray-400 mt-1">
              Books and chapters
            </p>
          </div>

          <BooksManagementTab />
        </div>
      )}

      {/* VIDEO SECTION */}
      {activeSection === 'video' && (
        <div className="space-y-4">
          {renderBackButton()}

          <div className="bg-[#16131c] border border-gray-800 rounded-2xl p-4">
            <h3 className="text-sm font-black text-orange-400">
              🎬 VIDEO MANAGEMENT
            </h3>
            <p className="text-[10px] text-gray-400 mt-1">
              Video series and episodes
            </p>
          </div>

          <VideoManagementTab />
        </div>
      )}
            {/* FEATURED BANNER */}
      {activeSection === 'banner' && (
        <div className="space-y-4">
          {renderBackButton()}

          <form
            onSubmit={handleSaveBanner}
            className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 space-y-3 shadow-lg"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-xs font-bold text-orange-400">
                ⭐ HOME FEATURED BANNER
              </h3>

              <label className="flex items-center gap-2">
                <span className="text-[10px] text-gray-300">
                  {isFeaturedEnabled ? '🟢 ON' : '🔴 OFF'}
                </span>
                <input
                  type="checkbox"
                  checked={isFeaturedEnabled}
                  onChange={e => setIsFeaturedEnabled(e.target.checked)}
                  className="accent-orange-500"
                />
              </label>
            </div>

            {bannerLoading ? (
              <p className="text-xs text-gray-400">
                Loading banner settings...
              </p>
            ) : (
              <>
                <label className="text-[10px] text-gray-400">
                  Select Featured Story
                </label>

                <select
                  value={featuredTitle}
                  onChange={e => setFeaturedTitle(e.target.value)}
                  className="w-full bg-[#121017] border border-gray-800 rounded-xl p-2.5 text-xs text-white"
                >
                  <option value="">-- Choose Series --</option>
                  {uniqueSeriesNames.map((name, idx) => (
                    <option key={idx} value={name}>
                      {name}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  placeholder="Custom Banner Image URL"
                  value={customBannerImg}
                  onChange={e => setCustomBannerImg(e.target.value)}
                  className="w-full bg-[#121017] border border-gray-800 rounded-xl p-2.5 text-xs text-white"
                />

                <button
                  type="submit"
                  disabled={isSavingBanner}
                  className="w-full bg-orange-500 text-white font-bold py-2.5 rounded-xl text-xs disabled:opacity-60"
                >
                  {isSavingBanner ? 'Saving...' : 'Save Featured Banner'}
                </button>
              </>
            )}
          </form>
        </div>
      )}

      {/* PROMO ADS */}
      {activeSection === 'promo' && (
        <div className="space-y-4">
          {renderBackButton()}

          <form
            onSubmit={handleSavePromoBanner}
            className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 space-y-3"
          >
            <h3 className="text-xs font-bold text-orange-400">
              📢 PROMOTIONAL BANNER
            </h3>

            <label className="flex items-center gap-2 text-xs text-gray-300">
              <input
                type="checkbox"
                checked={isPromoEnabled}
                onChange={e => setIsPromoEnabled(e.target.checked)}
                className="accent-orange-500"
              />
              Promotion Enabled
            </label>

            <input
              type="text"
              placeholder="Promotion title"
              value={promoTitle}
              onChange={e => setPromoTitle(e.target.value)}
              className="w-full bg-[#121017] border border-gray-800 rounded-xl p-2.5 text-xs text-white"
            />

            <input
              type="text"
              placeholder="Poster / image URL"
              value={promoMediaUrl}
              onChange={e => setPromoMediaUrl(e.target.value)}
              className="w-full bg-[#121017] border border-gray-800 rounded-xl p-2.5 text-xs text-white"
            />

            <input
              type="text"
              placeholder="Destination link (optional)"
              value={promoLink}
              onChange={e => setPromoLink(e.target.value)}
              className="w-full bg-[#121017] border border-gray-800 rounded-xl p-2.5 text-xs text-white"
            />

            <button
              type="submit"
              className="w-full bg-orange-500 text-white font-bold py-2.5 rounded-xl text-xs"
            >
              Save Promotional Banner
            </button>
          </form>
        </div>
      )}

      {/* LAUNCH ADS */}
      {activeSection === 'launch' && (
        <div className="space-y-4">
          {renderBackButton()}
          <AdminLaunchAdsTab />
        </div>
      )}

      {/* USERS */}
      {activeSection === 'users' && (
        <div className="space-y-4">
          {renderBackButton()}
          <AdminUsersTab />
        </div>
      )}

      {/* OTHER MANAGE */}
      {activeSection === 'manage' && (
        <div className="space-y-4">
          {renderBackButton()}

          <div className="bg-[#16131c] border border-gray-800 rounded-2xl p-4">
            <h3 className="text-xs font-black text-orange-400">
              ⚙️ OTHER MANAGEMENT
            </h3>
            <p className="text-[10px] text-gray-400 mt-1">
              Existing additional management tools
            </p>
          </div>

          <AdminManageTab
            stories={stories}
            fetchStories={fetchStories}
            setSuccessMessage={setSuccessMessage}
          />
        </div>
      )}

    </div>
  );
};

export default AdminPanel;
