import React, { useState } from 'react';
import { BowlFood, Carrot, Coffee, ForkKnife, Leaf } from '@phosphor-icons/react';

interface FoodThumbProps {
  name: string;
  imageUrl?: string;
}

function resolveOnlinePhoto(name: string): string | null {
  const n = name.toLowerCase();
  if (n.includes('ayam')) return 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=120&q=75';
  if (n.includes('nasi') || n.includes('lontong') || n.includes('kentang') || n.includes('singkong')) {
    return 'https://images.unsplash.com/photo-1516684732162-798a0062be99?auto=format&fit=crop&w=120&q=75';
  }
  if (n.includes('telur') || n.includes('omelet')) {
    return 'https://images.unsplash.com/photo-1506976785307-8732e854ad03?auto=format&fit=crop&w=120&q=75';
  }
  if (n.includes('tempe') || n.includes('tahu')) {
    return 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=120&q=75';
  }
  if (n.includes('ikan') || n.includes('udang') || n.includes('salmon')) {
    return 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=120&q=75';
  }
  if (n.includes('sapi') || n.includes('rendang') || n.includes('empal')) {
    return 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=120&q=75';
  }
  if (n.includes('bayam') || n.includes('sayur') || n.includes('kangkung') || n.includes('pecel') || n.includes('gado')) {
    return 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?auto=format&fit=crop&w=120&q=75';
  }
  if (n.includes('pisang') || n.includes('apel') || n.includes('buah') || n.includes('alpukat')) {
    return 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=120&q=75';
  }
  if (n.includes('kopi') || n.includes('teh') || n.includes('susu') || n.includes('jus')) {
    return 'https://images.unsplash.com/photo-1579722821273-0f6c7d44362f?auto=format&fit=crop&w=120&q=75';
  }
  return null;
}

function getFallbackVisual(name: string) {
  const n = name.toLowerCase();
  if (n.includes('kopi') || n.includes('teh') || n.includes('susu') || n.includes('jus')) {
    return { Icon: Coffee, cls: 'bg-warning-soft text-warning' };
  }
  if (n.includes('bayam') || n.includes('sayur') || n.includes('kangkung') || n.includes('pecel') || n.includes('gado')) {
    return { Icon: Leaf, cls: 'bg-tertiary-soft text-tertiary' };
  }
  if (n.includes('pisang') || n.includes('apel') || n.includes('alpukat') || n.includes('pepaya') || n.includes('buah')) {
    return { Icon: Carrot, cls: 'bg-primary-soft text-brand-on-soft' };
  }
  if (n.includes('soto') || n.includes('sop') || n.includes('nasi') || n.includes('oat')) {
    return { Icon: BowlFood, cls: 'bg-secondary-soft text-secondary' };
  }
  return { Icon: ForkKnife, cls: 'bg-surface-2 text-ink-2' };
}

export const FoodThumb: React.FC<FoodThumbProps> = ({ name, imageUrl }) => {
  const [failed, setFailed] = useState(false);
  const src = imageUrl || resolveOnlinePhoto(name);
  const canTryPhoto = Boolean(src) && !failed && (typeof navigator === 'undefined' || navigator.onLine);

  if (canTryPhoto && src) {
    return (
      <img
        src={src}
        alt={name}
        width={44}
        height={44}
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-11 h-11 rounded-xl object-cover bg-surface-2 border border-line shrink-0"
      />
    );
  }

  const { Icon, cls } = getFallbackVisual(name);
  return (
    <div
      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${cls}`}
      aria-hidden="true"
    >
      <Icon size={20} weight="bold" />
    </div>
  );
};
