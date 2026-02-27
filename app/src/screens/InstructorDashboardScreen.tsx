import ActivityIndicatorDot from '@/components/ActivityIndicatorDot';
import { Prep1stColors } from '@/constants/theme';
import { useFocusEffect } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Modal,
    Platform,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { Class, StudyLog, User } from '../types';
import {
    createClass,
    deleteClass,
    getClassById,
    getClassesByInstructor,
    getStudyLogsByClass,
    getStudents,
    getUserById,
} from '../services/backend';

/** Get the most recent activity timestamp from a study log (upload, feedback, or reply). */
function getLastActivityTimestamp(log: StudyLog): number {
    const timestamps = [
        log.createdAt ? new Date(log.createdAt).getTime() : 0,
        log.instructorFeedbackDate ? new Date(log.instructorFeedbackDate).getTime() : 0,
        log.studentReplyDate ? new Date(log.studentReplyDate).getTime() : 0,
    ];
    if (log.instructorFeedbacks?.length) {
        log.instructorFeedbacks.forEach((f) => timestamps.push(f.date ? new Date(f.date).getTime() : 0));
    }
    return Math.max(...timestamps);
}

type ViewMode = 'initial' | 'classes' | 'classSelected';

export default function InstructorDashboardScreen() {
    const { user, logout } = useAuth();
    const params = useLocalSearchParams<{ classId?: string }>();
    const [viewMode, setViewMode] = useState<ViewMode>('initial');
    const [selectedClass, setSelectedClass] = useState<Class | null>(null);
    const [classes, setClasses] = useState<Class[]>([]);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [className, setClassName] = useState('');
    const [classCode, setClassCode] = useState('');
    const [students, setStudents] = useState<User[]>([]);
    const [classStudents, setClassStudents] = useState<User[]>([]);
    const [totalHours, setTotalHours] = useState(0);
    const [weeklyHours, setWeeklyHours] = useState(0);
    const [refreshing, setRefreshing] = useState(false);
    const [classLastActivity, setClassLastActivity] = useState<Record<string, number>>({});
    const [studentLastActivity, setStudentLastActivity] = useState<Record<string, number>>({});

    useEffect(() => {
        if (params.classId) {
            loadClass(params.classId);
        } else {
            loadClasses();
        }
    }, [params.classId]);

    useEffect(() => {
        if (selectedClass) {
            loadClassData();
        }
    }, [selectedClass]);

    useFocusEffect(
        useCallback(() => {
            if (selectedClass) loadClassData();
            else loadClasses();
        }, [selectedClass])
    );

    const loadClasses = async () => {
        if (!user) return;
        try {
            const instructorClasses = await getClassesByInstructor(user.id);
            setClasses(instructorClasses);
            if (instructorClasses.length === 0) {
                setViewMode('initial');
            }
            const activityMap: Record<string, number> = {};
            await Promise.all(
                instructorClasses.map(async (c) => {
                    const logs = await getStudyLogsByClass(c.id);
                    const unacknowledged = logs.filter((l) => !l.instructorAcknowledgedAt);
                    const maxTs = unacknowledged.length
                        ? Math.max(...unacknowledged.map(getLastActivityTimestamp))
                        : 0;
                    activityMap[c.id] = maxTs;
                })
            );
            setClassLastActivity(activityMap);
        } catch (error) {
            console.error('Error loading classes:', error);
        }
    };

    const loadClass = async (classId: string) => {
        try {
            const classToSelect = await getClassById(classId);
            if (classToSelect && classToSelect.instructorId === user?.id) {
                setSelectedClass(classToSelect);
                setViewMode('classSelected');
            }
        } catch (error) {
            console.error('Error loading class:', error);
        }
    };

    const loadClassData = async () => {
        if (!selectedClass) return;

        try {
            const allStudents = await getStudents();
            const classStudentIds = selectedClass.studentIds;
            const studentsInClass = allStudents.filter((s) => classStudentIds.includes(s.id));

            const logs = await getStudyLogsByClass(selectedClass.id);
            const total = logs.reduce((sum, log) => sum + log.hours, 0);
            setTotalHours(total);

            const weekAgo = new Date();
            weekAgo.setDate(weekAgo.getDate() - 7);
            const weeklyLogs = logs.filter((log) => new Date(log.date) >= weekAgo);
            const weeklyTotal = weeklyLogs.reduce((sum, log) => sum + log.hours, 0);
            setWeeklyHours(weeklyTotal);

            const studentActivity: Record<string, number> = {};
            let classMaxTs = 0;
            for (const log of logs) {
                if (log.instructorAcknowledgedAt) continue;
                const ts = getLastActivityTimestamp(log);
                classMaxTs = Math.max(classMaxTs, ts);
                studentActivity[log.studentId] = Math.max(
                    studentActivity[log.studentId] ?? 0,
                    ts
                );
            }
            setStudentLastActivity(studentActivity);
            setClassLastActivity((prev) => ({
                ...prev,
                [selectedClass.id]: classMaxTs,
            }));

            const sorted = [...studentsInClass].sort((a, b) => {
                const tsA = studentActivity[a.id] ?? 0;
                const tsB = studentActivity[b.id] ?? 0;
                return tsB - tsA;
            });
            setClassStudents(sorted);
        } catch (error) {
            console.error('Error loading class data:', error);
        }
    };

    const handleCreateClass = async () => {
        if (!user) return;

        if (!className.trim()) {
            Alert.alert('Error', 'Please enter a class name');
            return;
        }

        if (!classCode.trim() || classCode.trim().length !== 4) {
            Alert.alert('Error', 'Please enter a 4-digit class code');
            return;
        }

        // Check if code contains only digits
        if (!/^\d{4}$/.test(classCode.trim())) {
            Alert.alert('Error', 'Class code must be 4 digits');
            return;
        }

        try {
            const newClass = await createClass(className.trim(), classCode.trim(), user.id);
            setShowCreateModal(false);
            setClassName('');
            setClassCode('');
            await loadClasses();
            Alert.alert('Success', `Class "${newClass.name}" created successfully!`, [
                {
                    text: 'OK',
                    onPress: () => {
                        setSelectedClass(newClass);
                        setViewMode('classSelected');
                    },
                },
            ]);
        } catch (error: any) {
            Alert.alert('Error', error.message || 'Failed to create class. Please try again.');
            console.error('Error creating class:', error);
        }
    };

    const handleDeleteClass = (classToDelete: Class) => {
        Alert.alert(
            'Delete Class',
            `Are you sure you want to delete "${classToDelete.name}"? This action cannot be undone.`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await deleteClass(classToDelete.id);
                            if (selectedClass?.id === classToDelete.id) {
                                setSelectedClass(null);
                                setViewMode('classes');
                            }
                            await loadClasses();
                            Alert.alert('Success', 'Class deleted successfully');
                        } catch (error) {
                            Alert.alert('Error', 'Failed to delete class. Please try again.');
                            console.error('Error deleting class:', error);
                        }
                    },
                },
            ]
        );
    };

    const handleStudentPress = (student: User) => {
        router.push({
            pathname: '/student-detail',
            params: { studentId: student.id, classId: selectedClass?.id },
        });
    };

    const onRefresh = async () => {
        setRefreshing(true);
        if (selectedClass) {
            await loadClassData();
        } else {
            await loadClasses();
        }
        setRefreshing(false);
    };

    const handleLogout = () => {
        logout();
        router.replace('/login');
    };

    const renderInitialView = () => (
        <View style={styles.container}>
            <View style={styles.header}>
                <View style={styles.placeholder} />
                <View style={styles.placeholder} />
                <View style={styles.placeholder} />
            </View>
            <View style={styles.initialContainer}>
                <Text style={styles.initialTitle}>Welcome, {user?.name}!</Text>
                <Text style={styles.initialDescription}>Get started by creating or viewing classes</Text>
                <TouchableOpacity style={styles.primaryButton} onPress={() => setShowCreateModal(true)}>
                    <Text style={styles.primaryButtonText}>Create Class</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={styles.secondaryButton}
                    onPress={async () => {
                        await loadClasses();
                        setViewMode('classes');
                    }}>
                    <View style={styles.buttonWithDot}>
                        <Text style={styles.secondaryButtonText}>View Classes</Text>
                        <ActivityIndicatorDot
                            visible={
                                Object.values(classLastActivity).some((ts) => ts > 0)
                            }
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
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => setViewMode('initial')}>
                    <Text style={styles.backButton}>← Back</Text>
                </TouchableOpacity>
                <Text style={styles.title}>My Classes</Text>
                <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
                    <Text style={styles.logoutText}>Logout</Text>
                </TouchableOpacity>
            </View>

            <ScrollView
                style={styles.content}
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
                {classes.length === 0 ? (
                    <View style={styles.emptyContainer}>
                        <Text style={styles.emptyText}>No classes yet</Text>
                        <Text style={styles.emptySubtext}>Create a class to get started</Text>
                        <TouchableOpacity style={styles.primaryButton} onPress={() => setShowCreateModal(true)}>
                            <Text style={styles.primaryButtonText}>Create Class</Text>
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
                                <View style={styles.classCardHeader}>
                                    <View style={styles.classCardInfo}>
                                        <View style={styles.classCardTitleRow}>
                                            <Text style={styles.classCardName}>{classItem.name}</Text>
                                            <ActivityIndicatorDot
                                                visible={(classLastActivity[classItem.id] ?? 0) > 0}
                                            />
                                        </View>
                                        <Text style={styles.classCardCode}>Code: {classItem.code}</Text>
                                        <Text style={styles.classCardStudents}>
                                            {classItem.studentIds.length} student{classItem.studentIds.length !== 1 ? 's' : ''}
                                        </Text>
                                    </View>
                                    <TouchableOpacity
                                        style={styles.deleteClassButton}
                                        onPress={(e) => {
                                            e.stopPropagation();
                                            handleDeleteClass(classItem);
                                        }}>
                                        <Text style={styles.deleteClassButtonText}>×</Text>
                                    </TouchableOpacity>
                                </View>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}
            </ScrollView>
        </View>
    );

    const renderClassSelectedView = () => {
        if (!selectedClass) return null;

        return (
            <View style={styles.container}>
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
                            <Text style={styles.headerTitle}>{selectedClass.name}</Text>
                            <ActivityIndicatorDot
                                visible={(classLastActivity[selectedClass.id] ?? 0) > 0}
                            />
                        </View>
                        <Text style={styles.headerSubtitle}>Code: {selectedClass.code}</Text>
                    </View>
                    <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
                        <Text style={styles.logoutText}>Logout</Text>
                    </TouchableOpacity>
                </View>

                <ScrollView
                    style={styles.content}
                    contentContainerStyle={styles.scrollContent}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
                    <View style={styles.summaryCard}>
                        <View style={styles.summaryRow}>
                            <View style={styles.summaryItem}>
                                <Text style={styles.summaryValue}>{weeklyHours.toFixed(1)}</Text>
                                <Text style={styles.summaryLabel}>Weekly Hours</Text>
                            </View>
                            <View style={styles.summaryItem}>
                                <Text style={styles.summaryValue}>{totalHours.toFixed(1)}</Text>
                                <Text style={styles.summaryLabel}>Total Hours</Text>
                            </View>
                        </View>
                    </View>

                    <View style={styles.studentsHeader}>
                        <Text style={styles.sectionTitle}>
                            Students ({classStudents.length})
                        </Text>
                    </View>

                    {classStudents.length === 0 ? (
                        <View style={styles.emptyContainer}>
                            <Text style={styles.emptyText}>No students in this class yet</Text>
                            <Text style={styles.emptySubtext}>
                                Students can join using the class code: {selectedClass.code}
                            </Text>
                        </View>
                    ) : (
                        <View style={styles.studentsList}>
                            {classStudents.map((student) => {
                                const maxTsInClass = Math.max(
                                    ...Object.values(studentLastActivity),
                                    0
                                );
                                const isMostRecent =
                                    (studentLastActivity[student.id] ?? 0) === maxTsInClass &&
                                    maxTsInClass > 0;
                                return (
                                    <TouchableOpacity
                                        key={student.id}
                                        style={styles.studentCard}
                                        onPress={() => handleStudentPress(student)}>
                                        <View style={styles.studentInfo}>
                                            <View style={styles.studentNameRow}>
                                                <Text style={styles.studentName}>{student.name}</Text>
                                                <ActivityIndicatorDot visible={isMostRecent} />
                                            </View>
                                            <Text style={styles.studentEmail}>{student.email}</Text>
                                        </View>
                                        <Text style={styles.viewDetails}>View Details →</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    )}
                </ScrollView>
            </View>
        );
    };

    return (
        <View style={styles.container}>
            {viewMode === 'initial' && renderInitialView()}
            {viewMode === 'classes' && renderClassesView()}
            {viewMode === 'classSelected' && renderClassSelectedView()}

            {/* Create Class Modal */}
            <Modal visible={showCreateModal} transparent animationType="slide" onRequestClose={() => setShowCreateModal(false)}>
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Create Class</Text>

                        <Text style={styles.modalLabel}>Class Name</Text>
                        <TextInput
                            style={styles.modalInput}
                            placeholder="Enter class name"
                            placeholderTextColor="#999"
                            value={className}
                            onChangeText={setClassName}
                            autoFocus
                        />

                        <Text style={styles.modalLabel}>Class Code (4 digits)</Text>
                        <TextInput
                            style={styles.modalInput}
                            placeholder="Enter 4-digit code"
                            placeholderTextColor="#999"
                            value={classCode}
                            onChangeText={(text) => {
                                const numericText = text.replace(/[^0-9]/g, '');
                                if (numericText.length <= 4) {
                                    setClassCode(numericText);
                                }
                            }}
                            keyboardType="number-pad"
                            maxLength={4}
                        />

                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                style={[styles.modalButton, styles.modalButtonCancel]}
                                onPress={() => {
                                    setShowCreateModal(false);
                                    setClassName('');
                                    setClassCode('');
                                }}>
                                <Text style={styles.modalButtonCancelText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.modalButton, styles.modalButtonPrimary]} onPress={handleCreateClass}>
                                <Text style={styles.modalButtonPrimaryText}>Create</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>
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
    headerTitle: {
        fontSize: 20,
        color: Prep1stColors.white,
        fontWeight: '700',
    },
    headerSubtitle: {
        fontSize: 14,
        color: Prep1stColors.white,
        opacity: 0.8,
        marginTop: 4,
    },
    title: {
        fontSize: 28,
        fontWeight: '700',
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
    placeholder: {
        width: 60,
    },
    initialDescription: {
        fontSize: 16,
        color: Prep1stColors.white,
        opacity: 0.8,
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
    studentNameRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    content: {
        flex: 1,
        backgroundColor: Prep1stColors.purple,
    },
    scrollContent: {
        padding: 24,
        paddingTop: 0,
    },
    classesList: {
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
    classCardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    classCardInfo: {
        flex: 1,
    },
    classCardName: {
        fontSize: 22,
        color: Prep1stColors.white,
        fontWeight: '700',
        marginBottom: 8,
    },
    classCardCode: {
        fontSize: 18,
        color: Prep1stColors.white,
        opacity: 0.9,
        marginBottom: 4,
    },
    classCardStudents: {
        fontSize: 16,
        color: Prep1stColors.white,
        opacity: 0.8,
    },
    deleteClassButton: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    deleteClassButtonText: {
        color: Prep1stColors.white,
        fontSize: 24,
        fontWeight: 'bold',
        lineHeight: 28,
    },
    summaryCard: {
        backgroundColor: Prep1stColors.gold,
        borderRadius: 12,
        padding: 24,
        alignItems: 'center',
        marginBottom: 32,
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: 2,
        },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        elevation: 5,
    },
    summaryRow: {
        flexDirection: 'row',
        gap: 32,
        width: '100%',
        justifyContent: 'center',
    },
    summaryItem: {
        alignItems: 'center',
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
    studentsHeader: {
        marginBottom: 16,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: Prep1stColors.white,
    },
    emptyContainer: {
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
    studentsList: {
        gap: 12,
    },
    studentCard: {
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
    studentInfo: {
        marginBottom: 8,
    },
    studentName: {
        fontSize: 18,
        marginBottom: 4,
        color: Prep1stColors.white,
        fontWeight: '700',
    },
    studentEmail: {
        fontSize: 14,
        color: Prep1stColors.white,
        opacity: 0.9,
    },
    viewDetails: {
        fontSize: 14,
        color: Prep1stColors.white,
        fontWeight: '600',
        marginTop: 8,
        textDecorationLine: 'underline',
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
        marginBottom: 24,
        textAlign: 'center',
    },
    modalLabel: {
        fontSize: 16,
        fontWeight: '600',
        color: Prep1stColors.white,
        marginBottom: 8,
        marginTop: 16,
    },
    modalInput: {
        backgroundColor: Prep1stColors.white,
        borderRadius: 8,
        padding: 16,
        fontSize: 16,
        borderWidth: 1,
        borderColor: Prep1stColors.purpleLight,
        color: '#11181C',
    },
    modalButtons: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 24,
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
