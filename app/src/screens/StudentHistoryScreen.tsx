import HomeworkImageViewer from '@/components/HomeworkImageViewer';
import ActivityIndicatorDot from '@/components/ActivityIndicatorDot';
import { Prep1stColors } from '@/constants/theme';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    Alert,
    Dimensions,
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { StudyLog } from '../types';
import { deleteStudyLog, getClassById, getStudyLogsByStudent, getStudyLogsByStudentAndClass, saveStudyLog } from '../services/backend';

export default function StudentHistoryScreen() {
  const { user } = useAuth();
  const params = useLocalSearchParams<{ classId?: string }>();
  const [logs, setLogs] = useState<StudyLog[]>([]);
  const [totalHours, setTotalHours] = useState(0);
  const [selectedImage, setSelectedImage] = useState<{ uris: string[]; index: number } | null>(null);
  const [className, setClassName] = useState<string | null>(null);
  const [replyModalLog, setReplyModalLog] = useState<StudyLog | null>(null);
  const [replyModalMode, setReplyModalMode] = useState<'edit' | 'add' | null>(null);
  const [replyText, setReplyText] = useState('');
  const [savingReply, setSavingReply] = useState(false);

  useEffect(() => {
    loadLogs();
  }, [params.classId]);

  const loadLogs = async () => {
    if (!user) return;

    try {
      let studyLogs: StudyLog[];
      if (params.classId) {
        studyLogs = await getStudyLogsByStudentAndClass(user.id, params.classId);
        const classData = await getClassById(params.classId);
        setClassName(classData?.name || null);
      } else {
        studyLogs = await getStudyLogsByStudent(user.id);
        setClassName(null);
      }
      const sorted = studyLogs.sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
      setLogs(sorted);
      const total = sorted.reduce((sum, log) => sum + log.hours, 0);
      setTotalHours(total);
    } catch (error) {
      console.error('Error loading logs:', error);
    }
  };

  const handleDelete = (log: StudyLog) => {
    Alert.alert(
      'Delete Log',
      `Are you sure you want to delete ${log.hours} hour(s) from ${new Date(log.date).toLocaleDateString()}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteStudyLog(log.id);
              loadLogs();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete log');
              console.error('Error deleting log:', error);
            }
          },
        },
      ]
    );
  };

  const formatDate = (log: StudyLog) => {
    // Use createdAt if available (includes time), otherwise use date field
    let date: Date;
    if (log.createdAt) {
      date = new Date(log.createdAt);
    } else {
      // Parse YYYY-MM-DD format and create date in local timezone
      const [year, month, day] = log.date.split('-').map(Number);
      date = new Date(year, month - 1, day);
    }
    
    const dateString = date.toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    
    const timeString = date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    
    return `${dateString} at ${timeString}`;
  };

  const formatTime = (log: StudyLog) => {
    const minutes = log.minutes || Math.round(log.hours * 60);
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    
    if (hours > 0 && mins > 0) {
      return `${hours}h ${mins}m`;
    } else if (hours > 0) {
      return `${hours}h`;
    } else {
      return `${mins}m`;
    }
  };

  const getImagesFromLog = (log: StudyLog): string[] => {
    if (log.imageUris && log.imageUris.length > 0) {
      return log.imageUris;
    }
    if (log.imageUri) {
      return [log.imageUri];
    }
    return [];
  };

  const handleImagePress = (log: StudyLog, imageIndex: number) => {
    const images = getImagesFromLog(log);
    if (images.length > 0) {
      setSelectedImage({
        uris: images,
        index: imageIndex,
      });
    }
  };

  const handleNextImage = () => {
    if (!selectedImage) return;
    const nextIndex = (selectedImage.index + 1) % selectedImage.uris.length;
    setSelectedImage({
      ...selectedImage,
      index: nextIndex,
    });
  };

  const handlePrevImage = () => {
    if (!selectedImage) return;
    const prevIndex = (selectedImage.index - 1 + selectedImage.uris.length) % selectedImage.uris.length;
    setSelectedImage({
      ...selectedImage,
      index: prevIndex,
    });
  };

  const getFeedbackFromLog = (log: StudyLog): Array<{ text: string; date: string }> => {
    if (log.instructorFeedbacks && log.instructorFeedbacks.length > 0) {
      return log.instructorFeedbacks;
    }
    if (log.instructorFeedback) {
      return [{ text: log.instructorFeedback, date: log.instructorFeedbackDate || log.createdAt || new Date().toISOString() }];
    }
    return [];
  };

  const getRepliesFromLog = (log: StudyLog): Array<{ text: string; date: string }> => {
    if (log.studentReplies && log.studentReplies.length > 0) {
      return log.studentReplies;
    }
    if (log.studentReply) {
      return [{ text: log.studentReply, date: log.studentReplyDate || log.createdAt || new Date().toISOString() }];
    }
    return [];
  };

  const hasInstructorFeedback = (log: StudyLog): boolean =>
    !!log.instructorFeedback || !!(log.instructorFeedbacks && log.instructorFeedbacks.length > 0);

  const openReplyModal = (log: StudyLog, mode: 'edit' | 'add') => {
    setReplyModalLog(log);
    setReplyModalMode(mode);
    const replies = getRepliesFromLog(log);
    setReplyText(mode === 'edit' && replies.length > 0 ? replies[replies.length - 1].text : '');
  };

  const saveReply = async () => {
    if (!replyModalLog || !replyModalMode) return;
    setSavingReply(true);
    try {
      const replies = getRepliesFromLog(replyModalLog);
      let newReplies: Array<{ text: string; date: string }>;
      if (replyModalMode === 'edit' && replies.length > 0) {
        newReplies = [...replies.slice(0, -1)];
        if (replyText.trim()) {
          newReplies.push({ text: replyText.trim(), date: new Date().toISOString() });
        }
      } else {
        newReplies = [...replies];
        if (replyText.trim()) {
          newReplies.push({ text: replyText.trim(), date: new Date().toISOString() });
        }
      }
      const lastReply = newReplies.length > 0 ? newReplies[newReplies.length - 1] : null;
      const updatedLog: StudyLog = {
        ...replyModalLog,
        studentReplies: newReplies,
        studentReply: lastReply?.text,
        studentReplyDate: lastReply?.date,
      };
      await saveStudyLog(updatedLog);
      const idx = logs.findIndex((l) => l.id === replyModalLog.id);
      if (idx >= 0) {
        const newLogs = [...logs];
        newLogs[idx] = updatedLog;
        setLogs(newLogs);
      }
      setReplyModalLog(null);
      setReplyModalMode(null);
      setReplyText('');
    } catch (error) {
      Alert.alert('Error', 'Failed to save reply');
      console.error('Save reply error:', error);
    } finally {
      setSavingReply(false);
    }
  };

  const acknowledgeLog = async (log: StudyLog) => {
    if (!hasInstructorFeedback(log)) return;
    try {
      const updatedLog: StudyLog = {
        ...log,
        studentAcknowledgedAt: new Date().toISOString(),
      };
      await saveStudyLog(updatedLog);
      const idx = logs.findIndex((l) => l.id === log.id);
      if (idx >= 0) {
        const newLogs = [...logs];
        newLogs[idx] = updatedLog;
        setLogs(newLogs);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to acknowledge');
      console.error('Acknowledge error:', error);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backButton}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>
          Study History
        </Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryValue}>
            {totalHours.toFixed(1)}
          </Text>
          <Text style={styles.summaryLabel}>Total Hours Logged</Text>
        </View>

        {logs.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No study logs yet</Text>
            <Text style={styles.emptySubtext}>
              Start logging your study hours to see them here
            </Text>
          </View>
        ) : (
          <View style={styles.logsContainer}>
            {logs.map((log) => (
              <View key={log.id} style={styles.logCard}>
                <View style={styles.logHeader}>
                  <View style={styles.logDateContainer}>
                    <View style={styles.logDateRow}>
                      <Text style={styles.logDate}>
                        {formatDate(log)}
                      </Text>
                      <ActivityIndicatorDot
                        visible={hasInstructorFeedback(log) && !log.studentAcknowledgedAt}
                      />
                    </View>
                    {log.subject && (
                      <Text style={styles.logSubject}>{log.subject}</Text>
                    )}
                  </View>
                  <Text style={styles.logHours}>
                    {formatTime(log)}
                  </Text>
                </View>
                {(() => {
                  const images = getImagesFromLog(log);
                  
                  return images.length > 0 && (
                    <View style={styles.imagesContainer}>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imagesScrollView}>
                        {images.map((imageUri, imageIndex) => (
                          <TouchableOpacity
                            key={imageIndex}
                            style={styles.imageWrapper}
                            onPress={() => handleImagePress(log, imageIndex)}>
                            <Image
                              source={{ uri: imageUri }}
                              style={styles.logImage}
                              contentFit="cover"
                            />
                            <View style={styles.imageOverlay}>
                              <Text style={styles.imageOverlayText}>Tap to enlarge</Text>
                            </View>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                      {images.length > 1 && (
                        <Text style={styles.imagesCountText}>
                          {images.length} images - Tap to view full screen
                        </Text>
                      )}
                    </View>
                  );
                })()}
                {log.notes && (
                  <Text style={styles.logNotes}>{log.notes}</Text>
                )}
                {hasInstructorFeedback(log) && (
                  <View style={styles.feedbackSection}>
                    <Text style={styles.feedbackLabel}>Instructor feedback{getFeedbackFromLog(log).length > 1 ? 's' : ''}:</Text>
                    {getFeedbackFromLog(log).map((f, i) => (
                      <Text key={i} style={styles.feedbackText}>
                        {f.text}
                      </Text>
                    ))}
                    {(() => {
                      const replies = getRepliesFromLog(log);
                      return replies.length > 0 && (
                        <>
                          <Text style={styles.replyLabel}>Your reply{replies.length > 1 ? 's' : ''}:</Text>
                          {replies.map((r, i) => (
                            <Text key={i} style={styles.replyText}>
                              {r.text}
                            </Text>
                          ))}
                        </>
                      );
                    })()}
                  </View>
                )}
                {hasInstructorFeedback(log) && (
                  <View style={styles.replyButtonsRow}>
                    <TouchableOpacity
                      style={styles.replyButton}
                      onPress={() => openReplyModal(log, getRepliesFromLog(log).length > 0 ? 'edit' : 'add')}>
                      <Text style={styles.replyButtonText}>
                        {getRepliesFromLog(log).length > 0 ? 'Edit Reply' : 'Reply'}
                      </Text>
                    </TouchableOpacity>
                    {getRepliesFromLog(log).length > 0 && (
                      <TouchableOpacity
                        style={styles.replyButton}
                        onPress={() => openReplyModal(log, 'add')}>
                        <Text style={styles.replyButtonText}>Add Reply</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
                {hasInstructorFeedback(log) && (
                  <TouchableOpacity
                    style={styles.acknowledgeButton}
                    onPress={() => acknowledgeLog(log)}>
                    <Text style={styles.acknowledgeButtonText}>Tap to acknowledge</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={() => handleDelete(log)}>
                  <Text style={styles.deleteButtonText}>Delete</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Full Screen Image Modal - Android uses react-native-gesture-image-viewer for zoom */}
      {Platform.OS === 'android' && selectedImage && (
        <HomeworkImageViewer
          visible={true}
          imageUris={selectedImage.uris}
          initialIndex={selectedImage.index}
          onClose={() => setSelectedImage(null)}
        />
      )}
      {Platform.OS !== 'android' && selectedImage && (
        <Modal
          visible={true}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setSelectedImage(null)}>
          <View style={styles.modalContainer}>
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setSelectedImage(null)}>
              <Text style={styles.modalCloseText}>✕ Close</Text>
            </TouchableOpacity>
            <View style={styles.modalImageWrapper}>
              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                contentOffset={{ x: Dimensions.get('window').width * selectedImage.index, y: 0 }}
                onMomentumScrollEnd={(event) => {
                  const currentIndex = Math.round(
                    event.nativeEvent.contentOffset.x / Dimensions.get('window').width
                  );
                  setSelectedImage({
                    ...selectedImage,
                    index: currentIndex,
                  });
                }}
                contentContainerStyle={styles.modalScrollContent}
                scrollEventThrottle={16}>
                {selectedImage.uris.map((imageUri, imageIndex) => (
                  <View key={imageIndex} style={styles.modalImageContainer}>
                    <ScrollView
                      maximumZoomScale={5}
                      minimumZoomScale={0.5}
                      showsVerticalScrollIndicator={false}
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.zoomContainer}
                      style={styles.zoomScrollView}
                      bouncesZoom={true}
                      scrollEventThrottle={16}
                      centerContent={true}>
                      <Image
                        source={{ uri: imageUri }}
                        style={styles.modalImage}
                        contentFit="contain"
                      />
                    </ScrollView>
                  </View>
                ))}
              </ScrollView>
            </View>
            {selectedImage.uris.length > 1 && (
              <View style={styles.modalNavContainer}>
                <TouchableOpacity
                  style={styles.modalNavButton}
                  onPress={handlePrevImage}>
                  <Text style={styles.modalNavButtonText}>‹</Text>
                </TouchableOpacity>
                <Text style={styles.modalNavText}>
                  {selectedImage.index + 1} / {selectedImage.uris.length}
                </Text>
                <TouchableOpacity
                  style={styles.modalNavButton}
                  onPress={handleNextImage}>
                  <Text style={styles.modalNavButtonText}>›</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </Modal>
      )}

      {/* Reply Modal */}
      {replyModalLog && (
        <Modal
          visible={true}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setReplyModalLog(null)}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.replyModalOverlay}>
            <View style={styles.replyModalContent}>
              <Text style={styles.replyModalTitle}>
                {replyModalMode === 'add' ? 'Add Reply' : 'Reply to Instructor'}
              </Text>
              <TextInput
                style={styles.replyInput}
                placeholder="Type your reply..."
                placeholderTextColor="#999"
                value={replyText}
                onChangeText={setReplyText}
                multiline
                numberOfLines={4}
                editable={!savingReply}
              />
              <View style={styles.replyModalButtons}>
                <TouchableOpacity
                  style={styles.replyCancelButton}
                  onPress={() => {
                    setReplyModalLog(null);
                    setReplyModalMode(null);
                    setReplyText('');
                  }}
                  disabled={savingReply}>
                  <Text style={styles.replyCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.replySaveButton}
                  onPress={saveReply}
                  disabled={savingReply}>
                  <Text style={styles.replySaveText}>
                    {savingReply ? 'Saving...' : replyModalMode === 'add' ? 'Add Reply' : 'Save'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Prep1stColors.purple,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    paddingTop: 60,
    paddingBottom: 16,
    backgroundColor: Prep1stColors.purple,
  },
  backButton: {
    fontSize: 16,
    color: Prep1stColors.gold,
    fontWeight: '600',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: Prep1stColors.white,
  },
  placeholder: {
    width: 60,
  },
  content: {
    flex: 1,
    backgroundColor: Prep1stColors.purple,
  },
  scrollContent: {
    padding: 24,
    paddingTop: 0,
  },
  summaryCard: {
    backgroundColor: Prep1stColors.gold,
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  summaryValue: {
    fontSize: 36,
    marginBottom: 8,
    color: Prep1stColors.white,
    fontWeight: '700',
  },
  summaryLabel: {
    fontSize: 16,
    color: Prep1stColors.white,
    opacity: 0.95,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    padding: 48,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    color: Prep1stColors.white,
  },
  emptySubtext: {
    fontSize: 14,
    opacity: 0.8,
    textAlign: 'center',
    color: Prep1stColors.white,
  },
  logsContainer: {
    gap: 12,
  },
  logCard: {
    backgroundColor: Prep1stColors.gold,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
  },
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  logDateContainer: {
    flex: 1,
  },
  logDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logDate: {
    fontSize: 16,
    marginBottom: 4,
    color: Prep1stColors.white,
    fontWeight: '700',
  },
  logSubject: {
    fontSize: 14,
    color: Prep1stColors.white,
    opacity: 0.9,
    fontWeight: '500',
  },
  logHours: {
    fontSize: 20,
    color: Prep1stColors.white,
    fontWeight: '700',
  },
  imagesContainer: {
    marginTop: 12,
    marginBottom: 8,
  },
  imagesScrollView: {
    marginHorizontal: -16,
    paddingHorizontal: 16,
  },
  imageWrapper: {
    marginRight: 12,
    position: 'relative',
    borderRadius: 8,
    overflow: 'hidden',
  },
  logImage: {
    width: 150,
    height: 150,
    borderRadius: 8,
  },
  imageOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  imageOverlayText: {
    color: Prep1stColors.white,
    fontSize: 10,
    textAlign: 'center',
    fontWeight: '600',
  },
  imagesCountText: {
    color: Prep1stColors.white,
    fontSize: 12,
    marginTop: 8,
    opacity: 0.8,
    fontStyle: 'italic',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseButton: {
    position: 'absolute',
    top: 60,
    right: 24,
    zIndex: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  modalCloseText: {
    color: Prep1stColors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  modalImageWrapper: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalScrollContent: {
    alignItems: 'center',
  },
  modalImageContainer: {
    width: Dimensions.get('window').width,
    height: Dimensions.get('window').height - 150,
    justifyContent: 'center',
    alignItems: 'center',
  },
  zoomScrollView: {
    width: Dimensions.get('window').width,
    height: Dimensions.get('window').height - 150,
  },
  zoomContainer: {
    width: Dimensions.get('window').width,
    minHeight: Dimensions.get('window').height - 150,
    height: Dimensions.get('window').height - 150,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalImage: {
    width: Dimensions.get('window').width,
    height: Dimensions.get('window').height - 150,
    ...(Platform.OS === 'android' && {
      resizeMode: 'contain',
    }),
  },
  modalNavContainer: {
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
  modalNavButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalNavButtonText: {
    color: Prep1stColors.white,
    fontSize: 24,
    fontWeight: 'bold',
  },
  modalNavText: {
    color: Prep1stColors.white,
    fontSize: 16,
    fontWeight: '600',
    minWidth: 60,
    textAlign: 'center',
  },
  logNotes: {
    fontSize: 14,
    color: Prep1stColors.white,
    opacity: 0.9,
    marginBottom: 12,
    marginTop: 8,
  },
  feedbackSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.3)',
  },
  feedbackLabel: {
    fontSize: 12,
    marginBottom: 4,
    color: Prep1stColors.white,
    fontWeight: '600',
    opacity: 0.9,
  },
  feedbackText: {
    fontSize: 14,
    color: Prep1stColors.white,
    opacity: 0.95,
    marginBottom: 8,
  },
  replyLabel: {
    fontSize: 12,
    marginTop: 8,
    marginBottom: 4,
    color: Prep1stColors.white,
    fontWeight: '600',
    opacity: 0.9,
  },
  replyText: {
    fontSize: 14,
    color: Prep1stColors.white,
    opacity: 0.95,
    fontStyle: 'italic',
  },
  replyButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 12,
    marginBottom: 8,
  },
  replyButton: {
    backgroundColor: Prep1stColors.purple,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  replyButtonText: {
    color: Prep1stColors.white,
    fontSize: 14,
    fontWeight: '600',
  },
  acknowledgeButton: {
    marginTop: 12,
    marginBottom: 8,
    backgroundColor: Prep1stColors.purple,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  acknowledgeButtonText: {
    color: Prep1stColors.white,
    fontSize: 14,
    fontWeight: '600',
  },
  replyModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  replyModalContent: {
    backgroundColor: Prep1stColors.gold,
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
  },
  replyModalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Prep1stColors.white,
    marginBottom: 16,
  },
  replyInput: {
    backgroundColor: Prep1stColors.white,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#333',
    minHeight: 100,
    textAlignVertical: 'top',
  },
  replyModalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 16,
  },
  replyCancelButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  replyCancelText: {
    color: Prep1stColors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  replySaveButton: {
    backgroundColor: Prep1stColors.purple,
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  replySaveText: {
    color: Prep1stColors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  deleteButton: {
    alignSelf: 'flex-end',
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 6,
  },
  deleteButtonText: {
    color: Prep1stColors.white,
    fontSize: 14,
    fontWeight: '600',
  },
});

