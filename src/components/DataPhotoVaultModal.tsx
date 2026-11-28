import { FormEvent, useEffect, useState } from 'react';
import {
  Download,
  Image as ImageIcon,
  LogIn,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useFirebase } from '../context/FirebaseContext';
import {
  DEFAULT_STOREFRONT_PHOTOS,
  deletePhotoFromFirestore,
  isValidPhotoUrl,
  PhotoCategory,
  SavedPhotoAsset,
  SavedReturnRequest,
  savePhotoToFirestore,
  seedDefaultPhotosToFirestore,
} from '../services/firestoreSync';
import { CartItem, CurrencyCode, ProductAIContent, TrackedOrder } from '../types';
import { SafeImage } from './SafeImage';

type VaultTab = 'photos' | 'orders' | 'returns' | 'backup';

const CATEGORY_LABELS: Record<PhotoCategory, string> = {
  hero: 'Hero Spotlight',
  gallery: 'Product Gallery',
  daytime_overnight: 'Day & Night',
  before_after: 'Before & After',
  bundle: 'Bundles',
  video_poster: 'Media Poster',
  customer: 'Customer Photo',
};

interface DataPhotoVaultModalProps {
  isOpen: boolean;
  onClose: () => void;
  savedPhotos: SavedPhotoAsset[];
  orders: TrackedOrder[];
  returns: SavedReturnRequest[];
  cartItems: CartItem[];
  currency: CurrencyCode;
  aiDescriptions: Record<string, ProductAIContent>;
}

function isActivePhotoAsset(url: string): boolean {
  // Exclude deleted legacy local .jpg/.jpeg assets so broken thumbnails never appear
  if (url.startsWith('/assets/aistudio/') && /\.(jpe?g)$/i.test(url)) {
    return false;
  }
  return true;
}

