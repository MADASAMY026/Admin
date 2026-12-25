import React from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShieldCheck, X } from 'lucide-react-native';
import { PortalId } from '../types';
import { TRACKER_CONFIGS } from '../data/trackersData';
import { useLanguage } from '../i18n/LanguageContext';
import { SectionIcon } from './SectionIcon';

interface PortalSidebarContentProps {
  activePortal: PortalId;
  onSelectPortal: (id: PortalId) => void;
  onClose?: () => void;
  isDrawer?: boolean;
}

export const PortalSidebarContent: React.FC<PortalSidebarContentProps> = ({
  activePortal,
  onSelectPortal,
  onClose,
  isDrawer = false,
}) => {
  const { t } = useLanguage();
  const handleSelect = (id: PortalId) => {
    onSelectPortal(id);
    onClose?.();
  };

  return (
    <View className="flex-1 bg-white border-r border-slate-200">
      {/* Header */}
      <View className="px-4 py-4 border-b border-slate-200 flex-row items-center justify-between">
        <View className="flex-row items-center gap-2.5 flex-1 min-w-0">
          <View className="w-9 h-9 rounded-xl bg-maroon items-center justify-center shrink-0">
            <Text className="text-white text-xs font-extrabold">DH</Text>
          </View>
          <View className="flex-1 min-w-0">
            <Text
              numberOfLines={1}
              className="text-[15px] font-extrabold text-slate-900"
            >
              {t.adminPortal}
            </Text>
            <Text
              numberOfLines={1}
              className="text-[11px] font-medium text-slate-500"
            >
              {t.portalSubtitle}
            </Text>
          </View>
        </View>

        {isDrawer && onClose ? (
          <Pressable
            onPress={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center active:bg-slate-200"
            accessibilityLabel="Close navigation menu"
          >
            <X size={16} color="#475569" />
          </Pressable>
        ) : null}
      </View>

      <ScrollView className="flex-1 px-3 py-3" showsVerticalScrollIndicator={false}>
        {/* Domain Head Section */}
        <Text className="px-2.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {t.verificationPortal}
        </Text>
        <Pressable
          onPress={() => handleSelect('domain-head')}
          className={`flex-row items-center gap-2.5 px-3 py-2.5 rounded-xl mb-4 ${
            activePortal === 'domain-head'
              ? 'bg-maroon-soft border border-maroon-border'
              : 'active:bg-slate-100'
          }`}
        >
          <ShieldCheck
            size={18}
            color={activePortal === 'domain-head' ? '#7b0323' : '#475569'}
          />
          <Text
            numberOfLines={1}
            className={`text-[13.5px] flex-1 ${
              activePortal === 'domain-head'
                ? 'font-bold text-maroon'
                : 'font-semibold text-slate-700'
            }`}
          >
            {t.domainHead}
          </Text>
        </Pressable>

        {/* Department Trackers Section */}
        <Text className="px-2.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {t.staffTrackers} ({TRACKER_CONFIGS.length})
        </Text>
        <View className="gap-1 pb-6">
          {TRACKER_CONFIGS.map((cfg) => {
            const isActive = activePortal === cfg.id;
            return (
              <Pressable
                key={cfg.id}
                onPress={() => handleSelect(cfg.id)}
                className={`flex-row items-center gap-2.5 px-3 py-2.5 rounded-xl ${
                  isActive
                    ? 'bg-maroon-soft border border-maroon-border'
                    : 'active:bg-slate-100'
                }`}
              >
                <SectionIcon
                  name={cfg.icon}
                  size={17}
                  color={isActive ? '#7b0323' : '#64748b'}
                />
                <Text
                  numberOfLines={2}
                  className={`text-[13.5px] flex-1 ${
                    isActive
                      ? 'font-bold text-maroon'
                      : 'font-medium text-slate-700'
                  }`}
                >
                  {cfg.shortName}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
};

interface PortalDrawerModalProps {
  visible: boolean;
  activePortal: PortalId;
  onSelectPortal: (id: PortalId) => void;
  onClose: () => void;
}

export const PortalDrawerModal: React.FC<PortalDrawerModalProps> = ({
  visible,
  activePortal,
  onSelectPortal,
  onClose,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 flex-row">
        <SafeAreaView className="w-[290px] max-w-[84%] h-full bg-white shadow-2xl">
          <PortalSidebarContent
            activePortal={activePortal}
            onSelectPortal={onSelectPortal}
            onClose={onClose}
            isDrawer
          />
        </SafeAreaView>
        <Pressable
          onPress={onClose}
          className="flex-1 bg-slate-900/45"
          accessibilityLabel="Close drawer backdrop"
        />
      </View>
    </Modal>
  );
};
