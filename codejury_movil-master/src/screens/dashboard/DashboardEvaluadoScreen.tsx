import React, { useState, useRef, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    Alert,
    RefreshControl,
    ViewToken,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, fontSize, fontWeight, borderRadius, shadows } from '../../theme';
import { StatusBadge, Button, VideoPreviewCard } from '../../components/common';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList, Project, ProjectStatus } from '../../types';
// @ts-ignore
import { Feather } from '@expo/vector-icons';
import { RouteProp, useFocusEffect, useIsFocused } from '@react-navigation/native';
import { projectsService } from '../../services/api';

type DashboardEvaluadoScreenRouteProp = RouteProp<RootStackParamList, 'DashboardEvaluado'>;

type DashboardEvaluadoScreenProps = {
    navigation: NativeStackNavigationProp<RootStackParamList, 'DashboardEvaluado'>;
    route: DashboardEvaluadoScreenRouteProp;
};

type TabType = 'todos' | 'en_revision' | 'calificados';

export const DashboardEvaluadoScreen: React.FC<DashboardEvaluadoScreenProps> = ({ navigation, route }) => {
    const { user } = route.params;
    const [projects, setProjects] = useState<Project[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<TabType>('todos');
    const [activeCategory, setActiveCategory] = useState<'Todas' | 'Aplicacion' | 'Juego'>('Todas');
    const [refreshing, setRefreshing] = useState(false);
    const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
    const isFocused = useIsFocused();

    const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
        if (viewableItems.length > 0) {
            setActiveVideoId(viewableItems[0].item.id);
        }
    }).current;

    const viewabilityConfig = useRef({
        itemVisiblePercentThreshold: 70,
    }).current;

    const onRefresh = React.useCallback(async () => {
        setRefreshing(true);
        await fetchProjects();
        setRefreshing(false);
    }, [user.id]);

    const fetchProjects = async () => {
        try {
            setLoading(true);
            const data = await projectsService.getAll(user.id);
            // Map API response to UI Project type
            const mappedProjects: Project[] = data.map((p: any) => {
                // ✅ FIX: pasar totalEvaluaciones a mapStatus para rescatar proyectos
                // que ya tenían calificaciones antes del fix del backend
                const mappedStatus = mapStatus(p.estado, p.totalEvaluaciones);
                return {
                    id: p.id,
                    name: p.nombre || 'Sin nombre',
                    description: p.descripcion || 'Sin descripción',
                    team: p.equipo || [],
                    status: mappedStatus,
                    progress: calculateProgress(mappedStatus, p.totalEvaluaciones),
                    lastUpdated: new Date(p.fechaCreacion).toLocaleDateString(),
                    evidences: [],
                    finalScore: p.promedioFuncionalidad ? (p.promedioFuncionalidad + p.promedioCalidadCodigo + p.promedioUxUi) / 3 : undefined,
                    estadoAprobacion: p.estadoAprobacion || 'Activo',
                    motivoRechazo: p.motivoRechazo || null,
                    videoUrl: p.videoUrl || undefined,
                    informeUrl: p.informeUrl || undefined,
                    repositorioUrl: p.repositorioUrl || undefined,
                    categoria: p.categoria || 'Aplicacion',
                    videoPreviewUrl: p.videoPreviewUrl || undefined,
                    logoUrl: p.logoUrl || undefined,
                };
            });
            setProjects(mappedProjects);
        } catch (error) {
            console.error('Error fetching projects:', error);
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(
        React.useCallback(() => {
            fetchProjects();
        }, [user.id])
    );

    // Helper to map backend status string to frontend ProjectStatus
    // ✅ FIX: también acepta totalEvaluaciones como fallback para proyectos
    // que ya tenían evaluaciones antes del fix del backend
    const mapStatus = (status: string, totalEvaluaciones: number = 0): ProjectStatus => {
        const s = status?.toLowerCase();
        // Si ya tiene evaluaciones, siempre es 'calificado' sin importar el campo estado
        if (totalEvaluaciones > 0) return 'calificado';
        if (s === 'finalizado' || s === 'calificado') return 'calificado';
        if (s === 'en revisión' || s === 'en revision') return 'en_revision';
        if (s === 'entregado') return 'entregado';
        return 'en_progreso';
    };

    const calculateProgress = (mappedStatus: string, evals: number) => {
        // ✅ FIX: recibe ya el status mapeado ('calificado', 'en_revision', etc.)
        const s = mappedStatus?.toLowerCase();
        if (s === 'calificado' || evals > 0) return 100;
        if (s === 'en_revision' || s === 'en revisión') return 60;
        return 30;
    };

    const projectCount = projects.length;

    const filteredProjects = projects.filter(project => {
        let statusMatch = true;
        if (activeTab === 'en_revision') statusMatch = project.status === 'entregado' || project.status === 'en_revision' || project.status === 'en_progreso';
        if (activeTab === 'calificados') statusMatch = project.status === 'calificado';
        
        let categoryMatch = true;
        const projCategory = project.categoria || 'Aplicacion';
        if (activeCategory === 'Aplicacion') categoryMatch = projCategory === 'Aplicacion';
        if (activeCategory === 'Juego') categoryMatch = projCategory === 'Juego';
        
        return statusMatch && categoryMatch;
    });

    const getProgressSteps = (project: any) => {
        const aprobacion = project.estadoAprobacion || 'Pendiente';
        const status = project.status;

        // Steps: Pendiente Revisión → Aprobado → Calificado
        const steps = ['Pendiente Revisión', 'Aprobado', 'Calificado'];
        let activeStep = 0;

        if (aprobacion === 'Rechazado') {
            // Rejected — stays at step 0 with rejected styling
            return steps.map((step, index) => ({
                label: index === 0 ? 'Rechazado' : step,
                isActive: index === 0,
                isCurrent: index === 0,
                isRejected: index === 0,
            }));
        }

        if (aprobacion === 'Activo') activeStep = 1;
        if (status === 'calificado') activeStep = 2;

        return steps.map((step, index) => ({
            label: step,
            isActive: index <= activeStep,
            isCurrent: index === activeStep,
            isRejected: false,
        }));
    };

    const getApprovalColor = (estado: string) => {
        if (estado === 'Activo') return '#10B981';
        if (estado === 'Rechazado') return '#EF4444';
        return '#F59E0B'; // Pendiente
    };

    const getApprovalLabel = (estado: string) => {
        if (estado === 'Activo') return '✅ Aprobado';
        if (estado === 'Rechazado') return '❌ Rechazado';
        return '⏳ Pendiente de Revisión';
    };

    const handleProjectPress = (project: Project) => {
        if (project.status === 'calificado') {
            navigation.navigate('ResumenEvaluacion', { evaluationId: project.id });
        } else {
            navigation.navigate('CargaDocumentos', { projectId: project.id, userId: user.id });
        }
    };

    const renderProjectCard = ({ item: project }: { item: any }) => {
        const steps = getProgressSteps(project);
        const isCalificado = project.status === 'calificado';
        const aprobacion = project.estadoAprobacion || 'Pendiente';
        const approvalColor = getApprovalColor(aprobacion);

        return (
            <TouchableOpacity
                style={styles.projectCard}
                onPress={() => navigation.navigate('ProjectDetails', { projectId: project.id })}
                activeOpacity={0.7}
            >
                {/* Video Preview */}
                {project.videoPreviewUrl ? (
                    <VideoPreviewCard 
                        videoUrl={project.videoPreviewUrl} 
                        projectName={project.name} 
                        isActive={isFocused && (activeVideoId === project.id || filteredProjects.length === 1)}
                    />
                ) : null}

                <View style={styles.cardHeader}>
                    <View style={styles.teamAvatar}>
                        <Text style={styles.avatarText}>{project.name.charAt(0)}</Text>
                    </View>
                    <View style={styles.cardInfo}>
                        <Text style={styles.projectName} numberOfLines={1} ellipsizeMode="tail">{project.name}</Text>
                        {/* Category badge */}
                        <View style={[
                            styles.categoryBadge,
                            project.categoria === 'Juego' ? styles.categoryBadgeGame : styles.categoryBadgeApp,
                        ]}>
                            <Text style={[
                                styles.categoryBadgeText,
                                project.categoria === 'Juego' ? styles.categoryBadgeTextGame : styles.categoryBadgeTextApp,
                            ]}>
                                {project.categoria === 'Juego' ? '🎮 Juego' : '📱 Aplicación'}
                            </Text>
                        </View>
                        <Text numberOfLines={3} ellipsizeMode="tail" style={styles.projectDescription}>{project.description}</Text>
                    </View>
                    <View style={[styles.approvalBadge, { backgroundColor: approvalColor + '20', borderColor: approvalColor + '40' }]}>
                        <Text style={[styles.approvalBadgeText, { color: approvalColor }]}>
                            {getApprovalLabel(aprobacion)}
                        </Text>
                    </View>
                </View>

                <View style={styles.progressSection}>
                    <Text style={styles.progressLabel}>PROGRESO DEL PROYECTO</Text>

                    <View style={styles.progressTrack}>
                        {steps.map((step: any, index: number) => (
                            <React.Fragment key={step.label + index}>
                                <View style={[
                                    styles.progressDot,
                                    step.isActive && !step.isRejected && styles.progressDotActive,
                                    step.isCurrent && !step.isRejected && styles.progressDotCurrent,
                                    step.isRejected && { backgroundColor: '#EF4444', width: 16, height: 16, borderRadius: 8 },
                                ]}>
                                    {isCalificado && index === steps.length - 1 && (
                                        <Text style={styles.checkmark}>✓</Text>
                                    )}
                                    {step.isRejected && (
                                        <Text style={styles.checkmark}>✕</Text>
                                    )}
                                </View>
                                {index < steps.length - 1 && (
                                    <View style={[
                                        styles.progressLine,
                                        step.isActive && !step.isRejected && styles.progressLineActive,
                                        step.isRejected && { backgroundColor: '#EF4444' },
                                    ]} />
                                )}
                            </React.Fragment>
                        ))}
                    </View>

                    <View style={styles.stepLabels}>
                        {steps.map((step: any, index: number) => (
                            <Text
                                key={step.label + index}
                                style={[
                                    styles.stepLabel,
                                    step.isActive && !step.isRejected && styles.stepLabelActive,
                                    step.isRejected && { color: '#EF4444', fontWeight: '700' as any },
                                ]}
                            >
                                {step.label}
                            </Text>
                        ))}
                    </View>
                </View>

                {/* Show rejection reason if applicable */}
                {aprobacion === 'Rechazado' && project.motivoRechazo && (
                    <View style={styles.rejectionBox}>
                        <Text style={styles.rejectionTitle}>Motivo del rechazo:</Text>
                        <Text style={styles.rejectionReason}>{project.motivoRechazo}</Text>
                    </View>
                )}

                {isCalificado ? (
                    <>
                        <View style={styles.scoreRow}>
                            <Text style={styles.scoreLabel}>Calificación Final</Text>
                            <View style={styles.scoreContainer}>
                                <Text style={styles.scoreValue}>{project.finalScore?.toFixed(1)}</Text>
                                <Text style={styles.scoreMax}>/ 10</Text>
                            </View>
                        </View>
                        <Button
                            title="Ver Resultados 📊"
                            onPress={() => handleProjectPress(project)}
                            size="md"
                            style={styles.resultsButton}
                        />
                    </>
                ) : (
                    <View style={styles.cardFooter}>
                        <View style={styles.timeInfo}>
                            <Text style={styles.timeIcon}>🕐</Text>
                            <Text style={styles.timeText}>{project.lastUpdated}</Text>
                        </View>
                        <Text style={styles.waitingText}>
                            {aprobacion === 'Pendiente' ? 'Esperando aprobación' :
                                aprobacion === 'Rechazado' ? 'Proyecto rechazado' :
                                    'Esperando evaluación'}
                        </Text>
                    </View>
                )}
            </TouchableOpacity>
        );
    };

    const handleLogout = () => {
        Alert.alert(
            'Cerrar Sesión',
            '¿Estás seguro de que quieres cerrar tu sesión?',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Salir',
                    style: 'destructive',
                    onPress: () => navigation.replace('Login')
                }
            ]
        );
    };

    return (
        <SafeAreaView style={styles.container}>
            {/* Header — mismo estilo que Evaluador */}
            <View style={styles.header}>
                <View style={styles.headerLeft}>
                    <View style={styles.logoSmall}>
                        <Text style={styles.logoIcon}>⚖</Text>
                    </View>
                    <Text style={styles.headerTitle}>Evaluado</Text>
                </View>
                <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
                    <Feather name="log-out" size={20} color={colors.primary} />
                </TouchableOpacity>
            </View>

            {/* Welcome Section */}
            <View style={styles.welcomeSection}>
                <Text style={styles.welcomeTitle}>Hola, {user.nombre.split(' ')[0]}</Text>
                <Text style={styles.welcomeSubtitle}>
                    Tienes <Text style={styles.highlightText}>{projectCount} proyectos</Text> en tu historial académico.
                </Text>
            </View>

            {/* Category Tabs (Aplicaciones / Juegos) */}
            <View style={styles.categoryTabsContainer}>
                <TouchableOpacity
                    style={[styles.categoryTab, activeCategory === 'Todas' && styles.categoryTabActive]}
                    onPress={() => setActiveCategory('Todas')}
                >
                    <Text style={[styles.categoryTabText, activeCategory === 'Todas' && styles.categoryTabTextActive]}>📍 Todas</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.categoryTab, activeCategory === 'Aplicacion' && styles.categoryTabActiveApp]}
                    onPress={() => setActiveCategory('Aplicacion')}
                >
                    <Text style={[styles.categoryTabText, activeCategory === 'Aplicacion' && styles.categoryTabTextActive]}>📱 Apps</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.categoryTab, activeCategory === 'Juego' && styles.categoryTabActiveGame]}
                    onPress={() => setActiveCategory('Juego')}
                >
                    <Text style={[styles.categoryTabText, activeCategory === 'Juego' && styles.categoryTabTextActive]}>🎮 Juegos</Text>
                </TouchableOpacity>
            </View>

            {/* Tabs */}
            <View style={styles.tabsContainer}>
                {[
                    { key: 'todos', label: 'Todos' },
                    { key: 'en_revision', label: 'En Revisión' },
                    { key: 'calificados', label: 'Calificados' },
                ].map((tab) => (
                    <TouchableOpacity
                        key={tab.key}
                        style={[styles.tab, activeTab === tab.key && styles.tabActive]}
                        onPress={() => setActiveTab(tab.key as TabType)}
                        activeOpacity={0.8}
                    >
                        <Text
                            style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}
                            numberOfLines={1}
                            adjustsFontSizeToFit={true}
                            minimumFontScale={0.7}
                        >
                            {tab.label}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* Projects List */}
            {loading ? (
                <Text style={{ textAlign: 'center', marginTop: 20 }}>Cargando proyectos...</Text>
            ) : filteredProjects.length > 0 ? (
                <FlatList
                    data={filteredProjects}
                    keyExtractor={(item) => item.id}
                    renderItem={renderProjectCard}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.projectsContent}
                    style={styles.projectsList}
                    onViewableItemsChanged={onViewableItemsChanged}
                    viewabilityConfig={viewabilityConfig}
                    // ── Memory optimizations to prevent Expo Go crash ──
                    windowSize={5}
                    maxToRenderPerBatch={3}
                    initialNumToRender={4}
                    removeClippedSubviews={true}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
                    }
                />
            ) : (
                <Text style={{ textAlign: 'center', marginTop: 20, color: colors.textSecondary }}>No tienes proyectos aún.</Text>
            )}

            {/* FAB */}
            <TouchableOpacity style={styles.fab} onPress={() => navigation.navigate('CargaDocumentos', { projectId: 'new', userId: user.id })}>
                <Text style={styles.fabIcon}>+</Text>
            </TouchableOpacity>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8F9FA',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.lg,
        paddingBottom: spacing.md,
        backgroundColor: '#F8F9FA',
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    // Avatar/logo cuadrado igual que Evaluador
    logoSmall: {
        width: 36,
        height: 36,
        borderRadius: 12,
        backgroundColor: colors.primaryLight + '30',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: spacing.sm,
    },
    logoIcon: {
        fontSize: 18,
    },
    headerTitle: {
        fontSize: fontSize.lg,
        fontWeight: fontWeight.bold,
        color: colors.textPrimary,
    },
    welcomeSection: {
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
    },
    welcomeTitle: {
        fontSize: 28,
        fontWeight: fontWeight.bold,
        color: colors.textPrimary,
        letterSpacing: -0.5,
    },
    welcomeSubtitle: {
        fontSize: fontSize.md,
        color: colors.textSecondary,
        marginTop: spacing.xs,
        lineHeight: 22,
    },
    highlightText: {
        color: colors.primary,
        fontWeight: fontWeight.semibold,
    },
    tabsContainer: {
        flexDirection: 'row',
        paddingHorizontal: spacing.lg,
        marginBottom: spacing.md,
        gap: spacing.xs,
    },
    tab: {
        flex: 1,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.xs,
        borderRadius: borderRadius.full,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.inputBorder,
        alignItems: 'center',
        justifyContent: 'center',
    },
    tabActive: {
        backgroundColor: colors.textPrimary,
        borderColor: colors.textPrimary,
        ...shadows.sm,
    },
    tabText: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.medium,
        color: colors.textSecondary,
        textAlign: 'center',
    },
    tabTextActive: {
        color: colors.white,
        fontWeight: fontWeight.bold,
    },
    projectsList: {
        flex: 1,
        paddingHorizontal: spacing.lg,
    },
    projectsContent: {
        paddingBottom: spacing.xxl * 2,
    },
    projectCard: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.xl,
        padding: spacing.lg,
        marginBottom: spacing.md,
        borderWidth: 1,
        borderColor: colors.inputBorder,
        ...shadows.sm,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginBottom: spacing.lg,
    },
    teamAvatar: {
        width: 52,
        height: 52,
        borderRadius: 16,
        backgroundColor: colors.primaryLight + '15',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: spacing.md,
    },
    avatarText: {
        fontSize: fontSize.xl,
        fontWeight: fontWeight.bold,
        color: colors.primary,
    },
    cardInfo: {
        flex: 1,
        paddingRight: spacing.sm,
    },
    projectName: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.semibold,
        color: colors.textPrimary,
    },
    projectDescription: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    progressSection: {
        marginBottom: spacing.md,
    },
    progressLabel: {
        fontSize: fontSize.xs,
        color: colors.textSecondary,
        fontWeight: fontWeight.medium,
        marginBottom: spacing.sm,
    },
    progressTrack: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: spacing.xs,
    },
    progressDot: {
        width: 12,
        height: 12,
        borderRadius: 6,
        backgroundColor: colors.inputBorder,
        alignItems: 'center',
        justifyContent: 'center',
    },
    progressDotActive: {
        backgroundColor: colors.primary,
    },
    progressDotCurrent: {
        width: 16,
        height: 16,
        borderRadius: 8,
    },
    progressLine: {
        flex: 1,
        height: 2,
        backgroundColor: colors.inputBorder,
        marginHorizontal: spacing.xs,
    },
    progressLineActive: {
        backgroundColor: colors.primary,
    },
    checkmark: {
        color: colors.white,
        fontSize: 10,
        fontWeight: fontWeight.bold,
    },
    stepLabels: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    stepLabel: {
        fontSize: fontSize.xs,
        color: colors.textSecondary,
    },
    stepLabelActive: {
        color: colors.primary,
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    timeInfo: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    timeIcon: {
        fontSize: 14,
        marginRight: spacing.xs,
    },
    timeText: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    waitingText: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    approvalBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        borderWidth: 1,
    },
    approvalBadgeText: {
        fontSize: 10,
        fontWeight: '700' as any,
    },
    rejectionBox: {
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        borderLeftWidth: 3,
        borderLeftColor: '#EF4444',
        borderRadius: 8,
        padding: 10,
        marginBottom: 12,
    },
    rejectionTitle: {
        fontSize: 11,
        fontWeight: '700' as any,
        color: '#EF4444',
        textTransform: 'uppercase' as any,
        marginBottom: 2,
    },
    rejectionReason: {
        fontSize: 13,
        color: colors.textSecondary,
        lineHeight: 18,
    },
    scoreRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: spacing.lg,
        marginTop: spacing.md,
        backgroundColor: colors.background,
        paddingVertical: spacing.md,
        borderRadius: borderRadius.lg,
    },
    scoreLabel: {
        fontSize: fontSize.md,
        color: colors.textSecondary,
        fontWeight: fontWeight.medium,
        marginRight: spacing.md,
        display: 'none',
    },
    scoreContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        width: 80,
        height: 80,
        borderRadius: 40,
        borderWidth: 4,
        borderColor: colors.completed + '40',
        backgroundColor: colors.completedBg,
        ...shadows.sm,
    },
    scoreValue: {
        fontSize: fontSize.xxl,
        fontWeight: fontWeight.bold,
        color: colors.completed,
    },
    scoreMax: {
        fontSize: fontSize.xs,
        color: colors.textSecondary,
        marginTop: -4,
    },
    resultsButton: {
        backgroundColor: colors.primary,
    },
    fab: {
        position: 'absolute',
        bottom: spacing.lg,
        right: spacing.lg,
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        ...shadows.lg,
    },
    fabIcon: {
        fontSize: 24,
    },
    logoutButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.inputBorder,
        alignItems: 'center',
        justifyContent: 'center',
    },
    logoutText: {
        fontSize: 18,
    },
    categoryTabsContainer: {
        flexDirection: 'row',
        paddingHorizontal: spacing.xl,
        marginBottom: spacing.sm,
        gap: spacing.sm,
    },
    categoryTab: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: borderRadius.md,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.inputBorder,
        alignItems: 'center',
    },
    categoryTabActive: {
        backgroundColor: colors.primaryLight + '20',
        borderColor: colors.primary,
    },
    categoryTabActiveApp: {
        backgroundColor: '#10B98120', // Emerald for Apps
        borderColor: '#10B981',
    },
    categoryTabActiveGame: {
        backgroundColor: '#8B5CF620', // Purple for Games
        borderColor: '#8B5CF6',
    },
    categoryTabText: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.medium,
        color: colors.textSecondary,
    },
    categoryTabTextActive: {
        color: colors.textPrimary,
        fontWeight: 'bold',
    },
    // ── Category badge shown inside each project card ──
    categoryBadge: {
        alignSelf: 'flex-start',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 6,
        marginTop: 3,
        marginBottom: 4,
    },
    categoryBadgeApp: {
        backgroundColor: '#10B98120',
        borderWidth: 1,
        borderColor: '#10B98150',
    },
    categoryBadgeGame: {
        backgroundColor: '#8B5CF620',
        borderWidth: 1,
        borderColor: '#8B5CF650',
    },
    categoryBadgeText: {
        fontSize: 10,
        fontWeight: '700' as any,
    },
    categoryBadgeTextApp: {
        color: '#059669',
    },
    categoryBadgeTextGame: {
        color: '#7C3AED',
    },
});

export default DashboardEvaluadoScreen;
