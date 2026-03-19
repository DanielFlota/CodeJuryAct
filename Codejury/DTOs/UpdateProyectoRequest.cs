using Microsoft.AspNetCore.Http;

namespace CodeJury.DTOs
{
    /// <summary>
    /// DTO for updating an existing project via PUT /api/Proyectos/{id}.
    /// All fields are optional — only non-null / non-empty values are applied.
    /// Files are optional: if omitted, existing GridFS files are preserved.
    /// </summary>
    public class UpdateProyectoRequest
    {
        public string? Nombre { get; set; }
        public string? Descripcion { get; set; }
        public string? RepositorioUrl { get; set; }
        public string? Categoria { get; set; }
        public string? Equipo { get; set; } // Comma-separated, same as CreateProyectoRequest
        public string? Tecnologias { get; set; } // Comma-separated

        // Optional file replacements
        public IFormFile? VideoFile { get; set; }
        public string? VideoUrl { get; set; }
        public IFormFile? VideoPreviewFile { get; set; }
        public string? VideoPreviewUrl { get; set; }
        public IFormFile? InformeFile { get; set; }
        public IFormFile? LogoFile { get; set; }
    }
}
