using CloudinaryDotNet;
using CloudinaryDotNet.Actions;
using Microsoft.AspNetCore.Http;

namespace CodeJury
{
    /// <summary>
    /// Service that handles file uploads to Cloudinary.
    /// Videos, images, and documents are uploaded to Cloudinary and the public URL is returned.
    /// This replaces MongoDB GridFS for new uploads.
    /// </summary>
    public class CloudinaryService
    {
        private readonly Cloudinary _cloudinary;

        public CloudinaryService()
        {
            // ⚠️ REEMPLAZA ESTOS VALORES CON TUS CREDENCIALES DE CLOUDINARY
            // Puedes obtenerlas en: https://cloudinary.com/console
            var account = new Account(
                cloud: "dewl5fe8w",
                apiKey: "854347327781546",
                apiSecret: "qrpT67KwMlzpgVblOPXUS1Fh2a4"
            );

            _cloudinary = new Cloudinary(account);
            _cloudinary.Api.Secure = true; // Usar HTTPS
            _cloudinary.Api.Timeout = 600000; // 10 minutos timeout para videos grandes
        }

        /// <summary>
        /// Sube un video a Cloudinary. Retorna la URL pública segura.
        /// </summary>
        public async Task<string?> UploadVideoAsync(IFormFile file, string? folder = "codejury/videos")
        {
            if (file == null || file.Length == 0) return null;

            using var stream = file.OpenReadStream();
            var uploadParams = new VideoUploadParams
            {
                File = new FileDescription(file.FileName, stream),
                Folder = folder
            };

            var result = await _cloudinary.UploadAsync(uploadParams);

            if (result.Error != null)
            {
                Console.Error.WriteLine($"[Cloudinary] Error uploading video: {result.Error.Message}");
                return null;
            }

            return result.SecureUrl?.ToString();
        }

        /// <summary>
        /// Sube una imagen (logo, preview) a Cloudinary. Retorna la URL pública segura.
        /// </summary>
        public async Task<string?> UploadImageAsync(IFormFile file, string? folder = "codejury/images")
        {
            if (file == null || file.Length == 0) return null;

            using var stream = file.OpenReadStream();
            var uploadParams = new ImageUploadParams
            {
                File = new FileDescription(file.FileName, stream),
                Folder = folder,
                Transformation = new Transformation().Quality("auto").FetchFormat("auto")
            };

            var result = await _cloudinary.UploadAsync(uploadParams);

            if (result.Error != null)
            {
                Console.Error.WriteLine($"[Cloudinary] Error uploading image: {result.Error.Message}");
                return null;
            }

            return result.SecureUrl?.ToString();
        }

        /// <summary>
        /// Sube un documento (PDF, DOCX, etc.) a Cloudinary. Retorna la URL pública segura.
        /// </summary>
        public async Task<string?> UploadDocumentAsync(IFormFile file, string? folder = "codejury/documents")
        {
            if (file == null || file.Length == 0) return null;

            using var stream = file.OpenReadStream();
            var uploadParams = new RawUploadParams
            {
                File = new FileDescription(file.FileName, stream),
                Folder = folder
            };

            var result = await _cloudinary.UploadAsync(uploadParams);

            if (result.Error != null)
            {
                Console.Error.WriteLine($"[Cloudinary] Error uploading document: {result.Error.Message}");
                return null;
            }

            return result.SecureUrl?.ToString();
        }
        /// <summary>
        /// Genera parámetros firmados para subida directa desde el cliente a Cloudinary.
        /// El cliente usa estos parámetros para subir directamente sin pasar el archivo por el backend.
        /// </summary>
        public Dictionary<string, string> GenerateUploadSignature(string folder, string resourceType = "video")
        {
            var timestamp = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString();
            var paramsToSign = new SortedDictionary<string, object>
            {
                { "folder", folder },
                { "timestamp", timestamp }
            };

            var signature = _cloudinary.Api.SignParameters(paramsToSign);

            return new Dictionary<string, string>
            {
                { "signature", signature },
                { "timestamp", timestamp },
                { "cloudName", _cloudinary.Api.Account.Cloud },
                { "apiKey", _cloudinary.Api.Account.ApiKey },
                { "folder", folder },
                { "resourceType", resourceType },
                { "uploadUrl", $"https://api.cloudinary.com/v1_1/{_cloudinary.Api.Account.Cloud}/{resourceType}/upload" }
            };
        }
    }
}
