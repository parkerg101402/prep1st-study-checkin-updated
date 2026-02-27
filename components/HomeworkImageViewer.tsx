/**
 * Homework image viewer using react-native-gesture-image-viewer for Android.
 * Provides pinch-to-zoom, double-tap zoom, and swipe navigation that works reliably on Android.
 */
import { Image } from 'expo-image';
import React, { useCallback } from 'react';
import {
  Dimensions,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ScrollView as GHScrollView } from 'react-native-gesture-handler';
import {
  GestureViewer,
  useGestureViewerController,
  useGestureViewerState,
} from 'react-native-gesture-image-viewer';
import { Prep1stColors } from '@/constants/theme';

const VIEWER_ID = 'homework-viewer';
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const IMAGE_HEIGHT = SCREEN_HEIGHT - 150;

interface HomeworkImageViewerProps {
  visible: boolean;
  imageUris: string[];
  initialIndex: number;
  onClose: () => void;
}

function ImageViewerNav({ onClose }: { onClose: () => void }) {
  const { goToPrevious, goToNext } = useGestureViewerController(VIEWER_ID);
  const { currentIndex, totalCount } = useGestureViewerState(VIEWER_ID);

  if (totalCount <= 1) return null;

  return (
    <View style={styles.navContainer}>
      <TouchableOpacity style={styles.navButton} onPress={goToPrevious}>
        <Text style={styles.navButtonText}>‹</Text>
      </TouchableOpacity>
      <Text style={styles.navText}>
        {currentIndex + 1} / {totalCount}
      </Text>
      <TouchableOpacity style={styles.navButton} onPress={goToNext}>
        <Text style={styles.navButtonText}>›</Text>
      </TouchableOpacity>
    </View>
  );
}

function ImageViewerContent({
  imageUris,
  initialIndex,
  onClose,
}: {
  imageUris: string[];
  initialIndex: number;
  onClose: () => void;
}) {
  const renderItem = useCallback((uri: string) => {
    return (
      <View style={styles.imagePage}>
        <Image source={{ uri }} style={styles.image} contentFit="contain" />
      </View>
    );
  }, []);

  return (
    <GestureViewer
      id={VIEWER_ID}
      data={imageUris}
      initialIndex={initialIndex}
      renderItem={renderItem}
      ListComponent={GHScrollView}
      listProps={{
        horizontal: true,
        pagingEnabled: true,
        showsHorizontalScrollIndicator: false,
      }}
      onDismiss={onClose}
      maxZoomScale={5}
      dismiss={{ enabled: true }}
      renderContainer={(children, { dismiss }) => (
        <View style={styles.container}>
          <TouchableOpacity style={styles.closeButton} onPress={dismiss}>
            <Text style={styles.closeText}>✕ Close</Text>
          </TouchableOpacity>
          {children}
          <ImageViewerNav onClose={dismiss} />
        </View>
      )}
    />
  );
}

export default function HomeworkImageViewer({
  visible,
  imageUris,
  initialIndex,
  onClose,
}: HomeworkImageViewerProps) {
  if (!visible || imageUris.length === 0) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <ImageViewerContent
          imageUris={imageUris}
          initialIndex={initialIndex}
          onClose={onClose}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButton: {
    position: 'absolute',
    top: 60,
    right: 24,
    zIndex: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  closeText: {
    color: Prep1stColors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  imagePage: {
    width: SCREEN_WIDTH,
    height: IMAGE_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: {
    width: SCREEN_WIDTH,
    height: IMAGE_HEIGHT,
  },
  navContainer: {
    position: 'absolute',
    bottom: 40,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 30,
    gap: 16,
  },
  navButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  navButtonText: {
    color: Prep1stColors.white,
    fontSize: 24,
    fontWeight: 'bold',
  },
  navText: {
    color: Prep1stColors.white,
    fontSize: 16,
    fontWeight: '600',
    minWidth: 60,
    textAlign: 'center',
  },
});

