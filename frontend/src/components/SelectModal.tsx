import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { Check, X } from 'lucide-react-native';

export interface SelectOption {
  label: string;
  value: string;
}

interface SelectModalProps {
  visible: boolean;
  title: string;
  options: SelectOption[];
  selectedValue: string;
  onSelect: (value: string) => void;
  onClose: () => void;
  accentColor?: string;
}

export const SelectModal: React.FC<SelectModalProps> = ({
  visible,
  title,
  options,
  selectedValue,
  onSelect,
  onClose,
  accentColor = '#2563eb',
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        onPress={onClose}
        className="flex-1 bg-slate-900/50 items-center justify-center p-4"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="w-full max-w-[420px] bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xl max-h-[75%]"
        >
          <View className="px-4 py-3.5 border-b border-slate-200 flex-row items-center justify-between">
            <Text className="text-[15px] font-bold text-slate-900 flex-1 pr-2">
              {title}
            </Text>
            <Pressable
              onPress={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center active:bg-slate-200"
              accessibilityLabel="Close picker"
            >
              <X size={16} color="#475569" />
            </Pressable>
          </View>

          <ScrollView className="p-2" showsVerticalScrollIndicator>
            {options.map((opt) => {
              const active = opt.value === selectedValue;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    onSelect(opt.value);
                    onClose();
                  }}
                  style={
                    active
                      ? { backgroundColor: `${accentColor}12` }
                      : undefined
                  }
                  className="px-3.5 py-3 rounded-xl flex-row items-center justify-between gap-2 active:bg-slate-100"
                >
                  <Text
                    style={active ? { color: accentColor } : undefined}
                    className={`text-[14px] flex-1 ${
                      active ? 'font-bold' : 'font-medium text-slate-700'
                    }`}
                  >
                    {opt.label}
                  </Text>
                  {active ? <Check size={17} color={accentColor} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};
