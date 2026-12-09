import { useEffect, useState } from 'react';
import {
  Backpack,
  BookOpen,
  Briefcase,
  Package,
  Palette,
  PenTool,
  type LucideIcon,
} from 'lucide-react';

export interface CategoryMeta {
  normalizedLabel: string;
  icon: LucideIcon;
  defaultImage: string;
  iconBgClass: string;
  iconColorClass: string;
}

const NOTEBOOK_IMAGE = '/src/assets/images/stationery_notebook_1796798244859.jpg';
const WRITING_IMAGE = '/src/assets/images/stationery_writing_pens_1796798244446.jpg';
const ART_IMAGE = '/src/assets/images/stationery_art_drafting_1796798244811.jpg';
const OFFICE_IMAGE = '/src/assets/images/stationery_office_supplies_1796798246230.jpg';
const SCHOOL_IMAGE = '/src/assets/images/stationery_school_essentials_1796798245278.jpg';
const ACCESSORIES_IMAGE = '/src/assets/images/stationery_accessories_1796798244248.jpg';

export function getCategoryMeta(category: string): CategoryMeta {
  switch (category) {
    case 'Notebooks & Paper':
      return {
        normalizedLabel: 'Notebooks & Paper',
        icon: BookOpen,
        defaultImage: NOTEBOOK_IMAGE,
        iconBgClass: 'bg-[#477BFF]/15 border-[#477BFF]/35',
        iconColorClass: 'text-[#7AA3FF]',
      };
    case 'Writing Supplies':
    case 'Pens & Writing':
      return {
        normalizedLabel: category === 'Pens & Writing' ? 'Writing Supplies' : category,
        icon: PenTool,
        defaultImage: WRITING_IMAGE,
        iconBgClass: 'bg-[#986BFF]/15 border-[#986BFF]/35',
        iconColorClass: 'text-[#C0A2FF]',
      };
    case 'School Essentials':
      return {
        normalizedLabel: 'School Essentials',
        icon: Backpack,
        defaultImage: SCHOOL_IMAGE,
        iconBgClass: 'bg-[#35C99A]/15 border-[#35C99A]/35',
        iconColorClass: 'text-[#35C99A]',
      };
    case 'Art Supplies':
    case 'Art & Drafting':
      return {
        normalizedLabel: 'Art Supplies',
        icon: Palette,
        defaultImage: ART_IMAGE,
        iconBgClass: 'bg-[#FFC66D]/15 border-[#FFC66D]/35',
        iconColorClass: 'text-[#FFC66D]',
      };
    case 'Office Supplies':
    case 'Desk & Office':
    case 'Filing & Folders':
      return {
        normalizedLabel: 'Office Supplies',
        icon: Briefcase,
        defaultImage: OFFICE_IMAGE,
        iconBgClass: 'bg-[#36C9E8]/15 border-[#36C9E8]/35',
        iconColorClass: 'text-[#36C9E8]',
      };
    case 'Accessories':
    default:
      return {
        normalizedLabel: 'Accessories',
        icon: Package,
        defaultImage: ACCESSORIES_IMAGE,
        iconBgClass: 'bg-[#FF647C]/15 border-[#FF647C]/35',
        iconColorClass: 'text-[#FF8599]',
      };
  }
}

export function getDefaultImageForProduct(
  name: string,
  sku: string,
  category: string
): string {
  const lowerName = name.toLowerCase();
  const upperSku = sku.toUpperCase();

  if (lowerName.includes('backpack') || lowerName.includes('bag')) {
    return SCHOOL_IMAGE;
  }
  if (
    lowerName.includes('sticky') ||
    lowerName.includes('highlighter') ||
    lowerName.includes('sharpener') ||
    lowerName.includes('eraser')
  ) {
    return ACCESSORIES_IMAGE;
  }
  if (
    upperSku.startsWith('NB') ||
    upperSku.startsWith('AP') ||
    lowerName.includes('notebook') ||
    lowerName.includes('paper')
  ) {
    return NOTEBOOK_IMAGE;
  }
  if (
    upperSku.startsWith('GP') ||
    upperSku.startsWith('MP') ||
    lowerName.includes('pen') ||
    lowerName.includes('pencil')
  ) {
    return WRITING_IMAGE;
  }
  if (
    upperSku.startsWith('GB') ||
    lowerName.includes('geometry') ||
    lowerName.includes('paint') ||
    lowerName.includes('sketch')
  ) {
    return ART_IMAGE;
  }
  if (
    upperSku.startsWith('DF') ||
    lowerName.includes('folder') ||
    lowerName.includes('binder')
  ) {
    return OFFICE_IMAGE;
  }

  return getCategoryMeta(category).defaultImage;
}

export function CategoryLabel({
  category,
  compact = false,
}: {
  category: string;
  compact?: boolean;
}) {
  const meta = getCategoryMeta(category);
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-medium min-w-0 ${meta.iconBgClass} ${meta.iconColorClass}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span className={compact ? 'truncate' : ''}>{meta.normalizedLabel}</span>
    </span>
  );
}

interface ProductThumbnailProps {
  name: string;
  sku?: string;
  category?: string;
  imageUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ProductThumbnailProps['size']>, string> = {
  xs: 'w-8 h-8 rounded-lg',
  sm: 'w-10 h-10 rounded-xl',
  md: 'w-12 h-12 rounded-xl',
  lg: 'w-16 h-16 rounded-2xl',
};

const ICON_SIZE_CLASSES: Record<
  NonNullable<ProductThumbnailProps['size']>,
  string
> = {
  xs: 'w-4 h-4',
  sm: 'w-5 h-5',
  md: 'w-6 h-6',
  lg: 'w-7 h-7',
};

export function ProductThumbnail({
  name,
  sku = '',
  category = 'Accessories',
  imageUrl,
  size = 'sm',
  className = '',
}: ProductThumbnailProps) {
  const meta = getCategoryMeta(category);
  const Icon = meta.icon;
  const fallbackSrc = getDefaultImageForProduct(name, sku, category);
  const initialSrc = imageUrl && imageUrl.trim() ? imageUrl.trim() : fallbackSrc;

  const [activeSrc, setActiveSrc] = useState<string>(initialSrc);
  const [hasFailedAll, setHasFailedAll] = useState(false);

  useEffect(() => {
    setActiveSrc(
      imageUrl && imageUrl.trim() ? imageUrl.trim() : fallbackSrc
    );
    setHasFailedAll(false);
  }, [imageUrl, fallbackSrc]);

  const handleError = () => {
    if (activeSrc !== fallbackSrc) {
      setActiveSrc(fallbackSrc);
    } else {
      setHasFailedAll(true);
    }
  };

  if (hasFailedAll) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} ${meta.iconBgClass} border flex items-center justify-center shrink-0 ${className}`}
        title={`${name} (${meta.normalizedLabel})`}
      >
        <Icon
          className={`${ICON_SIZE_CLASSES[size]} ${meta.iconColorClass}`}
          aria-hidden="true"
        />
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} overflow-hidden border border-[#303B5C] bg-[#222D4A] shadow-sm shrink-0 group-hover:border-[#477BFF]/70 transition-all duration-200 ${className}`}
    >
      <img
        src={activeSrc}
        alt={name}
        referrerPolicy="no-referrer"
        onError={handleError}
        className="w-full h-full object-cover aspect-square transition-transform duration-300 group-hover:scale-105"
      />
    </div>
  );
}
