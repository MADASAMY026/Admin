import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

interface CircularProgressRingProps {
  pct: number;
  size?: number;
  strokeColor?: string;
  trackColor?: string;
}

export const CircularProgressRing: React.FC<CircularProgressRingProps> = ({
  pct,
  size = 54,
  strokeColor = '#0a8754',
  trackColor = '#e6e9ef',
}) => {
  const clamped = Math.max(0, Math.min(100, pct));
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - clamped / 100);

  return (
    <View
      style={{ width: size, height: size }}
      className="items-center justify-center relative"
    >
      <Svg width={size} height={size} viewBox="0 0 54 54">
        <Circle
          cx="27"
          cy="27"
          r={radius}
          stroke={trackColor}
          strokeWidth={5}
          fill="none"
        />
        <Circle
          cx="27"
          cy="27"
          r={radius}
          stroke={strokeColor}
          strokeWidth={5}
          fill="none"
          strokeDasharray={`${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform="rotate(-90 27 27)"
        />
      </Svg>
      <View className="absolute inset-0 items-center justify-center">
        <Text className="text-[11px] font-extrabold text-slate-900">
          {clamped}%
        </Text>
      </View>
    </View>
  );
};
