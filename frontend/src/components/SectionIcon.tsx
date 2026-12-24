import React from 'react';
import {
  Award,
  Calendar,
  ClipboardList,
  Clock,
  FileText,
  Globe,
  GraduationCap,
  Layers,
  Package,
  Repeat,
} from 'lucide-react-native';
import { SectionIconKey } from '../types';

interface SectionIconProps {
  name: SectionIconKey;
  size?: number;
  color?: string;
}

export const SectionIcon: React.FC<SectionIconProps> = ({
  name,
  size = 20,
  color = '#2563eb',
}) => {
  switch (name) {
    case 'graduation':
      return <GraduationCap size={size} color={color} strokeWidth={2.1} />;
    case 'repeat':
      return <Repeat size={size} color={color} strokeWidth={2.1} />;
    case 'calendar':
      return <Calendar size={size} color={color} strokeWidth={2.1} />;
    case 'layers':
      return <Layers size={size} color={color} strokeWidth={2.1} />;
    case 'package':
      return <Package size={size} color={color} strokeWidth={2.1} />;
    case 'globe':
      return <Globe size={size} color={color} strokeWidth={2.1} />;
    case 'file':
      return <FileText size={size} color={color} strokeWidth={2.1} />;
    case 'award':
      return <Award size={size} color={color} strokeWidth={2.1} />;
    case 'clipboard':
      return <ClipboardList size={size} color={color} strokeWidth={2.1} />;
    case 'clock':
    default:
      return <Clock size={size} color={color} strokeWidth={2.1} />;
  }
};
