import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Flame,
  Handshake,
  Heart,
  Lock,
  MapPin,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePrefs } from '../context/PreferencesContext';
import { storeApi, userApi } from '../api/endpoints';
import { apiError } from '../api/client';
import { useCountdown } from '../hooks/useCountdown';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { compressImage, formatKb } from '../utils/compressImage';
import { Button, Card, EmptyState, Modal, Pill, Skeleton } from '../components/UI';

const CAT_FALLBACK_EMOJI = {
  electronics: '🎧',
  books: '📘',
  dorm_gear: '🛋️',
  stationery: '📐',
  sports: '🚲',
  clothing: '🧥',
  other: '📦',
};

const MEETUP_SPOTS = ['Library Steps', 'Student Union Eco Desk', 'Canteen Courtyard', 'North Gate Plaza'];

function StoreThumb({ src, title, category, className = 'w-full h-full object-cover' }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-eco-soft/75 via-canvas to-lime-soft/75 p-4 text-center">
        <span className="text-4xl drop-shadow-xs">{CAT_FALLBACK_EMOJI[category] || '🛍️'}</span>
        <span className="text-xs font-extrabold text-ink line-clamp-1">{title}</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">{category?.replace('_', ' ')}</span>
      </div>
    );
  }
  return <img src={src} alt={title} loading="lazy" decoding="async" onError={() => setBroken(true)} className={className} />;
}

