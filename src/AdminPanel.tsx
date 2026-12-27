import React, { useState } from 'react';

import { AddEpisodeTab } from './components/admin/AddEpisodeTab';
import { NewStoryTab } from './components/admin/NewStoryTab';
import { VideoManagementTab } from './components/admin/VideoManagementTab';
import { BooksManagementTab } from './components/admin/BooksManagementTab';
import { AdminUsersTab } from './components/AdminUsersTab';
import { AdminManageTab } from './components/AdminManageTab';
import { AdminLaunchAdsTab } from './components/AdminLaunchAdsTab';
import { useFeaturedBanner } from './hooks/useFeaturedBanner';
import { supabase } from './supabaseClient';

interface AdminPanelProps {
  stories: any[];
  fetchStories: () => void;
  setSuccessMessage: (msg: string) => void;
}

type AdminSection = 'home' | 'story' | 'story-new' | 'story-episode' | 'story-manage' | 'reads' | 'video' | 'ads' | 'users';
type AdsTab = 'banner' | 'promo' | 'launch';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  stories,
  fetchStories,
  setSuccessMessage,
}) => {
  const [activeSection, setActiveSection] =
    useState<AdminSection>('home');

  const [adsTab, setAdsTab] = useState<AdsTab>('banner');

  const {
    storyTitle,
    imageUrl,
    isEnabled,
    loading: bannerLoading,
    saveBanner,
  } = useFeaturedBanner();

  const [featuredTitle, setFeaturedTitle] = useState('');
  const [customBannerImg, setCustomBannerImg] = useState('');
  const [bannerImageFile, setBannerImageFile] = useState<File | null>(null);
  const [promoImageFile, setPromoImageFile] = useState<File | null>(null);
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

      let finalBannerUrl = customBannerImg.trim();
      if (bannerImageFile) {
        if (!bannerImageFile.type.startsWith('image/')) throw new Error('Valid banner image select karo.');
        const ext = bannerImageFile.name.split('.').pop()?.toLowerCase() || 'jpg';
        const path = `admin-banners/featured-${Date.now()}.${ext}`;
        const { error } = await supabase.storage.from('Episode').upload(path, bannerImageFile, { contentType: bannerImageFile.type, upsert: false });
        if (error) throw error;
        finalBannerUrl = supabase.storage.from('Episode').getPublicUrl(path).data.publicUrl;
      }
      await saveBanner(featuredTitle, finalBannerUrl, isFeaturedEnabled);
      setCustomBannerImg(finalBannerUrl);
      setBannerImageFile(null);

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

    const persistPromo = async () => {
      let finalPromoUrl = promoMediaUrl.trim();
      if (promoImageFile) {
        if (!promoImageFile.type.startsWith('image/')) throw new Error('Valid promo image select karo.');
        const ext = promoImageFile.name.split('.').pop()?.toLowerCase() || 'jpg';
        const path = `admin-banners/promo-${Date.now()}.${ext}`;
        const { error } = await supabase.storage.from('Episode').upload(path, promoImageFile, { contentType: promoImageFile.type, upsert: false });
        if (error) throw error;
        finalPromoUrl = supabase.storage.from('Episode').getPublicUrl(path).data.publicUrl;
      }
      localStorage.setItem('storyvoid_promo_title', promoTitle);
      localStorage.setItem('storyvoid_promo_media', finalPromoUrl);
      setPromoMediaUrl(finalPromoUrl);
      setPromoImageFile(null);
    localStorage.setItem('storyvoid_promo_link', promoLink);
    localStorage.setItem(
      'storyvoid_promo_enabled',
      String(isPromoEnabled)
    );

      setSuccessMessage('Promotional banner updated successfully!');
    };
    persistPromo().catch((error: any) => setSuccessMessage(`Promo save failed: ${error?.message || 'Please try again.'}`));
  };

  const goHome = () => setActiveSection('home');
  const goStory = () => setActiveSection('story');

  const renderBackButton = () => (
    <button type="button" onClick={activeSection.startsWith('story-') ? goStory : goHome} className="text-xs font-bold text-orange-400">← Back</button>
  );
    return (
    <div className="space-y-4 max-w-xl mx-auto px-3 pb-12">

      {/* COMPACT ADMIN HEADER */}
      <div className="flex items-center justify-between py-2">
        <h2 className="text-base font-black text-orange-500">STORYVOID</h2>
        {activeSection !== 'home' && <button type="button" onClick={activeSection.startsWith('story-') ? goStory : goHome} className="text-xs text-gray-400">← Back</button>}
      </div>

            {/* MAIN DASHBOARD */}
      {activeSection === 'home' && (
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setActiveSection('story')} className="bg-[#16131c] border border-gray-800 rounded-xl p-4 text-left flex items-center gap-3 hover:border-orange-500/60"><span className="text-2xl">🎧</span><span className="text-sm font-bold text-white">Stories</span></button>
          <button type="button" onClick={() => setActiveSection('reads')} className="bg-[#16131c] border border-gray-800 rounded-xl p-4 text-left flex items-center gap-3 hover:border-orange-500/60"><span className="text-2xl">📚</span><span className="text-sm font-bold text-white">Reads</span></button>
          <button type="button" onClick={() => setActiveSection('video')} className="bg-[#16131c] border border-gray-800 rounded-xl p-4 text-left flex items-center gap-3 hover:border-orange-500/60"><span className="text-2xl">🎬</span><span className="text-sm font-bold text-white">Videos</span></button>
          <button type="button" onClick={() => { setAdsTab('banner'); setActiveSection('ads'); }} className="bg-[#16131c] border border-gray-800 rounded-xl p-4 text-left flex items-center gap-3 hover:border-orange-500/60"><span className="text-2xl">🖼️</span><span className="text-sm font-bold text-white">Banners & Ads</span></button>
          <button type="button" onClick={() => setActiveSection('users')} className="bg-[#16131c] border border-gray-800 rounded-xl p-4 text-left flex items-center gap-3 hover:border-orange-500/60 col-span-2"><span className="text-2xl">👥</span><span className="text-sm font-bold text-white">Users</span></button>
        </div>
      )}

            {/* STORIES HUB */}
      {activeSection === 'story' && (
        <div className="grid grid-cols-1 gap-2">
          <button type="button" onClick={() => setActiveSection('story-new')} className="w-full bg-[#16131c] border border-gray-800 rounded-xl p-4 text-left flex items-center justify-between"><span className="text-sm font-bold text-white">＋ New Story</span><span className="text-orange-400">›</span></button>
          <button type="button" onClick={() => setActiveSection('story-episode')} className="w-full bg-[#16131c] border border-gray-800 rounded-xl p-4 text-left flex items-center justify-between"><span className="text-sm font-bold text-white">＋ Add Episode</span><span className="text-orange-400">›</span></button>
          <button type="button" onClick={() => setActiveSection('story-manage')} className="w-full bg-[#16131c] border border-gray-800 rounded-xl p-4 text-left flex items-center justify-between"><span className="text-sm font-bold text-white">Manage Stories & Episodes</span><span className="text-orange-400">›</span></button>
        </div>
      )}
      {activeSection === 'story-new' && <div className="space-y-3">{renderBackButton()}<NewStoryTab fetchStories={fetchStories} setSuccessMessage={setSuccessMessage} /></div>}
      {activeSection === 'story-episode' && <div className="space-y-3">{renderBackButton()}<AddEpisodeTab stories={stories} fetchStories={fetchStories} setSuccessMessage={setSuccessMessage} /></div>}
      {activeSection === 'story-manage' && <div className="space-y-3">{renderBackButton()}<AdminManageTab stories={stories} fetchStories={fetchStories} setSuccessMessage={setSuccessMessage} /></div>}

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
            {/* ONE BANNERS & ADS LOCATION */}
      {activeSection === 'ads' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {(['banner', 'promo', 'launch'] as AdsTab[]).map(tab => <button key={tab} type="button" onClick={() => setAdsTab(tab)} className={`rounded-lg border px-2 py-3 text-[11px] font-bold capitalize ${adsTab === tab ? 'bg-orange-500 border-orange-500 text-white' : 'bg-[#16131c] border-gray-800 text-gray-400'}`}>{tab === 'banner' ? 'Banner' : tab === 'promo' ? 'Promo' : 'Launch Ads'}</button>)}
          </div>
          {adsTab === 'banner' && <form onSubmit={handleSaveBanner} className="bg-[#16131c] p-4 rounded-xl border border-gray-800 space-y-3">
            <div className="flex justify-between items-center"><h3 className="text-xs font-bold text-orange-400">Featured Banner</h3><label className="flex items-center gap-2 text-[10px] text-gray-300">{isFeaturedEnabled ? 'ON' : 'OFF'}<input type="checkbox" checked={isFeaturedEnabled} onChange={e => setIsFeaturedEnabled(e.target.checked)} className="accent-orange-500" /></label></div>
            {bannerLoading ? <p className="text-xs text-gray-400">Loading...</p> : <>
              <select value={featuredTitle} onChange={e => setFeaturedTitle(e.target.value)} className="w-full bg-[#121017] border border-gray-800 rounded-lg p-3 text-xs text-white"><option value="">Choose story</option>{uniqueSeriesNames.map((name, idx) => <option key={idx} value={name}>{name}</option>)}</select>
              <input type="url" placeholder="Image URL" value={customBannerImg} onChange={e => { setCustomBannerImg(e.target.value); if (e.target.value) setBannerImageFile(null); }} className="w-full bg-[#121017] border border-gray-800 rounded-lg p-3 text-xs text-white" />
              <input type="file" accept="image/*" onChange={e => { setBannerImageFile(e.target.files?.[0] || null); if (e.target.files?.[0]) setCustomBannerImg(''); }} className="w-full text-xs text-gray-300" />
              {bannerImageFile && <p className="text-[10px] text-orange-400">{bannerImageFile.name}</p>}
              <button type="submit" disabled={isSavingBanner} className="w-full bg-orange-500 text-white font-bold py-3 rounded-lg text-xs disabled:opacity-60">{isSavingBanner ? 'Saving...' : 'Save'}</button>
            </>}
          </form>}
          {adsTab === 'promo' && <form onSubmit={handleSavePromoBanner} className="bg-[#16131c] p-4 rounded-xl border border-gray-800 space-y-3">
            <h3 className="text-xs font-bold text-orange-400">Promo Ads</h3>
            <label className="flex items-center gap-2 text-xs text-gray-300"><input type="checkbox" checked={isPromoEnabled} onChange={e => setIsPromoEnabled(e.target.checked)} className="accent-orange-500" /> Enabled</label>
            <input type="text" placeholder="Title" value={promoTitle} onChange={e => setPromoTitle(e.target.value)} className="w-full bg-[#121017] border border-gray-800 rounded-lg p-3 text-xs text-white" />
            <input type="url" placeholder="Image URL" value={promoMediaUrl} onChange={e => { setPromoMediaUrl(e.target.value); if (e.target.value) setPromoImageFile(null); }} className="w-full bg-[#121017] border border-gray-800 rounded-lg p-3 text-xs text-white" />
            <input type="file" accept="image/*" onChange={e => { setPromoImageFile(e.target.files?.[0] || null); if (e.target.files?.[0]) setPromoMediaUrl(''); }} className="w-full text-xs text-gray-300" />
            {promoImageFile && <p className="text-[10px] text-orange-400">{promoImageFile.name}</p>}
            <input type="text" placeholder="Destination link (optional)" value={promoLink} onChange={e => setPromoLink(e.target.value)} className="w-full bg-[#121017] border border-gray-800 rounded-lg p-3 text-xs text-white" />
            <button type="submit" className="w-full bg-orange-500 text-white font-bold py-3 rounded-lg text-xs">Save</button>
          </form>}
          {adsTab === 'launch' && <AdminLaunchAdsTab />}
        </div>
      )}

            {/* USERS */}
      {activeSection === 'users' && (
        <div className="space-y-4">
          {renderBackButton()}
          <AdminUsersTab />
        </div>
      )}

    </div>
  );
};

export default AdminPanel;
