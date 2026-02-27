import ActivityIndicatorDot from '@/components/ActivityIndicatorDot';
import { Prep1stColors } from '@/constants/theme';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
    Alert,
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
import { Class, StudyLog } from '../types';
import {
    getClassByCode,
    getClassesByStudent,
    getLocalDateString,
    getStudyLogsByStudentAndClass,
    joinClass,
    saveImagesPermanently,
    saveStudyLog,
} from '../services/backend';

type ViewMode = 'initial' | 'classes' | 'classSelected';

export default function StudentHomeScreen() {
    const { user, logout } = useAuth();
    const params = useLocalSearchParams<{ classId?: string }>();
    const [viewMode, setViewMode] = useState<ViewMode>('initial');
    const [selectedClass, setSelectedClass] = useState<Class | null>(null);
    const [classes, setClasses] = useState<Class[]>([]);
    const [joinCode, setJoinCode] = useState('');
    const [showJoinModal, setShowJoinModal] = useState(false);
    const [foundClass, setFoundClass] = useState<Class | null>(null);
    const [minutes, setMinutes] = useState('');
    const [subject, setSubject] = useState('');
    const [notes, setNotes] = useState('');
    const [imageUris, setImageUris] = useState<string[]>([]);
    const [todayHours, setTodayHours] = useState(0);
    const [totalHours, setTotalHours] = useState(0);
    const [classesWithInstructorReply, setClassesWithInstructorReply] = useState<Set<string>>(new Set());

    useEffect(() => {
        loadClasses();
        if (params.classId) {
            loadClass(params.classId);
        }
    }, [params.classId]);

    useFocusEffect(
        useCallback(() => {
            loadClasses();
        }, [])
    );

    useEffect(() => {
        if (selectedClass) {
            loadClassHours();
        }
    }, [selectedClass]);

    const loadClasses = async () => {
        if (!user) return;
        try {
            const studentClasses = await getClassesByStudent(user.id);
            setClasses(studentClasses);
            if (studentClasses.length === 0) {
                setViewMode('initial');
            }
            const withReply = new Set<string>();
            await Promise.all(
                studentClasses.map(async (c) => {
                    const logs = await getStudyLogsByStudentAndClass(user.id, c.id);
                    const hasUnackReply = logs.some(
                        (log) =>
                            (!!log.instructorFeedback || !!(log.instructorFeedbacks && log.instructorFeedbacks.length > 0)) &&
                            !log.studentAcknowledgedAt
                    );
                    if (hasUnackReply) withReply.add(c.id);
                })
            );
            setClassesWithInstructorReply(withReply);
        } catch (error) {
            console.error('Error loading classes:', error);
        }
    };

    const loadClass = async (classId: string) => {
        try {
            const studentClasses = await getClassesByStudent(user?.id || '');
            const classToSelect = studentClasses.find((c) => c.id === classId);
            if (classToSelect) {
                setSelectedClass(classToSelect);
                setViewMode('classSelected');
            }
        } catch (error) {
            console.error('Error loading class:', error);
        }
    };

    const loadClassHours = async () => {
        if (!user || !selectedClass) return;

        try {
            const logs = await getStudyLogsByStudentAndClass(user.id, selectedClass.id);
            const today = getLocalDateString();

            const todayLogs = logs.filter((log) => log.date === today);
            const todayTotal = todayLogs.reduce((sum, log) => sum + log.hours, 0);
            setTodayHours(todayTotal);

            const total = logs.reduce((sum, log) => sum + log.hours, 0);
            setTotalHours(total);
        } catch (error) {
            console.error('Error loading hours:', error);
        }
    };

    const handleJoinClass = async () => {
        if (!joinCode.trim() || joinCode.trim().length !== 4) {
            Alert.alert('Invalid Code', 'Please enter a 4-digit class code');
            return;
        }

        try {
            const classToJoin = await getClassByCode(joinCode.trim());
            if (classToJoin) {
                setFoundClass(classToJoin);
            } else {
                Alert.alert('Class Not Found', 'No class found with that code. Please check the code and try again.');
            }
        } catch (error) {
            Alert.alert('Error', 'Failed to find class. Please try again.');
            console.error('Error finding class:', error);
        }
    };

    const confirmJoinClass = async () => {
        if (!user || !foundClass) return;

        try {
            await joinClass(foundClass.id, user.id);
            setShowJoinModal(false);
            setJoinCode('');
            setFoundClass(null);
            await loadClasses();
            Alert.alert('Success', `You've joined ${foundClass.name}!`, [
                {
                    text: 'OK',
                    onPress: () => {
                        setSelectedClass(foundClass);
                        setViewMode('classSelected');
                    },
                },
            ]);
        } catch (error) {
            Alert.alert('Error', 'Failed to join class. Please try again.');
            console.error('Error joining class:', error);
        }
    };

    const takePhoto = async () => {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('Permission Required', 'Please grant camera permissions to take photos.');
            return;
        }

        const result = await ImagePicker.launchCameraAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            quality: 0.8,
        });

        if (!result.canceled && result.assets[0]) {
            setImageUris([...imageUris, result.assets[0].uri]);
        }
    };

    const pickImages = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('Permission Required', 'Please grant camera roll permissions to upload images.');
            return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsMultipleSelection: true,
            allowsEditing: false,
            quality: 0.8,
        });

        if (!result.canceled && result.assets.length > 0) {
            const newImageUris = result.assets.map((asset) => asset.uri);
            setImageUris([...imageUris, ...newImageUris]);
        }
    };

    const removeImage = (index: number) => {
        const newImageUris = imageUris.filter((_, i) => i !== index);
        setImageUris(newImageUris);
    };

    const handleLogHours = async () => {
        if (!user || !selectedClass) return;

        if (imageUris.length === 0) {
            Alert.alert('Image Required', 'Please upload at least one image of your completed work.');
            return;
        }

        const minutesNum = parseInt(minutes);
        if (!minutes || isNaN(minutesNum) || minutesNum <= 0) {
            Alert.alert('Error', 'Please enter a valid number of minutes');
            return;
        }

        if (minutesNum > 1440) {
            Alert.alert('Error', 'Please enter a reasonable number of minutes (max 1440 = 24 hours)');
            return;
        }

        const hoursDecimal = minutesNum / 60;

        try {
            const permanentImageUris = await saveImagesPermanently(imageUris, user.id);

            const newLog: StudyLog = {
                id: Date.now().toString(),
                studentId: user.id,
                classId: selectedClass.id,
                date: getLocalDateString(),
                hours: hoursDecimal,
                minutes: minutesNum,
                imageUris: permanentImageUris,
                imageUri: permanentImageUris[0],
                subject: subject.trim() || undefined,
                notes: notes.trim() || undefined,
                createdAt: new Date().toISOString(),
            };

            await saveStudyLog(newLog);

            const hoursDisplay = Math.floor(minutesNum / 60);
            const minsDisplay = minutesNum % 60;
            let timeDisplay = '';
            if (hoursDisplay > 0) {
                timeDisplay = `${hoursDisplay} hour${hoursDisplay > 1 ? 's' : ''}`;
                if (minsDisplay > 0) {
                    timeDisplay += ` and ${minsDisplay} minute${minsDisplay > 1 ? 's' : ''}`;
                }
            } else {
                timeDisplay = `${minsDisplay} minute${minsDisplay > 1 ? 's' : ''}`;
            }

            Alert.alert('Success', `${timeDisplay} logged successfully!`, [
                {
                    text: 'OK',
                    onPress: () => {
                        setMinutes('');
                        setSubject('');
                        setNotes('');
                        setImageUris([]);
                        loadClassHours();
                    },
                },
            ]);
        } catch (error) {
            Alert.alert('Error', 'Failed to log study time. Please try again.');
            console.error('Error saving log:', error);
        }
    };

    const handleLogout = () => {
        Alert.alert('Logout', 'Are you sure you want to logout?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Logout',
                style: 'destructive',
                onPress: async () => {
                    await logout();
                    router.replace('/login');
                },
            },
        ]);
    };

    const renderInitialView = () => (
        <View style={styles.container}>
            <View style={styles.initialContainer}>
                <Text style={styles.initialTitle}>Welcome, {user?.name}!</Text>
                <Text style={styles.initialSubtitle}>Get started by joining a class</Text>
                <TouchableOpacity style={styles.primaryButton} onPress={() => setShowJoinModal(true)}>
                    <Text style={styles.primaryButtonText}>Join Class</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={styles.secondaryButton}
                    onPress={async () => {
                        await loadClasses();
                        setViewMode('classes');
                    }}>
                    <View style={styles.buttonWithDot}>
                        <Text style={styles.secondaryButtonText}>Show Classes</Text>
                        <ActivityIndicatorDot
                            visible={classesWithInstructorReply.size > 0}
                        />
                    </View>
                </TouchableOpacity>
            </View>
            <View style={styles.bottomLogoutContainer}>
                <TouchableOpacity onPress={handleLogout} style={styles.bottomLogoutButton}>
                    <Text style={styles.bottomLogoutText}>Logout</Text>
                </TouchableOpacity>
            </View>
        </View>
    );

    const renderClassesView = () => (
        <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
            <View style={styles.classesHeader}>
                <TouchableOpacity onPress={() => setViewMode('initial')}>
                    <Text style={styles.backButton}>← Back</Text>
                </TouchableOpacity>
                <Text style={styles.classesTitle}>My Classes</Text>
                <View style={styles.placeholder} />
            </View>

            {classes.length === 0 ? (
                <View style={styles.emptyContainer}>
                    <Text style={styles.emptyText}>No classes yet</Text>
                    <Text style={styles.emptySubtext}>Join a class to start logging your study hours</Text>
                    <TouchableOpacity style={styles.primaryButton} onPress={() => setShowJoinModal(true)}>
                        <Text style={styles.primaryButtonText}>Join Class</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <View style={styles.classesList}>
                    {classes.map((classItem) => (
                        <TouchableOpacity
                            key={classItem.id}
                            style={styles.classCard}
                            onPress={() => {
                                setSelectedClass(classItem);
                                setViewMode('classSelected');
                            }}>
                            <View style={styles.classCardTitleRow}>
                                <Text style={styles.classCardName}>{classItem.name}</Text>
                                <ActivityIndicatorDot
                                    visible={classesWithInstructorReply.has(classItem.id)}
                                />
                            </View>
                            <Text style={styles.classCardCode}>Code: {classItem.code}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
            )}
        </ScrollView>
    );

    const renderClassSelectedView = () => {
        if (!selectedClass) return null;

        return (
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.container}>
                <View style={styles.header}>
                    <TouchableOpacity
                        onPress={() => {
                            setSelectedClass(null);
                            setViewMode('classes');
                        }}>
                        <Text style={styles.backButton}>← Back</Text>
                    </TouchableOpacity>
                    <View style={styles.headerTitleContainer}>
                        <View style={styles.headerTitleRow}>
                            <Text style={styles.classHeaderTitle}>{selectedClass.name}</Text>
                            <ActivityIndicatorDot
                                visible={classesWithInstructorReply.has(selectedClass.id)}
                            />
                        </View>
                    </View>
                    <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
                        <Text style={styles.logoutText}>Logout</Text>
                    </TouchableOpacity>
                </View>

                <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
                    <View style={styles.statsContainer}>
                        <View style={styles.statCard}>
                            <Text style={styles.statValue}>{todayHours.toFixed(1)}</Text>
                            <Text style={styles.statLabel}>Hours Today</Text>
                        </View>
                        <View style={styles.statCard}>
                            <Text style={styles.statValue}>{totalHours.toFixed(1)}</Text>
                            <Text style={styles.statLabel}>Total Hours</Text>
                        </View>
                    </View>

                    <View style={styles.form}>
                        <Text style={styles.formTitle}>Log Study Hours</Text>
                        <Text style={styles.currentDate}>
                            {new Date().toLocaleDateString('en-US', {
                                weekday: 'long',
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric',
                            })}
                        </Text>

                        <Text style={styles.label}>Time Spent Studying (minutes) *</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="e.g., 15, 30, 60, 90"
                            placeholderTextColor="#999"
                            value={minutes}
                            onChangeText={setMinutes}
                            keyboardType="number-pad"
                        />
                        <Text style={styles.hintText}>
                            Enter the number of minutes you studied (e.g., 15 for 15 minutes, 90 for 1.5 hours)
                        </Text>

                        <Text style={styles.label}>Upload Images of Completed Work *</Text>
                        <View style={styles.imageUploadButtons}>
                            <TouchableOpacity
                                style={[styles.imageUploadButton, styles.cameraButton]}
                                onPress={takePhoto}>
                                <Text style={styles.cameraButtonText}>📷 Take Photo</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.imageUploadButton, styles.galleryButton]}
                                onPress={pickImages}>
                                <Text style={styles.galleryButtonText}>
                                    {imageUris.length > 0
                                        ? `📁 Add More (${imageUris.length})`
                                        : '📁 Select from Gallery'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                        {imageUris.length > 0 && (
                            <View style={styles.imagesPreviewContainer}>
                                <Text style={styles.imagesCountText}>
                                    {imageUris.length} image{imageUris.length > 1 ? 's' : ''} selected
                                </Text>
                                <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    style={styles.imagesScrollView}>
                                    {imageUris.map((uri, index) => (
                                        <View key={index} style={styles.imagePreviewWrapper}>
                                            <Image source={{ uri }} style={styles.imagePreview} contentFit="cover" />
                                            <TouchableOpacity
                                                style={styles.removeImageButton}
                                                onPress={() => removeImage(index)}>
                                                <Text style={styles.removeImageText}>×</Text>
                                            </TouchableOpacity>
                                        </View>
                                    ))}
                                </ScrollView>
                            </View>
                        )}

                        <Text style={styles.label}>Subject (optional)</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="e.g., Math, Reading, Writing"
                            placeholderTextColor="#999"
                            value={subject}
                            onChangeText={setSubject}
                        />

                        <Text style={styles.label}>Notes (optional)</Text>
                        <TextInput
                            style={[styles.input, styles.textArea]}
                            placeholder="What did you study?"
                            placeholderTextColor="#999"
                            value={notes}
                            onChangeText={setNotes}
                            multiline
                            numberOfLines={4}
                            textAlignVertical="top"
                        />

                        <TouchableOpacity style={styles.button} onPress={handleLogHours}>
                            <Text style={styles.buttonText}>Log Hours</Text>
                        </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                        style={styles.historyButton}
                        onPress={() =>
                            router.push({
                                pathname: '/student-history',
                                params: { classId: selectedClass.id },
                            })
                        }>
                        <View style={styles.historyButtonRow}>
                            <Text style={styles.historyButtonText}>View Study History</Text>
                            <ActivityIndicatorDot
                                visible={classesWithInstructorReply.has(selectedClass.id)}
                            />
                        </View>
                    </TouchableOpacity>
                </ScrollView>
            </KeyboardAvoidingView>
        );
    };

    return (
        <View style={styles.container}>
            {viewMode === 'initial' && renderInitialView()}
            {viewMode === 'classes' && renderClassesView()}
            {viewMode === 'classSelected' && renderClassSelectedView()}

            {/* Join Class Modal */}
            <Modal visible={showJoinModal} transparent animationType="slide" onRequestClose={() => setShowJoinModal(false)}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Join Class</Text>
                        <Text style={styles.modalSubtitle}>Enter the 4-digit class code</Text>

                        {!foundClass ? (
                            <>
                                <TextInput
                                    style={styles.modalInput}
                                    placeholder="Enter class code"
                                    placeholderTextColor="#999"
                                    value={joinCode}
                                    onChangeText={(text) => {
                                        const numericText = text.replace(/[^0-9]/g, '');
                                        if (numericText.length <= 4) {
                                            setJoinCode(numericText);
                                        }
                                    }}
                                    keyboardType="number-pad"
                                    maxLength={4}
                                    autoFocus
                                />
                                <View style={styles.modalButtons}>
                                    <TouchableOpacity
                                        style={[styles.modalButton, styles.modalButtonCancel]}
                                        onPress={() => {
                                            setShowJoinModal(false);
                                            setJoinCode('');
                                            setFoundClass(null);
                                        }}>
                                        <Text style={styles.modalButtonCancelText}>Cancel</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={[styles.modalButton, styles.modalButtonPrimary]} onPress={handleJoinClass}>
                                        <Text style={styles.modalButtonPrimaryText}>Find Class</Text>
                                    </TouchableOpacity>
                                </View>
                            </>
                        ) : (
                            <>
                                <View style={styles.foundClassCard}>
                                    <Text style={styles.foundClassName}>{foundClass.name}</Text>
                                    <Text style={styles.foundClassCode}>Code: {foundClass.code}</Text>
                                </View>
                                <Text style={styles.modalConfirmText}>Join this class?</Text>
                                <View style={styles.modalButtons}>
                                    <TouchableOpacity
                                        style={[styles.modalButton, styles.modalButtonCancel]}
                                        onPress={() => {
                                            setFoundClass(null);
                                            setJoinCode('');
                                        }}>
                                        <Text style={styles.modalButtonCancelText}>Cancel</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.modalButton, styles.modalButtonPrimary]}
                                        onPress={confirmJoinClass}>
                                        <Text style={styles.modalButtonPrimaryText}>Join</Text>
                                    </TouchableOpacity>
                                </View>
                            </>
                        )}
                    </View>
                </View>
            </Modal>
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
    headerTitleContainer: {
        flex: 1,
        alignItems: 'center',
    },
    classHeaderTitle: {
        fontSize: 20,
        color: Prep1stColors.white,
        fontWeight: '700',
    },
    greeting: {
        fontSize: 28,
        color: Prep1stColors.white,
        fontWeight: '700',
    },
    subtitle: {
        opacity: 0.9,
        marginTop: 4,
        color: Prep1stColors.white,
    },
    logoutButton: {
        padding: 8,
    },
    logoutText: {
        color: Prep1stColors.gold,
        fontSize: 16,
        fontWeight: '600',
    },
    placeholder: {
        width: 60,
    },
    initialContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    initialTitle: {
        fontSize: 32,
        color: Prep1stColors.white,
        fontWeight: '700',
        marginBottom: 8,
        textAlign: 'center',
    },
    initialSubtitle: {
        fontSize: 18,
        color: Prep1stColors.white,
        opacity: 0.9,
        marginBottom: 48,
        textAlign: 'center',
    },
    primaryButton: {
        backgroundColor: Prep1stColors.gold,
        borderRadius: 12,
        padding: 18,
        alignItems: 'center',
        width: '100%',
        marginBottom: 16,
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: 2,
        },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        elevation: 5,
    },
    primaryButtonText: {
        color: Prep1stColors.white,
        fontSize: 18,
        fontWeight: '700',
    },
    secondaryButton: {
        backgroundColor: 'rgba(255, 255, 255, 0.15)',
        borderRadius: 12,
        padding: 18,
        alignItems: 'center',
        width: '100%',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.2)',
    },
    secondaryButtonText: {
        color: Prep1stColors.gold,
        fontSize: 18,
        fontWeight: '600',
    },
    buttonWithDot: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    classCardTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    headerTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    classesHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 24,
        paddingTop: 60,
        paddingBottom: 16,
    },
    classesTitle: {
        fontSize: 28,
        fontWeight: '700',
        color: Prep1stColors.white,
    },
    classesList: {
        padding: 24,
        gap: 16,
    },
    classCard: {
        backgroundColor: Prep1stColors.gold,
        borderRadius: 12,
        padding: 20,
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: 2,
        },
        shadowOpacity: 0.2,
        shadowRadius: 3,
        elevation: 3,
    },
    classCardName: {
        fontSize: 20,
        color: Prep1stColors.white,
        fontWeight: '700',
        marginBottom: 8,
    },
    classCardCode: {
        fontSize: 16,
        color: Prep1stColors.white,
        opacity: 0.9,
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 48,
    },
    emptyText: {
        fontSize: 24,
        fontWeight: '700',
        color: Prep1stColors.white,
        marginBottom: 12,
        textAlign: 'center',
    },
    emptySubtext: {
        fontSize: 16,
        color: Prep1stColors.white,
        opacity: 0.8,
        marginBottom: 32,
        textAlign: 'center',
    },
    content: {
        flex: 1,
        backgroundColor: Prep1stColors.purple,
    },
    scrollContent: {
        padding: 24,
        paddingTop: 0,
    },
    statsContainer: {
        flexDirection: 'row',
        gap: 16,
        marginBottom: 32,
    },
    statCard: {
        flex: 1,
        backgroundColor: 'rgba(255, 255, 255, 0.15)',
        borderRadius: 12,
        padding: 20,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.2)',
    },
    statValue: {
        fontSize: 32,
        marginBottom: 4,
        color: Prep1stColors.gold,
        fontWeight: '700',
    },
    statLabel: {
        fontSize: 14,
        opacity: 0.9,
        color: Prep1stColors.white,
    },
    form: {
        marginBottom: 24,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        borderRadius: 12,
        padding: 20,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.2)',
    },
    formTitle: {
        marginBottom: 8,
        color: Prep1stColors.white,
        fontWeight: '700',
        fontSize: 20,
    },
    currentDate: {
        marginBottom: 20,
        color: Prep1stColors.white,
        fontSize: 14,
        opacity: 0.8,
        fontWeight: '500',
    },
    label: {
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 8,
        marginTop: 16,
        color: Prep1stColors.white,
    },
    hintText: {
        fontSize: 12,
        color: Prep1stColors.white,
        opacity: 0.7,
        marginTop: -4,
        marginBottom: 16,
        fontStyle: 'italic',
    },
    input: {
        backgroundColor: Prep1stColors.white,
        borderRadius: 8,
        padding: 16,
        fontSize: 16,
        borderWidth: 1,
        borderColor: Prep1stColors.purpleLight,
        color: '#11181C',
    },
    textArea: {
        minHeight: 100,
        paddingTop: 16,
    },
    imageUploadButtons: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 12,
    },
    imageUploadButton: {
        flex: 1,
        backgroundColor: Prep1stColors.white,
        borderRadius: 8,
        padding: 16,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: Prep1stColors.gold,
        borderStyle: 'dashed',
        minHeight: 52,
    },
    cameraButton: {
        backgroundColor: Prep1stColors.gold,
        borderStyle: 'solid',
    },
    galleryButton: {
        backgroundColor: Prep1stColors.white,
    },
    cameraButtonText: {
        color: Prep1stColors.white,
        fontSize: 16,
        fontWeight: '700',
        textAlign: 'center',
    },
    galleryButtonText: {
        color: Prep1stColors.purple,
        fontSize: 16,
        fontWeight: '600',
        textAlign: 'center',
    },
    imagesPreviewContainer: {
        marginBottom: 16,
    },
    imagesCountText: {
        color: Prep1stColors.white,
        fontSize: 14,
        marginBottom: 12,
        opacity: 0.9,
        fontWeight: '500',
    },
    imagesScrollView: {
        marginHorizontal: -20,
        paddingHorizontal: 20,
    },
    imagePreviewWrapper: {
        marginRight: 12,
        position: 'relative',
    },
    imagePreview: {
        width: 150,
        height: 150,
        borderRadius: 8,
        backgroundColor: '#f0f0f0',
    },
    removeImageButton: {
        position: 'absolute',
        top: 8,
        right: 8,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        borderRadius: 15,
        width: 30,
        height: 30,
        justifyContent: 'center',
        alignItems: 'center',
    },
    removeImageText: {
        color: Prep1stColors.white,
        fontSize: 20,
        fontWeight: 'bold',
    },
    button: {
        backgroundColor: Prep1stColors.gold,
        borderRadius: 8,
        padding: 16,
        alignItems: 'center',
        marginTop: 24,
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: 2,
        },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        elevation: 5,
    },
    buttonText: {
        color: Prep1stColors.white,
        fontSize: 18,
        fontWeight: '700',
        letterSpacing: 0.5,
    },
    historyButton: {
        backgroundColor: 'rgba(255, 255, 255, 0.15)',
        borderRadius: 8,
        padding: 16,
        alignItems: 'center',
        marginTop: 8,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.2)',
    },
    historyButtonText: {
        fontSize: 16,
        fontWeight: '600',
        color: Prep1stColors.gold,
    },
    historyButtonRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    modalContent: {
        backgroundColor: Prep1stColors.purple,
        borderRadius: 16,
        padding: 24,
        width: '100%',
        maxWidth: 400,
        borderWidth: 2,
        borderColor: Prep1stColors.gold,
    },
    modalTitle: {
        fontSize: 24,
        fontWeight: '700',
        color: Prep1stColors.white,
        marginBottom: 8,
        textAlign: 'center',
    },
    modalSubtitle: {
        fontSize: 16,
        color: Prep1stColors.white,
        opacity: 0.9,
        marginBottom: 24,
        textAlign: 'center',
    },
    modalInput: {
        backgroundColor: Prep1stColors.white,
        borderRadius: 8,
        padding: 16,
        fontSize: 16,
        textAlign: 'center',
        letterSpacing: 0,
        fontWeight: '600',
        marginBottom: 24,
        borderWidth: 2,
        borderColor: Prep1stColors.gold,
    },
    modalButtons: {
        flexDirection: 'row',
        gap: 12,
    },
    modalButton: {
        flex: 1,
        padding: 16,
        borderRadius: 8,
        alignItems: 'center',
    },
    modalButtonCancel: {
        backgroundColor: 'rgba(255, 255, 255, 0.15)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.2)',
    },
    modalButtonCancelText: {
        color: Prep1stColors.white,
        fontSize: 16,
        fontWeight: '600',
    },
    modalButtonPrimary: {
        backgroundColor: Prep1stColors.gold,
    },
    modalButtonPrimaryText: {
        color: Prep1stColors.white,
        fontSize: 16,
        fontWeight: '700',
    },
    foundClassCard: {
        backgroundColor: Prep1stColors.gold,
        borderRadius: 12,
        padding: 20,
        marginBottom: 24,
        alignItems: 'center',
    },
    foundClassName: {
        fontSize: 22,
        fontWeight: '700',
        color: Prep1stColors.white,
        marginBottom: 8,
    },
    foundClassCode: {
        fontSize: 18,
        color: Prep1stColors.white,
        opacity: 0.9,
    },
    modalConfirmText: {
        fontSize: 18,
        color: Prep1stColors.white,
        textAlign: 'center',
        marginBottom: 24,
        fontWeight: '600',
    },
    bottomLogoutContainer: {
        padding: 24,
        paddingBottom: 40,
        alignItems: 'center',
    },
    bottomLogoutButton: {
        padding: 12,
        paddingHorizontal: 24,
    },
    bottomLogoutText: {
        color: Prep1stColors.gold,
        fontSize: 16,
        fontWeight: '600',
    },
});
