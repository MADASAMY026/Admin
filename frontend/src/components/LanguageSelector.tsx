import React, { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { ChevronDown, Globe } from 'lucide-react-native';
import { useLanguage } from '../i18n/LanguageContext';
import { AppLanguage } from '../i18n/translations';
import { SelectModal, SelectOption } from './SelectModal';

const LANGUAGE_OPTIONS: SelectOption[] = [
  { label: 'English', value: 'en' },
  { label: 'தமிழ் (Tamil)', value: 'ta' },
];

export const LanguageSelector: React.FC = () => {
  const { language, setLanguage, t } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        className="h-9 px-3 rounded-lg bg-white border border-slate-200 flex-row items-center gap-1.5 active:bg-slate-50"
        accessibilityLabel={t.selectLanguage}
      >
        <Globe size={15} color="#7b0323" />
        <Text className="text-xs font-semibold text-slate-900">
          {language === 'ta' ? 'தமிழ்' : 'English'}
        </Text>
        <ChevronDown size={14} color="#64748b" />
      </Pressable>

      <SelectModal
        visible={open}
        title={t.selectLanguage}
        options={LANGUAGE_OPTIONS}
        selectedValue={language}
        onSelect={(val) => setLanguage(val as AppLanguage)}
        onClose={() => setOpen(false)}
        accentColor="#7b0323"
      />
    </>
  );
};
