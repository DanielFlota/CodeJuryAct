import React, { useState, useRef, useCallback, useMemo } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Modal,
    Dimensions,
    ActivityIndicator,
    StatusBar,
    Linking,
    Alert
} from 'react-native';
import { Video, ResizeMode, AVPlaybackStatus } from 'expo-av';
import { WebView } from 'react-native-webview';
import { colors, spacing, borderRadius, fontSize, fontWeight, shadows } from '../../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface VideoPreviewCardProps {
    videoUrl: string;
    projectName?: string;
    /** Only the visible card should pass true — prevents all cards autoplaying simultaneously */
    isActive?: boolean;
}

// Helpers to detect known web URLs that cannot be stream-played directly in expo-av
const isYouTube = (url: string) => {
    if (!url) return false;
    const lowerUrl = url.toLowerCase();
    return lowerUrl.includes('youtube.com') || lowerUrl.includes('youtu.be');
};

const getYouTubeEmbedUrl = (url: string) => {
    return url.includes('watch?v=') ? url.replace('watch?v=', 'embed/') : url;
};

// Convert Google Drive share link → embeddable /preview URL
// This works for any file size — avoids the "virus scan / quota" HTML page
// that Google returns for large files when using uc?export=download.
const getGoogleDrivePreviewUrl = (url: string): string | null => {
    if (!url) return null;
    if (!url.toLowerCase().includes('drive.google.com')) return null;
    const match = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
        return `https://drive.google.com/file/d/${match[1]}/preview`;
    }
    return null;
};

const isNonEmbeddableWebLink = (url: string) => {
    if (!url) return false;
    const lowerUrl = url.toLowerCase();

    if (lowerUrl.includes('vimeo.com')) return true;

    // Google Drive is now handled via WebView (/preview), NOT expo-av.
    // It is NOT counted as "non-embeddable" here because we show it with WebView.
    // YouTube is also WebView but detected separately.

    // Permit direct streams that expo-av CAN play:
    const isDirectAPI = lowerUrl.includes('/api/proyectos/download/');
    const isDirectFile =
        lowerUrl.endsWith('.mp4') ||
        lowerUrl.endsWith('.mov') ||
        lowerUrl.endsWith('.webm') ||
        lowerUrl.endsWith('.mkv');

    // Unknown HTTP link → open in browser (prevents native crash)
    if (!isDirectAPI && !isDirectFile) {
        return true;
    }

    return false;
};

