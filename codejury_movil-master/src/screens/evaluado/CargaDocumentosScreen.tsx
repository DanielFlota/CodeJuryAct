import React, { useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Alert,
    TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { colors, spacing, fontSize, fontWeight, borderRadius, shadows } from '../../theme';
import { Button, Input } from '../../components/common';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../../types';
import { projectsService, cloudinaryService } from '../../services/api';

type CargaDocumentosScreenProps = {
    navigation: NativeStackNavigationProp<RootStackParamList, 'CargaDocumentos'>;
    route: RouteProp<RootStackParamList, 'CargaDocumentos'>;
};

type VideoSourceMode = 'device' | 'url';

export const CargaDocumentosScreen: React.FC<CargaDocumentosScreenProps> = ({ navigation, route }) => {
    const { projectId, userId } = route.params;
    const isNew = projectId === 'new';

    // Project info
    const [nombre, setNombre] = useState('');
    const [descripcion, setDescripcion] = useState('');
    const [repoUrl, setRepoUrl] = useState('');
    const [categoria, setCategoria] = useState<'Aplicacion' | 'Juego'>('Aplicacion');
    const [loadingExisting, setLoadingExisting] = useState(!isNew);

    // Team members
    const [equipoInput, setEquipoInput] = useState('');
    const [equipo, setEquipo] = useState<string[]>([]);

    // Technologies
    const [tecnologiaInput, setTecnologiaInput] = useState('');
    const [tecnologias, setTecnologias] = useState<string[]>([]);

    // Files
    // Logo uses expo-image-picker (handles Android Activity Recreation correctly)
    const [logoAsset, setLogoAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
    const [informeFile, setInformeFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);

    // Video principal — dual mode (uses ImagePicker to avoid Android Activity Recreation)
    const [videoSourceMode, setVideoSourceMode] = useState<VideoSourceMode>('device');
    const [videoAsset, setVideoAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
    const [videoUrlInput, setVideoUrlInput] = useState('');

    // Video preview — dual mode (same fix)
    const [videoPreviewSourceMode, setVideoPreviewSourceMode] = useState<VideoSourceMode>('device');
    const [videoPreviewAsset, setVideoPreviewAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
    const [videoPreviewUrlInput, setVideoPreviewUrlInput] = useState('');

    const [submitting, setSubmitting] = useState(false);

    // ── Pre-load existing data when editing ───────────────────────────
    React.useEffect(() => {
        if (isNew) return;
        const load = async () => {
            try {
                const data = await projectsService.getById(projectId);
                if (data.nombre) setNombre(data.nombre);
                if (data.descripcion) setDescripcion(data.descripcion);
                if (data.repositorioUrl) setRepoUrl(data.repositorioUrl);
                if (data.categoria === 'Juego') setCategoria('Juego');
                if (Array.isArray(data.equipo) && data.equipo.length > 0) {
                    setEquipo(data.equipo);
                }
                if (Array.isArray(data.tecnologias) && data.tecnologias.length > 0) {
                    setTecnologias(data.tecnologias);
                }
                // Pre-fill video URL if original was external
                if (data.videoUrl && !data.videoUrl.includes('/download/')) {
                    setVideoSourceMode('url');
                    setVideoUrlInput(data.videoUrl);
                }
                if (data.videoPreviewUrl && !data.videoPreviewUrl.includes('/download/')) {
                    setVideoPreviewSourceMode('url');
                    setVideoPreviewUrlInput(data.videoPreviewUrl);
                }
            } catch (e) {
                console.error('Error loading existing project data:', e);
            } finally {
                setLoadingExisting(false);
            }
        };
        load();
    }, [projectId]);

    // ── Team helpers ──────────────────────────────────────────────────
    const handleAddMember = () => {
        const name = equipoInput.trim();
        if (!name) return;
        if (equipo.includes(name)) {
            Alert.alert('Aviso', 'Ese integrante ya fue agregado.');
            return;
        }
        setEquipo(prev => [...prev, name]);
        setEquipoInput('');
    };

    const handleRemoveMember = (name: string) => {
        setEquipo(prev => prev.filter(m => m !== name));
    };

    // ── Technology helpers ───────────────────────────────────────────
    const handleAddTech = () => {
        const tech = tecnologiaInput.trim();
        if (!tech) return;
        if (tecnologias.includes(tech)) {
            Alert.alert('Aviso', 'Esa tecnología ya fue agregada.');
            return;
        }
        setTecnologias(prev => [...prev, tech]);
        setTecnologiaInput('');
    };

    const handleRemoveTech = (tech: string) => {
        setTecnologias(prev => prev.filter(t => t !== tech));
    };

    // ── Document pickers ─────────────────────────────────────────────
    const handlePickLogo = async () => {
        try {
            // Request permission (required on iOS; Android grants automatically on SDK 33+)
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permiso requerido', 'Necesitamos acceso a tu galería para seleccionar el logo.');
                return;
            }
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsEditing: false,
                quality: 0.8,          // Compress to 80% – reduces size significantly
                base64: false,
            });
            if (!result.canceled && result.assets && result.assets.length > 0) {
                setLogoAsset(result.assets[0]);
            }
        } catch (error) {
            console.error('Error picking logo:', error);
            Alert.alert('Error', 'No se pudo seleccionar el logo.');
        }
    };

    const handlePickInforme = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
                copyToCacheDirectory: true,
            });
            if (!result.canceled && result.assets && result.assets.length > 0) {
                setInformeFile(result.assets[0]);
            }
        } catch (error) {
            console.error('Error picking informe:', error);
            Alert.alert('Error', 'No se pudo seleccionar el documento.');
        }
    };

    const handlePickVideo = async () => {
        try {
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permiso requerido', 'Necesitamos acceso a tu galería para seleccionar el video.');
                return;
            }
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Videos,
                allowsEditing: false,
                quality: 1,
                base64: false,
            });
            if (!result.canceled && result.assets && result.assets.length > 0) {
                const asset = result.assets[0];
                // Cloudinary free plan limit: 100MB
                const MAX_SIZE = 100 * 1024 * 1024;
                if (asset.fileSize && asset.fileSize > MAX_SIZE) {
                    Alert.alert(
                        '⚠️ Video demasiado grande',
                        `El video pesa ${(asset.fileSize / (1024 * 1024)).toFixed(0)}MB. El plan gratuito de Cloudinary permite máximo 100MB.\n\nOpciones:\n• Comprime el video antes de subirlo\n• Sube el video a YouTube o Google Drive y usa el campo "Enlace"`,
                        [{ text: 'Entendido' }]
                    );
                    return;
                }
                setVideoAsset(asset);
            }
        } catch (error) {
            console.error('Error picking video:', error);
            Alert.alert('Error', 'No se pudo seleccionar el video.');
        }
    };

    const handlePickVideoPreview = async () => {
        try {
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permiso requerido', 'Necesitamos acceso a tu galería para seleccionar el video preview.');
                return;
            }
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Videos,
                allowsEditing: false,
                quality: 1,
                base64: false,
            });
            if (!result.canceled && result.assets && result.assets.length > 0) {
                setVideoPreviewAsset(result.assets[0]);
            }
        } catch (error) {
            console.error('Error picking video preview:', error);
            Alert.alert('Error', 'No se pudo seleccionar el video preview.');
        }
    };

    const handleRemoveLogo = () => setLogoAsset(null);
    const handleRemoveInforme = () => setInformeFile(null);
    const handleRemoveVideo = () => { setVideoAsset(null); setVideoUrlInput(''); };
    const handleRemoveVideoPreview = () => { setVideoPreviewAsset(null); setVideoPreviewUrlInput(''); };

    // ── Validation helpers ────────────────────────────────────────────
    const hasVideo = videoSourceMode === 'device' ? !!videoAsset : !!videoUrlInput.trim();
    const hasVideoPreview = videoPreviewSourceMode === 'device' ? !!videoPreviewAsset : !!videoPreviewUrlInput.trim();
    const filesCount = (logoAsset ? 1 : 0) + (informeFile ? 1 : 0) + (hasVideo ? 1 : 0) + (hasVideoPreview ? 1 : 0);

    const isValidUrl = (url: string) => {
        // Validación segura con regex para evitar crashes en el motor JS de React Native
        // y para evitar "doble link" asegurando que no haya espacios en blanco.
        return /^(https?:\/\/[^\s]+)$/i.test(url);
    };

    // ── Submit ────────────────────────────────────────────────────────
    const handleSubmit = async () => {
        if (!nombre.trim() || !descripcion.trim()) {
            Alert.alert('Error', 'Por favor completa nombre y descripción del proyecto.');
            return;
        }

        if (isNew && !logoAsset) {
            Alert.alert('Error', 'El logo del proyecto es obligatorio.');
            return;
        }

        if (isNew && !informeFile && !hasVideo) {
            Alert.alert('Error', 'Por favor selecciona al menos un archivo (Informe o Video).');
            return;
        }

        if (videoSourceMode === 'url' && videoUrlInput.trim() && !isValidUrl(videoUrlInput.trim())) {
            Alert.alert('Error', 'La URL del video no es válida.');
            return;
        }
        if (videoPreviewSourceMode === 'url' && videoPreviewUrlInput.trim() && !isValidUrl(videoPreviewUrlInput.trim())) {
            Alert.alert('Error', 'La URL del video preview no es válida.');
            return;
        }
        if (repoUrl.trim() && !isValidUrl(repoUrl.trim())) {
            Alert.alert('Error', 'La URL del repositorio no es válida. Asegúrate de incluir https://');
            return;
        }

        if (isNew && !userId) {
            Alert.alert('Error', 'No se encontró el ID del usuario.');
            return;
        }

        try {
            setSubmitting(true);
            const formData = new FormData();

            // Common fields
            formData.append('Nombre', nombre.trim());
            formData.append('Descripcion', descripcion.trim());
            formData.append('Categoria', categoria);
            formData.append('Equipo', equipo.join(','));
            formData.append('Tecnologias', tecnologias.join(','));
            if (repoUrl.trim()) formData.append('RepositorioUrl', repoUrl.trim());
            if (isNew) {
                formData.append('Estado', 'entregado');
                formData.append('AutorId', userId as string);
            }

            // ── Logo: small file, goes through backend ──
            if (logoAsset) {
                const uriParts = logoAsset.uri.split('.');
                const ext = uriParts[uriParts.length - 1]?.toLowerCase() || 'jpg';
                const mimeType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
                formData.append('LogoFile', {
                    uri: logoAsset.uri,
                    name: logoAsset.fileName || `logo.${ext}`,
                    type: mimeType,
                } as any);
            }

            // ── Informe: goes through backend ──
            if (informeFile) {
                formData.append('InformeFile', {
                    uri: informeFile.uri,
                    name: informeFile.name,
                    type: informeFile.mimeType || 'application/pdf',
                } as any);
            }

            // ── Video principal: direct upload to Cloudinary ──
            if (videoSourceMode === 'device' && videoAsset) {
                const uriParts = videoAsset.uri.split('.');
                const ext = uriParts[uriParts.length - 1]?.toLowerCase() || 'mp4';
                const mimeType = videoAsset.mimeType || (ext === 'mov' ? 'video/quicktime' : 'video/mp4');
                const fileName = videoAsset.fileName || `video.${ext}`;
                // Upload directly to Cloudinary, get back a URL
                const videoUrl = await cloudinaryService.uploadDirect(videoAsset.uri, fileName, mimeType, 'video');
                formData.append('VideoUrl', videoUrl);
            } else if (videoSourceMode === 'url' && videoUrlInput.trim()) {
                formData.append('VideoUrl', videoUrlInput.trim());
            }

            // ── Video preview: direct upload to Cloudinary ──
            if (videoPreviewSourceMode === 'device' && videoPreviewAsset) {
                const uriParts = videoPreviewAsset.uri.split('.');
                const ext = uriParts[uriParts.length - 1]?.toLowerCase() || 'mp4';
                const mimeType = videoPreviewAsset.mimeType || (ext === 'mov' ? 'video/quicktime' : 'video/mp4');
                const fileName = videoPreviewAsset.fileName || `video_preview.${ext}`;
                const previewUrl = await cloudinaryService.uploadDirect(videoPreviewAsset.uri, fileName, mimeType, 'video');
                formData.append('VideoPreviewUrl', previewUrl);
            } else if (videoPreviewSourceMode === 'url' && videoPreviewUrlInput.trim()) {
                formData.append('VideoPreviewUrl', videoPreviewUrlInput.trim());
            }

            if (isNew) {
                await projectsService.create(formData);
                Alert.alert('Éxito', 'Proyecto enviado a revisión correctamente.', [
                    { text: 'OK', onPress: () => navigation.goBack() }
                ]);
            } else {
                await projectsService.update(projectId, formData);
                Alert.alert('Éxito', 'Proyecto actualizado. Estará nuevamente en revisión.', [
                    { text: 'OK', onPress: () => navigation.goBack() }
                ]);
            }

        } catch (error: any) {
            console.error('Error uploading project:', error);
            Alert.alert('Error', error.message || 'Error al subir los archivos.');
        } finally {
            setSubmitting(false);
        }
    };

    const formatBytes = (bytes: number | undefined) => {
        if (!bytes) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    const renderFileCard = (file: DocumentPicker.DocumentPickerAsset, type: 'informe' | 'video' | 'logo', onRemove: () => void) => (
        <TouchableOpacity style={styles.fileCard} activeOpacity={0.95} onPress={() => {}}>
            <View style={styles.fileHeader}>
                <View style={[styles.fileIcon, { backgroundColor: type === 'informe' ? colors.primaryLight + '20' : type === 'logo' ? '#F59E0B20' : colors.completed + '20' }]}>
                    <Text allowFontScaling={false} style={styles.fileIconText}>{type === 'informe' ? '📄' : type === 'logo' ? '🖼️' : '🎬'}</Text>
                </View>
                <View style={styles.fileInfo}>
                    <Text style={styles.fileName} numberOfLines={1} ellipsizeMode="tail">{file.name}</Text>
                    <Text style={styles.fileSize}>{formatBytes(file.size)}</Text>
                </View>
                <TouchableOpacity style={styles.removeButton} onPress={onRemove} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                    <Text style={styles.removeIcon}>✕</Text>
                </TouchableOpacity>
            </View>
        </TouchableOpacity>
    );

    const renderUrlCard = (url: string, onRemove: () => void) => (
        <View style={styles.urlCard}>
            <View style={styles.fileHeader}>
                <View style={[styles.fileIcon, { backgroundColor: '#6366F120' }]}>
                    <Text style={styles.fileIconText}>🔗</Text>
                </View>
                <View style={styles.fileInfo}>
                    <Text style={styles.fileName} numberOfLines={1} ellipsizeMode="tail">{url}</Text>
                    <Text style={styles.fileSize}>Enlace externo</Text>
                </View>
                <TouchableOpacity style={styles.removeButton} onPress={onRemove} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                    <Text style={styles.removeIcon}>✕</Text>
                </TouchableOpacity>
            </View>
        </View>
    );

    /** Dual-source selector UI for video fields */
    const renderVideoSourceToggle = (mode: VideoSourceMode, setMode: (m: VideoSourceMode) => void) => (
        <View style={styles.sourceToggleContainer}>
            <TouchableOpacity
                style={[styles.sourceToggleBtn, mode === 'device' && styles.sourceToggleBtnActive]}
                onPress={() => setMode('device')}
                activeOpacity={0.7}
            >
                <Text allowFontScaling={false} style={styles.sourceToggleIcon}>📁</Text>
                <Text allowFontScaling={false} adjustsFontSizeToFit numberOfLines={1} style={[styles.sourceToggleText, mode === 'device' && styles.sourceToggleTextActive, { flexShrink: 1 }]}>Dispositivo</Text>
            </TouchableOpacity>
            <TouchableOpacity
                style={[styles.sourceToggleBtn, mode === 'url' && styles.sourceToggleBtnActiveUrl]}
                onPress={() => setMode('url')}
                activeOpacity={0.7}
            >
                <Text allowFontScaling={false} style={styles.sourceToggleIcon}>🌐</Text>
                <Text allowFontScaling={false} adjustsFontSizeToFit numberOfLines={1} style={[styles.sourceToggleText, mode === 'url' && styles.sourceToggleTextActive, { flexShrink: 1 }]}>Enlace (YouTube / Drive)</Text>
            </TouchableOpacity>
        </View>
    );

    return (
        <SafeAreaView style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                    <Text style={styles.backIcon}>←</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{isNew ? 'Nuevo Proyecto' : 'Editar Proyecto'}</Text>
                <View style={styles.counterBadge}>
                    <Text style={styles.counterText}>{filesCount}</Text>
                </View>
            </View>

            <ScrollView
                style={styles.content}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
            >
                {/* Instructions */}
                <View style={styles.instructionsCard}>
                    <Text style={styles.instructionsIcon}>📋</Text>
                    <View style={styles.instructionsContent}>
                        <Text style={styles.instructionsTitle}>Instrucciones</Text>
                        <Text style={styles.instructionsText}>
                            Sube tus evidencias: nombre, equipo, descripción, documentación (PDF) y tu video demostrativo. Puedes subir el video desde tu dispositivo o pegar un enlace de YouTube, Drive, Vimeo, etc.
                        </Text>
                    </View>
                </View>

                <View style={styles.formSection}>
                    <Text style={styles.sectionTitle}>Datos del Proyecto</Text>
                        <Input
                            label="Nombre del Proyecto"
                            placeholder="Ej. Sistema de Inventarios"
                            value={nombre}
                            onChangeText={setNombre}
                        />
                        <Input
                            label="Descripción"
                            placeholder="Breve descripción de las funcionalidades..."
                            value={descripcion}
                            onChangeText={setDescripcion}
                        />
                        <Input
                            label="URL del Repositorio (Opcional)"
                            placeholder="https://github.com/usuario/repo"
                            value={repoUrl}
                            onChangeText={setRepoUrl}
                            autoCapitalize="none"
                            keyboardType="url"
                        />

                        {/* ── Team Members ── */}
                        <Text style={styles.inputLabel}>Equipo del Proyecto</Text>
                        <View style={styles.teamInputRow}>
                            <TextInput
                                style={styles.teamTextInput}
                                placeholder="Nombre del integrante..."
                                placeholderTextColor={colors.placeholder}
                                value={equipoInput}
                                onChangeText={setEquipoInput}
                                onSubmitEditing={handleAddMember}
                                returnKeyType="done"
                            />
                            <TouchableOpacity style={styles.addMemberBtn} onPress={handleAddMember} activeOpacity={0.7}>
                                <Text style={styles.addMemberBtnText}>+ Agregar</Text>
                            </TouchableOpacity>
                        </View>
                        {equipo.length > 0 && (
                            <View style={styles.chipsContainer}>
                                {equipo.map((member) => (
                                    <View key={member} style={styles.chip}>
                                        <Text style={styles.chipText}>👤 {member}</Text>
                                        <TouchableOpacity onPress={() => handleRemoveMember(member)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                                            <Text style={styles.chipRemove}>✕</Text>
                                        </TouchableOpacity>
                                    </View>
                                ))}
                            </View>
                        )}

                        {/* ── Technologies ── */}
                        <Text style={styles.inputLabel}>Tecnologías Utilizadas</Text>
                        <View style={styles.teamInputRow}>
                            <TextInput
                                style={styles.teamTextInput}
                                placeholder="Ej: React Native, Node.js..."
                                placeholderTextColor={colors.placeholder}
                                value={tecnologiaInput}
                                onChangeText={setTecnologiaInput}
                                onSubmitEditing={handleAddTech}
                                returnKeyType="done"
                            />
                            <TouchableOpacity style={[styles.addMemberBtn, { backgroundColor: '#10B981' }]} onPress={handleAddTech} activeOpacity={0.7}>
                                <Text style={styles.addMemberBtnText}>+ Agregar</Text>
                            </TouchableOpacity>
                        </View>
                        {tecnologias.length > 0 && (
                            <View style={styles.chipsContainer}>
                                {tecnologias.map((tech) => (
                                    <View key={tech} style={[styles.chip, { backgroundColor: '#10B98120', borderColor: '#10B98140' }]}>
                                        <Text style={[styles.chipText, { color: '#10B981' }]}>⚙️ {tech}</Text>
                                        <TouchableOpacity onPress={() => handleRemoveTech(tech)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                                            <Text style={styles.chipRemove}>✕</Text>
                                        </TouchableOpacity>
                                    </View>
                                ))}
                            </View>
                        )}

                        {/* Category Selector */}
                        <Text style={styles.inputLabel}>Categoría del Proyecto</Text>
                        <View style={styles.categorySelector}>
                            <TouchableOpacity
                                style={[styles.categoryButton, categoria === 'Aplicacion' && styles.categoryButtonActive]}
                                onPress={() => setCategoria('Aplicacion')}
                                activeOpacity={0.7}
                            >
                                <Text style={styles.categoryIcon}>{'📱'}</Text>
                                <Text style={[styles.categoryText, categoria === 'Aplicacion' && styles.categoryTextActive]}>{'Aplicación'}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.categoryButton, categoria === 'Juego' && styles.categoryButtonActiveGame]}
                                onPress={() => setCategoria('Juego')}
                                activeOpacity={0.7}
                            >
                                <Text style={styles.categoryIcon}>{'🎮'}</Text>
                                <Text style={[styles.categoryText, categoria === 'Juego' && styles.categoryTextActive]}>{'Juego'}</Text>
                            </TouchableOpacity>
                        </View>
                </View>

                <Text style={styles.sectionTitle}>Archivos</Text>

                {/* Logo Upload Area (Obligatorio para nuevos) */}
                <>
                        <Text style={styles.fieldLabel}>🖼️ Logo del Proyecto</Text>
                        {!logoAsset ? (
                            <TouchableOpacity style={[styles.uploadArea, { borderColor: '#F59E0B' }]} onPress={handlePickLogo} activeOpacity={0.7}>
                                <View style={[styles.uploadIconContainer, { backgroundColor: '#F59E0B30' }]}>
                                    <Text allowFontScaling={false} style={styles.uploadIcon}>🖼️</Text>
                                </View>
                                <Text allowFontScaling={false} style={[styles.uploadTitle, { color: '#F59E0B' }]}>Subir Logo</Text>
                                <Text allowFontScaling={false} style={styles.uploadSubtitle}>PNG o JPG {isNew ? '— Obligatorio' : '— Opcional'}</Text>
                            </TouchableOpacity>
                        ) : (
                            renderFileCard(
                                {
                                    uri: logoAsset.uri,
                                    name: logoAsset.fileName || 'logo.jpg',
                                    size: logoAsset.fileSize,
                                    mimeType: logoAsset.mimeType || 'image/jpeg',
                                } as any,
                                'logo',
                                handleRemoveLogo
                            )
                        )}
                </>

                {/* Informe Upload Area */}
                <Text style={styles.fieldLabel}>📄 Documento (Informe)</Text>
                {!informeFile ? (
                    <TouchableOpacity style={styles.uploadArea} onPress={handlePickInforme} activeOpacity={0.7}>
                        <View style={styles.uploadIconContainer}>
                            <Text style={styles.uploadIcon}>📄</Text>
                        </View>
                        <Text style={styles.uploadTitle}>Seleccionar Informe</Text>
                        <Text style={styles.uploadSubtitle}>PDF o DOC</Text>
                    </TouchableOpacity>
                ) : (
                    renderFileCard(informeFile, 'informe', handleRemoveInforme)
                )}

                {/* ── Video de Documentación — Dual Source ── */}
                <Text style={styles.fieldLabel}>🎬 Video de Documentación</Text>
                {renderVideoSourceToggle(videoSourceMode, (m) => { setVideoSourceMode(m); setVideoAsset(null); setVideoUrlInput(''); })}

                {videoSourceMode === 'device' ? (
                    !videoAsset ? (
                        <TouchableOpacity style={styles.uploadArea} onPress={handlePickVideo} activeOpacity={0.7}>
                            <View style={styles.uploadIconContainer}>
                                <Text style={styles.uploadIcon}>🎬</Text>
                            </View>
                            <Text style={styles.uploadTitle}>Subir desde Dispositivo</Text>
                            <Text style={styles.uploadSubtitle}>MP4 — Video completo del proyecto</Text>
                        </TouchableOpacity>
                    ) : renderFileCard(
                        {
                            uri: videoAsset.uri,
                            name: videoAsset.fileName || 'video.mp4',
                            size: videoAsset.fileSize,
                            mimeType: videoAsset.mimeType || 'video/mp4',
                        } as any,
                        'video',
                        handleRemoveVideo
                    )
                ) : (
                    <View style={styles.urlInputContainer}>
                        <TextInput
                            style={styles.urlInput}
                            placeholder="https://youtube.com/watch?v=... o Drive, Vimeo..."
                            placeholderTextColor={colors.placeholder}
                            value={videoUrlInput}
                            onChangeText={setVideoUrlInput}
                            autoCapitalize="none"
                            keyboardType="url"
                        />
                        {videoUrlInput.trim().length > 0 && renderUrlCard(videoUrlInput.trim(), handleRemoveVideo)}
                    </View>
                )}

                {/* ── Video Preview — Dual Source ── */}
                <Text style={styles.fieldLabel}>▶️ Video Preview <Text style={styles.fieldLabelSub}>(corto, tipo Play Store)</Text></Text>
                {renderVideoSourceToggle(videoPreviewSourceMode, (m) => { setVideoPreviewSourceMode(m); setVideoPreviewAsset(null); setVideoPreviewUrlInput(''); })}

                {videoPreviewSourceMode === 'device' ? (
                    !videoPreviewAsset ? (
                        <TouchableOpacity style={[styles.uploadArea, { borderColor: colors.completed }]} onPress={handlePickVideoPreview} activeOpacity={0.7}>
                            <View style={[styles.uploadIconContainer, { backgroundColor: colors.completed + '30' }]}>
                                <Text style={styles.uploadIcon}>▶️</Text>
                            </View>
                            <Text style={[styles.uploadTitle, { color: colors.completed }]}>Subir Preview desde Dispositivo</Text>
                            <Text style={styles.uploadSubtitle}>MP4 corto — máx 15MB</Text>
                        </TouchableOpacity>
                    ) : renderFileCard(
                        {
                            uri: videoPreviewAsset.uri,
                            name: videoPreviewAsset.fileName || 'video_preview.mp4',
                            size: videoPreviewAsset.fileSize,
                            mimeType: videoPreviewAsset.mimeType || 'video/mp4',
                        } as any,
                        'video',
                        handleRemoveVideoPreview
                    )
                ) : (
                    <View style={styles.urlInputContainer}>
                        <TextInput
                            style={styles.urlInput}
                            placeholder="https://youtube.com/shorts/... o Drive..."
                            placeholderTextColor={colors.placeholder}
                            value={videoPreviewUrlInput}
                            onChangeText={setVideoPreviewUrlInput}
                            autoCapitalize="none"
                            keyboardType="url"
                        />
                        {videoPreviewUrlInput.trim().length > 0 && renderUrlCard(videoPreviewUrlInput.trim(), handleRemoveVideoPreview)}
                    </View>
                )}

            </ScrollView>

            {/* Bottom */}
            <View style={styles.bottomBar}>
                <Button
                    title={isNew ? 'Enviar Proyecto' : 'Actualizar Proyecto'}
                    onPress={handleSubmit}
                    size="lg"
                    loading={submitting || loadingExisting}
                    disabled={submitting || loadingExisting || !nombre || !descripcion || (isNew && filesCount === 0)}
                    style={[
                        { flex: 1 },
                        (submitting || loadingExisting || !nombre || !descripcion || (isNew && filesCount === 0)) ? styles.buttonDisabled : styles.buttonEnabled
                    ]}
                />
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.md,
        backgroundColor: colors.surface,
        borderBottomWidth: 1,
        borderBottomColor: colors.inputBorder,
    },
    backButton: {
        padding: spacing.xs,
    },
    backIcon: {
        fontSize: 24,
        color: colors.textPrimary,
    },
    headerTitle: {
        flex: 1,
        fontSize: fontSize.md,
        fontWeight: fontWeight.semibold,
        color: colors.textPrimary,
        marginLeft: spacing.sm,
    },
    counterBadge: {
        backgroundColor: colors.primary,
        width: 24,
        height: 24,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    counterText: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.bold,
        color: colors.white,
    },
    content: {
        flex: 1,
    },
    scrollContent: {
        padding: spacing.lg,
        paddingBottom: spacing.xxl * 2,
    },
    instructionsCard: {
        flexDirection: 'row',
        backgroundColor: colors.primaryLight + '20',
        borderRadius: borderRadius.md,
        padding: spacing.md,
        marginBottom: spacing.lg,
        borderLeftWidth: 4,
        borderLeftColor: colors.primary,
    },
    instructionsIcon: {
        fontSize: 24,
        marginRight: spacing.sm,
    },
    instructionsContent: {
        flex: 1,
    },
    instructionsTitle: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.semibold,
        color: colors.textPrimary,
        marginBottom: spacing.xs,
    },
    instructionsText: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        lineHeight: 20,
    },
    formSection: {
        marginBottom: spacing.lg,
    },
    sectionTitle: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.semibold,
        color: colors.textPrimary,
        marginBottom: spacing.md,
    },
    inputLabel: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.semibold,
        color: colors.textPrimary,
        marginBottom: spacing.sm,
        marginTop: spacing.md,
    },
    // ── Team ──────────────────────────────────────────────
    teamInputRow: {
        flexDirection: 'row',
        gap: spacing.sm,
        alignItems: 'center',
    },
    teamTextInput: {
        flex: 1,
        backgroundColor: colors.surface,
        borderWidth: 1.5,
        borderColor: colors.inputBorder,
        borderRadius: borderRadius.md,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        fontSize: fontSize.md,
        color: colors.textPrimary,
    },
    addMemberBtn: {
        backgroundColor: colors.primary,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm + 2,
        borderRadius: borderRadius.md,
    },
    addMemberBtnText: {
        color: colors.white,
        fontWeight: fontWeight.bold,
        fontSize: fontSize.sm,
    },
    chipsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
        marginTop: spacing.sm,
        marginBottom: spacing.xs,
    },
    chip: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.primaryLight + '25',
        borderWidth: 1,
        borderColor: colors.primary + '60',
        borderRadius: borderRadius.full,
        paddingHorizontal: spacing.md,
        paddingVertical: 6,
        gap: spacing.xs,
    },
    chipText: {
        fontSize: fontSize.sm,
        color: colors.textPrimary,
        fontWeight: fontWeight.medium,
    },
    chipRemove: {
        fontSize: 12,
        color: colors.error,
        fontWeight: fontWeight.bold,
        marginLeft: 4,
    },
    // ── Category ────────────────────────────────────────
    categorySelector: {
        flexDirection: 'row',
        gap: spacing.md,
        marginBottom: spacing.md,
    },
    categoryButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: spacing.md,
        borderRadius: borderRadius.md,
        borderWidth: 2,
        borderColor: colors.inputBorder,
        backgroundColor: colors.surface,
    },
    categoryButtonActive: {
        borderColor: colors.primary,
        backgroundColor: colors.primary + '15',
    },
    categoryButtonActiveGame: {
        borderColor: '#8B5CF6',
        backgroundColor: '#8B5CF615',
    },
    categoryIcon: {
        fontSize: 20,
        marginRight: spacing.sm,
    },
    categoryText: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.semibold,
        color: colors.textSecondary,
    },
    categoryTextActive: {
        color: colors.textPrimary,
    },
    // ── Upload Areas ──────────────────────────────────
    uploadArea: {
        borderWidth: 2,
        borderColor: colors.primary,
        borderStyle: 'dashed',
        borderRadius: borderRadius.lg,
        padding: spacing.xl,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.lg,
        backgroundColor: colors.primaryLight + '10',
    },
    uploadIconContainer: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: colors.primaryLight + '30',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.md,
    },
    uploadIcon: {
        fontSize: 32,
    },
    uploadTitle: {
        fontSize: fontSize.lg,
        fontWeight: fontWeight.bold,
        color: colors.primary,
        marginBottom: 6,
    },
    uploadSubtitle: {
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        textAlign: 'center',
    },
    // ── File / URL cards ─────────────────────────────
    fileCard: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.md,
        padding: spacing.md,
        marginBottom: spacing.lg,
        ...shadows.sm,
    },
    urlCard: {
        backgroundColor: '#6366F108',
        borderRadius: borderRadius.md,
        padding: spacing.md,
        marginTop: spacing.sm,
        marginBottom: spacing.lg,
        borderWidth: 1,
        borderColor: '#6366F130',
    },
    fileHeader: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    fileIcon: {
        width: 40,
        height: 40,
        borderRadius: borderRadius.sm,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: spacing.sm,
    },
    fileIconText: {
        fontSize: 20,
    },
    fileInfo: {
        flex: 1,
    },
    fileName: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.medium,
        color: colors.textPrimary,
    },
    fileSize: {
        fontSize: fontSize.xs,
        color: colors.textSecondary,
        marginTop: 2,
    },
    removeButton: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: colors.errorBg,
        alignItems: 'center',
        justifyContent: 'center',
    },
    removeIcon: {
        fontSize: 12,
        color: colors.error,
        fontWeight: fontWeight.bold,
    },
    // ── Dual source toggle ───────────────────────────
    fieldLabel: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.semibold,
        color: colors.textPrimary,
        marginBottom: spacing.sm,
        marginTop: spacing.xs,
    },
    fieldLabelSub: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.regular as any,
        color: colors.textSecondary,
    },
    sourceToggleContainer: {
        flexDirection: 'row',
        gap: spacing.sm,
        marginBottom: spacing.md,
    },
    sourceToggleBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: spacing.sm,
        borderRadius: borderRadius.md,
        borderWidth: 1.5,
        borderColor: colors.inputBorder,
        backgroundColor: colors.surface,
        gap: 6,
    },
    sourceToggleBtnActive: {
        borderColor: colors.primary,
        backgroundColor: colors.primary + '12',
    },
    sourceToggleBtnActiveUrl: {
        borderColor: '#6366F1',
        backgroundColor: '#6366F112',
    },
    sourceToggleIcon: {
        fontSize: 16,
    },
    sourceToggleText: {
        fontSize: fontSize.sm,
        fontWeight: fontWeight.medium,
        color: colors.textSecondary,
    },
    sourceToggleTextActive: {
        color: colors.textPrimary,
        fontWeight: fontWeight.bold,
    },
    // ── URL Input ─────────────────────────────────────
    urlInputContainer: {
        marginBottom: spacing.lg,
    },
    urlInput: {
        backgroundColor: colors.surface,
        borderWidth: 1.5,
        borderColor: '#6366F140',
        borderRadius: borderRadius.md,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.md,
        fontSize: fontSize.sm,
        color: colors.textPrimary,
    },
    // ── Bottom bar ────────────────────────────────────
    bottomBar: {
        flexDirection: 'row',
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.lg,
        backgroundColor: colors.surface,
        borderTopWidth: 1,
        borderTopColor: colors.inputBorder,
        ...shadows.lg,
    },
    buttonDisabled: {
        backgroundColor: colors.inputBorder,
    },
    buttonEnabled: {
        backgroundColor: colors.primary,
        ...shadows.md,
    },
});

export default CargaDocumentosScreen;
