import React from 'react';
import { StyleSheet, View } from 'react-native';

interface ActivityIndicatorDotProps {
  visible?: boolean;
  color?: string;
  size?: number;
}

/**
 * Blue dot indicator for recent activity (e.g., new upload, instructor reply).
 */
export default function ActivityIndicatorDot({
  visible = true,
  color = '#3B82F6',
  size = 8,
}: ActivityIndicatorDotProps) {
  if (!visible) return null;

  return (
    <View
      style={[
        styles.dot,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  dot: {
    marginLeft: 6,
    alignSelf: 'center',
  },
});


