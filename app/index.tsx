import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { ThemedView } from '@/components/themed-view';
import { ThemedText } from '@/components/themed-text';
import { useAuth } from './src/context/AuthContext';
import { router } from 'expo-router';

export default function Index() {
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading) {
      if (user) {
        if (user.role === 'student') {
          router.replace('/student-home');
        } else if (user.role === 'instructor') {
          router.replace('/instructor-dashboard');
        } else if (user.role === 'admin') {
          router.replace('/admin-dashboard');
        }
      } else {
        router.replace('/login');
      }
    }
  }, [user, isLoading]);

  if (isLoading) {
    return (
      <ThemedView style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
        <ThemedText style={{ marginTop: 16 }}>Loading...</ThemedText>
      </ThemedView>
    );
  }

  return null;
}


