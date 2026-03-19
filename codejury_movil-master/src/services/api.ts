import { Platform } from 'react-native';

// CONFIGURATION
// Replace 'YOUR_IP_ADDRESS' with your computer's local IP address if testing on a physical device.
// Use '10.0.2.2' for Android Emulator.
// Use 'localhost' for iOS Simulator.
const IP_ADDRESS = '192.168.1.10'; // Updated local LAN IP
const PORT = '5202'; // Port where your .NET API is running (HTTP)
export const API_URL = `http://${IP_ADDRESS}:${PORT}/api`;

export const authService = {
    login: async (email: string, password: string) => {
        try {
            console.log(`Attempting login to: ${API_URL}/Auth/login`);
            console.log('Payload:', { Correo: email, Password: password });

            const response = await fetch(`${API_URL}/Auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    Correo: email,
                    Password: password,
                }),
            });

            console.log('Response status:', response.status);

            if (!response.ok) {
                const errorData = await response.text();
                console.error('Login failed:', errorData);
                throw new Error(errorData || 'Error en el inicio de sesión');
            }

            const data = await response.json();
            console.log('Login successful, data:', data);
            return data;
        } catch (error) {
            console.error('Login Error FULL:', error);
            throw error;
        }
    },
    registerEvaluador: async (data: any) => {
        try {
            console.log(`Attempting registerEvaluador to: ${API_URL}/Auth/register-evaluador`);
            const response = await fetch(`${API_URL}/Auth/register-evaluador`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data),
            });

            if (!response.ok) {
                const errorData = await response.text();
                throw new Error(errorData || 'Error en el registro de Evaluador');
            }
            return await response.json();
        } catch (error) {
            console.error('Register Evaluador Error:', error);
            throw error;
        }
    },

    registerEvaluado: async (data: any) => {
        try {
            console.log(`Attempting registerEvaluado to: ${API_URL}/Auth/register-evaluado`);
            const response = await fetch(`${API_URL}/Auth/register-evaluado`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data),
            });

            if (!response.ok) {
                const errorData = await response.text();
                throw new Error(errorData || 'Error en el registro de Evaluado');
            }
            return await response.json();
        } catch (error) {
            console.error('Register Evaluado Error:', error);
            throw error;
        }
    },
};

export const projectsService = {
    getAll: async (autorId?: string, estadoAprobacion?: string) => {
        try {
            let url = `${API_URL}/Proyectos`;
            const params = new URLSearchParams();
            if (autorId) params.append('autorId', autorId);
            if (estadoAprobacion) params.append('estadoAprobacion', estadoAprobacion);

            if (params.toString()) {
                url += `?${params.toString()}`;
            }

            const response = await fetch(url);
            if (!response.ok) throw new Error('Error al obtener proyectos');
            return await response.json();
        } catch (error) {
            console.error('Get Projects Error:', error);
            throw error;
        }
    },

    create: async (formData: FormData) => {
        try {
            const response = await fetch(`${API_URL}/Proyectos`, {
                method: 'POST',
                // DO NOT set Content-Type manually for FormData in React Native.
                // fetch sets it automatically with the correct multipart boundary.
                body: formData,
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(errorText || 'Error al crear proyecto');
            }
            return await response.json();
        } catch (error) {
            console.error('Create Project Error:', error);
            throw error;
        }
    },

    getById: async (id: string) => {
        try {
            const response = await fetch(`${API_URL}/Proyectos/${id}`);
            if (!response.ok) throw new Error('Error al obtener proyecto');
            return await response.json();
        } catch (error) {
            console.error('Get Project Error:', error);
            throw error;
        }
    },

    update: async (id: string, formData: FormData) => {
        try {
            const response = await fetch(`${API_URL}/Proyectos/${id}`, {
                method: 'PUT',
                // DO NOT set Content-Type manually for FormData in React Native.
                body: formData,
            });
            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(errorText || 'Error al actualizar proyecto');
            }
            return await response.json();
        } catch (error) {
            console.error('Update Project Error:', error);
            throw error;
        }
    },
};

/**
 * Direct upload service: uploads files from device straight to Cloudinary,
 * bypassing the backend to avoid timeouts with large video files.
 * Uses chunked upload for files > 95MB.
 */
export const cloudinaryService = {
    /**
     * Upload a file directly to Cloudinary.
     * Files <= 95MB: single request.
     * Files > 95MB: chunked upload (20MB per chunk).
     */
    uploadDirect: async (
        fileUri: string,
        fileName: string,
        mimeType: string,
        resourceType: 'video' | 'image' | 'raw' = 'video'
    ): Promise<string> => {
        const FileSystem = require('expo-file-system/legacy');

        // Get file size
        const fileInfo = await FileSystem.getInfoAsync(fileUri, { size: true });
        const fileSize: number = (fileInfo as any).size ?? 0;

        // 1. Get signed params from backend
        const sigRes = await fetch(`${API_URL}/Proyectos/upload-signature/${resourceType}`);
        if (!sigRes.ok) throw new Error('No se pudo obtener firma de Cloudinary');
        const sig = await sigRes.json();

        const CHUNK_SIZE = 20 * 1024 * 1024; // 20MB per chunk
        const SINGLE_UPLOAD_LIMIT = 95 * 1024 * 1024; // 95MB — below Cloudinary's 100MB limit

        // ── Single upload for small files ─────────────────────────────
        if (fileSize <= SINGLE_UPLOAD_LIMIT || fileSize === 0) {
            const form = new FormData();
            form.append('file', { uri: fileUri, name: fileName, type: mimeType } as any);
            form.append('api_key', sig.apiKey);
            form.append('timestamp', sig.timestamp);
            form.append('signature', sig.signature);
            form.append('folder', sig.folder);

            const uploadRes = await fetch(sig.uploadUrl, { method: 'POST', body: form });
            if (!uploadRes.ok) {
                const err = await uploadRes.text();
                throw new Error(`Cloudinary upload failed: ${err}`);
            }
            const result = await uploadRes.json();
            if (result.error) throw new Error(result.error.message);
            return result.secure_url as string;
        }

        // ── Chunked upload for large files ────────────────────────────
        // Generate a unique upload ID for this session
        const uniqueUploadId = `codejury_${Date.now()}_${Math.random().toString(36).slice(2)}`;
        const totalChunks = Math.ceil(fileSize / CHUNK_SIZE);
        let secureUrl = '';

        for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
            const startByte = chunkIndex * CHUNK_SIZE;
            const endByte = Math.min(startByte + CHUNK_SIZE, fileSize);
            const chunkLength = endByte - startByte;

            // Read chunk as base64, then convert to blob URI for fetch
            const base64Chunk = await FileSystem.readAsStringAsync(fileUri, {
                encoding: FileSystem.EncodingType.Base64,
                position: startByte,
                length: chunkLength,
            });

            // Write chunk to a temp file so we can use it in FormData
            const tempUri = FileSystem.cacheDirectory + `chunk_${chunkIndex}.tmp`;
            await FileSystem.writeAsStringAsync(tempUri, base64Chunk, {
                encoding: FileSystem.EncodingType.Base64,
            });

            const form = new FormData();
            form.append('file', { uri: tempUri, name: fileName, type: mimeType } as any);
            form.append('api_key', sig.apiKey);
            form.append('timestamp', sig.timestamp);
            form.append('signature', sig.signature);
            form.append('folder', sig.folder);

            const contentRange = `bytes ${startByte}-${endByte - 1}/${fileSize}`;
            const uploadRes = await fetch(sig.uploadUrl, {
                method: 'POST',
                headers: {
                    'X-Unique-Upload-Id': uniqueUploadId,
                    'Content-Range': contentRange,
                },
                body: form,
            });

            // Delete temp chunk file
            FileSystem.deleteAsync(tempUri, { idempotent: true }).catch(() => {});

            // 200 means last chunk done; 308 means "continue" (more chunks needed)
            if (uploadRes.status === 200 || uploadRes.status === 201) {
                const result = await uploadRes.json();
                if (result.error) throw new Error(result.error.message);
                secureUrl = result.secure_url;
            } else if (uploadRes.status === 308) {
                // Chunk accepted, continue with next chunk
                continue;
            } else {
                const err = await uploadRes.text();
                throw new Error(`Chunk ${chunkIndex + 1}/${totalChunks} failed: ${err}`);
            }
        }

        if (!secureUrl) throw new Error('No se recibió URL de Cloudinary tras la subida por partes.');
        return secureUrl;
    },
};

export const evaluationsService = {
    submit: async (data: any) => {
        try {
            console.log(`Submitting evaluation to: ${API_URL}/Evaluaciones`);
            const response = await fetch(`${API_URL}/Evaluaciones`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(data),
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(errorText || 'Error al enviar evaluación');
            }
            return await response.json();
        } catch (error) {
            console.error('Submit Evaluation Error:', error);
            throw error;
        }
    },
    getById: async (id: string) => {
        try {
            const response = await fetch(`${API_URL}/Evaluaciones/${id}`);
            if (!response.ok) throw new Error('Error al obtener evaluación');
            return await response.json();
        } catch (error) {
            console.error('Get Evaluation Error:', error);
            throw error;
        }
    },
    getByEvaluadorId: async (evaluadorId: string) => {
        try {
            const response = await fetch(`${API_URL}/Evaluaciones/evaluador/${evaluadorId}`);
            if (!response.ok) throw new Error('Error al obtener evaluaciones del evaluador');
            return await response.json();
        } catch (error) {
            console.error('Get Evaluations by Evaluador Error:', error);
            throw error;
        }
    },
    // ✅ NUEVO: para que el evaluado pueda ver las evaluaciones de su proyecto
    getByProyectoId: async (proyectoId: string) => {
        try {
            const response = await fetch(`${API_URL}/Evaluaciones/proyecto/${proyectoId}`);
            if (!response.ok) throw new Error('Error al obtener evaluaciones del proyecto');
            return await response.json();
        } catch (error) {
            console.error('Get Evaluations by Proyecto Error:', error);
            throw error;
        }
    }
};