export function DataPhotoVaultModal({
  isOpen,
  onClose,
  savedPhotos,
  orders,
  returns,
  cartItems,
  currency,
  aiDescriptions,
}: DataPhotoVaultModalProps) {
  const { user, isVerified, isAdmin, authBusy, authError, signInWithGoogle, signOutUser } =
    useFirebase();
  const [activeTab, setActiveTab] = useState<VaultTab>('photos');

  const [showAddPhoto, setShowAddPhoto] = useState(false);
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoCategory, setPhotoCategory] = useState<PhotoCategory>('gallery');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const validSavedPhotos = savedPhotos.filter((p) => isActivePhotoAsset(p.url));
  const displayPhotos: (SavedPhotoAsset | (typeof DEFAULT_STOREFRONT_PHOTOS)[number])[] =
    validSavedPhotos.length > 0 ? validSavedPhotos : DEFAULT_STOREFRONT_PHOTOS;

  const handleSeedAllPhotos = async () => {
    if (!user || !isAdmin) return;
    setPhotoBusy(true);
    setActionError(null);
    setActionMessage(null);
    try {
      const added = await seedDefaultPhotosToFirestore(user.uid);
      setActionMessage(
        added > 0
          ? `Saved ${added} storefront photos to cloud storage.`
          : 'All 6 updated storefront photos are already saved in cloud storage.'
      );
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Unable to save storefront photos.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleAddPhoto = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setActionError(null);
    setActionMessage(null);

    if (!isValidPhotoUrl(photoUrl)) {
      setActionError(
        'Enter an optimized relative path (/assets/...) or secure HTTPS image URL (https://...).'
      );
      return;
    }

    setPhotoBusy(true);
    try {
      await savePhotoToFirestore(user.uid, {
        title: photoTitle,
        caption: photoCaption,
        url: photoUrl,
        category: photoCategory,
        sortOrder: validSavedPhotos.length + 1,
        active: true,
      });
      setPhotoTitle('');
      setPhotoCaption('');
      setPhotoUrl('');
      setPhotoCategory('gallery');
      setShowAddPhoto(false);
      setActionMessage('Photo saved and synced to cloud storage.');
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Could not save photo.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    if (!isAdmin) return;
    setPhotoBusy(true);
    setActionError(null);
    setActionMessage(null);
    try {
      await deletePhotoFromFirestore(photoId);
      setActionMessage('Photo removed from cloud catalog.');
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Could not delete photo.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleExportBackup = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      store: 'Skinfusion',
      account: user
        ? {
            uid: user.uid,
            displayName: user.displayName,
            email: user.email,
            currency,
          }
        : null,
      photos: displayPhotos,
      catalogDescriptions: aiDescriptions,
      savedBag: cartItems,
      orders,
      returns,
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `skinfusion-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setActionMessage('Downloaded complete Skinfusion data & photo backup.');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0E3B2B]/45 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Account, Saved Data & Storefront Photos"
    >
      <div className="bg-[#F8FCF9] border border-[#D1E7DC] rounded-sm w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-6 py-5 bg-[#EBF8F2] border-b border-[#D1E7DC] flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0D9488]">
              Skinfusion Cloud Vault
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl text-[#0E3B2B] font-normal tracking-tight">
              Account, Saved Data &amp; Photos
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close vault"
            className="w-9 h-9 rounded-sm bg-[#FFFFFF] border border-[#D1E7DC] text-[#3E5C50] hover:text-[#0E3B2B] flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-4 bg-[#FFFFFF] border-b border-[#D1E7DC] flex flex-wrap items-center justify-between gap-4">
          {user && isVerified ? (
            <div className="flex items-center gap-3 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account'}
                  className="w-9 h-9 rounded-full border border-[#D1E7DC] object-cover shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-[#EBF8F2] text-[#0D9488] font-semibold text-sm flex items-center justify-center shrink-0">
                  {(user.displayName || user.email || 'S').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0E3B2B] truncate">
                  {user.displayName || 'Skinfusion Account'}
                  {isAdmin && (
                    <span className="ml-2 text-[10px] font-semibold uppercase tracking-wider text-[#0D9488]">
                      · Store Admin
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-[#3E5C50] truncate">
                  {user.email} · Bag, orders, returns &amp; reviews sync automatically
                </p>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-xs font-semibold text-[#0E3B2B]">
                Sign in with Google to save your data across devices
              </p>
              <p className="text-[11px] text-[#3E5C50]">
                Keep your shopping bag, orders, returns, reviews, and storefront photos synced in Firebase.
              </p>
            </div>
          )}

          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={signOutUser}
                disabled={authBusy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm text-xs font-semibold text-[#3E5C50] bg-[#EBF8F2] hover:bg-[#D1E7DC] transition-colors disabled:opacity-60"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                disabled={authBusy}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-sm text-xs font-semibold text-[#F8FCF9] bg-[#0E3B2B] hover:bg-[#0D9488] transition-colors disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{authBusy ? 'Signing In...' : 'Sign In with Google'}</span>
              </button>
            )}
          </div>
        </div>

        {(authError || actionError || actionMessage) && (
          <div className="px-6 pt-3">
            {(authError || actionError) && (
              <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-sm px-3.5 py-2">
                {authError || actionError}
              </p>
            )}
            {actionMessage && (
              <p className="text-xs text-[#0E3B2B] bg-[#EBF8F2] border border-[#D1E7DC] rounded-sm px-3.5 py-2">
                {actionMessage}
              </p>
            )}
          </div>
        )}

        <div className="px-6 pt-4 pb-3 border-b border-[#D1E7DC] flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-[#FFFFFF] rounded-sm border border-[#D1E7DC]">
            {(
              [
                { id: 'photos', label: `Photos (${displayPhotos.length})` },
                { id: 'orders', label: `Orders (${orders.length})` },
                { id: 'returns', label: `Returns (${returns.length})` },
                { id: 'backup', label: 'Export Backup' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-sm text-xs font-semibold transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#0E3B2B] text-[#F8FCF9]'
                    : 'text-[#3E5C50] hover:text-[#0E3B2B]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'photos' && isAdmin && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSeedAllPhotos}
                disabled={photoBusy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-semibold text-[#0D9488] bg-[#EBF8F2] hover:bg-[#D1E7DC] border border-[#D1E7DC] transition-colors disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${photoBusy ? 'animate-spin' : ''}`} />
                <span>Sync All 6 Photos</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAddPhoto((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-semibold text-[#F8FCF9] bg-[#0E3B2B] hover:bg-[#0D9488] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddPhoto ? 'Close Form' : 'Add Photo URL'}</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {activeTab === 'photos' && (
            <>
              {showAddPhoto && isAdmin && (
                <form
                  onSubmit={handleAddPhoto}
                  className="bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm p-5 space-y-4"
                >
                  <h3 className="text-sm font-semibold text-[#0E3B2B]">
                    Save New Storefront Photo
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <label className="block">
                      <span className="block text-[11px] font-medium text-[#0E3B2B] mb-1">
                        Title
                      </span>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={photoTitle}
                        onChange={(e) => setPhotoTitle(e.target.value)}
                        placeholder="e.g. Close-up Matte Edge Texture"
                        className="w-full px-3 py-2 rounded-sm border border-[#D1E7DC] text-xs text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-[11px] font-medium text-[#0E3B2B] mb-1">
                        Placement Category
                      </span>
                      <select
                        value={photoCategory}
                        onChange={(e) => setPhotoCategory(e.target.value as PhotoCategory)}
                        className="w-full px-3 py-2 rounded-sm border border-[#D1E7DC] bg-white text-xs text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                      >
                        {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label className="block">
                    <span className="block text-[11px] font-medium text-[#0E3B2B] mb-1">
                      Photo URL (/assets/... or https://...)
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={600}
                      value={photoUrl}
                      onChange={(e) => setPhotoUrl(e.target.value)}
                      placeholder="https://example.com/photo.png or /assets/aistudio/..."
                      className="w-full px-3 py-2 rounded-sm border border-[#D1E7DC] font-mono text-xs text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[11px] font-medium text-[#0E3B2B] mb-1">
                      Caption / Alt Text
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={400}
                      value={photoCaption}
                      onChange={(e) => setPhotoCaption(e.target.value)}
                      placeholder="Describe the photo for shoppers and accessibility"
                      className="w-full px-3 py-2 rounded-sm border border-[#D1E7DC] text-xs text-[#0E3B2B] focus:outline-none focus:border-[#0D9488]"
                    />
                  </label>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddPhoto(false)}
                      className="px-3.5 py-2 text-xs font-medium text-[#3E5C50]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={photoBusy}
                      className="px-4 py-2 rounded-sm text-xs font-semibold text-[#FFFFFF] bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60"
                    >
                      {photoBusy ? 'Saving...' : 'Save Photo'}
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {displayPhotos.map((photo) => {
                  const isInCloud = validSavedPhotos.some((p) => p.id === photo.id);
                  return (
                    <div
                      key={photo.id}
                      className="bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm overflow-hidden flex flex-col"
                    >
                      <div className="aspect-square bg-[#EBF8F2] overflow-hidden">
                        <SafeImage
                          src={photo.url}
                          alt={photo.caption}
                          className="w-full h-full object-cover object-center"
                        />
                      </div>
                      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#0D9488]">
                              {CATEGORY_LABELS[photo.category]}
                            </span>
                            <span className="text-[10px] font-mono text-[#617F72]">
                              {isInCloud ? 'Cloud Saved' : 'Active Asset'}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-[#0E3B2B] leading-snug">
                            {photo.title}
                          </p>
                          <p className="text-[11px] text-[#3E5C50] mt-1 line-clamp-2">
                            {photo.caption}
                          </p>
                        </div>
                        {isAdmin && isInCloud && (
                          <div className="pt-2 border-t border-[#D1E7DC] flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleDeletePhoto(photo.id)}
                              disabled={photoBusy}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B91C1C] hover:underline disabled:opacity-50"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Remove</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-3">
              {orders.length === 0 ? (
                <div className="bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm p-8 text-center">
                  <Package className="w-7 h-7 text-[#0D9488] mx-auto mb-2" />
                  <p className="text-sm font-semibold text-[#0E3B2B]">No saved orders yet</p>
                  <p className="text-xs text-[#3E5C50] mt-1">
                    {user
                      ? 'Completed checkouts automatically save here with your receipt details.'
                      : 'Sign in with Google to save and view your orders across devices.'}
                  </p>
                </div>
              ) : (
                orders.map((order) => (
                  <div
                    key={order.trackingNumber}
                    className="bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-mono text-xs font-semibold text-[#0E3B2B]">
                        {order.trackingNumber}
                      </p>
                      <p className="text-xs text-[#3E5C50] mt-0.5">
                        {order.customerName} · {order.destinationCountry} · {order.totalChargedDisplay}
                      </p>
                      <p className="text-[11px] text-[#617F72] mt-0.5">
                        {order.items.map((it) => `${it.quantity}× ${it.variantLabel}`).join(' · ')}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-[#0D9488]">
                      Confirmed · {order.estimatedDelivery}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'returns' && (
            <div className="space-y-3">
              {returns.length === 0 ? (
                <div className="bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm p-8 text-center">
                  <RefreshCw className="w-7 h-7 text-[#0D9488] mx-auto mb-2" />
                  <p className="text-sm font-semibold text-[#0E3B2B]">
                    No saved return requests
                  </p>
                  <p className="text-xs text-[#3E5C50] mt-1">
                    {user
                      ? 'Any 30-day return authorizations you submit will appear here.'
                      : 'Sign in with Google to save and view your return requests.'}
                  </p>
                </div>
              ) : (
                returns.map((ret) => (
                  <div
                    key={ret.rmaNumber}
                    className="bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-mono text-xs font-semibold text-[#0E3B2B]">
                        {ret.rmaNumber} · Order {ret.orderNumber}
                      </p>
                      <p className="text-xs text-[#3E5C50] mt-0.5">{ret.reason}</p>
                      {ret.notes && (
                        <p className="text-[11px] text-[#617F72] mt-0.5">{ret.notes}</p>
                      )}
                    </div>
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[#0D9488]">
                      {ret.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'backup' && (
            <div className="bg-[#FFFFFF] border border-[#D1E7DC] rounded-sm p-6 space-y-5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-sm bg-[#EBF8F2] text-[#0D9488] flex items-center justify-center shrink-0">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#0E3B2B]">
                    Complete App Data &amp; Storefront Photo Archive
                  </h3>
                  <p className="text-xs text-[#3E5C50] leading-relaxed mt-1">
                    All storefront photos, AI product descriptions, customer reviews, shopping bags, orders, and 30-day return requests are persisted in Firebase Firestore. You can also download a full JSON snapshot at any time.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3.5 rounded-sm bg-[#F8FCF9] border border-[#D1E7DC]">
                  <p className="font-mono text-lg font-bold text-[#0E3B2B]">
                    {displayPhotos.length}
                  </p>
                  <p className="text-[11px] text-[#3E5C50]">Storefront Photos</p>
                </div>
                <div className="p-3.5 rounded-sm bg-[#F8FCF9] border border-[#D1E7DC]">
                  <p className="font-mono text-lg font-bold text-[#0E3B2B]">{orders.length}</p>
                  <p className="text-[11px] text-[#3E5C50]">Saved Orders</p>
                </div>
                <div className="p-3.5 rounded-sm bg-[#F8FCF9] border border-[#D1E7DC]">
                  <p className="font-mono text-lg font-bold text-[#0E3B2B]">{returns.length}</p>
                  <p className="text-[11px] text-[#3E5C50]">Return RMAs</p>
                </div>
                <div className="p-3.5 rounded-sm bg-[#F8FCF9] border border-[#D1E7DC]">
                  <p className="font-mono text-lg font-bold text-[#0E3B2B]">
                    {cartItems.reduce((sum, item) => sum + item.quantity, 0)}
                  </p>
                  <p className="text-[11px] text-[#3E5C50]">Items in Bag</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-sm text-xs font-semibold uppercase tracking-[0.1em] text-[#F8FCF9] bg-[#0E3B2B] hover:bg-[#0D9488] transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download Full Data &amp; Photos Backup (.json)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
