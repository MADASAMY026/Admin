import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { ToastState } from '../types';

interface ToastBannerProps {
  toast: ToastState;
  onDismiss: () => void;
  accentColor?: string;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({
  toast,
  onDismiss,
  accentColor = '#2563eb',
}) => {
  const translateY = useRef(new Animated.Value(28)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: toast.visible ? 1 : 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: toast.visible ? 0 : 28,
        useNativeDriver: true,
        damping: 20,
        stiffness: 240,
      }),
    ]).start();
  }, [toast.visible, opacity, translateY]);

  if (!toast.visible) return null;

  return (
    <View
      pointerEvents="box-none"
      className="absolute bottom-5 left-4 right-4 items-center z-50"
    >
      <Animated.View
        style={{
          opacity,
          transform: [{ translateY }],
        }}
        className="w-full max-w-[480px] bg-slate-900 rounded-2xl px-4 py-3 flex-row items-center justify-between gap-3 shadow-lg border border-slate-800"
      >
        <View className="flex-row items-center gap-2.5 flex-1 min-w-0">
          <View
            style={{ backgroundColor: toast.dotColor }}
            className="w-2.5 h-2.5 rounded-full shrink-0"
          />
          <Text
            numberOfLines={2}
            className="text-white text-[13px] font-medium flex-1"
          >
            {toast.message}
          </Text>
        </View>

        <View className="flex-row items-center gap-2 shrink-0">
          {toast.onAction ? (
            <Pressable
              onPress={() => {
                const fn = toast.onAction;
                onDismiss();
                fn?.();
              }}
              style={{ backgroundColor: accentColor }}
              className="px-2.5 py-1.5 rounded-lg active:opacity-80"
            >
              <Text className="text-white text-xs font-semibold">
                {toast.actionLabel || 'View'}
              </Text>
            </Pressable>
          ) : null}

          {toast.onUndo ? (
            <Pressable
              onPress={() => {
                const fn = toast.onUndo;
                onDismiss();
                fn?.();
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 active:opacity-80"
            >
              <Text className="text-slate-100 text-xs font-semibold">Undo</Text>
            </Pressable>
          ) : null}
        </View>
      </Animated.View>
    </View>
  );
};