export const VideoPreviewCard: React.FC<VideoPreviewCardProps> = ({
    videoUrl,
    projectName,
    isActive = false,
}) => {
    // Sanitizar videoUrl para prevenir crasheos nativos ("doble link" con espacios)
    const safeVideoUrl = useMemo(() => {
        if (!videoUrl) return '';
        return videoUrl.trim().split(/\s+/)[0];
    }, [videoUrl]);

    // ── External Link Detection ──
    const isYouTubeUrl = useMemo(() => isYouTube(safeVideoUrl), [safeVideoUrl]);
    const googleDrivePreviewUrl = useMemo(() => getGoogleDrivePreviewUrl(safeVideoUrl), [safeVideoUrl]);
    const isGoogleDriveUrl = useMemo(() => googleDrivePreviewUrl !== null, [googleDrivePreviewUrl]);
    // Google Drive is WebView → skip isNonEmbeddableWebLink check for it
    const isNonEmbeddable = useMemo(
        () => !isGoogleDriveUrl && isNonEmbeddableWebLink(safeVideoUrl),
        [safeVideoUrl, isGoogleDriveUrl]
    );
    const youtubeEmbedUrl = useMemo(() => isYouTubeUrl ? getYouTubeEmbedUrl(safeVideoUrl) : '', [safeVideoUrl, isYouTubeUrl]);
    // finalStreamUrl is only used by expo-av (direct files / internal API)
    const finalStreamUrl = useMemo(() => safeVideoUrl, [safeVideoUrl]);

    // ── Inline state ──
    const [isMuted, setIsMuted] = useState(true);
    const [isInlineReady, setIsInlineReady] = useState(false);
    const [inlineError, setInlineError] = useState(false);
    const inlineVideoRef = useRef<Video>(null);

    // ── Fullscreen state ──
    const [modalVisible, setModalVisible] = useState(false);
    const [isFullscreenBuffering, setIsFullscreenBuffering] = useState(true);
    const [fullscreenError, setFullscreenError] = useState(false);
    const fullscreenVideoRef = useRef<Video>(null);

    const handleInlineStatus = (status: AVPlaybackStatus) => {
        if (status.isLoaded) {
            if (!isInlineReady) setIsInlineReady(true);
        }
    };

    const handleFullscreenStatus = (status: AVPlaybackStatus) => {
        if (status.isLoaded) {
            setIsFullscreenBuffering(status.isBuffering && !status.isPlaying);
        }
    };

    const handleOpenExternalLink = async () => {
        try {
            const canOpen = await Linking.canOpenURL(safeVideoUrl);
            if (canOpen) {
                await Linking.openURL(safeVideoUrl);
            } else {
                Alert.alert('Error', 'No se puede abrir este enlace.');
            }
        } catch (error) {
            Alert.alert('Error', 'Hubo un problema al abrir el enlace.');
        }
    };

    const openFullscreen = async () => {
        if (isNonEmbeddable) {
            // Do not open modal, open directly in browser
            handleOpenExternalLink();
            return;
        }

        // Pause inline — fullscreen takes over
        try { await inlineVideoRef.current?.pauseAsync(); } catch (_) {}
        setFullscreenError(false);
        setIsFullscreenBuffering(true);
        setModalVisible(true);
    };

    const closeFullscreen = async () => {
        try { await fullscreenVideoRef.current?.stopAsync(); } catch (_) {}
        setModalVisible(false);
        // Resume inline if this card is still active
        if (isActive) {
            try { await inlineVideoRef.current?.playAsync(); } catch (_) {}
        }
    };

    // If it's a known non-playable web link, render an alternative card
    if (isNonEmbeddable) {
        return (
            <TouchableOpacity 
                style={[styles.inlineContainer, styles.externalLinkCard]} 
                onPress={handleOpenExternalLink}
                activeOpacity={0.8}
            >
                <View style={styles.externalLinkContent}>
                    <Text style={styles.externalLinkIcon}>🔗</Text>
                    <Text style={styles.externalLinkTitle}>Ver Video Externo</Text>
                    <Text style={styles.externalLinkSubtitle}>Se abrirá en el navegador</Text>
                </View>
            </TouchableOpacity>
        );
    }

    return (
        <>
            {/* ── Inline auto-play card ── */}
            <View style={styles.inlineContainer}>

                {/* ── MEMORY GUARD: Only mount the heavy player when this card is visible ──
                    When isActive=false we show a lightweight static placeholder.
                    This prevents dozens of WebViews/Videos from consuming RAM simultaneously. */}
                {!isActive ? (
                    <View style={styles.inactivePlaceholder} pointerEvents="none">
                        <Text style={styles.inactiveIcon}>▶</Text>
                    </View>
                ) : !inlineError ? (
                    isYouTubeUrl ? (
                        <View pointerEvents="none" style={styles.inlineVideo}>
                            <WebView
                                source={{ uri: youtubeEmbedUrl }}
                                style={styles.inlineVideo}
                                javaScriptEnabled={true}
                                domStorageEnabled={true}
                                allowsFullscreenVideo={false}
                                scrollEnabled={false}
                                onLoadEnd={() => {
                                    if (!isInlineReady) setIsInlineReady(true);
                                }}
                            />
                        </View>
                    ) : isGoogleDriveUrl ? (
                        // Google Drive: always use /preview WebView — works for any file size
                        <View pointerEvents="none" style={styles.inlineVideo}>
                            <WebView
                                source={{ uri: googleDrivePreviewUrl! }}
                                style={styles.inlineVideo}
                                javaScriptEnabled={true}
                                domStorageEnabled={true}
                                allowsFullscreenVideo={false}
                                scrollEnabled={false}
                                onLoadEnd={() => {
                                    if (!isInlineReady) setIsInlineReady(true);
                                }}
                                onError={() => {
                                    setInlineError(true);
                                    setIsInlineReady(true);
                                }}
                            />
                        </View>
                    ) : (
                        <Video
                            ref={inlineVideoRef}
                            source={{ uri: finalStreamUrl }}
                            style={styles.inlineVideo}
                            resizeMode={ResizeMode.COVER}
                            shouldPlay={isActive && !modalVisible}
                            isLooping={true}
                            isMuted={isMuted}
                            progressUpdateIntervalMillis={500}
                            onPlaybackStatusUpdate={handleInlineStatus}
                            onError={() => {
                                setInlineError(true);
                                setIsInlineReady(true);
                            }}
                        />
                    )
                ) : (
                    <View style={styles.inlineErrorBg}>
                        <Text style={styles.inlineErrorIcon}>🎬</Text>
                        <Text style={styles.inlineErrorText}>Vista previa no disponible</Text>
                    </View>
                )}

                {/* Loading spinner — shown until first frame ready */}
                {!isInlineReady && isActive && (
                    <View style={styles.inlineSpinnerOverlay} pointerEvents="none">
                        <ActivityIndicator size="small" color={colors.white} />
                    </View>
                )}

                {/* Paused indicator — shown when card is not active */}
                {!isActive && !inlineError && (
                    <View style={styles.pausedOverlay} pointerEvents="none">
                        <Text style={styles.pausedIcon}>▶</Text>
                    </View>
                )}

                {/* Top-left: preview label */}
                <View style={styles.previewPillContainer} pointerEvents="none">
                    <View style={styles.previewPill}>
                        <Text style={styles.previewPillText}>
                            {isActive ? '▶ Reproduciendo' : '⏸ Preview'}
                        </Text>
                    </View>
                </View>

                {/* Top-right: mute toggle — must be ABOVE everything else */}
                <TouchableOpacity
                    style={styles.muteButton}
                    onPress={() => setIsMuted(m => !m)}
                    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                >
                    <Text style={styles.muteIcon}>{isMuted ? '🔇' : '🔊'}</Text>
                </TouchableOpacity>

                {/* Bottom row: large tap area to open fullscreen + expand icon */}
                <TouchableOpacity
                    style={styles.openFullscreenButton}
                    onPress={openFullscreen}
                    activeOpacity={0.85}
                >
                    <View style={styles.expandPill}>
                        <Text style={styles.expandPillText}>⛶  Ver completo</Text>
                    </View>
                </TouchableOpacity>

            </View>

            {/* ── Fullscreen Modal ── */}
            <Modal
                visible={modalVisible}
                animationType="fade"
                transparent={false}
                onRequestClose={closeFullscreen}
                statusBarTranslucent
            >
                <View style={styles.modalContainer}>
                    <StatusBar hidden={true} />

                    {/* Header */}
                    <View style={styles.modalHeader}>
                        <TouchableOpacity style={styles.closeButton} onPress={closeFullscreen}>
                            <Text style={styles.closeIcon}>{'✕'}</Text>
                        </TouchableOpacity>
                        <Text style={styles.modalTitle} numberOfLines={1}>
                            {projectName || 'Video Preview'}
                        </Text>
                        <View style={styles.closeButtonPlaceholder} />
                    </View>

                    {/* Video */}
                    <View style={styles.videoWrapper}>
                        {isFullscreenBuffering && (
                            <View style={styles.bufferingOverlay}>
                                <ActivityIndicator size="large" color={colors.primary} />
                                <Text style={styles.bufferingText}>Cargando video...</Text>
                            </View>
                        )}

                        {fullscreenError ? (
                            <View style={styles.errorContainer}>
                                <Text style={styles.errorIcon}>⚠️</Text>
                                <Text style={styles.errorTitle}>No se pudo cargar el video</Text>
                                <TouchableOpacity
                                    style={styles.retryButton}
                                    onPress={() => { setFullscreenError(false); setIsFullscreenBuffering(true); }}
                                >
                                    <Text style={styles.retryText}>Reintentar</Text>
                                </TouchableOpacity>
                            </View>
                        ) : isYouTubeUrl ? (
                            <WebView
                                source={{ uri: youtubeEmbedUrl }}
                                style={styles.fullscreenVideo}
                                javaScriptEnabled={true}
                                domStorageEnabled={true}
                                allowsFullscreenVideo={true}
                                onLoad={() => setIsFullscreenBuffering(false)}
                                onError={() => {
                                    setFullscreenError(true);
                                    setIsFullscreenBuffering(false);
                                }}
                            />
                        ) : isGoogleDriveUrl ? (
                            // Google Drive fullscreen: /preview WebView, allow fullscreen
                            <WebView
                                source={{ uri: googleDrivePreviewUrl! }}
                                style={styles.fullscreenVideo}
                                javaScriptEnabled={true}
                                domStorageEnabled={true}
                                allowsFullscreenVideo={true}
                                mediaPlaybackRequiresUserAction={false}
                                onLoad={() => setIsFullscreenBuffering(false)}
                                onError={() => {
                                    setFullscreenError(true);
                                    setIsFullscreenBuffering(false);
                                }}
                            />
                        ) : (
                            <Video
                                ref={fullscreenVideoRef}
                                source={{ uri: finalStreamUrl }}
                                style={styles.fullscreenVideo}
                                useNativeControls
                                resizeMode={ResizeMode.CONTAIN}
                                shouldPlay={modalVisible}
                                isMuted={false}
                                onPlaybackStatusUpdate={handleFullscreenStatus}
                                onError={() => {
                                    setFullscreenError(true);
                                    setIsFullscreenBuffering(false);
                                }}
                                onLoad={() => setIsFullscreenBuffering(false)}
                                progressUpdateIntervalMillis={200}
                            />
                        )}
                    </View>
                </View>
            </Modal>
        </>
    );
};

