import React from 'react';
import {
  Briefcase,
  Folder,
  HeartPulse,
  GraduationCap,
  Package,
  ShoppingBag,
  Star,
  User,
  Wallet,
  Users,
  Sparkles,
  Tag,
} from 'lucide-react';

interface Props {
  name?: string;
  className?: string;
  style?: React.CSSProperties;
}

export const CategoryIcon: React.FC<Props> = ({ name, className = 'w-4 h-4', style }) => {
  switch ((name || '').toLowerCase()) {
    case 'star':
      return <Star className={className} style={style} />;
    case 'briefcase':
      return <Briefcase className={className} style={style} />;
    case 'package':
      return <Package className={className} style={style} />;
    case 'user':
      return <User className={className} style={style} />;
    case 'shopping':
      return <ShoppingBag className={className} style={style} />;
    case 'wallet':
      return <Wallet className={className} style={style} />;
    case 'health':
      return <HeartPulse className={className} style={style} />;
    case 'study':
      return <GraduationCap className={className} style={style} />;
    case 'clients':
      return <Users className={className} style={style} />;
    case 'sparkles':
      return <Sparkles className={className} style={style} />;
    case 'tag':
      return <Tag className={className} style={style} />;
    default:
      return <Folder className={className} style={style} />;
  }
};
