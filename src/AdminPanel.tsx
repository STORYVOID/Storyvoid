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

  const [inventoryCounts, setInventoryCounts] = useState({ videoSeries: 0, readBooks: 0 });
  const [inventoryLoading, setInventoryLoading] = useState(true);

  React.useEffect(() => {
    let active = true;
    const loadInventoryCounts = async () => {
      try {
        const [videosResult, readsResult] = await Promise.all([
          supabase.from('video_series').select('id', { count: 'exact', head: true }),
          supabase.from('books').select('id', { count: 'exact', head: true }),
        ]);
        if (!active) return;
        if (videosResult.error) throw videosResult.error;
        if (readsResult.error) throw readsResult.error;
        setInventoryCounts({
          videoSeries: videosResult.count ?? 0,
          readBooks: readsResult.count ?? 0,
        });
      } catch (error) {
        console.error('Failed to load admin inventory counts:', error);
      } finally {
        if (active) setInventoryLoading(false);
      }
    };
    loadInventoryCounts();
    return () => { active = false; };
  }, []);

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

    return (
    <div className="space-y-5 max-w-xl mx-auto px-3 pb-12">
      <div className="flex items-center justify-between border-b border-white/10 py-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-orange-400">STORYVOID</p>
          <h2 className="mt-0.5 text-lg font-extrabold tracking-tight text-white">Creator Studio</h2>
        </div>
        {activeSection !== 'home' && activeSection !== 'reads' && activeSection !== 'video' && <button type="button" onClick={activeSection.startsWith('story-') ? goStory : goHome} className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-gray-300 transition hover:border-orange-400/40 hover:text-white">← Back</button>}
      </div>

      {activeSection === 'home' && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#211b27] to-[#141119] p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-orange-400">ADMIN WORKSPACE</p>
                <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white">Good to see you.</h1>
                <p className="mt-1 text-xs text-gray-400">Your content, organized in one place.</p>
              </div>
              <div className="hidden h-12 w-12 items-center justify-center rounded-xl border border-orange-400/20 bg-orange-400/10 text-xl text-orange-300 sm:flex">SV</div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-white/[0.06] bg-black/20 px-3 py-3">
                <p className="text-xl font-extrabold text-white tabular-nums">{uniqueSeriesNames.length}</p>
                <p className="mt-1 text-[10px] leading-tight text-gray-400">Audio series</p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-black/20 px-3 py-3">
                <p className="text-xl font-extrabold text-white tabular-nums">{inventoryLoading ? '—' : inventoryCounts.videoSeries}</p>
                <p className="mt-1 text-[10px] leading-tight text-gray-400">Video series</p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-black/20 px-3 py-3">
                <p className="text-xl font-extrabold text-white tabular-nums">{inventoryLoading ? '—' : inventoryCounts.readBooks}</p>
                <p className="mt-1 text-[10px] leading-tight text-gray-400">Read books</p>
              </div>
            </div>
          </section>
          <section className="space-y-3">
            <div><h3 className="text-sm font-bold text-white">Content</h3><p className="mt-0.5 text-[10px] text-gray-500">Create and manage your library</p></div>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setActiveSection('story')} className="group rounded-xl border border-white/10 bg-[#19161f] p-3.5 text-left transition hover:border-orange-400/50 hover:bg-[#201a25]">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-400/10 text-lg text-orange-300">♫</span><p className="mt-3 text-sm font-bold text-white">Stories</p><p className="mt-1 text-[10px] leading-relaxed text-gray-500">Audio series & episodes</p><p className="mt-3 text-[10px] font-semibold text-orange-300">Open workspace →</p>
              </button>
              <button type="button" onClick={() => setActiveSection('reads')} className="group rounded-xl border border-white/10 bg-[#19161f] p-3.5 text-left transition hover:border-orange-400/50 hover:bg-[#201a25]">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-400/10 text-lg text-violet-300">▤</span><p className="mt-3 text-sm font-bold text-white">Reads</p><p className="mt-1 text-[10px] leading-relaxed text-gray-500">Books, chapters & pages</p><p className="mt-3 text-[10px] font-semibold text-orange-300">Open workspace →</p>
              </button>
              <button type="button" onClick={() => setActiveSection('video')} className="group rounded-xl border border-white/10 bg-[#19161f] p-3.5 text-left transition hover:border-orange-400/50 hover:bg-[#201a25]">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-400/10 text-lg text-sky-300">▷</span><p className="mt-3 text-sm font-bold text-white">Videos</p><p className="mt-1 text-[10px] leading-relaxed text-gray-500">Video series & episodes</p><p className="mt-3 text-[10px] font-semibold text-orange-300">Open workspace →</p>
              </button>
            </div>
          </section>
          <section className="space-y-3">
            <div><h3 className="text-sm font-bold text-white">Growth & community</h3><p className="mt-0.5 text-[10px] text-gray-500">Promote content and manage members</p></div>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => { setAdsTab('banner'); setActiveSection('ads'); }} className="rounded-xl border border-white/10 bg-[#19161f] p-3.5 text-left transition hover:border-orange-400/50"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-pink-400/10 text-lg text-pink-300">▧</span><p className="mt-3 text-sm font-bold text-white">Banners & Ads</p><p className="mt-1 text-[10px] text-gray-500">Featured, promo & launch</p></button>
              <button type="button" onClick={() => setActiveSection('users')} className="rounded-xl border border-white/10 bg-[#19161f] p-3.5 text-left transition hover:border-orange-400/50"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-400/10 text-lg text-emerald-300">◎</span><p className="mt-3 text-sm font-bold text-white">Users</p><p className="mt-1 text-[10px] text-gray-500">Members & accounts</p></button>
            </div>
          </section>
        </div>
      )}

            {/* STORIES HUB */}
      {activeSection === 'story' && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-white/8 bg-[#19161f] p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-orange-400">Audio library</p>
            <h3 className="mt-1 text-lg font-black text-white">Stories</h3>
            <p className="mt-1 text-[11px] text-gray-500">Create, add episodes or update your existing stories.</p>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {[
              { id: 'story-new' as AdminSection, icon: '＋', title: 'New Story', hint: 'Create a story and upload its first episode' },
              { id: 'story-episode' as AdminSection, icon: '♫', title: 'Add Episode', hint: 'Add the next episode to an existing story' },
              { id: 'story-manage' as AdminSection, icon: '✎', title: 'Manage Stories', hint: 'Edit story details and existing episodes' }
            ].map(item => (
              <button key={item.id} type="button" onClick={() => setActiveSection(item.id)} className="min-h-[68px] rounded-xl border border-white/8 bg-[#19161f] px-4 py-3 flex items-center gap-3 text-left transition-all hover:border-orange-500/50">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-500/10 text-xl text-orange-400">{item.icon}</span>
                <span className="min-w-0 flex-1"><span className="block text-xs font-bold text-white">{item.title}</span><span className="mt-1 block text-[10px] text-gray-500">{item.hint}</span></span>
                <span className="text-gray-600">›</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {activeSection === 'story-new' && <div className="space-y-3"><NewStoryTab fetchStories={fetchStories} setSuccessMessage={setSuccessMessage} /></div>}
      {activeSection === 'story-episode' && <div className="space-y-3"><AddEpisodeTab stories={stories} fetchStories={fetchStories} setSuccessMessage={setSuccessMessage} /></div>}
      {activeSection === 'story-manage' && <div className="space-y-3"><AdminManageTab stories={stories} fetchStories={fetchStories} setSuccessMessage={setSuccessMessage} /></div>}

            {/* READS SECTION */}
      {activeSection === 'reads' && (
        <div className="space-y-4">
          <BooksManagementTab onBack={goHome} />
        </div>
      )}

      {activeSection === 'video' && (
        <div className="space-y-4">
          <VideoManagementTab onBack={goHome} />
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
          
          <AdminUsersTab />
        </div>
      )}

    </div>
  );
};

export default AdminPanel;
