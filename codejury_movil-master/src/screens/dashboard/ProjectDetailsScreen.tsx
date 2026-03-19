import React, { useEffect, useState, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    Platform,
    Modal,
    Image,
    Linking
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, fontSize, fontWeight, borderRadius, shadows } from '../../theme';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../../types';
import { projectsService } from '../../services/api';
import { WebView } from 'react-native-webview';
import { Video, ResizeMode } from 'expo-av';

type ProjectDetailsScreenProps = {
    navigation: NativeStackNavigationProp<RootStackParamList, 'ProjectDetails'>;
    route: RouteProp<RootStackParamList, 'ProjectDetails'>;
};

export const ProjectDetailsScreen: React.FC<ProjectDetailsScreenProps> = ({ navigation, route }) => {
    const { projectId } = route.params;
    const [project, setProject] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [openingUrl, setOpeningUrl] = useState<string | null>(null);
    const [modalVisible, setModalVisible] = useState(false);
    const openingRef = useRef(false); // Synchronous lock to prevent multiple taps

    useEffect(() => {
        const fetchProjectDetails = async () => {
            try {
                const data = await projectsService.getById(projectId);
                setProject(data);
            } catch (error) {
                console.error('Error fetching project details:', error);
                Alert.alert('Error', 'No se pudo cargar la información del proyecto.');
            } finally {
                setLoading(false);
            }
        };

        fetchProjectDetails();
    }, [projectId]);

    const handleOpenUrl = async (url: string) => {
        // Synchronous guard — prevents rapid taps before React state updates
        if (openingRef.current) return;
        openingRef.current = true;

        try {
            // Check if the URL is a PDF, if so, we can use Google Docs viewer to ensure Android can render it natively in WebView
            let finalUrl = url;
            if (url.toLowerCase().endsWith('.pdf')) {
                finalUrl = `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(url)}`;
            }

            setOpeningUrl(finalUrl);
            setModalVisible(true);
        } catch (error) {
            console.error('Error opening URL:', error);
            Alert.alert('Error', 'Hubo un problema al intentar abrir el archivo.');
        } finally {
            openingRef.current = false;
        }
    };

    if (loading) {
        return (
            <SafeAreaView style={[styles.container, styles.center]}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.loadingText}>Cargando detalles...</Text>
            </SafeAreaView>
        );
    }

    if (!project) {
        return (
            <SafeAreaView style={[styles.container, styles.center]}>
                <Text style={styles.errorText}>No se encontró el proyecto.</Text>
                <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
                    <Text style={styles.backButtonText}>Volver</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }

    const stateColor = project.estado === 'Calificado' ? colors.completed : (project.estado === 'En Revisión' ? colors.inReview : colors.primary);

    const isYouTube = (url: string) => url.includes('youtube.com') || url.includes('youtu.be');

    const getYouTubeEmbedUrl = (url: string) => {
        return url.includes('watch?v=') ? url.replace('watch?v=', 'embed/') : url;
    };

    // Attempt to convert a Google Drive link to a direct streaming link
    const getDirectStreamUrl = (url: string) => {
        if (!url) return url;
        if (url.includes('drive.google.com')) {
            const match = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
            if (match && match[1]) {
                // The uc?export=download endpoint forces a direct file stream, which expo-av can play!
                return `https://drive.google.com/uc?export=download&id=${match[1]}`;
            }
        }
        return url;
    };

    const isNonEmbeddableWebLink = (url: string) => {
        if (!url) return false;
        const lowerUrl = url.toLowerCase();

        if (lowerUrl.includes('vimeo.com')) return true;

        const isGoogleDrive = lowerUrl.includes('drive.google.com');
        const isDirectAPI = lowerUrl.includes('/api/proyectos/download/');
        const isDirectFile = lowerUrl.endsWith('.mp4') || lowerUrl.endsWith('.mov') || lowerUrl.endsWith('.webm') || lowerUrl.endsWith('.mkv');

        // Prevent native Expo AV crash when trying to stream arbitrary HTML/redirects
        if (!isGoogleDrive && !isDirectAPI && !isDirectFile) {
            return true;
        }

        return false;
    };

    // Sanitiza la URL para prevenir "doble link" que crashea el motor de WebView/expo-av nativo
    const safeVideoUrl = project.videoUrl ? project.videoUrl.trim().split(/\s+/)[0] : '';
    const safeRepoUrl = project.repositorioUrl ? project.repositorioUrl.trim().split(/\s+/)[0] : '';

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity
                    style={styles.backButtonHeader}
                    onPress={() => navigation.goBack()}
                >
                    <Text style={styles.backIcon}>←</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Detalles del Proyecto</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                {/* Video En Grande Section */}
                {project.videoUrl && safeVideoUrl && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Video Demostrativo</Text>
                        <View style={styles.largeVideoContainer}>
                            {isYouTube(safeVideoUrl) ? (
                                <WebView
                                    source={{ uri: getYouTubeEmbedUrl(safeVideoUrl) }}
                                    style={styles.largeVideoPlayer}
                                    javaScriptEnabled={true}
                                    domStorageEnabled={true}
                                    allowsFullscreenVideo={true}
                                />
                            ) : isNonEmbeddableWebLink(safeVideoUrl) ? (
                                <TouchableOpacity
                                    style={styles.externalVideoCard}
                                    onPress={() => Linking.openURL(safeVideoUrl)}
                                    activeOpacity={0.8}
                                >
                                    <View style={styles.externalVideoContent}>
                                        <Text style={styles.externalVideoIcon}>🔗</Text>
                                        <Text style={styles.externalVideoText}>Ver Video en Navegador</Text>
                                        <Text style={styles.externalVideoSubText}>El enlace externo no se puede reproducir aquí</Text>
                                    </View>
                                </TouchableOpacity>
                            ) : (
                                <Video
                                    source={{ uri: getDirectStreamUrl(safeVideoUrl) }}
                                    style={styles.largeVideoPlayer}
                                    useNativeControls
                                    resizeMode={ResizeMode.CONTAIN}
                                />
                            )}
                        </View>
                    </View>
                )}

                {/* Status Card */}
                <View style={styles.card}>
                    {project.logoUrl && (
                        <Image
                            source={{ uri: project.logoUrl }}
                            style={styles.projectLogo}
                            resizeMode="contain"
                        />
                    )}
                    <View style={styles.statusHeader}>
                        <View style={[styles.statusDot, { backgroundColor: stateColor }]} />
                        <Text style={[styles.statusText, { color: stateColor }]}>{project.estado || 'Desconocido'}</Text>
                    </View>
                    <Text style={styles.title}>{project.nombre}</Text>
                    <Text style={styles.description}>{project.descripcion}</Text>

                    {/* Team Members */}
                    <View style={styles.teamContainer}>
                        <Text style={styles.teamLabel}>Equipo:</Text>
                        <View style={styles.teamChipsList}>
                            {(() => {
                                const teamData = project.equipo || project.Equipo;
                                let teamList: string[] = [];
                                if (Array.isArray(teamData)) {
                                    teamList = teamData.filter(x => x && x.trim() !== '');
                                } else if (typeof teamData === 'string') {
                                    teamList = teamData.split(',').filter(x => x && x.trim() !== '');
                                }

                                if (teamList.length > 0) {
                                    return teamList.map((member: string, index: number) => (
                                        <View key={index} style={styles.teamChip}>
                                            <Text style={styles.teamChipText}>👤 {member.trim()}</Text>
                                        </View>
                                    ));
                                } else {
                                    return <Text style={styles.description}>Desarrollador Individual</Text>;
                                }
                            })()}
                        </View>
                    </View>

                    {/* Technologies */}
                    {(() => {
                        const techData = project.tecnologias || project.Tecnologias;
                        let techList: string[] = [];
                        if (Array.isArray(techData)) {
                            techList = techData.filter((x: string) => x && x.trim() !== '');
                        } else if (typeof techData === 'string') {
                            techList = techData.split(',').filter((x: string) => x && x.trim() !== '');
                        }
                        if (techList.length === 0) return null;
                        return (
                            <View style={[styles.teamContainer, { borderTopWidth: 0, paddingTop: 0 }]}>
                                <Text style={styles.teamLabel}>Tecnologías:</Text>
                                <View style={styles.teamChipsList}>
                                    {techList.map((tech: string, index: number) => (
                                        <View key={index} style={styles.techChip}>
                                            <Text style={styles.techChipText}>⚙️ {tech.trim()}</Text>
                                        </View>
                                    ))}
                                </View>
                            </View>
                        );
                    })()}
                </View>

                {/* Evidence Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Documentos Adjuntos</Text>

                    {!project.informeUrl && !project.videoUrl && (
                        <Text style={styles.noDataText}>No hay documentos adjuntos.</Text>
                    )}

                    {project.informeUrl && (
                        <TouchableOpacity
                            style={[styles.documentItem, openingUrl === project.informeUrl && { opacity: 0.5 }]}
                            onPress={() => handleOpenUrl(project.informeUrl)}
                            disabled={openingUrl === project.informeUrl}
                        >
                            <View style={styles.documentIconContainer}>
                                <Text style={styles.documentIcon}>📄</Text>
                            </View>
                            <View style={styles.documentInfo}>
                                <Text style={styles.documentName}>Informe del Proyecto</Text>
                                <Text style={styles.documentType}>
                                    {openingUrl === project.informeUrl ? 'Abriendo...' : 'Documento PDF'}
                                </Text>
                            </View>
                            <Text style={styles.chevron}>→</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {/* Evaluation Results Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Resultados de Evaluación</Text>

                    {project.estado === 'Calificado' ? (
                        <>
                            <View style={[styles.scoreCardDetail, { borderLeftColor: '#4F46E5', backgroundColor: '#4F46E510' }]}>
                                <Text style={styles.scoreLabelDetail}>Funcionalidad</Text>
                                <Text style={styles.scoreValueDetail}>{project.promedioFuncionalidad?.toFixed(1) || '-'}</Text>
                            </View>
                            <View style={[styles.scoreCardDetail, { borderLeftColor: '#10B981', backgroundColor: '#10B98110' }]}>
                                <Text style={styles.scoreLabelDetail}>Calidad de Código</Text>
                                <Text style={styles.scoreValueDetail}>{project.promedioCalidadCodigo?.toFixed(1) || '-'}</Text>
                            </View>
                            <View style={[styles.scoreCardDetail, { borderLeftColor: '#F59E0B', backgroundColor: '#F59E0B10' }]}>
                                <Text style={styles.scoreLabelDetail}>UX / UI Design</Text>
                                <Text style={styles.scoreValueDetail}>{project.promedioUxUi?.toFixed(1) || '-'}</Text>
                            </View>

                            <View style={styles.divider} />

                            <View style={styles.scoreFinalRow}>
                                <View>
                                    <Text style={styles.scoreTotalLabel}>Promedio Final</Text>
                                    <Text style={styles.scoreTotalSubLabel}>Evaluación del jurado</Text>
                                </View>
                                <View style={styles.scoreCircle}>
                                    <Text style={styles.scoreTotalValue}>
                                        {((project.promedioFuncionalidad + project.promedioCalidadCodigo + project.promedioUxUi) / 3).toFixed(1)}
                                    </Text>
                                </View>
                            </View>
                        </>
                    ) : (
                        <View style={styles.pendingScoreCard}>
                            <Text style={styles.pendingScoreIcon}>⏳</Text>
                            <Text style={styles.pendingScoreTitle}>Aún no calificado</Text>
                            <Text style={styles.pendingScoreText}>
                                Tu proyecto está en proceso y pronto será evaluado por un profesor asignado. Vuelve más tarde para ver tus resultados aquí.
                            </Text>
                        </View>
                    )}
                </View>

                {/* Action Buttons for non-graded projects */}
                {project.estado !== 'Calificado' && (
                    <TouchableOpacity
                        style={styles.editButton}
                        onPress={() => navigation.navigate('CargaDocumentos', { projectId: project.id, userId: project.autorId })}
                    >
                        <Text style={styles.editButtonIcon}>✏️</Text>
                        <Text style={styles.editButtonText}>Actualizar Proyecto</Text>
                    </TouchableOpacity>
                )}
            </ScrollView>

            {/* Modal to display the Document natively inside the app */}
            <Modal
                animationType="slide"
                transparent={false}
                visible={modalVisible}
                onRequestClose={() => {
                    setModalVisible(false);
                    setOpeningUrl(null);
                }}
            >
                <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
                    <View style={styles.modalHeader}>
                        <TouchableOpacity
                            style={styles.closeButton}
                            onPress={() => {
                                setModalVisible(false);
                                setOpeningUrl(null);
                            }}
                        >
                            <Text style={styles.closeButtonText}>Cerrar</Text>
                        </TouchableOpacity>
                        <Text style={styles.modalTitle} numberOfLines={1}>
                            Visor de Archivos
                        </Text>
                        <View style={{ width: 60 }} /> {/* Spacer to center title */}
                    </View>
                    {openingUrl && (
                        <WebView
                            source={{ uri: openingUrl }}
                            style={{ flex: 1 }}
                            startInLoadingState={true}
                            renderLoading={() => (
                                <ActivityIndicator
                                    color={colors.primary}
                                    size="large"
                                    style={styles.webViewLoader}
                                />
                            )}
                        />
                    )}
                </SafeAreaView>
            </Modal>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    center: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: spacing.md,
        color: colors.textSecondary,
        fontSize: fontSize.md,
    },
    errorText: {
        fontSize: fontSize.lg,
        color: colors.textPrimary,
        marginBottom: spacing.md,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.md,
        backgroundColor: colors.surface,
        borderBottomWidth: 1,
        borderBottomColor: colors.inputBorder,
    },
    backButtonHeader: {
        padding: spacing.xs,
        width: 40,
    },
    backIcon: {
        fontSize: 24,
        color: colors.textPrimary,
    },
    headerTitle: {
        fontSize: fontSize.lg,
        fontWeight: fontWeight.bold,
        color: colors.textPrimary,
    },
    content: {
        padding: spacing.lg,
        paddingBottom: spacing.xxl,
    },
    card: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.lg,
        padding: spacing.lg,
        marginBottom: spacing.xl,
        borderWidth: 1,
        borderColor: colors.inputBorder,
        ...shadows.md,
    },
    statusHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: spacing.sm,
        backgroundColor: colors.background,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
        borderRadius: borderRadius.full,
        alignSelf: 'flex-start',
    },
    statusDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        marginRight: spacing.xs,
    },
    statusText: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.bold,
        textTransform: 'uppercase',
    },
    title: {
        fontSize: fontSize.xl,
        fontWeight: fontWeight.bold,
        color: colors.textPrimary,
        marginBottom: spacing.xs,
    },
    description: {
        fontSize: fontSize.md,
        color: colors.textSecondary,
        lineHeight: 22,
        marginBottom: spacing.sm,
    },
    projectLogo: {
        width: '100%',
        height: 120,
        borderRadius: borderRadius.md,
        marginBottom: spacing.md,
        backgroundColor: '#F8FAFC',
    },
    teamContainer: {
        marginTop: spacing.sm,
        paddingTop: spacing.sm,
        borderTopWidth: 1,
        borderTopColor: colors.inputBorder,
    },
    teamLabel: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.bold,
        color: colors.textPrimary,
        marginBottom: spacing.xs,
    },
    teamChipsList: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.xs,
    },
    teamChip: {
        backgroundColor: colors.primaryLight + '20',
        paddingHorizontal: spacing.sm,
        paddingVertical: 4,
        borderRadius: borderRadius.full,
    },
    teamChipText: {
        fontSize: fontSize.sm,
        color: colors.primaryDark,
        fontWeight: fontWeight.medium,
    },
    techChip: {
        backgroundColor: '#10B98120',
        paddingHorizontal: spacing.sm,
        paddingVertical: 4,
        borderRadius: borderRadius.full,
        borderWidth: 1,
        borderColor: '#10B98140',
    },
    techChipText: {
        fontSize: fontSize.sm,
        color: '#10B981',
        fontWeight: fontWeight.medium,
    },
    section: {
        marginBottom: spacing.xl,
    },
    sectionTitle: {
        fontSize: fontSize.lg,
        fontWeight: fontWeight.bold,
        color: colors.textPrimary,
        marginBottom: spacing.md,
    },
    noDataText: {
        fontSize: fontSize.md,
        color: colors.textSecondary,
        fontStyle: 'italic',
    },
    documentItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.surface,
        padding: spacing.md,
        borderRadius: borderRadius.md,
        marginBottom: spacing.sm,
        borderWidth: 1,
        borderColor: colors.inputBorder,
    },
    documentIconContainer: {
        width: 40,
        height: 40,
        borderRadius: borderRadius.sm,
        backgroundColor: colors.primaryLight + '20',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: spacing.md,
    },
    documentIcon: {
        fontSize: 20,
    },
    documentInfo: {
        flex: 1,
    },
    documentName: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.semibold,
        color: colors.textPrimary,
    },
    documentType: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    chevron: {
        fontSize: 20,
        color: colors.textSecondary,
    },
    scoreCardDetail: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: spacing.md,
        borderRadius: borderRadius.md,
        borderLeftWidth: 4,
        marginBottom: spacing.sm,
    },
    scoreLabelDetail: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.medium,
        color: colors.textPrimary,
    },
    scoreValueDetail: {
        fontSize: fontSize.lg,
        fontWeight: fontWeight.bold,
        color: colors.textPrimary,
    },
    divider: {
        height: 1,
        backgroundColor: colors.inputBorder,
        marginVertical: spacing.lg,
    },
    scoreFinalRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    scoreTotalLabel: {
        fontSize: fontSize.lg,
        fontWeight: fontWeight.bold,
        color: colors.textPrimary,
    },
    scoreTotalSubLabel: {
        fontSize: fontSize.xs,
        color: colors.textSecondary,
        marginTop: 2,
    },
    scoreCircle: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: colors.completed,
        alignItems: 'center',
        justifyContent: 'center',
        ...shadows.md,
    },
    scoreTotalValue: {
        fontSize: fontSize.xl,
        fontWeight: fontWeight.bold,
        color: colors.white,
    },
    pendingScoreCard: {
        backgroundColor: colors.inProgressBg,
        borderRadius: borderRadius.lg,
        padding: spacing.lg,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.inProgress + '40',
        ...shadows.sm,
    },
    pendingScoreIcon: {
        fontSize: 32,
        marginBottom: spacing.sm,
    },
    pendingScoreTitle: {
        fontSize: fontSize.lg,
        fontWeight: fontWeight.bold,
        color: colors.inProgress,
        marginBottom: spacing.xs,
    },
    pendingScoreText: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        textAlign: 'center',
        lineHeight: 20,
    },
    largeVideoContainer: {
        width: '100%',
        aspectRatio: 16 / 9,
        backgroundColor: '#000',
        borderRadius: borderRadius.md,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.inputBorder,
    },
    largeVideoPlayer: {
        width: '100%',
        height: '100%',
    },
    externalVideoCard: {
        flex: 1,
        backgroundColor: '#1E293B',
        justifyContent: 'center',
        alignItems: 'center',
    },
    externalVideoContent: {
        alignItems: 'center',
        padding: spacing.md,
    },
    externalVideoIcon: {
        fontSize: 36,
        marginBottom: spacing.sm,
    },
    externalVideoText: {
        color: colors.white,
        fontSize: fontSize.md,
        fontWeight: fontWeight.bold,
        marginBottom: 4,
        textAlign: 'center',
    },
    externalVideoSubText: {
        color: 'rgba(255,255,255,0.7)',
        fontSize: fontSize.sm,
        textAlign: 'center',
    },
    editButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.surface,
        paddingVertical: spacing.md,
        borderRadius: borderRadius.full,
        borderWidth: 1,
        borderColor: colors.primary,
        marginBottom: spacing.xl,
        ...shadows.sm,
    },
    editButtonIcon: {
        marginRight: spacing.sm,
        fontSize: 16,
    },
    editButtonText: {
        color: colors.primary,
        fontSize: fontSize.md,
        fontWeight: fontWeight.bold,
    },
    backButton: {
        marginTop: spacing.lg,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.xl,
        backgroundColor: colors.primary,
        borderRadius: borderRadius.md,
    },
    backButtonText: {
        color: colors.white,
        fontWeight: fontWeight.bold,
        fontSize: fontSize.md,
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: '#E2E8F0', // Hardcoding border instead of using non-existing one
        backgroundColor: colors.surface,
    },
    closeButton: {
        width: 60,
    },
    closeButtonText: {
        color: colors.primary,
        fontSize: fontSize.md,
        fontWeight: fontWeight.bold,
    },
    modalTitle: {
        color: colors.textPrimary,
        fontSize: fontSize.md,
        fontWeight: fontWeight.bold,
        flex: 1,
        textAlign: 'center',
    },
    webViewLoader: {
        position: 'absolute',
        top: '50%',
        left: '50%',
        marginLeft: -18, // half of "large" spinner
        marginTop: -18,
    }
});

export default ProjectDetailsScreen;
