import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    Image,
    Alert,
    Animated,
    RefreshControl,
    ViewToken,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, fontSize, fontWeight, shadows, borderRadius } from '../../theme';
import { StatusBadge, VideoPreviewCard } from '../../components/common';
// @ts-ignore
import { Feather } from '@expo/vector-icons';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList, Project, ProjectStatus } from '../../types';
import { RouteProp, useFocusEffect, useIsFocused } from '@react-navigation/native';
import { projectsService, evaluationsService } from '../../services/api';

type DashboardEvaluadorScreenRouteProp = RouteProp<RootStackParamList, 'DashboardEvaluador'>;

type DashboardEvaluadorScreenProps = {
    navigation: NativeStackNavigationProp<RootStackParamList, 'DashboardEvaluador'>;
    route: DashboardEvaluadorScreenRouteProp;
};

type TabType = 'todos' | 'pendientes' | 'completados';

export const DashboardEvaluadorScreen: React.FC<DashboardEvaluadorScreenProps> = ({ navigation, route }) => {
    const { user } = route.params;
    const [projects, setProjects] = useState<Project[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [activeTab, setActiveTab] = useState<TabType>('todos');
    const [activeCategory, setActiveCategory] = useState<'Todas' | 'Aplicacion' | 'Juego'>('Todas');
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

    const fadeAnim = useRef(new Animated.Value(0)).current;

    const animateList = () => {
        fadeAnim.setValue(0);
        Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
        }).start();
    };

    useEffect(() => {
        animateList();
    }, [activeTab]);

    const fetchProjects = async () => {
        try {
            setLoading(true);
            const data = await projectsService.getAll(undefined, 'Activo');

            // Obtener evaluaciones del evaluador actual
            let userEvaluations: any[] = [];
            try {
                userEvaluations = await evaluationsService.getByEvaluadorId(user.id);
            } catch (evalErr) {
                console.warn('Error fetching user evaluations (might be empty)', evalErr);
            }
            const evaluatedProjectIds = new Set(userEvaluations.map(e => e.proyectoId));

            const mappedProjects: Project[] = data.map((p: any) => {
                const statusGlobal = mapStatus(p.estado);
                // Si el evaluador actual ya lo evaluó, cuenta como completado para él
                const statusParaEvaluador = evaluatedProjectIds.has(p.id) ? 'completado' : statusGlobal;

                return {
                    id: p.id,
                    name: p.nombre || 'Sin nombre',
                    description: p.descripcion || 'Sin descripción',
                    team: p.equipo || [],
                    status: statusParaEvaluador,
                    progress: calculateProgress(statusParaEvaluador, p.totalEvaluaciones),
                    lastUpdated: p.fechaCreacion ? new Date(p.fechaCreacion).toLocaleDateString() : 'Reciente',
                    evidences: [],
                    finalScore: p.promedioFuncionalidad ? (p.promedioFuncionalidad + p.promedioCalidadCodigo + p.promedioUxUi) / 3 : undefined,
                    videoUrl: p.videoUrl || undefined,
                    informeUrl: p.informeUrl || undefined,
                    repositorioUrl: p.repositorioUrl || undefined,
                    categoria: p.categoria || 'Aplicacion',
                    videoPreviewUrl: p.videoPreviewUrl || undefined,
                    logoUrl: p.logoUrl || undefined,
                };
            });

            setProjects(mappedProjects);
            animateList();
        } catch (error) {
            console.error('Error fetching projects for evaluator:', error);
        } finally {
            setLoading(false);
        }
    };

    const onRefresh = React.useCallback(async () => {
        setRefreshing(true);
        await fetchProjects();
        setRefreshing(false);
    }, []);

    useFocusEffect(
        React.useCallback(() => {
            fetchProjects();
        }, [user.id])
    );

    const mapStatus = (status: string): ProjectStatus => {
        const s = status?.toLowerCase();
        if (s === 'finalizado' || s === 'calificado') return 'completado';
        if (s === 'en revisión') return 'en_progreso';
        if (s === 'entregado') return 'pendiente';
        return 'pendiente';
    };

    const calculateProgress = (status: string, evals: number) => {
        const s = status?.toLowerCase();
        // ✅ FIX: 'completado' es el status que se asigna cuando el evaluador
        // ya calificó este proyecto (línea 71). Debe retornar 100 para que
        // la bolita ✅ del timeline se active.
        if (s === 'completado' || s === 'calificado' || s === 'finalizado') return 100;
        return 50;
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

    const pendingCount = projects.filter(p => p.status === 'pendiente' || p.status === 'en_progreso').length;

    const filteredProjects = projects.filter(project => {
        let statusMatch = true;
        if (activeTab === 'pendientes') statusMatch = project.status === 'pendiente' || project.status === 'en_progreso';
        if (activeTab === 'completados') statusMatch = project.status === 'completado';
        
        let categoryMatch = true;
        const projCategory = project.categoria || 'Aplicacion';
        if (activeCategory === 'Aplicacion') categoryMatch = projCategory === 'Aplicacion';
        if (activeCategory === 'Juego') categoryMatch = projCategory === 'Juego';
        
        return statusMatch && categoryMatch;
    });

    const handleProjectPress = (project: Project) => {
        if (project.status === 'completado') {
            navigation.navigate('ResumenEvaluacion', { evaluationId: project.id, user: user });
        } else {
            navigation.navigate('Evaluacion', { projectId: project.id, user: user });
        }
    };

    const renderProjectCard = ({ item: project }: { item: Project }) => {
        const isCompleted = project.status === 'completado';

        return (
            <TouchableOpacity
                style={styles.projectCard}
                onPress={() => handleProjectPress(project)}
                activeOpacity={0.8}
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
                    <View style={styles.cardInfo}>
                        <Text adjustsFontSizeToFit numberOfLines={1} style={styles.projectName}>{project.name}</Text>
                        {/* Category Badge */}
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
                    <View style={styles.fileIconContainer}>
                        <Text style={styles.fileIcon}>{project.videoPreviewUrl ? '🎬' : '📄'}</Text>
                    </View>
                </View>

                {/* Minimalist Timeline Visual */}
                <View style={styles.timelineContainer}>
                    <View style={[styles.timelineNode, project.progress >= 0 && styles.timelineNodeActive]}>
                        <Text style={styles.timelineEmoji}>📁</Text>
                    </View>
                    <View style={[styles.timelineLine, project.progress >= 50 && styles.timelineLineActive]} />
                    <View style={[styles.timelineNode, project.progress >= 50 && styles.timelineNodeActive]}>
                        <Text style={styles.timelineEmoji}>✍️</Text>
                    </View>
                    <View style={[styles.timelineLine, project.progress >= 100 && styles.timelineLineActive]} />
                    <View style={[styles.timelineNode, project.progress >= 100 && styles.timelineNodeActive]}>
                        <Text style={styles.timelineEmoji}>✅</Text>
                    </View>
                </View>

                <View style={styles.cardFooter}>
                    <View style={styles.timeInfo}>
                        <Text style={styles.timeText}>Actualizado: {project.lastUpdated}</Text>
                    </View>

                    {isCompleted ? (
                        <View style={styles.completedBadge}>
                            <Text style={styles.completedBadgeIcon}>✅</Text>
                            <Text style={styles.completedBadgeText}>
                                Resumen: {project.finalScore?.toFixed(1) || '-'}
                            </Text>
                        </View>
                    ) : (
                        <View style={styles.actionButtonPrimary}>
                            <Text style={styles.actionButtonText}>
                                {project.status === 'pendiente' ? 'Evaluar Ahora' : 'Continuar'}
                            </Text>
                        </View>
                    )}
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <View style={styles.headerLeft}>
                    <View style={styles.logoSmall}>
                        <Text style={styles.logoIcon}>⚖</Text>
                    </View>
                    <Text adjustsFontSizeToFit numberOfLines={1} style={styles.headerTitle}>Evaluador</Text>
                </View>
                <TouchableOpacity onPress={handleLogout} style={styles.logoutAvatar}>
                    <Feather name="log-out" size={20} color={colors.primary} />
                </TouchableOpacity>
            </View>

            {/* Welcome Section */}
            <View style={styles.welcomeSection}>
                <Text adjustsFontSizeToFit numberOfLines={1} style={styles.welcomeTitle}>Hola, {user.nombre.split(' ')[0]}</Text>
                <Text adjustsFontSizeToFit numberOfLines={2} style={styles.welcomeSubtitle}>
                    Tienes <Text style={styles.highlightText}>{pendingCount} proyectos</Text> listos para tu revisión hoy.
                </Text>
            </View>

            {/* Category Tabs (Aplicaciones / Juegos) */}
            <View style={styles.categoryTabsContainer}>
                <TouchableOpacity
                    style={[styles.categoryTab, activeCategory === 'Todas' && styles.categoryTabActive]}
                    onPress={() => setActiveCategory('Todas')}
                >
                    <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.categoryTabText, activeCategory === 'Todas' && styles.categoryTabTextActive]}>📍 Todas</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.categoryTab, activeCategory === 'Aplicacion' && styles.categoryTabActiveApp]}
                    onPress={() => setActiveCategory('Aplicacion')}
                >
                    <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.categoryTabText, activeCategory === 'Aplicacion' && styles.categoryTabTextActive]}>📱 Apps</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.categoryTab, activeCategory === 'Juego' && styles.categoryTabActiveGame]}
                    onPress={() => setActiveCategory('Juego')}
                >
                    <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.categoryTabText, activeCategory === 'Juego' && styles.categoryTabTextActive]}>🎮 Juegos</Text>
                </TouchableOpacity>
            </View>

            {/* Pill Tabs with Flex distribution */}
            <View style={styles.tabsContainer}>
                {(['todos', 'pendientes', 'completados'] as TabType[]).map((tab) => (
                    <TouchableOpacity
                        key={tab}
                        style={[styles.tab, activeTab === tab && styles.tabActive]}
                        onPress={() => setActiveTab(tab)}
                        activeOpacity={0.7}
                    >
                        <Text
                            style={[styles.tabText, activeTab === tab && styles.tabTextActive]}
                            numberOfLines={1}
                            adjustsFontSizeToFit={true}
                            minimumFontScale={0.75}
                        >
                            {tab.charAt(0).toUpperCase() + tab.slice(1)}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* Projects List with Fade Anim */}
            <Animated.FlatList
                data={filteredProjects}
                keyExtractor={(item: Project) => item.id}
                renderItem={renderProjectCard}
                style={[styles.projectsList, { opacity: fadeAnim }]}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.projectsContent}
                onViewableItemsChanged={onViewableItemsChanged}
                viewabilityConfig={viewabilityConfig}
                // ── Memory optimizations to prevent Expo Go crash ──
                windowSize={5}              // Only render 5 screens worth of items
                maxToRenderPerBatch={3}     // Render 3 items per batch
                initialNumToRender={4}      // Start with 4 items
                removeClippedSubviews={true} // Unmount off-screen items
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        colors={[colors.primary]}
                        tintColor={colors.primary}
                    />
                }
                ListEmptyComponent={
                    loading ? (
                        <Text style={{ textAlign: 'center', marginTop: 30, color: colors.textSecondary }}>Sincronizando archivos...</Text>
                    ) : (
                        <View style={styles.emptyStateContainer}>
                            <Text style={styles.emptyStateIcon}>📭</Text>
                            <Text style={styles.emptyStateText}>No hay proyectos en esta carpeta</Text>
                        </View>
                    )
                }
            />

        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8F9FA', // Clean Drive-like background
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.lg,
        paddingBottom: spacing.md,
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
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
    logoutAvatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        ...shadows.sm,
    },
    avatarEmoji: {
        fontSize: 20,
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
        fontWeight: fontWeight.bold,
    },
    tabsContainer: {
        flexDirection: 'row',
        paddingHorizontal: spacing.xl,
        marginBottom: spacing.md,
        gap: spacing.xs, // Reduced gap carefully
    },
    tab: {
        flex: 1, // Eq distrib
        paddingVertical: 10,
        paddingHorizontal: 4, // reduced strictly so strings have space
        borderRadius: 24, // Capsule shape
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        ...shadows.sm,
        elevation: 1,
        alignItems: 'center', // Center text horizontally
        justifyContent: 'center',
    },
    tabActive: {
        backgroundColor: colors.primaryLight + '20', // Soft highlight
        borderColor: colors.primary,
    },
    tabText: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.medium,
        color: colors.textSecondary,
    },
    tabTextActive: {
        color: colors.primary,
        fontWeight: fontWeight.bold,
    },
    projectsList: {
        flex: 1,
        paddingHorizontal: spacing.xl,
    },
    projectsContent: {
        paddingBottom: spacing.xxl * 2,
    },
    projectCard: {
        backgroundColor: colors.white,
        borderRadius: 16,
        padding: spacing.lg,
        marginBottom: spacing.lg,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.05)',
        ...shadows.md,
        elevation: 3,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: spacing.md,
    },
    cardInfo: {
        flex: 1,
        paddingRight: spacing.md,
    },
    projectName: {
        fontSize: fontSize.lg,
        fontWeight: '700',
        color: colors.textPrimary,
        marginBottom: 4,
    },
    projectDescription: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        lineHeight: 20,
    },
    fileIconContainer: {
        width: 48,
        height: 48,
        borderRadius: 12,
        backgroundColor: '#F1F5F9',
        alignItems: 'center',
        justifyContent: 'center',
    },
    fileIcon: {
        fontSize: 24,
    },
    timelineContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.sm,
        marginBottom: spacing.md,
        paddingHorizontal: spacing.xs,
    },
    timelineNode: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#F1F5F9',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: '#E2E8F0',
    },
    timelineNodeActive: {
        backgroundColor: colors.primaryLight + '20',
        borderColor: colors.primary,
    },
    timelineEmoji: {
        fontSize: 14,
    },
    timelineLine: {
        flex: 1,
        height: 3,
        backgroundColor: '#E2E8F0',
        marginHorizontal: 4,
        borderRadius: 1.5,
    },
    timelineLineActive: {
        backgroundColor: colors.primary,
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: '#F1F5F9',
        paddingTop: spacing.md,
    },
    timeInfo: {
        flex: 1,
    },
    timeText: {
        fontSize: fontSize.xs,
        color: colors.textSecondary,
        fontWeight: '500',
    },
    actionButtonPrimary: {
        backgroundColor: colors.primary,
        paddingVertical: 8,
        paddingHorizontal: 16,
        borderRadius: 8,
    },
    actionButtonText: {
        color: colors.white,
        fontSize: fontSize.sm,
        fontWeight: '600',
    },
    completedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.completedBg,
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: colors.completed + '40',
    },
    completedBadgeIcon: {
        fontSize: 12,
        marginRight: 4,
    },
    completedBadgeText: {
        color: colors.completed,
        fontSize: fontSize.sm,
        fontWeight: '700',
    },
    emptyStateContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: 60,
    },
    emptyStateIcon: {
        fontSize: 48,
        marginBottom: spacing.md,
        opacity: 0.5,
    },
    emptyStateText: {
        fontSize: fontSize.md,
        color: colors.textSecondary,
        fontWeight: '500',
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
    // ── Category badge inside project cards ──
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

export default DashboardEvaluadorScreen;