function TopDealHero({ dropData, isStudent, liveCount, stealCount, onClaim, onInspect }) {
  const { item, perks, kind } = dropData;
  const isOfficialDrop = kind === 'drop' || item.isDropOfDay;
  const { formatted: dropClock } = useCountdown(perks.dropEndsAt);
  const { formatted: earlyClock } = useCountdown(perks.earlyAccessEndsAt);

  return (
    <Card className="p-5 sm:p-6 keep-dark bg-gradient-to-br from-[#0D1E16] via-[#132C1F] to-[#1D3E2A] text-white border-[#244934] overflow-hidden relative shadow-lg">
      <div className="absolute -right-14 -bottom-14 w-64 h-64 rounded-full bg-lime/20 blur-3xl pointer-events-none" />
      <div className="absolute left-1/3 -top-12 w-48 h-48 rounded-full bg-hot/15 blur-3xl pointer-events-none" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-center relative">
        <div className="lg:col-span-5">
          <div
            onClick={() => onInspect(item)}
            className="relative rounded-2xl overflow-hidden aspect-[4/3] bg-white/10 border border-white/15 cursor-pointer group"
          >
            <StoreThumb
              src={item.photos?.[0]}
              title={item.title}
              category={item.category}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
              <Pill tone="lime" className="shadow-sm">
                <Zap className="w-3 h-3" /> {isOfficialDrop ? 'DROP OF THE DAY' : '🔥 TOP DEAL OF THE DAY'}
              </Pill>
              {perks.savingsPct > 0 && (
                <Pill tone="hot" className="shadow-sm">Save {perks.savingsPct}%</Pill>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-extrabold tabular-nums">
                <Clock className="w-3.5 h-3.5 text-lime" /> {isOfficialDrop ? `Ends in ${dropClock}` : `Today's Spotlight · ${dropClock}`}
              </span>
              {perks.earlyAccessLive && (
                <Pill tone={perks.isActiveVolunteer ? 'eco' : 'hot'}>
                  {perks.isActiveVolunteer ? `⚡ Early Access (${earlyClock})` : `🔒 Volunteer Early Access (${earlyClock})`}
                </Pill>
              )}
            </div>
            <div className="flex items-center gap-2 text-[11px] font-bold text-gray-300">
              <span>🌿 {liveCount} live</span>
              <span>·</span>
              <span className="text-amber-300">🔥 {stealCount} steals</span>
              <span>·</span>
              <span className="text-lime">🔒 100% Escrow</span>
            </div>
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-lime/90">
              🪴 ReLoop Recycle Store · Featured Steal
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">{item.title}</h2>
            <p className="text-xs sm:text-sm text-gray-300 mt-1 line-clamp-2 leading-relaxed">
              {item.description || 'Verified campus dorm gear ready for safe 6-digit Escrow handover.'}
            </p>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-gray-400 font-bold">
                {perks.discountPct > 0
                  ? `Volunteer Perk (${perks.discountPct}% OFF)`
                  : item.categoryAvgAtListing
                    ? `Category avg ${item.categoryAvgAtListing} CP`
                    : 'Top Deal Price'}
              </p>
              <div className="flex items-baseline gap-2.5 mt-0.5">
                <span className="text-3xl font-extrabold text-lime tabular-nums">{perks.effectivePrice} CP</span>
                {(perks.discountPct > 0 || (item.categoryAvgAtListing && item.categoryAvgAtListing > perks.effectivePrice)) && (
                  <span className="text-sm text-gray-400 line-through tabular-nums">
                    {perks.discountPct > 0 ? perks.listPrice : item.categoryAvgAtListing} CP
                  </span>
                )}
              </div>
              {perks.howToUnlock && <p className="text-[11px] text-amber-300 mt-1">{perks.howToUnlock}</p>}
            </div>

            <div className="flex items-center gap-2">
              <Button
                size="md"
                variant="outline"
                onClick={() => onInspect(item)}
                className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/20"
              >
                <Eye className="w-4 h-4" /> Details
              </Button>
              {isStudent && (
                <Button
                  size="lg"
                  disabled={!perks.canClaim}
                  onClick={() => onClaim(item, perks.effectivePrice)}
                  className="!bg-lime !text-ink hover:!bg-[#9CE522]"
                >
                  <Sparkles className="w-4 h-4" />
                  {perks.canClaim ? `Claim (${perks.effectivePrice} CP)` : perks.blockedReason || 'Unavailable'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

export default function StorePage() {
  const { user, meta, refreshUser } = useAuth();
  const { t } = usePrefs();
  const toast = useToast();
  const isStudent = user.role === 'student';
  const isAdmin = user.role === 'admin';

  const [view, setView] = useState('browse'); // browse | mine
  const [drop, setDrop] = useState(null);
  const [items, setItems] = useState([]);
  const [catStats, setCatStats] = useState([]);
  const [myStore, setMyStore] = useState({ listings: [], purchases: [], escrowHeld: 0, escrowIncoming: 0 });
  const [loading, setLoading] = useState(true);
  const [filtering, setFiltering] = useState(false);

  // Filters (debounced search so typing is 0ms smooth!)
  const [q, setQ] = useState('');
  const debouncedQ = useDebouncedValue(q, 220);
  const [category, setCategory] = useState('');
  const [quickFilter, setQuickFilter] = useState('all'); // all | steals | budget | saved
  const [sort, setSort] = useState('new');

  // Local saved bookmarks for quick convenience
  const [savedIds, setSavedIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('reloop_saved_store') || '[]');
    } catch {
      return [];
    }
  });

  // Wishlist Pings
  const [wishlist, setWishlist] = useState(user.wishlist || []);
  const [wishInput, setWishInput] = useState('');
  const [showWishlistBar, setShowWishlistBar] = useState(false);

  // Modals
  const [inspectItem, setInspectItem] = useState(null);
  const [claimTarget, setClaimTarget] = useState(null);
  const [meetupLocation, setMeetupLocation] = useState(MEETUP_SPOTS[0]);
  const [claiming, setClaiming] = useState(false);
  const [codeTarget, setCodeTarget] = useState(null);
  const [handoverCode, setHandoverCode] = useState('');

  // List Item Modal
  const [listOpen, setListOpen] = useState(false);
  const [listForm, setListForm] = useState({ title: '', description: '', category: 'electronics', condition: 'good', cpPrice: 80 });
  const [listFile, setListFile] = useState(null);
  const [listPreview, setListPreview] = useState(null);
  const [compressing, setCompressing] = useState(false);
  const [listingBusy, setListingBusy] = useState(false);
  const catRailRef = useRef(null);

  const scrollCats = (delta) => catRailRef.current?.scrollBy({ left: delta, behavior: 'smooth' });

  const loadMeta = useCallback(async () => {
    try {
      const [d, cs, ms] = await Promise.all([
        storeApi.dropOfDay(),
        storeApi.categoryStats(),
        storeApi.mine(),
      ]);
      setDrop(d.data);
      setCatStats(cs.data || []);
      setMyStore(ms.data);
    } catch (err) {
      toast.error('Failed to load store summary', apiError(err));
    }
  }, [toast]);

  const loadItems = useCallback(async () => {
    setFiltering(true);
    try {
      const it = await storeApi.list({
        q: debouncedQ || undefined,
        category: category || undefined,
        steal: quickFilter === 'steals' ? true : undefined,
        maxPrice: quickFilter === 'budget' ? 100 : undefined,
        sort,
        limit: 30,
      });
      setItems(it.data || []);
    } catch (err) {
      toast.error('Failed to load store items', apiError(err));
    } finally {
      setLoading(false);
      setFiltering(false);
    }
  }, [debouncedQ, category, quickFilter, sort, toast]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  function toggleSaved(id) {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem('reloop_saved_store', JSON.stringify(next));
      return next;
    });
  }

  async function addWishlistKeyword(e) {
    e.preventDefault();
    const kw = wishInput.trim().toLowerCase();
    if (kw.length < 2) return;
    if (wishlist.includes(kw)) return setWishInput('');
    const next = [...wishlist, kw];
    setWishlist(next);
    setWishInput('');
    try {
      await userApi.setWishlist(next);
      toast.success(`Wishlist ping saved: "${kw}"`, 'We will alert you when a matching item drops.');
    } catch (err) {
      setWishlist(wishlist);
      toast.error('Could not save keyword', apiError(err));
    }
  }

  async function removeWishlistKeyword(kw) {
    const next = wishlist.filter((x) => x !== kw);
    setWishlist(next);
    try {
      await userApi.setWishlist(next);
    } catch (err) {
      setWishlist(wishlist);
      toast.error('Could not remove keyword', apiError(err));
    }
  }

  async function handleClaim(e) {
    e.preventDefault();
    if (!claimTarget) return;
    setClaiming(true);
    try {
      const res = await storeApi.claim(claimTarget.item._id, { meetupLocation });
      toast.celebrate(
        'Claimed & CP locked in escrow! 🔒',
        `Handover code: ${res.data.item.handoverCode}. Meet at ${meetupLocation} to confirm.`,
      );
      setItems((prev) => prev.filter((i) => i._id !== claimTarget.item._id));
      setClaimTarget(null);
      setView('mine');
      await Promise.all([loadMeta(), refreshUser()]);
    } catch (err) {
      toast.error('Could not claim item', apiError(err));
    } finally {
      setClaiming(false);
    }
  }

  async function handleConfirm(itemId, code) {
    try {
      await storeApi.confirm(itemId, code ? { code } : {});
      toast.celebrate('Handover complete! 🌿', 'CP released from escrow to the seller.');
      setCodeTarget(null);
      setHandoverCode('');
      await Promise.all([loadMeta(), refreshUser()]);
    } catch (err) {
      toast.error('Confirmation failed', apiError(err));
    }
  }

  async function handleCancel(itemId) {
    try {
      await storeApi.cancel(itemId);
      toast.info('Claim cancelled', 'CP refunded from escrow and item returned to shelf.');
      await Promise.all([loadMeta(), loadItems(), refreshUser()]);
    } catch (err) {
      toast.error('Cancel failed', apiError(err));
    }
  }

  async function onSelectListFile(rawFile) {
    if (!rawFile) return;
    if (!rawFile.type?.startsWith('image/')) {
      toast.error('Invalid file', 'Please pick a JPG, PNG, or WEBP image.');
      return;
    }
    setCompressing(true);
    try {
      const optimized = await compressImage(rawFile);
      setListFile(optimized);
      setListPreview(URL.createObjectURL(optimized));
    } finally {
      setCompressing(false);
    }
  }

  async function handleCreateListing(e) {
    e.preventDefault();
    if (!listFile) return toast.warn('Add a photo of your item first 📸');
    setListingBusy(true);
    try {
      const fd = new FormData();
      fd.append('photos', listFile);
      Object.entries(listForm).forEach(([k, v]) => fd.append(k, String(v)));
      const res = await storeApi.create(fd);
      toast.celebrate(
        'Listed in Recycle Store! 🛍️',
        res.data.item.isSteal
          ? `Tagged as a certified Steal Deal! ${res.data.wishlistPings} wishlist ping(s) sent.`
          : `Live now! ${res.data.wishlistPings} wishlist watcher(s) pinged.`,
      );
      setListOpen(false);
      setListForm({ title: '', description: '', category: 'electronics', condition: 'good', cpPrice: 80 });
      setListFile(null);
      setListPreview(null);
      await Promise.all([loadItems(), loadMeta(), refreshUser()]);
    } catch (err) {
      toast.error('Listing failed', apiError(err));
    } finally {
      setListingBusy(false);
    }
  }

  async function handleRemoveItem(item) {
    // Immediate optimistic removal from list
    setItems((prev) => prev.filter((x) => x._id !== item._id));
    try {
      await storeApi.remove(item._id);
      toast.info('Listing removed', `"${item.title}" was taken down from the Recycle Store.`);
      loadMeta();
    } catch (err) {
      toast.error('Could not remove listing', apiError(err));
      loadItems();
    }
  }

  const visibleItems = useMemo(() => {
    if (quickFilter === 'saved') return items.filter((i) => savedIds.includes(i._id));
    return items;
  }, [items, quickFilter, savedIds]);

  const activeDealsCount =
    myStore.purchases.filter((p) => p.status === 'reserved').length +
    myStore.listings.filter((l) => l.status === 'reserved').length;
  const stealCount = items.filter((i) => i.isSteal).length;

  return (
    <div className="space-y-5">
      {/* Main Front: Live Top Deal / Drop of the Day Spotlight */}
      {drop ? (
        <TopDealHero
          dropData={drop}
          isStudent={isStudent}
          liveCount={items.length}
          stealCount={stealCount}
          onClaim={(item, price) => setClaimTarget({ item, price })}
          onInspect={(item) => setInspectItem(item)}
        />
      ) : (
        <Card className="p-5 sm:p-6 keep-dark bg-gradient-to-r from-[#0F1F18] via-[#132F21] to-[#1D3B26] text-white border-[#224231] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Pill tone="lime"><Sparkles className="w-3.5 h-3.5" /> 🪴 Campus Circular Market</Pill>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-2">ReLoop Recycle Store</h1>
            <p className="text-xs sm:text-sm text-gray-300 mt-1">
              Flip dorm gear, snag Steal Deals &amp; trade safely with 6-digit Escrow Handovers.
            </p>
          </div>
          {isStudent && (
            <Button size="lg" onClick={() => setListOpen(true)} className="!bg-lime !text-ink shrink-0">
              <Plus className="w-4 h-4" /> List First Item
            </Button>
          )}
        </Card>
      )}

      {/* Clean Action & View Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex p-1 rounded-2xl bg-white border border-line">
            <button
              type="button"
              onClick={() => setView('browse')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${view === 'browse' ? 'bg-ink text-white' : 'text-muted'}`}
            >
              🌿 {t('browse')}
            </button>
            <button
              type="button"
              onClick={() => setView('mine')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1.5 ${view === 'mine' ? 'bg-ink text-white' : 'text-muted'}`}
            >
              🔒 {t('escrowTab')}
              {activeDealsCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-eco text-white text-[10px]">{activeDealsCount}</span>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowWishlistBar((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-bold border cursor-pointer transition-colors ${
              showWishlistBar || wishlist.length > 0
                ? 'bg-hot-soft/60 text-[#C2410C] border-hot/30'
                : 'bg-white text-muted border-line hover:text-ink'
            }`}
          >
            <BellRing className="w-3.5 h-3.5" />
            Wishlist Alerts ({wishlist.length})
          </button>
        </div>

        {isStudent && (
          <Button onClick={() => setListOpen(true)} className="shrink-0">
            <Plus className="w-4 h-4" /> {t('listBtn')}
          </Button>
        )}
      </div>

      {/* Collapsible Wishlist Pings Drawer (keeps Store minimal!) */}
      {showWishlistBar && (
        <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-hot-soft/20 border-hot/25">
          <div className="flex items-center gap-1.5 flex-wrap flex-1">
            <span className="text-xs font-extrabold text-ink shrink-0">🔔 Auto-Ping Keywords:</span>
            {wishlist.length === 0 && <span className="text-xs text-muted">Add “calculator”, “lamp”, “chair” — we ping you live!</span>}
            {wishlist.map((kw) => (
              <span
                key={kw}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-hot-soft text-[#C2410C] border border-hot/25"
              >
                {kw}
                <button type="button" onClick={() => removeWishlistKeyword(kw)} className="hover:text-urgent cursor-pointer p-0.5">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <form onSubmit={addWishlistKeyword} className="flex gap-2 w-full sm:w-auto shrink-0">
            <input
              value={wishInput}
              onChange={(e) => setWishInput(e.target.value)}
              placeholder="+ keyword alert"
              className="flex-1 sm:w-40 px-3 py-2 rounded-xl border border-line bg-white text-xs"
            />
            <Button size="sm" variant="hot" type="submit">{t('pingMe')}</Button>
          </form>
        </Card>
      )}

      {/* BROWSE VIEW */}
      {view === 'browse' && (
        <>
          {/* Category Rail + Quick Interactive Filters */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollCats(-220)}
                aria-label="Scroll categories left"
                className="w-8 h-8 rounded-full bg-white border border-line hover:border-eco/50 text-ink flex items-center justify-center shrink-0 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div ref={catRailRef} className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth py-0.5">
                <button
                  type="button"
                  onClick={() => setCategory('')}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                    category === '' ? 'bg-ink text-white border-ink' : 'bg-white text-muted border-line hover:text-ink'
                  }`}
                >
                  🌱 All Categories
                </button>
                {catStats.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
                    className={`px-3.5 py-2 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                      category === c.id ? 'bg-ink text-white border-ink' : 'bg-white text-muted border-line hover:text-ink'
                    }`}
                  >
                    {c.emoji} {c.label} {c.avgPrice ? `· avg ${c.avgPrice}` : ''}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => scrollCats(220)}
                aria-label="Scroll categories right"
                className="w-8 h-8 rounded-full bg-white border border-line hover:border-eco/50 text-ink flex items-center justify-center shrink-0 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
              {/* Instant 1-tap convenience chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {[
                  { id: 'all', label: 'All Deals' },
                  { id: 'steals', label: '🔥 Steals Only' },
                  { id: 'budget', label: '💸 Under 100 CP' },
                  { id: 'saved', label: `❤️ Saved (${savedIds.length})` },
                ].map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setQuickFilter(chip.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      quickFilter === chip.id
                        ? chip.id === 'steals'
                          ? 'bg-hot text-white border-hot'
                          : 'bg-eco text-white border-eco'
                        : 'bg-white text-ink border-line hover:border-eco/40'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-56">
                  <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Instant search items..."
                    className="pl-8 pr-3 py-2 rounded-xl border border-line bg-white text-xs w-full"
                  />
                </div>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="px-2.5 py-2 rounded-xl border border-line bg-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  <option value="new">Newest</option>
                  <option value="price_asc">CP: Low → High</option>
                  <option value="price_desc">CP: High → Low</option>
                </select>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              <Skeleton className="h-72" />
              <Skeleton className="h-72" />
              <Skeleton className="h-72" />
            </div>
          ) : visibleItems.length === 0 ? (
            <EmptyState
              mood="idle"
              title={quickFilter === 'saved' ? 'No saved items yet 🌿' : 'Nothing matches those filters'}
              body={quickFilter === 'saved' ? 'Tap the ♥ heart on any item card to bookmark it for later!' : 'Try clearing a filter or list unused dorm gear!'}
            />
          ) : (
            <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 transition-opacity ${filtering ? 'opacity-70' : 'opacity-100'}`}>
              {visibleItems.map((item) => {
                const isMine = String(item.seller?._id) === String(user._id);
                const isSaved = savedIds.includes(item._id);
                const savingsPct =
                  item.categoryAvgAtListing && item.categoryAvgAtListing > item.cpPrice
                    ? Math.round(((item.categoryAvgAtListing - item.cpPrice) / item.categoryAvgAtListing) * 100)
                    : 0;

                return (
                  <Card
                    key={item._id}
                    hover
                    className={`group overflow-hidden flex flex-col justify-between ${
                      item.isDropOfDay
                        ? 'ring-2 ring-lime/60 shadow-lg'
                        : item.isSteal
                          ? 'ring-1 ring-hot/40 shadow-md'
                          : ''
                    }`}
                  >
                    <div>
                      <div
                        onClick={() => setInspectItem(item)}
                        className="relative h-48 bg-canvas overflow-hidden cursor-pointer"
                      >
                        <StoreThumb
                          src={item.photos?.[0]}
                          title={item.title}
                          category={item.category}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                          {item.isSteal && (
                            <Pill tone="hot" className="shadow-sm">
                              <Flame className="w-3 h-3" /> {savingsPct > 0 ? `-${savingsPct}% Steal` : 'Steal Deal'}
                            </Pill>
                          )}
                          {item.isDropOfDay && <Pill tone="lime" className="shadow-sm">⚡ Drop</Pill>}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSaved(item._id);
                          }}
                          aria-label={isSaved ? 'Remove bookmark' : 'Bookmark item'}
                          className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-sm border transition-transform active:scale-90 cursor-pointer ${
                            isSaved
                              ? 'bg-urgent text-white border-urgent shadow-sm'
                              : 'bg-white/85 text-ink border-white/60 hover:scale-105'
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${isSaved ? 'fill-white' : ''}`} />
                        </button>
                        <span className="absolute bottom-3 right-3 px-3 py-1 rounded-full keep-dark bg-gradient-to-r from-[#111827] to-[#14532D] text-lime border border-lime/30 text-xs font-extrabold tabular-nums shadow-md">
                          {item.cpPrice} CP
                        </span>
                      </div>
                      <div className="p-4">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
                          <span className="capitalize font-semibold">{item.condition?.replace('_', ' ')}</span>
                          <span>by {item.seller?.name} ({item.sellerBranch})</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setInspectItem(item)}
                          className="text-left text-sm font-extrabold text-ink hover:text-eco-dark mt-1 line-clamp-1 cursor-pointer"
                        >
                          {item.title}
                        </button>
                        <p className="text-xs text-muted mt-1 line-clamp-2">{item.description}</p>
                        {item.isSteal && item.categoryAvgAtListing && (
                          <p className="text-[11px] font-bold text-hot mt-2 flex items-center gap-1">
                            <Tag className="w-3 h-3" /> Below category avg ({item.categoryAvgAtListing} CP)
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="px-4 pb-4 flex flex-col gap-2">
                      {isAdmin ? (
                        <Button size="sm" variant="urgent" className="w-full" onClick={() => handleRemoveItem(item)}>
                          <Trash2 className="w-3.5 h-3.5" /> Remove Listing (Admin)
                        </Button>
                      ) : isMine ? (
                        <div className="flex gap-2">
                          <Pill tone="neutral" className="flex-1 justify-center py-2">Your Listing</Pill>
                          <Button size="sm" variant="outline" onClick={() => handleRemoveItem(item)} title="Delete your listing">
                            <Trash2 className="w-3.5 h-3.5 text-urgent" />
                          </Button>
                        </div>
                      ) : isStudent ? (
                        <Button size="sm" className="w-full" onClick={() => setClaimTarget({ item, price: item.cpPrice })}>
                          <Lock className="w-3.5 h-3.5" /> Claim with Escrow ({item.cpPrice} CP)
                        </Button>
                      ) : (
                        <Pill tone="neutral" className="w-full justify-center py-2">Student P2P Only</Pill>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* MY DEALS & ESCROW VIEW */}
      {view === 'mine' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className="p-4 flex items-center justify-between bg-eco-soft/40 border-eco/25">
              <div>
                <p className="text-xs font-semibold text-muted">CP Held in Escrow (Buying)</p>
                <p className="text-2xl font-extrabold text-ink tabular-nums">{myStore.escrowHeld} CP</p>
              </div>
              <Lock className="w-7 h-7 text-eco" />
            </Card>
            <Card className="p-4 flex items-center justify-between bg-lime-soft/45 border-lime/30">
              <div>
                <p className="text-xs font-semibold text-muted">Incoming Escrow (Selling)</p>
                <p className="text-2xl font-extrabold text-ink tabular-nums">{myStore.escrowIncoming} CP</p>
              </div>
              <Handshake className="w-7 h-7 text-eco-dark" />
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card className="p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-ink flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-eco" /> My Claimed Items ({myStore.purchases.length})
              </h3>
              {myStore.purchases.length === 0 ? (
                <p className="text-xs text-muted py-6 text-center">No purchases yet — go hunt a Steal Deal! 🌱</p>
              ) : (
                myStore.purchases.map((p) => (
                  <div key={p._id} className="p-4 rounded-2xl bg-canvas border border-line space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-ink">{p.title}</p>
                        <p className="text-xs text-muted">
                          Seller: {p.seller?.name} · {p.escrow?.amount ?? p.cpPrice} CP
                        </p>
                      </div>
                      <Pill tone={p.status === 'sold' ? 'eco' : 'hot'}>
                        {p.status === 'sold' ? 'Completed' : 'In Escrow'}
                      </Pill>
                    </div>
                    {p.status === 'reserved' && (
                      <>
                        <div className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-eco/30 text-xs">
                          <span className="text-muted flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-eco" /> {p.meetup?.location || 'Campus Eco Desk'}
                          </span>
                          <span className="font-mono font-extrabold text-eco-dark">Code: {p.handoverCode}</span>
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => handleConfirm(p._id)} className="flex-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Confirm Handover
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => handleCancel(p._id)}>
                            Cancel &amp; Refund
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                ))
              )}
            </Card>

            <Card className="p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-ink flex items-center gap-2">
                <Flame className="w-4 h-4 text-hot" /> My Listings ({myStore.listings.length})
              </h3>
              {myStore.listings.length === 0 ? (
                <p className="text-xs text-muted py-6 text-center">List unused dorm gear to earn CP &amp; tick off your Weekly Combo! 🌿</p>
              ) : (
                myStore.listings.map((l) => (
                  <div key={l._id} className="p-4 rounded-2xl bg-canvas border border-line space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-ink">{l.title}</p>
                        <p className="text-xs text-muted">
                          {l.cpPrice} CP {l.buyer ? `· Buyer: ${l.buyer.name}` : ''}
                        </p>
                      </div>
                      <Pill tone={l.status === 'sold' ? 'eco' : l.status === 'reserved' ? 'hot' : 'neutral'}>
                        {l.status}
                      </Pill>
                    </div>
                    {l.status === 'reserved' && (
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => setCodeTarget(l)} className="flex-1">
                          Enter Buyer’s 6-Digit Code
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleCancel(l._id)}>
                          Cancel
                        </Button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Quick Item Preview Modal */}
      <Modal
        open={Boolean(inspectItem)}
        onClose={() => setInspectItem(null)}
        title={inspectItem?.title || 'Item Preview'}
        subtitle={inspectItem ? `Listed by ${inspectItem.seller?.name} (${inspectItem.sellerBranch}) · ${inspectItem.condition?.replace('_', ' ')}` : ''}
      >
        {inspectItem && (
          <div className="space-y-4">
            <div className="rounded-2xl overflow-hidden h-56 bg-canvas border border-line">
              <StoreThumb src={inspectItem.photos?.[0]} title={inspectItem.title} category={inspectItem.category} />
            </div>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-2xl font-extrabold text-eco tabular-nums">{inspectItem.cpPrice} CP</span>
                {inspectItem.categoryAvgAtListing && (
                  <span className="text-xs text-muted">Category avg: {inspectItem.categoryAvgAtListing} CP</span>
                )}
              </div>
              {inspectItem.isSteal && <Pill tone="hot">🔥 Certified Steal</Pill>}
            </div>
            <p className="text-sm text-ink/90 leading-relaxed">
              {inspectItem.description || 'Clean campus dorm item ready for safe 6-digit Escrow handover.'}
            </p>
            <div className="p-3 rounded-xl bg-eco-soft/45 border border-eco/20 text-xs text-eco-dark font-semibold">
              🔒 Escrow Protected: CP stays safely locked until you inspect the item on campus and confirm the 6-digit code.
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setInspectItem(null)}>Close</Button>
              {isStudent && String(inspectItem.seller?._id) !== String(user._id) && (
                <Button
                  onClick={() => {
                    const target = inspectItem;
                    setInspectItem(null);
                    setClaimTarget({ item: target, price: target.cpPrice });
                  }}
                >
                  <Lock className="w-4 h-4" /> Claim ({inspectItem.cpPrice} CP)
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Claim Escrow Modal */}
      <Modal
        open={Boolean(claimTarget)}
        onClose={() => setClaimTarget(null)}
        title="Lock CP in Escrow 🔒"
        subtitle={claimTarget?.item?.title}
      >
        <form onSubmit={handleClaim} className="space-y-4">
          <div className="p-4 rounded-2xl bg-eco-soft/50 border border-eco/20 text-xs space-y-1">
            <p className="font-extrabold text-ink text-sm">{claimTarget?.price} CP held safely in escrow</p>
            <p className="text-muted">CP only transfers to the seller after you meet on campus and confirm handover.</p>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink mb-1.5">Safe Campus Meetup Spot</label>
            <div className="grid grid-cols-2 gap-2">
              {MEETUP_SPOTS.map((spot) => (
                <button
                  key={spot}
                  type="button"
                  onClick={() => setMeetupLocation(spot)}
                  className={`p-2.5 rounded-xl text-xs font-bold border text-left cursor-pointer ${
                    meetupLocation === spot ? 'bg-ink text-white border-ink' : 'bg-canvas text-ink border-line'
                  }`}
                >
                  📍 {spot}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setClaimTarget(null)}>Cancel</Button>
            <Button type="submit" disabled={claiming}>
              {claiming ? 'Locking...' : `Hold ${claimTarget?.price} CP in Escrow`}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Seller Enter 6-Digit Code Modal */}
      <Modal
        open={Boolean(codeTarget)}
        onClose={() => setCodeTarget(null)}
        title="Release Escrow via Handover Code"
        subtitle={codeTarget?.title}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleConfirm(codeTarget._id, handoverCode);
          }}
          className="space-y-4"
        >
          <input
            required
            pattern="\d{6}"
            maxLength={6}
            value={handoverCode}
            onChange={(e) => setHandoverCode(e.target.value.replace(/\D/g, ''))}
            placeholder="6-digit code from buyer"
            className="w-full px-4 py-3 rounded-xl border border-line bg-canvas text-center font-mono text-xl font-extrabold tracking-widest"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCodeTarget(null)}>Cancel</Button>
            <Button type="submit">Release Escrow CP</Button>
          </div>
        </form>
      </Modal>

      {/* List New Item Modal — Mandatory Compressed Photo */}
      <Modal
        open={listOpen}
        onClose={() => setListOpen(false)}
        title="List Dorm Gear for CP 🛍️"
        subtitle="Price below category average to earn a Steal Deal badge + trigger Wishlist Pings!"
      >
        <form onSubmit={handleCreateListing} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-ink">Item Photo *</span>
              <Pill tone={listFile ? 'eco' : 'hot'} className="!text-[10px] !py-0.5">
                {compressing ? 'Optimizing...' : listFile ? `✓ Ready · ${formatKb(listFile.size)}` : 'Required 📸'}
              </Pill>
            </div>
            <label
              className={`block border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-colors ${
                listFile ? 'border-eco/60 bg-eco-soft/20' : 'border-hot/50 hover:border-eco bg-canvas/60'
              }`}
            >
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => onSelectListFile(e.target.files?.[0])}
              />
              {listPreview ? (
                <img src={listPreview} alt="Item" className="w-full h-40 object-cover rounded-xl" />
              ) : (
                <div className="py-5 flex flex-col items-center gap-1 text-muted">
                  <Upload className="w-6 h-6 text-eco" />
                  <span className="text-xs font-bold text-ink">Upload item photo (Required)</span>
                  <span className="text-[11px]">Auto-compressed for fast loading</span>
                </div>
              )}
            </label>
          </div>

          <input
            required
            minLength={3}
            value={listForm.title}
            onChange={(e) => setListForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="Item title (e.g. Texas Instruments Calculator)"
            className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas text-sm"
          />

          <div className="grid grid-cols-3 gap-2.5">
            <select
              value={listForm.category}
              onChange={(e) => setListForm((p) => ({ ...p, category: e.target.value }))}
              className="px-2.5 py-2.5 rounded-xl border border-line bg-canvas text-xs font-bold"
            >
              {(meta?.storeCategories || []).map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
            <select
              value={listForm.condition}
              onChange={(e) => setListForm((p) => ({ ...p, condition: e.target.value }))}
              className="px-2.5 py-2.5 rounded-xl border border-line bg-canvas text-xs font-bold"
            >
              <option value="like_new">Like New</option>
              <option value="good">Good</option>
              <option value="fair">Fair</option>
              <option value="for_parts">For Parts</option>
            </select>
            <input
              type="number"
              required
              min={5}
              max={5000}
              value={listForm.cpPrice}
              onChange={(e) => setListForm((p) => ({ ...p, cpPrice: Number(e.target.value) }))}
              placeholder="CP"
              className="px-3 py-2.5 rounded-xl border border-line bg-canvas text-sm font-extrabold tabular-nums"
            />
          </div>

          <textarea
            rows={2}
            value={listForm.description}
            onChange={(e) => setListForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Condition notes, accessories included..."
            className="w-full px-3.5 py-2 rounded-xl border border-line bg-canvas text-sm"
          />

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setListOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={listingBusy || compressing || !listFile}>
              {listingBusy ? 'Listing...' : 'Post to Recycle Store'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
