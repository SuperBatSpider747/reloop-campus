import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Handshake,
  Lock,
  MapPin,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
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
import ThoughtNote from '../components/ThoughtNote';
import { Button, Card, EmptyState, Modal, Pill, Skeleton } from '../components/UI';

function DropHero({ dropData, isStudent, onClaim }) {
  const { item, perks } = dropData;
  const { formatted: dropClock } = useCountdown(perks.dropEndsAt);
  const { formatted: earlyClock } = useCountdown(perks.earlyAccessEndsAt);

  return (
    <Card className="p-5 sm:p-6 keep-dark bg-gradient-to-br from-[#111827] via-[#17261C] to-[#1D3B28] text-white border-[#1F2E24] overflow-hidden relative">
      <div className="absolute -right-14 -bottom-14 w-56 h-56 rounded-full bg-lime/20 blur-3xl pointer-events-none" />
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center relative">
        <div className="md:col-span-5">
          <div className="relative rounded-2xl overflow-hidden aspect-[4/3] bg-white/10 border border-white/15">
            <img src={item.photos?.[0]} alt={item.title} className="w-full h-full object-cover" />
            <div className="absolute top-3 left-3 flex gap-1.5">
              <Pill tone="lime"><Zap className="w-3 h-3" /> DROP OF THE DAY</Pill>
              {item.isSteal && <Pill tone="hot">🏷️ Steal Deal</Pill>}
            </div>
          </div>
        </div>

        <div className="md:col-span-7 space-y-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-extrabold tabular-nums">
              <Clock className="w-3.5 h-3.5 text-lime" /> Ends in {dropClock}
            </span>
            {perks.earlyAccessLive && (
              <Pill tone={perks.isActiveVolunteer ? 'eco' : 'hot'}>
                {perks.isActiveVolunteer ? `⚡ Volunteer Early Access (${earlyClock})` : `🔒 Volunteer Early Access (${earlyClock})`}
              </Pill>
            )}
          </div>

          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{item.title}</h2>
          <p className="text-sm text-gray-300 leading-relaxed">{item.description}</p>

          <div className="flex flex-wrap items-end justify-between gap-4 pt-2">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-gray-400 font-bold">
                {perks.discountPct > 0 ? `Volunteer Perk (${perks.discountPct}% OFF)` : 'Drop Price'}
              </p>
              <div className="flex items-baseline gap-2.5 mt-0.5">
                <span className="text-3xl font-extrabold text-lime tabular-nums">{perks.effectivePrice} CP</span>
                {perks.discountPct > 0 && (
                  <span className="text-sm text-gray-400 line-through tabular-nums">{perks.listPrice} CP</span>
                )}
              </div>
              {perks.howToUnlock && <p className="text-[11px] text-amber-300 mt-1">{perks.howToUnlock}</p>}
            </div>

            {isStudent && (
              <Button
                size="lg"
                disabled={!perks.canClaim}
                onClick={() => onClaim(item, perks.effectivePrice)}
                className="!bg-lime !text-ink hover:!bg-[#9CE522]"
              >
                <Sparkles className="w-4 h-4" />
                {perks.canClaim ? `Claim Drop (${perks.effectivePrice} CP)` : perks.blockedReason}
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

const MEETUP_SPOTS = ['Library Steps', 'Student Union Eco Desk', 'Canteen Courtyard', 'North Gate Plaza'];

export default function StorePage() {
  const { user, meta, refreshUser } = useAuth();
  const { t } = usePrefs();
  const toast = useToast();
  const isStudent = user.role === 'student';

  const [view, setView] = useState('browse'); // browse | mine
  const [drop, setDrop] = useState(null);
  const [items, setItems] = useState([]);
  const [catStats, setCatStats] = useState([]);
  const [myStore, setMyStore] = useState({ listings: [], purchases: [], escrowHeld: 0, escrowIncoming: 0 });
  const [loading, setLoading] = useState(true);

  // Filters
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [stealOnly, setStealOnly] = useState(false);
  const [sort, setSort] = useState('new');

  // Wishlist Pings
  const [wishlist, setWishlist] = useState(user.wishlist || []);
  const [wishInput, setWishInput] = useState('');

  // Claim Modal
  const [claimTarget, setClaimTarget] = useState(null);
  const [meetupLocation, setMeetupLocation] = useState(MEETUP_SPOTS[0]);
  const [claiming, setClaiming] = useState(false);

  // Seller Handover Code Modal
  const [codeTarget, setCodeTarget] = useState(null);
  const [handoverCode, setHandoverCode] = useState('');

  // List Item Modal
  const [listOpen, setListOpen] = useState(false);
  const [listForm, setListForm] = useState({ title: '', description: '', category: 'electronics', condition: 'good', cpPrice: 80 });
  const [listFile, setListFile] = useState(null);
  const [listPreview, setListPreview] = useState(null);
  const [listingBusy, setListingBusy] = useState(false);
  const catRailRef = useRef(null);

  const scrollCats = (delta) => {
    catRailRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const load = useCallback(async () => {
    try {
      const [d, it, cs, ms] = await Promise.all([
        storeApi.dropOfDay(),
        storeApi.list({
          q: q || undefined,
          category: category || undefined,
          steal: stealOnly ? true : undefined,
          sort,
          limit: 30,
        }),
        storeApi.categoryStats(),
        storeApi.mine(),
      ]);
      setDrop(d.data);
      setItems(it.data || []);
      setCatStats(cs.data || []);
      setMyStore(ms.data);
    } catch (err) {
      toast.error('Failed to load Recycle Store', apiError(err));
    } finally {
      setLoading(false);
    }
  }, [q, category, stealOnly, sort, toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function addWishlistKeyword(e) {
    e.preventDefault();
    const kw = wishInput.trim().toLowerCase();
    if (kw.length < 2) return;
    if (wishlist.includes(kw)) return setWishInput('');
    const next = [...wishlist, kw];
    try {
      await userApi.setWishlist(next);
      setWishlist(next);
      setWishInput('');
      toast.success(`Wishlist ping saved: "${kw}"`, 'We will alert you the second someone lists a match.');
    } catch (err) {
      toast.error('Could not save keyword', apiError(err));
    }
  }

  async function removeWishlistKeyword(kw) {
    const next = wishlist.filter((x) => x !== kw);
    try {
      await userApi.setWishlist(next);
      setWishlist(next);
    } catch (err) {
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
      setClaimTarget(null);
      setView('mine');
      await Promise.all([load(), refreshUser()]);
    } catch (err) {
      toast.error('Could not claim item', apiError(err));
    } finally {
      setClaiming(false);
    }
  }

  async function handleConfirm(itemId, code) {
    try {
      await storeApi.confirm(itemId, code ? { code } : {});
      toast.celebrate('Handover complete! ♻️', 'CP released from escrow to the seller — another item saved from landfill!');
      setCodeTarget(null);
      setHandoverCode('');
      await Promise.all([load(), refreshUser()]);
    } catch (err) {
      toast.error('Confirmation failed', apiError(err));
    }
  }

  async function handleCancel(itemId) {
    try {
      await storeApi.cancel(itemId);
      toast.info('Claim cancelled', 'CP refunded from escrow and item returned to shelf.');
      await Promise.all([load(), refreshUser()]);
    } catch (err) {
      toast.error('Cancel failed', apiError(err));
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
      await Promise.all([load(), refreshUser()]);
    } catch (err) {
      toast.error('Listing failed', apiError(err));
    } finally {
      setListingBusy(false);
    }
  }

  const activeDealsCount =
    myStore.purchases.filter((p) => p.status === 'reserved').length +
    myStore.listings.filter((l) => l.status === 'reserved').length;

  return (
    <div className="space-y-5">
      <ThoughtNote id="store-tip" emoji="🛍️" title="Safe campus trades">
        Claiming holds your CP in Escrow until you meet on campus & exchange the 6-digit Handover Code. Add Wishlist Pings below to get alerted when a steal drops!
      </ThoughtNote>

      {/* Drop of the Day Hero */}
      {drop && (
        <DropHero
          dropData={drop}
          isStudent={isStudent}
          onClaim={(item, price) => setClaimTarget({ item, price })}
        />
      )}

      {/* Top Action Bar & Wishlist Pings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4">
        {/* Wishlist Pings Bento */}
        <Card className="lg:col-span-8 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap flex-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ink shrink-0">
              <BellRing className="w-4 h-4 text-hot" /> {t('wishlistPings')}
            </span>
            {wishlist.length === 0 && <span className="text-xs text-muted">Add alerts like “calculator” or “lamp”</span>}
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
              className="flex-1 sm:w-36 px-3 py-2 rounded-xl border border-line bg-canvas text-xs"
            />
            <Button size="sm" variant="outline" type="submit">{t('pingMe')}</Button>
          </form>
        </Card>

        {/* View Switcher + List Button */}
        <div className="lg:col-span-4 flex items-center gap-2">
          <div className="flex p-1 rounded-2xl bg-white border border-line flex-1 lg:flex-initial">
            <button
              type="button"
              onClick={() => setView('browse')}
              className={`flex-1 lg:flex-initial px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${view === 'browse' ? 'bg-ink text-white' : 'text-muted'}`}
            >
              {t('browse')}
            </button>
            <button
              type="button"
              onClick={() => setView('mine')}
              className={`flex-1 lg:flex-initial px-3 py-2 rounded-xl text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 ${view === 'mine' ? 'bg-ink text-white' : 'text-muted'}`}
            >
              {t('escrowTab')}
              {activeDealsCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-eco text-white text-[10px]">{activeDealsCount}</span>
              )}
            </button>
          </div>
          {isStudent && (
            <Button onClick={() => setListOpen(true)} className="shrink-0">
              <Plus className="w-4 h-4" /> {t('listBtn')}
            </Button>
          )}
        </div>
      </div>

      {/* BROWSE VIEW */}
      {view === 'browse' && (
        <>
          {/* Filter Bar — Dedicated Scrollable Category Rail + Search Row */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollCats(-220)}
                aria-label="Scroll categories left"
                className="w-8 h-8 rounded-full bg-white border border-line hover:border-eco/50 text-ink flex items-center justify-center shrink-0 cursor-pointer shadow-xs"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div
                ref={catRailRef}
                className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth py-0.5"
              >
                <button
                  type="button"
                  onClick={() => setCategory('')}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                    category === '' ? 'bg-ink text-white border-ink' : 'bg-white text-muted border-line hover:text-ink'
                  }`}
                >
                  All Items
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
                className="w-8 h-8 rounded-full bg-white border border-line hover:border-eco/50 text-ink flex items-center justify-center shrink-0 cursor-pointer shadow-xs"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2">
              <div className="relative col-span-2 sm:flex-1 sm:max-w-xs">
                <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search store items..."
                  className="pl-8 pr-3 py-2 rounded-xl border border-line bg-white text-xs w-full"
                />
              </div>
              <button
                type="button"
                onClick={() => setStealOnly((s) => !s)}
                className={`inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  stealOnly ? 'bg-hot text-white border-hot' : 'bg-white text-ink border-line'
                }`}
              >
                <Tag className="w-3.5 h-3.5" /> Steals Only
              </button>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="px-2.5 py-2 rounded-xl border border-line bg-white text-xs font-semibold cursor-pointer"
              >
                <option value="new">Newest</option>
                <option value="price_asc">CP: Low → High</option>
                <option value="price_desc">CP: High → Low</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              <Skeleton className="h-72" />
              <Skeleton className="h-72" />
              <Skeleton className="h-72" />
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              mood="idle"
              title="Nothing matches those filters"
              body="Try clearing the Steals filter or list something from your dorm desk!"
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {items.map((item) => {
                const isMine = String(item.seller?._id) === String(user._id);
                return (
                  <Card key={item._id} hover className="group overflow-hidden flex flex-col justify-between">
                    <div>
                      <div className="relative h-48 bg-canvas">
                        <img src={item.photos?.[0]} alt={item.title} loading="lazy" decoding="async" className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                          {item.isSteal && (
                            <Pill tone="hot">
                              <Tag className="w-3 h-3" /> Steal Deal
                            </Pill>
                          )}
                          {item.isDropOfDay && <Pill tone="lime">⚡ Drop</Pill>}
                        </div>
                        <span className="absolute bottom-3 right-3 px-3 py-1 rounded-full keep-dark bg-[#111827]/90 text-white text-xs font-extrabold tabular-nums shadow-sm">
                          {item.cpPrice} CP
                        </span>
                      </div>
                      <div className="p-4">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
                          <span className="capitalize font-semibold">{item.condition?.replace('_', ' ')}</span>
                          <span>by {item.seller?.name} ({item.sellerBranch})</span>
                        </div>
                        <h3 className="text-sm font-extrabold text-ink mt-1 line-clamp-1">{item.title}</h3>
                        <p className="text-xs text-muted mt-1 line-clamp-2">{item.description}</p>
                        {item.isSteal && item.categoryAvgAtListing && (
                          <p className="text-[11px] font-semibold text-hot mt-2">
                            Below category avg ({item.categoryAvgAtListing} CP)
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="px-4 pb-4">
                      {isMine ? (
                        <Pill tone="neutral" className="w-full justify-center py-2">Your Listing</Pill>
                      ) : isStudent ? (
                        <Button
                          size="sm"
                          className="w-full"
                          onClick={() => setClaimTarget({ item, price: item.cpPrice })}
                        >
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
            {/* My Purchases */}
            <Card className="p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-ink flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-eco" /> My Claimed Items ({myStore.purchases.length})
              </h3>
              {myStore.purchases.length === 0 ? (
                <p className="text-xs text-muted py-6 text-center">No purchases yet — go hunt a Steal Deal!</p>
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
                            Cancel & Refund
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                ))
              )}
            </Card>

            {/* My Listings */}
            <Card className="p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-ink flex items-center gap-2">
                <Flame className="w-4 h-4 text-hot" /> My Listings ({myStore.listings.length})
              </h3>
              {myStore.listings.length === 0 ? (
                <p className="text-xs text-muted py-6 text-center">List unused dorm gear to earn CP & check off your Weekly Combo!</p>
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

      {/* List New Item Modal */}
      <Modal
        open={listOpen}
        onClose={() => setListOpen(false)}
        title="List Dorm Gear for CP 🛍️"
        subtitle="Price below category average to earn a Steal Deal badge + trigger Wishlist Pings!"
      >
        <form onSubmit={handleCreateListing} className="space-y-4">
          <label className="block border-2 border-dashed border-line hover:border-eco/50 rounded-2xl p-4 text-center cursor-pointer bg-canvas/60">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) { setListFile(f); setListPreview(URL.createObjectURL(f)); }
              }}
            />
            {listPreview ? (
              <img src={listPreview} alt="Item" className="w-full h-40 object-cover rounded-xl" />
            ) : (
              <div className="py-5 flex flex-col items-center gap-1 text-muted">
                <Upload className="w-6 h-6 text-eco" />
                <span className="text-xs font-bold text-ink">Upload item photo</span>
              </div>
            )}
          </label>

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
            <Button type="submit" disabled={listingBusy}>
              {listingBusy ? 'Listing...' : 'Post to Recycle Store'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