const styles = StyleSheet.create({
    // ── Inline card ──
    inlineContainer: {
        height: 160,
        borderRadius: borderRadius.md,
        overflow: 'hidden',
        marginBottom: spacing.md,
        backgroundColor: '#0F172A',
    },
    inlineVideo: {
        width: '100%',
        height: '100%',
    },
    inlineErrorBg: {
        width: '100%',
        height: '100%',
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#1E293B',
    },
    inlineErrorIcon: {
        fontSize: 36,
        marginBottom: spacing.xs,
    },
    inlineErrorText: {
        color: 'rgba(255,255,255,0.5)',
        fontSize: fontSize.xs,
    },
    // Lightweight placeholder shown when card is not the active one (saves RAM)
    inactivePlaceholder: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: '#0F172A',
        justifyContent: 'center',
        alignItems: 'center',
    },
    inactiveIcon: {
        fontSize: 36,
        color: 'rgba(255,255,255,0.35)',
    },
    inlineSpinnerOverlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.4)',
    },
    pausedOverlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.35)',
    },
    pausedIcon: {
        fontSize: 36,
        color: 'rgba(255,255,255,0.6)',
    },

    // ── External Link Card ──
    externalLinkCard: {
        backgroundColor: '#1E293B',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    externalLinkContent: {
        alignItems: 'center',
        padding: spacing.md,
    },
    externalLinkIcon: {
        fontSize: 32,
        marginBottom: spacing.xs,
    },
    externalLinkTitle: {
        color: colors.white,
        fontSize: fontSize.md,
        fontWeight: fontWeight.bold,
        marginBottom: 2,
    },
    externalLinkSubtitle: {
        color: 'rgba(255,255,255,0.6)',
        fontSize: fontSize.xs,
    },

    // Top-left label (pointerEvents=none so touches pass through)
    previewPillContainer: {
        position: 'absolute',
        top: spacing.sm,
        left: spacing.sm,
        zIndex: 10,
    },
    previewPill: {
        backgroundColor: 'rgba(0,0,0,0.6)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.15)',
    },
    previewPillText: {
        color: 'rgba(255,255,255,0.9)',
        fontSize: 10,
        fontWeight: '600' as any,
    },

    // Mute button — zIndex 20 so it's above everything
    muteButton: {
        position: 'absolute',
        top: spacing.sm,
        right: spacing.sm,
        zIndex: 20,
        backgroundColor: 'rgba(0,0,0,0.6)',
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
    },
    muteIcon: {
        fontSize: 16,
    },

    // Bottom fullscreen button — tap bottom strip to open fullscreen
    openFullscreenButton: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 10,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.md,
        flexDirection: 'row',
        justifyContent: 'flex-end',
        backgroundColor: 'transparent',
    },
    expandPill: {
        backgroundColor: 'rgba(0,0,0,0.6)',
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
    },
    expandPillText: {
        color: 'rgba(255,255,255,0.9)',
        fontSize: 11,
        fontWeight: '600' as any,
    },

    // ── Fullscreen modal ──
    modalContainer: {
        flex: 1,
        backgroundColor: '#000',
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.md,
        paddingTop: spacing.xxl,
        paddingBottom: spacing.md,
        backgroundColor: '#000',
    },
    closeButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.1)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    closeButtonPlaceholder: {
        width: 40,
        height: 40,
    },
    closeIcon: {
        color: colors.white,
        fontSize: 18,
        fontWeight: fontWeight.bold,
    },
    modalTitle: {
        flex: 1,
        color: colors.white,
        fontSize: fontSize.md,
        fontWeight: fontWeight.semibold,
        textAlign: 'center',
        marginHorizontal: spacing.sm,
    },
    videoWrapper: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#000',
    },
    fullscreenVideo: {
        width: SCREEN_WIDTH,
        height: SCREEN_WIDTH * (9 / 16),
    },
    bufferingOverlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.8)',
        zIndex: 10,
    },
    bufferingText: {
        color: 'rgba(255,255,255,0.7)',
        fontSize: fontSize.sm,
        marginTop: spacing.md,
    },
    errorContainer: {
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.xl,
    },
    errorIcon: {
        fontSize: 48,
        marginBottom: spacing.md,
    },
    errorTitle: {
        color: colors.white,
        fontSize: fontSize.lg,
        fontWeight: fontWeight.bold,
        marginBottom: spacing.lg,
        textAlign: 'center',
    },
    retryButton: {
        backgroundColor: colors.primary,
        paddingVertical: 10,
        paddingHorizontal: 24,
        borderRadius: borderRadius.sm,
    },
    retryText: {
        color: colors.white,
        fontSize: fontSize.sm,
        fontWeight: fontWeight.semibold,
    },
});

export default VideoPreviewCard;
