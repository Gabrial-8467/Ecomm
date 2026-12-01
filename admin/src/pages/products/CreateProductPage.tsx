import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../../services/api/client.js';
import { Category, Brand } from '../../types/index.js';
import { Plus, Trash2, ArrowLeft, Layers, Image as ImageIcon, UploadCloud, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface VariantForm {
  name: string;
  sku: string;
  price: number;
  compareAtPrice?: number;
  weight?: number;
  initialStock: number;
  lowStockThreshold: number;
}

interface SpecForm {
  groupName: string;
  name: string;
  value: string;
}

export const CreateProductPage: React.FC = () => {
  const navigate = useNavigate();

  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);

  // Form State
  const [name, setName] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [status, setStatus] = useState<'DRAFT' | 'ACTIVE'>('ACTIVE');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isBestSeller, setIsBestSeller] = useState(false);

  // Images
  const [imageUrl, setImageUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [images, setImages] = useState<string[]>([
    'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80',
  ]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append('images', files[i]);
    }

    try {
      const res = await api.post('/upload/images', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const uploadedData = res.data?.data;
      if (Array.isArray(uploadedData)) {
        const newUrls = uploadedData.map((item: any) => item.url);
        setImages((prev) => [...prev, ...newUrls]);
        toast.success(`Successfully uploaded ${newUrls.length} image(s)!`);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to upload images');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  // Variants (at least one is required)
  const [variants, setVariants] = useState<VariantForm[]>([
    {
      name: 'Default',
      sku: 'SKU-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
      price: 9999,
      compareAtPrice: 12999,
      weight: 15,
      initialStock: 10,
      lowStockThreshold: 3,
    },
  ]);

  // Dynamic Specifications
  const [specs, setSpecs] = useState<SpecForm[]>([
    { groupName: 'General', name: 'Material', value: 'Solid Wood' },
    { groupName: 'General', name: 'Warranty', value: '3 Years' },
  ]);

  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    async function loadMeta() {
      try {
        const [cRes, bRes] = await Promise.all([
          api.get('/categories'),
          api.get('/brands'),
        ]);
        setCategories(cRes.data?.data || []);
        setBrands(bRes.data?.data || []);
        if (cRes.data?.data?.[0]) setCategoryId(cRes.data.data[0].id);
      } catch (err) {
        console.error('Failed to load categories/brands:', err);
      }
    }
    loadMeta();
  }, []);

  const handleAddVariant = () => {
    setVariants([
      ...variants,
      {
        name: 'Option ' + (variants.length + 1),
        sku: 'SKU-' + Math.random().toString(36).substring(2, 7).toUpperCase(),
        price: 9999,
        compareAtPrice: 12999,
        initialStock: 5,
        lowStockThreshold: 2,
      },
    ]);
  };

  const handleRemoveVariant = (index: number) => {
    if (variants.length === 1) {
      toast.error('At least one variant or default SKU is required.');
      return;
    }
    setVariants(variants.filter((_, i) => i !== index));
  };

  const handleAddSpec = () => {
    setSpecs([...specs, { groupName: 'General', name: '', value: '' }]);
  };

  const handleRemoveSpec = (index: number) => {
    setSpecs(specs.filter((_, i) => i !== index));
  };

  const handleAddImage = () => {
    if (!imageUrl.trim()) return;
    setImages([...images, imageUrl.trim()]);
    setImageUrl('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Product name is required');
      return;
    }
    if (!categoryId) {
      toast.error('Please select a category');
      return;
    }
    if (variants.length === 0) {
      toast.error('Please define at least one variant');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post('/products', {
        name,
        shortDescription,
        description,
        categoryId,
        brandId: brandId || undefined,
        status,
        isFeatured,
        isBestSeller,
        images: images.map((url, idx) => ({
          url,
          isPrimary: idx === 0,
          sortOrder: idx,
        })),
        variants: variants.map((v) => ({
          name: v.name,
          sku: v.sku.toUpperCase(),
          price: Number(v.price),
          compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : undefined,
          weight: v.weight ? Number(v.weight) : undefined,
          initialStock: Number(v.initialStock),
          lowStockThreshold: Number(v.lowStockThreshold),
        })),
        specifications: specs.filter((s) => s.name && s.value),
      });

      toast.success('Product and variants created successfully!');
      navigate('/products');
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to create product');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-6xl space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200">
        <div className="flex items-center gap-3.5">
          <Link
            to="/products"
            className="p-2 text-zinc-500 hover:text-zinc-950 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-50 transition-colors"
            aria-label="Back to products"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
              Create Showroom Product
            </h1>
            <p className="text-xs text-zinc-500 mt-0.5">
              Define specifications, product photos, SKU variants, and initial warehouse inventory
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Main Content (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Basic Information */}
          <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
            <h2 className="text-sm font-semibold text-zinc-950 pb-3 border-b border-zinc-100">
              Product Details
            </h2>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-1.5">
                Product Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Royal 3-Door Solid Wood Wardrobe Almirah"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full text-sm px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 focus:bg-white transition-colors"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-1.5">
                Short Description (Card Subtitle)
              </label>
              <input
                type="text"
                placeholder="Brief highlighted benefit (e.g. 5-Star AI Inverter with 100% Copper Condenser)"
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                className="w-full text-sm px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 focus:bg-white transition-colors"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-1.5">
                Detailed Description
              </label>
              <textarea
                rows={4}
                placeholder="Full showroom product overview, craftsmanship, dimensions and details..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full text-sm p-3.5 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 focus:bg-white transition-colors"
              />
            </div>
          </div>

          {/* 2. Variants & Inventory (Mandatory) */}
          <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div>
                <h2 className="text-sm font-semibold text-zinc-950 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-amber-600" />
                  <span>Variants &amp; Warehouse Stock</span>
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Each option has an independent SKU, price, and tracked stock count
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddVariant}
                className="px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded-lg text-xs font-semibold flex items-center gap-1 border border-zinc-200 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Variant
              </button>
            </div>

            <div className="space-y-4">
              {variants.map((v, idx) => (
                <div
                  key={idx}
                  className="p-4 bg-zinc-50/80 rounded-xl border border-zinc-200/80 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-zinc-700 uppercase tracking-wider">
                      Variant #{idx + 1}
                    </span>
                    {variants.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveVariant(idx)}
                        className="text-zinc-400 hover:text-rose-600 p-1 rounded-md hover:bg-rose-50 transition-colors cursor-pointer"
                        aria-label={`Remove variant ${idx + 1}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase text-zinc-600 mb-1">
                        Variant Name
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Walnut Finish"
                        value={v.name}
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].name = e.target.value;
                          setVariants(copy);
                        }}
                        className="w-full text-xs px-3 py-2 bg-white border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:border-amber-600"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase text-zinc-600 mb-1">
                        SKU *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. ALM-ROYAL-01"
                        value={v.sku}
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].sku = e.target.value.toUpperCase();
                          setVariants(copy);
                        }}
                        className="w-full text-xs px-3 py-2 bg-white border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:border-amber-600 font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase text-zinc-600 mb-1">
                        Selling Price (₹)
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={v.price}
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].price = Number(e.target.value);
                          setVariants(copy);
                        }}
                        className="w-full text-xs px-3 py-2 bg-white border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:border-amber-600 tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase text-zinc-600 mb-1">
                        Compare MRP (₹)
                      </label>
                      <input
                        type="number"
                        placeholder="Original MRP"
                        value={v.compareAtPrice || ''}
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].compareAtPrice = e.target.value ? Number(e.target.value) : undefined;
                          setVariants(copy);
                        }}
                        className="w-full text-xs px-3 py-2 bg-white border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:border-amber-600 tabular-nums"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase text-zinc-600 mb-1">
                        Initial Stock
                      </label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={v.initialStock}
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].initialStock = Number(e.target.value);
                          setVariants(copy);
                        }}
                        className="w-full text-xs px-3 py-2 bg-white border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:border-amber-600 tabular-nums"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase text-zinc-600 mb-1">
                        Low Stock Limit
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={v.lowStockThreshold}
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].lowStockThreshold = Number(e.target.value);
                          setVariants(copy);
                        }}
                        className="w-full text-xs px-3 py-2 bg-white border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:border-amber-600 tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Dynamic Specifications */}
          <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div>
                <h2 className="text-sm font-semibold text-zinc-950">Specifications</h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Dimensions, wood finish, BEE energy stars, warranty terms
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddSpec}
                className="px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded-lg text-xs font-semibold flex items-center gap-1 border border-zinc-200 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Spec
              </button>
            </div>

            <div className="space-y-2.5">
              {specs.map((s, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    placeholder="Group (e.g. Dimensions)"
                    value={s.groupName}
                    onChange={(e) => {
                      const copy = [...specs];
                      copy[idx].groupName = e.target.value;
                      setSpecs(copy);
                    }}
                    className="sm:col-span-4 text-xs px-3 py-2 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:border-amber-600 focus:bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Name (e.g. Height)"
                    value={s.name}
                    onChange={(e) => {
                      const copy = [...specs];
                      copy[idx].name = e.target.value;
                      setSpecs(copy);
                    }}
                    className="sm:col-span-3 text-xs px-3 py-2 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:border-amber-600 focus:bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Value (e.g. 6.5 Feet)"
                    value={s.value}
                    onChange={(e) => {
                      const copy = [...specs];
                      copy[idx].value = e.target.value;
                      setSpecs(copy);
                    }}
                    className="sm:col-span-4 text-xs px-3 py-2 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:border-amber-600 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveSpec(idx)}
                    className="sm:col-span-1 p-2 text-zinc-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors flex items-center justify-center cursor-pointer"
                    aria-label={`Remove specification ${idx + 1}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 4. Images */}
          <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div>
                <h2 className="text-sm font-semibold text-zinc-950 flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-amber-600" />
                  <span>Product Media</span>
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Upload high-resolution photos or paste external CDN URLs
                </p>
              </div>
              <label className="cursor-pointer px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors">
                {isUploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="w-3.5 h-3.5 text-amber-400" />
                )}
                <span>{isUploading ? 'Uploading...' : 'Upload Photos'}</span>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  disabled={isUploading}
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex gap-2">
              <input
                type="url"
                placeholder="Or paste image URL (Cloudinary / CDN)..."
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="flex-1 text-xs px-3.5 py-2 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:border-amber-600 focus:bg-white"
              />
              <button
                type="button"
                onClick={handleAddImage}
                className="px-4 py-2 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold rounded-lg border border-zinc-200 transition-colors cursor-pointer"
              >
                Add URL
              </button>
            </div>

            <div className="flex gap-3 flex-wrap">
              {images.map((img, idx) => (
                <div
                  key={idx}
                  className="relative w-24 h-24 rounded-xl overflow-hidden border border-zinc-200 group"
                >
                  <img src={img} alt="preview" className="w-full h-full object-cover" />
                  {idx === 0 && (
                    <span className="absolute bottom-1 left-1 bg-zinc-950/90 text-amber-400 text-[9px] font-semibold px-1.5 py-0.5 rounded">
                      Primary
                    </span>
                  )}
                  {images.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setImages(images.filter((_, i) => i !== idx))}
                      className="absolute top-1 right-1 w-5 h-5 bg-zinc-950/80 text-white rounded-full hover:bg-rose-600 transition-colors text-[10px] flex items-center justify-center cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Sidebar (4 cols) */}
        <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
          {/* Publish Card */}
          <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-zinc-950 pb-3 border-b border-zinc-100">
              Publish &amp; Visibility
            </h2>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-1.5">
                Storefront Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'DRAFT' | 'ACTIVE')}
                className="w-full text-xs font-medium px-3 py-2.5 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:border-amber-600 focus:bg-white"
              >
                <option value="ACTIVE">Active (Live on Storefront)</option>
                <option value="DRAFT">Draft (Hidden from Customers)</option>
              </select>
            </div>

            <div className="pt-2 space-y-2.5">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white font-semibold rounded-lg text-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? 'Creating Product...' : 'Save & Publish Product'}
              </button>
              <Link
                to="/products"
                className="block w-full py-2 text-center bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-200 font-semibold rounded-lg text-xs transition-colors"
              >
                Cancel
              </Link>
            </div>
          </div>

          {/* Organization Card */}
          <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-zinc-950 pb-3 border-b border-zinc-100">
              Organization
            </h2>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-1.5">
                Category *
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full text-xs font-medium px-3 py-2.5 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:border-amber-600 focus:bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600 mb-1.5">
                Brand
              </label>
              <select
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
                className="w-full text-xs font-medium px-3 py-2.5 bg-zinc-50 border border-zinc-200 text-zinc-900 rounded-lg focus:outline-none focus:border-amber-600 focus:bg-white"
              >
                <option value="">Showroom Handcrafted / In-House</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-2 border-t border-zinc-100 space-y-2.5">
              <label className="flex items-center gap-2.5 text-xs font-medium text-zinc-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="w-4 h-4 rounded text-amber-600 border-zinc-300 focus:ring-amber-500"
                />
                <span>Mark as Featured Product</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs font-medium text-zinc-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isBestSeller}
                  onChange={(e) => setIsBestSeller(e.target.checked)}
                  className="w-4 h-4 rounded text-amber-600 border-zinc-300 focus:ring-amber-500"
                />
                <span>Mark as Best Seller</span>
              </label>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};
