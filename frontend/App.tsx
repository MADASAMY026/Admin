import './global.css';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { PortalId } from './src/types';
import { getTrackerConfig } from './src/data/trackersData';
import { loadActivePortal, saveActivePortal } from './src/services/storage';
import { useResponsive } from './src/hooks/useResponsive';
import { PortalDrawerModal, PortalSidebarContent } from './src/components/PortalSidebar';
import { LanguageProvider } from './src/i18n/LanguageContext';
import { DomainHeadScreen } from './src/screens/DomainHeadScreen';
import { DepartmentTrackerScreen } from './src/screens/DepartmentTrackerScreen';

function AppShell() {
  const { isDesktop } = useResponsive();
  const [activePortal, setActivePortal] = useState<PortalId>('domain-head');
  const [ready, setReady] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    loadActivePortal().then((portal) => {
      if (mounted) {
        setActivePortal(portal);
        setReady(true);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleSelectPortal = useCallback((id: PortalId) => {
    setActivePortal(id);
    void saveActivePortal(id);
  }, []);

  if (!ready) {
    return (
      <View className="flex-1 bg-slate-50 items-center justify-center">
        <ActivityIndicator size="large" color="#7b0323" />
      </View>
    );
  }

  const trackerConfig =
    activePortal === 'domain-head' ? undefined : getTrackerConfig(activePortal);

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      className="flex-1 bg-white"
    >
      <StatusBar style="dark" />
      <View className="flex-1 flex-row">
        {/* Persistent Desktop Sidebar */}
        {isDesktop ? (
          <View className="w-[272px] h-full shrink-0">
            <PortalSidebarContent
              activePortal={activePortal}
              onSelectPortal={handleSelectPortal}
            />
          </View>
        ) : null}

        {/* Active Portal Screen */}
        <View className="flex-1 min-w-0">
          {activePortal === 'domain-head' || !trackerConfig ? (
            <DomainHeadScreen
              onOpenPortalDrawer={() => setDrawerOpen(true)}
            />
          ) : (
            <DepartmentTrackerScreen
              key={trackerConfig.id}
              config={trackerConfig}
              onOpenPortalDrawer={() => setDrawerOpen(true)}
            />
          )}
        </View>
      </View>

      {/* Mobile & Tablet Slide-Over Portal Drawer */}
      {!isDesktop ? (
        <PortalDrawerModal
          visible={drawerOpen}
          activePortal={activePortal}
          onSelectPortal={handleSelectPortal}
          onClose={() => setDrawerOpen(false)}
        />
      ) : null}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <AppShell />
      </LanguageProvider>
    </SafeAreaProvider>
  );
}
